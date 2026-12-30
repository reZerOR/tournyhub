import { resolveOfferedStartingPrice } from "@/domain/rules";
import type { Queryable } from "@/server/database/queryable";

/**
 * Read models the live lifecycle, Tier progression, and unsold resolution all
 * share. Commands read them on their locked transaction so the counts they
 * report and the decisions made from them come from one consistent snapshot.
 */

/**
 * The Budget of the Team in the `t` row: its own Budget when the Organizer gave
 * it one, otherwise the Auction's shared Budget. Every read of a Team's Budget
 * uses this, so two views can never disagree about it.
 */
export const TEAM_BUDGET_SQL = `coalesce(t."budget_override", (
  select budget_rules."budget" from "auction_rule_set" budget_rules
   where budget_rules."auction_id" = t."auction_id"))`;

/**
 * The Starting Price of the first Presentation of the Player in the `pe` row,
 * or null for a Player never offered. Every reoffer keeps this price, even
 * after the Player moves to another Tier.
 */
export const FIRST_OFFERED_PRICE_SQL = `(
  select first_offer."starting_price" from "player_presentation" first_offer
   where first_offer."player_entry_id" = pe."id"
   order by first_offer."opened_at" asc, first_offer."created_at" asc
   limit 1)`;

export interface TeamMinimumState {
  /** This Team's Budget, or null while the Rules are incomplete. */
  budget: null | number;
  id: string;
  /** Every Player on the Roster: Player Representatives and accepted Sales. */
  rosterCount: number;
  /** Credits this Team has committed to accepted Sales. */
  spentCredits: number;
  /** The Roster count per Tier, indexed like the ordered Tier list. */
  tierCounts: number[];
}

/** One Team as `TEAM_MINIMUM_STATES_SQL` returns it. */
export interface TeamMinimumStateRow {
  budget: null | number;
  id: string;
  spent: number;
  /** Roster counts per Tier; a Player without a Tier has a null `tierId`. */
  tierCounts: { count: number; tierId: null | string }[];
}

/**
 * The Roster read model for the Auction in `$1`, in Team order. It is exported
 * so a command can embed it in a larger single statement; every caller still
 * reads the same definition of a Roster.
 */
export const TEAM_MINIMUM_STATES_SQL = `
  select t."id",
         ${TEAM_BUDGET_SQL} as "budget",
         coalesce((
           select sum(s."amount") from "sale" s
            where s."auction_id" = $1 and s."team_id" = t."id"
              and s."reversed_at" is null), 0)::int as "spent",
         coalesce((
           select json_agg(json_build_object(
                    'tierId', roster."tier_id", 'count', roster."count"))
             from (
               select pe."tier_id", count(*)::int as "count"
                 from "player_entry" pe
                where pe."auction_id" = $1 and pe."team_id" = t."id"
                  and pe."is_representative"
                group by pe."tier_id"
               union all
               select pe."tier_id", count(*)::int as "count"
                 from "sale" s
                 join "player_entry" pe on pe."id" = s."player_entry_id"
                where s."auction_id" = $1 and s."team_id" = t."id"
                  and s."reversed_at" is null
                group by pe."tier_id") roster), '[]'::json) as "tierCounts"
    from "team" t
   where t."auction_id" = $1
   order by t."position" asc, t."created_at" asc, t."id" asc`;

/** Indexes each Team's Tier counts like the ordered Tier list. */
export function toTeamMinimumStates(
  rows: readonly TeamMinimumStateRow[],
  orderedTierIds: readonly string[],
): TeamMinimumState[] {
  const tierIndexById = new Map(
    orderedTierIds.map((tierId, index) => [tierId, index]),
  );
  return rows.map((row) => {
    const tierCounts = orderedTierIds.map(() => 0);
    let rosterCount = 0;
    for (const { count, tierId } of row.tierCounts) {
      rosterCount += count;
      const index = tierId ? tierIndexById.get(tierId) : undefined;
      if (index !== undefined) tierCounts[index]! += count;
    }
    return {
      budget: row.budget,
      id: row.id,
      rosterCount,
      spentCredits: row.spent,
      tierCounts,
    };
  });
}

/** Each Team's current Roster size, committed spend, and per-Tier counts. */
export async function loadTeamMinimumStates(
  db: Queryable,
  auctionId: string,
  orderedTierIds: readonly string[],
): Promise<TeamMinimumState[]> {
  const result = await db.query<TeamMinimumStateRow>(TEAM_MINIMUM_STATES_SQL, [
    auctionId,
  ]);
  return toTeamMinimumStates(result.rows, orderedTierIds);
}

export interface TierProgressState {
  biddableCount: number;
  id: string;
  label: string;
  offeredCount: number;
  position: number;
}

/**
 * Whether the Player in the `pe` row no longer waits in its Tier's queue: a
 * completed Presentation, or an accepted Sale. A Direct Sale has no
 * Presentation, so without the Sale its Player would leave the queue while the
 * Tier still waited for them, and the Tier could never finish. A returned
 * Presentation and a reversed Sale do not count, because that Player is back in
 * the queue.
 */
export const PLAYER_OFFERED_SQL = `(
  exists (
    select 1 from "player_presentation" pp
     where pp."player_entry_id" = pe."id"
       and pp."state" in ('sold', 'unsold'))
  or exists (
    select 1 from "sale" s
     where s."player_entry_id" = pe."id" and s."reversed_at" is null))`;

/**
 * Whether the Player in the `pe` row may still be removed or moved to another
 * Tier while Paused: not a Player Representative, not on offer, not sold, and
 * not Final Unsold.
 */
export const PLAYER_CHANGEABLE_SQL = `(
  not pe."is_representative"
  and pe."removed_at" is null
  and not exists (
    select 1 from "player_presentation" pp
     where pp."player_entry_id" = pe."id"
       and pp."state" in ('open', 'closing'))
  and not exists (
    select 1 from "sale" s
     where s."player_entry_id" = pe."id" and s."reversed_at" is null)
  and not exists (
    select 1 from "unsold_membership" um
     where um."player_entry_id" = pe."id" and um."resolved_at" is not null))`;

/** How far each Tier has progressed. */
export async function loadTierProgress(
  db: Queryable,
  auctionId: string,
): Promise<TierProgressState[]> {
  const result = await db.query<TierProgressState>(
    `select t."id",
            t."label",
            t."position",
            count(pe."id")::int as "biddableCount",
            count(pe."id") filter (
              where ${PLAYER_OFFERED_SQL})::int as "offeredCount"
       from "tier" t
       left join "player_entry" pe
         on pe."tier_id" = t."id" and not pe."is_representative"
        and pe."removed_at" is null
      where t."auction_id" = $1
      group by t."id", t."label", t."position"
      order by t."position" asc`,
    [auctionId],
  );
  return result.rows;
}

/**
 * The biddable Players that have not been completed at all: no Sale, no Unsold
 * result, and no currently Active Presentation. Simple Rules use this as their
 * whole offering queue.
 */
export async function countUnresolvedBiddablePlayers(
  db: Queryable,
  auctionId: string,
): Promise<number> {
  const result = await db.query<{ count: number }>(
    `select count(*)::int as count
       from "player_entry" pe
      where pe."auction_id" = $1 and not pe."is_representative"
        and pe."removed_at" is null
        and not exists (
          select 1 from "player_presentation" pp
           where pp."player_entry_id" = pe."id"
             and pp."state" in ('open', 'closing', 'sold', 'unsold'))
        and not exists (
          select 1 from "sale" s
           where s."player_entry_id" = pe."id" and s."reversed_at" is null)`,
    [auctionId],
  );
  return result.rows[0]?.count ?? 0;
}

export interface UnsoldPoolEntry {
  displayName: string;
  playerEntryId: string;
  startingPrice: number;
  tierId: null | string;
}

/**
 * The unresolved Unsold Pool. A Player keeps the Starting Price frozen when it
 * was first offered, so a reoffer cannot change the price.
 */
export async function loadUnsoldPool(
  db: Queryable,
  auctionId: string,
  defaultStartingPrice: number,
): Promise<UnsoldPoolEntry[]> {
  const result = await db.query<{
    display_name: string;
    player_entry_id: string;
    starting_price: null | number;
    starting_price_override: null | number;
    tier_id: null | string;
    tier_starting_price: null | number;
  }>(
    `select um."player_entry_id",
            pe."display_name",
            pe."tier_id",
            pe."starting_price_override",
            t."starting_price" as tier_starting_price,
            first_presentation."starting_price"
       from "unsold_membership" um
       join "player_entry" pe on pe."id" = um."player_entry_id"
       left join "tier" t on t."id" = pe."tier_id"
       left join lateral (
         select pp."starting_price" from "player_presentation" pp
          where pp."player_entry_id" = pe."id"
          order by pp."opened_at" asc, pp."created_at" asc
          limit 1
       ) first_presentation on true
      where um."auction_id" = $1 and um."resolved_at" is null
      order by pe."created_at" asc, pe."id" asc`,
    [auctionId],
  );

  return result.rows.map((row) => ({
    displayName: row.display_name,
    playerEntryId: row.player_entry_id,
    startingPrice:
      row.starting_price ??
      resolveOfferedStartingPrice({
        defaultStartingPrice,
        startingPriceOverride: row.starting_price_override,
        tierStartingPrice: row.tier_starting_price,
      }),
    tierId: row.tier_id,
  }));
}

export interface UnsoldRoundState {
  id: string;
  sequence: number;
}

/** The one open Unsold Round, or null when none is open. */
export async function loadOpenUnsoldRound(
  db: Queryable,
  auctionId: string,
): Promise<null | UnsoldRoundState> {
  const result = await db.query<UnsoldRoundState>(
    `select "id", "sequence" from "unsold_round"
      where "auction_id" = $1 and "status" = 'open'`,
    [auctionId],
  );
  return result.rows[0] ?? null;
}

/**
 * The Players already completed during one Unsold Round. Only a Sale or Unsold
 * result counts, so a returned Player can be offered again in the same round.
 */
export async function loadRoundOfferedPlayerIds(
  db: Queryable,
  roundId: string,
): Promise<Set<string>> {
  const result = await db.query<{ player_entry_id: string }>(
    `select distinct "player_entry_id" from "player_presentation"
      where "unsold_round_id" = $1 and "state" in ('sold', 'unsold')`,
    [roundId],
  );
  return new Set(result.rows.map((row) => row.player_entry_id));
}

export interface OpenSale {
  amount: number;
  playerDisplayName: string;
  playerEntryId: string;
  saleId: string;
  source: "bid" | "direct" | "forced";
  teamId: string;
  tierId: null | string;
}

/** Every committed Sale the Organizer may still reverse. */
export async function loadOpenSales(
  db: Queryable,
  auctionId: string,
): Promise<OpenSale[]> {
  const result = await db.query<{
    amount: number;
    display_name: string;
    id: string;
    player_entry_id: string;
    source: "bid" | "direct" | "forced";
    team_id: string;
    tier_id: null | string;
  }>(
    `select s."id", s."amount", s."source", s."team_id", s."player_entry_id",
            pe."display_name", pe."tier_id"
       from "sale" s
       join "player_entry" pe on pe."id" = s."player_entry_id"
      where s."auction_id" = $1 and s."reversed_at" is null
      order by s."created_at" asc, s."id" asc`,
    [auctionId],
  );
  return result.rows.map((row) => ({
    amount: row.amount,
    playerDisplayName: row.display_name,
    playerEntryId: row.player_entry_id,
    saleId: row.id,
    source: row.source,
    teamId: row.team_id,
    tierId: row.tier_id,
  }));
}

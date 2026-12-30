import type { AuctionStatus, CloseMode, RulesMode } from "@/domain/auction";
import {
  loadTeamMinimumStates,
  PLAYER_CHANGEABLE_SQL,
  PLAYER_OFFERED_SQL,
} from "@/server/auction-query/progress";
import type { Queryable } from "@/server/database/queryable";

export interface ManagePersonView {
  email: string;
  name: string;
  userId: string;
}

export interface ManageTeamView {
  /** This Team's Budget, or null while the Rules are incomplete. */
  budget: null | number;
  id: string;
  invitation: null | { email: string };
  name: null | string;
  /** The Player Entry currently preassigned as this Team's Player Representative. */
  playerEntry: null | { displayName: string; id: string };
  position: number;
  representative: null | ManagePersonView;
  spentCredits: number;
}

/** An unsold Player that may be removed or moved to another Tier. */
export interface ManagePlayerView {
  displayName: string;
  id: string;
  tierId: null | string;
}

export interface ManageTierView {
  biddableCount: number;
  id: string;
  label: string;
  maxPerTeam: number;
  minPerTeam: number;
  offeredCount: number;
  position: number;
  startingPrice: number;
}

export interface AuctionManagement {
  auctionId: string;
  closeMode: CloseMode;
  canChangeConstraints: boolean;
  /** Empty unless the Auction is Paused. */
  changeablePlayers: ManagePlayerView[];
  canManageSetup: boolean;
  organizer: null | ManagePersonView;
  /** Player Entries that may still become a Player Representative. */
  selectableEntries: { displayName: string; id: string }[];
  revision: number;
  rules: {
    bidIncrement: null | number;
    budget: null | number;
    defaultStartingPrice: null | number;
    rosterMax: null | number;
    rosterMin: null | number;
    timedCloseSeconds: number;
  } | null;
  rulesMode: RulesMode;
  status: AuctionStatus;
  teams: ManageTeamView[];
  tiers: ManageTierView[];
}

const MANAGEABLE_STATUSES = ["draft", "ready", "paused"] as const;

function isManageable(status: AuctionStatus): boolean {
  return (MANAGEABLE_STATUSES as readonly AuctionStatus[]).includes(status);
}

/**
 * The state the Organizer's management page needs, or null when the caller
 * does not organize this Auction or it is not in a state a controlled change
 * may be made in. An unrelated Organizer and a missing Auction are
 * indistinguishable to the caller.
 */
export async function getAuctionManagementForOrganizer(
  db: Queryable,
  organizerId: string,
  auctionId: string,
): Promise<null | AuctionManagement> {
  const auctionResult = await db.query<{
    close_mode: CloseMode;
    hidden_at: Date | null;
    organizer_id: string;
    revision: number;
    rules_mode: RulesMode;
    status: AuctionStatus;
  }>(
    `select "organizer_id", "status", "revision", "rules_mode", "close_mode",
            "hidden_at"
       from "auction" where "id" = $1`,
    [auctionId],
  );
  const auction = auctionResult.rows[0];
  if (!auction || auction.organizer_id !== organizerId) return null;
  if (auction.hidden_at !== null) return null;
  if (!isManageable(auction.status)) return null;

  // Sequential reads keep this usable on a single transaction client.
  const teamsResult = await db.query<{
    id: string;
    name: null | string;
    position: number;
    representative_user_id: null | string;
  }>(
    `select "id", "name", "position", "representative_user_id"
       from "team" where "auction_id" = $1
      order by "position" asc, "created_at" asc, "id" asc`,
    [auctionId],
  );
  const entriesResult = await db.query<{
    display_name: string;
    id: string;
    is_representative: boolean;
    team_id: null | string;
  }>(
    `select pe."id", pe."display_name", pe."is_representative", pe."team_id"
       from "player_entry" pe
      where pe."auction_id" = $1 and pe."removed_at" is null
        and not exists (
          select 1 from "player_presentation" pp
           where pp."player_entry_id" = pe."id"
             and pp."state" in ('open', 'closing', 'sold', 'unsold'))
        and not exists (
          select 1 from "sale" s
           where s."player_entry_id" = pe."id" and s."reversed_at" is null)
      order by pe."created_at" asc, pe."id" asc`,
    [auctionId],
  );
  const rulesResult = await db.query<{
    bid_increment: null | number;
    budget: null | number;
    default_starting_price: null | number;
    roster_max: null | number;
    roster_min: null | number;
    timed_close_seconds: number;
  }>(
    `select "budget", "bid_increment", "roster_min", "roster_max",
            "default_starting_price", "timed_close_seconds"
       from "auction_rule_set" where "auction_id" = $1`,
    [auctionId],
  );
  const tiersResult = await db.query<{
    biddable_count: number;
    id: string;
    label: string;
    max_per_team: number;
    min_per_team: number;
    offered_count: number;
    position: number;
    starting_price: number;
  }>(
    `select t."id", t."label", t."position", t."starting_price",
            t."min_per_team", t."max_per_team",
            count(pe."id")::int as "biddable_count",
            count(pe."id") filter (
              where ${PLAYER_OFFERED_SQL})::int as "offered_count"
       from "tier" t
       left join "player_entry" pe
         on pe."tier_id" = t."id" and not pe."is_representative"
        and pe."removed_at" is null
      where t."auction_id" = $1
      group by t."id"
      order by t."position" asc`,
    [auctionId],
  );

  const representativeIds = [
    ...new Set(
      teamsResult.rows.flatMap((team) =>
        team.representative_user_id ? [team.representative_user_id] : [],
      ),
    ),
  ];
  const usersById = new Map<string, ManagePersonView>();
  if (representativeIds.length > 0) {
    const users = await db.query<{
      email: string;
      id: string;
      name: string;
    }>(
      `select "id", "name", "email" from "user" where "id" = any($1::text[])`,
      [representativeIds],
    );
    for (const user of users.rows) {
      usersById.set(user.id, {
        email: user.email,
        name: user.name,
        userId: user.id,
      });
    }
  }

  const organizerResult = await db.query<{
    email: string;
    id: string;
    name: string;
  }>(`select "id", "name", "email" from "user" where "id" = $1`, [
    auction.organizer_id,
  ]);
  const organizerRow = organizerResult.rows[0];

  const playerRepResult = await db.query<{
    display_name: string;
    id: string;
    team_id: string;
  }>(
    `select "id", "display_name", "team_id"
       from "player_entry"
      where "auction_id" = $1 and "is_representative" and "team_id" is not null`,
    [auctionId],
  );
  const playerEntryByTeam = new Map(
    playerRepResult.rows.map((row) => [
      row.team_id,
      { displayName: row.display_name, id: row.id },
    ]),
  );

  const invitations = await db.query<{
    invited_email: string;
    team_id: string;
  }>(
    `select "team_id", "invited_email" from "team_invitation"
      where "auction_id" = $1 and "status" = 'pending' and "expires_at" > now()`,
    [auctionId],
  );
  const invitationByTeam = new Map(
    invitations.rows.map((row) => [row.team_id, row.invited_email]),
  );

  const teamStates = new Map(
    (await loadTeamMinimumStates(db, auctionId, [])).map((state) => [
      state.id,
      state,
    ]),
  );
  const changeable =
    auction.status === "paused"
      ? await db.query<ManagePlayerView>(
          `select pe."id", pe."display_name" as "displayName",
                  pe."tier_id" as "tierId"
             from "player_entry" pe
             left join "tier" t on t."id" = pe."tier_id"
            where pe."auction_id" = $1 and ${PLAYER_CHANGEABLE_SQL}
            order by t."position" asc nulls last, pe."display_name" asc,
                     pe."id" asc`,
          [auctionId],
        )
      : null;

  const teams: ManageTeamView[] = teamsResult.rows.map((team) => ({
    budget: teamStates.get(team.id)?.budget ?? null,
    id: team.id,
    invitation: invitationByTeam.has(team.id)
      ? { email: invitationByTeam.get(team.id)! }
      : null,
    name: team.name,
    playerEntry: playerEntryByTeam.get(team.id) ?? null,
    position: team.position,
    representative: team.representative_user_id
      ? (usersById.get(team.representative_user_id) ?? null)
      : null,
    spentCredits: teamStates.get(team.id)?.spentCredits ?? 0,
  }));

  return {
    auctionId,
    canChangeConstraints: auction.status === "paused",
    changeablePlayers: changeable?.rows ?? [],
    canManageSetup: true,
    closeMode: auction.close_mode,
    organizer: organizerRow
      ? {
          email: organizerRow.email,
          name: organizerRow.name,
          userId: organizerRow.id,
        }
      : null,
    revision: auction.revision,
    rules: rulesResult.rows[0]
      ? {
          bidIncrement: rulesResult.rows[0].bid_increment,
          budget: rulesResult.rows[0].budget,
          defaultStartingPrice: rulesResult.rows[0].default_starting_price,
          rosterMax: rulesResult.rows[0].roster_max,
          rosterMin: rulesResult.rows[0].roster_min,
          timedCloseSeconds: rulesResult.rows[0].timed_close_seconds,
        }
      : null,
    rulesMode: auction.rules_mode,
    selectableEntries: entriesResult.rows
      .filter((entry) => !entry.is_representative || entry.team_id === null)
      .map((entry) => ({ displayName: entry.display_name, id: entry.id })),
    status: auction.status,
    teams,
    tiers: tiersResult.rows.map((tier) => ({
      biddableCount: tier.biddable_count,
      id: tier.id,
      label: tier.label,
      maxPerTeam: tier.max_per_team,
      minPerTeam: tier.min_per_team,
      offeredCount: tier.offered_count,
      position: tier.position,
      startingPrice: tier.starting_price,
    })),
  };
}

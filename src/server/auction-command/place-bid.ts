import { randomUUID } from "node:crypto";

import type { Pool } from "pg";

import type { AuctionStatus, RulesMode } from "@/domain/auction";
import {
  ANTI_SNIPE_SECONDS,
  BID_REJECTION_MESSAGES,
  nextBidAmount,
  type BidRejectionReason,
} from "@/domain/live";
import type { LiveDeltaEvent } from "@/domain/live-delta";
import {
  bidKeepsLegalCompletion,
  FEASIBILITY_SQL,
  type FeasibilityDocument,
  toFeasibility,
} from "@/server/auction-command/legal-completion-check";
import type { LiveCommandOutcome } from "@/server/auction-command/live-command";
import { isUniqueViolation } from "@/server/database/pg-error";
import type { Queryable } from "@/server/database/queryable";

export interface PlaceBidInput {
  actorUserId: string;
  amount: number;
  auctionId: string;
  commandId: string;
  expectedRevision: number;
  presentationId: string;
  teamId: string;
}

export interface PlaceBidResult {
  amount: number;
  bidAttemptId: string;
  /** The committed change as it is broadcast. Absent on a replayed command. */
  delta?: LiveDeltaEvent;
  presentationId: string;
  teamId: string;
}

type StoredBidOutcome =
  | {
      amount: number;
      bidAttemptId: string;
      presentationId: string;
      status: "accepted";
      teamId: string;
    }
  | { reason: BidRejectionReason; status: "rejected" };

/**
 * A Bid that keeps losing its commit to other changes gives up as stale rather
 * than looping. One retry is normal: it reads why the first commit was refused.
 */
const MAX_ATTEMPTS = 3;

interface BidStateRow {
  bid_increment: null | number;
  command: null | { actor_user_id: null | string; result: StoredBidOutcome };
  feasibility: FeasibilityDocument;
  leader: null | { amount: number; team_id: string };
  presentation: null | {
    expired: boolean;
    id: string;
    player_entry_id: string;
    starting_price: number;
    state: string;
    tier_id: null | string;
  };
  represents_team: boolean;
  revision: number;
  rules_mode: RulesMode;
  status: AuctionStatus;
}

/**
 * Everything one Bid is judged against, read in a single statement. One
 * statement sees one committed state, so every fact belongs to `revision`.
 */
async function loadBidState(
  db: Queryable,
  input: PlaceBidInput,
): Promise<BidStateRow | null> {
  const result = await db.query<BidStateRow>(
    `select a."status", a."revision", a."rules_mode",
            exists (
              select 1 from "team" t
               where t."id" = $2 and t."auction_id" = a."id"
                 and t."representative_user_id" = $3) as represents_team,
            (select json_build_object(
                      'actor_user_id', c."actor_user_id", 'result', c."result")
               from "auction_command" c
              where c."auction_id" = a."id" and c."command_id" = $4) as command,
            (select json_build_object(
                      'id', pp."id",
                      'player_entry_id', pp."player_entry_id",
                      'tier_id', pp."tier_id",
                      'starting_price', pp."starting_price",
                      'state', pp."state",
                      'expired', coalesce(now() >= pp."warning_deadline", false)
                              or coalesce(now() >= pp."close_deadline", false))
               from "player_presentation" pp
              where pp."id" = $5 and pp."auction_id" = a."id") as presentation,
            (select json_build_object(
                      'amount', b."amount", 'team_id', b."team_id")
               from "bid_attempt" b
              where b."presentation_id" = $5 and b."status" = 'accepted'
              order by b."amount" desc limit 1) as leader,
            (select ars."bid_increment" from "auction_rule_set" ars
              where ars."auction_id" = a."id") as bid_increment,
            ${FEASIBILITY_SQL} as feasibility
       from "auction" a where a."id" = $1`,
    [
      input.auctionId,
      input.teamId,
      input.actorUserId,
      input.commandId,
      input.presentationId,
    ],
  );
  return result.rows[0] ?? null;
}

/** The first Rule the Bid breaks, or null when it may be committed. */
function findRuleViolation(
  state: BidStateRow,
  presentation: NonNullable<BidStateRow["presentation"]>,
  input: PlaceBidInput,
): BidRejectionReason | null {
  const { amount, teamId } = input;
  const minimum = nextBidAmount({
    bidIncrement: state.bid_increment ?? 0,
    currentAmount: state.leader?.amount ?? null,
    startingPrice: presentation.starting_price,
  });
  if (state.leader?.team_id === teamId) return "already_leading";
  if (!Number.isInteger(amount) || amount < minimum) return "wrong_amount";

  // An Auction cannot be Live without complete Rules.
  const feasibility = toFeasibility(state.feasibility);
  const team = feasibility?.teams.find((candidate) => candidate.id === teamId);
  if (!feasibility || !team) return "no_legal_completion";

  if (team.spent + amount > team.budget) return "insufficient_budget";
  if (team.preassignedTotal + 1 > feasibility.rosterMax)
    return "roster_max_reached";
  const tierIndex = feasibility.tiers.findIndex(
    (tier) => tier.id === presentation.tier_id,
  );
  if (
    tierIndex >= 0 &&
    team.preassignedByTier[tierIndex]! + 1 >
      feasibility.tiers[tierIndex]!.max_per_team
  )
    return "tier_max_reached";

  const possible = bidKeepsLegalCompletion(feasibility, {
    amount,
    excludePlayerEntryId: presentation.player_entry_id,
    playerTierId: presentation.tier_id,
    rulesMode: state.rules_mode,
    teamId,
  });
  return possible ? null : "no_legal_completion";
}

/** Formats a database time exactly as `Date.toISOString` does. */
function isoSql(expression: string): string {
  return `to_char(${expression} at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
}

/**
 * Commits a judged Bid, or returns null when the state it was judged against is
 * no longer current.
 *
 * The `bumped` update takes the Auction row lock and compares the revision in
 * the same step. Every shared change to a Live Auction advances the revision, so
 * an unchanged revision proves that the Budget, Roster, leader, and Legal
 * Completion facts the Bid was judged on still hold. The deadline is the one
 * fact that changes without a revision, so it is checked again here against
 * database time. Every other write selects from `bumped` and therefore happens
 * only when that update matched; the statement is its own transaction, so the
 * row lock is never held across a network round trip.
 */
async function commitBid(
  db: Queryable,
  input: PlaceBidInput,
  bidIncrement: number,
): Promise<LiveCommandOutcome<PlaceBidResult> | null> {
  const result: PlaceBidResult = {
    amount: input.amount,
    bidAttemptId: randomUUID(),
    presentationId: input.presentationId,
    teamId: input.teamId,
  };
  const committed = await db.query<{
    payload: Record<string, unknown>;
    revision: number;
  }>(
    `with bumped as (
       update "auction" a
          set "revision" = a."revision" + 1, "updated_at" = now()
        where a."id" = $1::uuid and a."status" = 'live'
          and a."revision" = $2::integer
          and exists (
            select 1 from "team" t
             where t."id" = $3::uuid and t."auction_id" = a."id"
               and t."representative_user_id" = $4::text)
          and exists (
            select 1 from "player_presentation" pp
             where pp."id" = $5::uuid and pp."auction_id" = a."id"
               and pp."state" in ('open', 'closing')
               and (pp."warning_deadline" is null or now() < pp."warning_deadline")
               and (pp."close_deadline" is null or now() < pp."close_deadline"))
       returning a."id", a."revision"
     ),
     -- A valid Bid during a Manual Close warning cancels the warning and reopens
     -- bidding. A valid Bid inside the final seconds of a Timed Close moves the
     -- deadline to database time plus the response window, so a last-second Bid
     -- always allows a reply.
     target as (
       select pp."id", bumped."revision",
              pp."state" = 'closing' or pp."warning_deadline" is not null
                as reopens,
              case when pp."state" = 'open' and pp."warning_deadline" is null
                    and now() >= pp."close_deadline"
                                 - $6::integer * interval '1 second'
                   then now() + $6::integer * interval '1 second'
                   else pp."close_deadline" end as close_deadline
         from "player_presentation" pp cross join bumped
        where pp."id" = $5::uuid
     ),
     moved as (
       update "player_presentation" pp
          set "state" = 'open', "warning_deadline" = null,
              "close_deadline" = target.close_deadline, "updated_at" = now()
         from target
        where pp."id" = target."id"
          and (target.reopens
               or pp."close_deadline" is distinct from target.close_deadline)
     ),
     attempt as (
       insert into "bid_attempt"
           ("id", "auction_id", "presentation_id", "team_id", "actor_user_id",
            "command_id", "amount", "status")
       select $7::uuid, $1::uuid, $5::uuid, $3::uuid, $4::text, $8::text,
              $9::integer, 'accepted'
         from bumped
     ),
     ledger as (
       insert into "auction_command"
           ("auction_id", "command_id", "actor_user_id", "kind", "result")
       select $1::uuid, $8::text, $4::text, 'place_bid', $10::jsonb from bumped
     ),
     audit as (
       insert into "audit_entry"
           ("auction_id", "actor_user_id", "action", "details")
       select $1::uuid, $4::text, 'place_bid',
              jsonb_build_object('amount', $9::integer,
                'presentationId', $5::uuid, 'teamId', $3::uuid)
         from bumped
     )
     -- The payload is broadcast as the delta observers apply, so it carries
     -- everything the console needs to advance without a full snapshot pull.
     insert into "auction_outbox_event"
         ("auction_id", "revision", "kind", "payload")
     select $1::uuid, target."revision", 'bid_accepted',
            jsonb_build_object(
              'amount', $9::integer,
              'bidAttemptId', $7::uuid,
              'closeDeadline', ${isoSql("target.close_deadline")},
              'nextBidAmount', $9::integer + $11::integer,
              'presentationId', $5::uuid,
              'serverTime', ${isoSql("now()")},
              'teamId', $3::uuid)
       from target
     returning "revision", "payload"`,
    [
      input.auctionId,
      input.expectedRevision,
      input.teamId,
      input.actorUserId,
      input.presentationId,
      ANTI_SNIPE_SECONDS,
      result.bidAttemptId,
      input.commandId,
      input.amount,
      JSON.stringify({
        ...result,
        status: "accepted",
      } satisfies StoredBidOutcome),
      bidIncrement,
    ],
  );
  const row = committed.rows[0];
  if (!row) return null;
  return {
    result: {
      ...result,
      delta: {
        kind: "bid_accepted",
        payload: row.payload,
        revision: row.revision,
      },
    },
    revision: row.revision,
    status: "accepted",
  };
}

/** Preserves a Rejected Bid and its replayable result in one statement. */
async function recordRejection(
  db: Queryable,
  input: PlaceBidInput,
  presentationId: null | string,
  reason: BidRejectionReason,
): Promise<void> {
  await db.query(
    `with attempt as (
       insert into "bid_attempt"
           ("auction_id", "presentation_id", "team_id", "actor_user_id",
            "command_id", "amount", "status", "reason")
       select $1::uuid, $2::uuid, $3::uuid, $4::text, $5::text, $6::integer,
              'rejected', $7::text
        where $2::uuid is not null
     )
     insert into "auction_command"
         ("auction_id", "command_id", "actor_user_id", "kind", "result")
     values ($1::uuid, $5::text, $4::text, 'place_bid', $8::jsonb)`,
    [
      input.auctionId,
      presentationId,
      input.teamId,
      input.actorUserId,
      input.commandId,
      input.amount,
      reason,
      JSON.stringify({ reason, status: "rejected" } satisfies StoredBidOutcome),
    ],
  );
}

/**
 * Submits a Bid for one Team. The actor and Team are derived from the session; a
 * Bid is validated against lifecycle, the current Presentation, database time,
 * the price, the leader, the Team's Budget and maximums, and Legal Completion.
 * Accepted and rejected attempts are preserved; a duplicate command ID replays
 * its original result.
 *
 * Validation happens before the Auction row is locked, and the commit succeeds
 * only at the exact revision that was validated. Simultaneous Bids therefore
 * queue for one short statement instead of for each other's validation, and
 * PostgreSQL still decides the order.
 */
export async function placeBid(
  pool: Pool,
  input: PlaceBidInput,
): Promise<LiveCommandOutcome<PlaceBidResult>> {
  let revision = input.expectedRevision;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const state = await loadBidState(pool, input);
    if (!state) return { status: "unauthorized" };
    ({ revision } = state);

    if (!state.represents_team) return reject("not_representative", revision);
    if (state.command) {
      return state.command.actor_user_id === input.actorUserId
        ? replayStored(state.command.result, revision)
        : { status: "unauthorized" };
    }

    const { presentation } = state;
    let reason: BidRejectionReason | null;
    if (state.status === "paused") reason = "auction_paused";
    else if (state.status !== "live")
      return reject("auction_not_live", revision);
    else if (input.expectedRevision !== revision) reason = "stale_revision";
    else if (
      !presentation ||
      (presentation.state !== "open" && presentation.state !== "closing")
    )
      return reject("presentation_missing", revision);
    else if (presentation.expired) reason = "deadline_passed";
    else reason = findRuleViolation(state, presentation, input);

    try {
      if (reason) {
        await recordRejection(pool, input, presentation?.id ?? null, reason);
        return reject(reason, revision);
      }
      const accepted = await commitBid(pool, input, state.bid_increment ?? 0);
      if (accepted) return accepted;
    } catch (error) {
      // The same command ID committed first; the next read replays its result.
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return reject("stale_revision", revision);
}

function reject(
  reason: BidRejectionReason,
  revision: number,
): LiveCommandOutcome<PlaceBidResult> {
  return {
    message: BID_REJECTION_MESSAGES[reason],
    reason,
    revision,
    status: "rejected",
  };
}

function replayStored(
  stored: StoredBidOutcome,
  revision: number,
): LiveCommandOutcome<PlaceBidResult> {
  if (stored.status === "accepted") {
    return {
      result: {
        amount: stored.amount,
        bidAttemptId: stored.bidAttemptId,
        presentationId: stored.presentationId,
        teamId: stored.teamId,
      },
      revision,
      status: "replayed",
    };
  }
  return {
    message: BID_REJECTION_MESSAGES[stored.reason],
    reason: stored.reason,
    revision,
    status: "rejected",
  };
}

"use server";

import { randomUUID } from "node:crypto";

import { after } from "next/server";

import type { RulesMode } from "@/domain/auction";
import type { LivePlayerDetails, LiveSnapshot } from "@/domain/live";
import type { LiveDeltaEvent } from "@/domain/live-delta";
import {
  beginManualClose,
  cancelManualClose,
  finalizePresentation,
} from "@/server/auction-command/close-player";
import {
  cancelHighestBid,
  directSale,
  reverseSale,
} from "@/server/auction-command/corrections";
import {
  completeAuction,
  pauseAuction,
  resumeAuction,
} from "@/server/auction-command/lifecycle";
import type { LiveCommandOutcome } from "@/server/auction-command/live-command";
import { placeBid } from "@/server/auction-command/place-bid";
import { chooseLivePlayerDetails } from "@/server/auction-command/live-player-details";
import {
  loadEligiblePlayers,
  type EligiblePlayer,
  returnActivePlayer,
  selectPlayer,
} from "@/server/auction-command/select-player";
import {
  activateTier,
  closeUnsoldPool,
  requestConstrainedMatching,
  startUnsoldRound,
} from "@/server/auction-command/tier-progress";
import { resolveRemainingTierPlayer } from "@/server/auction-command/tier-resolution";
import {
  getLivePlayerDetails,
  getLiveSnapshot,
  resolveLiveRole,
} from "@/server/auction-query/live-snapshot";
import { loadOpenUnsoldRound } from "@/server/auction-query/progress";
import { getCurrentSession } from "@/server/auth/session";
import { getPool } from "@/server/database/pool";
import { grantRealtimeAccess } from "@/server/realtime/grant";
import { notifyRevision } from "@/server/realtime/notify-revision";

export type LiveOutcomeView =
  | { notice?: string; status: "accepted" | "replayed" }
  | { message: string; reason: string; status: "rejected" }
  | { status: "unauthorized" };

export interface LiveActionPayload {
  /** The committed change, sent instead of a snapshot when it is sufficient. */
  delta?: LiveDeltaEvent;
  outcome: LiveOutcomeView;
  /** The command was decided, but its fresh state could not be read. */
  resync?: true;
  snapshot: LiveSnapshot | null;
}

function viewOutcome(
  outcome: LiveCommandOutcome<unknown>,
  notice?: string,
): LiveOutcomeView {
  if (outcome.status === "accepted" || outcome.status === "replayed") {
    return { notice, status: outcome.status };
  }
  if (outcome.status === "rejected") {
    return {
      message: outcome.message,
      reason: outcome.reason,
      status: "rejected",
    };
  }
  return { status: "unauthorized" };
}

/**
 * Notifies participants and returns the caller's fresh snapshot.
 *
 * The command is already decided here. Failing now would tell the Organizer
 * that a committed Sale never happened, so a snapshot that cannot be read only
 * asks the console to fetch it again.
 */
async function settle(
  auctionId: string,
  userId: string,
  outcome: LiveCommandOutcome<unknown>,
  notice?: string,
): Promise<LiveActionPayload> {
  const pool = getPool();
  const [, read] = await Promise.all([
    notifyRevision(pool, auctionId),
    getLiveSnapshot(pool, userId, auctionId).then(
      (access) => ({ access, failed: false }),
      (error: unknown) => {
        console.error("Snapshot after a live command failed", error);
        return { access: null, failed: true };
      },
    ),
  ]);
  return {
    outcome: viewOutcome(outcome, notice),
    ...(read.failed ? { resync: true as const } : {}),
    snapshot: read.access?.snapshot ?? null,
  };
}

/** The Players an Organizer may offer next, for manual selection. */
export async function loadEligiblePlayersAction(
  auctionId: string,
): Promise<EligiblePlayer[] | null> {
  const session = await getCurrentSession();
  if (!session) return null;

  const pool = getPool();
  const auction = await pool.query<{
    active_tier_id: null | string;
    organizer_id: string;
    rules_mode: RulesMode;
    status: string;
  }>(
    `select "organizer_id", "rules_mode", "active_tier_id", "status"
       from "auction" where "id" = $1`,
    [auctionId],
  );
  const row = auction.rows[0];
  if (!row || row.organizer_id !== session.user.id) return null;
  if (row.status !== "live" && row.status !== "paused") return null;

  const rules = await pool.query<{ default_starting_price: null | number }>(
    `select "default_starting_price" from "auction_rule_set" where "auction_id" = $1`,
    [auctionId],
  );
  const round = await loadOpenUnsoldRound(pool, auctionId);

  return loadEligiblePlayers(
    pool,
    auctionId,
    row.rules_mode,
    row.active_tier_id,
    rules.rows[0]?.default_starting_price ?? 0,
    round?.id ?? null,
  );
}

export async function realtimeGrantAction(auctionId: string): Promise<null | {
  channel: string;
  expiresAt: string;
  token: string;
}> {
  const session = await getCurrentSession();
  if (!session) return null;
  return grantRealtimeAccess(getPool(), session.user.id, auctionId);
}

export async function selectPlayerAction(
  auctionId: string,
  input: {
    expectedRevision: number;
    playerEntryId?: null | string;
    selectionMethod: "manual" | "random";
  },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await selectPlayer(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    playerEntryId: input.playerEntryId ?? null,
    selectionMethod: input.selectionMethod,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function returnPlayerAction(
  auctionId: string,
  input: { expectedRevision: number; presentationId: string; reason: string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await returnActivePlayer(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    presentationId: input.presentationId,
    reason: input.reason,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function placeBidAction(
  auctionId: string,
  input: {
    amount: number;
    expectedRevision: number;
    presentationId: string;
    teamId: string;
  },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await placeBid(getPool(), {
    actorUserId: session.user.id,
    amount: input.amount,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    presentationId: input.presentationId,
    teamId: input.teamId,
  });
  if (outcome.status !== "accepted" || !outcome.result.delta)
    return settle(auctionId, session.user.id, outcome);

  // The bidder already shows the revision this Bid was accepted against, so the
  // committed change is all it needs. The broadcast starts now, but the bidder
  // does not wait for it; `after` keeps the function alive until it finishes.
  const broadcast = notifyRevision(getPool(), auctionId);
  after(() => broadcast);
  return {
    delta: outcome.result.delta,
    outcome: viewOutcome(outcome),
    snapshot: null,
  };
}

export async function beginCloseAction(
  auctionId: string,
  input: { expectedRevision: number; presentationId: string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await beginManualClose(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    presentationId: input.presentationId,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function cancelCloseAction(
  auctionId: string,
  input: { expectedRevision: number; presentationId: string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await cancelManualClose(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    presentationId: input.presentationId,
  });
  return settle(auctionId, session.user.id, outcome);
}

/**
 * The due-only wake-up. Any participant's client may call it when a countdown
 * reaches zero; the command finalizes only a Presentation whose database
 * deadline has passed, and duplicate callers still produce one outcome.
 */
export async function finalizeAction(
  auctionId: string,
  input: { presentationId?: null | string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await finalizePresentation(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    presentationId: input.presentationId ?? null,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function pauseAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await pauseAuction(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function resumeAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await resumeAuction(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function activateTierAction(
  auctionId: string,
  input: { expectedRevision: number; tierId: string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await activateTier(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    tierId: input.tierId,
  });
  return settle(auctionId, session.user.id, outcome);
}

export async function startUnsoldRoundAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await startUnsoldRound(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  return settle(auctionId, session.user.id, outcome, "Unsold Round opened.");
}

export async function closeUnsoldPoolAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await closeUnsoldPool(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  return settle(
    auctionId,
    session.user.id,
    outcome,
    outcome.status === "accepted" && outcome.result.kind === "forced"
      ? "Forced Assignment created."
      : "Unsold Pool closed.",
  );
}

export async function requestMatchingAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await requestConstrainedMatching(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  const count =
    outcome.status === "accepted" ? outcome.result.assignments.length : 0;
  return settle(
    auctionId,
    session.user.id,
    outcome,
    count === 1
      ? "One Forced Assignment created."
      : `${count} Forced Assignments created.`,
  );
}

export async function completeAuctionAction(
  auctionId: string,
  input: { expectedRevision: number },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await completeAuction(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
  });
  return settle(auctionId, session.user.id, outcome, "Auction completed.");
}

export async function cancelBidAction(
  auctionId: string,
  input: {
    expectedRevision: number;
    presentationId: string;
    reason: string;
  },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await cancelHighestBid(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    presentationId: input.presentationId,
    reason: input.reason,
  });
  return settle(auctionId, session.user.id, outcome, "Highest Bid cancelled.");
}

export async function reverseSaleAction(
  auctionId: string,
  input: { expectedRevision: number; reason: string; saleId: string },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await reverseSale(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    reason: input.reason,
    saleId: input.saleId,
  });
  return settle(auctionId, session.user.id, outcome, "Sale reversed.");
}

export async function resolveRemainingTierPlayerAction(
  auctionId: string,
  input: {
    expectedRevision: number;
    playerEntryId: string;
    pricing: "average" | "base";
    teamId: string;
    tierId: string;
  },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await resolveRemainingTierPlayer(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    playerEntryId: input.playerEntryId,
    pricing: input.pricing,
    teamId: input.teamId,
    tierId: input.tierId,
  });
  return settle(
    auctionId,
    session.user.id,
    outcome,
    outcome.status === "accepted"
      ? `Sold for ${outcome.result.amount.toLocaleString()} Credits.`
      : undefined,
  );
}

export async function loadLivePlayerDetailsAction(
  auctionId: string,
  playerEntryId: string,
): Promise<LivePlayerDetails | null> {
  const session = await getCurrentSession();
  if (!session) return null;

  const role = await resolveLiveRole(getPool(), session.user.id, auctionId);
  if (!role) return null;

  return getLivePlayerDetails(getPool(), auctionId, playerEntryId);
}

export async function choosePlayerDetailsAction(
  auctionId: string,
  keys: string[],
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await chooseLivePlayerDetails(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    commandId: randomUUID(),
    keys,
  });
  return settle(
    auctionId,
    session.user.id,
    outcome,
    "Everyone now sees these Player details.",
  );
}

export async function directSaleAction(
  auctionId: string,
  input: {
    amount: number;
    expectedRevision: number;
    playerEntryId: string;
    reason: string;
    teamId: string;
  },
): Promise<LiveActionPayload> {
  const session = await getCurrentSession();
  if (!session) return { outcome: { status: "unauthorized" }, snapshot: null };

  const outcome = await directSale(getPool(), {
    actorUserId: session.user.id,
    auctionId,
    amount: input.amount,
    commandId: randomUUID(),
    expectedRevision: input.expectedRevision,
    playerEntryId: input.playerEntryId,
    reason: input.reason,
    teamId: input.teamId,
  });
  return settle(
    auctionId,
    session.user.id,
    outcome,
    outcome.status === "accepted"
      ? `Direct Sale: ${outcome.result.amount.toLocaleString()} Credits.`
      : undefined,
  );
}

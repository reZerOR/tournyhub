import type { Pool } from "pg";

import { isLiveStatus } from "@/domain/live";
import { activeDetailKeys } from "@/domain/live-player-details";
import {
  bumpRevision,
  findStoredCommand,
  type LiveCommandOutcome,
  lockLiveAuction,
  rejection,
  storeCommand,
  writeAuditEntry,
} from "@/server/auction-command/live-command";
import { loadPlayerDetailOptions } from "@/server/auction-query/live-player-details";

export interface ChooseLivePlayerDetailsInput {
  actorUserId: string;
  auctionId: string;
  commandId: string;
  keys: string[];
}

export interface ChooseLivePlayerDetailsResult {
  keys: string[];
}

/**
 * Chooses which Player details every participant sees beside a Player's name.
 *
 * It changes only what is displayed, so it is allowed while bidding runs and
 * takes no expected revision: during quick bidding the revision would always be
 * stale, and there is nothing in the choice for a Bid to invalidate. It still
 * advances the revision, which is how every console learns to refresh.
 */
export async function chooseLivePlayerDetails(
  pool: Pool,
  input: ChooseLivePlayerDetailsInput,
): Promise<LiveCommandOutcome<ChooseLivePlayerDetailsResult>> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const auction = await lockLiveAuction(client, input.auctionId);
    if (!auction || auction.organizerId !== input.actorUserId) {
      await client.query("rollback");
      return { status: "unauthorized" };
    }

    const stored = await findStoredCommand<ChooseLivePlayerDetailsResult>(
      client,
      input.auctionId,
      input.commandId,
    );
    if (stored) {
      await client.query("rollback");
      return stored.actorUserId === input.actorUserId
        ? {
            result: stored.result,
            revision: auction.revision,
            status: "replayed",
          }
        : { status: "unauthorized" };
    }

    if (!isLiveStatus(auction.status)) {
      await client.query("rollback");
      return rejection(
        "The Auction is not running.",
        "auction_not_live",
        auction.revision,
      );
    }

    const options = await loadPlayerDetailOptions(
      client,
      input.auctionId,
      auction.rulesMode,
    );
    const keys = activeDetailKeys(input.keys, options)!;
    if (keys.length !== new Set(input.keys).size) {
      await client.query("rollback");
      return rejection(
        "One of those details can no longer be shown. Choose again.",
        "unknown_detail",
        auction.revision,
      );
    }

    await client.query(
      `update "auction" set "live_player_details" = $2 where "id" = $1`,
      [input.auctionId, keys],
    );
    const revision = await bumpRevision(
      client,
      input.auctionId,
      "player_details_chosen",
      { keys },
    );
    await writeAuditEntry(client, {
      action: "choose_player_details",
      actorUserId: input.actorUserId,
      auctionId: input.auctionId,
      details: { keys },
    });

    const result: ChooseLivePlayerDetailsResult = { keys };
    await storeCommand(client, {
      actorUserId: input.actorUserId,
      auctionId: input.auctionId,
      commandId: input.commandId,
      kind: "choose_player_details",
      result,
    });
    await client.query("commit");
    return { result, revision, status: "accepted" };
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

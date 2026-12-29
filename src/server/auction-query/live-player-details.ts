import type { RulesMode } from "@/domain/auction";
import {
  playerDetailOptions,
  type PlayerDetailOption,
} from "@/domain/live-player-details";
import type { Queryable } from "@/server/database/queryable";

/** The details this Auction's Organizer may show beside each Player's name. */
export async function loadPlayerDetailOptions(
  db: Queryable,
  auctionId: string,
  rulesMode: RulesMode,
): Promise<PlayerDetailOption[]> {
  const fields = await db.query<{ id: string; label: string }>(
    `select "id", "label" from "custom_player_field"
      where "auction_id" = $1
      order by "created_at" asc, "id" asc`,
    [auctionId],
  );
  return playerDetailOptions({
    customFields: fields.rows,
    tiered: rulesMode === "tiered",
  });
}

import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import { chooseLivePlayerDetails } from "@/server/auction-command/live-player-details";
import { getLiveSnapshot } from "@/server/auction-query/live-snapshot";
import { buildLiveTieredAuction, type TieredLiveFixture } from "./live-support";
import { cleanupTestUsers, pool, resetLiveAuctions } from "./support";

afterAll(cleanupTestUsers);
beforeEach(resetLiveAuctions);
afterEach(resetLiveAuctions);

function choose(
  fixture: TieredLiveFixture,
  keys: string[],
  actorUserId = fixture.organizerId,
) {
  return chooseLivePlayerDetails(pool, {
    actorUserId,
    auctionId: fixture.auctionId,
    commandId: randomUUID(),
    keys,
  });
}

/** Gives the first Player a role, a Rank and a phone field. */
async function addDetails(fixture: TieredLiveFixture) {
  const playerId = fixture.players[0]!.id;
  await pool.query(
    `update "player_entry" set "role" = 'Duelist', "phone_number" = '+15550001111'
      where "id" = $1`,
    [playerId],
  );
  const ids: Record<string, string> = {};
  for (const [label, value] of [
    ["Rank", "Diamond"],
    ["Mobile", "+15550002222"],
  ] as const) {
    const field = await pool.query<{ id: string }>(
      `insert into "custom_player_field" ("auction_id", "label")
       values ($1, $2) returning "id"`,
      [fixture.auctionId, label],
    );
    ids[label] = field.rows[0]!.id;
    await pool.query(
      `insert into "player_entry_custom_value"
          ("player_entry_id", "custom_player_field_id", "value")
       values ($1, $2, $3)`,
      [playerId, ids[label], value],
    );
  }
  return { mobile: ids.Mobile!, playerId, rank: ids.Rank! };
}

async function view(fixture: TieredLiveFixture, userId: string) {
  return (await getLiveSnapshot(pool, userId, fixture.auctionId))!.snapshot;
}

describe("chooseLivePlayerDetails", () => {
  it("shows the chosen details to every participant", async () => {
    const fixture = await buildLiveTieredAuction("details-choose");
    const { playerId, rank } = await addDetails(fixture);

    const before = await view(fixture, fixture.redsRepUserId);
    expect(before.playerDetailKeys).toBeNull();
    expect(before.players.every((p) => p.details.length === 0)).toBe(true);

    // Given out of order; everyone sees the order of the options.
    const outcome = await choose(fixture, [rank, "tier", "role"]);
    expect(outcome).toMatchObject({
      result: { keys: ["role", "tier", rank] },
      revision: before.revision + 1,
      status: "accepted",
    });

    for (const userId of [fixture.organizerId, fixture.redsRepUserId]) {
      const snapshot = await view(fixture, userId);
      expect(snapshot.playerDetailKeys).toEqual(["role", "tier", rank]);
      const details = new Map(snapshot.players.map((p) => [p.id, p.details]));
      expect(details.get(playerId)).toEqual(["Duelist", "Bronze", "Diamond"]);
      // A Player without a value simply leaves it out.
      expect(details.get(fixture.players[1]!.id)).toEqual(["Bronze"]);
    }

    expect((await choose(fixture, [])).status).toBe("accepted");
    const cleared = await view(fixture, fixture.organizerId);
    expect(cleared.playerDetailKeys).toEqual([]);
    expect(cleared.players.every((p) => p.details.length === 0)).toBe(true);
  });

  it("never offers, accepts, or sends a phone number", async () => {
    const fixture = await buildLiveTieredAuction("details-phone");
    const { mobile, rank } = await addDetails(fixture);

    expect(await choose(fixture, ["role", mobile])).toMatchObject({
      reason: "unknown_detail",
      status: "rejected",
    });
    expect(await choose(fixture, ["phone_number"])).toMatchObject({
      reason: "unknown_detail",
    });

    // Even a field renamed to a phone label after it was chosen.
    await choose(fixture, [rank]);
    await pool.query(
      `update "custom_player_field" set "label" = 'Phone' where "id" = $1`,
      [rank],
    );
    const snapshot = await view(fixture, fixture.redsRepUserId);
    expect(snapshot.playerDetailKeys).toEqual([]);
    expect(snapshot.playerDetailOptions.map((option) => option.label)).toEqual([
      "Role",
      "Player ID",
      "Tier",
    ]);
    expect(JSON.stringify(snapshot)).not.toContain("+1555000");
  });

  it("refuses anyone but the Organizer, and an Auction that is not running", async () => {
    const fixture = await buildLiveTieredAuction("details-guards");
    expect(
      (await choose(fixture, ["role"], fixture.redsRepUserId)).status,
    ).toBe("unauthorized");

    await pool.query(
      `update "auction" set "status" = 'draft' where "id" = $1`,
      [fixture.auctionId],
    );
    expect(await choose(fixture, ["role"])).toMatchObject({
      reason: "auction_not_live",
    });
  });
});

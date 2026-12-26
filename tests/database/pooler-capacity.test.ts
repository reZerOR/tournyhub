import { randomUUID } from "node:crypto";

import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  beginManualClose,
  finalizePresentation,
} from "@/server/auction-command/close-player";
import { placeBid } from "@/server/auction-command/place-bid";
import { selectPlayer } from "@/server/auction-command/select-player";
import { getLiveSnapshot } from "@/server/auction-query/live-snapshot";
import { RetryingPool } from "@/server/database/retrying-pool";
import { startFakePooler } from "./fake-pooler";
import { buildLiveAuction, type LiveFixture } from "./live-support";
import { cleanupTestUsers, resetLiveAuctions } from "./support";

const DATABASE_URL = process.env.DATABASE_URL!;
/** What the free plan allows, and what the 2026-12-26 Auction ran into. */
const POOL_SIZE = 15;
const INSTANCES = 8;
const CONSOLES = 7;

beforeEach(resetLiveAuctions);
afterAll(async () => {
  await resetLiveAuctions();
  await cleanupTestUsers();
});

/** One pool per Function instance, taking turns the way requests land. */
function startInstances(url: string, PoolClass: typeof Pool) {
  const pools = Array.from(
    { length: INSTANCES },
    () =>
      new PoolClass({
        connectionString: url,
        connectionTimeoutMillis: 5_000,
        max: 3,
      }),
  );
  let turn = 0;
  return {
    end: () => Promise.all(pools.map((pool) => pool.end())),
    next: () => pools[turn++ % pools.length]!,
  };
}

function everyConsolePulls(fixture: LiveFixture, next: () => Pool) {
  const users = [
    fixture.organizerId,
    fixture.redsRepUserId,
    fixture.bluesRepUserId,
  ];
  return Promise.allSettled(
    Array.from({ length: CONSOLES }, (_, index) =>
      getLiveSnapshot(next(), users[index % 3]!, fixture.auctionId),
    ),
  );
}

describe("a Live Auction spread over many Function instances", () => {
  it("runs out of connections in session mode", async () => {
    const fixture = await buildLiveAuction("pooler-session");
    const pooler = await startFakePooler({
      databaseUrl: DATABASE_URL,
      mode: "session",
      poolSize: POOL_SIZE,
    });
    const instances = startInstances(pooler.url, Pool);
    try {
      const pulls = await everyConsolePulls(fixture, instances.next);
      expect(pooler.refused()).toBeGreaterThan(0);
      expect(pulls.some((pull) => pull.status === "rejected")).toBe(true);
    } finally {
      await instances.end();
      await pooler.close();
    }
  });

  it("sells a Player through a Manual Close in transaction mode", async () => {
    const fixture = await buildLiveAuction("pooler-transaction");
    const pooler = await startFakePooler({
      databaseUrl: DATABASE_URL,
      mode: "transaction",
      poolSize: POOL_SIZE,
    });
    const instances = startInstances(pooler.url, RetryingPool);
    const command = () => ({
      auctionId: fixture.auctionId,
      commandId: randomUUID(),
    });
    const expectEveryPull = async () => {
      const pulls = await everyConsolePulls(fixture, instances.next);
      expect(pulls.map((pull) => pull.status)).toEqual(
        Array(CONSOLES).fill("fulfilled"),
      );
    };

    try {
      await expectEveryPull();
      const offered = await selectPlayer(instances.next(), {
        ...command(),
        actorUserId: fixture.organizerId,
        expectedRevision: fixture.revision,
        playerEntryId: null,
        selectionMethod: "random",
      });
      if (offered.status !== "accepted") throw new Error(offered.status);
      const { presentationId } = offered.result;

      const bid = await placeBid(instances.next(), {
        ...command(),
        actorUserId: fixture.redsRepUserId,
        amount: 10,
        expectedRevision: offered.revision,
        presentationId,
        teamId: fixture.redsTeamId,
      });
      if (bid.status !== "accepted") throw new Error(bid.status);

      const closing = await beginManualClose(instances.next(), {
        ...command(),
        actorUserId: fixture.organizerId,
        expectedRevision: bid.revision,
        presentationId,
      });
      expect(closing.status).toBe("accepted");
      await new Promise((resolve) => setTimeout(resolve, 3_100));

      const [sale] = await Promise.all([
        finalizePresentation(instances.next(), {
          ...command(),
          actorUserId: fixture.organizerId,
          presentationId,
        }),
        expectEveryPull(),
      ]);
      expect(sale).toMatchObject({
        result: { amount: 10, kind: "sold", teamId: fixture.redsTeamId },
        status: "accepted",
      });
      await expectEveryPull();

      // More clients than database connections, and nobody was turned away.
      expect(pooler.peakClients()).toBeGreaterThan(POOL_SIZE);
      expect(pooler.refused()).toBe(0);
    } finally {
      await instances.end();
      await pooler.close();
    }
  });
});

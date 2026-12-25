import { randomUUID } from "node:crypto";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";

import nextEnv from "@next/env";
import { Client, Pool } from "pg";

/**
 * The Bid contention rehearsal.
 *
 * `rehearsal-live-auction.ts` awaits the Bids of one lot, so it measures how
 * much work a lot costs but not what simultaneous Bids do to each other. This
 * one fires every Team's Bid at the same instant and reports how long each
 * Representative waits for the committed answer.
 *
 * A loopback database hides the real cost: the time a Bid holds the Auction row
 * is mostly network round trips, and loopback has almost none. The script
 * therefore routes its connections through a local proxy that adds a fixed
 * round-trip time (`--rtt-ms`).
 *
 * It only runs against loopback, and deletes the synthetic Auction and Users it
 * creates:
 *   pnpm rehearsal:contention --rounds 30 --rtt-ms 5 \
 *     --database-url postgresql://postgres:postgres@127.0.0.1:54322/postgres
 */

const TEAM_COUNT = 10;
const TIERS = [
  { label: "E-Tier", max: 1, min: 1, players: 10, price: 200 },
  { label: "C-Tier", max: 2, min: 2, players: 20, price: 500 },
  { label: "S-Tier", max: 1, min: 1, players: 10, price: 2500 },
  { label: "A-Tier", max: 2, min: 0, players: 13, price: 1800 },
  { label: "B-Tier", max: 2, min: 0, players: 13, price: 1000 },
  { label: "D-Tier", max: 3, min: 1, players: 17, price: 400 },
] as const;

function flagValue(name: string): string | undefined {
  const inline = process.argv.find((value) => value.startsWith(`${name}=`));
  if (inline) return inline.slice(name.length + 1);
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function numberFlag(name: string, fallback: number): number {
  const raw = flagValue(name);
  const value = raw === undefined ? Number.NaN : Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function percentile(values: readonly number[], fraction: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0;
}

/**
 * A TCP proxy that delays each direction by half the round-trip time. Delivery
 * is driven by `setImmediate` because Windows timers are only accurate to about
 * 15 ms, which would swamp a delay of a few milliseconds.
 */
async function startDelayProxy(host: string, port: number, rttMs: number) {
  const queue: { data: Buffer; due: number; to: Socket }[] = [];
  let pumping = false;
  const pump = () => {
    const now = performance.now();
    while (queue.length > 0 && queue[0]!.due <= now) {
      const next = queue.shift()!;
      if (!next.to.destroyed) next.to.write(next.data);
    }
    if (queue.length > 0) setImmediate(pump);
    else pumping = false;
  };
  const relay = (from: Socket, to: Socket) => {
    from.on("data", (data: Buffer) => {
      queue.push({ data, due: performance.now() + rttMs / 2, to });
      if (!pumping) {
        pumping = true;
        setImmediate(pump);
      }
    });
    from.on("close", () => to.destroy());
    from.on("error", () => to.destroy());
  };
  const server = createServer((incoming) => {
    const outgoing = connect(port, host);
    incoming.setNoDelay(true);
    outgoing.setNoDelay(true);
    relay(incoming, outgoing);
    relay(outgoing, incoming);
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  return { port: (server.address() as AddressInfo).port, server };
}

async function main() {
  nextEnv.loadEnvConfig(process.cwd());
  const databaseUrl = new URL(
    flagValue("--database-url") ??
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  );
  if (!["127.0.0.1", "localhost"].includes(databaseUrl.hostname)) {
    throw new Error("This rehearsal only runs against a loopback database.");
  }
  const rounds = numberFlag("--rounds", 30);
  const rttMs = numberFlag("--rtt-ms", 5);

  const { createDraftAuction } =
    await import("../src/server/auction-command/auction-command");
  const { createPlayerEntry } =
    await import("../src/server/auction-command/player-entries");
  const { placeBid } = await import("../src/server/auction-command/place-bid");
  const { syncAuctionReadiness } =
    await import("../src/server/auction-command/readiness");
  const { assignPlayerRepresentative } =
    await import("../src/server/auction-command/representatives");
  const { saveTieredRules } =
    await import("../src/server/auction-command/rules");
  const { selectPlayer } =
    await import("../src/server/auction-command/select-player");
  const { startAuction } =
    await import("../src/server/auction-command/start-auction");
  const { createTeam } = await import("../src/server/auction-command/teams");
  const { assignPlayerTier, createTier } =
    await import("../src/server/auction-command/tiers");

  const setup = new Pool({ connectionString: databaseUrl.href, max: 3 });
  const label = `contention-${Date.now()}`;
  const cleanup = async () => {
    await setup.query(
      `delete from "auction" where "title" like 'Rehearsal contention-%'`,
    );
    await setup.query(
      `delete from "user" where "email" like 'contention-%@example.com'`,
    );
  };
  const createUser = async (name: string): Promise<string> => {
    const id = randomUUID();
    await setup.query(
      `insert into "user" ("id", "name", "email", "emailVerified")
       values ($1, $2, $3, true)`,
      [id, name, `${label}-${name}@example.com`],
    );
    return id;
  };

  await cleanup();
  const proxy = await startDelayProxy(
    databaseUrl.hostname,
    Number(databaseUrl.port || 5432),
    rttMs,
  );
  const proxied = new URL(databaseUrl.href);
  proxied.hostname = "127.0.0.1";
  proxied.port = String(proxy.port);
  // Production gives every serverless instance its own small pool, so Bids do
  // not queue for a connection here either: only the row lock is contended.
  const pool = new Pool({ connectionString: proxied.href, max: TEAM_COUNT });

  try {
    const organizerId = await createUser("organizer");
    const auction = await createDraftAuction(setup, organizerId, {
      closeMode: "manual",
      game: "Rehearsal",
      rulesMode: "tiered",
      title: `Rehearsal ${label}`,
    });
    const representatives: { teamId: string; userId: string }[] = [];
    for (let index = 0; index < TEAM_COUNT; index += 1) {
      const team = await createTeam(setup, organizerId, auction.id, {
        name: `Team ${index + 1}`,
      });
      const userId = await createUser(`rep-${index + 1}`);
      const entry = await createPlayerEntry(setup, organizerId, auction.id, {
        displayName: `Rep ${index + 1}`,
      });
      await assignPlayerRepresentative(setup, organizerId, auction.id, {
        email: `${label}-rep-${index + 1}@example.com`,
        playerEntryId: entry!.id,
        teamId: team!.id,
      });
      representatives.push({ teamId: team!.id, userId });
    }
    let firstPlayerId: null | string = null;
    for (const tier of TIERS) {
      const created = await createTier(setup, organizerId, auction.id, {
        label: tier.label,
        maxPerTeam: tier.max,
        minPerTeam: tier.min,
        startingPrice: tier.price,
      });
      for (let index = 0; index < tier.players; index += 1) {
        const entry = await createPlayerEntry(setup, organizerId, auction.id, {
          displayName: `${tier.label} ${index + 1}`,
        });
        await assignPlayerTier(
          setup,
          organizerId,
          auction.id,
          entry!.id,
          created!.id,
        );
        firstPlayerId ??= entry!.id;
      }
    }
    await saveTieredRules(setup, organizerId, auction.id, {
      bidIncrement: 1,
      budget: 100_000,
      rosterMax: 10,
      rosterMin: 9,
      timedCloseSeconds: 30,
    });
    await syncAuctionReadiness(setup, organizerId, auction.id);
    const started = await startAuction(setup, organizerId, auction.id);
    if (!started) throw new Error("The rehearsal Auction could not start.");
    const offered = await selectPlayer(setup, {
      actorUserId: organizerId,
      auctionId: auction.id,
      commandId: randomUUID(),
      expectedRevision: started.revision,
      playerEntryId: firstPlayerId,
      selectionMethod: "manual",
    });
    if (offered.status !== "accepted") {
      throw new Error("The rehearsal Player could not be offered.");
    }

    // Open every connection first so connection setup is not measured.
    const warm = await Promise.all(
      Array.from({ length: TEAM_COUNT }, () => pool.connect()),
    );
    for (const client of warm) client.release();

    let statements = 0;
    // pg types `query` as a set of overloads; counting only needs to forward.
    const prototype = Client.prototype as unknown as {
      query: (...args: unknown[]) => unknown;
    };
    const originalQuery = prototype.query;
    prototype.query = function count(this: unknown, ...args: unknown[]) {
      statements += 1;
      return originalQuery.apply(this, args);
    };

    let amount = offered.result.startingPrice;
    let leader = -1;
    let revision = offered.revision;
    const bid = (index: number) =>
      placeBid(pool, {
        actorUserId: representatives[index]!.userId,
        amount,
        auctionId: auction.id,
        commandId: randomUUID(),
        expectedRevision: revision,
        presentationId: offered.result.presentationId,
        teamId: representatives[index]!.teamId,
      });

    // Alone: one Bid at a time, the cost of the command itself.
    const alone: number[] = [];
    for (let round = 0; round < rounds; round += 1) {
      const index = (leader + 1) % TEAM_COUNT;
      const startedAt = performance.now();
      const outcome = await bid(index);
      alone.push(performance.now() - startedAt);
      if (outcome.status !== "accepted") {
        throw new Error(`Unexpected outcome: ${JSON.stringify(outcome)}`);
      }
      ({ revision } = outcome);
      leader = index;
      amount += 1;
    }
    const statementsPerBid = statements / rounds;

    // Together: every other Team bids the same price at the same instant.
    const together: number[] = [];
    let accepted = 0;
    for (let round = 0; round < rounds; round += 1) {
      const bidders = representatives
        .map((_, index) => index)
        .filter((index) => index !== leader);
      const outcomes = await Promise.all(
        bidders.map(async (index) => {
          const startedAt = performance.now();
          const outcome = await bid(index);
          together.push(performance.now() - startedAt);
          return { index, outcome };
        }),
      );
      const winners = outcomes.filter(
        ({ outcome }) => outcome.status === "accepted",
      );
      if (winners.length !== 1) {
        throw new Error(`Expected one winner, found ${winners.length}.`);
      }
      accepted += 1;
      const winner = winners[0]!;
      if (winner.outcome.status === "accepted") ({ revision } = winner.outcome);
      leader = winner.index;
      amount += 1;
    }
    prototype.query = originalQuery;

    const report = (name: string, values: number[]) =>
      console.info(
        `${name.padEnd(28)} p50 ${percentile(values, 0.5).toFixed(1)} ms  p95 ${percentile(values, 0.95).toFixed(1)} ms  max ${Math.max(...values).toFixed(1)} ms`,
      );
    console.info(
      `Added round trip ${rttMs} ms, ${rounds} rounds, ${TEAM_COUNT} Teams`,
    );
    console.info(`Statements per accepted Bid  ${statementsPerBid.toFixed(1)}`);
    report("One Bid alone", alone);
    report(`${TEAM_COUNT - 1} Bids at once`, together);
    console.info(`Rounds with exactly one winner: ${accepted}/${rounds}`);
  } finally {
    await pool.end();
    proxy.server.close();
    await cleanup();
    await setup.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Rehearsal failed: ${error instanceof Error ? error.message : "unknown failure"}`,
  );
  process.exitCode = 1;
});

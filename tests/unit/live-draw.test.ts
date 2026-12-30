import { describe, expect, it } from "vitest";

import type { LiveActivePlayer, LiveSnapshot } from "@/domain/live";
import { minimumRosterReserve } from "@/domain/live";
import { closingCall } from "@/features/auctions/live/live-closing-calls";
import {
  drawCandidates,
  drawFor,
  hideDrawnPlayer,
  landingRotation,
  segmentAt,
} from "@/features/auctions/live/live-draw";

const player = (
  id: string,
  status: LiveSnapshot["players"][number]["status"],
  tierId: null | string = "gold",
) => ({
  amount: null,
  displayName: id,
  id,
  details: [],
  startingPrice: 10,
  status,
  teamId: null,
  tierId,
});

const active: LiveActivePlayer = {
  closeDeadline: null,
  displayName: "b",
  playerEntryId: "b",
  presentationId: "presentation-1",
  role: null,
  selectionMethod: "random",
  startingPrice: 10,
  state: "open",
  tierId: "gold",
  tierLabel: "Gold",
  warningDeadline: null,
};

function snapshot(overrides: Partial<LiveSnapshot> = {}): LiveSnapshot {
  return {
    activePlayer: null,
    activeTierId: "gold",
    currentBid: null,
    lifecycle: "live",
    players: [
      player("a", "waiting"),
      player("b", "waiting"),
      player("c", "sold"),
      player("d", "unsold"),
      player("e", "waiting", "silver"),
    ],
    rulesMode: "tiered",
    timedCloseSeconds: null,
    unsoldRound: null,
    ...overrides,
  } as LiveSnapshot;
}

describe("drawCandidates", () => {
  const ids = (overrides: Partial<LiveSnapshot>) =>
    drawCandidates(snapshot(overrides)).map((entry) => entry.id);

  it("follows the queue the server draws from", () => {
    expect(ids({})).toEqual(["a", "b"]);
    expect(ids({ rulesMode: "simple" })).toEqual(["a", "b", "e"]);
    expect(
      ids({
        unsoldRound: {
          eligibleCount: 1,
          id: "round",
          offeredCount: 0,
          sequence: 1,
        },
      }),
    ).toEqual(["d"]);
  });
});

describe("drawFor", () => {
  it("reveals the Player the server committed", () => {
    const draw = drawFor(snapshot(), snapshot({ activePlayer: active }));
    expect(draw?.winnerId).toBe("b");
    expect(draw?.names.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("always has the drawn Player on the wheel", () => {
    const previous = snapshot({ players: [player("a", "waiting")] });
    const draw = drawFor(previous, snapshot({ activePlayer: active }));
    expect(draw?.names.map((entry) => entry.id)).toContain("b");
  });

  it("never spins for a manual offer, a poll, a Bid, a pause, or one Player", () => {
    const next = snapshot({ activePlayer: active });
    expect(
      drawFor(
        snapshot(),
        snapshot({ activePlayer: { ...active, selectionMethod: "manual" } }),
      ),
    ).toBeNull();
    expect(drawFor(next, next)).toBeNull();
    expect(
      drawFor(
        snapshot(),
        snapshot({
          activePlayer: active,
          currentBid: { amount: 10, teamId: "red" },
        }),
      ),
    ).toBeNull();
    expect(
      drawFor(
        snapshot(),
        snapshot({ activePlayer: active, lifecycle: "paused" }),
      ),
    ).toBeNull();
    expect(
      drawFor(snapshot({ players: [player("b", "waiting")] }), next),
    ).toBeNull();
  });

  it("leaves most of a Timed Close for bidding", () => {
    const spin = (timedCloseSeconds: null | number) =>
      drawFor(
        snapshot(),
        snapshot({ activePlayer: active, timedCloseSeconds }),
      )!.durationMs;
    expect(spin(null)).toBe(3_800);
    expect(spin(16)).toBe(2_000);
    expect(spin(5)).toBe(900);
  });
});

it("hides the drawn Player from every panel until the wheel stops", () => {
  const hidden = hideDrawnPlayer(
    snapshot({ activePlayer: active, players: [player("b", "active")] }),
  );
  expect(hidden.activePlayer).toBeNull();
  expect(hidden.players[0]!.status).toBe("waiting");
});

describe("the wheel", () => {
  it("stops with the drawn Player under the pointer from any position", () => {
    for (const count of [2, 3, 7, 24, 120]) {
      for (const from of [0, 13.7, 359.9, 1_234.5]) {
        for (let index = 0; index < count; index += 1) {
          const to = landingRotation({ count, from, index, turns: 4 });
          expect(segmentAt(to, count)).toBe(index);
          expect(to - from).toBeGreaterThanOrEqual(3 * 360);
          expect(to - from).toBeLessThan(6 * 360);
        }
      }
    }
  });
});

it("makes three calls over the last three seconds", () => {
  expect([null, 20, 3.1, 3, 1.6, 1.5, 0.1, 0].map(closingCall)).toEqual([
    0, 0, 0, 1, 1, 2, 2, 3,
  ]);
});

describe("minimumRosterReserve", () => {
  const rules = { bidIncrement: 5, defaultStartingPrice: 10, minRoster: 5 };
  const base = {
    activeTierId: null,
    hasActivePlayer: false,
    rosterCount: 1,
    rules,
    tierCounts: {},
    tiers: [],
  };

  it("prices the open places of a Simple Rules Roster", () => {
    expect(minimumRosterReserve(base)).toBe(40);
    // Winning the Active Player fills one of those places.
    expect(minimumRosterReserve({ ...base, hasActivePlayer: true })).toBe(30);
    expect(minimumRosterReserve({ ...base, rosterCount: 9 })).toBe(0);
  });

  it("prices missing Tier minimums before the remaining places", () => {
    const tiers = [
      { id: "gold", minPerTeam: 1, startingPrice: 100 },
      { id: "silver", minPerTeam: 2, startingPrice: 20 },
    ];
    // Gold 1 x 100, Silver 2 x 20, one more place at the cheapest price.
    expect(minimumRosterReserve({ ...base, tiers })).toBe(160);
    expect(
      minimumRosterReserve({
        ...base,
        activeTierId: "gold",
        hasActivePlayer: true,
        tiers,
      }),
    ).toBe(60);
  });
});

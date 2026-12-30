import { describe, expect, it } from "vitest";

import type {
  LivePlayerSummary,
  LiveTeamPublicState,
  LiveTierProgress,
} from "@/domain/live";
import {
  directSaleBlock,
  directSaleGroups,
} from "@/features/auctions/live/live-direct-sale";

function player(
  id: string,
  tierId: null | string,
  status: LivePlayerSummary["status"] = "waiting",
): LivePlayerSummary {
  return {
    amount: null,
    details: [],
    displayName: id,
    id,
    startingPrice: 10,
    status,
    teamId: null,
    tierId,
  };
}

function tier(id: string, isActive = false): LiveTierProgress {
  return {
    biddableCount: 2,
    complete: false,
    id,
    isActive,
    label: id.toUpperCase(),
    maxPerTeam: 1,
    minPerTeam: 0,
    offeredCount: 0,
    position: 0,
    startingPrice: 10,
  };
}

const tiers = [tier("s", true), tier("a")];

const team: LiveTeamPublicState = {
  color: null,
  id: "reds",
  isLeader: false,
  name: "Reds",
  position: 0,
  remainingBudget: 50,
  rosterCount: 1,
  spentCredits: 0,
  tierCounts: { s: 1 },
};

describe("directSaleGroups", () => {
  it("lists sellable Players of every Tier, not only the Active one", () => {
    const groups = directSaleGroups({
      players: [
        player("waiting-s", "s"),
        player("sold-s", "s", "sold"),
        player("active-s", "s", "active"),
        player("unsold-a", "a", "unsold"),
        player("final-a", "a", "final_unsold"),
        player("rep", null, "preassigned"),
      ],
      tiers,
    });
    expect(
      groups.map((group) => [group.label, group.players.map(({ id }) => id)]),
    ).toEqual([
      ["S", ["waiting-s"]],
      ["A", ["unsold-a"]],
    ]);
  });

  it("uses one unnamed group when there are no Tiers", () => {
    expect(
      directSaleGroups({ players: [player("one", null)], tiers: [] }),
    ).toMatchObject([{ label: null, players: [{ id: "one" }] }]);
  });
});

describe("directSaleBlock", () => {
  const check = (overrides: Partial<Parameters<typeof directSaleBlock>[0]>) =>
    directSaleBlock({
      amount: 10,
      maxRoster: 3,
      player: player("a1", "a"),
      team,
      tiers,
      ...overrides,
    });

  it("follows the Roster, the chosen Player's Tier, and the Budget", () => {
    expect(check({})).toBeNull();
    expect(check({ player: player("s1", "s") })).toBe("tier");
    expect(check({ maxRoster: 1 })).toBe("roster");
    expect(check({ amount: 51 })).toBe("budget");
  });
});

import { describe, expect, it } from "vitest";

import { evaluateReadiness, type ReadinessTier } from "@/domain/readiness";
import { DEFAULT_TIMED_CLOSE_SECONDS } from "@/domain/live";
import {
  BUDGET_STYLE_NAMES,
  inferBudgetStyle,
  suggestAllRules,
  suggestNextTierPrice,
  suggestRosterRange,
  suggestRules,
  suggestTierLimits,
  type EnteredRules,
  type RuleSuggestionInput,
} from "@/domain/rule-suggestions";

const BLANK: EnteredRules = {
  bidIncrement: null,
  budget: null,
  defaultStartingPrice: null,
  rosterMax: null,
  rosterMin: null,
};

function simple({
  overrides = [],
  players,
  representatives = 0,
  teams,
}: {
  overrides?: number[];
  /** Every Player Entry, including Player Representatives. */
  players: number;
  representatives?: number;
  teams: number;
}): RuleSuggestionInput {
  return {
    players: Array.from({ length: players - representatives }, (_, index) => ({
      startingPrice: overrides[index] ?? 0,
      startingPriceOverride: overrides[index] ?? null,
      tierId: null,
    })),
    rulesMode: "simple",
    teams: Array.from({ length: teams }, (_, index) => ({
      id: `team-${index}`,
      name: `Team ${index}`,
      preassignedByTier: {},
      preassignedCount: index < representatives ? 1 : 0,
      representativeUserId: `user-${index}`,
    })),
    tiers: [],
  };
}

function tier(
  position: number,
  startingPrice: number,
  minPerTeam = 0,
  maxPerTeam = 1,
): ReadinessTier {
  return {
    id: `tier-${position}`,
    label: `Tier ${position}`,
    maxPerTeam,
    minPerTeam,
    position,
    startingPrice,
  };
}

/** `representativeTiers` holds one entry per Player Representative. */
function tiered({
  counts,
  representativeTiers = [],
  teams,
  tiers,
}: {
  counts: number[];
  representativeTiers?: (null | number)[];
  teams: number;
  tiers: ReadinessTier[];
}): RuleSuggestionInput {
  return {
    players: counts.flatMap((count, index) =>
      Array.from({ length: count }, () => ({
        startingPrice: tiers[index]!.startingPrice,
        startingPriceOverride: null,
        tierId: tiers[index]!.id,
      })),
    ),
    rulesMode: "tiered",
    teams: Array.from({ length: teams }, (_, index) => {
      const held = representativeTiers[index];
      return {
        id: `team-${index}`,
        name: `Team ${index}`,
        preassignedByTier:
          held === undefined || held === null ? {} : { [tiers[held]!.id]: 1 },
        preassignedCount: held === undefined ? 0 : 1,
        representativeUserId: `user-${index}`,
      };
    }),
    tiers,
  };
}

function ready(suggestion: ReturnType<typeof suggestRules>) {
  if (suggestion.status !== "ready") throw new Error(suggestion.reason);
  return suggestion;
}

/** The suggested Rules, judged by the gate that lets an Auction start. */
function readinessErrors(
  input: RuleSuggestionInput,
  values: ReturnType<typeof ready>["values"],
) {
  return evaluateReadiness({
    ...input,
    auctionId: "auction",
    disconnectedRepresentativeUserIds: [],
    players: input.players.map((player) => ({
      ...player,
      startingPrice:
        input.rulesMode === "tiered"
          ? player.startingPrice
          : (player.startingPriceOverride ?? values.defaultStartingPrice!),
    })),
    ruleSet: {
      ...values,
      auctionId: "auction",
      timedCloseSeconds: DEFAULT_TIMED_CLOSE_SECONDS,
      updatedAt: new Date(0),
    },
  }).errors;
}

/** A small deterministic generator, so a failing setup can be reproduced. */
function generator(seed: number) {
  let state = seed;
  return (minimum: number, maximum: number) => {
    state = (state * 16_807) % 2_147_483_647;
    return minimum + (state % (maximum - minimum + 1));
  };
}

describe("suggestRosterRange", () => {
  it("places every Player and keeps the minimum reachable", () => {
    expect(suggestRosterRange(60, 6)).toEqual({ max: 10, min: 8 });
    expect(suggestRosterRange(47, 5)).toEqual({ max: 10, min: 8 });
    // Twelve Players would be needed for a minimum of two.
    expect(suggestRosterRange(11, 6)).toEqual({ max: 2, min: 1 });
  });
});

describe("suggestRules under Simple Rules", () => {
  it.each([
    [60, 6, 0, 50, 8, 10, 1500, 5],
    [60, 6, 6, 50, 8, 10, 1400, 5],
    [47, 5, 3, 100, 8, 10, 2700, 10],
    [100, 8, 8, 100, 10, 13, 3500, 10],
  ])(
    "suggests a set for %i Players, %i Teams, and %i Player Representatives",
    (players, teams, representatives, price, min, max, budget, increment) => {
      const suggestion = ready(
        suggestRules(simple({ players, representatives, teams }), {
          ...BLANK,
          defaultStartingPrice: price,
        }),
      );

      expect(suggestion.problem).toBeNull();
      expect(suggestion.values).toEqual({
        bidIncrement: increment,
        budget,
        defaultStartingPrice: price,
        rosterMax: max,
        rosterMin: min,
      });
    },
  );

  it("changes only the Budget with the Budget Style", () => {
    const input = simple({ players: 60, teams: 6 });
    const entered = { ...BLANK, defaultStartingPrice: 50 };

    expect(
      BUDGET_STYLE_NAMES.map(
        (style) => ready(suggestRules(input, entered, style)).values.budget,
      ),
    ).toEqual([1000, 1500, 2500]);
  });

  it("derives the Starting Price from an entered Budget", () => {
    const suggestion = ready(
      suggestRules(simple({ players: 60, teams: 6 }), {
        ...BLANK,
        budget: 1500,
      }),
    );

    expect(suggestion.values).toMatchObject({
      budget: 1500,
      defaultStartingPrice: 50,
    });
    expect(suggestion.problem).toBeNull();
  });

  it("calculates the blanks around entered Roster sizes", () => {
    const input = simple({ players: 60, teams: 6 });

    expect(
      ready(suggestRules(input, { ...BLANK, rosterMax: 8 })).values.rosterMin,
    ).toBe(6);
    expect(
      ready(suggestRules(input, { ...BLANK, rosterMin: 11 })).values.rosterMax,
    ).toBe(11);
  });

  it("replaces outdated Rules but keeps the entered price scale", () => {
    const outdated: EnteredRules = {
      bidIncrement: 5,
      budget: 1500,
      defaultStartingPrice: 50,
      rosterMax: 10,
      rosterMin: 8,
    };

    expect(
      ready(
        suggestAllRules(
          simple({ players: 72, teams: 6 }),
          outdated,
          "balanced",
        ),
      ).values,
    ).toEqual({
      bidIncrement: 5,
      budget: 1800,
      defaultStartingPrice: 50,
      rosterMax: 12,
      rosterMin: 9,
    });
  });

  it("has nothing left to suggest once its own values are entered", () => {
    const input = simple({ players: 47, representatives: 3, teams: 5 });
    const { values } = ready(suggestRules(input));
    const again = ready(suggestRules(input, values));

    expect(again.values).toEqual(values);
    expect(again.problem).toBeNull();
  });

  it("keeps a Player with a high Starting Price affordable", () => {
    const input = simple({ overrides: [10_000], players: 60, teams: 6 });
    const { values } = ready(
      suggestRules(input, { ...BLANK, defaultStartingPrice: 50 }),
    );

    expect(values.budget).toBeGreaterThanOrEqual(
      10_000 + 50 * (values.rosterMin - 1),
    );
  });

  it("explains entered Rules that cannot work", () => {
    const input = simple({ players: 60, teams: 6 });

    expect(
      ready(
        suggestRules(input, {
          ...BLANK,
          budget: 100,
          defaultStartingPrice: 50,
        }),
      ).problem,
    ).toMatch(/cannot afford/);
    expect(
      ready(suggestRules(input, { ...BLANK, rosterMax: 5, rosterMin: 6 }))
        .problem,
    ).toBe("Minimum Roster size cannot exceed the maximum.");
  });

  it("says what is missing instead of guessing", () => {
    expect(suggestRules(simple({ players: 10, teams: 1 }))).toMatchObject({
      reason: expect.stringMatching(/two Teams/),
      status: "unavailable",
    });
    expect(suggestRules(simple({ players: 3, teams: 4 }))).toMatchObject({
      reason: expect.stringMatching(/more Players/),
      status: "unavailable",
    });
    expect(
      suggestRules(simple({ players: 4, representatives: 4, teams: 4 })),
    ).toMatchObject({ status: "unavailable" });
  });

  it("stays inside the Rule limits", () => {
    const input = simple({ players: 2000, teams: 2 });
    const { values } = ready(
      suggestRules(input, { ...BLANK, defaultStartingPrice: 1_000_000 }),
    );

    expect(values.budget).toBe(100_000_000);
  });

  it("recognizes the Budget Style a saved Budget came from", () => {
    const input = simple({ players: 60, teams: 6 });
    const saved = ready(
      suggestRules(input, { ...BLANK, defaultStartingPrice: 50 }, "open"),
    ).values;

    expect(inferBudgetStyle(input, saved)).toBe("open");
    expect(inferBudgetStyle(input, { ...saved, budget: 1234 })).toBe(
      "balanced",
    );
  });

  it("always suggests Rules that pass Readiness", () => {
    const pick = generator(7);
    for (let round = 0; round < 400; round += 1) {
      const teams = pick(2, 32);
      const players = pick(teams + 1, teams * 25);
      const representatives = pick(0, Math.min(teams, players - 1));
      const input = simple({
        overrides: Array.from({ length: pick(0, 10) }, () => pick(1, 2000)),
        players,
        representatives,
        teams,
      });
      const style = BUDGET_STYLE_NAMES[pick(0, 2)]!;
      const suggestion = ready(suggestRules(input, BLANK, style));

      expect(suggestion.problem).toBeNull();
      expect(readinessErrors(input, suggestion.values)).toEqual([]);
    }
  });
});

describe("suggestRules under Tiered Rules", () => {
  it("holds the Budget back until every Player has a Tier", () => {
    const input = tiered({
      counts: [6, 6],
      teams: 3,
      tiers: [tier(0, 150, 2, 2), tier(1, 100, 2, 2)],
    });
    const partial = {
      ...input,
      players: input.players.map((player, index) =>
        index === 0 ? { ...player, tierId: null } : player,
      ),
    };

    expect(ready(suggestRules(partial))).toMatchObject({
      budgetBlocker:
        "Assign a Tier to 1 more Player to get a suggested Budget.",
      values: { budget: null, rosterMax: 4, rosterMin: 3 },
    });
    expect(ready(suggestRules(input))).toMatchObject({
      budgetBlocker: null,
      problem: null,
      values: { bidIncrement: 10, budget: 1500, defaultStartingPrice: null },
    });
  });

  it("never goes under a Tier's own maximum", () => {
    const input = tiered({
      counts: [6, 6],
      teams: 3,
      tiers: [tier(0, 150, 0, 6), tier(1, 100, 0, 2)],
    });

    expect(ready(suggestRules(input)).values.rosterMax).toBe(6);
  });
});

describe("suggestTierLimits", () => {
  it("shares each Tier's Players, counting Player Representatives", () => {
    const suggestion = suggestTierLimits(
      tiered({
        counts: [5, 24, 7],
        representativeTiers: [0],
        teams: 6,
        tiers: [tier(0, 225), tier(1, 150), tier(2, 100)],
      }),
    );

    expect(suggestion).toEqual({
      limits: [
        { maxPerTeam: 1, minPerTeam: 1, mustHave: true, tierId: "tier-0" },
        { maxPerTeam: 4, minPerTeam: 3, mustHave: false, tierId: "tier-1" },
        { maxPerTeam: 2, minPerTeam: 1, mustHave: false, tierId: "tier-2" },
      ],
      status: "ready",
    });
  });

  it("keeps an empty Tier valid", () => {
    const suggestion = suggestTierLimits(
      tiered({ counts: [6, 0], teams: 3, tiers: [tier(0, 150), tier(1, 100)] }),
    );

    expect(suggestion).toMatchObject({
      limits: [{}, { maxPerTeam: 1, minPerTeam: 0 }],
    });
  });

  it("waits for Teams, Tiers, and assignments", () => {
    const tiers = [tier(0, 100)];
    const input = tiered({ counts: [6], teams: 3, tiers });

    expect(suggestTierLimits({ ...input, teams: [] })).toMatchObject({
      reason: "Add at least two Teams to get suggested limits.",
    });
    expect(suggestTierLimits({ ...input, tiers: [] })).toMatchObject({
      reason: "Add Tiers to get suggested limits.",
    });
    expect(
      suggestTierLimits({
        ...input,
        players: input.players.map((player) => ({ ...player, tierId: null })),
      }),
    ).toMatchObject({
      reason: "Assign a Tier to 6 more Players to get suggested limits.",
    });
  });

  it("gives limits whose suggested Rules pass Readiness", () => {
    const pick = generator(11);
    for (let round = 0; round < 250; round += 1) {
      const teams = pick(2, 14);
      const tiers = Array.from({ length: pick(1, 5) }, (_, index) =>
        tier(index, 100 * (index + 1)),
      );
      const representativeTiers = Array.from({ length: pick(0, teams) }, () =>
        pick(0, 3) === 0 ? null : pick(0, tiers.length - 1),
      );
      const input = tiered({
        counts: tiers.map(() => pick(1, teams * 4)),
        representativeTiers,
        teams,
        tiers,
      });
      if (input.players.length + representativeTiers.length < teams) continue;

      const suggestion = suggestTierLimits(input);
      if (suggestion.status !== "ready") throw new Error(suggestion.reason);
      const limited = {
        ...input,
        tiers: tiers.map((entry, index) => ({
          ...entry,
          maxPerTeam: suggestion.limits[index]!.maxPerTeam,
          minPerTeam: suggestion.limits[index]!.minPerTeam,
        })),
      };
      const rules = ready(suggestRules(limited));

      expect(rules.problem).toBeNull();
      expect(readinessErrors(limited, rules.values)).toEqual([]);
    }
  });
});

describe("suggestNextTierPrice", () => {
  it("steps down a ladder that opens with the most valuable Tier", () => {
    expect(suggestNextTierPrice([])).toBe(500);
    expect(suggestNextTierPrice([500])).toBe(330);
    expect(suggestNextTierPrice([500, 330])).toBe(220);
  });

  it("follows a ladder that rises", () => {
    expect(suggestNextTierPrice([100, 150])).toBe(230);
  });

  it("stays a valid price", () => {
    expect(suggestNextTierPrice([1])).toBe(1);
    expect(suggestNextTierPrice([500_000, 1_000_000])).toBe(1_000_000);
  });
});

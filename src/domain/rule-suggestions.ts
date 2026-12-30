import { evaluateLegalCompletion } from "@/domain/legal-completion";
import {
  tieredFeasibilityIssues,
  type ReadinessInput,
  type ReadinessTier,
} from "@/domain/readiness";
import { RULE_LIMITS } from "@/domain/rules";
import { TEAM_LIMITS } from "@/domain/team";
import {
  isMustHaveTier,
  sumTierMaximums,
  sumTierMinimums,
  TIER_LIMITS,
} from "@/domain/tier";

/**
 * Suggested Rules: a working set of Rules calculated from the Players, Teams,
 * and Tiers an Auction already has.
 *
 * Suggestions are advice. Nothing here saves a value, and a value the
 * Organizer entered is always kept: the others are calculated around it.
 */

/**
 * How many times over a Team could pay the Starting Price of its share of the
 * Players. There is no standard for this, so the Organizer chooses.
 */
export const BUDGET_STYLES = { tight: 2, balanced: 3, open: 5 } as const;

export type BudgetStyle = keyof typeof BUDGET_STYLES;

export const BUDGET_STYLE_NAMES = Object.keys(BUDGET_STYLES) as BudgetStyle[];

export const DEFAULT_BUDGET_STYLE: BudgetStyle = "balanced";

/** The Starting Price used when neither a price nor a Budget was entered. */
const ANCHOR_STARTING_PRICE = 100;
/** The first Tier starts higher, leaving room for the Tiers added below it. */
const ANCHOR_TIER_PRICE = 500;
const TIER_PRICE_STEP = 1.5;
/** A minimum near three quarters of the maximum leaves room for unsold Players. */
const ROSTER_MIN_SHARE = 0.75;
/**
 * How often to retry with a lower Roster minimum. One step was always enough
 * in randomized setups; the bound keeps a hopeless setup from searching long.
 */
const ROSTER_MIN_RETRIES = 3;

/** The Rules already on the form. Null means the field is blank. */
export interface EnteredRules {
  bidIncrement: null | number;
  budget: null | number;
  defaultStartingPrice: null | number;
  rosterMax: null | number;
  rosterMin: null | number;
}

export type RuleSuggestionInput = Pick<
  ReadinessInput,
  "players" | "rulesMode" | "teams" | "tiers"
>;

export interface SuggestedRules {
  /** Null when `budgetBlocker` explains what is missing. */
  bidIncrement: null | number;
  budget: null | number;
  /** Always null under Tiered Rules, where each Tier has its own price. */
  defaultStartingPrice: null | number;
  rosterMax: number;
  rosterMin: number;
}

export type RuleSuggestion =
  | { reason: string; status: "unavailable" }
  | {
      /** What must happen before a Budget can be suggested. */
      budgetBlocker: null | string;
      playerCount: number;
      /**
       * Why the entered Rules, with suggestions in the blanks, have no Legal
       * Completion. Null when they do.
       */
      problem: null | string;
      status: "ready";
      teamCount: number;
      values: SuggestedRules;
    };

const NOTHING_ENTERED: EnteredRules = {
  bidIncrement: null,
  budget: null,
  defaultStartingPrice: null,
  rosterMax: null,
  rosterMin: null,
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

/** Rounds to two significant digits, so 2,640 becomes 2,700 or 2,600. */
function roundTwoDigits(value: number, direction: "down" | "up"): number {
  const unit =
    value < 10 ? 1 : 10 ** (Math.floor(Math.log10(Math.floor(value))) - 1);
  // The nudge keeps a floating-point 150.00000001 from rounding up to 160.
  const steps =
    direction === "up"
      ? Math.ceil(value / unit - 1e-9)
      : Math.floor(value / unit + 1e-9);
  return Math.max(1, steps * unit);
}

/** One tenth of the price, rounded down to 1, 2, or 5 times a power of ten. */
function suggestBidIncrement(price: number): number {
  const target = price / 10;
  if (target <= 1) return 1;
  const unit = 10 ** Math.floor(Math.log10(target));
  const lead = target / unit;
  const step = lead >= 5 ? 5 : lead >= 2 ? 2 : 1;
  return Math.min(step * unit, RULE_LIMITS.bidIncrementMax);
}

/**
 * The per-Team range that places every Player. It serves the whole Roster and
 * a single Tier alike: the maximum holds everyone, and the minimum never asks
 * for more Players than exist.
 */
export function suggestRosterRange(
  playerCount: number,
  teamCount: number,
): { max: number; min: number } {
  const max = Math.ceil(playerCount / teamCount);
  return { max, min: minimumFor(max, playerCount, teamCount) };
}

function minimumFor(max: number, playerCount: number, teamCount: number) {
  return Math.min(
    Math.ceil(max * ROSTER_MIN_SHARE),
    Math.floor(playerCount / teamCount),
  );
}

/** Why no Roster size can be suggested for these counts, or null when one can. */
export function rosterRangeBlocker(
  playerCount: number,
  teamCount: number,
): null | string {
  if (teamCount < 2) return "Add at least two Teams to get suggested Rules.";
  if (teamCount > TEAM_LIMITS.maxTeams) {
    return `An Auction can hold at most ${TEAM_LIMITS.maxTeams} Teams.`;
  }
  if (playerCount < teamCount) {
    return `Add more Players to get suggested Rules: ${teamCount} Teams need at least ${teamCount} Players.`;
  }
  return null;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function countPlayers(input: RuleSuggestionInput): number {
  return (
    input.players.length + sum(input.teams.map((team) => team.preassignedCount))
  );
}

function orderedTiers(input: RuleSuggestionInput): ReadinessTier[] {
  if (input.rulesMode !== "tiered") return [];
  return [...(input.tiers ?? [])].sort(
    (left, right) => left.position - right.position,
  );
}

/**
 * The Starting Price that spends the entered Budget at this style. Players
 * with their own Starting Price keep it, so only the rest share what is left.
 */
function priceFromBudget(
  input: RuleSuggestionInput,
  budget: number,
  style: BudgetStyle,
): number {
  const overrides = input.players.flatMap((player) =>
    typeof player.startingPriceOverride === "number"
      ? [player.startingPriceOverride]
      : [],
  );
  const sharing = input.players.length - overrides.length;
  if (sharing === 0) return ANCHOR_STARTING_PRICE;

  const total = (budget * input.teams.length) / BUDGET_STYLES[style];
  return clamp(
    roundTwoDigits(Math.max(1, (total - sum(overrides)) / sharing), "down"),
    1,
    RULE_LIMITS.defaultStartingPriceMax,
  );
}

function suggestBudget(
  prices: readonly number[],
  teamCount: number,
  rosterMin: number,
  style: BudgetStyle,
): number {
  const ascending = [...prices].sort((left, right) => left - right);
  const share = (sum(ascending) / teamCount) * BUDGET_STYLES[style];
  // Without this floor, one Player with a high price could be impossible to
  // buy while still leaving enough to finish a minimum Roster.
  const reach =
    ascending.at(-1)! + sum(ascending.slice(0, Math.max(0, rosterMin - 1)));
  return Math.min(
    roundTwoDigits(Math.max(share, reach), "up"),
    RULE_LIMITS.budgetMax,
  );
}

/** The blocking constraint, from the same engines Readiness uses. */
function completionProblem(
  input: RuleSuggestionInput,
  tiers: readonly ReadinessTier[],
  prices: readonly number[],
  rules: { budget: number; rosterMax: number; rosterMin: number },
): null | string {
  const { budget, rosterMax, rosterMin } = rules;
  if (input.rulesMode === "tiered") {
    return tieredFeasibilityIssues(input, tiers, rosterMin, rosterMax, budget);
  }
  return evaluateLegalCompletion({
    players: prices.map((startingPrice) => ({ startingPrice })),
    rosterMax,
    rosterMin,
    teams: input.teams.map((team) => ({
      budget: team.budgetOverride ?? budget,
      preassignedCount: team.preassignedCount,
      spent: 0,
    })),
  }).reason;
}

/**
 * Suggested Rules for the current setup.
 *
 * Every value takes the entered ones into account, so filling only the blanks
 * gives a consistent set. `suggestAllRules` gives the set that replaces
 * everything instead.
 */
export function suggestRules(
  input: RuleSuggestionInput,
  entered: EnteredRules = NOTHING_ENTERED,
  style: BudgetStyle = DEFAULT_BUDGET_STYLE,
): RuleSuggestion {
  const teamCount = input.teams.length;
  const playerCount = countPlayers(input);
  const blocker = rosterRangeBlocker(playerCount, teamCount);
  if (blocker) return { reason: blocker, status: "unavailable" };
  if (input.players.length === 0) {
    return {
      reason:
        "Add Players who are not Player Representatives to get suggested Rules.",
      status: "unavailable",
    };
  }

  const tiered = input.rulesMode === "tiered";
  const tiers = orderedTiers(input);
  const tierIds = new Set(tiers.map((tier) => tier.id));

  // Readiness refuses a Roster maximum below any Tier's maximum or below the
  // sum of the Tier minimums, so a suggestion never goes under either.
  const rosterMax = Math.max(
    Math.ceil(playerCount / teamCount),
    entered.rosterMin ?? 0,
    sumTierMinimums(tiers),
    ...tiers.map((tier) => tier.maxPerTeam),
  );
  const effectiveMax = entered.rosterMax ?? rosterMax;
  let rosterMin = Math.max(
    1,
    Math.min(
      minimumFor(effectiveMax, playerCount, teamCount),
      tiers.length > 0
        ? sumTierMaximums(tiers) +
            Math.min(...input.teams.map((team) => team.preassignedCount))
        : Infinity,
    ),
  );

  const unassigned = tiered
    ? input.players.filter(
        (player) => !player.tierId || !tierIds.has(player.tierId),
      ).length
    : 0;
  const budgetBlocker = !tiered
    ? null
    : tiers.length === 0
      ? "Add Tiers to get a suggested Budget."
      : unassigned > 0
        ? `Assign a Tier to ${unassigned} more Player${unassigned === 1 ? "" : "s"} to get a suggested Budget.`
        : null;

  if (budgetBlocker) {
    return {
      budgetBlocker,
      playerCount,
      problem: null,
      status: "ready",
      teamCount,
      values: {
        bidIncrement: null,
        budget: null,
        defaultStartingPrice: null,
        rosterMax,
        rosterMin,
      },
    };
  }

  const startingPrice = tiered
    ? null
    : (entered.defaultStartingPrice ??
      (entered.budget === null
        ? ANCHOR_STARTING_PRICE
        : priceFromBudget(input, entered.budget, style)));
  const prices = input.players.map((player) =>
    startingPrice === null
      ? player.startingPrice
      : (player.startingPriceOverride ?? startingPrice),
  );
  // A blank price is derived from the entered Budget, so that Budget is
  // already the answer. Otherwise the price is the anchor.
  const budgetIsAnchor =
    !tiered && entered.budget !== null && entered.defaultStartingPrice === null;
  const budgetFor = (minimum: number) =>
    budgetIsAnchor
      ? entered.budget!
      : suggestBudget(prices, teamCount, minimum, style);

  const check = (minimum: number, budget: number) =>
    completionProblem(input, tiers, prices, {
      budget,
      rosterMax: effectiveMax,
      rosterMin: minimum,
    });

  // Tier limits and Player Representatives can leave no allocation at the
  // usual minimum, so step it down until the engine finds one.
  let lowered = rosterMin;
  for (let retry = 0; retry <= ROSTER_MIN_RETRIES && lowered >= 1; retry += 1) {
    if (check(lowered, budgetFor(lowered)) === null) {
      rosterMin = lowered;
      break;
    }
    lowered -= 1;
  }

  const effectiveMin = entered.rosterMin ?? rosterMin;
  const budget = budgetFor(effectiveMin);
  const effectiveBudget = entered.budget ?? budget;

  return {
    budgetBlocker: null,
    playerCount,
    problem:
      effectiveMin > effectiveMax
        ? "Minimum Roster size cannot exceed the maximum."
        : check(effectiveMin, effectiveBudget),
    status: "ready",
    teamCount,
    values: {
      bidIncrement: suggestBidIncrement(
        startingPrice ?? Math.min(...tiers.map((tier) => tier.startingPrice)),
      ),
      budget,
      defaultStartingPrice: startingPrice,
      rosterMax,
      rosterMin,
    },
  };
}

/**
 * The set that replaces every field at once. The entered Starting Price stays
 * as the scale of the Auction, or the Budget when no price was entered.
 */
export function suggestAllRules(
  input: RuleSuggestionInput,
  entered: EnteredRules,
  style: BudgetStyle,
): RuleSuggestion {
  return suggestRules(
    input,
    {
      ...NOTHING_ENTERED,
      budget: entered.defaultStartingPrice === null ? entered.budget : null,
      defaultStartingPrice: entered.defaultStartingPrice,
    },
    style,
  );
}

/**
 * The style a saved Budget was made with, so reopening the Rules does not
 * offer to replace a Budget the Organizer already took from a suggestion.
 */
export function inferBudgetStyle(
  input: RuleSuggestionInput,
  entered: EnteredRules,
): BudgetStyle {
  if (entered.budget === null) return DEFAULT_BUDGET_STYLE;
  return (
    BUDGET_STYLE_NAMES.find((style) => {
      const suggestion = suggestRules(input, entered, style);
      return (
        suggestion.status === "ready" &&
        suggestion.values.budget === entered.budget
      );
    }) ?? DEFAULT_BUDGET_STYLE
  );
}

export interface SuggestedTierLimits {
  maxPerTeam: number;
  minPerTeam: number;
  /** An exact count per Team, which also closes the Tier to more Players. */
  mustHave: boolean;
  tierId: string;
}

export type TierLimitsSuggestion =
  | { reason: string; status: "unavailable" }
  | { limits: SuggestedTierLimits[]; status: "ready" };

/** Per-Team limits for every Tier, from the Players assigned to each. */
export function suggestTierLimits(
  input: RuleSuggestionInput,
): TierLimitsSuggestion {
  const teamCount = input.teams.length;
  const tiers = orderedTiers(input);
  const blocker = rosterRangeBlocker(countPlayers(input), teamCount);
  if (blocker) {
    return {
      reason: blocker.replace("suggested Rules", "suggested limits"),
      status: "unavailable",
    };
  }
  if (tiers.length === 0) {
    return {
      reason: "Add Tiers to get suggested limits.",
      status: "unavailable",
    };
  }

  const tierIds = new Set(tiers.map((tier) => tier.id));
  const unassigned = input.players.filter(
    (player) => !player.tierId || !tierIds.has(player.tierId),
  ).length;
  if (unassigned > 0) {
    return {
      reason: `Assign a Tier to ${unassigned} more Player${unassigned === 1 ? "" : "s"} to get suggested limits.`,
      status: "unavailable",
    };
  }

  const limited = tiers.map((tier) => {
    const count =
      input.players.filter((player) => player.tierId === tier.id).length +
      sum(input.teams.map((team) => team.preassignedByTier?.[tier.id] ?? 0));
    const range = suggestRosterRange(count, teamCount);
    // A Tier maximum of zero is not a valid limit, so an empty Tier keeps one.
    return {
      ...tier,
      maxPerTeam: Math.max(1, range.max),
      minPerTeam: range.min,
    };
  });

  const check = suggestRules({ ...input, tiers: limited });
  if (check.status === "unavailable") return check;
  if (check.problem) return { reason: check.problem, status: "unavailable" };

  return {
    limits: limited.map((tier) => ({
      maxPerTeam: tier.maxPerTeam,
      minPerTeam: tier.minPerTeam,
      mustHave: isMustHaveTier(tier),
      tierId: tier.id,
    })),
    status: "ready",
  };
}

/**
 * A Starting Price for the Tier added after `prices`. It continues the ladder
 * in the direction it already runs, and downwards when there is only one Tier.
 */
export function suggestNextTierPrice(prices: readonly number[]): number {
  const last = prices.at(-1);
  if (last === undefined) return ANCHOR_TIER_PRICE;
  const previous = prices.at(-2);
  const rising = previous !== undefined && last > previous;
  return clamp(
    rising
      ? roundTwoDigits(last * TIER_PRICE_STEP, "up")
      : roundTwoDigits(last / TIER_PRICE_STEP, "down"),
    1,
    TIER_LIMITS.startingPriceMax,
  );
}

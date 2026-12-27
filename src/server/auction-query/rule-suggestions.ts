import type { AuctionRuleSet } from "@/domain/rules";
import {
  inferBudgetStyle,
  suggestAllRules,
  suggestRules,
  suggestTierLimits,
  type BudgetStyle,
  type EnteredRules,
  type RuleSuggestion,
  type TierLimitsSuggestion,
} from "@/domain/rule-suggestions";
import { isEditableAuction } from "@/server/auction-query/editable";
import { loadReadinessInput } from "@/server/auction-query/readiness";
import type { Queryable } from "@/server/database/queryable";

export interface RuleSuggestions {
  /** The set that replaces every field at once. */
  all: RuleSuggestion;
  /** Each field's suggestion, calculated around the entered values. */
  fields: RuleSuggestion;
  style: BudgetStyle;
}

function enteredFrom(ruleSet: AuctionRuleSet): EnteredRules {
  return {
    bidIncrement: ruleSet.bidIncrement,
    budget: ruleSet.budget,
    defaultStartingPrice: ruleSet.defaultStartingPrice,
    rosterMax: ruleSet.rosterMax,
    rosterMin: ruleSet.rosterMin,
  };
}

/**
 * Suggested Rules for this Auction. Without a `form`, they are calculated
 * around the saved Rules. They read the same data as Readiness, so the two
 * cannot disagree. Returns null when the Auction is not editable for this
 * Organizer.
 */
export async function getRuleSuggestionsForOrganizer(
  db: Queryable,
  organizerId: string,
  auctionId: string,
  form?: { entered: EnteredRules; style: BudgetStyle },
): Promise<null | RuleSuggestions> {
  if (!(await isEditableAuction(db, organizerId, auctionId))) return null;

  const input = await loadReadinessInput(db, auctionId);
  const entered = form?.entered ?? enteredFrom(input.ruleSet);
  const style = form?.style ?? inferBudgetStyle(input, entered);
  return {
    all: suggestAllRules(input, entered, style),
    fields: suggestRules(input, entered, style),
    style,
  };
}

/** Suggested Tier limits, or null when the Auction is not editable for this Organizer. */
export async function getTierLimitsForOrganizer(
  db: Queryable,
  organizerId: string,
  auctionId: string,
): Promise<null | TierLimitsSuggestion> {
  if (!(await isEditableAuction(db, organizerId, auctionId))) return null;
  return suggestTierLimits(await loadReadinessInput(db, auctionId));
}

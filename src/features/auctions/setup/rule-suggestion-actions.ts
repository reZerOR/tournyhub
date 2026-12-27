"use server";

import { z } from "zod";

import { BUDGET_STYLES, type BudgetStyle } from "@/domain/rule-suggestions";
import { RULE_LIMITS } from "@/domain/rules";
import {
  getRuleSuggestionsForOrganizer,
  type RuleSuggestions,
} from "@/server/auction-query/rule-suggestions";
import { getCurrentSession } from "@/server/auth/session";
import { getPool } from "@/server/database/pool";

/**
 * A field the Organizer is still typing in. Anything that is not a usable whole
 * number counts as blank here; saving is what reports it as an error.
 */
function enteredNumber(maximum: number) {
  return z.string().transform((value) => {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const number = Number(trimmed);
    return number >= 1 && number <= maximum ? number : null;
  });
}

const formSchema = z.object({
  entered: z.object({
    bidIncrement: enteredNumber(RULE_LIMITS.bidIncrementMax),
    budget: enteredNumber(RULE_LIMITS.budgetMax),
    defaultStartingPrice: enteredNumber(RULE_LIMITS.defaultStartingPriceMax),
    rosterMax: enteredNumber(RULE_LIMITS.rosterMax),
    rosterMin: enteredNumber(RULE_LIMITS.rosterMax),
  }),
  style: z.enum(Object.keys(BUDGET_STYLES) as [BudgetStyle, ...BudgetStyle[]]),
});

/** Suggested Rules around the values on the form. It never saves anything. */
export async function suggestRulesAction(
  auctionId: string,
  form: z.input<typeof formSchema>,
): Promise<null | RuleSuggestions> {
  const session = await getCurrentSession();
  if (!session) return null;

  const parsed = formSchema.safeParse(form);
  if (!parsed.success) return null;
  return getRuleSuggestionsForOrganizer(
    getPool(),
    session.user.id,
    auctionId,
    parsed.data,
  );
}

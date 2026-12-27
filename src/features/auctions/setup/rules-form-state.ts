import type { SuggestedRules } from "@/domain/rule-suggestions";
import type { SerializedRuleSet } from "@/features/auctions/setup/serialize-team";

export const SUGGESTED_FIELDS = [
  "bidIncrement",
  "budget",
  "defaultStartingPrice",
  "rosterMax",
  "rosterMin",
] as const;

export type SuggestedField = (typeof SUGGESTED_FIELDS)[number];

export type RuleValues = Record<SuggestedField, string>;

export interface RulesForm {
  /**
   * Fields the Organizer has not decided. They show the suggestion and follow
   * it when it changes; every other field is left alone.
   */
  following: readonly SuggestedField[];
  values: RuleValues;
}

function text(value: null | number): string {
  return value === null ? "" : String(value);
}

/** The saved Rules, with suggestions in the fields that were never set. */
export function openRulesForm(
  ruleSet: SerializedRuleSet,
  suggested: null | SuggestedRules,
): RulesForm {
  return followSuggestion(
    {
      following: SUGGESTED_FIELDS.filter((field) => ruleSet[field] === null),
      values: savedValues(ruleSet),
    },
    suggested,
  );
}

function savedValues(ruleSet: SerializedRuleSet): RuleValues {
  return {
    bidIncrement: text(ruleSet.bidIncrement),
    budget: text(ruleSet.budget),
    defaultStartingPrice: text(ruleSet.defaultStartingPrice),
    rosterMax: text(ruleSet.rosterMax),
    rosterMin: text(ruleSet.rosterMin),
  };
}

/** The form after a save, when every value is the Organizer's own. */
export function savedRulesForm(ruleSet: SerializedRuleSet): RulesForm {
  return { following: [], values: savedValues(ruleSet) };
}

/** Moves the undecided fields to a new suggestion. */
export function followSuggestion(
  form: RulesForm,
  suggested: null | SuggestedRules,
): RulesForm {
  if (!suggested) return form;
  const values = { ...form.values };
  for (const field of form.following) values[field] = text(suggested[field]);
  return { ...form, values };
}

export function enterValue(
  form: RulesForm,
  field: SuggestedField,
  value: string,
): RulesForm {
  return {
    following: form.following.filter((other) => other !== field),
    values: { ...form.values, [field]: value },
  };
}

/** Leaving a field empty hands it back to the suggestion. */
export function leaveField(
  form: RulesForm,
  field: SuggestedField,
  suggested: null | SuggestedRules,
): RulesForm {
  if (form.values[field].trim() !== "" || form.following.includes(field)) {
    return form;
  }
  return followSuggestion(
    { ...form, following: [...form.following, field] },
    suggested,
  );
}

/**
 * Takes every suggestion. The value that sets the Auction's price scale stays
 * the Organizer's: the Starting Price, or the Budget when no price was entered.
 * Under Tiered Rules the Tier prices set the scale, so every field follows.
 */
export function takeEverySuggestion(
  form: RulesForm,
  suggested: SuggestedRules,
): RulesForm {
  const entered = enteredValues(form);
  const anchor =
    suggested.defaultStartingPrice === null
      ? undefined
      : (["defaultStartingPrice", "budget"] as const).find(
          (field) => entered[field].trim() !== "",
        );
  return followSuggestion(
    {
      ...form,
      following: SUGGESTED_FIELDS.filter((field) => field !== anchor),
    },
    suggested,
  );
}

/** What the Organizer decided, with undecided fields blank. */
export function enteredValues(form: RulesForm): RuleValues {
  const values = { ...form.values };
  for (const field of form.following) values[field] = "";
  return values;
}

/** True when a field shows something other than its suggestion. */
export function differs(
  form: RulesForm,
  field: SuggestedField,
  suggested: null | SuggestedRules,
): boolean {
  const value = suggested?.[field] ?? null;
  return value !== null && form.values[field].trim() !== String(value);
}

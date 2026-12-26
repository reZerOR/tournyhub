import { describe, expect, it } from "vitest";

import type { SuggestedRules } from "@/domain/rule-suggestions";
import {
  differs,
  enteredValues,
  enterValue,
  followSuggestion,
  leaveField,
  openRulesForm,
  savedRulesForm,
  takeEverySuggestion,
} from "@/features/auctions/setup/rules-form-state";

const SUGGESTED: SuggestedRules = {
  bidIncrement: 10,
  budget: 3000,
  defaultStartingPrice: 100,
  rosterMax: 10,
  rosterMin: 8,
};

const UNSET = {
  bidIncrement: null,
  budget: null,
  defaultStartingPrice: null,
  rosterMax: null,
  rosterMin: null,
  timedCloseSeconds: 30,
};

describe("the Rules form", () => {
  it("fills only the fields that were never saved", () => {
    const form = openRulesForm({ ...UNSET, budget: 500 }, SUGGESTED);

    expect(form.values).toMatchObject({ budget: "500", rosterMax: "10" });
    expect(enteredValues(form)).toMatchObject({ budget: "500", rosterMax: "" });
    expect(differs(form, "budget", SUGGESTED)).toBe(true);
    expect(differs(form, "rosterMax", SUGGESTED)).toBe(false);
  });

  it("never moves a value the Organizer typed", () => {
    const form = followSuggestion(
      enterValue(openRulesForm(UNSET, SUGGESTED), "budget", "900"),
      { ...SUGGESTED, budget: 5000, rosterMax: 12 },
    );

    expect(form.values).toMatchObject({ budget: "900", rosterMax: "12" });
  });

  it("hands an emptied field back only when the Organizer leaves it", () => {
    const emptied = enterValue(openRulesForm(UNSET, SUGGESTED), "budget", "");

    expect(followSuggestion(emptied, SUGGESTED).values.budget).toBe("");
    expect(leaveField(emptied, "budget", SUGGESTED).values.budget).toBe("3000");
  });

  it("keeps the price scale when taking every suggestion", () => {
    const saved = savedRulesForm({
      ...UNSET,
      bidIncrement: 1,
      budget: 1,
      defaultStartingPrice: 100,
      rosterMax: 1,
      rosterMin: 1,
    });
    const form = takeEverySuggestion(saved, SUGGESTED);

    expect(form.values).toEqual({
      bidIncrement: "10",
      budget: "3000",
      defaultStartingPrice: "100",
      rosterMax: "10",
      rosterMin: "8",
    });
    expect(enteredValues(form)).toMatchObject({
      budget: "",
      defaultStartingPrice: "100",
    });
  });

  it("replaces the Budget too when Tiers set the price scale", () => {
    const saved = savedRulesForm({ ...UNSET, budget: 1 });

    expect(
      takeEverySuggestion(saved, { ...SUGGESTED, defaultStartingPrice: null })
        .values.budget,
    ).toBe("3000");
  });
});

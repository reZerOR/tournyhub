"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";

import { StationGroup, StationPlate } from "@/components/arena";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  BUDGET_STYLE_NAMES,
  BUDGET_STYLES,
  type BudgetStyle,
} from "@/domain/rule-suggestions";
import { RULE_LIMITS } from "@/domain/rules";
import { suggestRulesAction } from "@/features/auctions/setup/rule-suggestion-actions";
import {
  saveSimpleRulesAction,
  saveTieredRulesAction,
} from "@/features/auctions/setup/rules-actions";
import {
  differs,
  enteredValues,
  enterValue,
  followSuggestion,
  leaveField,
  openRulesForm,
  savedRulesForm,
  SUGGESTED_FIELDS,
  takeEverySuggestion,
  type SuggestedField,
} from "@/features/auctions/setup/rules-form-state";
import {
  SaveReadout,
  type SaveState,
} from "@/features/auctions/setup/save-readout";
import type { SerializedRuleSet } from "@/features/auctions/setup/serialize-team";
import type { RuleSuggestions } from "@/server/auction-query/rule-suggestions";

const BUDGET_STYLE_LABELS: Record<BudgetStyle, string> = {
  balanced: "Balanced",
  open: "Open",
  tight: "Tight",
};

/** Long enough to skip the digits in between, short enough to feel live. */
const SUGGEST_DELAY_MS = 400;

/*
  Every Rule is a whole number with a unit, so the unit is drawn inside the
  field rather than explained beneath it.
*/
function NumberField({
  hint,
  id,
  label,
  onBlur,
  onChange,
  unit,
  value,
}: {
  /** The suggestion line under the field. */
  hint?: ReactNode;
  id: string;
  label: string;
  onBlur?: () => void;
  onChange: (value: string) => void;
  unit?: string;
  value: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input
          className="pr-9 font-mono tabular-nums"
          id={id}
          inputMode="numeric"
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          value={value}
        />
        {unit ? (
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-xs text-muted-foreground">
            {unit}
          </span>
        ) : null}
      </div>
      {hint}
    </Field>
  );
}

export function RulesEditor({
  auctionId,
  closeMode,
  ruleSet,
  rulesMode,
  suggestions: initialSuggestions,
}: {
  auctionId: string;
  closeMode: "manual" | "timed";
  ruleSet: SerializedRuleSet;
  rulesMode: "simple" | "tiered";
  suggestions: RuleSuggestions;
}) {
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [style, setStyle] = useState(initialSuggestions.style);
  const { fields: suggestion } = suggestions;
  const suggested = suggestion.status === "ready" ? suggestion.values : null;
  const everySuggested =
    suggestions.all.status === "ready" ? suggestions.all.values : null;

  const [form, setForm] = useState(() => openRulesForm(ruleSet, suggested));
  const [timedCloseSeconds, setTimedCloseSeconds] = useState(
    String(ruleSet.timedCloseSeconds),
  );
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<null | string>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  // Suggestions depend on what was entered, so they are asked for again once
  // the Organizer stops typing. `request` is a string so that a re-render which
  // changes nothing asks for nothing.
  const request = JSON.stringify({ entered: enteredValues(form), style });
  const [answered, setAnswered] = useState(request);
  useEffect(() => {
    if (request === answered) return;
    let current = true;
    const timer = setTimeout(async () => {
      // A failed request only means no new advice, so the form carries on.
      const next = await suggestRulesAction(
        auctionId,
        JSON.parse(request),
      ).catch(() => null);
      if (!current) return;
      setAnswered(request);
      if (!next) return;
      setSuggestions(next);
      if (next.fields.status === "ready") {
        const { values } = next.fields;
        setForm((previous) => followSuggestion(previous, values));
      }
    }, SUGGEST_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [answered, auctionId, request]);

  const { bidIncrement, budget, defaultStartingPrice, rosterMax, rosterMin } =
    form.values;
  const canTakeEvery =
    everySuggested !== null &&
    SUGGESTED_FIELDS.some((field) => differs(form, field, everySuggested));
  const unsavedSuggestions = form.following.some(
    (field) => form.values[field] !== "",
  );

  function fieldProps(field: SuggestedField, label: string) {
    const value = suggested?.[field] ?? null;
    return {
      hint:
        value === null ? null : (
          <div className="flex min-h-5.5 items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums">
            {differs(form, field, suggested) ? (
              <Button
                onClick={() =>
                  setForm((previous) =>
                    enterValue(previous, field, String(value)),
                  )
                }
                size="xs"
                type="button"
                variant="outline"
              >
                Use suggested {value.toLocaleString("en-US")}
                <span className="sr-only"> for {label}</span>
              </Button>
            ) : (
              "suggested"
            )}
          </div>
        ),
      label,
      onBlur: () =>
        setForm((previous) => leaveField(previous, field, suggested)),
      onChange: (next: string) =>
        setForm((previous) => enterValue(previous, field, next)),
      value: form.values[field],
    };
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrorMessage(null);
    setSaveState("saving");
    const result =
      rulesMode === "tiered"
        ? await saveTieredRulesAction(auctionId, {
            bidIncrement,
            budget,
            rosterMax,
            rosterMin,
            timedCloseSeconds,
          })
        : await saveSimpleRulesAction(auctionId, {
            bidIncrement,
            budget,
            defaultStartingPrice,
            rosterMax,
            rosterMin,
            timedCloseSeconds,
          });
    setPending(false);
    if (result.status === "saved") {
      setForm(savedRulesForm(result.ruleSet));
      setTimedCloseSeconds(String(result.ruleSet.timedCloseSeconds));
      setSaveState("saved");
    } else {
      setSaveState("error");
      setErrorMessage(result.message);
    }
  }

  return (
    <form onSubmit={save}>
      <StationPlate
        footer={
          <>
            <p className="font-mono text-xs text-muted-foreground">
              {unsavedSuggestions
                ? "suggested values are not saved yet"
                : "applies to every Team without a custom Budget"}
            </p>
            <Button disabled={pending} type="submit">
              Save Rules
            </Button>
          </>
        }
        label="Rules"
        stat={<SaveReadout message={errorMessage} state={saveState} />}
      >
        <StationGroup
          hint={
            suggestion.status === "ready"
              ? `${suggestion.playerCount.toLocaleString("en-US")} Players · ${suggestion.teamCount} Teams`
              : undefined
          }
          label="Suggested Rules"
        >
          {suggestion.status === "unavailable" ? (
            <p className="text-sm text-muted-foreground">{suggestion.reason}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium" id="rules-budget-style">
                    Budget Style
                  </span>
                  <ToggleGroup
                    aria-labelledby="rules-budget-style"
                    onValueChange={(value) => {
                      const next = BUDGET_STYLE_NAMES.find(
                        (name) => name === value[0],
                      );
                      if (next) setStyle(next);
                    }}
                    value={[style]}
                  >
                    {BUDGET_STYLE_NAMES.map((name) => (
                      <ToggleGroupItem key={name} value={name}>
                        {BUDGET_STYLE_LABELS[name]} {BUDGET_STYLES[name]}×
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
                {canTakeEvery && everySuggested ? (
                  <Button
                    onClick={() =>
                      setForm((previous) =>
                        takeEverySuggestion(previous, everySuggested),
                      )
                    }
                    type="button"
                    variant="outline"
                  >
                    Use all suggestions
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                Budget covers {BUDGET_STYLES[style]}× the Starting Prices of a
                Team&apos;s share of the Players
              </p>
              {suggestion.budgetBlocker ? (
                <p className="text-sm text-muted-foreground">
                  {suggestion.budgetBlocker}{" "}
                  <Link
                    className="text-neon underline-offset-4 hover:underline"
                    href={`/app/auctions/${auctionId}/setup/tiers`}
                  >
                    Open Tiers
                  </Link>
                </p>
              ) : null}
              {suggestion.problem ? (
                <Alert variant="warning">
                  <AlertTitle>These Rules cannot be completed</AlertTitle>
                  <AlertDescription>{suggestion.problem}</AlertDescription>
                </Alert>
              ) : null}
            </>
          )}
        </StationGroup>

        <StationGroup
          hint={
            rulesMode === "tiered"
              ? `whole credits · max ${RULE_LIMITS.budgetMax.toLocaleString()} · price set per Tier`
              : `whole credits · max ${RULE_LIMITS.budgetMax.toLocaleString()}`
          }
          label="Money"
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <NumberField
              id="rules-budget"
              unit="cr"
              {...fieldProps("budget", "Budget")}
            />
            <NumberField
              id="rules-increment"
              unit="cr"
              {...fieldProps("bidIncrement", "Bid Increment")}
            />
            {rulesMode === "simple" && (
              <NumberField
                id="rules-starting-price"
                unit="cr"
                {...fieldProps(
                  "defaultStartingPrice",
                  "Default Starting Price",
                )}
              />
            )}
          </div>
        </StationGroup>

        <StationGroup
          hint={`Players per Team · max ${RULE_LIMITS.rosterMax.toLocaleString()}`}
          label="Roster"
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <NumberField
              id="rules-roster-min"
              {...fieldProps("rosterMin", "Minimum Roster size")}
            />
            <NumberField
              id="rules-roster-max"
              {...fieldProps("rosterMax", "Maximum Roster size")}
            />
          </div>
        </StationGroup>

        {closeMode === "timed" && (
          <StationGroup
            hint={`${RULE_LIMITS.timedCloseSecondsMin}–${RULE_LIMITS.timedCloseSecondsMax}s`}
            label="Timing"
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <NumberField
                id="rules-timed-close"
                label="Timed Close (seconds)"
                onChange={setTimedCloseSeconds}
                unit="s"
                value={timedCloseSeconds}
              />
            </div>
          </StationGroup>
        )}

        {errorMessage && <FieldError>{errorMessage}</FieldError>}
      </StationPlate>
    </form>
  );
}

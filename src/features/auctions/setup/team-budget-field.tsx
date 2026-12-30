"use client";

import { useState } from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/**
 * A Team's own Budget. Most Auctions use one shared Budget, so the field stays
 * behind Advanced until a Team needs it.
 */
export function TeamBudgetField({
  id,
  onChange,
  sharedBudget,
  value,
}: {
  id: string;
  onChange: (value: string) => void;
  sharedBudget: null | number;
  value: string;
}) {
  // Read once: typing must not open or close the section.
  const [startsOpen] = useState(value !== "");
  return (
    <details open={startsOpen}>
      <summary className="cursor-pointer text-sm font-medium">Advanced</summary>
      <Field className="pt-3">
        <FieldLabel htmlFor={id}>Custom Budget (Credits)</FieldLabel>
        <Input
          aria-describedby={`${id}-hint`}
          className="font-mono tabular-nums"
          id={id}
          inputMode="numeric"
          onChange={(event) => onChange(event.target.value)}
          placeholder={sharedBudget?.toLocaleString("en-US")}
          value={value}
        />
        <p className="text-xs text-muted-foreground" id={`${id}-hint`}>
          Leave empty to use the shared Budget
          {sharedBudget === null
            ? " from Rules."
            : ` of ${sharedBudget.toLocaleString("en-US")} Credits.`}
        </p>
      </Field>
    </details>
  );
}

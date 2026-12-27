import { cn } from "cn";

import type { LiveCallerPrivateState } from "@/domain/live";
import { Credits, LiveModule, LiveModuleHead } from "./live-parts";

/** Splits a Team's Budget into what is spent, free, and best kept back. */
export function LiveTeamBudget({
  reserve,
  you,
}: {
  /** Credits to keep for the rest of the minimum Roster. */
  reserve: number;
  you: LiveCallerPrivateState;
}) {
  const kept = Math.min(reserve, you.remainingBudget);
  const parts = [
    {
      className: "bg-foreground/25",
      label: "Spent",
      value: you.spentCredits,
    },
    {
      className: "bg-foreground",
      label: "Free to bid",
      value: you.remainingBudget - kept,
    },
    {
      className: "bg-warning",
      label: "Keep for minimum Roster",
      value: kept,
    },
  ];
  return (
    <LiveModule>
      <LiveModuleHead title="Your Team">
        Roster {you.rosterCount} of {you.maxRoster}
      </LiveModuleHead>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div
          aria-hidden
          className="flex h-5 gap-0.5 overflow-hidden rounded-[6px]"
        >
          {parts
            .filter((part) => part.value > 0)
            .map((part) => (
              <span
                className={cn("min-w-1 basis-0", part.className)}
                key={part.label}
                style={{ flexGrow: part.value }}
              />
            ))}
        </div>
        <dl className="flex flex-col gap-1.5">
          {parts.map((part) => (
            <div
              className="flex items-center justify-between gap-3"
              key={part.label}
            >
              <dt className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden
                  className={cn("size-2.5 rounded-[3px]", part.className)}
                />
                {part.label}
              </dt>
              <dd className="font-medium">
                <Credits value={part.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </LiveModule>
  );
}

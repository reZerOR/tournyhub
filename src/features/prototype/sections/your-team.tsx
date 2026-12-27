"use client";

import { Check } from "lucide-react";
import { cn } from "cn";

import { teamMonogramStyle } from "@/features/auctions/live/live-theme";

import { BUDGET, MAX_ROSTER, MIN_ROSTER, TIERS, useDemo } from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Module,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function FactRow() {
  const { you } = useDemo();
  return (
    <Module>
      <div className="flex items-center gap-3 p-4">
        <Cap color={you.color} name={you.name} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold">{you.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {you.roster.length} of {MAX_ROSTER} on Roster
          </span>
        </div>
        <Cr
          className="text-2xl font-semibold tracking-tight"
          value={you.remaining}
        />
      </div>
    </Module>
  );
}

function ReserveBar() {
  const { safeMax, you } = useDemo();
  const reserve = you.remaining - safeMax;
  const parts = [
    { className: "bg-foreground/25", label: "Spent", value: you.spent },
    { className: "bg-foreground", label: "Free to bid", value: safeMax },
    {
      className: "bg-warning",
      label: "Kept for minimum Roster",
      value: reserve,
    },
  ];
  return (
    <Module>
      <Head title="Your Budget">
        <Cr value={BUDGET} />
      </Head>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div
          aria-hidden
          className="flex h-5 gap-0.5 overflow-hidden rounded-[6px]"
        >
          {parts.map((part) => (
            <span
              className={part.className}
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
                <Cr value={part.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Module>
  );
}

function RosterPlaces() {
  const { you } = useDemo();
  return (
    <Module>
      <Head title={you.name}>
        <Cr
          className="text-base font-semibold text-foreground"
          value={you.remaining}
        />
      </Head>
      <ol className="grid grid-cols-4 gap-1.5 px-4 pb-4">
        {Array.from({ length: MAX_ROSTER }, (_, index) => {
          const player = you.roster[index];
          return (
            <li
              className={cn(
                "flex h-14 min-w-0 flex-col justify-center rounded-lg px-2 text-xs leading-tight",
                !player && "border border-dashed border-foreground/30",
              )}
              key={index}
              style={player ? teamMonogramStyle(you.color) : undefined}
            >
              {player ? (
                <>
                  <span className="truncate font-medium">{player.name}</span>
                  {player.amount === null ? (
                    <span className="truncate">Representative</span>
                  ) : (
                    <Cr value={player.amount} />
                  )}
                </>
              ) : (
                <span className="text-center text-muted-foreground">
                  {index < MIN_ROSTER ? "Needed" : "Open"}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </Module>
  );
}

function StillNeeded() {
  const { tiers, you } = useDemo();
  return (
    <Module>
      <Head title="Still to buy">
        <TeamName team={you} />
      </Head>
      <ul className="flex flex-col divide-y divide-border px-4 pb-2">
        {TIERS.map((tier) => {
          const have = you.roster.filter(
            (player) => player.tierId === tier.id,
          ).length;
          const missing = Math.max(0, tier.min - have);
          const active = tiers.find((item) => item.id === tier.id)?.active;
          return (
            <li className="flex min-h-11 items-center gap-3" key={tier.id}>
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-md text-xs font-semibold tabular-nums",
                  missing ? "bg-warning" : "bg-success text-success-foreground",
                )}
              >
                {missing || <Check aria-hidden className="size-3.5" />}
              </span>
              <span className="flex-1 font-medium">
                {tier.label}
                {active && (
                  <span className="font-normal text-muted-foreground">
                    , being offered now
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {have >= tier.max
                  ? "Full"
                  : missing
                    ? `${missing} needed`
                    : `Room for ${tier.max - have}`}
              </span>
            </li>
          );
        })}
      </ul>
    </Module>
  );
}

function TeamPlate() {
  const { safeMax, you } = useDemo();
  return (
    <Module>
      <div
        className="flex items-end justify-between gap-3 p-4"
        style={teamMonogramStyle(you.color)}
      >
        <span className="text-base font-semibold">{you.name}</span>
        <Cr
          className="text-4xl leading-none font-semibold tracking-tight"
          value={you.remaining}
        />
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border">
        {[
          ["Safe Bid", formatCredits(safeMax)],
          ["Spent", formatCredits(you.spent)],
          ["Roster", `${you.roster.length} of ${MAX_ROSTER}`],
        ].map(([label, value]) => (
          <div className="flex flex-col px-4 py-2.5" key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Module>
  );
}

export const yourTeamSection: Section = {
  id: "your-team",
  role: "representative",
  title: "Your Team",
  variants: [
    {
      name: "Fact row",
      note: "Name, Roster and Budget in one line above the Bid key.",
      View: FactRow,
    },
    {
      name: "Reserve bar",
      needs: "the highest safe Bid",
      note: "Separates what you can bid from what you must keep.",
      View: ReserveBar,
    },
    {
      name: "Roster places",
      needs: "the minimum Roster size",
      note: "You watch your Team fill up. The most rewarding to use.",
      View: RosterPlaces,
    },
    {
      name: "Still to buy",
      note: "A checklist of Tier minimums. For Tiered Rules.",
      View: StillNeeded,
    },
    {
      name: "Team plate",
      needs: "the highest safe Bid",
      note: "Your colour and your Budget, with three facts under it.",
      View: TeamPlate,
    },
  ],
};

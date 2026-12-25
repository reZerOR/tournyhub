"use client";

import { useState } from "react";
import { Pause, Play, Volume2, VolumeX, Wifi } from "lucide-react";
import { cn } from "cn";

import { LiveBadge } from "@/components/arena";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { BUDGET, MAX_ROSTER, useClock, useDemo } from "../demo-state";
import {
  Cap,
  Cr,
  Meter,
  Module,
  Price,
  TeamName,
  type Section,
} from "../parts";

function State() {
  return useDemo().paused ? (
    <Badge variant="warning">
      <Pause aria-hidden /> Paused
    </Badge>
  ) : (
    <LiveBadge />
  );
}

function SoundKey() {
  const [on, setOn] = useState(false);
  return (
    <Button
      aria-label={on ? "Turn live sounds off" : "Turn live sounds on"}
      onClick={() => setOn(!on)}
      size="icon"
      variant="ghost"
    >
      {on ? <Volume2 /> : <VolumeX />}
    </Button>
  );
}

function PauseKey() {
  const { paused, setScenario } = useDemo();
  return (
    <Button
      onClick={() => setScenario(paused ? "open" : "paused")}
      variant="outline"
    >
      {paused ? (
        <Play data-icon="inline-start" />
      ) : (
        <Pause data-icon="inline-start" />
      )}
      {paused ? "Resume" : "Pause"}
    </Button>
  );
}

function ClockDigits({ className }: { className?: string }) {
  const clock = useClock();
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[10px] font-semibold tracking-tight tabular-nums",
        clock.final
          ? "bg-warning text-warning-foreground"
          : "bg-foreground text-background",
        className,
      )}
    >
      {clock.text}
    </span>
  );
}

function Scoreboard() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-3 @3xl:flex-nowrap">
        <ClockDigits className="h-16 w-20 shrink-0 text-4xl" />
        <div className="flex min-w-0 flex-1 basis-[calc(100%-7rem)] flex-col @3xl:basis-0">
          <span className="truncate text-2xl font-semibold tracking-tight">
            {demo.activePlayer.name}
          </span>
          <span className="text-muted-foreground">
            {demo.activePlayer.role}, {demo.tier.label}
          </span>
        </div>
        <Price className="text-4xl" value={demo.price} />
        <div className="flex min-w-40 items-center gap-2.5">
          {demo.leader ? (
            <>
              <Cap
                color={demo.leader.color}
                name={demo.leader.name}
                size="md"
              />
              <div className="flex min-w-0 flex-col">
                <span className="text-xs text-muted-foreground">Leading</span>
                <span className="truncate font-semibold">
                  {demo.leader.name}
                </span>
              </div>
            </>
          ) : (
            <span className="text-muted-foreground">No Bids yet</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <State />
          <SoundKey />
        </div>
      </div>
    </Module>
  );
}

function OneLine() {
  const demo = useDemo();
  return (
    <Module className="rounded-[10px]">
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 px-3 py-1.5">
        <State />
        <span className="font-semibold">Premier Night 2026</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {demo.tier.label}, {demo.tier.offered} of {demo.tier.total} offered
        </span>
        <span className="text-xs text-muted-foreground">Timed Close, 30 s</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-success">
          <Wifi aria-hidden className="size-3" /> Connected
        </span>
        <SoundKey />
        <PauseKey />
      </div>
    </Module>
  );
}

function TierTrack() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <State />
          <span className="text-base font-semibold">Premier Night 2026</span>
          <div className="ml-auto flex items-center gap-1">
            <SoundKey />
            <PauseKey />
          </div>
        </div>
        <ol className="grid grid-cols-3 gap-1.5">
          {demo.tiers.map((tier) => (
            <li className="flex min-w-0 flex-col gap-1.5" key={tier.id}>
              <span className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums">
                <span
                  className={cn(
                    tier.active ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {tier.label}
                </span>
                <span className="text-muted-foreground">
                  {tier.complete
                    ? "Complete"
                    : `${tier.offered} of ${tier.total}`}
                </span>
              </span>
              <Meter
                className="h-2"
                color={tier.active ? "var(--warning)" : "var(--foreground)"}
                fraction={tier.offered / tier.total}
                label={`${tier.label} offered`}
              />
            </li>
          ))}
        </ol>
      </div>
    </Module>
  );
}

function FactDeck() {
  const demo = useDemo();
  const spent = demo.teams.reduce((sum, team) => sum + team.spent, 0);
  const facts = [
    ["Active Tier", demo.tier.label],
    ["Still to offer", `${demo.waiting.length} Players`],
    ["Sold", `${demo.sales.length} Players`],
    ["Spent", <Cr key="spent" value={spent} />],
    [
      "Average Sale",
      <Cr key="avg" value={Math.round(spent / demo.sales.length)} />,
    ],
    ["Close", "Timed, 30 s"],
  ];
  return (
    <Module>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="text-lg font-semibold tracking-tight">
          Premier Night 2026
        </span>
        <State />
        <div className="ml-auto flex items-center gap-1">
          <SoundKey />
          <PauseKey />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t bg-border @md:grid-cols-3 @4xl:grid-cols-6">
        {facts.map(([label, value]) => (
          <div
            className="flex flex-col gap-0.5 bg-card px-4 py-2.5"
            key={String(label)}
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </Module>
  );
}

function BudgetStrip() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-wrap items-center gap-3 px-3 py-2">
        <State />
        <span className="font-semibold">Premier Night 2026</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {demo.tier.label}, {demo.tier.offered} of {demo.tier.total}
        </span>
        <div className="ml-auto">
          <SoundKey />
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-px border-t bg-border @md:grid-cols-3 @4xl:grid-cols-6">
        {demo.teams.map((team) => {
          const leads = team.id === demo.leader?.id;
          return (
            <li className="bg-card" key={team.id}>
              <div
                className={cn(
                  "flex h-full flex-col gap-1 px-3 py-2.5",
                  leads && "bg-warning/40",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <TeamName className="text-xs font-medium" team={team} />
                </span>
                <Cr
                  className="text-xl font-semibold tracking-tight"
                  value={team.remaining}
                />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {leads
                    ? "Leading now"
                    : `${team.roster.length} of ${MAX_ROSTER} on Roster`}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </Module>
  );
}

function SalesTicker() {
  const demo = useDemo();
  return (
    <div className="flex min-w-0 items-stretch overflow-hidden rounded-[10px] bg-foreground text-background">
      <div className="flex shrink-0 items-center gap-2 px-3">
        <State />
      </div>
      <ul
        aria-label="Latest Sales"
        className="flex min-w-0 flex-1 scrollbar-none items-center gap-6 overflow-x-auto px-2 py-3 text-sm"
        tabIndex={0}
      >
        {demo.sales.map((sale) => {
          const team = demo.team(sale.teamId)!;
          return (
            <li
              className="flex shrink-0 items-center gap-2 whitespace-nowrap"
              key={sale.id}
            >
              <Cap color={team.color} name={team.name} size="xs" />
              <span className="font-medium">{sale.playerName}</span>
              <Cr className="text-[var(--warning)]" value={sale.amount} />
            </li>
          );
        })}
      </ul>
      <dl className="hidden shrink-0 items-center gap-2 px-4 text-xs sm:flex">
        <dt className="opacity-75">Budget each</dt>
        <dd className="font-semibold">
          <Cr value={BUDGET} />
        </dd>
      </dl>
    </div>
  );
}

export const headerSection: Section = {
  id: "header",
  role: "both",
  title: "Live header",
  variants: [
    {
      name: "Scoreboard",
      note: "Clock, Player and price stay readable from across a room. Best on a shared screen.",
      View: Scoreboard,
    },
    {
      name: "One line",
      needs: "the Auction title",
      note: "Gives the height back to bidding. Best when people already know the Auction.",
      View: OneLine,
    },
    {
      name: "Tier track",
      needs: "the Auction title",
      note: "Shows how far through the night you are. Only useful with Tiered Rules.",
      View: TierTrack,
    },
    {
      name: "Fact deck",
      needs: "the Auction title",
      note: "Every number from the current header, in one scannable row.",
      View: FactDeck,
    },
    {
      name: "Budget strip",
      needs: "the Auction title",
      note: "Every rival's remaining Budget is always in view. Crowded above eight Teams.",
      View: BudgetStrip,
    },
    {
      name: "Sales ticker",
      note: "Broadcast style. Recent prices help people judge the next Bid.",
      View: SalesTicker,
    },
  ],
  wide: true,
};

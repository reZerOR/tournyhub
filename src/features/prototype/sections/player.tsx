"use client";

import { Crown } from "lucide-react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { teamMonogramStyle } from "@/features/auctions/live/live-theme";

import { PLAYER_FIELDS, useDemo } from "../demo-state";
import {
  Cap,
  Cr,
  Module,
  Price,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function LeaderRow({ className }: { className?: string }) {
  const { leader } = useDemo();
  return (
    <div
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 px-4 py-2",
        leader ? "bg-warning/40" : "bg-foreground/5",
        className,
      )}
    >
      {leader ? (
        <>
          <TeamName className="font-semibold" size="sm" team={leader} />
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium">
            <Crown aria-hidden className="size-3.5" /> Leading
          </span>
        </>
      ) : (
        <span className="text-muted-foreground">No Bids yet</span>
      )}
    </div>
  );
}

function NamePlate() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-2xl leading-tight font-semibold tracking-tight text-balance @md:text-3xl">
            {demo.activePlayer.name}
          </p>
          <p className="text-muted-foreground">
            {demo.activePlayer.role}, {demo.tier.label}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <Price className="text-3xl leading-tight" value={demo.price} />
          <span className="text-xs text-muted-foreground tabular-nums">
            Next {formatCredits(demo.nextAmount)} cr
          </span>
        </div>
      </div>
      <LeaderRow />
    </Module>
  );
}

function PriceFirst() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-col items-center gap-1 px-4 pt-6 pb-5 text-center">
        <p className="text-base font-semibold">{demo.activePlayer.name}</p>
        <Price
          className="text-6xl leading-none @md:text-7xl"
          value={demo.price}
        />
        <p className="pt-1 text-muted-foreground tabular-nums">
          Started at {formatCredits(demo.activePlayer.startingPrice)} cr, next{" "}
          {formatCredits(demo.nextAmount)} cr
        </p>
      </div>
      <LeaderRow />
    </Module>
  );
}

function InkBoard() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex items-center gap-3 p-4 pb-3">
        <Cap name={demo.activePlayer.name} size="md" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-base font-semibold">
            {demo.activePlayer.name}
          </span>
          <span className="text-xs text-muted-foreground">
            {demo.activePlayer.role}, {demo.tier.label}
          </span>
        </div>
      </div>
      <div className="mx-2 mb-2 flex items-end justify-between gap-3 rounded-[10px] bg-foreground p-4 text-background">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs opacity-80">
            {demo.leader ? "Current price" : "Starting Price"}
          </span>
          <Price
            className="text-5xl leading-none text-[var(--warning)]"
            value={demo.price}
          />
        </div>
        <TeamName
          className="font-medium"
          size="sm"
          empty="No Bids yet"
          team={demo.leader}
        />
      </div>
    </Module>
  );
}

function LeaderColour() {
  const demo = useDemo();
  const color = demo.leader?.color ?? "#232220";
  return (
    <div
      className="@container min-w-0 overflow-hidden rounded-[14px] text-sm shadow-module transition-colors duration-200"
      style={teamMonogramStyle(color)}
    >
      <div className="flex flex-col gap-6 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-2xl leading-tight font-semibold tracking-tight text-balance">
            {demo.activePlayer.name}
          </p>
          <span className="shrink-0 pt-1 text-xs">{demo.tier.label}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <Price className="text-6xl leading-none" value={demo.price} />
          <span className="text-base font-semibold">
            {demo.leader ? demo.leader.name : "No Bids yet"}
          </span>
        </div>
      </div>
    </div>
  );
}

function PlayerCard() {
  const demo = useDemo();
  return (
    <Module>
      <div className="grid @sm:grid-cols-[9rem_1fr]">
        <div className="flex aspect-[2/1] items-end justify-between bg-foreground p-3 text-background @sm:aspect-auto">
          <span aria-hidden className="text-7xl leading-[0.8] font-semibold">
            {demo.activePlayer.name.charAt(0)}
          </span>
          <Badge className="bg-key" variant="outline">
            {demo.tier.label}
          </Badge>
        </div>
        <div className="flex min-w-0 flex-col gap-3 p-4">
          <p className="text-xl leading-tight font-semibold tracking-tight">
            {demo.activePlayer.name}
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Role</dt>
            <dd>{demo.activePlayer.role}</dd>
            {PLAYER_FIELDS.slice(1).map((field) => (
              <div className="contents" key={field.label}>
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
        <TeamName
          className="font-semibold"
          size="sm"
          empty="No Bids yet"
          team={demo.leader}
        />
        <Price className="text-2xl" value={demo.price} />
      </div>
    </Module>
  );
}

function PriceLadder() {
  const demo = useDemo();
  const past = demo.bids.slice(-4).reverse();
  return (
    <Module>
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3">
        <p className="truncate text-xl font-semibold tracking-tight">
          {demo.activePlayer.name}
        </p>
        <span className="shrink-0 text-xs text-muted-foreground">
          {demo.tier.label}
        </span>
      </div>
      <ol className="flex flex-col px-2 pb-2">
        <li className="flex items-center justify-between rounded-lg border border-dashed border-foreground/35 px-3 py-2">
          <span className="text-muted-foreground">Next Bid</span>
          <Cr className="text-base font-semibold" value={demo.nextAmount} />
        </li>
        {past.map((bid, index) => {
          const team = demo.team(bid.teamId);
          return (
            <li
              className={cn(
                "flex items-center justify-between gap-3 px-3",
                index === 0
                  ? "my-1.5 rounded-lg bg-warning/45 py-3 font-semibold"
                  : "py-1.5 text-muted-foreground",
              )}
              key={bid.id}
            >
              <TeamName size={index === 0 ? "sm" : "xs"} team={team} />
              <Cr
                className={index === 0 ? "text-2xl tracking-tight" : undefined}
                value={bid.amount}
              />
            </li>
          );
        })}
        <li className="flex items-center justify-between px-3 py-1.5 text-muted-foreground">
          <span>Starting Price</span>
          <Cr value={demo.activePlayer.startingPrice} />
        </li>
      </ol>
    </Module>
  );
}

export const playerSection: Section = {
  id: "player",
  role: "both",
  title: "Active Player",
  variants: [
    {
      name: "Name plate",
      note: "Player and price share the top line. The closest step from today's card.",
      View: NamePlate,
    },
    {
      name: "Price first",
      note: "The price is the whole module. Best for fast rooms.",
      View: PriceFirst,
    },
    {
      name: "Ink board",
      note: "One dark readout for the price, everything else stays quiet.",
      View: InkBoard,
    },
    {
      name: "Leader colour",
      note: "The module takes the leading Team's colour, so a change of lead is unmissable.",
      View: LeaderColour,
    },
    {
      name: "Player card",
      note: "Custom Player Fields sit on the surface, not behind Details.",
      View: PlayerCard,
    },
    {
      name: "Price ladder",
      note: "Shows the climb and the next rung. Can replace a separate Bid stream on a phone.",
      View: PriceLadder,
    },
  ],
};

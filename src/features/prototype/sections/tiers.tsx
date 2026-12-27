"use client";

import { Check, Gavel, Lock } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useDemo } from "../demo-state";
import { Cr, Head, Meter, Module, formatCredits, type Section } from "../parts";

function useTiers() {
  const demo = useDemo();
  const active = demo.tiers.find((tier) => tier.active)!;
  const next = demo.tiers[demo.tiers.indexOf(active) + 1]!;
  const pool = demo.players.filter((player) => player.status === "unsold");
  return {
    active,
    left: active.total - active.offered,
    next,
    pool,
    startRound: () => toast(`Unsold Round started with ${pool.length} Players`),
    tiers: demo.tiers,
  };
}

function TierBar() {
  const { active, left, next, pool, startRound, tiers } = useTiers();
  return (
    <Module>
      <Head title="Tier progress">
        {active.offered} of {active.total} offered
      </Head>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <ol className="flex gap-1">
          {tiers.map((tier) => (
            <li
              className={cn(
                "flex h-10 min-w-0 items-center justify-center rounded-lg px-2 text-xs font-medium",
                tier.complete
                  ? "bg-foreground text-background"
                  : tier.active
                    ? "bg-warning"
                    : "bg-foreground/8 text-muted-foreground",
              )}
              key={tier.id}
              style={{ flexGrow: tier.total }}
            >
              <span className="truncate">
                {tier.label}
                {tier.complete && ", done"}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={left > 0}>
            {left > 0
              ? `${left} left before ${next.label}`
              : `Open ${next.label}`}
          </Button>
          <Button
            disabled={pool.length === 0}
            onClick={startRound}
            variant="outline"
          >
            Offer unsold ({pool.length})
          </Button>
        </div>
      </div>
    </Module>
  );
}

function TierTable() {
  const { tiers } = useTiers();
  return (
    <Module>
      <Head title="Tiers" />
      <div className="px-2 pb-2">
        <Table aria-label="Tiers">
          <TableHeader>
            <TableRow>
              <TableHead>Tier</TableHead>
              <TableHead className="text-right">Starts at</TableHead>
              <TableHead className="text-right">Per Team</TableHead>
              <TableHead className="text-right">Offered</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tiers.map((tier) => (
              <TableRow
                className={cn(
                  tier.active &&
                    "bg-warning/40 font-semibold hover:bg-warning/40",
                )}
                key={tier.id}
              >
                <TableCell>{tier.label}</TableCell>
                <TableCell className="text-right">
                  <Cr value={tier.startingPrice} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {tier.min} to {tier.max}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {tier.offered} of {tier.total}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function StepList() {
  const { left, pool, startRound, tiers } = useTiers();
  return (
    <Module>
      <ol className="flex flex-col divide-y divide-border px-4 py-1">
        {tiers.map((tier, index) => (
          <li className="flex items-center gap-3 py-3" key={tier.id}>
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg",
                tier.complete
                  ? "bg-foreground text-background"
                  : tier.active
                    ? "bg-warning"
                    : "bg-foreground/8 text-muted-foreground",
              )}
            >
              {tier.complete ? (
                <Check aria-hidden className="size-4" />
              ) : tier.active ? (
                <Gavel aria-hidden className="size-3.5" />
              ) : (
                <Lock aria-hidden className="size-3.5" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-medium">{tier.label}</span>
              {tier.active ? (
                <Meter
                  fraction={tier.offered / tier.total}
                  label={`${tier.label} offered`}
                />
              ) : (
                <span className="text-xs text-muted-foreground">
                  {tier.complete
                    ? "Every Player offered"
                    : `Opens after ${tiers[index - 1]!.label}`}
                </span>
              )}
            </div>
            {tier.active && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {left} to go
              </span>
            )}
          </li>
        ))}
        {pool.length > 0 && (
          <li className="flex items-center justify-between gap-3 py-3">
            <span>
              <span className="font-medium">Unsold Pool</span>
              <span className="text-muted-foreground">
                {" "}
                {pool.length} waiting
              </span>
            </span>
            <Button onClick={startRound} size="sm" variant="outline">
              Start Unsold Round
            </Button>
          </li>
        )}
      </ol>
    </Module>
  );
}

function PlayerPips() {
  const demo = useDemo();
  return (
    <Module>
      <Head title="Every Player, by Tier" />
      <ul className="flex flex-col gap-3 px-4 pb-4">
        {demo.tiers.map((tier) => (
          <li className="flex items-center gap-3" key={tier.id}>
            <span className="w-12 shrink-0 font-medium">{tier.label}</span>
            <span className="flex flex-1 flex-wrap gap-1">
              {demo.players
                .filter(
                  (player) =>
                    player.tierId === tier.id &&
                    player.status !== "preassigned",
                )
                .map((player) => {
                  const team = demo.team(player.teamId);
                  return (
                    <span
                      className={cn(
                        "size-6 rounded-md",
                        !team &&
                          (player.status === "active"
                            ? "bg-warning"
                            : player.status === "unsold"
                              ? "bg-well shadow-[inset_0_0_0_1.5px_var(--foreground)]"
                              : "bg-foreground/12"),
                      )}
                      key={player.id}
                      style={team ? { backgroundColor: team.color } : undefined}
                      title={player.name}
                    >
                      <span className="sr-only">
                        {player.name}, {player.status}
                      </span>
                    </span>
                  );
                })}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[3px] bg-warning" /> On
          offer
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-3 rounded-[3px] bg-well shadow-[inset_0_0_0_1.5px_var(--foreground)]"
          />
          Unsold
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[3px] bg-foreground/12" />
          To come
        </span>
      </p>
    </Module>
  );
}

function TierGate() {
  const { active, left, next, pool, startRound } = useTiers();
  const checks = [
    {
      done: left === 0,
      label: `Offer every ${active.label} Player`,
      state: left ? `${left} left` : "Done",
    },
    {
      done: pool.length === 0,
      label: "Clear the Unsold Pool",
      state: pool.length ? `${pool.length} waiting` : "Empty",
    },
  ];
  return (
    <Module>
      <Head title={`Before ${next.label} opens`}>
        starts at {formatCredits(next.startingPrice)} cr
      </Head>
      <ul className="flex flex-col divide-y divide-border border-y px-4">
        {checks.map((check) => (
          <li
            className="flex min-h-10 items-center justify-between gap-3"
            key={check.label}
          >
            <span>{check.label}</span>
            <Badge variant={check.done ? "success" : "warning"}>
              {check.state}
            </Badge>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2 p-3">
        <Button
          disabled={pool.length === 0}
          onClick={startRound}
          variant="outline"
        >
          Start Unsold Round
        </Button>
        <Button disabled={left > 0}>Open {next.label}</Button>
      </div>
    </Module>
  );
}

export const tiersSection: Section = {
  id: "tiers",
  role: "organizer",
  title: "Tiers and Unsold Rounds",
  variants: [
    {
      name: "Tier bar",
      note: "Widths follow the number of Players. The key says why it is locked.",
      View: TierBar,
    },
    {
      name: "Tier table",
      note: "The numbers and nothing else.",
      View: TierTable,
    },
    {
      name: "Step list",
      note: "Reads top to bottom as the order of the night.",
      View: StepList,
    },
    {
      name: "Player pips",
      note: "One cap per Player, coloured by the Team that bought them.",
      View: PlayerPips,
    },
    {
      name: "Tier gate",
      note: "Only what stands between you and the next Tier.",
      View: TierGate,
    },
  ],
};

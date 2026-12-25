"use client";

import { Crown, Flag, TrendingUp } from "lucide-react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { INCREMENT, YOUR_TEAM, useDemo, type DemoBid } from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Module,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function useSteps() {
  const demo = useDemo();
  return demo.bids.map((bid, index) => ({
    ...bid,
    jump: index === 0 ? 0 : bid.amount - demo.bids[index - 1]!.amount,
    leads: index === demo.bids.length - 1,
    team: demo.team(bid.teamId)!,
  }));
}

function Empty() {
  const { activePlayer } = useDemo();
  return (
    <p className="px-4 pb-5 text-muted-foreground">
      No Bids yet. Opens at {formatCredits(activePlayer.startingPrice)} cr.
    </p>
  );
}

function count(bids: DemoBid[]): string {
  return `${bids.length} ${bids.length === 1 ? "Bid" : "Bids"}`;
}

function LogTable() {
  const steps = useSteps().reverse();
  return (
    <Module>
      <Head title="Bids">{count(steps)}</Head>
      {steps.length === 0 ? (
        <Empty />
      ) : (
        <div className="max-h-80 overflow-y-auto px-2 pb-2">
          <Table aria-label="Bids for this Player">
            <TableHeader>
              <TableRow>
                <TableHead>Team</TableHead>
                <TableHead className="text-right">Raise</TableHead>
                <TableHead className="text-right">Bid</TableHead>
                <TableHead className="text-right">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {steps.map((step) => (
                <TableRow
                  className={cn(
                    step.leads &&
                      "bg-warning/40 font-semibold hover:bg-warning/40",
                  )}
                  key={step.id}
                >
                  <TableCell>
                    <TeamName team={step.team} />
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {step.jump ? `+${formatCredits(step.jump)}` : "Opened"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Cr value={step.amount} />
                  </TableCell>
                  <TableCell className="text-right font-normal text-muted-foreground tabular-nums">
                    {step.time}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Module>
  );
}

function Conversation() {
  const steps = useSteps();
  return (
    <Module>
      <Head title="Bids">{count(steps)}</Head>
      {steps.length === 0 && <Empty />}
      <ol className="flex max-h-96 flex-col-reverse gap-2 overflow-y-auto px-4 pb-4">
        {steps.reverse().map((step) => {
          const yours = step.teamId === YOUR_TEAM;
          return (
            <li
              className={cn(
                "flex max-w-[85%] items-end gap-2",
                yours && "flex-row-reverse self-end",
              )}
              key={step.id}
            >
              <Cap color={step.team.color} name={step.team.name} />
              <div
                className={cn(
                  "flex flex-col rounded-[12px] px-3 py-2",
                  step.leads
                    ? "bg-warning"
                    : yours
                      ? "bg-foreground text-background"
                      : "bg-white/60",
                )}
              >
                <span className="text-xs">
                  {yours ? "Your Team" : step.team.name}
                </span>
                <span className="flex items-baseline gap-2">
                  <Cr
                    className="text-lg leading-tight font-semibold"
                    value={step.amount}
                  />
                  {step.jump > INCREMENT && (
                    <span className="text-xs">
                      jumped {formatCredits(step.jump)}
                    </span>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </Module>
  );
}

function PriceClimb() {
  const demo = useDemo();
  const steps = useSteps().slice(-8);
  const top = demo.price;
  return (
    <Module>
      <Head title="Price climb">{count(demo.bids)}</Head>
      {steps.length === 0 ? (
        <Empty />
      ) : (
        <ol className="flex h-56 items-end gap-1.5 px-4 pb-4">
          {steps.map((step) => (
            <li
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
              key={step.id}
            >
              <span
                className={cn(
                  "text-xs tabular-nums",
                  step.leads ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {formatCredits(step.amount)}
              </span>
              <div
                className="flex w-full items-end justify-center rounded-[6px] pb-1.5"
                style={{
                  backgroundColor: step.team.color,
                  height: `${Math.max(18, (step.amount / top) * 80)}%`,
                }}
                title={step.team.name}
              >
                <span className="sr-only">{step.team.name}</span>
                <span aria-hidden className="text-xs font-bold text-white">
                  {step.team.name.charAt(0)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Module>
  );
}

function ByTeam() {
  const demo = useDemo();
  const rows = demo.teams
    .map((team) => {
      const own = demo.bids.filter((bid) => bid.teamId === team.id);
      return { bids: own.length, last: own.at(-1)?.amount ?? 0, team };
    })
    .sort((a, b) => b.last - a.last);
  return (
    <Module>
      <Head title="Who is still in">{count(demo.bids)}</Head>
      <ol className="flex flex-col px-2 pb-2">
        {rows.map(({ bids, last, team }) => {
          const leads = team.id === demo.leader?.id;
          return (
            <li
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-lg px-2",
                leads && "bg-warning/45 font-semibold",
                !last && "text-muted-foreground",
              )}
              key={team.id}
            >
              <TeamName className="flex-1" size="sm" team={team} />
              {leads && <Crown aria-label="Leading" className="size-4" />}
              <span className="text-xs font-normal tabular-nums">
                {bids ? `${bids} ${bids === 1 ? "Bid" : "Bids"}` : "No Bid"}
              </span>
              <Cr className="w-20 text-right" value={last || null} />
            </li>
          );
        })}
      </ol>
    </Module>
  );
}

function EventLog() {
  const demo = useDemo();
  const steps = useSteps().reverse();
  return (
    <Module>
      <Head title="This Player">{count(demo.bids)}</Head>
      <ol className="flex max-h-96 flex-col overflow-y-auto px-4 pb-4">
        {steps.map((step) => (
          <li className="flex gap-3" key={step.id}>
            <div className="flex flex-col items-center">
              <Cap color={step.team.color} name={step.team.name} />
              <span aria-hidden className="w-px flex-1 bg-foreground/20" />
            </div>
            <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 pt-0.5 pb-3.5">
              <span className="font-semibold">{step.team.name}</span>
              <span>bid</span>
              <Cr className="font-semibold" value={step.amount} />
              {step.jump > INCREMENT && (
                <Badge variant="outline">
                  <TrendingUp aria-hidden /> Jump of {formatCredits(step.jump)}
                </Badge>
              )}
              {step.leads && <Badge variant="neon">Leading</Badge>}
              <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                {step.time}
              </span>
            </p>
          </li>
        ))}
        <li className="flex items-center gap-3">
          <span className="flex size-6 items-center justify-center rounded-md bg-foreground/10">
            <Flag aria-hidden className="size-3.5" />
          </span>
          <span className="text-muted-foreground">
            {demo.activePlayer.name} offered at{" "}
            {formatCredits(demo.activePlayer.startingPrice)} cr
          </span>
        </li>
      </ol>
    </Module>
  );
}

function TeamLanes() {
  const demo = useDemo();
  const steps = useSteps().slice(-8).reverse();
  return (
    <Module>
      <Head title="Bids by Team">{count(demo.bids)}</Head>
      {steps.length === 0 ? (
        <Empty />
      ) : (
        <div className="px-3 pb-3">
          <Table aria-label="Bids by Team" className="table-fixed text-center">
            <TableHeader>
              <TableRow>
                {demo.teams.map((team) => (
                  <TableHead className="h-9 px-0" key={team.id}>
                    <span className="sr-only">{team.name}</span>
                    <Cap
                      className="mx-auto"
                      color={team.color}
                      name={team.name}
                    />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {steps.map((step) => (
                <TableRow className="border-0" key={step.id}>
                  {demo.teams.map((team) => (
                    <TableCell className="h-8 px-0.5 py-0.5" key={team.id}>
                      {team.id === step.teamId ? (
                        <span
                          className={cn(
                            "flex h-7 items-center justify-center rounded-[6px] text-xs font-semibold tabular-nums",
                            step.leads ? "bg-warning" : "bg-white/60",
                          )}
                        >
                          {formatCredits(step.amount)}
                        </span>
                      ) : (
                        <span
                          aria-hidden
                          className="mx-auto block size-1 rounded-full bg-foreground/15"
                        />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Module>
  );
}

export const streamSection: Section = {
  id: "stream",
  role: "both",
  title: "Bid stream",
  variants: [
    {
      name: "Log table",
      note: "Newest first, aligned columns. Best for the Organizer.",
      View: LogTable,
    },
    {
      name: "Conversation",
      note: "Your Bids sit on the right. Friendly, but uses the most height.",
      View: Conversation,
    },
    {
      name: "Price climb",
      note: "Bars take the Team's colour, so a two-Team duel is obvious.",
      View: PriceClimb,
    },
    {
      name: "Who is still in",
      note: "One row per Team instead of one per Bid. It never needs to scroll.",
      View: ByTeam,
    },
    {
      name: "Event log",
      note: "Reads as the story of this Player from the offer onward.",
      View: EventLog,
    },
    {
      name: "Team lanes",
      note: "A column per Team. Gets tight above eight Teams.",
      View: TeamLanes,
    },
  ],
};

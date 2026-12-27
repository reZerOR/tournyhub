"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Crown } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { teamMonogramStyle } from "@/features/auctions/live/live-theme";

import {
  BUDGET,
  MAX_ROSTER,
  TIERS,
  YOUR_TEAM,
  useDemo,
  type DemoTeam,
} from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Meter,
  Module,
  TeamName,
  formatCredits,
  type Section,
} from "../parts";

function RosterList({ team }: { team: DemoTeam }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {team.roster.map((player) => (
        <li
          className="flex min-h-8 items-center justify-between gap-3"
          key={player.id}
        >
          <span className="truncate">{player.name}</span>
          {player.amount === null ? (
            <Badge variant="roster">Representative</Badge>
          ) : (
            <Cr value={player.amount} />
          )}
        </li>
      ))}
    </ul>
  );
}

function BudgetRows() {
  const demo = useDemo();
  return (
    <Module>
      <Head title="Teams">Budget remaining</Head>
      <ul className="flex flex-col px-2 pb-2">
        {demo.teams.map((team) => (
          <li
            className={cn(
              "flex flex-col gap-1.5 rounded-lg px-2 py-2",
              team.id === demo.leader?.id && "bg-warning/45",
            )}
            key={team.id}
          >
            <div className="flex items-center justify-between gap-3">
              <TeamName className="font-medium" size="sm" team={team} />
              <Cr className="text-base font-semibold" value={team.remaining} />
            </div>
            <Meter
              color={team.color}
              fraction={team.remaining / BUDGET}
              label={`${team.name} Budget remaining`}
            />
          </li>
        ))}
      </ul>
    </Module>
  );
}

type SortKey = "remaining" | "roster" | "spent";
function CompareTable() {
  const demo = useDemo();
  const [sort, setSort] = useState<SortKey>("remaining");
  const [descending, setDescending] = useState(true);
  const value = (team: DemoTeam) =>
    sort === "roster" ? team.roster.length : team[sort];
  const rows = [...demo.teams].sort(
    (a, b) => (value(b) - value(a)) * (descending ? 1 : -1),
  );
  const columns: { key: SortKey; label: string }[] = [
    { key: "remaining", label: "Left" },
    { key: "spent", label: "Spent" },
    { key: "roster", label: "Roster" },
  ];
  return (
    <Module>
      <Head title="Teams">{demo.teams.length} Teams</Head>
      <div className="px-2 pb-2">
        <Table aria-label="Team comparison">
          <TableHeader>
            <TableRow>
              <TableHead>Team</TableHead>
              {columns.map((column) => (
                <TableHead
                  aria-sort={
                    sort !== column.key
                      ? "none"
                      : descending
                        ? "descending"
                        : "ascending"
                  }
                  className="px-0 text-right"
                  key={column.key}
                >
                  <Button
                    onClick={() => {
                      if (sort === column.key) setDescending(!descending);
                      else {
                        setSort(column.key);
                        setDescending(true);
                      }
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    {column.label}
                    {sort === column.key &&
                      (descending ? <ArrowDown /> : <ArrowUp />)}
                  </Button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((team) => (
              <TableRow
                className={cn(
                  team.id === demo.leader?.id &&
                    "bg-warning/40 hover:bg-warning/40",
                )}
                key={team.id}
              >
                <TableCell className="max-w-36">
                  <TeamName
                    className={cn(
                      "max-w-full",
                      team.id === YOUR_TEAM && "font-semibold",
                    )}
                    team={team}
                  />
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCredits(team.remaining)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCredits(team.spent)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {team.roster.length} of {MAX_ROSTER}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Module>
  );
}

function RosterBoard() {
  const demo = useDemo();
  return (
    <Module>
      <div
        aria-label="Roster board"
        className="overflow-x-auto p-3"
        role="region"
        tabIndex={0}
      >
        <ul className="grid min-w-[46rem] grid-cols-6 gap-1.5">
          {demo.teams.map((team) => (
            <li className="flex min-w-0 flex-col gap-1.5" key={team.id}>
              <div
                className="flex flex-col rounded-lg px-2.5 py-2"
                style={teamMonogramStyle(team.color)}
              >
                <span className="flex items-center justify-between gap-1 text-xs font-medium">
                  <span className="truncate">{team.name}</span>
                  {team.id === demo.leader?.id && (
                    <Crown aria-label="Leading" className="size-3.5 shrink-0" />
                  )}
                </span>
                <Cr
                  className="text-base font-semibold"
                  value={team.remaining}
                />
              </div>
              <ol className="flex flex-col gap-1">
                {Array.from({ length: MAX_ROSTER }, (_, index) => {
                  const player = team.roster[index];
                  return player ? (
                    <li
                      className="flex h-10 flex-col justify-center rounded-[6px] bg-white/60 px-2.5 leading-tight"
                      key={index}
                    >
                      <span className="truncate text-xs font-medium">
                        {player.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {player.amount === null ? (
                          "Representative"
                        ) : (
                          <Cr value={player.amount} />
                        )}
                      </span>
                    </li>
                  ) : (
                    <li
                      className="h-10 rounded-[6px] bg-foreground/5"
                      key={index}
                    >
                      <span className="sr-only">Open place</span>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ul>
      </div>
    </Module>
  );
}

function FoldingRows() {
  const demo = useDemo();
  return (
    <Module>
      <Head title="Teams">{demo.teams.length} Teams</Head>
      <div className="flex flex-col divide-y divide-border border-t">
        {demo.teams.map((team) => (
          <details
            className="group"
            key={team.id}
            name="prototype-team-roster"
            open={team.id === YOUR_TEAM}
          >
            <summary
              className={cn(
                "flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 hover:bg-white/40 [&::-webkit-details-marker]:hidden",
                team.id === demo.leader?.id && "bg-warning/40",
              )}
            >
              <TeamName className="flex-1 font-medium" size="sm" team={team} />
              <span className="text-xs text-muted-foreground tabular-nums">
                {team.roster.length} of {MAX_ROSTER}
              </span>
              <Cr className="font-semibold" value={team.remaining} />
              <ChevronDown
                aria-hidden
                className="size-4 text-muted-foreground transition-transform duration-150 group-open:rotate-180"
              />
            </summary>
            <div className="bg-white/40 py-1 pr-4 pl-12">
              <RosterList team={team} />
            </div>
          </details>
        ))}
      </div>
    </Module>
  );
}

function OneTeam() {
  const demo = useDemo();
  return (
    <Module>
      <Tabs className="gap-0" defaultValue={YOUR_TEAM}>
        <div className="p-3 pb-0">
          <TabsList className="grid w-full grid-cols-6 group-data-horizontal/tabs:h-10">
            {demo.teams.map((team) => (
              <TabsTrigger
                aria-label={team.name}
                className="px-0"
                key={team.id}
                value={team.id}
              >
                <Cap color={team.color} name={team.name} />
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {demo.teams.map((team) => (
          <TabsContent key={team.id} value={team.id}>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-end justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-semibold">
                    {team.name}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {team.roster.length} of {MAX_ROSTER} on Roster
                  </span>
                </div>
                <Cr
                  className="text-2xl font-semibold tracking-tight"
                  value={team.remaining}
                />
              </div>
              <RosterList team={team} />
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </Module>
  );
}

function TierPlaces() {
  const demo = useDemo();
  return (
    <Module>
      <Head title="Places filled by Tier">max {MAX_ROSTER} each</Head>
      <div className="px-2 pb-2">
        <Table aria-label="Places filled by Tier">
          <TableHeader>
            <TableRow>
              <TableHead>Team</TableHead>
              {TIERS.map((tier) => (
                <TableHead key={tier.id}>{tier.label}</TableHead>
              ))}
              <TableHead className="text-right">Left</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {demo.teams.map((team) => (
              <TableRow
                className={cn(
                  "h-10",
                  team.id === demo.leader?.id &&
                    "bg-warning/40 hover:bg-warning/40",
                )}
                key={team.id}
              >
                <TableCell>
                  <Cap
                    className="@sm:hidden"
                    color={team.color}
                    name={team.name}
                  />
                  <span className="sr-only">{team.name}</span>
                  <span aria-hidden className="hidden @sm:block">
                    <TeamName className="max-w-32" team={team} />
                  </span>
                </TableCell>
                {TIERS.map((tier) => {
                  const filled = team.roster.filter(
                    (player) => player.tierId === tier.id,
                  ).length;
                  return (
                    <TableCell key={tier.id}>
                      <span className="flex gap-0.5">
                        <span className="sr-only">
                          {filled} of {tier.max}, {tier.min} needed
                        </span>
                        {Array.from({ length: tier.max }, (_, index) => (
                          <span
                            aria-hidden
                            className={cn(
                              "size-3 rounded-[3px]",
                              index >= filled &&
                                (index < tier.min
                                  ? "bg-well shadow-[inset_0_0_0_1.5px_var(--foreground)]"
                                  : "bg-foreground/12"),
                            )}
                            key={index}
                            style={
                              index < filled
                                ? { backgroundColor: team.color }
                                : undefined
                            }
                          />
                        ))}
                      </span>
                    </TableCell>
                  );
                })}
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCredits(team.remaining)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="flex items-center gap-1.5 px-2 pt-2 pb-1 text-xs text-muted-foreground">
          <span
            aria-hidden
            className="size-3 rounded-[3px] bg-well shadow-[inset_0_0_0_1.5px_var(--foreground)]"
          />
          Still needed for the Tier minimum
        </p>
      </div>
    </Module>
  );
}

export const teamsSection: Section = {
  id: "teams",
  role: "both",
  title: "Teams and Rosters",
  variants: [
    {
      name: "Budget rows",
      note: "Answers one question: who can still afford this.",
      View: BudgetRows,
    },
    {
      name: "Compare table",
      note: "Sort by what is left, spent or filled. Scales to many Teams.",
      View: CompareTable,
    },
    {
      name: "Folding rows",
      note: "Budgets stay visible and one Roster opens at a time.",
      View: FoldingRows,
    },
    {
      name: "One Team at a time",
      note: "Caps are the tabs. Works well in a narrow column.",
      View: OneTeam,
    },
    {
      name: "Tier places",
      needs: "Tier limits for every role",
      note: "Shows which Teams must still buy in this Tier.",
      View: TierPlaces,
    },
    {
      name: "Roster board",
      note: "Every Roster at once. Needs the full page width.",
      View: RosterBoard,
      wide: true,
    },
  ],
};

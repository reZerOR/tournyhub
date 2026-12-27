"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { teamMonogramStyle } from "@/features/auctions/live/live-theme";

import {
  TIERS,
  useDemo,
  type DemoPlayer,
  type PlayerStatus,
} from "../demo-state";
import {
  Cap,
  Cr,
  Head,
  Module,
  STATUS_LABEL,
  StatusBadge,
  TeamName,
  type Section,
} from "../parts";

const tierLabel = (id: string) => TIERS.find((tier) => tier.id === id)!.label;

function matches(player: DemoPlayer, query: string): boolean {
  return player.name.toLowerCase().includes(query.trim().toLowerCase());
}

function NoMatch({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-6">
      <span className="text-muted-foreground">No Players match.</span>
      <Button onClick={onReset} size="sm" variant="outline">
        Clear filters
      </Button>
    </div>
  );
}

function FilterTable() {
  const demo = useDemo();
  const id = useId();
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState("all");
  const [status, setStatus] = useState("all");
  const rows = demo.players.filter(
    (player) =>
      matches(player, query) &&
      (tier === "all" || player.tierId === tier) &&
      (status === "all" || player.status === status),
  );
  return (
    <Module>
      <div className="grid grid-cols-2 gap-3 border-b p-4 @xl:grid-cols-[1fr_auto_auto_auto] @xl:items-end">
        <Field className="col-span-2 @xl:col-span-1">
          <FieldLabel htmlFor={`${id}-q`}>Player name</FieldLabel>
          <Input
            id={`${id}-q`}
            onChange={(event) => setQuery(event.target.value)}
            value={query}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-t`}>Tier</FieldLabel>
          <NativeSelect
            id={`${id}-t`}
            onChange={(event) => setTier(event.target.value)}
            value={tier}
          >
            <NativeSelectOption value="all">All Tiers</NativeSelectOption>
            {TIERS.map((item) => (
              <NativeSelectOption key={item.id} value={item.id}>
                {item.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-s`}>Status</FieldLabel>
          <NativeSelect
            id={`${id}-s`}
            onChange={(event) => setStatus(event.target.value)}
            value={status}
          >
            <NativeSelectOption value="all">Any status</NativeSelectOption>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <span className="text-xs text-muted-foreground tabular-nums @xl:pb-1.5">
          {rows.length} of {demo.players.length}
        </span>
      </div>
      {rows.length === 0 ? (
        <NoMatch
          onReset={() => {
            setQuery("");
            setTier("all");
            setStatus("all");
          }}
        />
      ) : (
        <div className="max-h-96 overflow-y-auto px-2 pb-2">
          <Table aria-label="Players">
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="text-right">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((player) => (
                <TableRow key={player.id}>
                  <TableCell className="font-medium">{player.name}</TableCell>
                  <TableCell>{tierLabel(player.tierId)}</TableCell>
                  <TableCell>
                    <StatusBadge status={player.status} />
                  </TableCell>
                  <TableCell>
                    {player.teamId && (
                      <TeamName team={demo.team(player.teamId)} />
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {player.amount !== null && <Cr value={player.amount} />}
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

function ColourBoard() {
  const demo = useDemo();
  return (
    <Module>
      <div className="flex flex-col gap-4 p-4">
        {demo.tiers.map((tier) => (
          <div className="flex flex-col gap-2" key={tier.id}>
            <p className="flex items-baseline gap-2">
              <span className="font-semibold">{tier.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {tier.offered} of {tier.total} offered
              </span>
            </p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-1.5">
              {demo.players
                .filter((player) => player.tierId === tier.id)
                .map((player) => {
                  const team = demo.team(player.teamId);
                  return (
                    <li
                      className={cn(
                        "flex h-13 flex-col justify-center rounded-lg px-2.5 leading-tight",
                        !team &&
                          (player.status === "active"
                            ? "bg-warning"
                            : player.status === "unsold"
                              ? "bg-foreground/10"
                              : "bg-white/60"),
                      )}
                      key={player.id}
                      style={team ? teamMonogramStyle(team.color) : undefined}
                    >
                      <span className="truncate font-medium">
                        {player.name}
                      </span>
                      <span className="truncate text-xs">
                        {player.amount !== null ? (
                          <>
                            {team!.name.split(" ")[0]},{" "}
                            <Cr value={player.amount} />
                          </>
                        ) : (
                          STATUS_LABEL[player.status]
                        )}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
    </Module>
  );
}

function TierGroups() {
  const demo = useDemo();
  return (
    <Module>
      <div
        aria-label="Players by Tier"
        className="max-h-[28rem] overflow-y-auto"
        role="region"
        tabIndex={0}
      >
        {demo.tiers.map((tier) => (
          <div key={tier.id}>
            <p className="sticky top-0 z-1 flex items-center justify-between gap-3 border-y bg-muted px-4 py-1.5">
              <span className="font-semibold">{tier.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                From <Cr value={tier.startingPrice} />
              </span>
            </p>
            <ul className="divide-y divide-border px-4">
              {demo.players
                .filter((player) => player.tierId === tier.id)
                .map((player) => (
                  <li
                    className="flex min-h-9 items-center gap-3 py-1"
                    key={player.id}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {player.name}
                    </span>
                    {player.teamId ? (
                      <TeamName
                        className="max-w-36 text-xs"
                        team={demo.team(player.teamId)}
                      />
                    ) : (
                      <StatusBadge status={player.status} />
                    )}
                    {player.amount !== null && (
                      <Cr
                        className="w-18 text-right font-medium"
                        value={player.amount}
                      />
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </Module>
  );
}

function ListAndDetail() {
  const demo = useDemo();
  const [picked, setPicked] = useState("p5");
  const player = demo.players.find((item) => item.id === picked)!;
  const team = demo.team(player.teamId);
  return (
    <Module>
      <div className="grid @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ul className="max-h-80 overflow-y-auto border-b p-2 @xl:max-h-96 @xl:border-r @xl:border-b-0">
          {demo.players.map((item) => (
            <li key={item.id}>
              <button
                aria-pressed={item.id === picked}
                className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 text-left hover:bg-white/40 aria-pressed:bg-key aria-pressed:font-medium"
                onClick={() => setPicked(item.id)}
                type="button"
              >
                <span className="truncate">{item.name}</span>
                <StatusBadge status={item.status} />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-3">
            <Cap color={team?.color} name={player.name} size="lg" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-lg font-semibold tracking-tight">
                {player.name}
              </span>
              <span className="text-muted-foreground">
                {player.role}, {tierLabel(player.tierId)}
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <StatusBadge status={player.status} />
            </dd>
            <dt className="text-muted-foreground">Starting Price</dt>
            <dd>
              <Cr value={player.startingPrice} />
            </dd>
            {team && (
              <>
                <dt className="text-muted-foreground">Team</dt>
                <dd>
                  <TeamName team={team} />
                </dd>
              </>
            )}
            {player.amount !== null && (
              <>
                <dt className="text-muted-foreground">Sold for</dt>
                <dd className="font-semibold">
                  <Cr value={player.amount} />
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>
    </Module>
  );
}

const LANES: PlayerStatus[] = ["waiting", "active", "sold", "unsold"];
function StatusLanes() {
  const demo = useDemo();
  return (
    <Module>
      <div
        aria-label="Players by status"
        className="overflow-x-auto"
        role="region"
        tabIndex={0}
      >
        <div className="grid min-w-[42rem] grid-cols-4 divide-x divide-border">
          {LANES.map((status) => {
            const own = demo.players.filter(
              (player) => player.status === status,
            );
            return (
              <div className="flex min-w-0 flex-col" key={status}>
                <p className="flex items-center justify-between px-3 pt-3 pb-2">
                  <span className="font-semibold">{STATUS_LABEL[status]}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {own.length}
                  </span>
                </p>
                <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto px-2 pb-3">
                  {own.map((player) => (
                    <li
                      className={cn(
                        "flex flex-col rounded-[6px] px-2.5 py-1.5",
                        status === "active" ? "bg-warning" : "bg-white/50",
                      )}
                      key={player.id}
                    >
                      <span className="truncate font-medium">
                        {player.name}
                      </span>
                      <span className="flex items-center justify-between gap-2 text-xs">
                        {player.teamId ? (
                          <>
                            <TeamName team={demo.team(player.teamId)} />
                            <Cr value={player.amount} />
                          </>
                        ) : (
                          tierLabel(player.tierId)
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </Module>
  );
}

function SearchFirst() {
  const demo = useDemo();
  const id = useId();
  const [query, setQuery] = useState("");
  const [view, setView] = useState("waiting");
  const views = [
    { label: "To come", value: "waiting" },
    { label: "Sold", value: "sold" },
    { label: "Unsold Pool", value: "unsold" },
    { label: "Everyone", value: "all" },
  ];
  const rows = demo.players.filter(
    (player) =>
      matches(player, query) && (view === "all" || player.status === view),
  );
  return (
    <Module>
      <Head title="Find a Player">{rows.length} shown</Head>
      <div className="flex flex-col gap-3 px-4 pb-3">
        <div className="relative">
          <label className="sr-only" htmlFor={id}>
            Player name
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="h-10 pl-9 md:text-base pointer-coarse:h-11"
            id={id}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type a name"
            type="search"
            value={query}
          />
        </div>
        <ToggleGroup
          aria-label="Player status"
          className="max-w-full flex-wrap"
          onValueChange={(value) => value[0] && setView(String(value[0]))}
          value={[view]}
        >
          {views.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value}>
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {rows.length === 0 ? (
        <NoMatch
          onReset={() => {
            setQuery("");
            setView("all");
          }}
        />
      ) : (
        <ul className="max-h-72 divide-y divide-border overflow-y-auto border-t px-4">
          {rows.map((player) => (
            <li
              className="flex min-h-11 items-center justify-between gap-3"
              key={player.id}
            >
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-medium">{player.name}</span>
                <span className="text-xs text-muted-foreground">
                  {tierLabel(player.tierId)}
                </span>
              </div>
              {player.teamId ? (
                <div className="flex shrink-0 flex-col items-end leading-tight">
                  <TeamName team={demo.team(player.teamId)} />
                  <Cr className="text-xs" value={player.amount} />
                </div>
              ) : (
                <StatusBadge status={player.status} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Module>
  );
}

export const playersSection: Section = {
  id: "players",
  role: "both",
  title: "Player directory",
  variants: [
    {
      name: "Filter table",
      note: "Today's table with the filters on one line and nothing hidden.",
      View: FilterTable,
    },
    {
      name: "Colour board",
      note: "Sold Players take their Team's colour. The best overview on a big screen.",
      View: ColourBoard,
    },
    {
      name: "Tier groups",
      note: "Tier headings stick while you scroll, so there is no Tier filter to set.",
      View: TierGroups,
    },
    {
      name: "List and detail",
      needs: "Player role and Starting Price",
      note: "Look through Players without opening a dialog each time.",
      View: ListAndDetail,
    },
    {
      name: "Status lanes",
      note: "Players move left to right through the night.",
      View: StatusLanes,
    },
    {
      name: "Search first",
      note: "One large field and four views. The best on a phone.",
      View: SearchFirst,
    },
  ],
  wide: true,
};

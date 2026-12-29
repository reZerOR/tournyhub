"use client";

import { memo, useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type {
  LivePlayerSummary,
  LiveTeamPublicState,
  LiveTierProgress,
} from "@/domain/live";
import { Credits, LiveModule, LiveModuleHead, teamLabel } from "./live-parts";
import {
  isRemainingPlayer,
  PLAYER_STATUS_LABELS,
  summarizePlayers,
} from "./live-player-directory";
import { LivePlayersPanel } from "./live-players-panel";
import { getTeamColor, teamMonogramStyle } from "./live-theme";

type Show = "all" | "remaining" | "taken";

const FACES: Partial<Record<LivePlayerSummary["status"], string>> = {
  active: "bg-warning text-warning-foreground",
  final_unsold: "bg-foreground/10 text-muted-foreground",
  unsold: "bg-foreground/10",
};

function PlayerTile({
  onPlayer,
  player,
  team,
}: {
  onPlayer: (playerEntryId: string) => void;
  player: LivePlayerSummary;
  team: LiveTeamPublicState | undefined;
}) {
  return (
    <button
      className={cn(
        "flex min-h-13 w-full cursor-pointer flex-col justify-center rounded-lg px-2.5 py-1.5 text-left leading-tight transition-[transform,filter] duration-150 ease-key hover:brightness-95 active:scale-[0.98]",
        !team && (FACES[player.status] ?? "bg-white/60"),
      )}
      onClick={() => onPlayer(player.id)}
      style={team ? teamMonogramStyle(getTeamColor(team)) : undefined}
      type="button"
    >
      <span className="max-w-full truncate font-medium">
        {player.displayName}
      </span>
      {player.details.length > 0 && (
        <span className="line-clamp-2 max-w-full text-xs break-words">
          {player.details.join(", ")}
        </span>
      )}
      {team ? (
        <span className="flex max-w-full items-baseline justify-between gap-2 text-xs">
          <span className="truncate">{teamLabel(team)}</span>
          {player.status !== "preassigned" && player.amount !== null ? (
            <Credits className="shrink-0" value={player.amount} />
          ) : (
            <abbr
              className="shrink-0 no-underline"
              title={PLAYER_STATUS_LABELS[player.status]}
            >
              Rep
            </abbr>
          )}
        </span>
      ) : (
        <span className="max-w-full truncate text-xs">
          {PLAYER_STATUS_LABELS[player.status]}
        </span>
      )}
    </button>
  );
}

/**
 * The Player directory as a colour board. A sold Player takes the Team's
 * colour, and any tile opens that Player's details. The sortable table stays
 * one press away for exact comparison.
 */
export const LivePlayerBoard = memo(function LivePlayerBoard({
  connectionStale,
  onPlayer,
  players,
  teams,
  tiers,
}: {
  connectionStale: boolean;
  onPlayer: (playerEntryId: string) => void;
  players: LivePlayerSummary[];
  teams: LiveTeamPublicState[];
  tiers: LiveTierProgress[];
}) {
  const id = useId();
  const [view, setView] = useState<"board" | "table">("board");
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");
  const teamsById = useMemo(
    () => new Map(teams.map((team) => [team.id, team])),
    [teams],
  );
  const counts = summarizePlayers(players);
  const needle = query.trim().toLocaleLowerCase();
  const shown = players.filter(
    (player) =>
      player.displayName.toLocaleLowerCase().includes(needle) &&
      (show === "all" ||
        (show === "remaining"
          ? isRemainingPlayer(player)
          : player.teamId !== null)),
  );
  const groups = [
    ...tiers.map((tier) => ({
      detail: `${tier.offeredCount} of ${tier.biddableCount} offered`,
      id: tier.id,
      label: tier.label,
      players: shown.filter((player) => player.tierId === tier.id),
    })),
    {
      detail: null,
      id: "none",
      label: tiers.length > 0 ? "No Tier" : null,
      players: shown.filter(
        (player) => !tiers.some((tier) => tier.id === player.tierId),
      ),
    },
  ].filter((group) => group.players.length > 0);

  return (
    <LiveModule>
      <LiveModuleHead title="Players">
        <span>
          {counts.sold} sold, {counts.remaining} remaining
        </span>
        <ToggleGroup
          aria-label="Player view"
          onValueChange={(value) =>
            value[0] && setView(value[0] as "board" | "table")
          }
          size="sm"
          value={[view]}
        >
          <ToggleGroupItem value="board">Board</ToggleGroupItem>
          <ToggleGroupItem value="table">Table</ToggleGroupItem>
        </ToggleGroup>
      </LiveModuleHead>
      {connectionStale && (
        <p className="px-4 pb-3 text-warning" role="status">
          Reconnecting. Player statuses show the last received update.
        </p>
      )}
      {view === "table" ? (
        <div className="border-t p-4">
          <LivePlayersPanel players={players} teams={teams} tiers={tiers} />
        </div>
      ) : (
        <div className="flex flex-col gap-4 px-4 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full @md:w-64">
              <label className="sr-only" htmlFor={id}>
                Search players
              </label>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="pl-8"
                id={id}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Player name"
                type="search"
                value={query}
              />
            </div>
            <ToggleGroup
              aria-label="Players to show"
              onValueChange={(value) => value[0] && setShow(value[0] as Show)}
              value={[show]}
            >
              <ToggleGroupItem value="all">Everyone</ToggleGroupItem>
              <ToggleGroupItem value="remaining">Remaining</ToggleGroupItem>
              <ToggleGroupItem value="taken">On a Team</ToggleGroupItem>
            </ToggleGroup>
          </div>
          {groups.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <span className="text-muted-foreground">No Players match.</span>
              <Button
                onClick={() => {
                  setQuery("");
                  setShow("all");
                }}
                size="sm"
                variant="outline"
              >
                Clear search
              </Button>
            </div>
          ) : (
            groups.map((group) => (
              <div className="flex flex-col gap-2" key={group.id}>
                {group.label && (
                  <p className="flex items-baseline gap-2">
                    <span className="font-semibold">{group.label}</span>
                    {group.detail && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {group.detail}
                      </span>
                    )}
                  </p>
                )}
                <ul
                  aria-label={group.label ?? "Players"}
                  className="grid grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-1.5"
                >
                  {group.players.map((player) => (
                    <li className="min-w-0" key={player.id}>
                      <PlayerTile
                        onPlayer={onPlayer}
                        player={player}
                        team={teamsById.get(player.teamId ?? "")}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </LiveModule>
  );
});

"use client";

import { memo } from "react";
import { Crown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type {
  LiveRepresentative,
  LiveSale,
  LiveTeamPublicState,
} from "@/domain/live";
import { Credits, LiveModule, LiveModuleHead, teamLabel } from "./live-parts";
import { formatCredits, getTeamColor, teamMonogramStyle } from "./live-theme";

/** Open places drawn one by one before they are summed into a single tile. */
const MOST_OPEN_TILES = 8;

const SOURCE_LABELS: Partial<Record<LiveSale["source"], string>> = {
  direct: "Direct",
  forced: "Forced",
};

interface LiveRosterPanelProps {
  maxRoster: number;
  onPlayer: (playerEntryId: string) => void;
  openSales: LiveSale[];
  representatives: LiveRepresentative[];
  teams: LiveTeamPublicState[];
  youTeamId: null | string;
}

/** Every Roster side by side, with the places each Team still has open. */
export const LiveRosterPanel = memo(function LiveRosterPanel({
  maxRoster,
  onPlayer,
  openSales,
  representatives,
  teams,
  youTeamId,
}: LiveRosterPanelProps) {
  return (
    <LiveModule>
      <LiveModuleHead title="Teams">
        {teams.length} Teams, {maxRoster} places each
      </LiveModuleHead>
      <div
        aria-label="Team Rosters"
        className="overflow-x-auto px-3 pb-3"
        role="region"
        tabIndex={0}
      >
        <ul className="grid auto-cols-[minmax(9.25rem,1fr)] grid-flow-col gap-1.5">
          {teams.map((team) => {
            const color = getTeamColor(team);
            const players = [
              ...representatives
                .filter((rep) => rep.teamId === team.id)
                .map((rep) => ({
                  amount: null,
                  id: rep.id,
                  name: rep.displayName,
                  source: null,
                })),
              ...openSales
                .filter((sale) => sale.teamId === team.id)
                .map((sale) => ({
                  amount: sale.amount,
                  id: sale.playerEntryId,
                  name: sale.playerDisplayName,
                  source: SOURCE_LABELS[sale.source] ?? null,
                })),
            ];
            const open = Math.max(0, maxRoster - players.length);
            return (
              <li
                aria-label={teamLabel(team)}
                className="flex min-w-0 flex-col gap-1.5"
                key={team.id}
              >
                <div
                  className="flex flex-col rounded-lg px-2.5 py-2"
                  style={teamMonogramStyle(color)}
                >
                  <span className="flex min-h-5 items-center justify-between gap-1 text-xs font-semibold">
                    <span className="truncate">{teamLabel(team)}</span>
                    {team.isLeader ? (
                      <Badge variant="neon">
                        <Crown aria-hidden /> Leading
                      </Badge>
                    ) : (
                      team.id === youTeamId && <span>You</span>
                    )}
                  </span>
                  <Credits
                    className="text-lg leading-snug font-semibold"
                    value={team.remainingBudget}
                  />
                  <span className="text-xs tabular-nums">
                    Spent {formatCredits(team.spentCredits)}, Roster{" "}
                    {team.rosterCount}
                  </span>
                </div>
                <ul className="flex flex-col gap-1">
                  {players.map((player) => (
                    <li key={player.id}>
                      <button
                        className="flex min-h-10 w-full cursor-pointer flex-col justify-center rounded-[6px] bg-white/60 px-2.5 py-1 text-left leading-tight transition-colors hover:bg-white"
                        onClick={() => onPlayer(player.id)}
                        type="button"
                      >
                        <span className="max-w-full truncate text-xs font-medium">
                          {player.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {player.amount === null ? (
                            "Representative"
                          ) : (
                            <>
                              <Credits value={player.amount} />
                              {player.source && `, ${player.source}`}
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                  {open > MOST_OPEN_TILES ? (
                    <li className="flex h-10 items-center rounded-[6px] bg-foreground/5 px-2.5 text-xs text-muted-foreground tabular-nums">
                      {open} places open
                    </li>
                  ) : (
                    Array.from({ length: open }, (_, index) => (
                      <li
                        className="h-10 rounded-[6px] bg-foreground/5"
                        key={index}
                      >
                        <span className="sr-only">Open place</span>
                      </li>
                    ))
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </LiveModule>
  );
});

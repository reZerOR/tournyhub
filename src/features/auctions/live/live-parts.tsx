import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import type { LivePlayerSummary, LiveTeamPublicState } from "@/domain/live";
import { PLAYER_STATUS_LABELS } from "./live-player-directory";
import { formatCredits, getTeamColor, teamMonogramStyle } from "./live-theme";

/** Ink, for a Player no Team has acquired. */
export const INK = "#232220";

export function teamLabel(
  team: null | Pick<LiveTeamPublicState, "name" | "position"> | undefined,
): string {
  if (!team) return "Team";
  return team.name ?? `Team ${team.position + 1}`;
}

/** A raised module of the live console. Its children can use container queries. */
export function LiveModule({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "@container relative min-w-0 overflow-hidden rounded-[14px] bg-card text-sm shadow-module",
        className,
      )}
      {...props}
    />
  );
}

export function LiveModuleHead({
  children,
  title,
}: {
  children?: ReactNode;
  title: string;
}) {
  return (
    <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2.5">
      <h2 className="font-semibold">{title}</h2>
      {children && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
          {children}
        </div>
      )}
    </div>
  );
}

const capSizes = {
  lg: "size-12 rounded-[10px] text-xl",
  md: "size-8 rounded-lg text-sm",
  sm: "size-6 rounded-md text-xs",
  xs: "size-4.5 rounded-[4px] text-xs leading-none",
};

/** A solid monogram cap in a Team's colour, or ink for a Player. */
export function Cap({
  className,
  color = INK,
  name,
  size = "sm",
}: {
  className?: string;
  color?: string;
  name: string;
  size?: keyof typeof capSizes;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center font-bold select-none",
        capSizes[size],
        className,
      )}
      style={teamMonogramStyle(color)}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function TeamTag({
  className,
  size = "xs",
  team,
}: {
  className?: string;
  size?: keyof typeof capSizes;
  team: LiveTeamPublicState;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <Cap color={getTeamColor(team)} name={teamLabel(team)} size={size} />
      <span className="truncate">{teamLabel(team)}</span>
    </span>
  );
}

export function Credits({
  className,
  value,
}: {
  className?: string;
  value: null | number;
}) {
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {formatCredits(value)}
      {value !== null && (
        <span className="ml-[0.3em] text-[max(0.5em,0.75rem)] font-normal opacity-75">
          cr
        </span>
      )}
    </span>
  );
}

/** A large price that settles into place whenever it changes. */
export function Price({
  className,
  value,
}: {
  className?: string;
  value: number;
}) {
  return (
    <span
      key={value}
      className={cn(
        "inline-block animate-in font-semibold tracking-tight whitespace-nowrap duration-200 ease-key fade-in-50 slide-in-from-bottom-1",
        className,
      )}
    >
      {formatCredits(value)}
      <span className="ml-[0.25em] text-[max(0.3em,0.75rem)] font-normal tracking-normal opacity-75">
        cr
      </span>
    </span>
  );
}

const STATUS_VARIANT = {
  active: "neon",
  final_unsold: "secondary",
  forced: "success",
  preassigned: "roster",
  sold: "success",
  unsold: "warning",
  waiting: "secondary",
} as const;

export function PlayerStatusBadge({
  status,
}: {
  status: LivePlayerSummary["status"];
}) {
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {PLAYER_STATUS_LABELS[status]}
    </Badge>
  );
}

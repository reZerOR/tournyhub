"use client";

import type { ComponentProps, ComponentType, ReactNode } from "react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import {
  formatCredits,
  teamMonogramStyle,
} from "@/features/auctions/live/live-theme";

import type { DemoTeam, PlayerStatus } from "./demo-state";

export interface Variant {
  View: ComponentType;
  name: string;
  /** What the live snapshot does not send today, when a version relies on it. */
  needs?: string;
  note: string;
  /** Takes the whole row even in a column section. */
  wide?: boolean;
}
export interface Section {
  id: string;
  role: "both" | "organizer" | "representative";
  title: string;
  variants: Variant[];
  /** A full-width surface rather than one that sits in a console column. */
  wide?: boolean;
}

/** A raised module. Its children can use container queries. */
export function Module({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "@container relative min-w-0 overflow-hidden rounded-[14px] bg-card text-sm shadow-module",
        className,
      )}
      {...props}
    />
  );
}

export function Head({
  children,
  title,
}: {
  children?: ReactNode;
  title: string;
}) {
  return (
    <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2.5">
      <p className="font-semibold">{title}</p>
      {children && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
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

/** A Team's solid monogram cap, or an ink cap when there is no Team. */
export function Cap({
  className,
  color = "#232220",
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
      {name.charAt(0)}
    </span>
  );
}

export function TeamName({
  className,
  empty = "No Team",
  size = "xs",
  team,
}: {
  className?: string;
  empty?: string;
  size?: keyof typeof capSizes;
  team: DemoTeam | null | undefined;
}) {
  if (!team) return <span className="opacity-80">{empty}</span>;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <Cap color={team.color} name={team.name} size={size} />
      <span className="truncate">{team.name}</span>
    </span>
  );
}

export function Cr({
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

export function Meter({
  className,
  color = "var(--foreground)",
  fraction,
  label,
}: {
  className?: string;
  color?: string;
  fraction: number;
  label: string;
}) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return (
    <div
      aria-label={label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={percent}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-foreground/12",
        className,
      )}
      role="meter"
    >
      <div
        className="h-full origin-left rounded-full transition-transform duration-200 ease-key"
        style={{
          backgroundColor: color,
          transform: `translateX(${percent - 100}%)`,
        }}
      />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[4px] bg-key px-1 font-sans text-xs font-medium text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.12)]">
      {children}
    </kbd>
  );
}

export const STATUS_LABEL: Record<PlayerStatus, string> = {
  active: "Active",
  preassigned: "Representative",
  sold: "Sold",
  unsold: "Unsold Pool",
  waiting: "Waiting",
};
const STATUS_VARIANT = {
  active: "neon",
  preassigned: "roster",
  sold: "success",
  unsold: "warning",
  waiting: "secondary",
} as const;
export function StatusBadge({ status }: { status: PlayerStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

export { formatCredits };

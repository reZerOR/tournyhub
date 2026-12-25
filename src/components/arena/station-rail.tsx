import * as React from "react";
import Link from "next/link";
import { type LucideIcon } from "lucide-react";
import { cn } from "cn";

/*
  StationRail — the ordered list of stations a surface is worked through.
  Presented as a tab-like navigation bar. Each tab carries a readiness lamp,
  so the tab rail doubles as the object's progress map: the same Readiness engine
  that gates an Auction also lights these tabs.
*/
type StationLampState = "blocked" | "clear" | "pending" | "unknown";

function StationLamp({
  className,
  state = "clear",
}: {
  className?: string;
  state?: StationLampState;
}) {
  return (
    <span
      aria-hidden
      data-slot="station-lamp"
      data-state={state}
      className={cn(
        "size-2 shrink-0 rounded-full ring-1 transition-colors ring-inset",
        state === "clear" && "bg-roster/90 ring-roster/40",
        state === "pending" && "bg-warning/90 ring-warning/40",
        state === "blocked" && "bg-destructive ring-destructive/50",
        state === "unknown" && "bg-muted-foreground/25 ring-transparent",
        className,
      )}
    />
  );
}

function StationRail({
  children,
  className,
  ...props
}: React.ComponentProps<"nav">) {
  return (
    <nav
      aria-label="Auction setup tabs"
      data-slot="station-rail"
      className={cn("w-full overflow-x-auto", className)}
      {...props}
    >
      <ul className="inline-flex min-w-full items-center gap-0.5 rounded-[10px] bg-muted p-0.5 sm:w-auto">
        {children}
      </ul>
    </nav>
  );
}

type StationRailItemProps = {
  active?: boolean;
  href: string;
  icon?: LucideIcon;
  label: string;
  /** Unresolved Readiness requirements owned by this station. */
  outstanding?: number;
  state?: StationLampState;
};

function StationRailItem({
  active = false,
  href,
  icon: Icon,
  label,
  outstanding = 0,
  state = "clear",
}: StationRailItemProps) {
  return (
    <li className="relative shrink-0">
      <Link
        aria-current={active ? "page" : undefined}
        href={href}
        className={cn(
          "relative inline-flex h-7 items-center gap-1.5 rounded-[8px] px-2.5 text-sm font-medium whitespace-nowrap transition-colors",
          active
            ? "bg-key text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.14)]"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <StationLamp state={state} />
        {Icon && (
          <Icon
            aria-hidden
            className={cn(
              "size-3.5 shrink-0 transition-colors",
              active ? "text-neon" : "text-muted-foreground",
            )}
          />
        )}
        <span>{label}</span>
        {outstanding > 0 ? (
          <span
            className={cn(
              "ml-1 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-xs leading-none font-semibold tabular-nums",
              active
                ? "bg-warning text-warning-foreground"
                : "bg-white/50 text-foreground",
            )}
          >
            {outstanding}
            <span className="sr-only">
              requirement{outstanding === 1 ? "" : "s"} open
            </span>
          </span>
        ) : null}
      </Link>
    </li>
  );
}

export { StationLamp, StationRail, StationRailItem };
export type { StationLampState, StationRailItemProps };

import * as React from "react";
import { Radio } from "lucide-react";
import { cn } from "cn";

/*
  LiveBadge — the small "LIVE" indicator that pulses next to the active
  auction name and in the live console header. Communicates "bidding is
  open" without reading the page.
*/
type LiveBadgeProps = {
  className?: string;
  label?: string;
};

function LiveBadge({ className, label = "Live" }: LiveBadgeProps) {
  return (
    <span
      data-slot="live-badge"
      className={cn(
        "inline-flex h-[18px] items-center gap-1 rounded-[4px] bg-warning px-1.5 text-xs font-medium text-warning-foreground",
        className,
      )}
    >
      <Radio
        data-icon="inline-start"
        aria-hidden
        className="arena-pulse size-3"
      />
      {label}
    </span>
  );
}

export { LiveBadge };
export type { LiveBadgeProps };

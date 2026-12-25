"use client";

import Link from "next/link";
import { memo, type ReactNode } from "react";
import {
  Pause,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { cn } from "cn";

import { LiveBadge } from "@/components/arena";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { CloseMode, LiveStatus, LiveTierProgress } from "@/domain/live";
import { Credits, LiveModule } from "./live-parts";

interface LiveHeaderBarProps {
  activeTier: LiveTierProgress | undefined;
  auctionId: string;
  closeMode: CloseMode;
  connectionStale: boolean;
  eligiblePlayerCount: number;
  lifecycle: LiveStatus;
  onToggleSound: (enabled: boolean) => void;
  revision: number;
  role: "organizer" | "representative";
  salesCount: number;
  soundEnabled: boolean;
  teamsCount: number;
  timedCloseSeconds: number | null;
  title: string;
  totalSpentCredits: number;
}

export const LiveHeaderBar = memo(function LiveHeaderBar({
  activeTier,
  auctionId,
  closeMode,
  connectionStale,
  eligiblePlayerCount,
  lifecycle,
  onToggleSound,
  revision,
  role,
  salesCount,
  soundEnabled,
  teamsCount,
  timedCloseSeconds,
  title,
  totalSpentCredits,
}: LiveHeaderBarProps) {
  const facts: { label: string; value: ReactNode }[] = [
    activeTier
      ? {
          label: "Active Tier",
          value: `${activeTier.label}, ${activeTier.offeredCount} of ${activeTier.biddableCount}`,
        }
      : { label: "Teams", value: teamsCount },
    { label: "Still to offer", value: eligiblePlayerCount },
    { label: "Sold", value: salesCount },
    { label: "Spent", value: <Credits value={totalSpentCredits} /> },
    {
      label: "Average Sale",
      value: (
        <Credits
          value={
            salesCount > 0 ? Math.round(totalSpentCredits / salesCount) : null
          }
        />
      ),
    },
    {
      label: "Close",
      value:
        closeMode === "timed"
          ? `Timed, ${timedCloseSeconds ?? 30} s`
          : "Manual",
    },
  ];

  return (
    <LiveModule aria-label="Auction status">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <h1 className="min-w-0 text-lg leading-tight font-semibold tracking-tight break-words">
          {title}
        </h1>
        {lifecycle === "paused" ? (
          <Badge variant="neon">
            <Pause aria-hidden /> Paused
          </Badge>
        ) : (
          <LiveBadge />
        )}
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs",
            connectionStale ? "font-semibold text-destructive" : "text-success",
          )}
        >
          {connectionStale ? (
            <WifiOff aria-hidden className="size-3" />
          ) : (
            <Wifi aria-hidden className="size-3" />
          )}
          {connectionStale ? "Reconnecting…" : "Connected"}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          Revision {revision}
        </span>

        <div className="ml-auto flex items-center gap-3">
          <label
            className="flex cursor-pointer items-center gap-2 text-xs font-medium select-none"
            htmlFor="live-sounds"
          >
            {soundEnabled ? (
              <Volume2 aria-hidden className="size-4" />
            ) : (
              <VolumeX aria-hidden className="size-4 text-muted-foreground" />
            )}
            Sound
            <Switch
              aria-label="Live sounds (off by default)"
              checked={soundEnabled}
              id="live-sounds"
              onCheckedChange={onToggleSound}
            />
          </label>
          {role === "organizer" && lifecycle === "paused" && (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={`/app/auctions/${auctionId}/manage`}
            >
              <Settings2 data-icon="inline-start" />
              Manage Changes
            </Link>
          )}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t bg-border @md:grid-cols-3 @4xl:grid-cols-6">
        {facts.map((fact) => (
          <div
            className="flex min-w-0 flex-col gap-0.5 bg-card px-4 py-2.5"
            key={fact.label}
          >
            <dt className="text-xs text-muted-foreground">{fact.label}</dt>
            <dd className="truncate font-semibold tabular-nums">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </LiveModule>
  );
});

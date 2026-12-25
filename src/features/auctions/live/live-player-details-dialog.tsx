"use client";

import { XIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  LivePlayerDetails,
  LivePlayerSummary,
  LiveTeamPublicState,
} from "@/domain/live";
import { Credits, INK, PlayerStatusBadge, teamLabel } from "./live-parts";
import { getTeamColor, teamMonogramStyle } from "./live-theme";

/**
 * Splits comma-separated custom field values into clean, distinct badge items.
 * Trims extra whitespace and filters empty items.
 */
export function parseCustomFieldValues(value: string): string[] {
  if (!value) return [];
  if (!value.includes(",")) {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Verifies that a field is not a phone or mobile number to uphold privacy.
 */
function isMobileField(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  return (
    normalized.includes("phone") ||
    normalized.includes("mobile") ||
    normalized.includes("cell") ||
    normalized.includes("whatsapp") ||
    normalized.includes("contact number")
  );
}

/**
 * One Player's profile. The name, status, Team and price come from the live
 * snapshot, so they show at once and stay current; the custom fields load.
 */
export function LivePlayerDetailsDialog({
  details,
  failed,
  fallbackStartingPrice,
  onClose,
  onRetry,
  player,
  team,
  tierLabel,
}: {
  /** Null while the Player's fields load. */
  details: LivePlayerDetails | null;
  failed: boolean;
  /** The Auction-wide Starting Price, when no Tier or override sets one. */
  fallbackStartingPrice: null | number;
  onClose: () => void;
  onRetry: () => void;
  player: LivePlayerSummary | null;
  team: LiveTeamPublicState | undefined;
  tierLabel: null | string;
}) {
  if (!player) return null;
  const sold = player.amount !== null && player.status !== "preassigned";
  const fields = [
    ...(details?.externalPlayerId
      ? [{ label: "Player ID", value: details.externalPlayerId }]
      : []),
    ...(details?.customFields ?? []).filter(
      (field) => !isMobileField(field.label),
    ),
  ];
  const subtitle = [details?.role, tierLabel].filter(Boolean).join(", ");

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open>
      <DialogContent
        className="max-w-md gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton={false}
      >
        <div
          className="flex min-h-36 flex-col justify-between gap-5 p-5"
          style={teamMonogramStyle(team ? getTeamColor(team) : INK)}
        >
          <div className="flex items-center justify-between gap-3">
            <PlayerStatusBadge status={player.status} />
            <DialogClose
              render={
                <Button
                  aria-label="Close details"
                  className="-mr-1.5 text-current hover:text-current"
                  size="icon"
                  variant="ghost"
                />
              }
            >
              <XIcon />
            </DialogClose>
          </div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col">
              <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight break-words">
                {player.displayName}
              </DialogTitle>
              <DialogDescription className="min-h-5 text-sm text-current">
                {subtitle}
              </DialogDescription>
            </div>
            {sold && (
              <Credits
                className="shrink-0 text-3xl leading-tight font-semibold tracking-tight"
                value={player.amount}
              />
            )}
          </div>
        </div>
        <dl className="grid max-h-[50vh] grid-cols-2 gap-x-6 gap-y-4 overflow-y-auto p-5">
          <div className="flex min-w-0 flex-col">
            <dt className="text-xs text-muted-foreground">Team</dt>
            <dd className="font-medium break-words">
              {team ? teamLabel(team) : "None yet"}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col">
            <dt className="text-xs text-muted-foreground">Starting Price</dt>
            <dd className="font-medium">
              {details ? (
                <Credits
                  value={details.startingPrice ?? fallbackStartingPrice}
                />
              ) : failed ? (
                "Not loaded"
              ) : (
                <Skeleton className="mt-1 h-4 w-16" />
              )}
            </dd>
          </div>
          {!details && !failed && (
            <>
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </>
          )}
          {failed && (
            <div className="col-span-2 flex items-center justify-between gap-3 rounded-[10px] bg-destructive/10 px-3 py-2 text-destructive">
              <span>The Player&apos;s other details did not load.</span>
              <Button onClick={onRetry} size="sm" variant="outline">
                Load again
              </Button>
            </div>
          )}
          {fields.map((field, index) => {
            const values = parseCustomFieldValues(field.value);
            return (
              <div
                className={
                  values.length > 1
                    ? "col-span-2 flex flex-col gap-1"
                    : "flex min-w-0 flex-col"
                }
                key={`${field.label}-${index}`}
              >
                <dt className="text-xs text-muted-foreground">{field.label}</dt>
                <dd className="font-medium break-words">
                  {values.length > 1 ? (
                    <span className="flex flex-wrap gap-1.5">
                      {values.map((value, position) => (
                        <Badge
                          className="h-6 px-2"
                          key={`${value}-${position}`}
                          variant="secondary"
                        >
                          {value}
                        </Badge>
                      ))}
                    </span>
                  ) : (
                    field.value
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

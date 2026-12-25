"use client";

import {
  Coins,
  Crown,
  Hash,
  Layers,
  Shield,
  Sparkles,
  Tag,
  User,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { LiveCustomFieldValue, LivePlayerDetails } from "@/domain/live";
import { formatCredits, teamMonogramStyle } from "./live-theme";

interface LivePlayerDetailsDialogProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  player: LivePlayerDetails | null;
}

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

export function LivePlayerDetailsDialog({
  onOpenChange,
  open,
  player,
}: LivePlayerDetailsDialogProps) {
  if (!player) return null;

  // Filter out any custom fields containing mobile or phone numbers
  const safeCustomFields: LiveCustomFieldValue[] = (
    player.customFields ?? []
  ).filter((field) => !isMobileField(field.label));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md overflow-hidden rounded-[14px] p-0">
        {/* Header Hero Banner with Accent Glow */}
        <div className="relative border-b border-border/50 p-6 pr-12 pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {/* Player Avatar Initial with Team/Neon Accent */}
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-[10px] text-xl font-bold transition-all"
              style={teamMonogramStyle(player.teamColor ?? "#232220")}
            >
              {player.displayName.charAt(0).toUpperCase()}
            </div>

            <div className="flex min-w-0 flex-col">
              <DialogHeader className="gap-0.5 text-left">
                <DialogTitle className="truncate text-lg font-semibold tracking-tight text-foreground">
                  {player.displayName}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Player Profile & Bidding Attributes
                </DialogDescription>
              </DialogHeader>

              {/* Primary Badges Strip */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {player.tierLabel && (
                  <Badge variant="outline" className="text-xs font-bold">
                    <Layers className="mr-0.5 size-2.5" />
                    {player.tierLabel}
                  </Badge>
                )}
                {player.role && (
                  <Badge variant="secondary" className="text-xs font-medium">
                    <Tag className="mr-0.5 size-2.5" />
                    {player.role}
                  </Badge>
                )}
                {player.isRepresentative && (
                  <Badge
                    variant="outline"
                    className="text-xs font-semibold text-primary"
                  >
                    <Crown className="mr-0.5 size-2.5 text-primary" />
                    Team Rep
                  </Badge>
                )}
                {player.teamName && (
                  <Badge variant="outline" className="text-xs font-semibold">
                    <Shield className="mr-0.5 size-2.5" />
                    {player.teamName}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto p-6 pt-4">
          {/* Key Player Specs Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {player.startingPrice !== null && (
              <div className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/20 p-3">
                <span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <Coins className="size-3 text-muted-foreground" /> Starting
                  Price
                </span>
                <span className="font-mono text-base font-bold text-foreground tabular-nums">
                  {formatCredits(player.startingPrice)} cr
                </span>
              </div>
            )}

            {player.externalPlayerId ? (
              <div className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/20 p-3">
                <span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <Hash className="size-3 text-muted-foreground" /> In-Game /
                  External ID
                </span>
                <span className="truncate font-mono text-sm font-semibold text-foreground">
                  {player.externalPlayerId}
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/20 p-3">
                <span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <User className="size-3 text-muted-foreground" /> Role
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {player.role ?? "General Player"}
                </span>
              </div>
            )}
          </div>

          {/* Custom Fields Section (with Comma-Separated Values Rendered as Badges) */}
          <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
              <Sparkles className="size-3.5 text-neon" />
              <span>Attributes & Custom Fields</span>
            </div>

            {safeCustomFields.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground italic">
                No additional custom attributes specified for this player.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {safeCustomFields.map((field, index) => {
                  const values = parseCustomFieldValues(field.value);
                  const isMultiBadge =
                    values.length > 1 || field.value.includes(",");

                  return (
                    <div
                      key={field.id ?? index}
                      className="flex flex-col gap-1.5 rounded-xl border border-border/50 bg-muted/15 p-3 transition-colors"
                    >
                      <span className="text-xs font-bold text-muted-foreground">
                        {field.label}
                      </span>

                      {/* If comma-separated value, show values as badges */}
                      {isMultiBadge ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {values.map((item, valIdx) => (
                            <Badge
                              key={valIdx}
                              variant="secondary"
                              className="rounded-lg border border-border/60 bg-muted/60 px-2.5 py-1 text-xs font-semibold tracking-tight text-foreground shadow-2xs hover:bg-muted"
                            >
                              {item}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <div className="pt-0.5">
                          <span className="inline-flex items-center rounded-lg border border-border/50 bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
                            {field.value}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-border/50 bg-muted/20 px-6 py-3">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl px-4 text-xs font-semibold"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { Gavel, Info, Pause } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  LiveActivePlayer,
  LiveSale,
  LiveTeamPublicState,
} from "@/domain/live";
import { Credits, LiveModule, Price, TeamTag, teamLabel } from "./live-parts";
import { formatCredits, getTeamColor, teamMonogramStyle } from "./live-theme";

/** How many custom fields fit on the card before Details has to carry them. */
const FIELDS_ON_CARD = 4;

/** The Active Player, with the Organizer's own fields on the surface. */
export function LivePlayerStage({
  activePlayer,
  leadingTeam,
  nextBid,
  onDetails,
  price,
}: {
  activePlayer: LiveActivePlayer;
  leadingTeam: LiveTeamPublicState | null;
  nextBid: null | number;
  onDetails: () => void;
  price: number;
}) {
  const fields = [
    ...(activePlayer.role ? [{ label: "Role", value: activePlayer.role }] : []),
    ...(activePlayer.customFields ?? []),
  ].slice(0, FIELDS_ON_CARD);
  return (
    <LiveModule aria-label="Active Player">
      <div className="grid @sm:grid-cols-[9rem_1fr]">
        <div className="flex min-h-20 items-end justify-between gap-2 bg-foreground p-3 text-background">
          <span
            aria-hidden
            className="text-5xl leading-[0.8] font-semibold @sm:text-7xl"
          >
            {activePlayer.displayName.trim().charAt(0).toUpperCase()}
          </span>
          {activePlayer.tierLabel && (
            <Badge className="max-w-24 bg-key" variant="outline">
              <span className="truncate">{activePlayer.tierLabel}</span>
            </Badge>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">
                Active Player
              </span>
              <h2 className="text-2xl leading-tight font-semibold tracking-tight break-words">
                {activePlayer.displayName}
              </h2>
            </div>
            <Button onClick={onDetails} size="sm" variant="outline">
              <Info data-icon="inline-start" /> Details
            </Button>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {fields.map((field, index) => (
              <div className="contents" key={`${field.label}-${index}`}>
                <dt className="max-w-32 truncate text-muted-foreground">
                  {field.label}
                </dt>
                <dd className="truncate">{field.value}</dd>
              </div>
            ))}
            <dt className="text-muted-foreground">Starting Price</dt>
            <dd>
              <Credits value={activePlayer.startingPrice} />
            </dd>
          </dl>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t bg-white/40 px-4 py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">
            {leadingTeam ? "Leading Team" : "No Bids yet"}
          </span>
          {leadingTeam ? (
            <TeamTag
              className="text-base font-semibold"
              size="sm"
              team={leadingTeam}
            />
          ) : (
            <span className="font-medium">
              Opens at {formatCredits(nextBid)} cr
            </span>
          )}
        </div>
        <Price className="shrink-0 text-4xl leading-none" value={price} />
      </div>
    </LiveModule>
  );
}

/** Replaces the price while the Auction is Paused, so no one tries to bid. */
export function LivePausedStage({
  activePlayer,
  price,
}: {
  activePlayer: LiveActivePlayer | null;
  price: null | number;
}) {
  return (
    <LiveModule aria-label="Auction paused">
      {activePlayer && (
        <div className="flex items-baseline justify-between gap-3 p-4 text-base text-muted-foreground">
          <span className="truncate">{activePlayer.displayName}</span>
          <Credits value={price} />
        </div>
      )}
      <div className="flex items-center gap-3.5 bg-warning px-4 py-6 text-warning-foreground">
        <Pause aria-hidden className="size-9 shrink-0" />
        <div className="flex flex-col">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">
            Auction paused
          </h2>
          <p>
            {activePlayer
              ? "The Active Player and the leading Bid are held."
              : "Bidding starts again when the Organizer resumes."}
          </p>
        </div>
      </div>
    </LiveModule>
  );
}

/** Between Players: the last Sale, in the colour of the Team that won. */
export function LiveSoldStage({
  lastSale,
  team,
}: {
  lastSale: LiveSale | null;
  team: LiveTeamPublicState | null;
}) {
  if (!lastSale)
    return (
      <LiveModule>
        <div className="flex items-center gap-3 p-5">
          <Gavel aria-hidden className="size-6 text-muted-foreground" />
          <h2 className="text-xl font-semibold tracking-tight">
            Waiting for the first Player
          </h2>
        </div>
      </LiveModule>
    );
  return (
    <section
      aria-label="Last Sale"
      className="flex min-w-0 animate-in flex-col gap-8 rounded-[14px] p-5 text-sm shadow-module duration-200 ease-key fade-in-0 zoom-in-95"
      key={lastSale.saleId}
      style={teamMonogramStyle(getTeamColor(team))}
    >
      <span className="flex items-center gap-2 font-medium">
        <Gavel aria-hidden className="size-4" /> Sold to {teamLabel(team)}
      </span>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 className="text-3xl leading-tight font-semibold tracking-tight break-words">
          {lastSale.playerDisplayName}
        </h2>
        <Credits
          className="text-3xl leading-tight font-semibold tracking-tight"
          value={lastSale.amount}
        />
      </div>
    </section>
  );
}

"use client";

import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Crown, Gavel, Zap } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import type {
  LiveActivePlayer,
  LiveBidItem,
  LiveSale,
  LiveTeamPublicState,
} from "@/domain/live";
import { Cap, Credits, LiveModule, teamLabel } from "./live-parts";
import {
  formatCredits,
  formatTime,
  getTeamColor,
  teamMonogramStyle,
} from "./live-theme";

interface LiveBiddingChatProps {
  activePlayer: LiveActivePlayer | null;
  bidIncrement: number;
  bids: LiveBidItem[];
  lastSale: LiveSale | null;
  paused: boolean;
  teams: LiveTeamPublicState[];
  /** The caller's Team, whose Bids sit on the right. Null for the Organizer. */
  youTeamId: null | string;
}

/** A line from the Auction itself rather than from a Team. */
function Notice({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "max-w-[90%] self-center rounded-lg bg-foreground/7 px-3 py-1.5 text-center text-xs text-balance",
        className,
      )}
    >
      {children}
    </li>
  );
}

function BidBubble({
  arriving,
  bid,
  continues,
  jump,
  leads,
  raise,
  team,
  yours,
}: {
  arriving: boolean;
  bid: LiveBidItem;
  /** The Team above also bid last, so its name and cap are not repeated. */
  continues: boolean;
  jump: boolean;
  leads: boolean;
  raise: null | number;
  team: LiveTeamPublicState | undefined;
  yours: boolean;
}) {
  const color = getTeamColor(team);
  const name = yours ? "Your Team" : teamLabel(team);
  return (
    <li
      className={cn(
        "flex max-w-[88%] min-w-0 items-end gap-2",
        yours ? "flex-row-reverse self-end" : "self-start",
        continues && "-mt-1.5",
        arriving &&
          "animate-in duration-200 ease-key fade-in-0 slide-in-from-bottom-3",
      )}
    >
      <Cap
        className={cn(continues && "invisible")}
        color={color}
        name={teamLabel(team)}
        size="md"
      />
      <div
        className={cn(
          "flex min-w-32 flex-col rounded-[14px] px-3.5 py-2 transition-colors duration-200",
          yours ? "rounded-br-[4px]" : "rounded-bl-[4px]",
          leads && "py-3 shadow-module",
        )}
        style={
          leads
            ? teamMonogramStyle(color)
            : {
                backgroundColor: `color-mix(in oklab, ${color} 16%, var(--key))`,
              }
        }
      >
        <span className="flex items-center justify-between gap-4 text-xs">
          <span className="truncate font-semibold">{name}</span>
          {leads ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-warning px-1.5 py-px font-semibold text-warning-foreground">
              <Crown aria-hidden className="size-3" /> Leading
            </span>
          ) : (
            <time className="shrink-0 tabular-nums" dateTime={bid.serverTime}>
              {formatTime(bid.serverTime)}
            </time>
          )}
        </span>
        <span className="flex flex-wrap items-baseline gap-x-2.5">
          <Credits
            className={cn(
              "leading-tight font-semibold tracking-tight",
              leads ? "text-3xl" : "text-lg",
            )}
            value={bid.amount}
          />
          {raise !== null && raise > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs tabular-nums",
                jump && "font-semibold",
              )}
            >
              {jump && <Zap aria-hidden className="size-3" />}
              {jump ? "Jumped " : ""}+{formatCredits(raise)}
            </span>
          )}
        </span>
      </div>
    </li>
  );
}

export const LiveBiddingChat = memo(function LiveBiddingChat({
  activePlayer,
  bidIncrement,
  bids,
  lastSale,
  paused,
  teams,
  youTeamId,
}: LiveBiddingChatProps) {
  const scroller = useRef<HTMLOListElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  /** Bids already on screen when the reader scrolled away. */
  const [seen, setSeen] = useState(bids.length);
  const unseen = atEnd ? 0 : Math.max(0, bids.length - seen);

  const jumpToEnd = (behavior: ScrollBehavior) => {
    scroller.current?.scrollTo({
      behavior,
      top: scroller.current.scrollHeight,
    });
  };
  useEffect(() => {
    if (atEnd) jumpToEnd("smooth");
  }, [
    atEnd,
    bids.length,
    activePlayer?.presentationId,
    activePlayer?.warningDeadline,
    lastSale?.saleId,
    paused,
  ]);

  const teamsById = new Map(teams.map((team) => [team.id, team]));
  const winner = lastSale ? teamsById.get(lastSale.teamId) : undefined;

  return (
    <LiveModule className="flex h-[32rem] flex-col lg:h-[38rem]">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="font-semibold">Bids</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {bids.length} {bids.length === 1 ? "Bid" : "Bids"}
        </span>
      </div>

      <ol
        aria-label="Bids for this Player"
        className="flex min-h-0 flex-1 scrollbar-thin flex-col gap-3 overflow-y-auto overscroll-contain p-4 [&>:first-child]:mt-auto"
        onScroll={(event) => {
          const { clientHeight, scrollHeight, scrollTop } = event.currentTarget;
          const nearEnd = scrollHeight - scrollTop - clientHeight < 80;
          if (nearEnd !== atEnd) {
            setAtEnd(nearEnd);
            setSeen(bids.length);
          }
        }}
        ref={scroller}
        tabIndex={0}
      >
        {lastSale && (
          <Notice>
            <span className="font-semibold">{lastSale.playerDisplayName}</span>{" "}
            sold to {teamLabel(winner)} for {formatCredits(lastSale.amount)} cr
          </Notice>
        )}
        {activePlayer ? (
          <Notice className="bg-foreground text-background">
            <span className="font-semibold">{activePlayer.displayName}</span>{" "}
            opens at {formatCredits(activePlayer.startingPrice)} cr
          </Notice>
        ) : (
          <Notice>
            <Gavel aria-hidden className="mr-1.5 inline size-3.5" />
            Waiting for the next Player
          </Notice>
        )}

        {bids.map((bid, index) => {
          const before = bids[index - 1];
          const leads = index === bids.length - 1;
          const raise = before
            ? bid.amount - before.amount
            : activePlayer
              ? bid.amount - activePlayer.startingPrice
              : null;
          return [
            <BidBubble
              arriving={leads}
              bid={bid}
              continues={before?.teamId === bid.teamId}
              jump={raise !== null && raise > (before ? bidIncrement : 0)}
              key={bid.id}
              leads={leads}
              raise={raise}
              team={teamsById.get(bid.teamId)}
              yours={bid.teamId === youTeamId}
            />,
            leads &&
              youTeamId !== null &&
              before?.teamId === youTeamId &&
              bid.teamId !== youTeamId && (
                <Notice
                  className="bg-warning font-semibold text-warning-foreground"
                  key={`${bid.id}-outbid`}
                >
                  You were outbid by {formatCredits(bid.amount - before.amount)}{" "}
                  cr
                </Notice>
              ),
          ];
        })}

        {activePlayer?.warningDeadline && !paused && (
          <Notice className="bg-warning font-semibold text-warning-foreground">
            Closing now. A new Bid keeps it open.
          </Notice>
        )}
        {paused && (
          <Notice className="bg-warning font-semibold text-warning-foreground">
            Auction paused
          </Notice>
        )}
      </ol>

      {!atEnd && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <Button
            className="pointer-events-auto"
            onClick={() => jumpToEnd("smooth")}
            type="button"
            variant={unseen > 0 ? "default" : "outline"}
          >
            <ArrowDown data-icon="inline-start" />
            {unseen > 0
              ? `${unseen} new ${unseen === 1 ? "Bid" : "Bids"}`
              : "Latest Bid"}
          </Button>
        </div>
      )}
    </LiveModule>
  );
});

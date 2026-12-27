"use client";

import { cn } from "cn";

import type { CloseMode, LiveActivePlayer } from "@/domain/live";
import { LiveCountdown, useRemainingSeconds } from "./live-countdown";
import { LiveModule } from "./live-parts";

/** Manual Close runs a three-second warning; Timed Close ends the same way. */
const CALL_SECONDS = 3;

/** Which call is being made: 0 none, 1 once, 2 twice, 3 the deadline passed. */
export function closingCall(remaining: null | number): 0 | 1 | 2 | 3 {
  if (remaining === null || remaining > CALL_SECONDS) return 0;
  if (remaining <= 0) return 3;
  return remaining > CALL_SECONDS / 2 ? 1 : 2;
}

export function LiveClosingCalls({
  activePlayer,
  clockOffsetMs,
  closeMode,
  hasBid,
  onExpired,
  timedCloseSeconds,
}: {
  activePlayer: LiveActivePlayer;
  clockOffsetMs: number;
  closeMode: CloseMode;
  hasBid: boolean;
  onExpired: (deadline: string) => void;
  timedCloseSeconds: null | number;
}) {
  const deadline = activePlayer.warningDeadline ?? activePlayer.closeDeadline;
  const remaining = useRemainingSeconds(deadline, clockOffsetMs);
  const call = closingCall(remaining);
  const total = activePlayer.warningDeadline
    ? CALL_SECONDS
    : (timedCloseSeconds ?? CALL_SECONDS);
  const calls = ["Going once", "Going twice", hasBid ? "Sold" : "Unsold"];
  return (
    <LiveModule aria-label="Closing">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-h-6 items-center justify-between gap-3">
          {deadline ? (
            <LiveCountdown
              clockOffsetMs={clockOffsetMs}
              closeDeadline={activePlayer.closeDeadline}
              onExpired={onExpired}
              warningDeadline={activePlayer.warningDeadline}
            />
          ) : (
            <span className="font-semibold">Bidding is open</span>
          )}
          <span className="text-xs text-muted-foreground">
            {closeMode === "timed" ? "Timed Close" : "Manual Close"}
          </span>
        </div>
        {closeMode === "timed" && (
          <div
            aria-hidden
            className="h-2 overflow-hidden rounded-full bg-foreground/12"
          >
            <div
              className={cn(
                "h-full origin-left transition-transform duration-250 ease-linear",
                remaining !== null && remaining <= 5
                  ? "bg-warning"
                  : "bg-foreground",
              )}
              style={{
                transform: `scaleX(${Math.min(1, (remaining ?? total) / total)})`,
              }}
            />
          </div>
        )}
        <ol className="grid grid-cols-3 gap-1.5">
          {calls.map((label, index) => (
            <li
              aria-current={call === index + 1 ? "step" : undefined}
              className={cn(
                "flex min-h-12 items-center justify-center rounded-lg px-1 text-center font-semibold transition-colors duration-150",
                index >= call
                  ? "bg-foreground/7 text-muted-foreground"
                  : index < 2
                    ? "bg-warning text-warning-foreground"
                    : hasBid
                      ? "bg-success text-success-foreground"
                      : "bg-foreground text-background",
              )}
              key={label}
            >
              {label}
            </li>
          ))}
        </ol>
      </div>
    </LiveModule>
  );
}

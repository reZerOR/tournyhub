"use client";

import { memo, useEffect, useRef, useSyncExternalStore } from "react";

interface LiveCountdownProps {
  closeDeadline: string | null;
  clockOffsetMs: number;
  compact?: boolean;
  fallbackLabel?: string;
  finalizing?: boolean;
  onExpired?: (deadline: string) => void;
  warningDeadline: string | null;
}

const TICK_MS = 250;

function subscribeToClock(onTick: () => void): () => void {
  const interval = setInterval(onTick, TICK_MS);
  return () => clearInterval(interval);
}

function subscribeToNothing(): () => void {
  return () => {};
}

/**
 * The current time, rounded down so that it is stable between ticks. It is read
 * on every render instead of being remembered, so a deadline that arrives long
 * after the console opened is never measured from an old time.
 */
function readClock(): number {
  return Math.floor(Date.now() / TICK_MS) * TICK_MS;
}

/** The server has no time the browser could agree with while hydrating. */
function readServerClock(): null {
  return null;
}

export const LiveCountdown = memo(function LiveCountdown({
  closeDeadline,
  clockOffsetMs,
  compact = false,
  fallbackLabel,
  finalizing = false,
  onExpired,
  warningDeadline,
}: LiveCountdownProps) {
  const notifiedDeadline = useRef<string | null>(null);
  const deadline = warningDeadline ?? closeDeadline;
  const now = useSyncExternalStore<null | number>(
    deadline ? subscribeToClock : subscribeToNothing,
    readClock,
    readServerClock,
  );
  const remaining =
    deadline && now !== null
      ? Math.max(0, (Date.parse(deadline) - (now - clockOffsetMs)) / 1000)
      : null;

  useEffect(() => {
    if (remaining === null || remaining > 0 || !deadline || !onExpired) return;
    if (notifiedDeadline.current === deadline) return;
    notifiedDeadline.current = deadline;
    onExpired(deadline);
  }, [deadline, onExpired, remaining]);

  if (compact) {
    if (finalizing || remaining === 0)
      return (
        <span className="animate-pulse text-[10px] font-semibold text-emerald-400">
          Finalizing Sale…
        </span>
      );
    if (warningDeadline && remaining !== null)
      return (
        <span className="animate-pulse text-[10px] font-bold text-amber-400">
          Closing in {remaining.toFixed(1)}s
        </span>
      );
    if (closeDeadline && remaining !== null && remaining <= 5)
      return (
        <span className="animate-pulse text-[10px] font-bold text-amber-400">
          Anti-Snipe: {remaining.toFixed(1)}s
        </span>
      );
    return fallbackLabel ? (
      <span className="text-[10px] text-muted-foreground">{fallbackLabel}</span>
    ) : null;
  }

  if (remaining === null) return null;
  if (remaining === 0)
    return (
      <p
        aria-live="assertive"
        className="text-sm font-bold text-emerald-400 sm:text-base"
        role="status"
      >
        Finalizing…
      </p>
    );
  return warningDeadline ? (
    <p className="animate-pulse text-sm font-bold text-amber-400 tabular-nums sm:text-base">
      Closing in {remaining.toFixed(1)}s
    </p>
  ) : (
    <p className="text-sm font-bold text-primary tabular-nums sm:text-base">
      Timed Close in {remaining.toFixed(1)}s
    </p>
  );
});

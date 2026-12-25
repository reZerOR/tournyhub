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

/**
 * Seconds left before a database deadline, or null when none runs or the page
 * is still hydrating. It only displays time; it never decides an outcome.
 */
export function useRemainingSeconds(
  deadline: null | string,
  clockOffsetMs: number,
): null | number {
  const now = useSyncExternalStore<null | number>(
    deadline ? subscribeToClock : subscribeToNothing,
    readClock,
    readServerClock,
  );
  return deadline && now !== null
    ? Math.max(0, (Date.parse(deadline) - (now - clockOffsetMs)) / 1000)
    : null;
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
  const remaining = useRemainingSeconds(deadline, clockOffsetMs);

  useEffect(() => {
    if (remaining === null || remaining > 0 || !deadline || !onExpired) return;
    if (notifiedDeadline.current === deadline) return;
    notifiedDeadline.current = deadline;
    onExpired(deadline);
  }, [deadline, onExpired, remaining]);

  if (compact) {
    if (finalizing || remaining === 0)
      return (
        <span className="animate-pulse text-xs font-semibold text-success">
          Finalizing Sale…
        </span>
      );
    if (warningDeadline && remaining !== null)
      return (
        <span className="animate-pulse text-xs font-bold text-warning">
          Closing in {remaining.toFixed(1)}s
        </span>
      );
    if (closeDeadline && remaining !== null && remaining <= 5)
      return (
        <span className="animate-pulse text-xs font-bold text-warning">
          Anti-Snipe: {remaining.toFixed(1)}s
        </span>
      );
    return fallbackLabel ? (
      <span className="text-xs text-muted-foreground">{fallbackLabel}</span>
    ) : null;
  }

  if (remaining === null) return null;
  if (remaining === 0)
    return (
      <p
        aria-live="assertive"
        className="text-sm font-bold text-success sm:text-base"
        role="status"
      >
        Finalizing…
      </p>
    );
  return warningDeadline ? (
    <p className="animate-pulse text-sm font-bold text-warning tabular-nums sm:text-base">
      Closing in {remaining.toFixed(1)}s
    </p>
  ) : (
    <p className="text-sm font-bold text-primary tabular-nums sm:text-base">
      Timed Close in {remaining.toFixed(1)}s
    </p>
  );
});

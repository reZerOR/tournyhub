"use client";

import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";

import type { LiveSnapshot } from "@/domain/live";
import { parseLiveDeltaEvent, type LiveDeltaEvent } from "@/domain/live-delta";
import { realtimeGrantAction } from "./live-actions";

type PullResponse =
  | { revision: number; serverTime: string; status: "unchanged" }
  | { snapshot: LiveSnapshot; status: "snapshot" }
  | { status: "gone" | "unauthorized" };

/** Safety net while the socket is healthy: cheap "unchanged" checks. */
const FALLBACK_POLL_MS = 15_000;
/** Faster checks while the socket is down or not yet connected. */
const DEGRADED_POLL_MS = 3_000;
/** One failed request can be a blip. Two in a row is a lost connection. */
const FAILURES_UNTIL_UNREACHABLE = 2;
const MAX_CLOCK_SAMPLES = 8;

let browserClient: SupabaseClient | null = null;

function getBrowserClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  browserClient ??= createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return browserClient;
}

interface UseLiveSyncOptions {
  auctionId: string;
  /**
   * Applies one contiguous Broadcast delta to the state on screen, returning
   * false when it cannot (an unknown kind, or a gap the console must resync).
   */
  applyDelta: (event: LiveDeltaEvent) => boolean;
  /** Called with the offset (ms) to add to server time to get local time. */
  onClockOffset: (offsetMs: number) => void;
  /** Called on a 401/404: no access, or the Auction is no longer live. */
  onLost?: () => void;
  onSnapshot: (snapshot: LiveSnapshot) => void;
  /** Called after every successful check, changed or not. */
  onSynced: () => void;
  /** The revision the screen currently shows. */
  revision: number;
}

/**
 * Keeps the console current. A Broadcast carries the committed change itself,
 * so a console that can apply it advances without a request; a console that
 * cannot — an unknown kind, a missed message, or a Revision gap — pulls the
 * snapshot, which stays the resync path. A slow poll covers a dead socket, and
 * focus / visibility / online events pull immediately.
 */
export function useLiveSync(options: UseLiveSyncOptions): {
  realtimeConnected: boolean;
  /** Pulls the current state now, for a change the console could not apply. */
  resync: () => void;
  /**
   * True while a check is in flight. A pull that is merely slow is not a lost
   * connection, so the console must not degrade its controls for one.
   */
  syncing: boolean;
  /**
   * True once the browser reports it is offline or checks fail outright. Unlike
   * a slow check this is certain, so the console need not wait to act on it.
   */
  unreachable: boolean;
} {
  const { auctionId } = options;
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  const revisionRef = useRef(options.revision);
  const handlers = useRef(options);
  const pullRef = useRef<() => void>(() => {});
  const resync = useCallback(() => pullRef.current(), []);

  useEffect(() => {
    revisionRef.current = options.revision;
    handlers.current = options;
  });

  useEffect(() => {
    let cancelled = false;
    let socketUp = false;
    let inFlight = false;
    let again = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let channel: RealtimeChannel | null = null;
    const samples: { offset: number; rtt: number }[] = [];

    // Keep the clock sample with the lowest round trip: "unchanged" checks
    // are fast, so their offset is the most trustworthy.
    function sampleClock(t0: number, t1: number, serverTime: string) {
      const serverMs = Date.parse(serverTime);
      if (!Number.isFinite(serverMs)) return;
      samples.push({
        offset: (t0 + t1) / 2 - serverMs,
        rtt: t1 - t0,
      });
      if (samples.length > MAX_CLOCK_SAMPLES) samples.shift();
      const best = samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      handlers.current.onClockOffset(best.offset);
    }

    async function pullOnce() {
      const t0 = Date.now();
      const response = await fetch(
        `/api/auctions/${auctionId}/snapshot?since=${revisionRef.current}`,
        { cache: "no-store", credentials: "same-origin" },
      );
      const t1 = Date.now();
      if (cancelled) return;
      // A server error means Bids would fail too, so it counts as a failure and
      // is retried quickly. Any other answer proves the server is working.
      if (response.status >= 500) throw new Error(`HTTP ${response.status}`);
      failures = 0;
      setUnreachable(false);
      if (response.status === 401 || response.status === 404) {
        handlers.current.onLost?.();
        return;
      }
      if (!response.ok) return;

      const body = (await response.json()) as PullResponse;
      if (cancelled) return;
      if (body.status === "unchanged") {
        sampleClock(t0, t1, body.serverTime);
        handlers.current.onSynced();
      } else if (body.status === "snapshot") {
        sampleClock(t0, t1, body.snapshot.serverTime);
        revisionRef.current = Math.max(
          revisionRef.current,
          body.snapshot.revision,
        );
        handlers.current.onSnapshot(body.snapshot);
        handlers.current.onSynced();
      }
    }

    // One pull at a time; a trigger that arrives mid-flight queues one more.
    async function pull() {
      if (inFlight) {
        again = true;
        return;
      }
      inFlight = true;
      if (!cancelled) setSyncing(true);
      try {
        do {
          again = false;
          await pullOnce();
        } while (again && !cancelled);
      } catch {
        // Retried soon by the timer, even while the socket still looks healthy.
        failures += 1;
        if (!cancelled) {
          if (failures >= FAILURES_UNTIL_UNREACHABLE) setUnreachable(true);
          reschedule();
        }
      } finally {
        inFlight = false;
        if (!cancelled) setSyncing(false);
      }
    }

    pullRef.current = () => void pull();

    function setSocket(up: boolean) {
      if (socketUp === up) return;
      socketUp = up;
      if (!cancelled) setRealtimeConnected(up);
      reschedule();
    }

    /** Restarts the wait, for when how long to wait has changed. */
    function reschedule() {
      if (timer) clearTimeout(timer);
      timer = undefined;
      if (!cancelled) schedule();
    }

    function schedule() {
      if (timer) return;
      timer = setTimeout(
        async () => {
          timer = undefined;
          await pull();
          if (!cancelled) schedule();
        },
        socketUp && failures === 0 ? FALLBACK_POLL_MS : DEGRADED_POLL_MS,
      );
    }

    async function connect() {
      const supabase = getBrowserClient();
      if (!supabase) return;
      let grant: Awaited<ReturnType<typeof realtimeGrantAction>>;
      try {
        grant = await realtimeGrantAction(auctionId);
      } catch {
        return;
      }
      if (!grant || cancelled) return;

      channel = supabase
        .channel(grant.channel, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "rev" }, ({ payload }) => {
          const delta = parseLiveDeltaEvent(payload);
          // A payload that is not a delta is only a "something changed" nudge.
          if (!delta) {
            void pull();
            return;
          }
          if (delta.revision <= revisionRef.current) return;
          if (handlers.current.applyDelta(delta)) {
            revisionRef.current = delta.revision;
            handlers.current.onSynced();
            return;
          }
          void pull();
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setSocket(true);
            void pull(); // catch anything missed before/while connecting
          } else if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            setSocket(false);
          }
        });
    }

    const onWake = () => {
      if (document.visibilityState === "visible") void pull();
    };
    const onFocus = () => void pull();
    const onOnline = () => void pull();
    // The browser can be wrong about this, so a check follows: if the server
    // still answers, the console recovers at once.
    const onOffline = () => {
      setUnreachable(true);
      void pull();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    void pull();
    schedule();
    void connect();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      if (channel) void getBrowserClient()?.removeChannel(channel);
    };
  }, [auctionId]);

  return { realtimeConnected, resync, syncing, unreachable };
}

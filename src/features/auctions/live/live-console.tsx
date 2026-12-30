"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Shuffle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { minimumRosterReserve } from "@/domain/live";
import type {
  LiveBidItem,
  LivePlayerDetails,
  LiveSale,
  LiveSnapshot,
} from "@/domain/live";
import { applyLiveDelta, type LiveDeltaEvent } from "@/domain/live-delta";
import { authClient } from "@/features/identity/auth-client";
import {
  describeLiveChange,
  shortcutActionFor,
  soundCueFor,
  type LiveShortcutAction,
  type LiveSoundCue,
} from "@/features/auctions/live/live-feedback";
import {
  activateTierAction,
  beginCloseAction,
  cancelBidAction,
  cancelCloseAction,
  choosePlayerDetailsAction,
  closeUnsoldPoolAction,
  completeAuctionAction,
  directSaleAction,
  finalizeAction,
  loadEligiblePlayersAction,
  loadLivePlayerDetailsAction,
  pauseAction,
  placeBidAction,
  requestMatchingAction,
  resolveRemainingTierPlayerAction,
  resumeAction,
  returnPlayerAction,
  reverseSaleAction,
  selectPlayerAction,
  startUnsoldRoundAction,
  type LiveActionPayload,
} from "@/features/auctions/live/live-actions";
import { acceptLiveSnapshot } from "./accept-live-snapshot";
import { LiveBidKeys, type BidBlock } from "./live-bid-keys";
import { LiveBiddingChat } from "./live-bidding-chat";
import { LiveClosingCalls } from "./live-closing-calls";
import {
  DRAW_HOLD_MS,
  drawCandidates,
  drawFor,
  hideDrawnPlayer,
  type LiveDraw,
} from "./live-draw";
import { LiveDrawWheel } from "./live-draw-wheel";
import { LiveHeaderBar } from "./live-header-bar";
import { LiveHandover, LiveOrganizerDeck } from "./live-organizer-deck";
import {
  LiveOrganizerTools,
  LiveRejectedBids,
  LiveTierSteps,
  type DirectSaleInput,
} from "./live-organizer-tools";
import { LivePlayerBoard } from "./live-player-board";
import { nameWithDetails } from "./live-player-detail-fields";
import { LivePlayerDetailPicker } from "./live-player-detail-picker";
import { LivePlayerDetailsDialog } from "./live-player-details-dialog";
import { LiveRosterPanel } from "./live-roster-panel";
import { playLiveSound, type LiveTone } from "./live-sound";
import { LivePausedStage, LivePlayerStage, LiveSoldStage } from "./live-stage";
import { LiveTeamBudget } from "./live-team-budget";
import { useLiveSync } from "./use-live-sync";

/**
 * How long a healthy Realtime socket may go without a completed check before
 * the console treats itself as stale. It must sit comfortably above the
 * slowest plausible snapshot pull: a pull that is merely slow is not a lost
 * connection, and an over-eager window is what silently disabled bidding
 * during the 2026-09-23 auction.
 */
const STALE_AFTER_MS = 45_000;
/** Shown until the console has confirmed the state with the server again. */
const NO_ANSWER = "The server did not answer. Checking the latest state…";
/** How soon the Organizer's console tries again when a close did not finish. */
const FINALIZE_RETRY_MS = 1_500;
/** The same window while the Realtime socket is down and polling every 3 s. */
const DEGRADED_STALE_AFTER_MS = 15_000;
/**
 * The Organizer's console is the designated finalizer. A Team Representative
 * only wakes a close still uncommitted after this grace period, so a close
 * cannot stall when the Organizer's tab is closed or offline.
 */
const REPRESENTATIVE_WAKE_GRACE_MS = 10_000;
/** The Bid feed renders only its tail; the per-lot list is unbounded. */
const BID_FEED_LIMIT = 50;

function wasAccepted(payload: LiveActionPayload | null): boolean {
  const status = payload?.outcome.status;
  return status === "accepted" || status === "replayed";
}

export function LiveConsole({
  auctionId,
  initialSnapshot,
  initialSoundEnabled,
  role,
  title,
}: {
  auctionId: string;
  initialSnapshot: LiveSnapshot;
  initialSoundEnabled: boolean;
  role: "organizer" | "representative";
  title: string;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [eligible, setEligible] = useState<
    | {
        displayName: string;
        id: string;
        startingPrice: number;
        tierId: null | string;
      }[]
    | null
  >(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [returning, setReturning] = useState(false);
  const [openPlayerId, setOpenPlayerId] = useState<null | string>(null);
  const [playerDetails, setPlayerDetails] = useState<LivePlayerDetails | null>(
    null,
  );
  const [detailsFailed, setDetailsFailed] = useState(false);
  const requestedPlayer = useRef<null | string>(null);
  /** The Random Selection the wheel is revealing, if one is being shown. */
  const [draw, setDraw] = useState<LiveDraw | null>(null);
  const [pending, setPending] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState<null | string>(null);
  const [notice, setNotice] = useState<null | string>(null);
  const lastSyncedAt = useRef<number | null>(null);
  const [syncStale, setSyncStale] = useState(false);
  /** The Player whose close did not finish. A new object asks for a new try. */
  const [finalizeRetry, setFinalizeRetry] = useState<null | {
    presentationId: string;
  }>(null);
  const [expiredFor, setExpiredFor] = useState<{
    deadline: string;
    presentationId: string;
  } | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(
    () => Date.now() - Date.parse(initialSnapshot.serverTime),
  );
  const finalizingFor = useRef<null | string>(null);
  const previousSnapshot = useRef(initialSnapshot);
  const [announcement, setAnnouncement] = useState<null | string>(null);
  const [soundEnabled, setSoundEnabled] = useState(initialSoundEnabled);
  const audioContext = useRef<AudioContext | null>(null);

  const playSound = useCallback(
    (sound: LiveSoundCue | LiveTone) => {
      if (!soundEnabled || !window.AudioContext) return;
      audioContext.current ??= new window.AudioContext();
      playLiveSound(audioContext.current, sound);
    },
    [soundEnabled],
  );

  const toggleSound = useCallback(async (enabled: boolean): Promise<void> => {
    setSoundEnabled(enabled);
    await authClient.updateUser({ soundEnabled: enabled });
  }, []);

  const accept = useCallback(
    (next: LiveSnapshot) => {
      const previous = previousSnapshot.current;
      acceptLiveSnapshot(previous, next, (current) => {
        const change = describeLiveChange(previous, current);
        const cue = soundCueFor(previous, current);
        previousSnapshot.current = current;
        if (change) setAnnouncement(change);
        if (cue) playSound(cue);
        const nextDraw = drawFor(previous, current);
        if (
          nextDraw &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          setDraw(nextDraw);
        setSnapshot(current);
      });
    },
    [playSound],
  );

  // A timer rather than the animation ends the draw, because a hidden tab stops
  // animating and its console must still open for Bids.
  useEffect(() => {
    if (!draw) return;
    const timer = setTimeout(
      () => setDraw(null),
      draw.durationMs + DRAW_HOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [draw]);

  // Applies a Broadcast delta to the state on screen. A false return means the
  // console could not apply it, and useLiveSync resyncs with a snapshot pull.
  const applyDelta = useCallback(
    (event: LiveDeltaEvent) => {
      const next = applyLiveDelta(previousSnapshot.current, event);
      if (!next) return false;
      accept(next);
      return true;
    },
    [accept],
  );

  const { realtimeConnected, resync, syncing, unreachable } = useLiveSync({
    auctionId,
    revision: snapshot.revision,
    applyDelta,
    onSnapshot: accept,
    onClockOffset: setClockOffsetMs,
    onLost: () => {
      setSyncStale(true);
      setMessage("You no longer have access to this Auction.");
    },
    onSynced: () => {
      // The state on screen is confirmed again, so the warning is out of date.
      setMessage((current) => (current === NO_ANSWER ? null : current));
      lastSyncedAt.current = Date.now();
      setSyncStale(false);
    },
  });
  // A lost connection shows at once; mere silence has to outlast the window.
  const connectionStale = syncStale || unreachable;

  // Read by the 1 s tick below without restarting it on every change.
  const syncingRef = useRef(syncing);
  const socketRef = useRef(realtimeConnected);
  useEffect(() => {
    syncingRef.current = syncing;
    socketRef.current = realtimeConnected;
  });

  useEffect(() => {
    const tick = setInterval(() => {
      lastSyncedAt.current ??= Date.now();
      const silentFor = Date.now() - lastSyncedAt.current;
      // A check in flight is not a lost connection, and the socket state sets
      // how patient to be: with the nudge path alive the 15 s poll is only a
      // safety net, while a degraded console polls every three seconds.
      const window = socketRef.current
        ? STALE_AFTER_MS
        : DEGRADED_STALE_AFTER_MS;
      setSyncStale(!syncingRef.current && silentFor > window);
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (role !== "organizer") return;
    void loadEligiblePlayersAction(auctionId).then(
      (players) => {
        if (players)
          setEligible(
            players.map(({ displayName, id, startingPrice, tierId }) => ({
              displayName,
              id,
              startingPrice,
              tierId,
            })),
          );
      },
      // The list is read again on the next change, and the server checks every
      // choice, so an older list is harmless.
      () => {},
    );
  }, [
    auctionId,
    role,
    snapshot.eligiblePlayerCount,
    snapshot.activePlayer?.presentationId,
    snapshot.lifecycle,
    snapshot.activeTierId,
  ]);

  const dispatch = useCallback(
    async (
      action: Promise<LiveActionPayload>,
      options: { completing?: boolean } = {},
    ): Promise<LiveActionPayload | null> => {
      setPending(true);
      setMessage(null);
      setNotice(null);
      try {
        const payload = await action;
        if (payload.snapshot) {
          accept(payload.snapshot);
        } else if (payload.resync) {
          resync();
        } else if (payload.delta) {
          // The Broadcast of the same change may have arrived first.
          if (
            payload.delta.revision > previousSnapshot.current.revision &&
            !applyDelta(payload.delta)
          )
            resync();
        } else if (options.completing) {
          setFinished(true);
        }
        // A stale revision is a synchronisation artefact, not a rule refusal:
        // the caller retries against the snapshot this response carries, so it
        // must never surface as a rejected Bid.
        if (
          payload.outcome.status === "rejected" &&
          payload.outcome.reason !== "stale_revision"
        )
          setMessage(payload.outcome.message);
        if (payload.outcome.status === "unauthorized") {
          setMessage("You no longer have access to this Auction.");
        }
        if (
          (payload.outcome.status === "accepted" ||
            payload.outcome.status === "replayed") &&
          payload.outcome.notice
        ) {
          setNotice(payload.outcome.notice);
        }
        return payload;
      } catch {
        // The command may have been committed before its answer was lost, so
        // the console asks what is true instead of leaving a guess on screen.
        setMessage(NO_ANSWER);
        resync();
        return null;
      } finally {
        setPending(false);
      }
    },
    [accept, applyDelta, resync],
  );

  /**
   * Submits a Bid, retrying once against the snapshot a `stale_revision`
   * rejection carries. Ten Representatives advance the Revision faster than
   * any one console pulls it, so a valid Bid is frequently refused purely for
   * timing. Each attempt recomputes from `previousSnapshot`, which `accept`
   * has already replaced with the freshest authorized state.
   */
  const submitBid = useCallback(
    async (requestAmount: (current: LiveSnapshot) => null | number) => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const current = previousSnapshot.current;
        const player = current.activePlayer;
        const teamId = current.you.teamId;
        const amount = requestAmount(current);
        if (!player || !teamId || amount === null) return;

        const payload = await dispatch(
          placeBidAction(auctionId, {
            amount,
            expectedRevision: current.revision,
            presentationId: player.presentationId,
            teamId,
          }),
        );
        const retryable =
          payload?.outcome.status === "rejected" &&
          payload.outcome.reason === "stale_revision";
        if (!retryable) return;
      }
    },
    [auctionId, dispatch],
  );

  const runShortcut = useCallback(
    (action: LiveShortcutAction) => {
      if (role !== "organizer" || pending) return;
      const active = snapshot.activePlayer;

      if (action === "pause_resume") {
        if (snapshot.lifecycle === "live") {
          void dispatch(
            pauseAction(auctionId, { expectedRevision: snapshot.revision }),
          );
        } else if (snapshot.lifecycle === "paused") {
          void dispatch(
            resumeAction(auctionId, { expectedRevision: snapshot.revision }),
          );
        }
        return;
      }

      if (action === "close_toggle") {
        if (
          !active ||
          snapshot.closeMode !== "manual" ||
          snapshot.lifecycle !== "live"
        ) {
          return;
        }
        void dispatch(
          active.warningDeadline
            ? cancelCloseAction(auctionId, {
                expectedRevision: snapshot.revision,
                presentationId: active.presentationId,
              })
            : beginCloseAction(auctionId, {
                expectedRevision: snapshot.revision,
                presentationId: active.presentationId,
              }),
        );
        return;
      }

      if (action === "next_player") {
        if (active) return;
        void dispatch(
          selectPlayerAction(auctionId, {
            expectedRevision: snapshot.revision,
            selectionMethod: "random",
          }),
        );
        return;
      }

      if (action === "mark_unsold") {
        if (!active || snapshot.currentBid) return;
        if (returnReason.trim() === "") {
          setReturning(true);
          return;
        }
        void dispatch(
          returnPlayerAction(auctionId, {
            expectedRevision: snapshot.revision,
            presentationId: active.presentationId,
            reason: returnReason,
          }),
        );
      }
    },
    [auctionId, dispatch, pending, returnReason, role, snapshot],
  );
  const shortcutRunner = useRef(runShortcut);

  useEffect(() => {
    shortcutRunner.current = runShortcut;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = shortcutActionFor(event);
      if (!action) return;
      event.preventDefault();
      shortcutRunner.current(action);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activePlayer = snapshot.activePlayer;
  const activeDeadline =
    activePlayer?.warningDeadline ?? activePlayer?.closeDeadline ?? null;
  const finalizing =
    !!activePlayer &&
    expiredFor?.presentationId === activePlayer.presentationId &&
    expiredFor.deadline === activeDeadline;

  const onCountdownExpired = useCallback((deadline: string) => {
    const current = previousSnapshot.current.activePlayer;
    if (
      current &&
      (current.warningDeadline ?? current.closeDeadline) === deadline
    ) {
      setExpiredFor({ deadline, presentationId: current.presentationId });
    }
  }, []);

  useEffect(() => {
    if (!activePlayer || !finalizing) {
      finalizingFor.current = null;
      return;
    }
    const presentationId = activePlayer.presentationId;
    if (finalizingFor.current === presentationId) return;
    const finalize = () => {
      const latest = previousSnapshot.current.activePlayer;
      if (
        !latest ||
        latest.presentationId !== presentationId ||
        (latest.warningDeadline ?? latest.closeDeadline) !== activeDeadline
      )
        return;
      if (finalizingFor.current === presentationId) return;
      finalizingFor.current = presentationId;
      void dispatch(finalizeAction(auctionId, { presentationId })).then(
        (payload) => {
          const settled =
            payload !== null &&
            !(
              payload.outcome.status === "rejected" &&
              payload.outcome.reason === "too_early"
            );
          if (settled) return;
          // Nothing was finalized. Without another try the Player would stay on
          // "Finalizing" until someone pressed the button.
          finalizingFor.current = null;
          setFinalizeRetry({ presentationId });
        },
      );
    };
    const retrying = finalizeRetry?.presentationId === presentationId;
    if (role === "organizer" && !retrying) {
      finalize();
      return;
    }
    const timer = setTimeout(
      finalize,
      role === "organizer"
        ? FINALIZE_RETRY_MS
        : REPRESENTATIVE_WAKE_GRACE_MS + Math.random() * 1_000,
    );
    return () => clearTimeout(timer);
  }, [
    activeDeadline,
    activePlayer,
    auctionId,
    dispatch,
    finalizeRetry,
    finalizing,
    role,
  ]);

  const nextBid = snapshot.nextBidAmount;

  /** Submits the amount the Representative chose, and only that amount. */
  const bidExactly = (amount: number) =>
    submitBid((current) => {
      // A retry re-sends it only while it is still a legal Bid against the
      // state the retry will run against.
      const minimum = current.nextBidAmount;
      if (minimum === null) return null;
      return amount >= minimum && amount <= current.you.remainingBudget
        ? amount
        : null;
    });

  const openPlayer = useCallback(
    (playerEntryId: string) => {
      requestedPlayer.current = playerEntryId;
      setOpenPlayerId(playerEntryId);
      setPlayerDetails(null);
      setDetailsFailed(false);
      loadLivePlayerDetailsAction(auctionId, playerEntryId)
        .catch(() => null)
        .then((details) => {
          // Another Player may have been opened while this one loaded.
          if (requestedPlayer.current !== playerEntryId) return;
          setPlayerDetails(details);
          setDetailsFailed(details === null);
        });
    },
    [auctionId],
  );

  // Stable identities for the memoized Organizer toolbox: without these it
  // re-rendered on every keystroke and countdown tick in the console.
  const activateNextTier = useCallback(
    (tierId: string) =>
      dispatch(
        activateTierAction(auctionId, {
          expectedRevision: snapshot.revision,
          tierId,
        }),
      ),
    [auctionId, dispatch, snapshot.revision],
  );
  const cancelHighestBid = useCallback(
    (reason: string) =>
      dispatch(
        cancelBidAction(auctionId, {
          expectedRevision: snapshot.revision,
          presentationId: activePlayer!.presentationId,
          reason,
        }),
      ).then(wasAccepted),
    [activePlayer, auctionId, dispatch, snapshot.revision],
  );
  const closeUnsoldPool = useCallback(
    () =>
      dispatch(
        closeUnsoldPoolAction(auctionId, {
          expectedRevision: snapshot.revision,
        }),
      ),
    [auctionId, dispatch, snapshot.revision],
  );
  const completeAuction = useCallback(
    () =>
      dispatch(
        completeAuctionAction(auctionId, {
          expectedRevision: snapshot.revision,
        }),
        { completing: true },
      ),
    [auctionId, dispatch, snapshot.revision],
  );
  const requestMatching = useCallback(
    () =>
      dispatch(
        requestMatchingAction(auctionId, {
          expectedRevision: snapshot.revision,
        }),
      ),
    [auctionId, dispatch, snapshot.revision],
  );
  const reverseSale = useCallback(
    (saleId: string, reason: string) =>
      dispatch(
        reverseSaleAction(auctionId, {
          expectedRevision: snapshot.revision,
          reason,
          saleId,
        }),
      ).then(wasAccepted),
    [auctionId, dispatch, snapshot.revision],
  );
  const startUnsoldRound = useCallback(
    () =>
      dispatch(
        startUnsoldRoundAction(auctionId, {
          expectedRevision: snapshot.revision,
        }),
      ),
    [auctionId, dispatch, snapshot.revision],
  );
  const sellDirectly = useCallback(
    (input: DirectSaleInput) =>
      dispatch(
        directSaleAction(auctionId, {
          ...input,
          expectedRevision: snapshot.revision,
        }),
      ).then(wasAccepted),
    [auctionId, dispatch, snapshot.revision],
  );

  const choosePlayerDetails = useCallback(
    (keys: string[]) =>
      dispatch(choosePlayerDetailsAction(auctionId, keys)).then(wasAccepted),
    [auctionId, dispatch],
  );
  const { playerDetailKeys, playerDetailOptions } = snapshot;
  const detailPicker = useMemo(
    () =>
      role === "organizer" ? (
        <LivePlayerDetailPicker
          chosen={playerDetailKeys}
          onChoose={choosePlayerDetails}
          options={playerDetailOptions}
          pending={pending}
        />
      ) : null,
    [choosePlayerDetails, pending, playerDetailKeys, playerDetailOptions, role],
  );

  // Everything derived from the snapshot is memoized here, above the `finished`
  // return so the hook order never varies. Without this, `bidsList` and the
  // Tier lookup were fresh identifiers on every render, which defeated the
  // `memo` on every child that receives them.
  const derived = useMemo(() => {
    const nextActiveTier = snapshot.tiers.find(
      (tier) => tier.id === snapshot.activeTierId,
    );
    const nextEligibleTeamsInTier = nextActiveTier
      ? snapshot.teams.filter(
          (team) =>
            (team.tierCounts[nextActiveTier.id] ?? 0) <
            nextActiveTier.maxPerTeam,
        )
      : [];
    const nextUnofferedInTier = (eligible ?? []).filter(
      (player) => player.tierId === nextActiveTier?.id,
    );
    const nextActivePlayerInTier =
      activePlayer && activePlayer.tierId === nextActiveTier?.id
        ? activePlayer
        : null;
    const nextRemainingTierPlayer =
      nextActivePlayerInTier && nextUnofferedInTier.length === 0
        ? {
            displayName: nextActivePlayerInTier.displayName,
            id: nextActivePlayerInTier.playerEntryId,
            startingPrice: nextActivePlayerInTier.startingPrice,
          }
        : !nextActivePlayerInTier && nextUnofferedInTier.length === 1
          ? nextUnofferedInTier[0]!
          : null;
    const tierSales = nextActiveTier
      ? snapshot.openSales.filter((sale) => sale.tierId === nextActiveTier.id)
      : [];
    const nextLeadingTeam = snapshot.currentBid
      ? snapshot.teams.find((team) => team.id === snapshot.currentBid!.teamId)
      : null;
    const bids: LiveBidItem[] = (snapshot.bids ?? []).slice(-BID_FEED_LIMIT);
    const lastSale: LiveSale | null =
      snapshot.openSales.length > 0
        ? snapshot.openSales[snapshot.openSales.length - 1]!
        : null;

    return {
      activeTier: nextActiveTier,
      bidsList: bids,
      lastCommittedSale: lastSale,
      leadingTeam: nextLeadingTeam,
      remainingTierPlayer: nextRemainingTierPlayer,
      soleEligibleTeam:
        nextEligibleTeamsInTier.length === 1
          ? nextEligibleTeamsInTier[0]!
          : null,
      tierAvgPrice:
        tierSales.length > 0
          ? Math.round(
              tierSales.reduce((sum, sale) => sum + sale.amount, 0) /
                tierSales.length,
            )
          : (nextRemainingTierPlayer?.startingPrice ??
            nextActiveTier?.startingPrice ??
            0),
      tierBasePrice:
        nextRemainingTierPlayer?.startingPrice ??
        nextActiveTier?.startingPrice ??
        0,
      totalSpent: snapshot.teams.reduce(
        (sum, team) => sum + team.spentCredits,
        0,
      ),
    };
  }, [activePlayer, eligible, snapshot]);

  const {
    activeTier,
    bidsList,
    lastCommittedSale,
    leadingTeam,
    remainingTierPlayer,
    soleEligibleTeam,
    tierAvgPrice,
    tierBasePrice,
    totalSpent,
  } = derived;

  const showRemainingResolution =
    role === "organizer" &&
    snapshot.rulesMode === "tiered" &&
    !!activeTier &&
    !activeTier.complete &&
    !!remainingTierPlayer &&
    !!soleEligibleTeam;

  if (finished) {
    return (
      <Card>
        <CardHeader>
          <CardTitle aria-level={2} role="heading">
            Auction completed
          </CardTitle>
          <CardDescription>
            The Auction is read-only. Its final Results revision is published.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            className="text-sm font-semibold text-primary underline"
            href={`/app/auctions/${auctionId}/results`}
          >
            Open Auction Results
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Until the wheel stops, every panel shows the Auction as it was before the
  // draw. A Bid or a pause means the room has moved on, so the reveal ends.
  const drawing =
    draw !== null &&
    activePlayer?.presentationId === draw.presentationId &&
    !snapshot.currentBid &&
    snapshot.lifecycle === "live"
      ? draw
      : null;
  const view = drawing ? hideDrawnPlayer(snapshot) : snapshot;
  const shownPlayer = view.activePlayer;
  const paused = snapshot.lifecycle === "paused";
  const candidates = drawCandidates(view).map((player) => ({
    id: player.id,
    name: player.displayName,
  }));
  const currentPrice = shownPlayer
    ? (snapshot.currentBid?.amount ?? shownPlayer.startingPrice)
    : null;
  const lastSaleTeam =
    snapshot.teams.find((team) => team.id === lastCommittedSale?.teamId) ??
    null;
  const block: BidBlock | null = connectionStale
    ? "reconnecting"
    : paused
      ? "paused"
      : !shownPlayer
        ? "none_active"
        : finalizing
          ? "finalizing"
          : snapshot.you.isLeader
            ? "leading"
            : null;

  const drawPlayer = () =>
    void dispatch(
      selectPlayerAction(auctionId, {
        expectedRevision: snapshot.revision,
        selectionMethod: "random",
      }),
    );
  const labelWithDetails = (player: { displayName: string; id: string }) =>
    nameWithDetails(
      player.displayName,
      view.players.find(({ id }) => id === player.id)?.details ?? [],
    );
  const openedPlayer =
    view.players.find((player) => player.id === openPlayerId) ?? null;

  return (
    <div className="@container flex flex-col gap-4">
      <LiveHeaderBar
        activeTier={activeTier}
        auctionId={auctionId}
        closeMode={snapshot.closeMode}
        connectionStale={connectionStale}
        eligiblePlayerCount={snapshot.eligiblePlayerCount}
        lifecycle={snapshot.lifecycle}
        onToggleSound={toggleSound}
        revision={snapshot.revision}
        role={role}
        salesCount={snapshot.openSales.length}
        soundEnabled={soundEnabled}
        teamsCount={snapshot.teams.length}
        timedCloseSeconds={snapshot.timedCloseSeconds}
        title={title}
        totalSpentCredits={totalSpent}
      />

      {/* Polite live region for screen readers */}
      <p aria-live="polite" className="sr-only" role="status">
        {announcement ?? ""}
      </p>

      {message && (
        <FieldError className="rounded-[10px] bg-destructive/10 px-3 py-2 text-sm font-medium">
          {message}
        </FieldError>
      )}
      {notice && (
        <p
          aria-live="polite"
          className="rounded-[10px] bg-success/10 px-3 py-2 text-sm font-medium text-success"
          role="status"
        >
          {notice}
        </p>
      )}

      {/*
        One column on a phone in the order the work happens: Player, controls,
        Bids. Two columns keep the Bids beside both; three give each its own.
      */}
      <div className="grid items-start gap-4 @3xl:grid-cols-2 @3xl:grid-rows-[auto_1fr] @6xl:grid-cols-[1.15fr_1fr_1fr] @6xl:grid-rows-none">
        <div className="flex min-w-0 flex-col gap-4">
          {paused ? (
            <LivePausedStage activePlayer={shownPlayer} price={currentPrice} />
          ) : shownPlayer && currentPrice !== null ? (
            <LivePlayerStage
              activePlayer={shownPlayer}
              detailKeys={playerDetailKeys}
              leadingTeam={leadingTeam ?? null}
              nextBid={nextBid}
              onDetails={() => openPlayer(shownPlayer.playerEntryId)}
              price={currentPrice}
            />
          ) : (
            <LiveSoldStage lastSale={lastCommittedSale} team={lastSaleTeam} />
          )}
          {shownPlayer && !paused && (
            <LiveClosingCalls
              activePlayer={shownPlayer}
              clockOffsetMs={clockOffsetMs}
              closeMode={snapshot.closeMode}
              hasBid={!!snapshot.currentBid}
              onExpired={onCountdownExpired}
              timedCloseSeconds={snapshot.timedCloseSeconds}
            />
          )}
          {!shownPlayer && !paused && (
            <LiveDrawWheel
              draw={drawing}
              idleNames={candidates}
              onTone={playSound}
            >
              {drawing ? (
                <Button
                  className="self-center"
                  onClick={() => setDraw(null)}
                  type="button"
                  variant="ghost"
                >
                  Skip to the Player
                </Button>
              ) : (
                role === "organizer" && (
                  <>
                    <Button
                      className="w-full"
                      disabled={pending || candidates.length === 0}
                      onClick={drawPlayer}
                      size="xl"
                      type="button"
                    >
                      {pending ? (
                        <Spinner />
                      ) : (
                        <Shuffle data-icon="inline-start" />
                      )}
                      Draw Player
                    </Button>
                    <div className="flex items-end gap-2 border-t pt-3">
                      <Field className="min-w-0 flex-1">
                        <FieldLabel htmlFor="live-player">
                          Next Player
                        </FieldLabel>
                        <Select
                          items={(eligible ?? []).map((player) => ({
                            label: labelWithDetails(player),
                            value: player.id,
                          }))}
                          onValueChange={(value) =>
                            setSelectedPlayerId(value ?? "")
                          }
                          value={selectedPlayerId}
                        >
                          <SelectTrigger className="w-full" id="live-player">
                            <SelectValue>
                              {(value: null | string) =>
                                (eligible ?? []).find(
                                  (player) => player.id === value,
                                )?.displayName ?? "Choose a Player"
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {(eligible ?? []).map((player) => (
                                <SelectItem key={player.id} value={player.id}>
                                  {labelWithDetails(player)}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                      <Button
                        className="pointer-coarse:h-9"
                        disabled={pending || !selectedPlayerId}
                        onClick={() =>
                          void dispatch(
                            selectPlayerAction(auctionId, {
                              expectedRevision: snapshot.revision,
                              playerEntryId: selectedPlayerId,
                              selectionMethod: "manual",
                            }),
                          ).then(() => setSelectedPlayerId(""))
                        }
                        type="button"
                        variant="outline"
                      >
                        Offer Player
                      </Button>
                    </div>
                  </>
                )
              )}
            </LiveDrawWheel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 @3xl:row-start-2 @6xl:col-start-2 @6xl:row-start-1">
          {role === "representative" ? (
            <>
              <LiveBidKeys
                bidIncrement={snapshot.rules.bidIncrement}
                block={block}
                currentPrice={currentPrice}
                nextBid={shownPlayer ? nextBid : null}
                onBid={bidExactly}
                onBidNext={() => submitBid((current) => current.nextBidAmount)}
                pending={pending}
                remainingBudget={snapshot.you.remainingBudget}
              />
              <LiveTeamBudget
                reserve={minimumRosterReserve({
                  activeTierId: shownPlayer?.tierId ?? null,
                  hasActivePlayer: !!shownPlayer,
                  rosterCount: snapshot.you.rosterCount,
                  rules: snapshot.rules,
                  tierCounts: snapshot.you.tierCounts,
                  tiers: snapshot.tiers,
                })}
                you={snapshot.you}
              />
              {snapshot.rejections.length > 0 && (
                <LiveRejectedBids rejections={snapshot.rejections} />
              )}
            </>
          ) : (
            <>
              <LiveOrganizerDeck
                activePlayer={shownPlayer}
                canDraw={
                  !paused && !activePlayer && !drawing && candidates.length > 0
                }
                closeMode={snapshot.closeMode}
                hasBid={!!snapshot.currentBid}
                lifecycle={snapshot.lifecycle}
                onCancelClose={() => {
                  if (!activePlayer) return;
                  void dispatch(
                    cancelCloseAction(auctionId, {
                      expectedRevision: snapshot.revision,
                      presentationId: activePlayer.presentationId,
                    }),
                  );
                }}
                onDraw={drawPlayer}
                onFinalize={() => {
                  if (!activePlayer) return;
                  void dispatch(
                    finalizeAction(auctionId, {
                      presentationId: activePlayer.presentationId,
                    }),
                  );
                }}
                onPauseResume={() =>
                  void dispatch(
                    paused
                      ? resumeAction(auctionId, {
                          expectedRevision: snapshot.revision,
                        })
                      : pauseAction(auctionId, {
                          expectedRevision: snapshot.revision,
                        }),
                  )
                }
                onReturn={() => {
                  if (!activePlayer) return;
                  void dispatch(
                    returnPlayerAction(auctionId, {
                      expectedRevision: snapshot.revision,
                      presentationId: activePlayer.presentationId,
                      reason: returnReason,
                    }),
                  ).then(() => {
                    setReturning(false);
                    setReturnReason("");
                  });
                }}
                onReturning={setReturning}
                onReturnReason={setReturnReason}
                onStartClose={() => {
                  if (!activePlayer) return;
                  void dispatch(
                    beginCloseAction(auctionId, {
                      expectedRevision: snapshot.revision,
                      presentationId: activePlayer.presentationId,
                    }),
                  );
                }}
                pending={pending}
                returnReason={returnReason}
                returning={returning}
              />
              {showRemainingResolution && !drawing && (
                <LiveHandover
                  averagePrice={tierAvgPrice}
                  basePrice={tierBasePrice}
                  disabled={pending}
                  onResolve={(pricing) =>
                    void dispatch(
                      resolveRemainingTierPlayerAction(auctionId, {
                        expectedRevision: snapshot.revision,
                        playerEntryId: remainingTierPlayer.id,
                        pricing,
                        teamId: soleEligibleTeam.id,
                        tierId: activeTier.id,
                      }),
                    )
                  }
                  playerName={remainingTierPlayer.displayName}
                  team={soleEligibleTeam}
                />
              )}
              <LiveTierSteps
                onActivateTier={activateNextTier}
                onCloseUnsoldPool={closeUnsoldPool}
                onCompleteAuction={completeAuction}
                onRequestMatching={requestMatching}
                onStartUnsoldRound={startUnsoldRound}
                pending={pending}
                snapshot={view}
              />
            </>
          )}
        </div>

        <div className="min-w-0 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1 @6xl:col-start-3 @6xl:row-span-1">
          <LiveBiddingChat
            activePlayer={shownPlayer}
            bidIncrement={snapshot.rules.bidIncrement}
            bids={bidsList}
            lastSale={lastCommittedSale}
            paused={paused}
            teams={snapshot.teams}
            youTeamId={snapshot.you.teamId}
          />
        </div>
      </div>

      <LiveRosterPanel
        actions={detailPicker}
        maxRoster={snapshot.you.maxRoster}
        onPlayer={openPlayer}
        openSales={snapshot.openSales}
        players={view.players}
        representatives={snapshot.representatives}
        teams={snapshot.teams}
        youTeamId={snapshot.you.teamId}
      />

      <LivePlayerBoard
        connectionStale={connectionStale}
        onPlayer={openPlayer}
        players={view.players}
        teams={snapshot.teams}
        tiers={snapshot.tiers}
      />

      {role === "organizer" && (
        <LiveOrganizerTools
          onCancelHighestBid={cancelHighestBid}
          onDirectSale={sellDirectly}
          onReverseSale={reverseSale}
          pending={pending}
          snapshot={view}
        />
      )}

      <LivePlayerDetailsDialog
        details={playerDetails}
        failed={detailsFailed}
        fallbackStartingPrice={snapshot.rules.defaultStartingPrice || null}
        onClose={() => {
          requestedPlayer.current = null;
          setOpenPlayerId(null);
        }}
        onRetry={() => openPlayerId && openPlayer(openPlayerId)}
        player={openedPlayer}
        team={snapshot.teams.find((team) => team.id === openedPlayer?.teamId)}
        tierLabel={
          snapshot.tiers.find((tier) => tier.id === openedPlayer?.tierId)
            ?.label ?? null
        }
      />
    </div>
  );
}

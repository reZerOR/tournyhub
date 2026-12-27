import type { LivePlayerSummary, LiveSnapshot } from "@/domain/live";

/** One Random Selection every console is showing as a spinning wheel. */
export interface LiveDraw {
  durationMs: number;
  /** Everyone who could have been drawn, in the order of the wheel. */
  names: { id: string; name: string }[];
  presentationId: string;
  winnerId: string;
}

/** How long the wheel rests on the drawn Player before the stage opens. */
export const DRAW_HOLD_MS = 700;
const LONGEST_SPIN_MS = 3_800;
const SHORTEST_SPIN_MS = 900;

/**
 * The Players a draw could land on: the Unsold Pool during an Unsold Round,
 * otherwise everyone still waiting in the Active Tier, or in the whole queue
 * under Simple Rules.
 */
export function drawCandidates(
  snapshot: Pick<
    LiveSnapshot,
    "activeTierId" | "players" | "rulesMode" | "unsoldRound"
  >,
): LivePlayerSummary[] {
  return snapshot.players.filter((player) =>
    snapshot.unsoldRound
      ? player.status === "unsold"
      : player.status === "waiting" &&
        (snapshot.rulesMode === "simple" ||
          player.tierId === snapshot.activeTierId),
  );
}

/**
 * The draw to show for a change, or null when it was not a new Random
 * Selection. The server has already chosen and committed the Player: the wheel
 * only reveals it, so it can never change who was drawn.
 *
 * Under Timed Close the countdown is already running, so the spin takes at most
 * an eighth of it.
 */
export function drawFor(
  previous: LiveSnapshot,
  next: LiveSnapshot,
): LiveDraw | null {
  const active = next.activePlayer;
  if (
    !active ||
    active.selectionMethod !== "random" ||
    active.presentationId === previous.activePlayer?.presentationId ||
    next.currentBid ||
    next.lifecycle !== "live"
  )
    return null;
  const names = drawCandidates(previous).map((player) => ({
    id: player.id,
    name: player.displayName,
  }));
  if (!names.some((entry) => entry.id === active.playerEntryId))
    names.push({ id: active.playerEntryId, name: active.displayName });
  // Nothing to reveal when only one Player could be drawn.
  if (names.length < 2) return null;
  const limit = next.timedCloseSeconds
    ? (next.timedCloseSeconds * 1000) / 8
    : LONGEST_SPIN_MS;
  return {
    durationMs: Math.max(SHORTEST_SPIN_MS, Math.min(LONGEST_SPIN_MS, limit)),
    names,
    presentationId: active.presentationId,
    winnerId: active.playerEntryId,
  };
}

/** The snapshot as it looks until the wheel stops: the Player is not out yet. */
export function hideDrawnPlayer(snapshot: LiveSnapshot): LiveSnapshot {
  return {
    ...snapshot,
    activePlayer: null,
    players: snapshot.players.map((player) =>
      player.status === "active"
        ? { ...player, status: snapshot.unsoldRound ? "unsold" : "waiting" }
        : player,
    ),
  };
}

/**
 * The clockwise rotation, in degrees, that brings a segment's centre under the
 * pointer at the top after whole turns, starting from any resting rotation.
 */
export function landingRotation({
  count,
  from,
  index,
  turns,
}: {
  count: number;
  from: number;
  index: number;
  turns: number;
}): number {
  const segment = 360 / count;
  const target = (((-(index + 0.5) * segment) % 360) + 360) % 360;
  const resting = ((from % 360) + 360) % 360;
  return from - resting + turns * 360 + target + (target < resting ? 360 : 0);
}

/** Which segment the pointer at the top is over at a rotation. */
export function segmentAt(rotation: number, count: number): number {
  const segment = 360 / count;
  const angle = (((-rotation % 360) + 360) % 360) / segment;
  return Math.min(count - 1, Math.floor(angle));
}

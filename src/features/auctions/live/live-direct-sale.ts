import type {
  LivePlayerSummary,
  LiveSnapshot,
  LiveTeamPublicState,
} from "@/domain/live";

export interface DirectSaleGroup {
  /** The Tier, or null when the Auction has no Tiers to group by. */
  label: null | string;
  players: LivePlayerSummary[];
}

/**
 * Every Player a Direct Sale can assign, grouped by Tier. A Direct Sale skips
 * the offering queue, so it is not limited to the Active Tier: a Player waiting
 * in any Tier or resting in the Unsold Pool can be sold. Reading them from the
 * snapshot keeps the list in step with every Sale, reversal, and Tier change.
 */
export function directSaleGroups({
  players,
  tiers,
}: Pick<LiveSnapshot, "players" | "tiers">): DirectSaleGroup[] {
  const sellable = players.filter(
    (player) => player.status === "waiting" || player.status === "unsold",
  );
  const known = new Set(tiers.map((tier) => tier.id));
  return [
    ...tiers.map((tier) => ({
      label: tier.label,
      players: sellable.filter((player) => player.tierId === tier.id),
    })),
    {
      label: tiers.length > 0 ? "No Tier" : null,
      players: sellable.filter(
        (player) => !player.tierId || !known.has(player.tierId),
      ),
    },
  ].filter((group) => group.players.length > 0);
}

/** Why a Team cannot take this Player at this amount, or null when it can. */
export function directSaleBlock({
  amount,
  maxRoster,
  player,
  team,
  tiers,
}: {
  amount: number;
  maxRoster: number;
  player: LivePlayerSummary | undefined;
  team: LiveTeamPublicState;
  tiers: LiveSnapshot["tiers"];
}): "budget" | "roster" | "tier" | null {
  if (team.rosterCount >= maxRoster) return "roster";
  const tier = tiers.find((item) => item.id === player?.tierId);
  if (tier && (team.tierCounts[tier.id] ?? 0) >= tier.maxPerTeam) return "tier";
  return amount > team.remainingBudget ? "budget" : null;
}

import type { LiveActivePlayer } from "@/domain/live";

/** How many fields the card shows by itself before Details has to carry them. */
const DEFAULT_FIELDS = 4;

/**
 * The fields on the Active Player's card: exactly the details the Organizer
 * chose, or the role and the first custom fields before any choice. The Tier
 * already has its own badge there.
 */
export function activePlayerFields(
  player: Pick<LiveActivePlayer, "customFields" | "externalPlayerId" | "role">,
  detailKeys: null | readonly string[],
): { label: string; value: string }[] {
  const role = player.role ? [{ label: "Role", value: player.role }] : [];
  const custom = player.customFields ?? [];
  if (detailKeys === null) return [...role, ...custom].slice(0, DEFAULT_FIELDS);
  return [
    ...(detailKeys.includes("role") ? role : []),
    ...(detailKeys.includes("external_id") && player.externalPlayerId
      ? [{ label: "Player ID", value: player.externalPlayerId }]
      : []),
    ...custom.filter((field) => field.id && detailKeys.includes(field.id)),
  ];
}

/** A Player's name with the chosen details, for a one-line list. */
export function nameWithDetails(
  name: string,
  details: readonly string[],
): string {
  return details.length > 0 ? `${name} · ${details.join(", ")}` : name;
}

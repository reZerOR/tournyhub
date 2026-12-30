/**
 * The Player details an Organizer may show beside each name on the live page.
 * A key is one of the built-in details or a Custom Player Field id.
 */
export interface PlayerDetailOption {
  key: string;
  label: string;
}

const BUILT_IN_OPTIONS: PlayerDetailOption[] = [
  { key: "role", label: "Role" },
  { key: "external_id", label: "Player ID" },
];
const TIER_OPTION: PlayerDetailOption = { key: "tier", label: "Tier" };

/** Whether a Custom Player Field holds a phone number, which stays private. */
export function isMobileField(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  return (
    normalized.includes("phone") ||
    normalized.includes("mobile") ||
    normalized.includes("cell") ||
    normalized.includes("whatsapp") ||
    normalized.includes("contact number")
  );
}

/** Everything the Organizer may choose. Phone numbers are never offered. */
export function playerDetailOptions({
  customFields,
  tiered,
}: {
  customFields: readonly { id: string; label: string }[];
  tiered: boolean;
}): PlayerDetailOption[] {
  return [
    ...BUILT_IN_OPTIONS,
    ...(tiered ? [TIER_OPTION] : []),
    ...customFields
      .filter((field) => !isMobileField(field.label))
      .map((field) => ({ key: field.id, label: field.label })),
  ];
}

/**
 * The stored choice as it applies now, in the order of the options. A field
 * that was deleted, or renamed to hold a phone number, drops out. Null means
 * the Organizer has not chosen.
 */
export function activeDetailKeys(
  stored: null | readonly string[],
  options: readonly PlayerDetailOption[],
): null | string[] {
  if (stored === null) return null;
  return options.map(({ key }) => key).filter((key) => stored.includes(key));
}

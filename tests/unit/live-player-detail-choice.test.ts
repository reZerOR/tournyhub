import { describe, expect, it } from "vitest";

import {
  activeDetailKeys,
  playerDetailOptions,
} from "@/domain/live-player-details";
import {
  activePlayerFields,
  nameWithDetails,
} from "@/features/auctions/live/live-player-detail-fields";

const customFields = [
  { id: "rank", label: "Rank" },
  { id: "phone", label: "WhatsApp Number" },
  { id: "discord", label: "Discord" },
];

describe("choosing Player details", () => {
  it("offers every detail except phone numbers, and Tier only with Tiers", () => {
    const keys = (tiered: boolean) =>
      playerDetailOptions({ customFields, tiered }).map(({ key }) => key);
    expect(keys(true)).toEqual([
      "role",
      "external_id",
      "tier",
      "rank",
      "discord",
    ]);
    expect(keys(false)).not.toContain("tier");
  });

  it("keeps the option order and drops what is no longer offered", () => {
    const options = playerDetailOptions({ customFields, tiered: true });
    expect(
      activeDetailKeys(["discord", "deleted", "phone", "role"], options),
    ).toEqual(["role", "discord"]);
    expect(activeDetailKeys(null, options)).toBeNull();
  });
});

describe("activePlayerFields", () => {
  const player = {
    customFields: ["a", "b", "c", "d", "e"].map((id) => ({
      id,
      label: id.toUpperCase(),
      value: id,
    })),
    externalPlayerId: "801",
    role: "Duelist",
  };
  const labels = (keys: null | string[]) =>
    activePlayerFields(player, keys).map(({ label }) => label);

  it("shows the first fields until the Organizer chooses", () => {
    expect(labels(null)).toEqual(["Role", "A", "B", "C"]);
  });

  it("shows exactly the chosen details", () => {
    expect(labels(["external_id", "e"])).toEqual(["Player ID", "E"]);
    expect(labels([])).toEqual([]);
  });
});

describe("nameWithDetails", () => {
  it("adds the details only when there are any", () => {
    expect(nameWithDetails("Alice", ["Duelist", "Gold"])).toBe(
      "Alice · Duelist, Gold",
    );
    expect(nameWithDetails("Alice", [])).toBe("Alice");
  });
});

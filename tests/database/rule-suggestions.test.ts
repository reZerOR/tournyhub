import { afterAll, describe, expect, it } from "vitest";

import { createPlayerEntry } from "@/server/auction-command/player-entries";
import { saveSimpleRules } from "@/server/auction-command/rules";
import {
  applyTeamCount,
  createTeam,
  TeamSetupError,
} from "@/server/auction-command/teams";
import {
  assignMultiplePlayerTiers,
  createTier,
} from "@/server/auction-command/tiers";
import {
  getRuleSuggestionsForOrganizer,
  getTierLimitsForOrganizer,
} from "@/server/auction-query/rule-suggestions";
import { getRuleSetForOrganizer } from "@/server/auction-query/rules";
import {
  cleanupTestUsers,
  createTestAuction,
  createTestUser,
  pool,
  setAuctionStatus,
} from "./support";

afterAll(cleanupTestUsers);

async function addPlayers(
  organizerId: string,
  auctionId: string,
  count: number,
): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const entry = await createPlayerEntry(pool, organizerId, auctionId, {
      displayName: `Player ${index}`,
    });
    ids.push(entry!.id);
  }
  return ids;
}

describe("getRuleSuggestionsForOrganizer", () => {
  it("suggests Rules from the current Players, Teams, and saved Rules", async () => {
    const organizerId = await createTestUser("suggest");
    const { id } = await createTestAuction(organizerId);
    await addPlayers(organizerId, id, 6);
    await createTeam(pool, organizerId, id, { name: "Reds" });
    await createTeam(pool, organizerId, id, { name: "Blues" });

    const blank = await getRuleSuggestionsForOrganizer(pool, organizerId, id);
    expect(blank).toMatchObject({
      fields: {
        playerCount: 6,
        problem: null,
        teamCount: 2,
        values: {
          bidIncrement: 10,
          budget: 900,
          defaultStartingPrice: 100,
          rosterMax: 3,
          rosterMin: 3,
        },
      },
      style: "balanced",
    });

    await saveSimpleRules(pool, organizerId, id, {
      bidIncrement: 5,
      budget: 300,
      defaultStartingPrice: 50,
      rosterMax: 3,
      rosterMin: 3,
    });
    await addPlayers(organizerId, id, 2);

    const saved = await getRuleSuggestionsForOrganizer(pool, organizerId, id);
    expect(saved?.fields).toMatchObject({
      values: { budget: 600, defaultStartingPrice: 50, rosterMax: 4 },
    });
    // Suggesting never writes.
    expect(await getRuleSetForOrganizer(pool, organizerId, id)).toMatchObject({
      budget: 300,
      rosterMax: 3,
    });
  });

  it("answers only the Organizer of an editable Auction", async () => {
    const organizerId = await createTestUser("suggest-owner");
    const strangerId = await createTestUser("suggest-stranger");
    const { id } = await createTestAuction(organizerId);

    expect(
      await getRuleSuggestionsForOrganizer(pool, strangerId, id),
    ).toBeNull();
    expect(await getTierLimitsForOrganizer(pool, strangerId, id)).toBeNull();

    await setAuctionStatus(id, "completed");
    expect(
      await getRuleSuggestionsForOrganizer(pool, organizerId, id),
    ).toBeNull();
  });
});

describe("getTierLimitsForOrganizer", () => {
  it("suggests limits once every Player has a Tier", async () => {
    const organizerId = await createTestUser("suggest-tiers");
    const { id } = await createTestAuction(organizerId, {
      rulesMode: "tiered",
    });
    const players = await addPlayers(organizerId, id, 7);
    await createTeam(pool, organizerId, id, { name: "Reds" });
    await createTeam(pool, organizerId, id, { name: "Blues" });
    const gold = await createTier(pool, organizerId, id, {
      label: "Gold",
      maxPerTeam: 9,
      minPerTeam: 0,
      startingPrice: 100,
    });

    expect(await getTierLimitsForOrganizer(pool, organizerId, id)).toEqual({
      reason: "Assign a Tier to 7 more Players to get suggested limits.",
      status: "unavailable",
    });

    await assignMultiplePlayerTiers(pool, organizerId, id, players, gold!.id);
    expect(await getTierLimitsForOrganizer(pool, organizerId, id)).toEqual({
      limits: [
        { maxPerTeam: 4, minPerTeam: 3, mustHave: false, tierId: gold!.id },
      ],
      status: "ready",
    });
  });
});

describe("applyTeamCount", () => {
  it("adds only the missing Teams and saves the Roster sizes", async () => {
    const organizerId = await createTestUser("team-count");
    const { id } = await createTestAuction(organizerId);
    await addPlayers(organizerId, id, 10);
    await createTeam(pool, organizerId, id, { name: "Reds" });

    const teams = await applyTeamCount(pool, organizerId, id, 3);
    expect(teams?.map((team) => team.name)).toEqual(["Reds", null, null]);
    expect(await getRuleSetForOrganizer(pool, organizerId, id)).toMatchObject({
      rosterMax: 4,
      rosterMin: 3,
    });

    await expect(applyTeamCount(pool, organizerId, id, 2)).rejects.toThrow(
      "This Auction already has 3 Teams. Remove 1 to use 2.",
    );
    await expect(
      applyTeamCount(pool, organizerId, id, 11),
    ).rejects.toBeInstanceOf(TeamSetupError);
  });

  it("refuses another User's Auction", async () => {
    const organizerId = await createTestUser("team-count-owner");
    const strangerId = await createTestUser("team-count-stranger");
    const { id } = await createTestAuction(organizerId);

    expect(await applyTeamCount(pool, strangerId, id, 2)).toBeNull();
  });
});

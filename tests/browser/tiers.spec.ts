import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTier,
  assignTier,
  createDraftAuction,
  openStation,
  selectedOption,
  signIn,
  uniqueEmail,
} from "./helpers";

test("an Organizer configures ordered Tiers and assigns a Player", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("tiered-organizer"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Tiered Auction",
  });

  await openStation(page, "Players");
  await addPlayerEntry(page, "Alice");

  await openStation(page, "Tiers");

  await addTier(page, {
    max: "2",
    min: "1",
    name: "Gold",
    startingPrice: "50",
  });
  const ladder = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: /^Move up/ }) });
  await expect(ladder).toHaveCount(1);
  await expect(ladder.first()).toContainText("Gold");
  await expect(ladder.first()).toContainText("Range: 1–2 per Team");

  // Reorder a second Tier to prove order is preserved.
  await addTier(page, {
    max: "3",
    min: "0",
    name: "Bronze",
    startingPrice: "10",
  });
  await expect(ladder).toHaveCount(2);
  await expect(ladder.first()).toContainText("Gold");

  await page.getByRole("button", { name: "Move up Bronze" }).click();
  await expect(ladder.first()).toContainText("Bronze");

  // Assign the Player to a Tier and confirm it persists across a reload. The
  // select only shows the new Tier after the server action commits, so waiting
  // for that also confirms the assignment was written.
  await assignTier(page, "Alice", "Gold");
  // Saving must not take a keyboard user's place in the table away.
  await expect(
    page.getByRole("combobox", { name: "Tier for Alice" }),
  ).toBeFocused();

  await page.reload();
  await expect(
    selectedOption(page.getByRole("combobox", { name: "Tier for Alice" })),
  ).toHaveText("Gold");
  await expect(ladder.first()).toContainText("Bronze");
});

test("Tiered Rules replace the default Starting Price with per-Tier prices", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("tiered-rules-organizer"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Tiered Rules Auction",
  });

  await openStation(page, "Rules");

  // Tiered Rules share the Budget, Bid Increment, and Roster limits only.
  await expect(page.getByLabel("Default Starting Price")).toHaveCount(0);

  await page.getByLabel("Budget").fill("100");
  await page.getByLabel("Bid Increment").fill("5");
  await page.getByLabel("Minimum Roster size").fill("3");
  await page.getByLabel("Maximum Roster size").fill("4");
  await page.getByRole("button", { name: "Save Rules" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
});

import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTier,
  chooseOption,
  createDraftAuction,
  openStation,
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

  await addTier(page, { label: "Gold", max: "2", min: "1", price: "50" });
  await addTier(page, { label: "Bronze", max: "3", min: "0", price: "10" });

  // Reorder the second Tier to prove order is preserved.
  await page.getByRole("button", { name: "Move up Bronze" }).click();
  await expect(
    page.getByRole("button", { name: /^Move up / }).first(),
  ).toHaveAccessibleName("Move up Bronze");

  // Assign the Player to a Tier and confirm it persists across a reload. The
  // Select only shows the Tier after the server action commits, so waiting for
  // that also confirms the assignment was written.
  const assignment = page.getByRole("combobox", { name: "Tier for Alice" });
  await chooseOption(page, assignment, "Gold");
  // Saving must not take a keyboard user's place in the table away.
  await expect(assignment).toBeFocused();

  await page.reload();
  await expect(assignment).toContainText("Gold");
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

  await page.getByLabel("Budget", { exact: true }).fill("100");
  await page.getByLabel("Bid Increment").fill("5");
  await page.getByLabel("Minimum Roster size").fill("3");
  await page.getByLabel("Maximum Roster size").fill("4");
  await page.getByRole("button", { name: "Save Rules" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
});

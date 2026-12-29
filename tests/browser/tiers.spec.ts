import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTier,
  chooseOption,
  createDraftAuction,
  openDialog,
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

test("an Organizer sees and searches every Player detail when assigning Tiers", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("tier-search-organizer"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Tier Search Auction",
  });

  await openStation(page, "Players");
  const fieldForm = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Add field" }) });
  await fieldForm.getByLabel("Field label").fill("In-Game Name");
  await fieldForm.getByRole("button", { name: "Add field" }).click();
  await expect(fieldForm.getByLabel("Field label")).toHaveValue("");
  await addPlayerEntry(page, "Alice");
  const addBob = await openDialog(
    page,
    page.getByRole("button", { name: "Add Player" }),
    "Add Player",
  );
  await addBob.getByLabel("Display name").fill("Bob");
  await addBob.getByLabel("Role").fill("Duelist");
  await addBob.getByLabel("External Player ID").fill("801928147");
  await addBob.getByLabel("Phone number").fill("+15550102030");
  await addBob.getByLabel("Starting price").fill("1800");
  await addBob.getByLabel("In-Game Name").fill("Kirin_007");
  await addBob.getByRole("button", { name: "Add Player" }).click();
  await expect(addBob).toBeHidden();

  await openStation(page, "Tiers");
  await addTier(page, { label: "Gold", max: "2", min: "0", price: "50" });

  const alice = page.getByRole("combobox", { name: "Tier for Alice" });
  const bob = page.getByRole("combobox", { name: "Tier for Bob" });
  for (const query of ["bob", "duelist", "801928", "kirin", "1800"]) {
    await page.getByLabel("Search Players").fill(query);
    await expect(alice).toBeHidden();
    await expect(bob).toBeVisible();
  }

  const table = page.getByRole("table", { name: "Tier assignments" });
  await expect(table).toContainText("ID: 801928147");
  await expect(table).toContainText("In-Game Name: Kirin_007");
  await expect(table).toContainText("Starting price: 1800");
  await expect(table).not.toContainText("+15550102030");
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

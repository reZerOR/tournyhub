import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTeam,
  chooseOption,
  createDraftAuction,
  openDialog,
  openStation,
  signIn,
  uniqueEmail,
} from "./helpers";

test("an Organizer goes from Players and a Team count to saved suggestions", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, uniqueEmail("suggest-simple"));
  await createDraftAuction(page, { title: "Suggested Auction" });

  // With nothing to calculate from, the station says what it needs.
  await openStation(page, "Rules");
  await expect(page.getByText(/Add at least two Teams/)).toBeVisible();
  const budget = page.getByLabel("Budget", { exact: true });
  await expect(budget).toHaveValue("");

  await openStation(page, "Players");
  for (const name of ["Alice", "Bob", "Carol", "Dave", "Erin", "Frank"]) {
    await addPlayerEntry(page, name);
  }

  await openStation(page, "Teams");
  await addTeam(page, "Reds");
  await page.getByLabel("Number of Teams").fill("2");
  await page.getByRole("button", { name: "Suggest Roster sizes" }).click();
  await expect(
    page.getByText("3 Players per Team for 6 Players."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add 1 unnamed Team and save Roster sizes" })
    .click();
  await expect(
    page.getByRole("table", { name: "Teams" }).getByRole("row"),
  ).toHaveCount(3);

  await openStation(page, "Rules");
  await expect(page.getByText("6 Players · 2 Teams")).toBeVisible();
  await expect(page.getByLabel("Maximum Roster size")).toHaveValue("3");
  await expect(budget).toHaveValue("900");
  await expect(
    page.getByText("suggested values are not saved yet"),
  ).toBeVisible();

  // Undecided values follow what the Organizer enters.
  const price = page.getByLabel("Default Starting Price");
  await price.fill("50");
  await expect(budget).toHaveValue("450");
  await expect(page.getByLabel("Bid Increment")).toHaveValue("5");
  await page.getByRole("button", { name: "Open 5×" }).click();
  await expect(budget).toHaveValue("750");

  await page.getByRole("button", { name: "Save Rules" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  // More Players change the suggestion, never the saved Rules.
  await openStation(page, "Players");
  await addPlayerEntry(page, "Grace");
  await addPlayerEntry(page, "Heidi");
  await openStation(page, "Rules");
  await expect(budget).toHaveValue("750");
  await expect(page.getByLabel("Maximum Roster size")).toHaveValue("3");
  await page
    .getByRole("button", { name: "Use suggested 4 for Maximum Roster size" })
    .click();
  await expect(page.getByLabel("Maximum Roster size")).toHaveValue("4");
  await expect(budget).toHaveValue("750");

  await page.getByRole("button", { name: "Use all suggestions" }).click();
  await expect(price).toHaveValue("50");
  await expect(budget).not.toHaveValue("750");

  // Rules that cannot work are explained before they are saved.
  await budget.fill("10");
  await expect(page.getByText("These Rules cannot be completed")).toBeVisible();
});

test("an Organizer takes suggested Tier limits", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, uniqueEmail("suggest-tiers"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Suggested Tiers",
  });

  await openStation(page, "Players");
  const players = ["Alice", "Bob", "Carol"];
  for (const name of players) await addPlayerEntry(page, name);
  await openStation(page, "Teams");
  await addTeam(page, "Reds");
  await addTeam(page, "Blues");

  await openStation(page, "Rules");
  await expect(
    page.getByText("Add Tiers to get a suggested Budget."),
  ).toBeVisible();

  await openStation(page, "Tiers");
  for (const [label, price] of [
    ["Gold", "500"],
    ["Silver", "330"],
  ] as const) {
    const dialog = await openDialog(
      page,
      page.getByRole("button", { name: "Add Tier" }).first(),
      "Add Tier",
    );
    await expect(dialog.getByLabel("Starting Price")).toHaveValue(price);
    await dialog.getByLabel("Tier name").fill(label);
    await dialog.getByRole("button", { name: "Add Tier" }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.getByText(/Assign a Tier to 3 more Players/)).toBeVisible();

  for (const name of players) {
    await chooseOption(
      page,
      page.getByRole("combobox", { name: `Tier for ${name}` }),
      "Gold",
    );
  }
  await page
    .getByRole("button", { name: "Use suggested 1–2 per Team for Gold" })
    .click();
  await expect(page.getByText("Range: 1–2 per Team")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Use suggested/ }),
  ).toHaveCount(0);

  await openStation(page, "Rules");
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("2300");
});

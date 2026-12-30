import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTeam,
  createDraftAuction,
  openDialog,
  openStation,
  signIn,
  uniqueEmail,
} from "./helpers";

async function openTeams(page: import("@playwright/test").Page): Promise<void> {
  await openStation(page, "Teams");
  await expect(
    page.getByRole("heading", { name: "Teams", exact: true }),
  ).toBeVisible();
}

test("an Organizer creates, renames, reorders, and removes Teams", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("teams-manage"));
  await createDraftAuction(page, { title: "Winter Classic" });
  await openTeams(page);

  const table = page.getByRole("table", { name: "Teams" });
  await expect(
    page.getByText("You haven't created any Teams yet."),
  ).toBeVisible();

  const addDialog = await openDialog(
    page,
    page.getByRole("button", { name: "Add Team" }),
    "Add Team",
  );
  await addDialog.getByLabel("Team name").fill("Reds");
  await addDialog.getByLabel("Team color", { exact: true }).fill("#ff0000");
  await addDialog.getByRole("button", { name: "Add Team" }).click();
  await expect(addDialog).toBeHidden();
  await expect(
    table.getByRole("cell", { name: "Reds", exact: true }),
  ).toBeVisible();

  // Names are unique after normalization, and the dialog keeps the refused one.
  await page.getByRole("button", { name: "Add Team" }).click();
  await addDialog.getByLabel("Team name").fill("  reds ");
  await addDialog.getByRole("button", { name: "Add Team" }).click();
  await expect(
    addDialog.getByText("Another Team already uses that name."),
  ).toBeVisible();

  await addDialog.getByLabel("Team name").fill("Blues");
  await addDialog.getByRole("button", { name: "Add Team" }).click();
  await expect(addDialog).toBeHidden();
  await expect(
    table.getByRole("cell", { name: "Blues", exact: true }),
  ).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(3);

  // A Team may have its own Budget, which stays until it is cleared.
  const budgetDialog = await openDialog(
    page,
    table
      .getByRole("row", { name: /Blues/ })
      .getByRole("button", { name: "Edit" }),
    "Edit Team",
  );
  await budgetDialog.getByText("Advanced").click();
  await budgetDialog.getByLabel("Custom Budget (Credits)").fill("2500");
  await budgetDialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(budgetDialog).toBeHidden();
  await expect(table.getByRole("row", { name: /Blues/ })).toContainText(
    "2,500 cr",
  );

  // Reorder and rename.
  await page.getByRole("button", { name: "Move Blues up" }).click();
  await expect(table.getByRole("row").nth(1)).toContainText("Blues");

  const editDialog = await openDialog(
    page,
    table
      .getByRole("row", { name: /Reds/ })
      .getByRole("button", { name: "Edit" }),
    "Edit Team",
  );
  await editDialog.getByLabel("Team name").fill("Crimson");
  await editDialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(
    table.getByRole("cell", { name: "Crimson", exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(
    table.getByRole("cell", { name: "Crimson", exact: true }),
  ).toBeVisible();

  await table
    .getByRole("row", { name: /Blues/ })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(table.getByRole("row")).toHaveCount(2);
});

test("an Organizer uploads and removes a Team logo", async ({ page }) => {
  await signIn(page, uniqueEmail("teams-logo"));
  await createDraftAuction(page, { title: "Logo Draft" });
  await openTeams(page);
  await addTeam(page, "Reds");

  const file = page.getByLabel("Logo file for Reds");
  await file.setInputFiles("src/app/apple-icon.png");
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("button", { name: "Remove logo" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(file).toHaveValue("");

  // The logo is private, so it only renders if the session reaches its route.
  await expect
    .poll(() =>
      page
        .getByRole("img", { name: "Reds logo" })
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Remove logo" }).click();
  await expect(page.getByRole("img", { name: "Reds logo" })).toBeHidden();
});

test("Calculate Teams lists feasible counts and creates unnamed Teams", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("teams-calculate"));
  await createDraftAuction(page, { title: "Calculation" });

  await openStation(page, "Players");
  await addPlayerEntry(page, "Alice");
  await addPlayerEntry(page, "Bob");
  await addPlayerEntry(page, "Carol");
  await addPlayerEntry(page, "Dave");

  await openTeams(page);

  const calculator = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Calculate" }) });
  await calculator.getByLabel("Minimum Roster size").fill("2");
  await calculator.getByLabel("Maximum Roster size").fill("3");

  // Impossible before entering a Roster range that fits the Player count.
  await calculator.getByLabel("Minimum Roster size").fill("3");
  await calculator.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("No Team count works")).toBeVisible();

  await calculator.getByLabel("Minimum Roster size").fill("2");
  await calculator.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText(/Feasible Team counts: 2/)).toBeVisible();

  await page.getByRole("button", { name: "Create 2 unnamed Teams" }).click();

  const table = page.getByRole("table", { name: "Teams" });
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(
    table.getByRole("cell", { name: "Unnamed Team", exact: true }),
  ).toHaveCount(2);
});

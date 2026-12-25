import { expect, test } from "./fixtures";

import {
  addPlayerEntry,
  addTeam,
  assignPlayerRepresentative,
  createDraftAuction,
  openStation,
  signIn,
  uniqueEmail,
} from "./helpers";
import { resetRunningAuctions, watchCountdown } from "./live-helpers";

test.beforeEach(resetRunningAuctions);
// Leave the service clean: the beta allows only one Live Auction, and a spec
// that ends mid-auction would block the next run.
test.afterAll(resetRunningAuctions);

test("an Organizer resolves Readiness and starts a feasible Auction", async ({
  browser,
  page,
}) => {
  // This test walks the whole Draft-to-Live path, including live console
  // polling and a three-second Manual Close, so it needs more than the default
  // budget when the suite runs many files in parallel.
  test.setTimeout(120_000);

  const firstRepEmail = uniqueEmail("start-rep-one");
  const secondRepEmail = uniqueEmail("start-rep-two");
  const firstRepContext = await browser.newContext();
  const secondRepContext = await browser.newContext();

  try {
    await signIn(await firstRepContext.newPage(), firstRepEmail);
    await signIn(await secondRepContext.newPage(), secondRepEmail);

    await signIn(page, uniqueEmail("start-organizer"));
    await createDraftAuction(page, { title: "Startable Auction" });

    await openStation(page, "Players");
    for (const name of ["Alice", "Bob", "Carol", "Dave"]) {
      await addPlayerEntry(page, name);
    }

    await openStation(page, "Teams");
    await addTeam(page, "Reds");
    await addTeam(page, "Blues");

    // Readiness reports the unresolved Teams before representatives exist.
    await openStation(page, "Readiness");
    await expect(page.getByText(/still need attention/)).toBeVisible();

    await openStation(page, "Representatives");
    await assignPlayerRepresentative(page, "Reds", "Alice", firstRepEmail);
    await assignPlayerRepresentative(page, "Blues", "Bob", secondRepEmail);

    await openStation(page, "Rules");
    await page.getByLabel("Budget").fill("100");
    await page.getByLabel("Bid Increment").fill("5");
    await page.getByLabel("Minimum Roster size").fill("2");
    await page.getByLabel("Maximum Roster size").fill("3");
    await page.getByLabel("Default Starting Price").fill("10");
    await page.getByRole("button", { name: "Save Rules" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved");

    await openStation(page, "Readiness");
    await expect(
      page.getByText("Every requirement holds. This Auction is Ready."),
    ).toBeVisible();

    await page.getByRole("button", { name: "Start Auction" }).click();
    await expect(page).toHaveURL(/\/app$/);

    const startedRow = page
      .getByRole("row")
      .filter({ hasText: "Startable Auction" });
    await expect(startedRow.getByText("Live", { exact: true })).toBeVisible();

    // The dashboard opens the private Live console for a Live Auction.
    await startedRow
      .getByRole("link", { name: "Open Startable Auction" })
      .click();
    await expect(page).toHaveURL(/\/live$/);

    // The Organizer offers the next Player.
    await page.getByRole("button", { name: "Random Player" }).click();
    await expect(page.getByText("No Active Player.")).toBeHidden();

    // A Team Representative sees the committed Player and submits the exact Bid.
    const repPage = await firstRepContext.newPage();
    await repPage.goto("/app");
    await repPage.getByRole("link", { name: "Open Startable Auction" }).click();
    await expect(repPage).toHaveURL(/\/live$/);
    await repPage.getByRole("button", { name: /^Bid \d+$/ }).click();
    await expect(
      repPage.getByText("Your Team leads this Player."),
    ).toBeVisible();

    // The Organizer's console picks up the committed Bid and its new revision
    // before closing, exactly as a real Organizer would see the leader change.
    await expect(page.getByText("Leading: Reds (leading)")).toBeVisible();

    // A Manual Close warning can be cancelled without changing the leader, then
    // finalizes exactly one Sale.
    const highestCountdown = await watchCountdown(page);
    await page.getByRole("button", { name: "Start 3-second close" }).click();
    await expect(page.getByText(/Closing in/).first()).toBeVisible();
    // The first frame must already count from now, not from when the console
    // was opened. The margin covers the estimate of the server's clock.
    expect(await highestCountdown()).toBeGreaterThan(0);
    expect(await highestCountdown()).toBeLessThan(4);
    await page.getByRole("button", { name: "Cancel warning" }).click();
    await expect(page.getByText(/Closing in/)).toHaveCount(0);

    await page.getByRole("button", { name: "Start 3-second close" }).click();
    await expect(page.getByText("No Active Player.")).toBeVisible({
      timeout: 15_000,
    });
  } finally {
    await firstRepContext.close();
    await secondRepContext.close();
  }
});

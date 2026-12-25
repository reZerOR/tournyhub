import { expect, test } from "./fixtures";

import {
  activePlayerCard,
  leadingTeam,
  NEXT_BID,
  offerRandomPlayer,
  pausedCover,
  resetRunningAuctions,
  setupLiveAuction,
} from "./live-helpers";

test.beforeEach(resetRunningAuctions);
// Leave the service clean: the beta allows only one Live Auction, and a spec
// that ends mid-auction would block the next run.
test.afterAll(resetRunningAuctions);

test("cancels the highest Bid while Paused and restores the preceding leader", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Bid Cancellation Auction",
  });

  try {
    await offerRandomPlayer(page);

    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });
    await setup.redsRepPage.getByRole("button", { name: NEXT_BID }).click();
    await expect(leadingTeam(page, "Reds")).toBeVisible({
      timeout: 20_000,
    });

    await expect(
      setup.bluesRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });
    await setup.bluesRepPage.getByRole("button", { name: NEXT_BID }).click();
    await expect(leadingTeam(page, "Blues")).toBeVisible({
      timeout: 20_000,
    });

    // Corrections are only available while Paused.
    const cancelBid = page.getByRole("button", { name: "Cancel Bid" });
    await expect(cancelBid).toBeDisabled();
    await page.getByRole("button", { name: "Pause Auction" }).click();
    await expect(pausedCover(page)).toBeVisible();

    await cancelBid.click();
    await page.getByLabel(/^Why cancel the Bid/).fill("Wrong amount");
    await page.getByRole("button", { name: "Cancel Highest Bid" }).click();

    await expect(page.getByText("Highest Bid cancelled.")).toBeVisible();
    // The preceding valid Bid is the leader again.
    await expect(leadingTeam(page, "Reds")).toBeVisible({
      timeout: 20_000,
    });
    await expect(leadingTeam(page, "Blues")).toBeHidden();
  } finally {
    await setup.dispose();
  }
});

test("reverses a completed Sale while Paused and returns the Player to the Unsold Pool", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Sale Reversal Auction",
  });

  try {
    await offerRandomPlayer(page);
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });
    await setup.redsRepPage.getByRole("button", { name: NEXT_BID }).click();
    await expect(leadingTeam(page, "Reds")).toBeVisible({
      timeout: 20_000,
    });

    // Close the Player so the Sale commits.
    await page.getByRole("button", { name: "Start 3-second close" }).click();
    await expect(activePlayerCard(page)).toBeHidden({ timeout: 20_000 });
    const redsRow = page
      .getByRole("region", { name: "Team Rosters" })
      .getByRole("listitem", { exact: true, name: "Reds" });
    await expect(redsRow).toContainText("Spent 10, Roster 2");

    await page.getByRole("button", { name: "Pause Auction" }).click();
    await expect(pausedCover(page)).toBeVisible();

    await page.getByRole("button", { name: /^Reverse / }).click();
    await page.getByLabel(/^Why reverse /).fill("Wrong Team won");
    await page.getByRole("button", { name: "Reverse Sale" }).click();

    await expect(page.getByText("Sale reversed.")).toBeVisible();
    // The refund and the removed Roster entry are visible to every participant.
    await expect(redsRow).toContainText("Spent 0, Roster 1", {
      timeout: 20_000,
    });
  } finally {
    await setup.dispose();
  }
});

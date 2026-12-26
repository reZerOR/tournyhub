import { expect, test } from "./fixtures";

import {
  activePlayerCard,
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

test("pauses and resumes a Live Auction without losing the Active Player", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Pause Auction",
  });

  try {
    await offerRandomPlayer(page);
    await expect(activePlayerCard(page)).toBeVisible();
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: "Pause Auction" }).click();
    await expect(pausedCover(page)).toBeVisible();
    await expect(
      page.getByText("The Active Player and the leading Bid are held."),
    ).toBeVisible();

    // The Representative console refuses Bids while the Auction is Paused, and
    // still holds the same Active Player.
    await expect(pausedCover(setup.redsRepPage)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toHaveCount(0);
    await expect(
      setup.redsRepPage.getByLabel("Your own amount"),
    ).toBeDisabled();

    await page.getByRole("button", { name: "Resume Auction" }).click();
    await expect(activePlayerCard(page)).toBeVisible();
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });

    // Repeated pause and resume keep one Active Player.
    await page.getByRole("button", { name: "Pause Auction" }).click();
    await expect(pausedCover(page)).toBeVisible();
    await page.getByRole("button", { name: "Resume Auction" }).click();
    await expect(activePlayerCard(page)).toBeVisible();
  } finally {
    await setup.dispose();
  }
});

test("keeps the Representative's controls steady across routine polls", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Steady Console Auction",
  });

  try {
    await offerRandomPlayer(page);
    const bidButton = setup.redsRepPage.getByRole("button", {
      name: NEXT_BID,
    });
    await expect(bidButton).toBeVisible({ timeout: 20_000 });

    // Sample across several polling cycles. A background refresh must not
    // change what the console shows or take the Bid control away: an
    // Organizer or Representative has to be able to act at any moment.
    const samples: { bidVisible: boolean; reconnecting: number }[] = [];
    for (let index = 0; index < 14; index += 1) {
      samples.push({
        bidVisible: await bidButton.isVisible(),
        reconnecting: await setup.redsRepPage
          .getByText("Reconnecting before bidding is available…")
          .count(),
      });
      await setup.redsRepPage.waitForTimeout(500);
    }

    expect(samples.filter((sample) => !sample.bidVisible)).toHaveLength(0);
    expect(samples.filter((sample) => sample.reconnecting > 0)).toHaveLength(0);
    // The Bid control still works after all that polling.
    await bidButton.click();
    await expect(
      setup.redsRepPage.getByText("Your Team leads this Player."),
    ).toBeVisible({
      timeout: 20_000,
    });
  } finally {
    await setup.dispose();
  }
});

test("shows connection health, disables controls offline, and replaces state on reconnect", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Reconnect Auction",
  });

  try {
    await offerRandomPlayer(page);
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(setup.redsRepPage.getByText("Connected")).toBeVisible();

    // Losing the connection makes the console stale, which disables bidding.
    await setup.redsRepPage.context().setOffline(true);
    await expect(
      setup.redsRepPage.getByText("Reconnecting…", { exact: true }),
    ).toBeVisible({ timeout: 5_000 });
    await expect(
      setup.redsRepPage.getByText("Reconnecting before bidding is available…"),
    ).toBeVisible();
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toHaveCount(0);

    // Coming back fetches a fresh authorized snapshot before controls return.
    await setup.redsRepPage.context().setOffline(false);
    await setup.redsRepPage.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 30_000 });

    // A network that drops requests without the browser noticing shows too,
    // after a second failure rules out a single blip.
    const snapshots = /\/api\/auctions\/[^/]+\/snapshot/;
    await setup.redsRepPage.route(snapshots, (route) => route.abort());
    await setup.redsRepPage.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await expect(
      setup.redsRepPage.getByText("Reconnecting…", { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await setup.redsRepPage.unroute(snapshots);
    // Recovery needs no help: the console keeps retrying by itself.
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 10_000 });

    // The Organizer pauses twice, so the Representative missed revisions and
    // must converge on the same authoritative revision.
    await page.getByRole("button", { name: "Pause Auction" }).click();
    await page.getByRole("button", { name: "Resume Auction" }).click();
    await page.getByRole("button", { name: "Pause Auction" }).click();

    await expect
      .poll(
        async () => {
          const organizer = await page
            .getByText(/Revision \d+/)
            .first()
            .textContent();
          const rep = await setup.redsRepPage
            .getByText(/Revision \d+/)
            .first()
            .textContent();
          return organizer === rep;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
  } finally {
    await setup.dispose();
  }
});

import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  activePlayerCard,
  leadingTeam,
  NEXT_BID,
  offerRandomPlayer,
  resetRunningAuctions,
  setupLiveAuction,
} from "./live-helpers";

test.beforeEach(resetRunningAuctions);
test.afterAll(resetRunningAuctions);

/** Breaks the next command the page sends, the way a busy server does. */
async function breakNextCommand(
  page: Page,
  how: "answer lost" | "never arrived",
): Promise<() => boolean> {
  let broken = false;
  await page.route(/\/live$/, async (route) => {
    if (broken || route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    broken = true;
    if (how === "answer lost") await route.fetch();
    await route.abort();
  });
  return () => broken;
}

test("finishes a close by itself when the server fails at the last moment", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Recovery Auction",
  });

  try {
    for (const [how, rep, team] of [
      // The Sale is saved, but the Organizer's page never hears about it.
      ["answer lost", setup.redsRepPage, "Reds"],
      // The request is dropped, so nothing is saved until it is sent again.
      ["never arrived", setup.bluesRepPage, "Blues"],
    ] as const) {
      await offerRandomPlayer(page);
      await rep
        .getByRole("button", { name: NEXT_BID })
        .click({ timeout: 20_000 });
      await expect(leadingTeam(page, team)).toBeVisible();

      await page.getByRole("button", { name: "Start 3-second close" }).click();
      await expect(page.getByText(/Closing in/).first()).toBeVisible();
      const wasBroken = await breakNextCommand(page, how);

      // Sold on every screen, with nobody pressing anything.
      await expect(activePlayerCard(page)).toBeHidden({ timeout: 15_000 });
      await expect(activePlayerCard(rep)).toBeHidden({ timeout: 15_000 });
      expect(wasBroken()).toBe(true);
      await expect(page.getByText(/The server did not answer/)).toHaveCount(0);
      await page.unroute(/\/live$/);
    }
  } finally {
    await setup.dispose();
  }
});

import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";
import { Pool } from "pg";

import { expect } from "./fixtures";
import {
  addPlayerEntry,
  addTeam,
  assignPlayerRepresentative,
  createDraftAuction,
  openStation,
  signIn,
  uniqueEmail,
} from "./helpers";

/** Every browser spec signs in with an email under this prefix. */
export const BROWSER_EMAIL_PREFIX = "browser-";

/**
 * The beta permits exactly one Live Auction across the whole service, so a
 * spec that leaves one running would block the next one. Reset the running
 * state before and after each live spec.
 *
 * Only Auctions owned by a browser-test User are touched: an Auction belonging
 * to a real Organizer must never be demoted by a test run, and that is what
 * keeps this suite safe to run against a database in use.
 */
export async function resetRunningAuctions(): Promise<void> {
  const pool = new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  try {
    await pool.query(
      `update "auction" a set "status" = 'draft'
         from "user" u
        where a."organizer_id" = u."id"
          and u."email" like $1
          and a."status" in ('live', 'paused')`,
      [`${BROWSER_EMAIL_PREFIX}%`],
    );
  } finally {
    await pool.end();
  }
}

export interface LiveBrowserSetup {
  auctionTitle: string;
  bluesRepPage: Page;
  organizerPage: Page;
  redsRepPage: Page;
  /** Closes the Representative browser contexts this setup opened. */
  dispose: () => Promise<void>;
}

/**
 * Walks the whole Draft-to-Live path in the browser: an Organizer creates a
 * Simple-Rules Auction, adds Players and Teams, assigns two Player
 * Representatives, saves Rules, and starts it. Both Representative consoles
 * are already signed in and sitting on the dashboard.
 */
export async function setupLiveAuction(
  browser: Browser,
  organizerPage: Page,
  {
    closeMode = "Manual Close",
    players = ["Alice", "Bob", "Carol", "Dave"],
    representatives = ["Alice", "Bob"],
    timedCloseSeconds,
    title,
  }: {
    closeMode?: "Manual Close" | "Timed Close";
    players?: string[];
    representatives?: [string, string];
    timedCloseSeconds?: string;
    title: string;
  },
): Promise<LiveBrowserSetup> {
  const redsEmail = uniqueEmail("live-reds");
  const bluesEmail = uniqueEmail("live-blues");
  const redsContext: BrowserContext = await browser.newContext();
  const bluesContext: BrowserContext = await browser.newContext();

  await signIn(await redsContext.newPage(), redsEmail);
  await signIn(await bluesContext.newPage(), bluesEmail);

  await signIn(organizerPage, uniqueEmail("live-organizer"));
  await createDraftAuction(organizerPage, { closeMode, title });

  await openStation(organizerPage, "Players");
  for (const name of players) {
    await addPlayerEntry(organizerPage, name);
  }

  await openStation(organizerPage, "Teams");
  await addTeam(organizerPage, "Reds");
  await addTeam(organizerPage, "Blues");

  await openStation(organizerPage, "Representatives");
  await assignPlayerRepresentative(
    organizerPage,
    "Reds",
    representatives[0],
    redsEmail,
  );
  await assignPlayerRepresentative(
    organizerPage,
    "Blues",
    representatives[1],
    bluesEmail,
  );

  await openStation(organizerPage, "Rules");
  await organizerPage.getByLabel("Budget", { exact: true }).fill("100");
  await organizerPage.getByLabel("Bid Increment").fill("5");
  await organizerPage.getByLabel("Minimum Roster size").fill("2");
  await organizerPage.getByLabel("Maximum Roster size").fill("3");
  await organizerPage.getByLabel("Default Starting Price").fill("10");
  if (timedCloseSeconds) {
    await organizerPage
      .getByLabel("Timed Close (seconds)")
      .fill(timedCloseSeconds);
  }
  await organizerPage.getByRole("button", { name: "Save Rules" }).click();
  await expect(organizerPage.getByRole("status")).toHaveText("Saved");

  await openStation(organizerPage, "Readiness");
  await expect(
    organizerPage.getByText("Every requirement holds. This Auction is Ready."),
  ).toBeVisible();
  await organizerPage.getByRole("button", { name: "Start Auction" }).click();
  await expect(organizerPage).toHaveURL(/\/app$/);

  const redsRepPage = await redsContext.newPage();
  const bluesRepPage = await bluesContext.newPage();
  for (const repPage of [redsRepPage, bluesRepPage]) {
    await repPage.goto("/app");
    await repPage.getByRole("link", { name: `Open ${title}` }).click();
    await expect(repPage).toHaveURL(/\/live$/);
  }

  await organizerPage.getByRole("link", { name: `Open ${title}` }).click();
  await expect(organizerPage).toHaveURL(/\/live$/);

  return {
    auctionTitle: title,
    bluesRepPage,
    dispose: async () => {
      await redsContext.close();
      await bluesContext.close();
    },
    organizerPage,
    redsRepPage,
  };
}

/** The key that places the exact next Bid. */
export const NEXT_BID = /^Bid [\d,]+ cr$/;

/** The card that exists only while a Player is on offer and not Paused. */
export function activePlayerCard(page: Page): Locator {
  return page.getByRole("region", { name: "Active Player" });
}

/** The yellow cover that replaces the price while the Auction is Paused. */
export function pausedCover(page: Page): Locator {
  return page.getByRole("heading", { level: 2, name: "Auction paused" });
}

/** The leading Team's column on the Roster board. */
export function leadingTeam(page: Page, name: string): Locator {
  return page
    .getByRole("region", { name: "Team Rosters" })
    .getByRole("listitem", { exact: true, name })
    .getByText("Leading");
}

/** Draws the next Player and waits for the wheel to reveal them. */
export async function offerRandomPlayer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Draw Player" }).click();
  await expect(activePlayerCard(page)).toBeVisible();
}

/** Waits until the displayed Timed Close countdown falls below `seconds`. */
export async function waitForCountdownBelow(
  page: Page,
  seconds: number,
  timeout = 30_000,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const text = await page
          .getByText(/Timed Close in/)
          .first()
          .textContent()
          .catch(() => null);
        const value = text?.match(/([\d.]+)s/);
        return value ? Number(value[1]) : Number.POSITIVE_INFINITY;
      },
      { timeout },
    )
    .toBeLessThan(seconds);
}

/**
 * Records every countdown value the page shows from now on, including one that
 * is on screen for a single frame, and returns the highest so far.
 */
export async function watchCountdown(
  page: Page,
): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const target = window as Window & { highestCountdown?: number };
    target.highestCountdown = 0;
    new MutationObserver(() => {
      const matches =
        document.body.textContent?.matchAll(/Closing in ([\d.]+)s/g);
      for (const match of matches ?? [])
        target.highestCountdown = Math.max(
          target.highestCountdown ?? 0,
          Number(match[1]),
        );
    }).observe(document.body, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  });
  return () =>
    page.evaluate(
      () =>
        (window as Window & { highestCountdown?: number }).highestCountdown ??
        0,
    );
}

/** The Timed Close countdown in seconds, or Infinity when it is not shown. */
export async function currentCountdown(page: Page): Promise<number> {
  const text = await page
    .getByText(/Timed Close in/)
    .first()
    .textContent()
    .catch(() => null);
  const value = text?.match(/([\d.]+)s/);
  return value ? Number(value[1]) : Number.POSITIVE_INFINITY;
}

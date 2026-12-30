import { Pool } from "pg";

import { expect, test } from "./fixtures";
import { createDraftAuction, signIn, uniqueEmail } from "./helpers";
import {
  activePlayerCard,
  pausedCover,
  resetRunningAuctions,
} from "./live-helpers";

test.beforeEach(resetRunningAuctions);
test.afterAll(resetRunningAuctions);

/** Starts the Draft with two Teams and three Tiers of two Players each. */
async function startTieredAuction(auctionId: string): Promise<void> {
  const pool = new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  try {
    await pool.query(
      `insert into "auction_rule_set"
          ("auction_id", "budget", "bid_increment", "roster_min", "roster_max")
       values ($1, 1000, 5, 1, 6)
       on conflict ("auction_id") do update
         set "budget" = 1000, "bid_increment" = 5, "roster_min" = 1,
             "roster_max" = 6`,
      [auctionId],
    );
    await pool.query(
      `insert into "team" ("auction_id", "name", "position")
       values ($1, 'Reds', 0), ($1, 'Blues', 1)`,
      [auctionId],
    );
    for (const [position, label] of ["Gold", "Silver", "Bronze"].entries()) {
      await pool.query(
        `with new_tier as (
           insert into "tier"
              ("auction_id", "label", "normalized_label", "position",
               "starting_price", "min_per_team", "max_per_team")
           values ($1, $2::text, lower($2::text), $3, $4, 0, 1) returning "id")
         insert into "player_entry"
            ("auction_id", "display_name", "tier_id", "role")
         select $1, $2::text || ' ' || n, new_tier."id", 'Duelist'
           from new_tier, generate_series(1, 2) n`,
        [auctionId, label, position, 30 - position * 10],
      );
    }
    await pool.query(
      `update "auction"
          set "status" = 'live',
              "active_tier_id" = (
                select "id" from "tier"
                 where "auction_id" = $1 order by "position" limit 1)
        where "id" = $1`,
      [auctionId],
    );
  } finally {
    await pool.end();
  }
}

test("sells a whole Tier directly, then opens any other Tier while Paused", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("tier-order"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Tier Order Auction",
  });
  const auctionId = new URL(page.url()).pathname.split("/")[3]!;
  await startTieredAuction(auctionId);
  await page.goto(`/app/auctions/${auctionId}/live`);

  await page.getByRole("button", { name: "Pause Auction" }).click();
  await expect(pausedCover(page)).toBeVisible();

  // The list holds every Tier and follows each Sale without a reload.
  const player = page.getByRole("combobox", { name: "Player", exact: true });
  await expect(player.locator("optgroup")).toHaveCount(3);
  await expect(player.locator("option")).toHaveCount(7);
  for (const [name, team] of [
    ["Gold 1", "Reds"],
    ["Gold 2", "Blues"],
  ] as const) {
    await player.selectOption(name);
    await expect(page.getByLabel("Credits", { exact: true })).toHaveValue("30");
    await page
      .getByRole("group", { name: "Team" })
      .getByRole("button", { name: new RegExp(team) })
      .click();
    await page.getByLabel("Direct Sale reason").fill("Agreed before");
    await page.getByRole("button", { name: `Sell ${name} to ${team}` }).click();
    await expect(player.locator("option", { hasText: name })).toHaveCount(0);
  }
  await expect(page.getByText("Every Player offered")).toBeVisible();

  // Bronze is last in the order, and still opens straight away.
  await page.getByRole("button", { name: "Activate Bronze" }).click();
  await expect(
    page.getByRole("button", { name: "Activate Bronze" }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Activate Silver" }),
  ).toBeEnabled();

  await page.getByRole("button", { name: "Resume Auction" }).click();
  await page.getByRole("button", { name: "Draw Player" }).click();
  await expect(activePlayerCard(page)).toContainText("Bronze");
});

test("moves an unsold Player and adds one to an opened Tier while Paused", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("tier-move"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Tier Move Auction",
  });
  const auctionId = new URL(page.url()).pathname.split("/")[3]!;
  await startTieredAuction(auctionId);
  await page.goto(`/app/auctions/${auctionId}/live`);

  // Offering a Gold Player opens that Tier.
  await page.getByRole("button", { name: "Draw Player" }).click();
  await expect(activePlayerCard(page)).toContainText("Gold");
  await page.getByRole("button", { name: "Pause Auction" }).click();
  await expect(pausedCover(page)).toBeVisible();

  await page.getByRole("link", { name: "Manage Changes" }).click();
  await page.getByLabel("Reason for this change").fill("Wrong Tier");
  await page.getByLabel("Tier for Bronze 1").selectOption("Gold");
  await page
    .getByRole("button", { exact: true, name: "Move Bronze 1" })
    .click();
  await expect(page.getByText("Player moved.")).toBeVisible();

  await page.getByLabel("Display name").fill("Late Gold");
  await page.getByRole("combobox", { exact: true, name: "Tier" }).click();
  await page.getByRole("listbox").getByRole("option", { name: "Gold" }).click();
  await page.getByRole("button", { name: "Add Player" }).click();
  await expect(page.getByText("Player Entries added.")).toBeVisible();

  await page.goto(`/app/auctions/${auctionId}/live`);
  const gold = page.getByRole("list", { exact: true, name: "Gold" });
  await expect(gold.getByRole("button", { name: /^Bronze 1/ })).toBeVisible();
  await expect(gold.getByRole("button", { name: /^Late Gold/ })).toBeVisible();
});

test("shows the details the Organizer chose beside every Player's name", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("player-details"));
  await createDraftAuction(page, {
    rulesMode: "Tiered Rules",
    title: "Player Details Auction",
  });
  const auctionId = new URL(page.url()).pathname.split("/")[3]!;
  await startTieredAuction(auctionId);
  await page.goto(`/app/auctions/${auctionId}/live`);

  const board = page.getByRole("list", { exact: true, name: "Gold" });
  const tile = board.getByRole("button", { name: /^Gold 1/ });
  await expect(tile).not.toContainText("Duelist");

  await page.getByRole("button", { name: "Player details" }).click();
  const dialog = page.getByRole("dialog", { name: "Player details to show" });
  await dialog.getByRole("checkbox", { name: "Role" }).click();
  await dialog.getByRole("checkbox", { name: "Tier" }).click();
  await dialog.getByRole("button", { name: "Show to everyone" }).click();
  await expect(dialog).toBeHidden();
  await expect(tile).toContainText("Duelist, Gold");

  // The Direct Sale list says the same, without repeating its Tier heading.
  await page.getByRole("button", { name: "Pause Auction" }).click();
  const player = page.getByRole("combobox", { name: "Player", exact: true });
  await player.selectOption("Gold 1 · Duelist");
  await page
    .getByRole("group", { name: "Team" })
    .getByRole("button", { name: /Reds/ })
    .click();
  await page.getByLabel("Direct Sale reason").fill("Agreed before");
  await page.getByRole("button", { name: "Sell Gold 1 to Reds" }).click();

  // The choice is stored, so the Roster still shows it after a reload.
  await page.reload();
  const rosters = page.getByRole("region", { name: "Team Rosters" });
  await expect(rosters.getByRole("button", { name: /^Gold 1/ })).toContainText(
    "Duelist, Gold",
  );
  await page.getByRole("button", { name: "Player details" }).click();
  await expect(dialog.getByRole("checkbox", { name: "Role" })).toBeChecked();
});

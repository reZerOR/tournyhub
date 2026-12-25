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
test.afterAll(resetRunningAuctions);

test("drives the Organizer console by keyboard and announces material changes", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Keyboard Auction",
  });

  try {
    // The console loads its eligible Players in its first client effect, so
    // waiting for them proves the console is hydrated and its keyboard
    // controls are attached.
    const nextPlayer = page.getByRole("combobox", { name: "Next Player" });
    await expect(async () => {
      await nextPlayer.click();
      await expect(page.getByRole("option")).toHaveCount(2, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    await page.locator("body").click({ position: { x: 1, y: 1 } });

    // "n" offers a random Player without touching the mouse, and the change is
    // announced politely.
    await page.keyboard.press("n");
    await expect(page.getByText(/is now the Active Player\./)).toBeAttached({
      timeout: 20_000,
    });
    await expect(activePlayerCard(page)).toBeVisible();

    // A shortcut must not fire while the Organizer is typing.
    await page.getByRole("button", { exact: true, name: "Return" }).click();
    const reason = page.getByLabel("Return reason");
    await reason.fill("pnc");
    await expect(reason).toHaveValue("pnc");
    await expect(activePlayerCard(page)).toBeVisible();

    await reason.fill("");
    await page.locator("body").click();

    // "p" pauses and resumes, and each change is announced.
    await page.keyboard.press("p");
    await expect(pausedCover(page)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByText("The Auction is paused.", { exact: true }),
    ).toBeAttached();
    await page.keyboard.press("p");
    await expect(activePlayerCard(page)).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText("The Auction is running again.", { exact: true }),
    ).toBeAttached();

    // "c" starts the Manual Close warning, whose countdown is not a live region
    // and therefore never announces each tick.
    await page.keyboard.press("c");
    const countdown = page.getByText(/Closing in/).first();
    await expect(countdown).toBeAttached({ timeout: 20_000 });
    await expect(countdown).not.toHaveAttribute("aria-live", /.*/);

    // Sounds are off until the User opts in, and the choice is remembered.
    const sounds = page.getByRole("switch", {
      name: "Live sounds (off by default)",
    });
    await expect(sounds).not.toBeChecked();
    await sounds.click();
    await expect(sounds).toBeChecked();
    await page.reload();
    await expect(
      page.getByRole("switch", { name: "Live sounds (off by default)" }),
    ).toBeChecked();
  } finally {
    await setup.dispose();
  }
});

test("keeps the representative's primary action visible on a phone-sized screen", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Phone Console Auction",
  });

  try {
    await offerRandomPlayer(page);
    await setup.redsRepPage.setViewportSize({ width: 375, height: 667 });

    await expect(activePlayerCard(setup.redsRepPage)).toBeVisible();
    await expect(
      setup.redsRepPage.getByRole("button", { name: NEXT_BID }),
    ).toBeVisible({ timeout: 20_000 });
  } finally {
    await setup.dispose();
  }
});

test("reveals the drawn Player to everyone, takes a custom Bid, and opens Player details", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const setup = await setupLiveAuction(browser, page, {
    title: "Draw Auction",
  });
  const reds = setup.redsRepPage;

  try {
    // Every console shows the same wheel, but only the Organizer can turn it.
    await expect(
      reds.getByRole("img", { name: "Wheel of 2 Players who can be drawn" }),
    ).toBeVisible();
    await expect(reds.getByRole("button", { name: "Draw Player" })).toHaveCount(
      0,
    );

    await page.getByRole("button", { name: "Draw Player" }).click();
    // The Player stays hidden until the wheel stops.
    await expect(
      page.getByRole("button", { name: "Skip to the Player" }),
    ).toBeVisible();
    await expect(activePlayerCard(page)).toBeHidden();
    await expect(activePlayerCard(page)).toBeVisible();
    await expect(activePlayerCard(reds)).toBeVisible({ timeout: 20_000 });
    const drawn = await activePlayerCard(page)
      .getByRole("heading", { level: 2 })
      .innerText();
    await expect(activePlayerCard(reds)).toContainText(drawn);

    // An amount that cannot be placed explains itself and sends nothing.
    const amount = reds.getByLabel("Your own amount");
    await expect(amount).toBeEnabled({ timeout: 20_000 });
    await amount.fill("5");
    await expect(
      reds.getByText("The next Bid is 10 cr or more."),
    ).toBeVisible();
    await amount.fill("500");
    await expect(reds.getByText("Only 100 cr remain.")).toBeVisible();
    await amount.fill("35");
    await reds.getByRole("button", { name: "Place Bid" }).click();
    await expect(reds.getByText("Your Team leads this Player.")).toBeVisible({
      timeout: 20_000,
    });
    await expect(leadingTeam(page, "Reds")).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("list", { name: "Bids for this Player" }),
    ).toContainText("35");

    // A jump key bids the amount printed on it.
    await setup.bluesRepPage
      .getByRole("button", { name: "Jump to 45 cr" })
      .click();
    await expect(reds.getByText("You were outbid by 10 cr")).toBeVisible({
      timeout: 20_000,
    });

    // Any Player on the board opens, sold or not.
    await page
      .getByRole("button", { name: /^Alice/ })
      .last()
      .click();
    const dialog = page.getByRole("dialog", { name: "Alice" });
    await expect(dialog).toContainText("Reds");
    await expect(dialog).toContainText("Player Representative");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  } finally {
    await setup.dispose();
  }
});

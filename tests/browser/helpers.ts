import { expect } from "@playwright/test";
import type { APIRequestContext, Locator, Page } from "@playwright/test";

export function uniqueEmail(label: string): string {
  return `browser-${label}-${Date.now()}-${Math.floor(
    Math.random() * 1_000_000,
  )}@example.com`;
}

/**
 * Better Auth throttles OTP requests per IP. Every browser test runs from the
 * suite's loopback address, so a fresh forwarded address per sign-in keeps
 * parallel tests in separate buckets, the same way the database tests do.
 */
function uniqueIp(): string {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  return `198.51.${octet()}.${octet()}`;
}

export async function setFreshClientIp(page: Page): Promise<void> {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": uniqueIp() });
}

export async function readOtp(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await request.get(
      `/api/dev/test-inbox?email=${encodeURIComponent(email)}&type=sign-in`,
    );
    const body = (await response.json()) as { otp?: string | null } | null;
    if (body?.otp) return body.otp;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(`No OTP was recorded for ${email}`);
}

export async function readInvitationLink(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await request.get(
      `/api/dev/test-inbox?email=${encodeURIComponent(email)}&type=invitation`,
    );
    const body = (await response.json()) as { link?: string | null } | null;
    if (body?.link) return body.link;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(`No invitation was recorded for ${email}`);
}

export async function signIn(page: Page, email: string): Promise<void> {
  await setFreshClientIp(page);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("Code")).toBeVisible();
  await page.getByLabel("Code").fill(await readOtp(page.request, email));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

export async function createDraftAuction(
  page: Page,
  {
    closeMode = "Manual Close",
    game = "Chess",
    rulesMode = "Simple Rules",
    title,
  }: { closeMode?: string; game?: string; rulesMode?: string; title: string },
): Promise<void> {
  await page.getByRole("link", { name: "New Auction" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Game").fill(game);
  await page.getByRole("button", { name: rulesMode }).click();
  await page.getByRole("button", { name: closeMode }).click();
  await page.getByRole("button", { name: "Create Draft Auction" }).click();
  await expect(page).toHaveURL(/\/app\/auctions\/[^/]+\/setup\/basics$/);
}

type SetupStation =
  | "Basics"
  | "Players"
  | "Readiness"
  | "Representatives"
  | "Rules"
  | "Teams"
  | "Tiers";

/**
 * A station's tab. Its accessible name also carries the count of open
 * requirements ("Teams 2 requirements open"), so only the start is matched.
 */
export function stationLink(page: Page, station: SetupStation): Locator {
  return page
    .getByRole("navigation", { name: "Auction setup" })
    .getByRole("link", { name: new RegExp(`^${station}\\b`) });
}

export async function openStation(
  page: Page,
  station: SetupStation,
): Promise<void> {
  await stationLink(page, station).click();
  await expect(page).toHaveURL(new RegExp(`/setup/${station.toLowerCase()}$`));
}

/**
 * Opens an Auction from the dashboard, where both its title and its action
 * button link to it.
 */
export async function openAuction(page: Page, title: string): Promise<void> {
  await page
    .getByRole("link", { name: new RegExp(title) })
    .first()
    .click();
}

/** The text a Select shows, without its decorative icon. */
export function selectedOption(trigger: Locator): Locator {
  return trigger.locator("[data-slot=select-value]");
}

/**
 * Picks an option from the application's Select. It is a combobox whose
 * listbox opens in a portal, so neither `selectOption` nor a lookup inside the
 * control's own container reaches the options.
 */
export async function chooseOption(
  trigger: Locator,
  option: string | RegExp,
): Promise<void> {
  const page = trigger.page();
  await trigger.click();
  await page
    .getByRole("option", { exact: typeof option === "string", name: option })
    .click();
  await expect(page.getByRole("listbox")).toBeHidden();
}

/** Opens a Setup station's Add dialog and returns it. */
export async function openAddDialog(
  page: Page,
  button: "Add Player" | "Add Team" | "Add Tier",
): Promise<Locator> {
  // An empty Tier ladder repeats the button inside its empty state.
  await page.getByRole("button", { name: button }).first().click();
  const dialog = page.getByRole("dialog", { name: button });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function addTeam(page: Page, name: string): Promise<void> {
  const dialog = await openAddDialog(page, "Add Team");
  await dialog.getByLabel("Team name").fill(name);
  await dialog.getByRole("button", { name: "Add Team" }).click();
  // The dialog closes only once the Team is saved.
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
}

/** The row of one Team on the Representatives station. */
export function representativeRow(page: Page, teamName: string): Locator {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByText(teamName, { exact: true }) });
}

export async function expectPlayerRepresentative(
  page: Page,
  teamName: string,
  playerName: string,
): Promise<void> {
  const row = representativeRow(page, teamName);
  await expect(
    row.getByText("Player Representative", { exact: true }),
  ).toBeVisible();
  await expect(row.getByText(playerName, { exact: true })).toBeVisible();
}

export async function assignPlayerRepresentative(
  page: Page,
  teamName: string,
  playerName: string,
  email: string,
): Promise<void> {
  const row = representativeRow(page, teamName);
  await chooseOption(
    row.getByRole("combobox", { name: "Player Entry" }),
    playerName,
  );
  await row.getByLabel("Representative email").fill(email);
  await row
    .getByRole("button", { name: "Assign Player Representative" })
    .click();
  await expectPlayerRepresentative(page, teamName, playerName);
}

export async function addPlayerEntry(
  page: Page,
  displayName: string,
): Promise<void> {
  const dialog = await openAddDialog(page, "Add Player");
  await dialog.getByLabel("Display name").fill(displayName);
  await dialog.getByRole("button", { name: "Add Player" }).click();
  // The dialog closes only once the Player Entry is saved.
  await expect(dialog).toBeHidden();
}

export async function addTier(
  page: Page,
  {
    max,
    min,
    name,
    startingPrice,
  }: { max: string; min: string; name: string; startingPrice: string },
): Promise<void> {
  const dialog = await openAddDialog(page, "Add Tier");
  await dialog.getByLabel("Tier name").fill(name);
  await dialog.getByLabel("Starting Price").fill(startingPrice);
  await dialog.getByLabel("Min per Team").fill(min);
  await dialog.getByLabel("Max per Team").fill(max);
  await dialog.getByRole("button", { name: "Add Tier" }).click();
  await expect(dialog).toBeHidden();
}

/** Assigns a Player to a Tier and waits for the committed assignment. */
export async function assignTier(
  page: Page,
  playerName: string,
  tierName: string,
): Promise<void> {
  const select = page.getByRole("combobox", { name: `Tier for ${playerName}` });
  // Saving a Tier refreshes the route, and the assignments table remounts its
  // cells on every render, which closes a list that is already open. Reopen it
  // until the choice lands.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await select.click({ timeout: 2_000 });
    await page
      .getByRole("option", { exact: true, name: tierName })
      .click({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(selectedOption(select)).toHaveText(tierName);
}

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

/** Moves to a Setup station through the station rail. */
export async function openStation(
  page: Page,
  station:
    | "Basics"
    | "Players"
    | "Readiness"
    | "Representatives"
    | "Rules"
    | "Teams"
    | "Tiers",
): Promise<void> {
  // Scoped to the rail: the sidebar also links to the signed-in User, whose
  // test email can contain a station's name. A station's accessible name ends
  // with its open requirements, so only its beginning is fixed.
  await page
    .getByRole("navigation", { name: "Auction setup tabs" })
    .getByRole("link", { name: new RegExp(`^${station}`) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/setup/${station.toLowerCase()}$`));
}

/** Picks one option of a custom Select by its visible label. */
export async function chooseOption(
  page: Page,
  select: Locator,
  option: string,
): Promise<void> {
  await select.click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(select).toContainText(option);
}

/** Opens an "Add …" or "Edit …" dialog and returns it. */
export async function openDialog(
  page: Page,
  trigger: Locator,
  title: string,
): Promise<Locator> {
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function addTeam(page: Page, name: string): Promise<void> {
  const dialog = await openDialog(
    page,
    page.getByRole("button", { name: "Add Team" }),
    "Add Team",
  );
  await dialog.getByLabel("Team name").fill(name);
  await dialog.getByRole("button", { name: "Add Team" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
}

/** The Representatives row of one Team that still needs a Representative. */
export function representativeRow(page: Page, teamName: string): Locator {
  return page
    .locator("li")
    .filter({ hasText: teamName })
    .filter({ has: page.getByLabel("Representative email") });
}

export async function assignPlayerRepresentative(
  page: Page,
  teamName: string,
  playerName: string,
  email: string,
): Promise<void> {
  const row = representativeRow(page, teamName);
  await chooseOption(
    page,
    row.getByRole("combobox", { name: "Player Entry" }),
    playerName,
  );
  await row.getByLabel("Representative email").fill(email);
  await row
    .getByRole("button", { name: "Assign Player Representative" })
    .click();
  await expectPlayerRepresentative(page, teamName, playerName);
}

export async function expectPlayerRepresentative(
  page: Page,
  teamName: string,
  playerName: string,
): Promise<void> {
  const row = page
    .locator("li")
    .filter({ hasText: teamName })
    .filter({ hasText: playerName });
  await expect(
    row.getByText("Player Representative", { exact: true }),
  ).toBeVisible();
}

export async function addPlayerEntry(
  page: Page,
  displayName: string,
): Promise<void> {
  const dialog = await openDialog(
    page,
    page.getByRole("button", { name: "Add Player" }),
    "Add Player",
  );
  await dialog.getByLabel("Display name").fill(displayName);
  await dialog.getByRole("button", { name: "Add Player" }).click();
  await expect(dialog).toBeHidden();
}

export interface TierInput {
  label: string;
  max: string;
  min: string;
  price: string;
}

export async function addTier(page: Page, tier: TierInput): Promise<void> {
  const dialog = await openDialog(
    page,
    // An empty ladder offers the same action a second time.
    page.getByRole("button", { name: "Add Tier" }).first(),
    "Add Tier",
  );
  await dialog.getByLabel("Tier name").fill(tier.label);
  await dialog.getByLabel("Starting Price").fill(tier.price);
  await dialog.getByLabel("Min per Team").fill(tier.min);
  await dialog.getByLabel("Max per Team").fill(tier.max);
  await dialog.getByRole("button", { name: "Add Tier" }).click();
  await expect(dialog).toBeHidden();
}

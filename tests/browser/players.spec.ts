import { expect, test } from "./fixtures";
import type { APIRequestContext, Page } from "@playwright/test";

import { addPlayerEntry, openAddDialog, openStation } from "./helpers";

function uniqueEmail(label: string): string {
  return `browser-players-${label}-${Date.now()}-${Math.floor(
    Math.random() * 1_000_000,
  )}@example.com`;
}

async function readOtp(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await request.get(
      `/api/dev/test-inbox?email=${encodeURIComponent(email)}&type=sign-in`,
    );
    const body = (await response.json()) as { otp: string | null };
    if (body.otp) return body.otp;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(`No OTP was recorded for ${email}`);
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("Code")).toBeVisible();
  await page.getByLabel("Code").fill(await readOtp(page.request, email));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function openPlayersSection(page: Page): Promise<void> {
  await page.getByRole("link", { name: "New Auction" }).click();
  await page.getByLabel("Title").fill("Winter Classic");
  await page.getByLabel("Game").fill("Chess");
  await page.getByRole("button", { name: "Create Draft Auction" }).click();
  await expect(page).toHaveURL(/\/app\/auctions\/[^/]+\/setup\/basics$/);

  await openStation(page, "Players");
  await expect(page.getByRole("heading", { name: "Players" })).toBeVisible();
}

test("an Organizer manages Player Entries, custom fields, and duplicate warnings", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("manage"));

  await openPlayersSection(page);

  const editDialog = page.getByRole("dialog", { name: "Edit Player Entry" });
  const fieldForm = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Add field" }) });
  const table = page.getByRole("table", { name: "Player Entries" });

  await expect(
    page.getByText("You haven't added any Player Entries yet."),
  ).toBeVisible();

  await fieldForm.getByLabel("Field label").fill("Position");
  await fieldForm.getByRole("button", { name: "Add field" }).click();
  await expect(
    page.getByRole("button", { name: "Remove Position field" }),
  ).toBeVisible();

  await addPlayerEntry(page, "Alice");
  await expect(table.getByRole("row")).toHaveCount(2);

  // Each opening of the dialog starts empty and offers the custom field.
  const addDialog = await openAddDialog(page, "Add Player");
  await expect(addDialog.getByLabel("Display name")).toHaveValue("");
  await addDialog.getByLabel("Display name").fill("Bob");
  await addDialog.getByLabel("Role").fill("Captain");
  await addDialog.getByLabel("External Player ID").fill("uid-2");
  await addDialog.getByLabel("Phone number").fill("+15550102030");
  await addDialog.getByLabel("Starting price").fill("25");
  await addDialog.getByLabel("Position").fill("Defender");
  await addDialog.getByRole("button", { name: "Add Player" }).click();
  await expect(addDialog).toBeHidden();
  await expect(table.getByRole("cell", { name: "uid-2" })).toBeVisible();
  await expect(table.getByText("Position: Defender")).toBeVisible();

  await expect(table).not.toContainText("+15550102030");

  await addPlayerEntry(page, "alice");
  await expect(page.getByText("Duplicate display names")).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(4);

  await page.reload();
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(table).not.toContainText("+15550102030");

  const bobRow = table.getByRole("row", { name: /Bob/ });
  await bobRow.getByRole("button", { name: "Edit" }).click();
  await expect(editDialog.getByLabel("Phone number")).toHaveValue(
    "+15550102030",
  );
  await editDialog.getByLabel("Role").fill("Coach");
  await editDialog.getByRole("button", { name: "Save Changes" }).click();
  await expect(editDialog).toBeHidden();
  await expect(table.getByRole("cell", { name: "Coach" })).toBeVisible();

  await table
    .getByRole("row", { name: /Bob/ })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(table.getByRole("row")).toHaveCount(3);
});

test("an unrelated User cannot open another Organizer's Players setup", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("owner"));
  await openPlayersSection(page);
  const playersUrl = page.url();

  await page.context().clearCookies();
  await signIn(page, uniqueEmail("unrelated"));

  // A streaming route sends its headers before the page decides the Auction is
  // not visible, so the privacy guarantee is the content, not the status: the
  // unrelated User gets the not-found page and no Player data.
  await page.goto(playersUrl);
  await expect(
    page.getByRole("heading", { name: "This page is not available" }),
  ).toBeVisible();
  await expect(page.getByText("Bob")).toBeHidden();
});

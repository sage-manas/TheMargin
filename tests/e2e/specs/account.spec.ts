import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { MAIL_OUTBOX } from "../playwright.config.ts";

// Password reset end to end (API_CONTRACT.md): the email the API writes to
// its outbox (instead of sending through Resend), the link, the new password.
test.use({ baseURL: "http://localhost:3000" });
test.skip(process.env.E2E_CLOUD === "0", "needs the API and Postgres");

async function mailTo(email: string, since: number): Promise<{ text: string }> {
  for (let i = 0; i < 100; i++) {
    const files = (await readdir(MAIL_OUTBOX).catch(() => [] as string[])).sort().reverse();
    for (const f of files) {
      if (Number(f.split("-")[0]) < since) continue;
      const m = JSON.parse(await readFile(join(MAIL_OUTBOX, f), "utf8")) as { to: string; text: string };
      if (m.to === email) return m;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No email to ${email}`);
}

test("a forgotten password is reset from the emailed link, which signs in and signs out elsewhere", async ({ page, browser }) => {
  const email = `reset-${Date.now()}@example.com`;
  await page.goto("/account");
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("Name").fill("Nib");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("[data-account=signed-in]")).toBeVisible();

  // Another browser, signed out, asks for a link.
  const other = await browser.newPage();
  await other.goto("/account");
  await other.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(other).toHaveURL(/\/account\/forgot$/);
  const since = Date.now();
  await other.getByLabel("Email", { exact: true }).fill(email);
  await other.getByRole("button", { name: "Email me a link" }).click();
  await expect(other.locator("[data-reset=sent]")).toContainText(email);

  const link = /^(http\S+\/account\/reset#token=[\w-]{43})$/m.exec((await mailTo(email, since)).text)![1];
  await other.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  // The token leaves the address bar once read.
  await expect(other).toHaveURL(/\/account\/reset$/);
  await other.getByLabel("New password", { exact: true }).fill("a brand new password");
  await other.getByLabel("The same again").fill("a brand new password");
  await other.getByRole("button", { name: "Set password" }).click();
  await expect(other.locator("[data-reset=done]")).toBeVisible();
  await other.goto("/account");
  await expect(other.locator("[data-account=signed-in]")).toContainText(email);

  // The first browser was signed out by the reset.
  await page.reload();
  await expect(page.locator("[data-account=signed-out]")).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a brand new password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-account=signed-in]")).toBeVisible();

  // The link works once.
  await other.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await other.getByLabel("New password", { exact: true }).fill("one more new password");
  await other.getByLabel("The same again").fill("one more new password");
  await other.getByRole("button", { name: "Set password" }).click();
  await expect(other.locator(".status-line[role=alert]")).toContainText("expired or was already used");
  await other.close();
});

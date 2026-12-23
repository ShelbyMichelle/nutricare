import { expect, test as setup } from "@playwright/test";
import { STORAGE } from "./storage";

/** Signs in once and saves the session for the other tests. */
setup("sign in once", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#login-email").fill(process.env.E2E_EMAIL ?? "owner.test@example.com");
  await page.locator("#login-password").fill(process.env.E2E_PASSWORD ?? "Malawi-2026x");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.context().storageState({ path: STORAGE });
});

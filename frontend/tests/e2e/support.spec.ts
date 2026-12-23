import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("every tool is free: Support page is voluntary, /billing leads there, no plans or trial shown", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  await page.goto("/billing");
  await expect(page).toHaveURL(/\/support$/);
  await expect(page.getByRole("heading", { name: "Support OfficialCare" })).toBeVisible();
  await expect(page.getByText(/unlocks nothing/)).toBeVisible();
  await expect(page.getByText(/free trial|Starter|Upgrade/i)).toHaveCount(0);
});

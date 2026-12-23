import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

test("privacy policy, impact and offline pages open without signing in", async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  await expect(page.getByText(/We never store patient information/)).toBeVisible();
  await page.goto("/impact");
  await expect(page.getByRole("heading").first()).toBeVisible();
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Privacy policy" })).toBeVisible();
  await page.close();
});

test.describe("signed in", () => {
  test.use({ storageState: STORAGE });
  test("home shows the OfficialCare categories with a picture", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Welcome to OfficialCare" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Clinical Care" })).toBeVisible();
    await expect(page.locator("main img").first()).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Child assessment" }).first().click();
    await expect(page).toHaveURL(/\/assessment\/child$/);
  });
  test("privacy policy opens from About and Settings", async ({ page }) => {
    for (const from of ["/about", "/settings"]) {
      await page.goto(from);
      await page.locator("main").getByRole("link", { name: /privacy policy/i }).first().click();
      await expect(page).toHaveURL(/\/privacy$/);
      await expect(page.getByText(/Data Protection Act/).first()).toBeVisible();
    }
  });
});

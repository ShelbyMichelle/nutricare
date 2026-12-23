import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("growth page gives WHO z-scores and charts in the browser, sends nothing, clears on Reset", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  await page.goto("/growth");
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(`${r.url()} ${r.postData() ?? ""}`); });
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Age in completed months (if no date of birth)").fill("20");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("7.9");
  await page.getByLabel("Length or height (cm)").fill("78");
  await expect(page.getByRole("heading", { name: "Z-scores and percentiles" })).toBeVisible();
  await expect(page.getByText(/Weight-for-age/i).first()).toBeVisible();
  await expect(page.getByText(/World Health Organization/).first()).toBeVisible();
  expect(sent.filter((s) => /7\.9|78/.test(s))).toEqual([]);
  const storage = await page.evaluate(async () => Object.keys(localStorage).filter((k) => k !== "officialcare_user").length + Object.keys(sessionStorage).length + (await indexedDB.databases()).length);
  expect(storage).toBe(0);
  await page.getByRole("button", { name: "Reset assessment" }).first().click();
  await expect(page.getByLabel("Weight (kg)", { exact: true })).toHaveValue("");
});

test("child assessment shows WHO z-scores too", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  await page.goto("/assessment/child");
  await page.getByLabel("Age in completed months (if no date of birth)").fill("20");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("7.9");
  await page.getByLabel("Length or height (cm)").fill("78");
  await expect(page.locator("main").getByText(/z-score|Z-score|SD/).first()).toBeVisible();
});

import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("food search, recall and meal plan run in the browser and send nothing", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  const sent: string[] = [];
  const isCount = (r: import("@playwright/test").Request) => r.url().endsWith("/api/usage") && /^\{"tool":"\w+"\}$/.test(r.postData() ?? "");
  page.on("request", (r) => { if ((r.method() !== "GET" && !isCount(r)) || /api\/foods/.test(r.url()) && r.url().includes("?")) sent.push(`${r.method()} ${r.url()}`); });

  await page.goto("/foods");
  await page.getByLabel("Search foods").fill("usipa");
  await page.getByRole("button", { name: /usipa/i }).first().click();
  await expect(page.getByLabel("Portion (g)")).toBeVisible();

  await page.getByRole("tab", { name: "24-hour recall" }).click();
  await page.getByLabel("Add a food").fill("nsima");
  await page.getByRole("list", { name: "Foods to add" }).getByRole("button").first().click();
  await page.getByLabel("Quantity").fill("350");
  await expect(page.getByText(/Day totals \(1 items\)/)).toBeVisible();

  await page.goto("/meal-plan");
  await page.getByLabel("Energy target (kcal/day)").fill("2000");
  await page.getByLabel("Protein target (g/day)").fill("60");
  await page.getByRole("button", { name: "Make a meal plan" }).click();
  await expect(page.getByRole("heading", { name: "Suggested plan" })).toBeVisible();
  await expect(page.getByText(/Energy: \d+% of target/)).toBeVisible();

  expect(sent).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== "officialcare_user").length + Object.keys(sessionStorage).length)).toBe(0);
});

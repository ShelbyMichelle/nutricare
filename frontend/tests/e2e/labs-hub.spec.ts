import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("lab interpretation and hub calculators run in the browser and send nothing", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  const sent: string[] = [];
  const isCount = (r: import("@playwright/test").Request) => r.url().endsWith("/api/usage") && /^\{"tool":"\w+"\}$/.test(r.postData() ?? "");
  page.on("request", (r) => { if ((r.method() !== "GET" && !isCount(r)) || r.url().includes("value=")) sent.push(`${r.method()} ${r.url()}`); });

  await page.goto("/labs?test=fer");
  await page.getByRole("textbox", { name: "Result (as reported)" }).fill("8");
  await page.getByRole("textbox", { name: "Reference low", exact: true }).fill("15");
  await page.getByRole("textbox", { name: "Reference high", exact: true }).fill("150");
  await page.getByRole("button", { name: "Show interpretation" }).click();
  await expect(page.getByText(/8 µg\/L is below the laboratory’s reference range|is below the laboratory’s reference range/)).toBeVisible();
  await expect(page.getByText(/No CRP entered with this result/)).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("textbox", { name: "Result (as reported)" })).toHaveValue("");

  await page.getByRole("tab", { name: "Drug–nutrient reference" }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("metformin");
  await expect(page.getByText(/1 of \d+ entries/)).toBeVisible();

  await page.goto("/knowledge-hub");
  await page.getByRole("searchbox", { name: "Search" }).fill("Mifflin");
  await page.getByRole("button", { name: /Mifflin-St Jeor resting energy/ }).click();
  await page.getByRole("button", { name: "Fill the worked example" }).click();
  await expect(page.getByText("Resting energy expenditure", { exact: true })).toBeVisible();
  await expect(page.getByText(/10 × 60 \+ 6.25 × 160 − 5 × 40 − 161 = 1239 kcal\/day/)).toBeVisible();

  expect(sent).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== "officialcare_user").length + Object.keys(sessionStorage).length)).toBe(0);
});

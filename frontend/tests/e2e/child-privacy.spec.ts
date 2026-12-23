import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("child assessment calculates in the browser, sends nothing and clears on Reset", async ({ page }, info) => {
  test.skip(!email, "E2E_EMAIL not set");
  await page.goto("/assessment/child");
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(`${r.url()} ${r.postData() ?? ""}`); });

  await page.getByLabel("Age in completed months (if no date of birth)").fill("20");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("7.9");
  await page.getByLabel("MUAC (cm)").fill("11.2");
  await page.getByLabel("Clinical category").selectOption("sam");
  await expect(page.getByText("Severe acute malnutrition by MUAC", { exact: true })).toBeVisible();
  await expect(page.getByText(/F-75/).first()).toBeVisible();
  await page.screenshot({ path: `test-results/child-${info.project.name}.png`, fullPage: true });

  expect(sent.filter((s) => /7\.9|11\.2/.test(s))).toEqual([]);
  const storage = await page.evaluate(async () => Object.keys(localStorage).filter((k) => k !== "officialcare_user").length + Object.keys(sessionStorage).length + (await indexedDB.databases()).length);
  expect(storage).toBe(0);

  await page.getByRole("button", { name: "Reset assessment" }).first().click();
  await expect(page.getByLabel("Weight (kg)", { exact: true })).toHaveValue("");
});

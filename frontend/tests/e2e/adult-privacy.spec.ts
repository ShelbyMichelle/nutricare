import { expect, test, type Page } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";

test.use({ storageState: STORAGE });

/** Uses the session saved by auth.setup.ts. */
async function signIn(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome to OfficialCare" })).toBeVisible();
}

async function browserStorage(page: Page) {
  return page.evaluate(async () => ({
    local: Object.keys(localStorage).filter((k) => k !== "officialcare_user").length,
    session: Object.keys(sessionStorage).length,
    idb: (await indexedDB.databases()).length,
  }));
}

test("adult assessment calculates in the browser, stores nothing and clears on Reset and on leaving", async ({ page }, info) => {
  test.skip(!email, "E2E_EMAIL not set");
  await signIn(page);
  const sent: string[] = [];
  await page.goto("/assessment/adult");
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`); });

  await page.getByLabel("Age (years)", { exact: true }).fill("40");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Height (cm)", { exact: true }).fill("160");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("60");
  await expect(page.getByText(/Used for this assessment: energy 1,549 kcal\/day/)).toBeVisible();
  await expect(page.getByText("BMI", { exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/adult-${info.project.name}.png`, fullPage: true });

  // Nothing about the patient left the browser or was stored on the device.
  expect(sent.filter((s) => /\b60\b|\b160\b/.test(s))).toEqual([]);
  expect(await browserStorage(page)).toEqual({ local: 0, session: 0, idb: 0 });

  await page.getByRole("button", { name: "Reset assessment" }).first().click();
  await expect(page.getByLabel("Weight (kg)", { exact: true })).toHaveValue("");
  await expect(page.getByText("OfficialCare calculates energy and protein once age, sex, height and weight are entered.")).toBeVisible();

  await page.getByLabel("Weight (kg)", { exact: true }).fill("72");
  await page.goto("/");
  await page.goBack();
  await expect(page.getByLabel("Weight (kg)", { exact: true })).toHaveValue("");
});

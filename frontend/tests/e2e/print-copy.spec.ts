import { expect, test, type Page } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE, permissions: ["clipboard-read", "clipboard-write"] });

/** Counts calls to window.print without opening the real print screen. */
async function watchPrint(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => { (window as unknown as { __prints: number }).__prints++; };
  });
}
const prints = (page: Page) => page.evaluate(() => (window as unknown as { __prints: number }).__prints);
const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** In print layout the menus are hidden and the results are not covered or pushed aside. */
async function checkPrintLayout(page: Page, pdf: string) {
  await page.emulateMedia({ media: "print" });
  for (const name of ["Main menu", "Quick navigation"]) {
    const nav = page.getByRole("navigation", { name });
    if (await nav.count()) await expect(nav.first()).toBeHidden();
  }
  const main = await page.locator("main").boundingBox();
  expect(main!.x).toBeLessThan(5);
  await expect(page.getByRole("button", { name: /^Print/ }).first()).toBeHidden();
  await page.pdf({ path: `test-results/print-${pdf}.pdf` }); // for a person to look at
  await page.emulateMedia({ media: "screen" });
}

test("Print and Copy buttons work on every tool that has them", async ({ page }, info) => {
  test.skip(!email, "E2E_EMAIL not set");
  test.setTimeout(90_000);
  await watchPrint(page);

  // Adult assessment
  await page.goto("/assessment/adult");
  await page.getByLabel("Age (years)", { exact: true }).fill("40");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Height (cm)", { exact: true }).fill("160");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("60");
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByText("Summary copied. OfficialCare has not saved it.")).toBeVisible();
  expect(await clip(page)).toMatch(/BMI/);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  expect(await prints(page)).toBe(1);
  await checkPrintLayout(page, `adult-${info.project.name}`);

  // Child assessment
  await page.goto("/assessment/child");
  await page.getByLabel("Age in completed months (if no date of birth)").fill("20");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("7.9");
  await page.getByLabel("MUAC (cm)").fill("11.2");
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByText("Summary copied. OfficialCare has not saved it.")).toBeVisible();
  expect(await clip(page)).toMatch(/MUAC/);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  expect(await prints(page)).toBe(1);

  // Growth
  await page.goto("/growth");
  await page.getByLabel("Sex").selectOption("F");
  await page.getByLabel("Age in completed months (if no date of birth)").fill("20");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("7.9");
  await page.getByLabel("Length or height (cm)").fill("78");
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByText("Summary copied. OfficialCare has not saved it.")).toBeVisible();
  expect(await clip(page)).toMatch(/Weight-for-age|z/i);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  expect(await prints(page)).toBe(1);

  // Meal plan
  await page.goto("/meal-plan");
  await page.getByLabel("Energy target (kcal/day)").fill("2000");
  await page.getByLabel("Protein target (g/day)").fill("60");
  await page.getByRole("button", { name: "Make a meal plan" }).click();
  await expect(page.getByText(/Energy: \d+% of target/)).toBeVisible();
  await page.getByRole("button", { name: /^Copy/ }).first().click();
  await expect(page.getByText("Plan copied. OfficialCare has not saved it.")).toBeVisible();
  expect((await clip(page)).length).toBeGreaterThan(50);
  await page.getByRole("button", { name: /^Print/ }).first().click();
  expect(await prints(page)).toBe(1);

  // Labs
  await page.goto("/labs");
  await page.getByRole("textbox", { name: "Result (as reported)" }).fill("8");
  await page.getByRole("textbox", { name: "Reference low", exact: true }).fill("15");
  await page.getByRole("textbox", { name: "Reference high", exact: true }).fill("150");
  await page.getByRole("button", { name: "Show interpretation" }).click();
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByText("Summary copied. OfficialCare has not saved it.")).toBeVisible();
  expect(await clip(page)).toMatch(/below the laboratory/);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  expect(await prints(page)).toBe(1);

  // Education handout
  await page.goto("/education?topic=cf");
  await page.getByRole("button", { name: "Print handout" }).click();
  expect(await prints(page)).toBe(1);
  // Folded sections open for printing, so the whole handout prints.
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  expect(await page.locator("main details:not([open])").count()).toBe(0);
  await checkPrintLayout(page, `handout-${info.project.name}`);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  expect(await page.locator("main details:not([open])").count()).toBeGreaterThan(0);

  // Support page: copy the numbers
  await page.goto("/support");
  await page.getByRole("button", { name: "Copy Airtel Money number" }).click();
  await expect(page.getByRole("button", { name: "Copy Airtel Money number" })).toContainText("Copied");
  expect((await clip(page)).replace(/\D/g, "")).toContain("992587360");
});

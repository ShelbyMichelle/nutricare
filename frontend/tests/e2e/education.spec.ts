import { expect, test } from "@playwright/test";
import { STORAGE } from "./storage";

const email = process.env.E2E_EMAIL ?? "";
test.use({ storageState: STORAGE });

test("education topics, diagnosis library and guides open and send nothing", async ({ page }) => {
  test.skip(!email, "E2E_EMAIL not set");
  const sent: string[] = [];
  const isCount = (r: import("@playwright/test").Request) => r.url().endsWith("/api/usage") && /^\{"tool":"\w+"\}$/.test(r.postData() ?? "");
  page.on("request", (r) => { if (r.method() !== "GET" && !isCount(r)) sent.push(`${r.method()} ${r.url()}`); });

  await page.goto("/education");
  await page.getByRole("searchbox", { name: "Search" }).fill("diabetes");
  await page.getByRole("button", { name: /Diabetes and prediabetes/ }).first().click();
  await expect(page.getByRole("heading", { name: /Type 2 diabetes and prediabetes/ })).toBeVisible();
  await page.getByText("Foods to choose more often").click();
  await expect(page.getByText(/Malawi examples:/).first()).toBeVisible();

  await page.goto("/education?topic=hd");
  await expect(page.getByRole("heading", { name: "Chronic kidney disease on haemodialysis" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "References for this topic" })).toBeVisible();

  await page.goto("/knowledge-hub");
  await page.getByRole("searchbox", { name: "Search" }).fill("cerebral palsy");
  await expect(page.getByRole("link", { name: /Topic or diagnosis/ }).first()).toBeVisible();

  await page.goto("/learn");
  await expect(page.getByText(/OfficialCare keeps no patient records/)).toBeVisible();
  expect(sent).toEqual([]);
});

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Static checks for the owner's privacy rules: no patient records anywhere in the database or the browser. */
const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(path.join(ROOT, dir))) {
    const rel = path.posix.join(dir.replaceAll("\\", "/"), name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) files(rel, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(rel);
  }
  return out;
}

const PATIENT_TABLES = [
  "patients", "care_plans", "appointments", "assessments", "nutrition_diagnoses", "interventions",
  "monitoring_records", "evaluations", "dietary_assessments", "formula_calculations", "sync_ops",
  "food_logs", "hydration_logs", "weight_logs", "programmes", "programme_targets", "scheduled_programme_reports",
];

describe("privacy rules", () => {
  it("the database schema has no patient tables or patient columns", () => {
    const schema = read("src/lib/schema.ts");
    for (const t of PATIENT_TABLES) expect(schema).not.toContain(`pgTable("${t}"`);
    expect(schema).not.toMatch(/patient_id|patient_name|health_focus/);
  });

  it("the start-up schema script does not create patient tables", () => {
    const sql = read("scripts/ensure-schema.sql");
    for (const t of PATIENT_TABLES) expect(sql).not.toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${t}\\b`));
  });

  it("no code keeps data in IndexedDB, and only the sign-in session uses localStorage", () => {
    const offenders = files("src").filter((f) => /indexedDB|Dexie|sessionStorage/.test(read(f)));
    expect(offenders).toEqual([]);
    const local = files("src").filter((f) => /localStorage/.test(read(f))).sort();
    expect(local).toEqual(["src/lib/app-params.ts", "src/lib/auth.ts"].sort());
  });

  it("the OfficialCare tools never call the server with what is typed in", () => {
    const calls = files("src/oc").filter((f) => /fetch\(/.test(read(f)));
    expect(calls.sort()).toEqual(["src/oc/features/foods/use-food-table.ts", "src/oc/lib/usage/count.ts"]);
    // The usage counter sends only the tool name.
    expect(read("src/oc/lib/usage/count.ts")).toContain("JSON.stringify({ tool })");
    expect(read("src/oc/features/foods/use-food-table.ts")).toMatch(/fetch\("\/api\/foods\/table"/);
  });

  it("the service worker stores no API answer except the food table", () => {
    const sw = read("public/sw.js");
    expect(sw).toContain('const OFFLINE_API = ["/api/foods/table"];');
    expect(sw).toMatch(/if \(OFFLINE_API\.includes\(url\.pathname\)\)[^\n]*\n\s*return;/);
  });

  it("usage counts hold only month, tool and total", () => {
    const schema = read("src/lib/schema.ts");
    const block = schema.slice(schema.indexOf("export const usageCounts"));
    expect(block.slice(0, block.indexOf(");"))).not.toMatch(/user|email|device|ip/i);
  });
});

import { count, eq, sql } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { buildImportPreview, parseMfctFoodName } from "@/lib/food-csv";
import { extractNutrients, foodInsertValues } from "@/lib/food-serialize";
import { foods } from "@/lib/schema";

const MFCT_META = {
  edition: "MAFOODS 1st edition, 2019",
  version: "July 2019 publication",
  source: "Malawian Food Composition Table 2019 (MAFOODS)",
  source_url: "https://mafoods.luanar.ac.mw/composition-table",
  provenance: "mafoods_2019",
  markVerified: false,
};

let ensurePromise: Promise<{ inserted: number; enriched: number }> | null =
  null;

async function resolveCsvPath() {
  const candidates = [
    path.join(process.cwd(), "mafoods_2019_import.csv"),
    path.join(process.cwd(), "frontend", "mafoods_2019_import.csv"),
  ];
  for (const candidate of candidates) {
    try {
      await readFile(candidate, "utf8");
      return candidate;
    } catch {
      // try next
    }
  }
  return null;
}

async function enrichExistingMafoodsNames() {
  const rows = await db
    .select({
      id: foods.id,
      name: foods.name,
      englishName: foods.englishName,
      localNames: foods.localNames,
      description: foods.description,
    })
    .from(foods)
    .where(
      sql`${foods.provenance} = 'mafoods_2019' and (
        ${foods.localNames} is null or ${foods.localNames} = ''
        or ${foods.englishName} is null or ${foods.englishName} = ''
        or ${foods.description} is null or ${foods.description} = ''
      )`,
    );

  let enriched = 0;
  for (const row of rows) {
    const parsed = parseMfctFoodName(row.name);
    const next = {
      englishName: row.englishName || parsed.english_name,
      localNames: row.localNames || parsed.local_names,
      description: row.description || parsed.description,
    };
    if (
      next.englishName === row.englishName &&
      next.localNames === row.localNames &&
      next.description === row.description
    ) {
      continue;
    }
    await db.update(foods).set(next).where(eq(foods.id, row.id));
    enriched += 1;
  }
  return enriched;
}

async function seedMafoodsFromCsv() {
  const csvPath = await resolveCsvPath();
  if (!csvPath) return 0;
  const text = await readFile(csvPath, "utf8");
  const preview = buildImportPreview(text, [], MFCT_META);
  if (preview.error) {
    console.warn("[mafoods-ensure]", preview.error);
    return 0;
  }

  const ready = preview.rows.filter(
    (row) => !row.errors.length && !row.duplicateOf,
  );
  if (!ready.length) return 0;

  let inserted = 0;
  for (const row of ready) {
    const payload = {
      ...row.record,
      provenance: "mafoods_2019",
      data_quality: "mafoods_published",
      dataset_edition: MFCT_META.edition,
      dataset_version: MFCT_META.version,
      source: MFCT_META.source,
      source_url: MFCT_META.source_url,
      verified: false,
    } as Record<string, unknown>;
    const nutrients = extractNutrients(payload);
    await db
      .insert(foods)
      .values(foodInsertValues(crypto.randomUUID(), payload, nutrients));
    inserted += 1;
  }
  return inserted;
}

/**
 * Ensure the Malawian Food Composition Table (MAFOODS/MFCT 2019) is present
 * as the default food library. Seeds from the bundled CSV when empty, and
 * backfills local/English names + descriptions on existing MFCT rows.
 */
export async function ensureMafoodsFoods() {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        const [summary] = await db
          .select({
            total: count(),
            mafoods: sql<number>`count(*) filter (where ${foods.provenance} = 'mafoods_2019')`,
          })
          .from(foods);

        let inserted = 0;
        if (Number(summary?.mafoods ?? 0) === 0) {
          inserted = await seedMafoodsFromCsv();
        }
        const enriched = await enrichExistingMafoodsNames();
        return { inserted, enriched };
      } catch (error) {
        console.warn("[mafoods-ensure] failed", error);
        return { inserted: 0, enriched: 0 };
      } finally {
        // Allow a later retry after success/failure in long-running servers.
        setTimeout(() => {
          ensurePromise = null;
        }, 60_000);
      }
    })();
  }
  return ensurePromise;
}

/** Prefer MFCT foods when a library mix exists (meal planner / pickers). */
export function preferMafoodsPool<T extends { provenance?: string | null }>(
  foodsList: T[],
) {
  const mafoods = foodsList.filter((f) => f.provenance === "mafoods_2019");
  return mafoods.length ? mafoods : foodsList;
}

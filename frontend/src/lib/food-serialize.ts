import {
  NUTRIENT_KEYS,
  type NutrientKey,
  type NutrientOrigin,
  type NutrientQualifier,
} from "@/lib/nutrients";
import type { Food } from "@/lib/schema";

export function extractNutrients(
  payload: Record<string, unknown>,
): Record<string, number | null> {
  const nutrients: Record<string, number | null> = {};
  for (const key of NUTRIENT_KEYS) {
    if (!(key in payload)) continue;
    const raw = payload[key];
    if (raw === null || raw === undefined || raw === "") {
      nutrients[key] = null;
      continue;
    }
    const value = Number(raw);
    nutrients[key] = Number.isFinite(value) ? value : null;
  }
  return nutrients;
}

export function serializeFood(row: Food) {
  const nutrients = (row.nutrients ?? {}) as Partial<Record<NutrientKey, number | null>>;
  return {
    id: row.id,
    name: row.name,
    english_name: row.englishName,
    food_code: row.foodCode,
    local_names: row.localNames,
    regional_names: row.regionalNames,
    food_group: row.foodGroup,
    preparation_state: row.preparationState,
    description: row.description,
    edible_portion_percent: row.ediblePortionPercent,
    density_g_per_ml: row.densityGPerMl,
    household_measure: row.householdMeasure,
    serving_size_g: row.servingSizeG,
    provenance: row.provenance,
    data_quality: row.dataQuality,
    dataset_edition: row.datasetEdition,
    dataset_version: row.datasetVersion,
    source: row.source,
    source_url: row.sourceUrl,
    reference: row.reference,
    year: row.year,
    seasonality: row.seasonality,
    market_price_mwk_per_kg: row.marketPriceMwkPerKg,
    market_price_source: row.marketPriceSource,
    market_price_date: row.marketPriceDate,
    notes: row.notes,
    image_url: row.imageUrl,
    image_credit: row.imageCredit,
    verified: row.verified,
    verified_by: row.verifiedBy,
    verified_at: row.verifiedAt?.toISOString() ?? null,
    revision: row.revision,
    created_date: row.createdAt?.toISOString() ?? null,
    nutrients,
    nutrient_qualifiers: row.nutrientQualifiers ?? {},
    nutrient_origins: row.nutrientOrigins ?? {},
    ...nutrients,
  };
}

export function foodInsertValues(
  id: string,
  payload: Record<string, unknown>,
  nutrients: Record<string, number | null>,
) {
  return {
    id,
    name: String(payload.name ?? "").trim(),
    englishName: optionalString(payload.english_name),
    foodCode: optionalString(payload.food_code),
    localNames: optionalString(payload.local_names),
    regionalNames: optionalString(payload.regional_names),
    foodGroup: optionalString(payload.food_group) ?? "other",
    preparationState: optionalString(payload.preparation_state) ?? "not_stated",
    description: optionalString(payload.description),
    ediblePortionPercent: optionalNumber(payload.edible_portion_percent),
    densityGPerMl: optionalNumber(payload.density_g_per_ml),
    householdMeasure: optionalString(payload.household_measure),
    servingSizeG: optionalNumber(payload.serving_size_g),
    provenance: optionalString(payload.provenance) ?? "local_extension",
    dataQuality: optionalString(payload.data_quality) ?? "user_entered",
    datasetEdition: optionalString(payload.dataset_edition),
    datasetVersion: optionalString(payload.dataset_version),
    source: optionalString(payload.source),
    sourceUrl: optionalString(payload.source_url),
    reference: optionalString(payload.reference),
    year: optionalInt(payload.year),
    seasonality: optionalString(payload.seasonality),
    marketPriceMwkPerKg: optionalNumber(payload.market_price_mwk_per_kg),
    marketPriceSource: optionalString(payload.market_price_source),
    marketPriceDate: optionalString(payload.market_price_date),
    notes: optionalString(payload.notes),
    imageUrl: optionalString(payload.image_url),
    imageCredit: optionalString(payload.image_credit),
    verified: Boolean(payload.verified),
    verifiedBy: optionalString(payload.verified_by),
    verifiedAt: optionalDate(payload.verified_at),
    revision: optionalInt(payload.revision) ?? 1,
    nutrients,
    nutrientQualifiers: parseNutrientQualifiers(payload.nutrient_qualifiers),
    nutrientOrigins: parseNutrientOrigins(payload.nutrient_origins),
  };
}

export function foodUpdateValues(
  payload: Record<string, unknown>,
  nutrients?: Record<string, number | null>,
) {
  const values: Record<string, unknown> = {};
  if ("name" in payload) values.name = String(payload.name ?? "").trim();
  if ("english_name" in payload) values.englishName = optionalString(payload.english_name);
  if ("food_code" in payload) values.foodCode = optionalString(payload.food_code);
  if ("local_names" in payload) values.localNames = optionalString(payload.local_names);
  if ("regional_names" in payload)
    values.regionalNames = optionalString(payload.regional_names);
  if ("food_group" in payload) values.foodGroup = optionalString(payload.food_group);
  if ("preparation_state" in payload)
    values.preparationState = optionalString(payload.preparation_state);
  if ("description" in payload) values.description = optionalString(payload.description);
  if ("edible_portion_percent" in payload)
    values.ediblePortionPercent = optionalNumber(payload.edible_portion_percent);
  if ("density_g_per_ml" in payload)
    values.densityGPerMl = optionalNumber(payload.density_g_per_ml);
  if ("household_measure" in payload)
    values.householdMeasure = optionalString(payload.household_measure);
  if ("serving_size_g" in payload)
    values.servingSizeG = optionalNumber(payload.serving_size_g);
  if ("provenance" in payload) values.provenance = optionalString(payload.provenance);
  if ("data_quality" in payload) values.dataQuality = optionalString(payload.data_quality);
  if ("dataset_edition" in payload)
    values.datasetEdition = optionalString(payload.dataset_edition);
  if ("dataset_version" in payload)
    values.datasetVersion = optionalString(payload.dataset_version);
  if ("source" in payload) values.source = optionalString(payload.source);
  if ("source_url" in payload) values.sourceUrl = optionalString(payload.source_url);
  if ("reference" in payload) values.reference = optionalString(payload.reference);
  if ("year" in payload) values.year = optionalInt(payload.year);
  if ("seasonality" in payload) values.seasonality = optionalString(payload.seasonality);
  if ("market_price_mwk_per_kg" in payload)
    values.marketPriceMwkPerKg =
      payload.market_price_mwk_per_kg === null || payload.market_price_mwk_per_kg === ""
        ? null
        : optionalNumber(payload.market_price_mwk_per_kg);
  if ("market_price_source" in payload)
    values.marketPriceSource = optionalString(payload.market_price_source) ?? null;
  if ("market_price_date" in payload)
    values.marketPriceDate = optionalString(payload.market_price_date) ?? null;
  if ("notes" in payload) values.notes = optionalString(payload.notes);
  if ("image_url" in payload) values.imageUrl = optionalString(payload.image_url);
  if ("image_credit" in payload) values.imageCredit = optionalString(payload.image_credit);
  if ("verified" in payload) values.verified = Boolean(payload.verified);
  if ("verified_by" in payload) values.verifiedBy = optionalString(payload.verified_by);
  if ("verified_at" in payload) values.verifiedAt = optionalDate(payload.verified_at);
  if ("revision" in payload) values.revision = optionalInt(payload.revision) ?? 1;
  if (nutrients) values.nutrients = nutrients;
  if ("nutrient_qualifiers" in payload)
    values.nutrientQualifiers = parseNutrientQualifiers(payload.nutrient_qualifiers);
  if ("nutrient_origins" in payload)
    values.nutrientOrigins = parseNutrientOrigins(payload.nutrient_origins);
  return values;
}

function parseNutrientQualifiers(value: unknown): Partial<Record<NutrientKey, NutrientQualifier>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Partial<Record<NutrientKey, NutrientQualifier>> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!NUTRIENT_KEYS.includes(key as NutrientKey) || !raw || typeof raw !== "object") continue;
    const marker = (raw as { marker?: unknown }).marker;
    const rawValue = (raw as { raw_value?: unknown }).raw_value;
    if (
      (marker === "uncertain" || marker === "assumed" || marker === "quality_check") &&
      typeof rawValue === "string"
    ) {
      result[key as NutrientKey] = { marker, raw_value: rawValue };
    }
  }
  return result;
}

function parseNutrientOrigins(value: unknown): Partial<Record<NutrientKey, NutrientOrigin>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Partial<Record<NutrientKey, NutrientOrigin>> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!NUTRIENT_KEYS.includes(key as NutrientKey)) continue;
    if (raw === "malawi_analytical" || raw === "borrowed") {
      result[key as NutrientKey] = raw;
    }
  }
  return result;
}

function optionalString(value: unknown) {
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text ? text : undefined;
}

function optionalNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function optionalInt(value: unknown) {
  const number = optionalNumber(value);
  return number === undefined ? undefined : Math.trunc(number);
}

function optionalDate(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

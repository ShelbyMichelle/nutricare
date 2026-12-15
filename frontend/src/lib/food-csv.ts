// CSV parsing and validation for authorised food-dataset imports.
// The file is parsed in the browser, previewed row by row, and only written after
// an administrator confirms. Unreadable/limit values stay missing; publication
// qualifiers and source origins are preserved alongside their numeric values.

import {
  DATA_QUALITY,
  FOOD_GROUPS,
  NUTRIENTS,
  NUTRIENT_KEYS,
  PREPARATION_STATES,
  type NutrientOrigin,
  type NutrientQualifier,
  type FoodRecord,
  type NutrientKey,
} from "@/lib/nutrients";

export type ImportMeta = {
  edition?: string;
  version?: string;
  source?: string;
  source_url?: string;
  provenance?: string;
  markVerified?: boolean;
  verifiedBy?: string;
};

export type ImportField = {
  key: string;
  label: string;
  aliases: string[];
};

export type ImportPreviewRow = {
  line: number;
  record: FoodRecord;
  errors: string[];
  warnings: string[];
  duplicateOf: string | null;
  duplicateReason: string | null;
  quality: string;
  markedValues: number;
  borrowedValues: number;
};

function numOrNull(raw: string | number | null | undefined) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const value = Number(String(raw).replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

// Column labels used by the 2019 printed table and by a normalized spreadsheet
// made from it. Multiple spellings are accepted, but no column is guessed from
// its position: each mapped header is shown in the import preview.
const MAFOODS_NUTRIENT_ALIASES: Partial<Record<NutrientKey, string[]>> = {
  moisture_g: ["mois", "mois g"], nitrogen_g: ["n", "n g"],
  energy_kcal: ["energy kcal", "energy kcal per 100g"],
  energy_kj: ["energy kj", "energy kj per 100g"], protein_g: ["prot", "prot g"],
  saturated_fat_g: ["safa", "safa g"], monounsaturated_fat_g: ["mufa", "mufa g"],
  polyunsaturated_fat_g: ["pufa", "pufa g"], cholesterol_mg: ["chol", "chol mg"],
  total_carbohydrate_g: ["cho total", "cho total g", "cho total carbohydrate"],
  available_carbohydrate_g: ["cho avail", "cho avail g", "cho available"],
  total_sugars_g: ["total sugar", "total sugars", "total sugar g"],
  added_sugars_g: ["added sugar", "added sugar g"],
  fibre_g: ["fiber", "fiber g", "dietary fiber"], calcium_mg: ["ca", "ca mg"],
  iron_mg: ["fe", "fe mg"], magnesium_mg: ["mg", "mg mg"],
  phosphorus_mg: ["p", "p mg"], potassium_mg: ["k", "k mg"], sodium_mg: ["na", "na mg"],
  zinc_mg: ["zn", "zn mg"], copper_mg: ["cu", "cu mg"],
  manganese_ug: ["mn", "mn mcg", "mn ug"], iodine_ug: ["i", "i mcg", "i ug"],
  selenium_ug: ["se", "se mcg", "se ug"],
  vitamin_a_rae_ug: ["vita rae", "vita rae mcg", "vit a rae"],
  vitamin_a_re_ug: ["vita re", "vita re mcg", "vit a re"],
  thiamin_mg: ["thia", "thia mg", "vit b1"], riboflavin_mg: ["ribo", "ribo mg", "vit b2"],
  niacin_mg: ["niac", "niac mg", "vit b3"], vitamin_b6_mg: ["vitb6", "vit b6", "vit b6 mg"],
  folate_ug: ["folate mcg", "folate ug"],
  vitamin_b12_ug: ["vitb12", "vit b12", "vit b12 mcg", "vit b12 ug"],
  pantothenate_mg: ["panto", "panto mg"], biotin_ug: ["biot", "biot mcg", "biot ug"],
  vitamin_c_mg: ["vitc", "vit c", "vit c mg"], vitamin_d_ug: ["vitd", "vit d", "vit d mcg", "vit d ug"],
  vitamin_e_mg: ["vite", "vit e", "vit e mg"], phytate_mg: ["phytate", "phytate mg"],
};

export const IMPORT_FIELDS: ImportField[] = [
  {
    key: "food_code",
    label: "Food code",
    aliases: ["food code", "code", "foodcode", "item code", "mafoods code", "food item code"],
  },
  {
    key: "name",
    label: "Food name",
    aliases: ["name", "food name", "food", "food description", "description", "food item name"],
  },
  {
    key: "english_name",
    label: "English name",
    aliases: ["english name", "english"],
  },
  {
    key: "local_names",
    label: "Local names",
    aliases: ["local name", "local names", "chichewa", "local"],
  },
  {
    key: "food_group",
    label: "Food group",
    aliases: ["food group", "group", "foodgroup", "category", "food group code"],
  },
  {
    key: "preparation_state",
    label: "Preparation state",
    aliases: [
      "preparation",
      "preparation state",
      "prep",
      "state",
      "processing",
    ],
  },
  {
    key: "edible_portion_percent",
    label: "Edible portion %",
    aliases: ["edible portion", "edible portion %", "edible", "edible %"],
  },
  {
    key: "data_quality",
    label: "Data quality",
    aliases: ["data quality", "quality", "data type", "value type"],
  },
  {
    key: "source",
    label: "Source",
    aliases: ["source", "data source"],
  },
  {
    key: "source_url",
    label: "Source link",
    aliases: ["source url", "url", "link"],
  },
  {
    key: "reference",
    label: "Reference",
    aliases: ["reference", "citation", "table", "page", "reference code", "source reference"],
  },
  {
    key: "nutrient_origins",
    label: "Nutrient origins (JSON)",
    aliases: ["nutrient origins", "nutrient origins json", "value origins", "value origins json"],
  },
  {
    key: "year",
    label: "Year",
    aliases: ["year", "publication year"],
  },
  {
    key: "notes",
    label: "Notes",
    aliases: ["notes", "note", "comment", "comments"],
  },
  {
    key: "image_url",
    label: "Image link",
    aliases: ["image", "image url", "photo", "picture"],
  },
  ...NUTRIENTS.map((nutrient) => ({
    key: nutrient.key,
    label: `${nutrient.label} (${nutrient.unit})`,
    aliases: [
      nutrient.label.toLowerCase(),
      `${nutrient.label.toLowerCase()} ${nutrient.unit}`.toLowerCase(),
      `${nutrient.label.toLowerCase()} (${nutrient.unit})`.toLowerCase(),
      nutrient.key,
      nutrient.key.replace(/_(kcal|g|mg|ug)$/, ""),
      ...(MAFOODS_NUTRIENT_ALIASES[nutrient.key] ?? []),
    ],
  })),
];

const normalise = (text: unknown) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Split a published MFCT/MAFOODS food name into English title, local names,
 * and a short description. Names often end with parenthetical Chichewa labels
 * such as "Bread, wheat, white, commercial, (Buledi woyera)".
 */
export function parseMfctFoodName(rawName: string): {
  name: string;
  english_name: string | null;
  local_names: string | null;
  description: string | null;
} {
  const name = String(rawName ?? "").trim();
  if (!name) {
    return {
      name: "",
      english_name: null,
      local_names: null,
      description: null,
    };
  }
  const match = name.match(/^(.*?)\s*,?\s*\(([^)]+)\)\s*$/);
  if (!match) {
    return {
      name,
      english_name: name,
      local_names: null,
      description: `MFCT food record: ${name}.`,
    };
  }
  const english = match[1].replace(/,\s*$/, "").trim() || name;
  const local = match[2]
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" / ");
  return {
    name,
    english_name: english,
    local_names: local || null,
    description: local
      ? `${english}. Local name(s): ${local}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT).`
      : `${english}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT).`,
  };
}

/** Split CSV text into rows, honouring quoted fields and line breaks. */
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const source = String(text ?? "").replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += char;
    } else if (char === '"') inQuotes = true;
    else if (char === "," || char === ";" || char === "\t") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }

  row.push(field);
  rows.push(row);
  return rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ""));
}

const GROUP_HINTS: Array<[RegExp, (typeof FOOD_GROUPS)[number]["value"]]> = [
  [
    /cereal|staple|grain|root|tuber|flour|rice|maize|millet|sorghum|porridge|nsima|bread|pasta|cassava|potato/i,
    "staples",
  ],
  [/legume|bean|pea|nut|seed|pulse|groundnut|soya|soy/i, "legumes"],
  [
    /meat|fish|poultry|egg|milk|dairy|animal|insect|caterpillar|chicken|beef|goat|chambo|usipa/i,
    "animal",
  ],
  [
    /vegetable|leaf|leaves|tomato|onion|pumpkin|okra|cabbage|carrot|rape|mustard|eggplant/i,
    "vegetables",
  ],
  [/fruit|mango|banana|orange|papaya|guava|pawpaw|avocado|watermelon/i, "fruits"],
  [/fat|oil|butter|margarine|ghee/i, "fats"],
  [/drink|beverage|juice|tea|coffee|water|soda|beer|thobwa/i, "drinks"],
  [/baby|infant|complementary|weaning|porridge for child/i, "baby_foods"],
];

const LEGACY_GROUPS: Record<string, (typeof FOOD_GROUPS)[number]["value"]> = {
  fats_oils: "fats",
  beverages: "drinks",
  miscellaneous: "other",
  dairy: "animal",
  nuts_seeds: "legumes",
};

export function normaliseGroup(raw: string) {
  const text = normalise(raw);
  if (!text) return { value: "other" as const, guessed: true };
  const mafoodsCode = text.match(/\bmw0?([1-8])\b/);
  if (mafoodsCode) {
    const byCode: Record<string, (typeof FOOD_GROUPS)[number]["value"]> = {
      "1": "staples",
      "2": "legumes",
      "3": "animal",
      "4": "vegetables",
      "5": "fruits",
      "6": "fats",
      "7": "baby_foods",
      "8": "other",
    };
    return { value: byCode[mafoodsCode[1]], guessed: false };
  }
  const legacy = LEGACY_GROUPS[text.replace(/ /g, "_")];
  if (legacy) return { value: legacy, guessed: true };
  const direct = FOOD_GROUPS.find(
    (group) => normalise(group.value) === text || normalise(group.label) === text,
  );
  if (direct) return { value: direct.value, guessed: false };
  for (const [pattern, value] of GROUP_HINTS) {
    if (pattern.test(raw)) return { value, guessed: true };
  }
  return { value: "other" as const, guessed: true };
}

export function normalisePrep(raw: string) {
  const text = normalise(raw);
  if (!text) return "not_stated";
  const direct = PREPARATION_STATES.find(
    (state) => normalise(state.value) === text || normalise(state.label) === text,
  );
  if (direct) return direct.value;
  if (/raw|fresh/.test(text)) return "raw";
  if (/boil/.test(text)) return "boiled";
  if (/steam/.test(text)) return "steamed";
  if (/fry|fried/.test(text)) return "fried";
  if (/roast|grill|bake/.test(text)) return "roasted";
  if (/dry|dried/.test(text)) return "dried";
  if (/ferment/.test(text)) return "fermented";
  if (/recipe|dish|mixed|stew/.test(text)) return "recipe";
  if (/cook/.test(text)) return "cooked";
  return "not_stated";
}

export function normaliseQuality(raw: string, hasValues: boolean) {
  const text = normalise(raw);
  if (/mafoods|published table/.test(text)) return "mafoods_published";
  if (/analytic|analytical|measured/.test(text)) return "analytical";
  if (/recipe|calculated/.test(text)) return "recipe_calculated";
  if (/borrow|other database|imported/.test(text)) return "borrowed";
  if (/user|entered|local/.test(text)) return "user_entered";
  return hasValues ? "user_entered" : "awaiting_data";
}

function readNutrient(rawValue: string): {
  value: number | null;
  warning: string | null;
  qualifier?: NutrientQualifier;
} {
  const text = String(rawValue ?? "").trim();
  if (!text) return { value: null as number | null, warning: null as string | null };
  if (/^(tr|trace|tr\.)$/i.test(text)) {
    return {
      value: null,
      warning:
        "Trace value recorded in the source; left blank because it is not a zero.",
    };
  }
  if (/^[<>]/.test(text)) {
    return {
      value: null,
      warning: `Value "${text}" is a limit, not a measured amount; left blank.`,
    };
  }
  let numericText = text;
  let marker: NutrientQualifier["marker"] | undefined;
  const wrapped = text.match(/^(\[|\(|\{)\s*(.*?)\s*(\]|\)|\})(\*)?$/);
  if (wrapped) {
    numericText = wrapped[2];
    if (wrapped[1] === "[" && wrapped[3] === "]") marker = "uncertain";
    else if (wrapped[1] === "(" && wrapped[3] === ")") marker = "assumed";
    else if (wrapped[1] === "{" && wrapped[3] === "}" && wrapped[4] === "*") {
      marker = "quality_check";
    } else {
      return {
        value: null,
        warning: `Could not interpret source marker in "${text}"; left blank for review.`,
      };
    }
  }
  const cleaned = numericText.replace(/,/g, "").replace(/[^0-9.+-]/g, "");
  const value = numOrNull(cleaned);
  if (value === null) {
    return {
      value: null,
      warning: `Could not read "${text}" as a number; left blank for review.`,
    };
  }
  if (marker) {
    const descriptions = {
      uncertain: "The published table marks this value as uncertain.",
      assumed: "The published table marks this value as assumed.",
      quality_check:
        "The published table marks a proximate or ash quality-check issue for this value.",
    };
    return {
      value,
      warning: descriptions[marker],
      qualifier: { marker, raw_value: text },
    };
  }
  if (text.includes("*") || /[\[\](){}]/.test(text)) {
    return {
      value: null,
      warning: `Unrecognized source marker in "${text}"; left blank for review.`,
    };
  }
  return { value, warning: null };
}

function parseNutrientOrigins(raw: string, warnings: string[]) {
  const origins: Partial<Record<NutrientKey, NutrientOrigin>> = {};
  if (!raw) return origins;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    warnings.push("Nutrient origins must be a JSON object; no per-value origin was imported.");
    return origins;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    warnings.push("Nutrient origins must be a JSON object; no per-value origin was imported.");
    return origins;
  }
  const nutrientFields = IMPORT_FIELDS.filter((field) => NUTRIENT_KEYS.includes(field.key as NutrientKey));
  for (const [rawKey, rawOrigin] of Object.entries(parsed)) {
    const key = normalise(rawKey);
    const field = nutrientFields.find((candidate) =>
      [candidate.key, ...candidate.aliases].some((alias) => normalise(alias) === key),
    );
    if (!field) {
      warnings.push(`Unknown nutrient origin key "${rawKey}" was ignored.`);
      continue;
    }
    const originText = normalise(rawOrigin);
    if (["original", "malawi", "analytical", "malawi analytical", "black"].includes(originText)) {
      origins[field.key as NutrientKey] = "malawi_analytical";
    } else if (["borrowed", "factored", "matched", "blue"].includes(originText)) {
      origins[field.key as NutrientKey] = "borrowed";
    } else {
      warnings.push(`Unknown origin "${String(rawOrigin)}" for ${rawKey}; use original or borrowed.`);
    }
  }
  return origins;
}

export function mafoodsDatasetReview(rows: ImportPreviewRow[]) {
  const warnings: string[] = [];
  const coded = rows.filter((row) => /^MW0[1-8]_\d{4}$/i.test(row.record.food_code ?? ""));
  const uniqueCodes = new Set(coded.map((row) => row.record.food_code!.toUpperCase()));
  if (uniqueCodes.size !== coded.length) {
    warnings.push(`${coded.length - uniqueCodes.size} duplicate MAFOODS food code${coded.length - uniqueCodes.size === 1 ? "" : "s"} found.`);
  }
  if (rows.length !== 316) {
    warnings.push(`This file has ${rows.length} rows; the complete 2019 table contains 316 food records.`);
  }
  if (coded.length !== rows.length) {
    warnings.push(`${rows.length - coded.length} rows do not have a recognized MW group and four-digit food code.`);
  }
  const expected: Record<string, number> = {
    MW01: 70, MW02: 19, MW03: 69, MW04: 36,
    MW05: 25, MW06: 5, MW07: 84, MW08: 8,
  };
  if (coded.length === 316) {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const group = row.record.food_code!.slice(0, 4).toUpperCase();
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    for (const [group, count] of Object.entries(expected)) {
      if ((counts.get(group) ?? 0) !== count) {
        warnings.push(`${group} has ${counts.get(group) ?? 0} records; the publication lists ${count}.`);
      }
    }
  }
  return warnings;
}

/** Map one CSV to food records with per-row errors, warnings and duplicate flags. */
export function buildImportPreview(
  text: string,
  existingFoods: FoodRecord[] = [],
  meta: ImportMeta = {},
) {
  const table = parseCsv(text);
  if (table.length < 2) {
    return {
      headerMap: {} as Record<string, number>,
      unmapped: [] as Array<{ header: string; reason: string }>,
      rows: [] as ImportPreviewRow[],
      error: "The file needs a header row and at least one food row.",
      datasetWarnings: [] as string[],
    };
  }

  const headerRow = table[0].map((header) => String(header).trim());
  const headerMap: Record<string, number> = {};
  const unmapped: Array<{ header: string; reason: string }> = [];
  const normalisedFields = IMPORT_FIELDS.map((field) => ({
    ...field,
    norm: [field.key, ...field.aliases].map(normalise),
  }));

  headerRow.forEach((header, index) => {
    const normalised = normalise(header);
    if (!normalised) return;
    const field = normalisedFields.find((item) => item.norm.includes(normalised));
    if (field && headerMap[field.key] === undefined) headerMap[field.key] = index;
    else if (field) unmapped.push({ header, reason: `second column for ${field.label}` });
    else unmapped.push({ header, reason: "no matching field" });
  });

  if (headerMap.name === undefined) {
    return {
      headerMap,
      unmapped,
      rows: [] as ImportPreviewRow[],
      error: "No food-name column found in the header row.",
      datasetWarnings: [] as string[],
    };
  }

  const existingCodes = new Map<string, FoodRecord>();
  const existingNames = new Map<string, FoodRecord>();
  for (const food of existingFoods) {
    if (food.food_code) {
      existingCodes.set(String(food.food_code).trim().toLowerCase(), food);
    }
    existingNames.set(
      `${normalise(food.name)}|${food.preparation_state ?? ""}`,
      food,
    );
  }

  const seenCodes = new Map<string, { name: string }>();
  const seenNames = new Map<string, { name: string }>();

  const rows = table.slice(1).map((cells, index): ImportPreviewRow => {
    const get = (key: string) =>
      headerMap[key] === undefined
        ? ""
        : String(cells[headerMap[key]] ?? "").trim();

    const errors: string[] = [];
    const warnings: string[] = [];

    const name = get("name");
    if (!name) errors.push("Food name is empty.");
    const parsedName = parseMfctFoodName(name);
    const englishName =
      get("english_name") || parsedName.english_name || undefined;
    const localNames =
      get("local_names") || parsedName.local_names || undefined;

    const group = normaliseGroup(get("food_group"));
    if (group.guessed && get("food_group")) {
      warnings.push(
        `Food group "${get("food_group")}" mapped to ${group.value}; check it.`,
      );
    }
    if (!get("food_group")) {
      warnings.push("No food group given; placed under miscellaneous.");
    }

    const prep = normalisePrep(get("preparation_state"));
    const values: Partial<Record<NutrientKey, number | null>> = {};
    const qualifiers: Partial<Record<NutrientKey, NutrientQualifier>> = {};
    let recorded = 0;
    let markedValues = 0;
    for (const key of NUTRIENT_KEYS) {
      const { value, warning, qualifier } = readNutrient(get(key));
      values[key] = value;
      if (value !== null) recorded += 1;
      if (qualifier) {
        qualifiers[key] = qualifier;
        markedValues += 1;
      }
      if (warning) warnings.push(`${key}: ${warning}`);
    }
    // The 2019 table's "CHO avail" is the application's canonical carb_g
    // value; retain both names because older saved records use carb_g.
    if (values.available_carbohydrate_g !== undefined) {
      values.carb_g = values.available_carbohydrate_g;
      if (qualifiers.available_carbohydrate_g) {
        qualifiers.carb_g = qualifiers.available_carbohydrate_g;
      }
    }
    const origins = parseNutrientOrigins(get("nutrient_origins"), warnings);
    if (origins.available_carbohydrate_g) {
      origins.carb_g = origins.available_carbohydrate_g;
    }
    const borrowedValues = Object.values(origins).filter((origin) => origin === "borrowed").length;
    if (meta.provenance === "mafoods_2019" && recorded && !get("nutrient_origins")) {
      warnings.push("Per-nutrient source (original Malawi analysis or borrowed value) was not supplied.");
    } else if (meta.provenance === "mafoods_2019") {
      const missingOrigins = Object.entries(values).filter(
        ([key, value]) => value !== null && value !== undefined && !origins[key as NutrientKey],
      ).length;
      if (missingOrigins) {
        warnings.push(`${missingOrigins} recorded nutrient value${missingOrigins === 1 ? " has" : "s have"} no per-value source marker.`);
      }
    }
    if (!recorded) {
      warnings.push(
        "No nutrient values in this row; the record will be marked as awaiting data.",
      );
    }

    const code = get("food_code");
    let originIncomplete = false;
    if (meta.provenance === "mafoods_2019") {
      if (!/^MW0[1-8]_\d{4}$/i.test(code)) {
        errors.push("MAFOODS records require a code in the format MW01_0001.");
      } else {
        const codeGroup = normaliseGroup(code.slice(0, 4));
        if (get("food_group") && codeGroup.value !== group.value) {
          errors.push(`Food group ${get("food_group")} conflicts with code ${code.slice(0, 4)}.`);
        }
      }
      if (!get("reference")) {
        errors.push("MAFOODS records require their printed reference code.");
      }
      originIncomplete = recorded > 0 && Object.entries(values).some(
        ([key, value]) => value !== null && value !== undefined && !origins[key as NutrientKey],
      );
      if (prep === "not_stated") {
        warnings.push("Preparation state is not a separate field; retain it in the published food description if it is part of the name.");
      }
    }
    const codeKey = code.trim().toLowerCase();
    const nameKey = `${normalise(name)}|${prep}`;
    let duplicateOf: string | null = null;
    let duplicateReason: string | null = null;

    if (codeKey && existingCodes.has(codeKey)) {
      duplicateOf = existingCodes.get(codeKey)?.name ?? null;
      duplicateReason = "Food code already in the database";
    } else if (existingNames.has(nameKey)) {
      duplicateOf = existingNames.get(nameKey)?.name ?? null;
      duplicateReason = "Same name and preparation state already in the database";
    } else if (codeKey && seenCodes.has(codeKey)) {
      duplicateOf = seenCodes.get(codeKey)?.name ?? null;
      duplicateReason = "Same food code appears earlier in this file";
    } else if (seenNames.has(nameKey)) {
      duplicateOf = seenNames.get(nameKey)?.name ?? null;
      duplicateReason =
        "Same name and preparation state appears earlier in this file";
    }

    if (codeKey) seenCodes.set(codeKey, { name });
    seenNames.set(nameKey, { name });

    const qualityInput = get("data_quality");
    const quality =
      meta.provenance === "mafoods_2019" &&
      (!qualityInput || normaliseQuality(qualityInput, recorded > 0) === "mafoods_published")
        ? "mafoods_published"
        : normaliseQuality(qualityInput, recorded > 0);
    const year = numOrNull(get("year"));
    if (get("year") && year === null) {
      warnings.push(`Could not read year "${get("year")}".`);
    }

    const record = {
      id: `import-${index + 1}`,
      name,
      food_code: code || undefined,
      english_name: englishName,
      local_names: localNames,
      description:
        parsedName.description ||
        (meta.provenance === "mafoods_2019"
          ? `Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT).`
          : undefined),
      food_group: group.value,
      preparation_state: prep,
      edible_portion_percent: numOrNull(get("edible_portion_percent")),
      data_quality: quality,
      source:
        get("source") ||
        meta.source ||
        (meta.provenance === "mafoods_2019"
          ? "Malawian Food Composition Table 2019 (MAFOODS)"
          : undefined),
      source_url:
        get("source_url") ||
        meta.source_url ||
        (meta.provenance === "mafoods_2019"
          ? "https://mafoods.luanar.ac.mw/composition-table"
          : undefined),
      reference: get("reference") || undefined,
      year: year ?? (meta.provenance === "mafoods_2019" ? 2019 : undefined),
      notes: get("notes") || undefined,
      nutrient_qualifiers: qualifiers,
      nutrient_origins: origins,
      image_url: get("image_url") || undefined,
      dataset_edition:
        meta.edition ||
        (meta.provenance === "mafoods_2019"
          ? "MAFOODS 1st edition, 2019"
          : undefined),
      dataset_version:
        meta.version ||
        (meta.provenance === "mafoods_2019"
          ? "July 2019 publication"
          : undefined),
      provenance: meta.provenance || "mafoods_2019",
      verified:
        !!meta.markVerified &&
        !errors.length &&
        recorded > 0 &&
        !originIncomplete,
      verified_by:
        meta.markVerified && !errors.length && recorded > 0 && !originIncomplete
          ? meta.verifiedBy
          : undefined,
      revision: 1,
      ...values,
    } satisfies FoodRecord;

    return {
      line: index + 2,
      record,
      errors,
      warnings,
      duplicateOf,
      duplicateReason,
      quality,
      markedValues,
      borrowedValues,
    };
  });

  return {
    headerMap,
    unmapped,
    rows,
    error: null as string | null,
    datasetWarnings:
      meta.provenance === "mafoods_2019" ? mafoodsDatasetReview(rows) : [],
  };
}

export function importSummary(rows: ImportPreviewRow[] = []) {
  return {
    total: rows.length,
    ready: rows.filter((row) => !row.errors.length && !row.duplicateOf).length,
    duplicates: rows.filter((row) => !!row.duplicateOf).length,
    errors: rows.filter((row) => row.errors.length).length,
  };
}

const LEGACY_CSV_TEMPLATE_HEADERS = [
  "Food code",
  "Food name",
  "English name",
  "Local names",
  "Food group",
  "Preparation state",
  "Edible portion %",
  "Data quality",
  "Energy (kcal)",
  "Protein (g)",
  "Carbohydrate (g)",
  "Fat (g)",
  "Fibre (g)",
  "Vitamin A (µg)",
  "Vitamin C (mg)",
  "Thiamin (mg)",
  "Riboflavin (mg)",
  "Niacin (mg)",
  "Folate (µg)",
  "Vitamin B12 (µg)",
  "Calcium (mg)",
  "Iron (mg)",
  "Zinc (mg)",
  "Magnesium (mg)",
  "Potassium (mg)",
  "Phosphorus (mg)",
  "Sodium (mg)",
  "Source",
  "Reference",
  "Year",
  "Notes",
].join(",");

export const DATA_QUALITY_OPTIONS = DATA_QUALITY;

export const MAFOODS_TEMPLATE_HEADERS = [
  "Food code", "Food name", "English name", "Local names", "Food group",
  "Preparation state", "Data quality", "Nutrient origins (JSON)",
  "Moisture (g)", "Energy (kcal)", "Energy (kJ)", "Nitrogen (g)",
  "Protein (g)", "Fat (g)", "SAFA (g)", "MUFA (g)", "PUFA (g)",
  "Cholesterol (mg)", "CHO total (g)", "CHO avail (g)", "Total sugars (g)",
  "Added sugars (g)", "Fibre (g)", "Starch (g)", "Ash (g)",
  "Calcium (mg)", "Iron (mg)", "Magnesium (mg)", "Phosphorus (mg)",
  "Potassium (mg)", "Sodium (mg)", "Zinc (mg)", "Copper (mg)",
  "Manganese (mcg)", "Iodine (mcg)", "Selenium (mcg)",
  "Vitamin A RAE (mcg)", "Vitamin A RE (mcg)", "Thiamin (mg)",
  "Riboflavin (mg)", "Niacin (mg)", "Vitamin B6 (mg)", "Folate (mcg)",
  "Vitamin B12 (mcg)", "Pantothenate (mg)", "Biotin (mcg)",
  "Vitamin C (mg)", "Vitamin D (mcg)", "Vitamin E (mg)", "Phytate (mg)",
  "Source", "Reference", "Year", "Notes",
].join(",");

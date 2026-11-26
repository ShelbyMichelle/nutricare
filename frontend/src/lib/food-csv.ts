// CSV parsing and validation for authorised food-dataset imports.
// The file is parsed in the browser, previewed row by row, and only written after
// an administrator confirms. Nothing is estimated: unreadable or qualified values
// are reported, not filled in.

import {
  DATA_QUALITY,
  FOOD_GROUPS,
  NUTRIENTS,
  NUTRIENT_KEYS,
  PREPARATION_STATES,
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
};

function numOrNull(raw: string | number | null | undefined) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const value = Number(String(raw).replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

export const IMPORT_FIELDS: ImportField[] = [
  {
    key: "food_code",
    label: "Food code",
    aliases: ["food code", "code", "foodcode", "item code", "mafoods code"],
  },
  {
    key: "name",
    label: "Food name",
    aliases: ["name", "food name", "food", "food description", "description"],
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
    aliases: ["food group", "group", "foodgroup", "category"],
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
    aliases: ["reference", "citation", "table", "page"],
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
    ],
  })),
];

const normalise = (text: unknown) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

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
  if (/analytic|analytical|measured/.test(text)) return "analytical";
  if (/recipe|calculated/.test(text)) return "recipe_calculated";
  if (/borrow|other database|imported/.test(text)) return "borrowed";
  if (/user|entered|local/.test(text)) return "user_entered";
  return hasValues ? "user_entered" : "awaiting_data";
}

function readNutrient(rawValue: string) {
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
  const cleaned = text.replace(/,/g, "").replace(/[^0-9.+-]/g, "");
  const value = numOrNull(cleaned);
  if (value === null) {
    return {
      value: null,
      warning: `Could not read "${text}" as a number; left blank for review.`,
    };
  }
  return { value, warning: null };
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
    let recorded = 0;
    for (const key of NUTRIENT_KEYS) {
      const { value, warning } = readNutrient(get(key));
      values[key] = value;
      if (value !== null) recorded += 1;
      if (warning) warnings.push(`${key}: ${warning}`);
    }
    if (!recorded) {
      warnings.push(
        "No nutrient values in this row; the record will be marked as awaiting data.",
      );
    }

    const code = get("food_code");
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

    const quality = normaliseQuality(get("data_quality"), recorded > 0);
    const year = numOrNull(get("year"));
    if (get("year") && year === null) {
      warnings.push(`Could not read year "${get("year")}".`);
    }

    const record = {
      id: `import-${index + 1}`,
      name,
      food_code: code || undefined,
      english_name: get("english_name") || undefined,
      local_names: get("local_names") || undefined,
      food_group: group.value,
      preparation_state: prep,
      edible_portion_percent: numOrNull(get("edible_portion_percent")),
      data_quality: quality,
      source: get("source") || meta.source || undefined,
      source_url: get("source_url") || meta.source_url || undefined,
      reference: get("reference") || undefined,
      year: year ?? undefined,
      notes: get("notes") || undefined,
      image_url: get("image_url") || undefined,
      dataset_edition: meta.edition || undefined,
      dataset_version: meta.version || undefined,
      provenance: meta.provenance || "mafoods_2019",
      verified: !!meta.markVerified && !errors.length,
      verified_by: meta.markVerified ? meta.verifiedBy : undefined,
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
    };
  });

  return { headerMap, unmapped, rows, error: null as string | null };
}

export function importSummary(rows: ImportPreviewRow[] = []) {
  return {
    total: rows.length,
    ready: rows.filter((row) => !row.errors.length && !row.duplicateOf).length,
    duplicates: rows.filter((row) => !!row.duplicateOf).length,
    errors: rows.filter((row) => row.errors.length).length,
  };
}

export const CSV_TEMPLATE_HEADERS = [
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

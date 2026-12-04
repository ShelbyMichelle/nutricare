import type {
  PathwayDayTemplate,
  PathwayFlags,
  PathwayFoodGroupRules,
  PathwayNutrientCap,
} from "@/lib/schema";

const DEFAULT_DAY: PathwayDayTemplate = {
  day: 1,
  slots: [
    {
      slot: "breakfast",
      energy: 0.25,
      roles: [
        { group: "staples", share: 0.7 },
        { group: "protein", share: 0.3 },
      ],
    },
    {
      slot: "snack",
      energy: 0.1,
      roles: [
        { group: "fruit", share: 0.65 },
        { group: "protein", share: 0.35 },
      ],
    },
    {
      slot: "lunch",
      energy: 0.35,
      roles: [
        { group: "staples", share: 0.55 },
        { group: "protein", share: 0.3 },
        { group: "vegetables", share: 0.15 },
      ],
    },
    {
      slot: "dinner",
      energy: 0.3,
      roles: [
        { group: "staples", share: 0.55 },
        { group: "protein", share: 0.3 },
        { group: "vegetables", share: 0.15 },
      ],
    },
  ],
};

function days(count: number, template: PathwayDayTemplate = DEFAULT_DAY): PathwayDayTemplate[] {
  return Array.from({ length: count }, (_, index) => ({
    ...template,
    day: index + 1,
    slots: template.slots.map((slot) => ({
      ...slot,
      roles: slot.roles?.map((role) => ({ ...role })),
    })),
  }));
}

export type PathwaySeed = {
  id: string;
  module_key: string;
  name: string;
  description: string;
  day_count: number;
  day_templates: PathwayDayTemplate[];
  food_group_rules: PathwayFoodGroupRules;
  nutrient_caps: Record<string, PathwayNutrientCap>;
  flags: PathwayFlags;
  notes: string;
};

/** Starter pathways keyed to clinical module keys — editable via admin CRUD. */
export const CONDITION_PATHWAY_SEEDS: PathwaySeed[] = [
  {
    id: "pathway-seed-diabetes",
    module_key: "diabetes",
    name: "Diabetes — balanced carbohydrate pattern",
    description:
      "Emphasise fibre-rich staples and legumes; keep added fats moderate across the day.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["staples", "vegetables"],
      prefer: ["legumes", "vegetables", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      fibre_g: { min: 25 },
      sodium_mg: { max: 2300 },
    },
    flags: { low_sodium: true },
    notes: "Starter template. Align caps with the clinic guideline in use.",
  },
  {
    id: "pathway-seed-hypertension",
    module_key: "hypertension",
    name: "Hypertension — lower sodium pattern",
    description: "Prefer vegetables, fruits and legumes; hard-cap sodium.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["vegetables", "fruits"],
      prefer: ["vegetables", "fruits", "legumes"],
      avoid: [],
    },
    nutrient_caps: {
      sodium_mg: { max: 2000 },
      potassium_mg: { min: 3500 },
    },
    flags: { low_sodium: true },
    notes: "Confirm potassium targets against renal status before use.",
  },
  {
    id: "pathway-seed-renal",
    module_key: "renal",
    name: "Renal — moderated protein and minerals",
    description:
      "Cautious protein and mineral ceilings for outpatient counselling; individualise with labs.",
    day_count: 2,
    day_templates: days(2),
    food_group_rules: {
      required: ["staples", "vegetables"],
      prefer: ["staples", "vegetables", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      protein_g: { max: 60 },
      potassium_mg: { max: 2500 },
      sodium_mg: { max: 2000 },
      phosphorus_mg: { max: 1000 },
    },
    flags: { low_sodium: true },
    notes: "Hard caps are illustrative starters — replace with clinic protocol values.",
  },
  {
    id: "pathway-seed-cardiovascular",
    module_key: "cardiovascular",
    name: "Cardiovascular — heart-healthy pattern",
    description: "Vegetables, legumes and controlled sodium across several days.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["vegetables"],
      prefer: ["vegetables", "legumes", "fruits", "staples"],
      avoid: [],
    },
    nutrient_caps: {
      sodium_mg: { max: 2000 },
      fibre_g: { min: 25 },
    },
    flags: { low_sodium: true },
    notes: "Starter CVD pathway.",
  },
  {
    id: "pathway-seed-hiv",
    module_key: "hiv",
    name: "HIV — higher energy and protein support",
    description: "Support energy and protein density with staple–protein meals.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["staples", "protein"],
      prefer: ["staples", "animal", "legumes"],
      avoid: [],
    },
    nutrient_caps: {
      energy_kcal: { min: 2000 },
      protein_g: { min: 70 },
    },
    flags: { high_energy: true },
    notes: "Adjust for opportunistic infection and GI tolerance.",
  },
  {
    id: "pathway-seed-liver",
    module_key: "liver",
    name: "Liver — adequate protein, moderated sodium",
    description: "Maintain protein while limiting sodium.",
    day_count: 2,
    day_templates: days(2),
    food_group_rules: {
      required: ["protein", "vegetables"],
      prefer: ["legumes", "vegetables", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      protein_g: { min: 60, max: 100 },
      sodium_mg: { max: 2000 },
    },
    flags: { low_sodium: true },
    notes: "Escalate to treating team for decompensated disease.",
  },
  {
    id: "pathway-seed-cancer",
    module_key: "cancer",
    name: "Cancer — soft, energy-dense support",
    description: "Favour soft textures and energy density during treatment.",
    day_count: 2,
    day_templates: days(2),
    food_group_rules: {
      required: ["staples", "protein"],
      prefer: ["staples", "animal", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      energy_kcal: { min: 1800 },
      protein_g: { min: 70 },
    },
    flags: { soft_texture: true, high_energy: true },
    notes: "Texture and tolerance must be reviewed clinically.",
  },
  {
    id: "pathway-seed-burns",
    module_key: "burns",
    name: "Burns — high energy and protein",
    description: "Aggressive energy and protein floors for recovery counselling.",
    day_count: 2,
    day_templates: days(2),
    food_group_rules: {
      required: ["staples", "protein"],
      prefer: ["animal", "legumes", "staples"],
      avoid: [],
    },
    nutrient_caps: {
      energy_kcal: { min: 2500 },
      protein_g: { min: 100 },
    },
    flags: { high_energy: true },
    notes: "Use only under specialist burns nutrition guidance.",
  },
  {
    id: "pathway-seed-paediatrics",
    module_key: "paediatrics",
    name: "Paediatrics — age-appropriate starter",
    description:
      "Multi-day skeleton only. Do not auto-generate paediatric portions without the treating team.",
    day_count: 2,
    day_templates: days(2),
    food_group_rules: {
      required: ["staples", "protein"],
      prefer: ["staples", "legumes", "vegetables", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      sodium_mg: { max: 1500 },
    },
    flags: {},
    notes: "Generator remains blocked for paediatric purpose; pathway is for structured manual plans.",
  },
  {
    id: "pathway-seed-maternal",
    module_key: "maternal",
    name: "Maternal — pregnancy / lactation support",
    description: "Emphasise iron- and calcium-supporting groups with multi-day variety.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["staples", "protein", "vegetables"],
      prefer: ["legumes", "vegetables", "fruits", "animal"],
      avoid: [],
    },
    nutrient_caps: {
      iron_mg: { min: 27 },
      calcium_mg: { min: 1000 },
      energy_kcal: { min: 2200 },
    },
    flags: { high_energy: true },
    notes: "Confirm trimester-specific targets with clinic protocol.",
  },
  {
    id: "pathway-seed-sports",
    module_key: "sports",
    name: "Sports — training fuel pattern",
    description:
      "Higher energy with staple–protein emphasis; plan snacks around pre- and post-session timing.",
    day_count: 3,
    day_templates: days(3),
    food_group_rules: {
      required: ["staples", "protein"],
      prefer: ["staples", "animal", "legumes", "fruits"],
      avoid: [],
    },
    nutrient_caps: {
      energy_kcal: { min: 2500 },
      protein_g: { min: 90 },
    },
    flags: { high_energy: true },
    notes:
      "Tune for sport, session load and body composition goals. Prefer local staples (nsima, rice, sweet potato) with beans, eggs, fish or meat, and fruit around training. Schedule a carbohydrate-rich meal or snack 1–3 hours before sessions and a protein-containing recovery meal after. Rest days may need less energy than hard training days. Admins with an already-seeded pathway table should edit this pathway in /admin/pathways if notes look outdated.",
  },
];

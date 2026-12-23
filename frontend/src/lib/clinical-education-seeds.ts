export type ClinicalEducationSeed = {
  id: string;
  title: string;
  audience: string;
  category: string;
  /** Space-separated condition keys used for filtering (e.g. "diabetes"). */
  condition: string;
  summary: string;
  body: string;
  references: string;
  status: string;
  reviewed_by: string;
  review_date: string;
};

const REVIEW = {
  status: "published",
  reviewed_by: "OfficialCare clinical content",
  review_date: "2026-05-01",
  audience: "patient",
} as const;

/**
 * Patient-facing education for clinical conditions (not sports).
 * Sports articles remain in sports-education-seeds.ts and the sports section.
 */
export const CLINICAL_EDUCATION_SEEDS: ClinicalEducationSeed[] = [
  {
    id: "edu-seed-diabetes-carbs",
    title: "Understanding carbohydrate foods",
    category: "Diabetes",
    condition: "diabetes",
    summary:
      "Learn which everyday Malawi foods contain carbohydrate and how meal pattern affects blood glucose.",
    body: `Carbohydrate foods raise blood glucose. Knowing which foods contain them helps you follow the meal pattern your dietitian sets.

**Common carbohydrate foods**
- Staples: nsima, rice, bread, sweet potato, cassava, Irish potato
- Fruits: banana, mango, papaya, orange
- Sweet drinks and sugar added to tea

**Practical tips**
- Keep portions similar from day to day unless your clinician changes the plan
- Pair a staple with beans, fish, eggs or meat and vegetables when you can
- Do not stop diabetes medicines because of food changes — ask the treating team

This is general education. Your personal targets come from your care plan.`,
    references: "ADA Standards of Care; WHO diabetes education principles.",
    ...REVIEW,
  },
  {
    id: "edu-seed-diabetes-labels",
    title: "Reading a food label",
    category: "Diabetes",
    condition: "diabetes",
    summary:
      "How to check packaged foods for sugars, portion size and ingredients.",
    body: `When you buy packaged foods, the label can help you choose wisely.

**Look for**
- Serving size — how much the numbers refer to
- Total carbohydrate and sugars
- Ingredients list — sugar, syrup and maltodextrin near the top mean the product is sweet

**At the market**
- Fresh staples, beans, vegetables and fruit often have no label; use your meal plan portions instead
- Ask your dietitian before using “diabetic” branded products

Bring confusing labels to your next visit.`,
    references: "General nutrition labelling education adapted for clinic counselling.",
    ...REVIEW,
  },
  {
    id: "edu-seed-hypertension-sodium",
    title: "Where sodium hides",
    category: "Hypertension",
    condition: "hypertension",
    summary:
      "Salt, stock cubes and processed seasonings raise sodium — and blood pressure risk.",
    body: `Most sodium comes from salt added in cooking, at the table, and from seasoning cubes, sauces and tinned foods.

**Practical swaps**
- Taste food before adding salt
- Use onion, garlic, lemon, tomato and local herbs for flavour
- Limit stock cubes and salty snacks if your care plan asks you to

Do not change blood pressure medicines yourself. Report very high readings, chest pain or severe headache urgently.`,
    references: "WHO sodium reduction guidance; NICE hypertension counselling themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-hypertension-seasoning",
    title: "Seasoning with herbs and local spices",
    category: "Hypertension",
    condition: "hypertension",
    summary:
      "Flavour meals without relying on salt and stock cubes.",
    body: `You can keep meals tasty while reducing salt.

**Ideas**
- Cook with onion, tomato, green leafy vegetables and lemon
- Try ginger, garlic and dried herbs if available
- Reduce stock cubes gradually so the change feels manageable

Follow the salt and fluid advice on your written care plan.`,
    references: "WHO healthy diet messaging adapted for Malawi households.",
    ...REVIEW,
  },
  {
    id: "edu-seed-renal-protein",
    title: "Protein foods in kidney care",
    category: "Kidney care",
    condition: "renal",
    summary:
      "Protein needs in chronic kidney disease are individual — follow your nephrology team's targets.",
    body: `Protein foods include beans, groundnuts, eggs, fish, chicken, meat and milk. In kidney disease the right amount is personal.

**Important**
- Your nephrology team sets protein, potassium, phosphate and fluid targets
- OfficialCare does not calculate renal restrictions automatically
- Bring lab results and the written plan to every dietetic visit

Ask before starting any supplement or binder.`,
    references: "KDIGO nutrition counselling themes; clinic protocol takes priority.",
    ...REVIEW,
  },
  {
    id: "edu-seed-renal-fluid",
    title: "Fluid allowance",
    category: "Kidney care",
    condition: "renal",
    summary:
      "If you have a fluid limit, count drinks and watery foods as advised by your team.",
    body: `Some people with kidney disease are given a daily fluid allowance.

**Practical habits**
- Measure drinks with the same cup when possible
- Remember soup, watery relish and ice may count toward the allowance
- Spread fluids across the day if advised

Targets come only from your treating team — not from this app.`,
    references: "KDIGO patient education themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-cvd-oils",
    title: "Choosing cooking oils",
    category: "Heart health",
    condition: "cardiovascular",
    summary:
      "Prefer less frying and choose oils as advised in your care plan.",
    body: `Heart-friendly eating focuses on less fried food and a better overall pattern.

**Practical tips**
- Reduce deep-fried snacks and street fries when possible
- Use modest oil for cooking rather than reheating the same oil many times
- Include beans, vegetables and whole staples for fibre

Report chest pain at rest or on exertion urgently. Do not stop prescribed medicines.`,
    references: "WHO cardiovascular risk reduction diet messages.",
    ...REVIEW,
  },
  {
    id: "edu-seed-cvd-fibre",
    title: "Fibre from local foods",
    category: "Heart health",
    condition: "cardiovascular",
    summary:
      "Beans, vegetables and less-refined staples support heart-healthy eating.",
    body: `Fibre-rich local foods include beans, pigeon peas, green leafy vegetables, fruit and less-refined maize products when available.

**Meal ideas**
- Nsima with beans and greens
- Rice with vegetables and fish or soya pieces
- Fruit as a snack instead of sweet packaged biscuits

Your dietitian sets personal energy and fat goals.`,
    references: "WHO healthy diet guidance adapted for Malawi staples.",
    ...REVIEW,
  },
  {
    id: "edu-seed-hiv-budget",
    title: "Eating well with a small budget",
    category: "HIV nutrition",
    condition: "hiv",
    summary:
      "Affordable meal ideas that support weight and strength during HIV care.",
    body: `Good nutrition supports strength and recovery. Cost does not have to block every meal.

**Budget ideas**
- Staple + beans or groundnut relish + green leafy vegetables
- Eggs, small dried fish or soya pieces when fresh meat is costly
- Seasonal fruit when available

**Safety**
- Do not stop antiretroviral therapy
- Report rapid weight loss, fever or persistent diarrhoea to the clinical team

Follow any food-timing advice your prescriber gave for medicines.`,
    references: "WHO HIV nutrition counselling themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-hiv-appetite",
    title: "Managing a poor appetite",
    category: "HIV nutrition",
    condition: "hiv",
    summary:
      "Small frequent meals and soft foods can help when appetite is low.",
    body: `When appetite is poor, eating a little more often often works better than large plates.

**Try**
- Soft staples, soups and nourishing drinks between meals
- Favourite flavours and foods that are easy to chew
- Sitting up and eating slowly

Seek clinical review for thrush, swallowing pain or ongoing weight loss.`,
    references: "WHO supportive nutrition counselling for illness.",
    ...REVIEW,
  },
  {
    id: "edu-seed-liver-meals",
    title: "Small frequent meals",
    category: "Liver care",
    condition: "liver",
    summary:
      "Eating regularly can be easier on the liver than long overnight fasts.",
    body: `Many people with liver disease feel better with smaller meals spread through the day.

**Practical pattern**
- Aim for regular meals and a bedtime snack if your clinician recommends it
- Include a protein food when your team allows it
- Follow any salt or fluid limits written in your plan

Confusion, drowsiness, vomiting blood or black stools need emergency care.`,
    references: "ESPEN / NICE liver nutrition counselling themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-cancer-appetite",
    title: "Eating on low-appetite days",
    category: "Cancer care",
    condition: "cancer",
    summary:
      "Energy-dense snacks and soft foods for treatment days with poor appetite.",
    body: `Treatment can change taste, appetite and energy.

**On difficult days**
- Choose soft, familiar foods in small amounts more often
- Keep easy snacks nearby (groundnut paste on bread, yoghurt, banana, fortified porridge if advised)
- Sip fluids even if solid food is hard

Check every supplement with the oncology team before use.`,
    references: "ASPEN oncology nutrition education themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-burns-protein",
    title: "Protein at every meal",
    category: "Burns care",
    condition: "burns",
    summary:
      "Healing after burns needs enough protein — follow ward targets.",
    body: `Burns raise protein and energy needs. Your ward team sets the targets.

**At meals**
- Include beans, eggs, fish, meat, milk or soya if allowed
- Use nourishing drinks between meals when advised
- Practise food safety on the ward

Fluid resuscitation formulas are medical orders — not dietetic calculations in this app.`,
    references: "ASPEN burns nutrition education themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-paeds-complementary",
    title: "Complementary feeding from 6 months",
    category: "Child nutrition",
    condition: "paediatrics",
    summary:
      "Starting soft family foods from about 6 months while continuing breast milk.",
    body: `From about 6 months, babies need soft complementary foods in addition to breast milk.

**Practical tips**
- Offer soft porridge, mashed vegetables, beans and fruit
- Feed patiently and responsively — do not force
- Keep hands, cups and utensils clean

Any child with oedema, or who is not feeding, needs same-day clinical review.`,
    references: "WHO infant and young child feeding guidance.",
    ...REVIEW,
  },
  {
    id: "edu-seed-paeds-growth",
    title: "Growth monitoring",
    category: "Child nutrition",
    condition: "paediatrics",
    summary:
      "Why regular weight and length checks matter — and what they do not diagnose alone.",
    body: `Growth charts help the care team see how a child is progressing.

**What caregivers can do**
- Keep antenatal and under-five cards for visits
- Share feeding difficulties and recent illness
- Ask the clinician to explain the plotted points

Z-scores support clinical judgment; they are not a diagnosis by themselves.`,
    references: "WHO growth standards counselling messages.",
    ...REVIEW,
  },
  {
    id: "edu-seed-maternal-pregnancy",
    title: "Eating well in pregnancy",
    category: "Maternal nutrition",
    condition: "maternal",
    summary:
      "Regular meals, iron-rich foods and antenatal supplements as provided by ANC.",
    body: `Pregnancy increases nutrient needs. Antenatal care guides supplements and follow-up.

**Everyday habits**
- Eat regular meals with staple, beans or animal foods, and vegetables or fruit
- Take iron and folate exactly as antenatal care provides them
- Rest and drink clean water

Reduced fetal movement, bleeding, severe headache or swelling need urgent antenatal referral.`,
    references: "WHO antenatal nutrition counselling themes.",
    ...REVIEW,
  },
  {
    id: "edu-seed-maternal-iron",
    title: "Iron-rich local foods",
    category: "Maternal nutrition",
    condition: "maternal",
    summary:
      "Local foods that support iron intake alongside prescribed supplements.",
    body: `Iron-rich foods include liver (when safe and advised), lean meat, fish, beans, green leafy vegetables and fortified staples when available.

**Tips**
- Pair plant iron foods with vitamin C sources such as tomato or citrus when possible
- Continue prescribed antenatal iron — food alone is often not enough
- Do not start extra supplements unless antenatal care agrees`,
    references: "WHO maternal nutrition education themes.",
    ...REVIEW,
  },
];

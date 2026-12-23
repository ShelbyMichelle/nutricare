export type SportsEducationSeed = {
  id: string;
  title: string;
  audience: string;
  category: string;
  condition: string;
  summary: string;
  body: string;
  references: string;
  status: string;
  reviewed_by: string;
  review_date: string;
};

export const SPORTS_EDUCATION_SEEDS: SportsEducationSeed[] = [
  {
    id: "edu-seed-sports-fuelling-before",
    title: "Fuelling before training",
    audience: "patient",
    category: "Sports nutrition",
    condition: "sports athlete training",
    summary:
      "Simple meal timing ideas so you arrive at training with energy, not an empty stomach or a heavy gut.",
    body: `A light meal or snack with staple carbohydrate 1–3 hours before training helps many athletes feel stronger through the session.

**Practical ideas (Malawi foods)**
- Thick porridge (phala) with a little sugar or groundnut flour
- Nsima or rice with beans leftover from an earlier meal
- Banana or mango with a small piece of bread
- Sweet potato with a cup of milk or yoghurt if available

**Keep it simple**
- Practise the same foods in training that you plan to use on match day.
- If you feel full or get stomach cramps, eat earlier or choose a smaller portion.
- Your dietitian sets your personal energy target — this page is general guidance only.`,
    references:
      "Academy of Nutrition and Dietetics / ACSM nutrition and athletic performance position (2016). Local counselling adapted for staple-based meals.",
    status: "published",
    reviewed_by: "OfficialCare clinical content",
    review_date: "2026-05-01",
  },
  {
    id: "edu-seed-sports-recovery",
    title: "Recovery meals",
    audience: "patient",
    category: "Sports nutrition",
    condition: "sports athlete recovery",
    summary:
      "After training, combine a staple with a protein food and fluid to support recovery.",
    body: `Within a few hours after training, aim for a normal meal that includes carbohydrate and protein rather than skipping food.

**Recovery plate ideas**
- Nsima with beans, fish or eggs, plus green leafy vegetables
- Rice with chicken or soya pieces and salad or cabbage
- Groundnut relish with staple and fruit
- Leftover training snack plus milk or yoghurt if available

**Why it matters**
- Carbohydrate refills the energy stores you used in training.
- Protein helps repair muscle after hard sessions.
- Fluid replaces sweat — drink water steadily after the session.

Follow the targets and meal plan your dietitian gives you.`,
    references:
      "ISSN and ACSM guidance on post-exercise carbohydrate and protein timing (general education range).",
    status: "published",
    reviewed_by: "OfficialCare clinical content",
    review_date: "2026-05-01",
  },
  {
    id: "edu-seed-sports-hydration-heat",
    title: "Hydration in the heat",
    audience: "patient",
    category: "Sports nutrition",
    condition: "sports athlete hydration training",
    summary:
      "Drink regularly in hot weather. Body-mass change across a session can show how much fluid you lost.",
    body: `Hot weather and long sessions raise sweat losses. Start sessions hydrated and drink according to thirst plus your care team's plan.

**Practical habits**
- Carry a bottle to training and take small sips in breaks
- Prefer water for most sessions; follow clinic advice on sports drinks
- Weigh yourself before and after a hard session (same clothes scale) if your dietitian asks — mass loss roughly tracks fluid loss
- Replace fluids over the next hours with water and salty foods as advised

**Warning signs to report**
- Dizziness, confusion, very dark urine, or stopping sweating in extreme heat need medical review.

This is general education — your clinician sets personal fluid targets.`,
    references:
      "ACSM exercise and fluid replacement position summaries; clinical judgment required for individual plans.",
    status: "published",
    reviewed_by: "OfficialCare clinical content",
    review_date: "2026-05-01",
  },
  {
    id: "edu-seed-sports-supplements",
    title: "Supplements: check before you buy",
    audience: "patient",
    category: "Sports nutrition",
    condition: "sports athlete supplements recovery",
    summary:
      "Most athletes improve more from food, sleep and training than from pills. Check with your clinician before buying supplements.",
    body: `Food first: staples, beans, eggs, fish, meat, dairy when available, fruit and vegetables cover most everyday needs when energy intake is adequate.

**Before buying a supplement**
- Ask your dietitian or doctor whether you need it
- Check the label and avoid products with unclear ingredients
- Be careful with “fat burners”, extreme weight-cut products and unknown online powders
- Young athletes and anyone with a medical condition need extra caution

**Red flags**
- Pressure to cut weight quickly for a match
- Missing periods, persistent fatigue or repeated injuries — seek clinical review

OfficialCare never sells or prescribes supplements. Decisions belong with your care team.`,
    references:
      "ISSN and sports nutrition position statements emphasise food-first approaches and caution with unregulated products.",
    status: "published",
    reviewed_by: "OfficialCare clinical content",
    review_date: "2026-05-01",
  },
];

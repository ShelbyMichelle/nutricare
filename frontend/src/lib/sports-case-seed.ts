export type SportsCaseSeed = {
  id: string;
  title: string;
  difficulty: string;
  condition: string;
  age_years: number;
  sex: string;
  district: string;
  history: string;
  anthropometry: string;
  labs: string;
  dietary: string;
  tasks: string[];
  model_pes: string;
  discussion: string;
};

export const SPORTS_CASE_SEED: SportsCaseSeed = {
  id: "case-seed-sports-footballer",
  title: "Adolescent footballer — training load and recovery intake",
  difficulty: "intermediate",
  condition: "sports nutrition athlete training recovery",
  age_years: 16,
  sex: "male",
  district: "Lilongwe",
  history:
    "School footballer training 5 evenings per week plus weekend matches. Reports late dinners after practice, skips breakfast on school days, and has felt more tired over the past month. Coach has commented on slower recovery between matches. No known chronic disease. Mother worried he is “not eating enough for sport.” No reported intentional weight cutting, but he compares himself to older teammates.",
  anthropometry:
    "Weight 54 kg, height 168 cm, BMI ~19.1 kg/m². Weight stable over 3 months by home scale. MUAC within adult male reference band for age. No oedema.",
  labs:
    "Haemoglobin 12.8 g/dL (borderline low for age/sex — confirm local lab reference). No other labs available.",
  dietary:
    "Usual day: tea and bread mid-morning at school; nsima and relish once in the evening after training (often 21:00); occasional banana before matches. Fluid: drinks when thirsty; rarely carries a bottle to training. Limited dairy. Enjoys beans and eggs when available at home.",
  tasks: [
    "Write a PES statement focused on inadequate energy/timing relative to training.",
    "Propose 2–3 measurable intervention goals (meal timing, protein at recovery, fluid habit).",
    "List education topics suitable for the athlete and guardian.",
    "Note any safeguarding or red-flag questions you would still ask.",
  ],
  model_pes:
    "Inadequate energy intake and meal timing related to late post-training dinners and skipped breakfast as evidenced by evening-only substantial meal pattern, training 5 days/week, fatigue between matches, and borderline haemoglobin requiring clinical confirmation.",
  discussion:
    "Prioritise food-first fuelling around sessions (pre-training snack + earlier recovery meal), school-day breakfast/lunch structure, and fluid bottle habit. Confirm haemoglobin with clinic protocol. Explore body-image pressure without assuming disordered eating. Athlete protein and sweat tools may support counselling numbers but do not replace clinical judgment or medical review.",
};

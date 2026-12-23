/**
 * Adult assessment form state (strings, as typed) and its conversion to engine
 * input. Pure functions, so they are tested without a browser.
 */
import type { AdultInput } from "@/oc/lib/clinical/adult/engine";

export const ADULT_FIELDS = [
  "assessmentDate", "ageYears", "sex", "lifeStage", "prePregnancyWeightKg", "pregnancyWeeks", "setting", "dxText", "context", "heightCm", "weightKg",
  "muacCm", "waistCm", "usualWeightKg", "usualTimeframe", "ibwKg",
  "kneeHeightCm", "demiSpanCm", "ulnaCm", "calfCm", "subscapularMm", "equationGroup",
  "oedema", "ascites", "weightBasis", "basisReason", "energyMethod", "energyRowKey", "stressKey", "stressFactor", "stressReason",
  "proteinCategory", "espenProteinKey",
  "ventilated", "tempC", "sedation", "activity", "activityFactor",
  "glucoseMmol", "urineVolumeL", "urineUreaMmolL", "proteinIntakeG", "serumKmmol", "fluidIntakeMl", "fluidOutputMl", "propofolMlPerDay", "macroContext",
  "approvedEnergyKcal", "approvedProteinG", "pes",
] as const;
export type AdultField = (typeof ADULT_FIELDS)[number];
export type AdultFormState = Record<AdultField, string>;

const NUMERIC: ReadonlySet<AdultField> = new Set<AdultField>([
  "ageYears", "prePregnancyWeightKg", "pregnancyWeeks", "heightCm", "weightKg", "muacCm", "waistCm", "usualWeightKg", "ibwKg", "kneeHeightCm", "demiSpanCm", "ulnaCm", "calfCm",
  "subscapularMm", "stressFactor", "proteinCategory", "tempC", "sedation", "activityFactor", "glucoseMmol", "urineVolumeL", "urineUreaMmolL",
  "proteinIntakeG", "serumKmmol", "fluidIntakeMl", "fluidOutputMl", "propofolMlPerDay", "approvedEnergyKcal", "approvedProteinG",
]);
export const isNumericField = (f: AdultField) => NUMERIC.has(f);

export function todayIso(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function emptyAdultForm(): AdultFormState {
  const s = Object.fromEntries(ADULT_FIELDS.map((f) => [f, ""])) as AdultFormState;
  s.assessmentDate = todayIso();
  return s;
}

/** Number as typed, or null when blank. "1,5" is accepted as 1.5. Not-a-number stays NaN so the engine reports it. */
export function parseNumber(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (t === "") return null;
  return Number(t);
}

const str = (v: string) => (v.trim() === "" ? null : v.trim());

/** Same reading rules as the original form (readAdult). */
export function toAdultInput(s: AdultFormState): AdultInput {
  const num = (f: AdultField) => parseNumber(s[f]);
  const sex = (str(s.sex) as AdultInput["sex"]) ?? null;
  return {
    ageYears: num("ageYears"), sex,
    lifeStage: sex === "F" ? ((str(s.lifeStage) as AdultInput["lifeStage"]) ?? null) : null,
    prePregnancyWeightKg: sex === "F" && s.lifeStage === "pregnant" ? num("prePregnancyWeightKg") : null,
    pregnancyWeeks: sex === "F" && s.lifeStage === "pregnant" ? num("pregnancyWeeks") : null,
    setting: (str(s.setting) as AdultInput["setting"]) ?? null,
    context: str(s.context), heightCm: num("heightCm"), weightKg: num("weightKg"),
    muacCm: num("muacCm"), waistCm: num("waistCm"), usualWeightKg: num("usualWeightKg"),
    usualTimeframe: str(s.usualTimeframe) as AdultInput["usualTimeframe"], ibwKg: num("ibwKg"),
    kneeHeightCm: num("kneeHeightCm"), demiSpanCm: num("demiSpanCm"), ulnaCm: num("ulnaCm"), calfCm: num("calfCm"),
    subscapularMm: num("subscapularMm"), equationGroup: str(s.equationGroup) as AdultInput["equationGroup"],
    oedema: (str(s.oedema) as AdultInput["oedema"]) ?? "none", ascites: (str(s.ascites) as AdultInput["ascites"]) ?? "none",
    weightBasis: str(s.weightBasis) as AdultInput["weightBasis"], basisReason: str(s.basisReason),
    energyMethod: str(s.energyMethod) as AdultInput["energyMethod"], energyRowKey: str(s.energyRowKey),
    stressKey: str(s.stressKey), stressFactor: num("stressFactor"), stressReason: str(s.stressReason),
    proteinCategory: num("proteinCategory") as AdultInput["proteinCategory"], espenProteinKey: str(s.espenProteinKey),
    extras: {
      ventilated: s.ventilated === "true", tempC: num("tempC"), sedation: num("sedation"),
      activity: str(s.activity) as "bedridden" | "restless" | null, activityFactor: num("activityFactor"),
    },
    glucoseMmol: num("glucoseMmol"), urineVolumeL: num("urineVolumeL"), urineUreaMmolL: num("urineUreaMmolL"),
    proteinIntakeG: num("proteinIntakeG"), serumKmmol: num("serumKmmol"), fluidIntakeMl: num("fluidIntakeMl"),
    fluidOutputMl: num("fluidOutputMl"), propofolMlPerDay: num("propofolMlPerDay"), macroContext: str(s.macroContext) as AdultInput["macroContext"],
    approvedEnergyKcal: num("approvedEnergyKcal"), approvedProteinG: num("approvedProteinG"),
  };
}

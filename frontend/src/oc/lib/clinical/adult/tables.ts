/**
 * Adult engine reference tables, imported from the original app by
 * scripts/import-original/extract-adult.ts. Every row carries its citation.
 */
import data from "@/oc/lib/data/adult/tables.json";

export type Sex = "M" | "F";
export type Oedema = "none" | "mild" | "moderate" | "severe";
export type Ascites = "none" | "minimal" | "moderate" | "severe";

export interface EnergyRow {
  key: string;
  label: string;
  low: number;
  high: number;
  basis: "selected" | "ibw" | "usual" | "actual";
  ref: string;
  note?: string;
  npe?: boolean;
  es?: boolean;
}
export interface StressRow { key: string; label: string; low: number; high: number; ref: string | null }
export interface ProteinCategory { cat: 0 | 1 | 2 | 3; label: string; low: number; high: number }
export interface ClinicalContext { key: string; label: string; energy: string[]; stress: string[]; cautions: string[] }
export interface SourceIssue { id: string; area: string; issue: string; action: string; blocking: boolean }
export interface RefText { text: string; verify: boolean }
export interface EspenProteinRow { l: string; lo: number; hi: number | null; b: "w" | "abw"; ref: string }
export type DriRow = { stage: string; fatPct: string } & Record<string, number | string | null>;

export const MANUAL = data.manual as unknown as string;
export const ENGINE_VERSION = data.engineVersion as unknown as string;
export const OEDEMA_KG = data.oedemaKg as unknown as Record<Oedema, number>;
export const ASCITES_KG = data.ascitesKg as unknown as Record<Ascites, number>;
export const FLUID_RESTRICTION_NOTE = data.fluidRestrictionNote as unknown as string;
export const KH_STATURE = data.kneeHeightStature as unknown as Record<string, [number, number, number, number]>;
export const KH_MAC_WEIGHT = data.kneeHeightMacWeight as unknown as Record<string, [number, number, number, number]>;
export const ULNA_ROWS = data.ulnaRows as unknown as Record<string, Record<"Mu65" | "Mo65" | "Wu65" | "Wo65", number>>;
export const DRI = data.dri as unknown as DriRow[];
export const DRI_WITHHELD = data.driWithheld as unknown as string[];
export const ATTR = data.attribution as unknown as Record<string, string[]>;
export const WEIGHT_CHANGE = data.weightChangeThresholds as unknown as Record<"1w" | "1m" | "3m" | "6m", [number, number]>;
export const CTX_PROTEIN = data.contextProteinCategory as unknown as Record<string, 0 | 1 | 2 | 3>;
export const CONTEXTS = data.contexts as unknown as ClinicalContext[];
export const ENERGY_ROWS = data.energyRows as unknown as EnergyRow[];
export const STRESS_ROWS = data.stressRows as unknown as StressRow[];
export const PROTEIN_CATEGORIES = data.proteinCategories as unknown as ProteinCategory[];
export const SOURCE_ISSUES = data.sourceIssues as unknown as SourceIssue[];
export const REFERENCE_MAP = data.referenceMap as unknown as Record<string, RefText>;
export const ESPEN_PROTEIN = data.espenProtein as unknown as Record<string, EspenProteinRow>;
export const ESPEN_PROTEIN_CONTEXTS = data.espenProteinContexts as unknown as Record<string, string[]>;

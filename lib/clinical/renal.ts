import { latestLab, type PatientCtx, type Sex } from "./types";

export const CREATININE_UMOL_PER_MGDL = 88.4;

export type CreatinineUnit = "mg/dL" | "µmol/L";

export function creatinineToMgDl(value: number, unit: string): number {
  const u = unit.trim().toLowerCase();
  if (u === "mg/dl") return value;
  if (u === "µmol/l" || u === "umol/l" || u === "μmol/l") return value / CREATININE_UMOL_PER_MGDL;
  throw new Error(`Unsupported creatinine unit: ${unit}`);
}

export const creatinineFromMgDl = (mgDl: number, unit: CreatinineUnit) =>
  unit === "mg/dL" ? mgDl : mgDl * CREATININE_UMOL_PER_MGDL;

/**
 * CKD-EPI 2021 creatinine equation (race-free), mL/min/1.73 m².
 * eGFR = 142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1.200 × 0.9938^age × 1.012 [female]
 * κ = 0.7 (F) / 0.9 (M); α = −0.241 (F) / −0.302 (M). Adults only.
 */
export function ckdEpi2021(scrMgDl: number, ageYears: number, sex: Sex): number {
  if (!(scrMgDl > 0)) throw new Error("Serum creatinine must be > 0");
  if (ageYears < 18) throw new Error("CKD-EPI 2021 is validated for adults (≥18 years) only");
  const female = sex === "FEMALE";
  const k = female ? 0.7 : 0.9;
  const a = female ? -0.241 : -0.302;
  const r = scrMgDl / k;
  return 142 * Math.min(r, 1) ** a * Math.max(r, 1) ** -1.2 * 0.9938 ** ageYears * (female ? 1.012 : 1);
}

/** Cockcroft-Gault creatinine clearance (mL/min) using actual body weight. */
export function cockcroftGault(scrMgDl: number, ageYears: number, weightKg: number, sex: Sex) {
  if (!(scrMgDl > 0)) throw new Error("Serum creatinine must be > 0");
  if (!(weightKg > 0)) throw new Error("Weight must be > 0");
  const value = (((140 - ageYears) * weightKg) / (72 * scrMgDl)) * (sex === "FEMALE" ? 0.85 : 1);
  return { value, weightUsed: "actual body weight" as const, weightKg };
}

export type KdigoStage = "G1" | "G2" | "G3a" | "G3b" | "G4" | "G5";

export const KDIGO_LABELS: Record<KdigoStage, string> = {
  G1: "Normal or high (≥90)",
  G2: "Mildly decreased (60–89)",
  G3a: "Mildly to moderately decreased (45–59)",
  G3b: "Moderately to severely decreased (30–44)",
  G4: "Severely decreased (15–29)",
  G5: "Kidney failure (<15)",
};

export function kdigoStage(egfr: number): KdigoStage {
  if (egfr >= 90) return "G1";
  if (egfr >= 60) return "G2";
  if (egfr >= 45) return "G3a";
  if (egfr >= 30) return "G3b";
  if (egfr >= 15) return "G4";
  return "G5";
}

export type RenalAssessment = {
  creatinine?: { value: number; unit: string; mgDl: number; takenAt: Date };
  egfrCalculated?: number;
  /** Value used downstream: the manual override if set, else the calculated eGFR. */
  egfr?: number;
  egfrSource?: "CKD-EPI 2021" | "Manual override";
  crcl?: ReturnType<typeof cockcroftGault>;
  stage?: KdigoStage;
  missing: string[];
};

/** Renal picture from the latest creatinine (code CREATININE) on or before `asOf`. */
export function assessRenal(p: PatientCtx, asOf?: Date): RenalAssessment {
  const missing: string[] = [];
  const lab = latestLab(p.labs, "CREATININE", asOf);
  const out: RenalAssessment = { missing };
  if (lab) {
    const mgDl = creatinineToMgDl(lab.value, lab.unit);
    out.creatinine = { value: lab.value, unit: lab.unit, mgDl, takenAt: lab.takenAt };
    if (p.ageYears >= 18) out.egfrCalculated = ckdEpi2021(mgDl, p.ageYears, p.sex);
    else missing.push("eGFR not calculated: CKD-EPI 2021 applies to adults only");
    if (p.weightKg) out.crcl = cockcroftGault(mgDl, p.ageYears, p.weightKg, p.sex);
    else missing.push("No weight recorded – Cockcroft-Gault CrCl cannot be calculated");
  } else {
    missing.push("No serum creatinine on record – renal function cannot be assessed");
  }
  if (p.egfrOverride != null) {
    out.egfr = p.egfrOverride;
    out.egfrSource = "Manual override";
  } else if (out.egfrCalculated != null) {
    out.egfr = out.egfrCalculated;
    out.egfrSource = "CKD-EPI 2021";
  }
  if (out.egfr != null) out.stage = kdigoStage(out.egfr);
  return out;
}

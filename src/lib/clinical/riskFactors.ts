import type { DrugEntry, OrganFlag, RiskFactor } from "@/lib/knowledge/types";
import type { LiverAssessment } from "./liver";
import type { RenalAssessment } from "./renal";
import { latestLab, type Med, type PatientCtx } from "./types";

// App conventions where a source names a risk factor without a number. Shown alongside results.
export const CONVENTIONS = {
  advancedAgeYears: 65,
  lowBodyWeightKg: 50,
  renalImpairmentEgfr: 60, // KDIGO G3a or worse
} as const;

export type MatchedRiskFactor = { factor: RiskFactor; description: string };

/** Which of a drug–reaction pair's stored risk factors this patient has. */
export function matchRiskFactors(factors: RiskFactor[], p: PatientCtx, renal: RenalAssessment): MatchedRiskFactor[] {
  const out: MatchedRiskFactor[] = [];
  for (const f of factors) {
    switch (f.kind) {
      case "AGE_MIN":
        if (p.ageYears >= f.years) out.push({ factor: f, description: `Age ${p.ageYears} (≥${f.years})` });
        break;
      case "ADVANCED_AGE":
        if (p.ageYears >= CONVENTIONS.advancedAgeYears)
          out.push({ factor: f, description: `Advanced age: ${p.ageYears} (app convention ≥${CONVENTIONS.advancedAgeYears})` });
        break;
      case "RENAL_IMPAIRMENT":
        if (renal.egfr != null && renal.egfr < CONVENTIONS.renalImpairmentEgfr)
          out.push({ factor: f, description: `Renal impairment: eGFR ${Math.round(renal.egfr)} (${renal.stage})` });
        break;
      case "CONDITION": {
        const c = p.conditions.find((x) => x.conditionKey === f.conditionKey);
        if (c) out.push({ factor: f, description: `Condition: ${c.name}` });
        break;
      }
      case "LAB_LOW": {
        const l = latestLab(p.labs, f.code);
        if (l && l.refLow != null && l.value < l.refLow) out.push({ factor: f, description: `Low ${l.name}: ${l.value} ${l.unit}` });
        break;
      }
      case "LOW_BODY_WEIGHT":
        if (p.weightKg != null && p.weightKg < CONVENTIONS.lowBodyWeightKg)
          out.push({ factor: f, description: `Low body weight: ${p.weightKg} kg (app convention <${CONVENTIONS.lowBodyWeightKg} kg)` });
        break;
    }
  }
  return out;
}

export type OrganFlagResult = {
  medicationId: string;
  drugKey: string;
  flag: OrganFlag;
  status: "APPLIES" | "NOT_APPLICABLE" | "UNKNOWN";
  reason: string;
};

const cmp = (v: number, op: "<" | "<=", t: number) => (op === "<" ? v < t : v <= t);

/** Rule D: renal/hepatic "review dose – pharmacist decision" flags. Never a dose recommendation. */
export function organFlagsFor(
  med: Med,
  drug: DrugEntry,
  renal: RenalAssessment,
  liver: LiverAssessment,
  liverDisease: boolean,
): OrganFlagResult[] {
  return drug.organFlags.map((flag) => {
    const r = { medicationId: med.id, drugKey: drug.key, flag };
    if (flag.organ === "RENAL") {
      if (flag.threshold) {
        const { measure, op, value } = flag.threshold;
        const v = measure === "CrCl" ? renal.crcl?.value : renal.egfr;
        if (v == null) return { ...r, status: "UNKNOWN" as const, reason: `${measure} not available` };
        return cmp(v, op, value)
          ? { ...r, status: "APPLIES" as const, reason: `${measure} ${Math.round(v)} ${op} ${value}` }
          : { ...r, status: "NOT_APPLICABLE" as const, reason: `${measure} ${Math.round(v)}` };
      }
      if (renal.egfr == null) return { ...r, status: "UNKNOWN" as const, reason: "eGFR not available" };
      return renal.egfr < CONVENTIONS.renalImpairmentEgfr
        ? { ...r, status: "APPLIES" as const, reason: `eGFR ${Math.round(renal.egfr)} (${renal.stage})` }
        : { ...r, status: "NOT_APPLICABLE" as const, reason: `eGFR ${Math.round(renal.egfr)}` };
    }
    if (liverDisease) return { ...r, status: "APPLIES" as const, reason: "Liver disease recorded" };
    if (liver.abnormal) return { ...r, status: "APPLIES" as const, reason: "Abnormal liver tests" };
    if (liver.missing.includes("No liver function tests on record")) return { ...r, status: "UNKNOWN" as const, reason: "No liver function tests" };
    return { ...r, status: "NOT_APPLICABLE" as const, reason: "Liver tests within reference range" };
  });
}

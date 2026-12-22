import { describe, expect, it } from "vitest";
import { DRUGS } from "@/lib/knowledge/demo/drugs";
import { assessLiver } from "./liver";
import { assessRenal } from "./renal";
import { matchRiskFactors, organFlagsFor } from "./riskFactors";
import type { Med, PatientCtx } from "./types";

const drug = (k: string) => DRUGS.find((x) => x.key === k)!;
const at = new Date("2026-03-01");
const patient = (over: Partial<PatientCtx> = {}): PatientCtx => ({
  ageYears: 74, sex: "FEMALE", weightKg: 60, conditions: [], allergies: [],
  labs: [{ code: "CREATININE", name: "Creatinine", value: 1.3, unit: "mg/dL", takenAt: at }],
  ...over,
});
const med = (key: string): Med => ({ id: key, drugKey: key, genericName: key, dose: "1", startDate: at, doseChanges: [] });

describe("matchRiskFactors", () => {
  it("matches simvastatin myopathy risk factors: age ≥65, hypothyroidism, renal impairment", () => {
    const p = patient({ conditions: [{ name: "Hypothyroidism", conditionKey: "HYPOTHYROIDISM" }] });
    const rf = drug("simvastatin").adverseEffects.find((a) => a.reactionKey === "MYOPATHY")!.riskFactors!.factors;
    const m = matchRiskFactors(rf, p, assessRenal(p));
    expect(m.map((x) => x.factor.kind)).toEqual(["AGE_MIN", "CONDITION", "RENAL_IMPAIRMENT"]);
  });

  it("labels app conventions and checks low labs against the reference range", () => {
    const p = patient({ weightKg: 45, labs: [...patient().labs, { code: "POTASSIUM", name: "Potassium", value: 3.1, unit: "mmol/L", refLow: 3.5, refHigh: 5.1, takenAt: at }] });
    const rf = drug("digoxin").adverseEffects[0].riskFactors!.factors;
    const m = matchRiskFactors(rf, p, assessRenal(p));
    expect(m.map((x) => x.factor.kind)).toEqual(["LOW_BODY_WEIGHT", "ADVANCED_AGE", "RENAL_IMPAIRMENT", "LAB_LOW"]);
    expect(m[0].description).toMatch(/app convention/);
  });

  it("matches nothing for a young patient with normal renal function", () => {
    const p = patient({ ageYears: 30, labs: [{ code: "CREATININE", name: "Creatinine", value: 0.8, unit: "mg/dL", takenAt: at }] });
    const rf = drug("simvastatin").adverseEffects[0].riskFactors!.factors;
    expect(matchRiskFactors(rf, p, assessRenal(p))).toEqual([]);
  });
});

describe("organFlagsFor", () => {
  it("applies metformin eGFR thresholds and never recommends a dose", () => {
    const p = patient(); // eGFR ≈ 43
    const r = organFlagsFor(med("metformin"), drug("metformin"), assessRenal(p), assessLiver(p), false);
    expect(r.map((x) => x.status)).toEqual(["NOT_APPLICABLE", "APPLIES"]);
    expect(r[1].flag.summary).toMatch(/review dose – pharmacist decision/);
  });

  it("uses CrCl where the label states CrCl, and is UNKNOWN without weight", () => {
    const p = patient({ weightKg: null });
    const r = organFlagsFor(med("simvastatin"), drug("simvastatin"), assessRenal(p), assessLiver(p), false);
    expect(r[0].status).toBe("UNKNOWN");
    expect(r[0].reason).toMatch(/CrCl/);
  });

  it("hepatic flags depend on liver disease or abnormal LFTs", () => {
    const p = patient();
    expect(organFlagsFor(med("omeprazole"), drug("omeprazole"), assessRenal(p), assessLiver(p), false)[0].status).toBe("UNKNOWN");
    expect(organFlagsFor(med("omeprazole"), drug("omeprazole"), assessRenal(p), assessLiver(p), true)[0].status).toBe("APPLIES");
  });
});

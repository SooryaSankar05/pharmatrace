import { describe, expect, it } from "vitest";
import { assessRenal, ckdEpi2021, cockcroftGault, creatinineFromMgDl, creatinineToMgDl, kdigoStage } from "./renal";
import type { PatientCtx } from "./types";

// Expected values hand-calculated from the published equations (Inker et al., NEJM 2021;
// Cockcroft & Gault, Nephron 1976), independently of the implementation.
describe("CKD-EPI 2021", () => {
  it("male 50y, Scr 1.0 mg/dL ≈ 91.7", () => {
    // 142 × (1.0/0.9)^-1.2 × 0.9938^50 = 142 × 0.88124 × 0.73273
    expect(ckdEpi2021(1.0, 50, "MALE")).toBeCloseTo(91.7, 0);
  });

  it("female 60y at Scr = κ (0.7) reduces to 142 × 0.9938^age × 1.012 ≈ 98.9", () => {
    expect(ckdEpi2021(0.7, 60, "FEMALE")).toBeCloseTo(142 * 0.9938 ** 60 * 1.012, 6);
    expect(ckdEpi2021(0.7, 60, "FEMALE")).toBeCloseTo(98.9, 0);
  });

  it("female 74y, Scr 1.3 mg/dL ≈ 43.2 (G3b)", () => {
    // 142 × (1.3/0.7)^-1.2 × 0.9938^74 × 1.012 = 142 × 0.4758 × 0.6311 × 1.012
    const e = ckdEpi2021(1.3, 74, "FEMALE");
    expect(e).toBeCloseTo(43.2, 0);
    expect(kdigoStage(e)).toBe("G3b");
  });

  it("uses the low-creatinine exponent below κ (male 30y, Scr 0.6)", () => {
    // 142 × (0.6/0.9)^-0.302 × 0.9938^30 = 142 × 1.1302 × 0.8295 ≈ 133.1
    expect(ckdEpi2021(0.6, 30, "MALE")).toBeCloseTo(133.1, 0);
  });

  it("rejects children and non-positive creatinine", () => {
    expect(() => ckdEpi2021(1, 17, "MALE")).toThrow(/adults/);
    expect(() => ckdEpi2021(0, 50, "MALE")).toThrow();
  });
});

describe("Cockcroft-Gault", () => {
  it("female 74y, 60 kg, Scr 1.2 ≈ 39.0 mL/min with actual body weight", () => {
    // (140−74) × 60 / (72 × 1.2) × 0.85 = 3960 / 86.4 × 0.85
    const r = cockcroftGault(1.2, 74, 60, "FEMALE");
    expect(r.value).toBeCloseTo(38.96, 1);
    expect(r.weightUsed).toBe("actual body weight");
  });

  it("male 40y, 80 kg, Scr 1.0 ≈ 111.1 mL/min", () => {
    expect(cockcroftGault(1.0, 40, 80, "MALE").value).toBeCloseTo(111.1, 1);
  });
});

describe("creatinine units", () => {
  it("converts µmol/L ↔ mg/dL with 88.4", () => {
    expect(creatinineToMgDl(88.4, "µmol/L")).toBeCloseTo(1, 6);
    expect(creatinineToMgDl(115, "umol/L")).toBeCloseTo(1.3009, 3);
    expect(creatinineFromMgDl(1.3, "µmol/L")).toBeCloseTo(114.92, 2);
    expect(() => creatinineToMgDl(1, "mmol/L")).toThrow();
  });
});

describe("KDIGO staging boundaries", () => {
  it.each([
    [90, "G1"], [89.9, "G2"], [60, "G2"], [59.9, "G3a"], [45, "G3a"], [44.9, "G3b"],
    [30, "G3b"], [29.9, "G4"], [15, "G4"], [14.9, "G5"],
  ] as const)("eGFR %s → %s", (egfr, stage) => expect(kdigoStage(egfr)).toBe(stage));
});

describe("assessRenal", () => {
  const base: PatientCtx = { ageYears: 74, sex: "FEMALE", weightKg: 60, conditions: [], allergies: [], labs: [] };
  const cr = (value: number, unit: string, d: string) => ({ code: "CREATININE", name: "Creatinine", value, unit, takenAt: new Date(d) });

  it("uses the latest creatinine and reports missing data", () => {
    expect(assessRenal(base).missing[0]).toMatch(/No serum creatinine/);
    const r = assessRenal({ ...base, labs: [cr(80, "µmol/L", "2026-01-01"), cr(115, "µmol/L", "2026-03-01")] });
    expect(r.creatinine?.value).toBe(115);
    expect(r.egfrSource).toBe("CKD-EPI 2021");
    expect(r.stage).toBe("G3b");
    expect(r.crcl?.weightKg).toBe(60);
  });

  it("prefers a manual eGFR override but keeps the calculated value", () => {
    const r = assessRenal({ ...base, egfrOverride: 25, labs: [cr(1.3, "mg/dL", "2026-03-01")] });
    expect(r.egfr).toBe(25);
    expect(r.egfrSource).toBe("Manual override");
    expect(r.egfrCalculated).toBeCloseTo(43.2, 0);
    expect(r.stage).toBe("G4");
  });

  it("flags missing weight for CrCl", () => {
    const r = assessRenal({ ...base, weightKg: null, labs: [cr(1.3, "mg/dL", "2026-03-01")] });
    expect(r.crcl).toBeUndefined();
    expect(r.missing.join()).toMatch(/weight/);
  });
});

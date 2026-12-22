import { describe, expect, it } from "vitest";
import { assessLiver, hysLaw, injuryPattern, rRatio } from "./liver";
import type { PatientCtx } from "./types";

describe("R ratio and injury pattern", () => {
  it("hepatocellular: ALT 10×ULN, ALP 1×ULN → R 10", () => {
    const r = rRatio(400, 40, 120, 120);
    expect(r).toBe(10);
    expect(injuryPattern(r)).toBe("HEPATOCELLULAR");
  });

  it("cholestatic: ALT 1.5×ULN, ALP 3×ULN → R 0.5", () => {
    const r = rRatio(60, 40, 360, 120);
    expect(r).toBeCloseTo(0.5, 6);
    expect(injuryPattern(r)).toBe("CHOLESTATIC");
  });

  it("boundaries: R = 5 hepatocellular, R = 2 cholestatic, between mixed", () => {
    expect(injuryPattern(5)).toBe("HEPATOCELLULAR");
    expect(injuryPattern(2)).toBe("CHOLESTATIC");
    expect(injuryPattern(3.5)).toBe("MIXED");
  });

  it("rejects zero ULN/ALP", () => {
    expect(() => rRatio(100, 0, 100, 120)).toThrow();
    expect(() => rRatio(100, 40, 0, 120)).toThrow();
  });
});

describe("Hy's law pattern", () => {
  it("requires ALT > 3×ULN AND bilirubin > 2×ULN (strictly)", () => {
    expect(hysLaw(130, 40, 45, 21)).toBe(true); // 3.25× and 2.14×
    expect(hysLaw(120, 40, 45, 21)).toBe(false); // ALT exactly 3×
    expect(hysLaw(200, 40, 42, 21)).toBe(false); // bilirubin exactly 2×
    expect(hysLaw(100, 40, 60, 21)).toBe(false);
  });
});

describe("assessLiver", () => {
  const lab = (code: string, value: number, refHigh: number, refLow?: number) => ({
    code, name: code, value, unit: "U/L", refHigh, refLow, takenAt: new Date("2026-03-01"),
  });
  const p = (labs: PatientCtx["labs"]): PatientCtx => ({ ageYears: 60, sex: "MALE", conditions: [], allergies: [], labs });

  it("reports no LFTs as missing", () => {
    expect(assessLiver(p([])).missing).toContain("No liver function tests on record");
  });

  it("computes pattern and Hy's law from latest labs", () => {
    const a = assessLiver(p([lab("ALT", 400, 40), lab("ALP", 130, 120), lab("BILIRUBIN", 50, 21)]));
    expect(a.pattern).toBe("HEPATOCELLULAR");
    expect(a.hysLaw).toBe(true);
    expect(a.abnormal).toBe(true);
  });

  it("does not assign a pattern when enzymes are within range", () => {
    const a = assessLiver(p([lab("ALT", 30, 40), lab("ALP", 100, 120), lab("BILIRUBIN", 10, 21)]));
    expect(a.pattern).toBeUndefined();
    expect(a.hysLaw).toBe(false);
    expect(a.abnormal).toBe(false);
  });

  it("treats low albumin as abnormal", () => {
    expect(assessLiver(p([lab("ALBUMIN", 28, 50, 35)])).abnormal).toBe(true);
  });
});

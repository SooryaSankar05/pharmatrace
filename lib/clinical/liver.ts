import { latestLab, type Lab, type PatientCtx } from "./types";

/** R ratio = (ALT / ALT ULN) ÷ (ALP / ALP ULN). */
export function rRatio(alt: number, altUln: number, alp: number, alpUln: number): number {
  if (!(altUln > 0) || !(alpUln > 0) || !(alp > 0)) throw new Error("ULNs and ALP must be > 0");
  return alt / altUln / (alp / alpUln);
}

export type InjuryPattern = "HEPATOCELLULAR" | "CHOLESTATIC" | "MIXED";

/** R ≥ 5 hepatocellular, R ≤ 2 cholestatic, otherwise mixed. */
export const injuryPattern = (r: number): InjuryPattern => (r >= 5 ? "HEPATOCELLULAR" : r <= 2 ? "CHOLESTATIC" : "MIXED");

/** Hy's law pattern as specified: ALT > 3×ULN and total bilirubin > 2×ULN. */
export const hysLaw = (alt: number, altUln: number, bilirubin: number, bilirubinUln: number) =>
  alt > 3 * altUln && bilirubin > 2 * bilirubinUln;

export type LiverAssessment = {
  alt?: Lab;
  alp?: Lab;
  bilirubin?: Lab;
  r?: number;
  pattern?: InjuryPattern;
  hysLaw?: boolean;
  /** True when any liver test is above its upper reference limit (or albumin/INR outside range). */
  abnormal: boolean;
  missing: string[];
};

const above = (l?: Lab) => !!l && l.refHigh != null && l.value > l.refHigh;
const below = (l?: Lab) => !!l && l.refLow != null && l.value < l.refLow;

export function assessLiver(p: PatientCtx, asOf?: Date): LiverAssessment {
  const missing: string[] = [];
  const alt = latestLab(p.labs, "ALT", asOf);
  const alp = latestLab(p.labs, "ALP", asOf);
  const bilirubin = latestLab(p.labs, "BILIRUBIN", asOf);
  const ast = latestLab(p.labs, "AST", asOf);
  const albumin = latestLab(p.labs, "ALBUMIN", asOf);
  const inr = latestLab(p.labs, "INR", asOf);
  const out: LiverAssessment = { alt, alp, bilirubin, missing, abnormal: false };

  if (!alt && !alp && !bilirubin && !ast) missing.push("No liver function tests on record");
  if (alt?.refHigh && alp?.refHigh) {
    // R ratio is only meaningful when there is liver enzyme elevation.
    if (above(alt) || above(alp)) {
      out.r = rRatio(alt.value, alt.refHigh, alp.value, alp.refHigh);
      out.pattern = injuryPattern(out.r);
    }
  } else if (alt || alp) {
    missing.push("ALT and ALP with upper reference limits are needed for the R ratio");
  }
  if (alt?.refHigh && bilirubin?.refHigh) out.hysLaw = hysLaw(alt.value, alt.refHigh, bilirubin.value, bilirubin.refHigh);
  else if (alt) missing.push("ALT and bilirubin with upper reference limits are needed to check the Hy's law pattern");

  out.abnormal = [alt, alp, bilirubin, ast, inr].some(above) || below(albumin);
  return out;
}

export const hasLiverDisease = (p: PatientCtx) => p.conditions.some((c) => c.conditionKey === "LIVER_DISEASE");

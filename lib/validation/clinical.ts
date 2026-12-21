import { z } from "zod";

// Shared client/server schemas. Form values are strings; transforms produce numbers.
// Plausibility ranges catch unit and typing errors – they are not clinical reference ranges.

const isNum = (v: string) => v !== "" && Number.isFinite(Number(v));
const optNumber = (min: number, max: number, what = "a value") =>
  z.string().trim().refine((v) => v === "" || (isNum(v) && +v >= min && +v <= max), `Enter ${what} between ${min} and ${max}`)
    .transform((v) => (v === "" ? undefined : Number(v)));
const reqNumber = (min: number, max: number, what = "a value") =>
  z.string().trim().min(1, "Required").refine((v) => isNum(v) && +v >= min && +v <= max, `Enter ${what} between ${min} and ${max}`).transform(Number);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isoDate = z.string().regex(DAY, "Enter a valid date").refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) <= Date.now() + 86_400_000, "Date cannot be in the future");
const optDate = z.union([z.literal(""), isoDate]);
const text = (max: number) => z.string().trim().max(max, `Maximum ${max} characters`);
const req = (max: number) => text(max).min(1, "Required");

// ───────── Patient ─────────

export const SEXES = [{ value: "FEMALE", label: "Female" }, { value: "MALE", label: "Male" }] as const;

export const patientSchema = z
  .object({
    pseudoId: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, "3–20 letters, digits or hyphens. Never use names, initials or hospital numbers."),
    ageYears: reqNumber(0, 120, "an age").refine(Number.isInteger, "Whole years only"),
    sex: z.enum(["MALE", "FEMALE"], { message: "Select sex" }),
    weightKg: optNumber(1, 400, "a weight in kg"),
    heightCm: optNumber(30, 250, "a height in cm"),
    egfrOverride: optNumber(1, 200, "an eGFR"),
    egfrOverrideReason: text(300),
    conditions: z.array(z.object({ name: req(120), onsetDate: optDate, active: z.boolean() })).max(50),
    allergies: z.array(z.object({ allergen: req(120), reactionType: req(120) })).max(50),
  })
  .refine((p) => p.egfrOverride == null || p.egfrOverrideReason.length > 0, { path: ["egfrOverrideReason"], message: "Give a reason for overriding the calculated eGFR" });

// ───────── Labs ─────────

export const CREATININE_RANGE = { "µmol/L": [10, 2000], "mg/dL": [0.1, 23] } as const;

export const LFTS = [
  { code: "ALT", name: "ALT", unit: "U/L", max: 10000 },
  { code: "AST", name: "AST", unit: "U/L", max: 10000 },
  { code: "ALP", name: "ALP", unit: "U/L", max: 5000 },
  { code: "BILIRUBIN", name: "Bilirubin (total)", unit: "µmol/L", max: 1000 },
  { code: "ALBUMIN", name: "Albumin", unit: "g/L", max: 80 },
  { code: "INR", name: "INR", unit: "ratio", max: 20 },
] as const;

/** Lab codes the engine understands (objective evidence, risk factors). Units are editable defaults. */
export const OTHER_LAB_CODES = [
  { code: "CK", name: "Creatine kinase", unit: "U/L" },
  { code: "POTASSIUM", name: "Potassium", unit: "mmol/L" },
  { code: "SODIUM", name: "Sodium", unit: "mmol/L" },
  { code: "MAGNESIUM", name: "Magnesium", unit: "mmol/L" },
  { code: "HAEMOGLOBIN", name: "Haemoglobin", unit: "g/L" },
  { code: "LACTATE", name: "Lactate", unit: "mmol/L" },
  { code: "TSH", name: "TSH", unit: "mU/L" },
  { code: "DIGOXIN_LEVEL", name: "Digoxin level", unit: "nmol/L" },
] as const;

const lftRow = (max: number) => z.object({ value: optNumber(0, max), refLow: optNumber(0, max), refHigh: optNumber(0, max) });

export const labPanelSchema = z
  .object({
    takenAt: isoDate,
    creatinine: z.object({ value: z.string().trim(), unit: z.enum(["µmol/L", "mg/dL"]) }),
    lfts: z.object(Object.fromEntries(LFTS.map((l) => [l.code, lftRow(l.max)])) as Record<(typeof LFTS)[number]["code"], ReturnType<typeof lftRow>>),
    other: z.array(z.object({
      code: z.string(),
      name: req(80),
      value: reqNumber(-100000, 100000),
      unit: req(20),
      refLow: optNumber(-100000, 100000),
      refHigh: optNumber(-100000, 100000),
    })).max(30),
  })
  .superRefine((p, ctx) => {
    const v = p.creatinine.value;
    if (v !== "") {
      const [min, max] = CREATININE_RANGE[p.creatinine.unit];
      if (!isNum(v) || +v < min || +v > max)
        ctx.addIssue({ code: "custom", path: ["creatinine", "value"], message: `Creatinine in ${p.creatinine.unit} must be between ${min} and ${max} – check the unit` });
    }
    for (const [code, r] of Object.entries(p.lfts))
      if (r.refLow != null && r.refHigh != null && r.refLow > r.refHigh) ctx.addIssue({ code: "custom", path: ["lfts", code, "refHigh"], message: "Upper limit is below the lower limit" });
    p.other.forEach((r, i) => {
      if (r.refLow != null && r.refHigh != null && r.refLow > r.refHigh) ctx.addIssue({ code: "custom", path: ["other", i, "refHigh"], message: "Upper limit is below the lower limit" });
    });
  });

type PanelLike = { creatinine?: { value?: string }; lfts?: Record<string, { value?: string }>; other?: unknown[] } | undefined;
const hasLabValues = (v: unknown) => {
  const l = v as PanelLike;
  return !!l && (!!l.creatinine?.value || Object.values(l.lfts ?? {}).some((r) => !!r?.value) || (l.other?.length ?? 0) > 0);
};
/** Registration with an optional baseline lab panel (ignored when nothing was entered). */
export const patientCreateSchema = z.object({ patient: patientSchema, labs: z.preprocess((v) => (hasLabValues(v) ? v : undefined), labPanelSchema.optional()) });

// ───────── Medications ─────────

export const ROUTES = ["Oral", "Intravenous", "Intramuscular", "Subcutaneous", "Topical", "Inhaled", "Transdermal", "Rectal", "Sublingual", "Other"] as const;

export const medicationSchema = z
  .object({
    genericName: req(100).min(2, "Enter the generic name"),
    brandName: text(60),
    strength: text(40),
    dosageForm: text(40),
    dose: req(60),
    frequency: req(60),
    route: z.enum(ROUTES, { message: "Select a route" }),
    indication: text(120),
    startDate: isoDate,
    stopDate: optDate,
    doseChanges: z.array(z.object({ date: isoDate, oldDose: req(60), newDose: req(60), reason: text(200) })).max(30),
  })
  .superRefine((m, ctx) => {
    if (m.stopDate && m.stopDate < m.startDate) ctx.addIssue({ code: "custom", path: ["stopDate"], message: "Stop date is before the start date" });
    m.doseChanges.forEach((c, i) => {
      if (c.date < m.startDate || (m.stopDate && c.date > m.stopDate))
        ctx.addIssue({ code: "custom", path: ["doseChanges", i, "date"], message: "Dose change must fall between start and stop dates" });
    });
  });

// ───────── ADR ─────────

export const SEVERITIES = [
  { value: "MILD", label: "Mild" },
  { value: "MODERATE", label: "Moderate" },
  { value: "SEVERE", label: "Severe" },
  { value: "LIFE_THREATENING", label: "Life-threatening" },
] as const;

// ICH E2A seriousness criteria.
export const SERIOUSNESS = [
  { value: "DEATH", label: "Resulted in death" },
  { value: "LIFE_THREATENING", label: "Life-threatening" },
  { value: "HOSPITALISATION", label: "Required or prolonged hospitalisation" },
  { value: "DISABILITY", label: "Persistent or significant disability / incapacity" },
  { value: "CONGENITAL_ANOMALY", label: "Congenital anomaly / birth defect" },
  { value: "MEDICALLY_IMPORTANT", label: "Other medically important event" },
] as const;

export const DECHALLENGE = [
  { value: "IMPROVED", label: "Improved after stopping" },
  { value: "NOT_IMPROVED", label: "Did not improve" },
  { value: "UNKNOWN", label: "Outcome unknown" },
] as const;
export const RECHALLENGE = [
  { value: "RECURRED", label: "Reaction recurred" },
  { value: "DID_NOT_RECUR", label: "Did not recur" },
  { value: "UNKNOWN", label: "Outcome unknown" },
] as const;

export const adrSchema = z
  .object({
    reactionName: req(120).min(2, "Describe the reaction"),
    reactionKey: z.string(),
    manifestations: req(2000),
    onsetDate: isoDate,
    durationDays: optNumber(0, 3650, "days").refine((v) => v == null || Number.isInteger(v), "Whole days only"),
    severity: z.enum(["MILD", "MODERATE", "SEVERE", "LIFE_THREATENING"], { message: "Select severity" }),
    seriousness: z.array(z.enum(SERIOUSNESS.map((s) => s.value) as [string, ...string[]])),
    relatedLabFindings: text(1000),
    previousSimilar: text(500),
    dechallengeDone: z.boolean(),
    dechallengeOutcome: z.union([z.literal(""), z.enum(["IMPROVED", "NOT_IMPROVED", "UNKNOWN"])]),
    dechallengeDrugId: z.string(),
    rechallengeDone: z.boolean(),
    rechallengeOutcome: z.union([z.literal(""), z.enum(["RECURRED", "DID_NOT_RECUR", "UNKNOWN"])]),
    rechallengeDrugId: z.string(),
    worsenedAfterDrugIds: z.array(z.string()).max(30),
  })
  .superRefine((a, ctx) => {
    if (a.dechallengeDone && !a.dechallengeOutcome) ctx.addIssue({ code: "custom", path: ["dechallengeOutcome"], message: "Select the dechallenge outcome" });
    if (a.dechallengeDone && !a.dechallengeDrugId) ctx.addIssue({ code: "custom", path: ["dechallengeDrugId"], message: "Select the medicine that was stopped" });
    if (a.rechallengeDone && !a.rechallengeOutcome) ctx.addIssue({ code: "custom", path: ["rechallengeOutcome"], message: "Select the rechallenge outcome" });
    if (a.rechallengeDone && !a.rechallengeDrugId) ctx.addIssue({ code: "custom", path: ["rechallengeDrugId"], message: "Select the medicine that was restarted" });
  });

// ───────── Causality & report ─────────

const tri = z.enum(["MET", "UNMET", "UNKNOWN"]);
export const WHO_CATEGORIES = ["CERTAIN", "PROBABLE", "POSSIBLE", "UNLIKELY", "CONDITIONAL", "UNASSESSABLE"] as const;

export const assessmentSchema = z.object({
  naranjo: z.record(z.enum(["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"]), z.enum(["YES", "NO", "DONT_KNOW"])),
  who: z.record(z.enum(["TIME_RELATIONSHIP", "NOT_EXPLAINED_BY_OTHER", "WITHDRAWAL_RESPONSE", "DEFINITIVE", "RECHALLENGE", "SUFFICIENT_INFORMATION", "ADDITIONAL_DATA_PENDING"]), tri),
  whoConfirmed: z.union([z.literal(""), z.enum(WHO_CATEGORIES)]),
  note: text(1000),
});

export const finaliseSchema = z.object({
  finalAssessment: z.string().trim().min(20, "Write the final assessment (at least 20 characters)").max(5000),
  attest: z.literal(true, { message: "You must confirm the attestation" }),
  password: z.string().min(1, "Re-enter your password").max(128),
});

export const emptyMedication = (): MedicationInput => ({
  genericName: "", brandName: "", strength: "", dosageForm: "", dose: "", frequency: "", route: "Oral", indication: "",
  startDate: "", stopDate: "", doseChanges: [],
});

export const emptyAdr = (): AdrInput => ({
  reactionName: "", reactionKey: "", manifestations: "", onsetDate: "", durationDays: "", severity: "MODERATE", seriousness: [],
  relatedLabFindings: "", previousSimilar: "", dechallengeDone: false, dechallengeOutcome: "", dechallengeDrugId: "",
  rechallengeDone: false, rechallengeOutcome: "", rechallengeDrugId: "", worsenedAfterDrugIds: [],
});

export type PatientInput = z.input<typeof patientSchema>;
export type LabPanelInput = z.input<typeof labPanelSchema>;
export type MedicationInput = z.input<typeof medicationSchema>;
export type AdrInput = z.input<typeof adrSchema>;
export type AssessmentInput = z.input<typeof assessmentSchema>;
export type FinaliseInput = z.input<typeof finaliseSchema>;

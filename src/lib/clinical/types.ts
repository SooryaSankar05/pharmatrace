// Plain input shapes for the clinical engine. Structurally compatible with the Prisma models,
// so DB rows can be passed straight in, and trivially built by hand in tests.

export type Sex = "MALE" | "FEMALE";

export type Lab = {
  code?: string | null;
  name: string;
  value: number;
  unit: string;
  refLow?: number | null;
  refHigh?: number | null;
  takenAt: Date;
};

export type DoseChange = { date: Date; oldDose: string; newDose: string; reason?: string | null };

export type Med = {
  id: string;
  drugKey?: string | null;
  genericName: string;
  dose: string;
  startDate: Date;
  stopDate?: Date | null;
  doseChanges: DoseChange[];
};

export type Adr = {
  reactionName: string;
  reactionKey?: string | null;
  onsetDate: Date;
  relatedLabFindings?: string | null;
  dechallengeDone: boolean;
  dechallengeOutcome?: "IMPROVED" | "NOT_IMPROVED" | "UNKNOWN" | null;
  dechallengeDrugId?: string | null;
  rechallengeDone: boolean;
  rechallengeOutcome?: "RECURRED" | "DID_NOT_RECUR" | "UNKNOWN" | null;
  rechallengeDrugId?: string | null;
  /** Medication ids started after onset that the reaction worsened after. */
  worsenedAfterDrugIds?: string[] | null;
};

export type PatientCtx = {
  ageYears: number;
  sex: Sex;
  weightKg?: number | null;
  heightCm?: number | null;
  egfrOverride?: number | null;
  conditions: { name: string; conditionKey?: string | null }[];
  allergies: { allergen: string; reactionType: string }[];
  labs: Lab[];
};

export type Tri = "MET" | "UNMET" | "UNKNOWN";

export const DAY_MS = 86_400_000;
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS);

/** Most recent lab with this code, optionally on or before a date. */
export const latestLab = (labs: Lab[], code: string, onOrBefore?: Date) =>
  labs
    .filter((l) => l.code === code && (!onOrBefore || l.takenAt <= onOrBefore))
    .sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime())[0];

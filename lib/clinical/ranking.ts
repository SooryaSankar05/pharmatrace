import type { NaranjoAnswers, NaranjoCategory } from "./naranjo";
import type { TemporalStatus } from "./temporal";
import type { WhoCategory } from "./whoUmc";

// Suspect ranking – transparent, documented weights (shown to the pharmacist on expand):
//   score = Naranjo total
//         + 2 if the drug is the affected (object) drug of an interaction active at onset that raises this reaction
//         + 1 if it is the precipitant of such an interaction (interaction points capped at +2)
//         + 1 per matched patient risk factor for this drug–reaction (capped at +2)
//   Drugs whose timing is NOT_COMPATIBLE are always listed last.
// Uncertainty points: +1 per "Don't know" on the key Naranjo questions (Q2 timing, Q3 dechallenge,
// Q5 alternatives, Q10 objective evidence), +1 per important missing item (max 3), +2 for demo
// data, +2 if the drug is not in the knowledge base. ≥5 High, 3–4 Moderate, ≤2 Low.
// The list is not ranked when every suspect scores ≤0 on Naranjo or every suspect has High uncertainty.

export const RANKING_WEIGHTS = {
  interactionObject: 2,
  interactionPrecipitant: 1,
  interactionCap: 2,
  perRiskFactor: 1,
  riskFactorCap: 2,
  uncertainty: { perKeyUnknown: 1, perMissingImportant: 1, missingCap: 3, demoData: 2, notInKnowledgeBase: 2, high: 5, moderate: 3 },
} as const;

const KEY_QUESTIONS = ["q2", "q3", "q5", "q10"] as const;

export type SuspectInput = {
  medicationId: string;
  name: string;
  naranjo: { answers: NaranjoAnswers; total: number; category: NaranjoCategory };
  whoSuggested: WhoCategory;
  whoConfirmed?: WhoCategory | null;
  temporal: TemporalStatus;
  knownAssociation: boolean;
  inKnowledgeBase: boolean;
  interactionRoles: { interactionId: string; role: "OBJECT" | "PRECIPITANT"; label: string }[];
  riskFactors: string[];
};

export type Uncertainty = "High" | "Moderate" | "Low";
export type BreakdownItem = { label: string; points: number };

export type RankedSuspect = SuspectInput & {
  score: number;
  breakdown: BreakdownItem[];
  contributorLabel: string;
  uncertainty: Uncertainty;
  uncertaintyReasons: string[];
  rank?: number;
};

export type RankingResult =
  | { ranked: true; suspects: RankedSuspect[] }
  | { ranked: false; reason: string; suspects: RankedSuspect[] };

const LABEL_FROM_WHO: Record<WhoCategory, string> = {
  CERTAIN: "Highly probable contributor",
  PROBABLE: "Probable contributor",
  POSSIBLE: "Possible contributor",
  UNLIKELY: "Unlikely contributor",
  CONDITIONAL: "Insufficient evidence",
  UNASSESSABLE: "Insufficient evidence",
};
const LABEL_FROM_NARANJO: Record<NaranjoCategory, string> = {
  Definite: "Highly probable contributor",
  Probable: "Probable contributor",
  Possible: "Possible contributor",
  Doubtful: "Unlikely contributor",
};

/** Wording never says "cause" or "responsible". Pharmacist-confirmed WHO-UMC wins over Naranjo. */
export const contributorLabel = (s: Pick<SuspectInput, "whoConfirmed" | "naranjo">) =>
  s.whoConfirmed ? LABEL_FROM_WHO[s.whoConfirmed] : LABEL_FROM_NARANJO[s.naranjo.category];

export function scoreSuspect(s: SuspectInput, ctx: { isDemo: boolean; missingImportant: number }): RankedSuspect {
  const W = RANKING_WEIGHTS;
  const breakdown: BreakdownItem[] = [{ label: `Naranjo total (${s.naranjo.category})`, points: s.naranjo.total }];

  let ix = 0;
  for (const r of s.interactionRoles) {
    const p = r.role === "OBJECT" ? W.interactionObject : W.interactionPrecipitant;
    const add = Math.min(p, W.interactionCap - ix);
    if (add > 0) breakdown.push({ label: `Interaction (${r.role === "OBJECT" ? "affected drug" : "precipitant"}): ${r.label}`, points: add });
    ix += add;
  }
  s.riskFactors.slice(0, W.riskFactorCap).forEach((rf) => breakdown.push({ label: `Risk factor: ${rf}`, points: W.perRiskFactor }));

  const U = W.uncertainty;
  const reasons: string[] = [];
  const unknownKeys = KEY_QUESTIONS.filter((q) => s.naranjo.answers[q].answer === "DONT_KNOW");
  if (unknownKeys.length) reasons.push(`Unknown: ${unknownKeys.map((q) => q.toUpperCase()).join(", ")}`);
  const missing = Math.min(ctx.missingImportant, U.missingCap);
  if (missing) reasons.push(`${ctx.missingImportant} important item(s) of missing information`);
  if (ctx.isDemo) reasons.push("Based on demonstration data");
  if (!s.inKnowledgeBase) reasons.push("Medicine not in the knowledge base");
  const points = unknownKeys.length * U.perKeyUnknown + missing * U.perMissingImportant + (ctx.isDemo ? U.demoData : 0) + (s.inKnowledgeBase ? 0 : U.notInKnowledgeBase);

  return {
    ...s,
    score: breakdown.reduce((t, b) => t + b.points, 0),
    breakdown,
    contributorLabel: contributorLabel(s),
    uncertainty: points >= U.high ? "High" : points >= U.moderate ? "Moderate" : "Low",
    uncertaintyReasons: reasons,
  };
}

export function rankSuspects(suspects: SuspectInput[], ctx: { isDemo: boolean; missingImportant: number }): RankingResult {
  const scored = suspects.map((s) => scoreSuspect(s, ctx));
  const sorted = [...scored].sort(
    (a, b) =>
      Number(a.temporal === "NOT_COMPATIBLE") - Number(b.temporal === "NOT_COMPATIBLE") ||
      b.score - a.score ||
      b.naranjo.total - a.naranjo.total ||
      a.name.localeCompare(b.name),
  );
  if (!sorted.length) return { ranked: false, reason: "No candidate medicines to assess.", suspects: [] };
  if (sorted.every((s) => s.naranjo.total <= 0))
    return { ranked: false, reason: "Evidence too thin to rank: every candidate scores ≤0 (Doubtful) on Naranjo.", suspects: sorted };
  if (sorted.every((s) => s.uncertainty === "High"))
    return { ranked: false, reason: "Evidence too thin to rank: uncertainty is high for every candidate. Complete the missing information first.", suspects: sorted };
  return { ranked: true, suspects: sorted.map((s, i) => ({ ...s, rank: i + 1 })) };
}

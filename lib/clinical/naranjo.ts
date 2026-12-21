import type { ReactionTerm } from "@/lib/knowledge/types";
import type { TemporalResult } from "./temporal";
import type { Adr, Med, PatientCtx } from "./types";

// Naranjo CA et al. Clin Pharmacol Ther 1981;30:239–45. "Don't know" scores 0 for every question.
export const NARANJO_QUESTIONS = [
  { id: "q1", text: "Are there previous conclusive reports on this reaction?", yes: 1, no: 0 },
  { id: "q2", text: "Did the adverse event appear after the suspected drug was administered?", yes: 2, no: -1 },
  { id: "q3", text: "Did the adverse reaction improve when the drug was discontinued or a specific antagonist was administered?", yes: 1, no: 0 },
  { id: "q4", text: "Did the adverse reaction reappear when the drug was readministered?", yes: 2, no: -1 },
  { id: "q5", text: "Are there alternative causes (other than the drug) that could on their own have caused the reaction?", yes: -1, no: 2 },
  { id: "q6", text: "Did the reaction reappear when a placebo was given?", yes: -1, no: 1 },
  { id: "q7", text: "Was the drug detected in the blood (or other fluids) in concentrations known to be toxic?", yes: 1, no: 0 },
  { id: "q8", text: "Was the reaction more severe when the dose was increased, or less severe when the dose was decreased?", yes: 1, no: 0 },
  { id: "q9", text: "Did the patient have a similar reaction to the same or similar drugs in any previous exposure?", yes: 1, no: 0 },
  { id: "q10", text: "Was the adverse event confirmed by any objective evidence?", yes: 1, no: 0 },
] as const;

export type NaranjoQid = (typeof NARANJO_QUESTIONS)[number]["id"];
export type NaranjoAnswer = "YES" | "NO" | "DONT_KNOW";
export type NaranjoAnswerDetail = { answer: NaranjoAnswer; source: string; overridden: boolean };
export type NaranjoAnswers = Record<NaranjoQid, NaranjoAnswerDetail>;
export type NaranjoCategory = "Definite" | "Probable" | "Possible" | "Doubtful";

export const questionScore = (qid: NaranjoQid, a: NaranjoAnswer) => {
  const q = NARANJO_QUESTIONS.find((x) => x.id === qid)!;
  return a === "YES" ? q.yes : a === "NO" ? q.no : 0;
};

export const naranjoTotal = (answers: Record<NaranjoQid, NaranjoAnswer>) =>
  NARANJO_QUESTIONS.reduce((s, q) => s + questionScore(q.id, answers[q.id]), 0);

/** ≥9 Definite, 5–8 Probable, 1–4 Possible, ≤0 Doubtful. */
export const naranjoCategory = (total: number): NaranjoCategory =>
  total >= 9 ? "Definite" : total >= 5 ? "Probable" : total >= 1 ? "Possible" : "Doubtful";

export type NaranjoPrefillInput = {
  med: Med;
  adr: Adr;
  patient: PatientCtx;
  reaction?: ReactionTerm;
  /** Quote/source if the knowledge base lists this drug–reaction association. */
  knownAssociationSource?: string;
  temporal: TemporalResult;
  alternatives: string[];
};

const dk = (source: string): NaranjoAnswerDetail => ({ answer: "DONT_KNOW", source, overridden: false });
const yes = (source: string): NaranjoAnswerDetail => ({ answer: "YES", source, overridden: false });
const no = (source: string): NaranjoAnswerDetail => ({ answer: "NO", source, overridden: false });

/** Pre-fill answers from recorded data; every answer records where it came from. */
export function prefillNaranjo(x: NaranjoPrefillInput): NaranjoAnswers {
  const { med, adr, patient } = x;

  const q3 = !adr.dechallengeDone
    ? dk("Dechallenge not recorded")
    : adr.dechallengeDrugId !== med.id
      ? dk("Dechallenge recorded for a different medicine")
      : adr.dechallengeOutcome === "IMPROVED"
        ? yes("Dechallenge: improved after stopping this medicine")
        : adr.dechallengeOutcome === "NOT_IMPROVED"
          ? no("Dechallenge: did not improve after stopping this medicine")
          : dk("Dechallenge outcome unknown");

  const q4 = !adr.rechallengeDone
    ? dk("Rechallenge not recorded")
    : adr.rechallengeDrugId !== med.id
      ? dk("Rechallenge recorded for a different medicine")
      : adr.rechallengeOutcome === "RECURRED"
        ? yes("Rechallenge: reaction recurred")
        : adr.rechallengeOutcome === "DID_NOT_RECUR"
          ? no("Rechallenge: reaction did not recur")
          : dk("Rechallenge outcome unknown");

  const levelCode = med.drugKey ? `${med.drugKey.toUpperCase()}_LEVEL` : undefined;
  const level = levelCode && patient.labs.find((l) => l.code === levelCode && l.refHigh != null);
  const q7 = !level
    ? dk("No drug level on record")
    : level.value > level.refHigh!
      ? yes(`${level.name} ${level.value} ${level.unit} above reference (${level.refHigh})`)
      : no(`${level.name} ${level.value} ${level.unit} within reference`);

  const name = med.genericName.toLowerCase();
  const allergy = patient.allergies.find((a) => a.allergen.toLowerCase().includes(name) || (med.drugKey && a.allergen.toLowerCase().includes(med.drugKey)));
  const q9 = allergy ? yes(`Recorded allergy/intolerance: ${allergy.allergen} (${allergy.reactionType})`) : dk("No previous reaction to this drug recorded");

  // Objective evidence: an out-of-range lab for this reaction from 7 days before onset onwards.
  const from = new Date(adr.onsetDate.getTime() - 7 * 86_400_000);
  const objective = (x.reaction?.objectiveLabCodes ?? [])
    .flatMap((code) => patient.labs.filter((l) => l.code === code && l.takenAt >= from))
    .find((l) => (l.refHigh != null && l.value > l.refHigh) || (l.refLow != null && l.value < l.refLow));
  const q10 = objective
    ? yes(`${objective.name} ${objective.value} ${objective.unit} outside reference range on ${objective.takenAt.toISOString().slice(0, 10)}`)
    : dk(adr.relatedLabFindings ? "Related lab findings recorded as free text – confirm" : "No abnormal objective test linked to this reaction");

  return {
    q1: x.knownAssociationSource ? yes(`Listed in reference: ${x.knownAssociationSource}`) : dk("Not listed in the knowledge base – check other references"),
    q2:
      x.temporal.exposurePrecededOnset === true
        ? yes(x.temporal.reason)
        : x.temporal.exposurePrecededOnset === false
          ? no(x.temporal.reason)
          : dk("Timing could not be determined"),
    q3,
    q4,
    q5: x.alternatives.length ? yes(`Alternative explanations identified: ${x.alternatives.join("; ")}`) : dk("None identified in the recorded data – pharmacist to confirm"),
    q6: dk("Placebo challenge not applicable/recorded"),
    q7,
    q8: dk("Dose–response not determinable from recorded data"),
    q9,
    q10,
  };
}

/** Apply pharmacist overrides on top of the pre-fill; overridden answers are flagged for the audit log. */
export function applyNaranjoOverrides(prefill: NaranjoAnswers, overrides: Partial<Record<NaranjoQid, NaranjoAnswer>>): NaranjoAnswers {
  const out = { ...prefill };
  for (const [qid, answer] of Object.entries(overrides) as [NaranjoQid, NaranjoAnswer][])
    if (answer && answer !== prefill[qid].answer) out[qid] = { answer, source: "Pharmacist override", overridden: true };
  return out;
}

export const scoreNaranjo = (answers: NaranjoAnswers) => {
  const total = naranjoTotal(Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.answer])) as Record<NaranjoQid, NaranjoAnswer>);
  return { total, category: naranjoCategory(total) };
};

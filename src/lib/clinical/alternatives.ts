import type { ConditionCause, DrugEntry, Evidence, ReactionTerm } from "@/lib/knowledge/types";
import type { LiverAssessment } from "./liver";
import type { RenalAssessment } from "./renal";
import { latestLab, type Adr, type Med, type PatientCtx } from "./types";

export type AlternativeExplanation = {
  kind: "DRUG" | "CONDITION" | "LAB";
  label: string;
  detail: string;
  medicationId?: string;
  evidence?: Evidence;
};

/**
 * Rule E: other drugs, conditions and lab abnormalities that could also explain the reaction.
 * Drug alternatives come from the knowledge base ADR profiles; condition/lab ones from the stored
 * condition→reaction mapping. Per-suspect lists exclude the suspect itself (see forSuspect).
 */
export function findAlternatives(x: {
  reactionKey?: string | null;
  meds: { med: Med; drug?: DrugEntry }[];
  patient: PatientCtx;
  causes: ConditionCause[];
  onset: Date;
}): AlternativeExplanation[] {
  if (!x.reactionKey) return [];
  const out: AlternativeExplanation[] = [];
  for (const { med, drug } of x.meds) {
    const adr = drug?.adverseEffects.find((a) => a.reactionKey === x.reactionKey);
    if (adr && med.startDate <= x.onset)
      out.push({ kind: "DRUG", label: med.genericName, detail: "Reaction listed in this medicine's reference information", medicationId: med.id, evidence: adr.evidence });
  }
  for (const c of x.causes.filter((c) => c.reactionKey === x.reactionKey)) {
    if (c.trigger.kind === "CONDITION") {
      const key = c.trigger.conditionKey;
      const cond = x.patient.conditions.find((pc) => pc.conditionKey === key);
      if (cond) out.push({ kind: "CONDITION", label: cond.name, detail: c.note, evidence: c.evidence });
    } else {
      const lab = latestLab(x.patient.labs, c.trigger.code, x.onset);
      const abnormal =
        lab && (c.trigger.direction === "HIGH" ? lab.refHigh != null && lab.value > lab.refHigh : lab.refLow != null && lab.value < lab.refLow);
      if (lab && abnormal) out.push({ kind: "LAB", label: `${lab.name} ${lab.value} ${lab.unit}`, detail: c.note, evidence: c.evidence });
    }
  }
  return out;
}

export const forSuspect = (all: AlternativeExplanation[], medicationId: string) => all.filter((a) => a.medicationId !== medicationId);

export type MissingItem = { id: string; text: string; importance: "IMPORTANT" | "INFO" };

/** Always-shown checklist of information that would strengthen the assessment. */
export function missingInformation(x: {
  adr: Adr;
  reaction?: ReactionTerm;
  meds: { med: Med; drug?: DrugEntry }[];
  patient: PatientCtx;
  renal: RenalAssessment;
  liver: LiverAssessment;
}): MissingItem[] {
  const out: MissingItem[] = [];
  const add = (id: string, text: string, importance: MissingItem["importance"] = "IMPORTANT") => out.push({ id, text, importance });
  const { adr, patient } = x;

  if (!x.reaction) add("REACTION_UNMAPPED", `Reaction "${adr.reactionName}" is not mapped to the knowledge base – known-association checks are limited`);
  x.renal.missing.forEach((m, i) => add(`RENAL_${i}`, m));
  const lftCodes = ["ALT", "AST", "ALP", "BILIRUBIN"];
  if (!patient.labs.some((l) => l.code && lftCodes.includes(l.code))) add("NO_LFTS", "No liver function tests on record");
  else if (!patient.labs.some((l) => l.code && lftCodes.includes(l.code) && l.takenAt < adr.onsetDate)) add("NO_BASELINE_LFTS", "No baseline LFTs before onset");
  x.liver.missing.filter((m) => m !== "No liver function tests on record").forEach((m, i) => add(`LIVER_${i}`, m, "INFO"));

  const codes = x.reaction?.objectiveLabCodes ?? [];
  const from = new Date(adr.onsetDate.getTime() - 7 * 86_400_000);
  if (codes.length && !patient.labs.some((l) => l.code && codes.includes(l.code) && l.takenAt >= from))
    add("NO_OBJECTIVE_LAB", `No ${codes.join("/")} result around onset to confirm the reaction objectively`);

  if (!adr.dechallengeDone) add("DECHALLENGE_UNKNOWN", "Dechallenge not done or not recorded");
  else if (!adr.dechallengeOutcome || adr.dechallengeOutcome === "UNKNOWN") add("DECHALLENGE_OUTCOME_UNKNOWN", "Dechallenge outcome unknown");
  else if (!adr.dechallengeDrugId) add("DECHALLENGE_DRUG_UNKNOWN", "Dechallenge recorded without the medicine that was stopped");
  if (!adr.rechallengeDone) add("RECHALLENGE_UNKNOWN", "No rechallenge information (often appropriately not done)", "INFO");

  const notInKb = x.meds.filter((m) => !m.drug).map((m) => m.med.genericName);
  if (notInKb.length) add("NOT_IN_KB", `Not in the knowledge base: ${notInKb.join(", ")} – check a validated reference`);
  if (!patient.conditions.length) add("NO_CONDITIONS", "No medical conditions recorded – alternative causes may be missed", "INFO");
  return out;
}

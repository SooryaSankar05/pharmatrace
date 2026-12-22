import type { ConditionCause, DrugEntry, InteractionEntry, ReactionTerm, SourceRef } from "@/lib/knowledge/types";
import { findAlternatives, forSuspect, missingInformation } from "./alternatives";
import { findInteractions } from "./interactions";
import { assessLiver, hasLiverDisease } from "./liver";
import { applyNaranjoOverrides, prefillNaranjo, scoreNaranjo, type NaranjoAnswer, type NaranjoAnswers, type NaranjoQid } from "./naranjo";
import { rankSuspects, type SuspectInput } from "./ranking";
import { assessRenal } from "./renal";
import { matchRiskFactors, organFlagsFor } from "./riskFactors";
import { assessTemporal } from "./temporal";
import type { Adr, Med, PatientCtx, Tri } from "./types";
import { applyWhoOverrides, criteriaValues, prefillWhoUmc, suggestWhoUmc, type WhoCategory, type WhoCriteria, type WhoCriterionId } from "./whoUmc";

// Composes the pure clinical modules for one ADR case. Everything is recomputed from the recorded
// data on each call; only pharmacist overrides/confirmations are stored (SuspectAssessment).

export type KnowledgeBundle = {
  isDemo: boolean;
  /** Knowledge-base entry per medication id (absent = not in the knowledge base). */
  drugs: Record<string, DrugEntry | undefined>;
  reaction?: ReactionTerm;
  interactions: InteractionEntry[];
  causes: ConditionCause[];
  sources: Record<string, SourceRef | undefined>;
};

export type StoredAssessment = {
  medicationId: string;
  naranjoAnswers: unknown;
  whoUmcCriteria: unknown;
  whoUmcConfirmed?: WhoCategory | null;
};

type Overridable = Record<string, { overridden?: boolean; answer?: string; value?: string }>;
const naranjoOverridesOf = (stored: unknown) =>
  Object.fromEntries(Object.entries((stored ?? {}) as Overridable).filter(([, v]) => v?.overridden).map(([k, v]) => [k, v.answer])) as Partial<Record<NaranjoQid, NaranjoAnswer>>;
const whoOverridesOf = (stored: unknown) =>
  Object.fromEntries(Object.entries((stored ?? {}) as Overridable).filter(([, v]) => v?.overridden).map(([k, v]) => [k, v.value])) as Partial<Record<WhoCriterionId, Tri>>;

export function evaluateCase<M extends Med>(x: { patient: PatientCtx; meds: M[]; adr: Adr; kb: KnowledgeBundle; stored?: StoredAssessment[]; asOf?: Date }) {
  const { patient, meds, adr, kb } = x;
  const asOf = x.asOf ?? new Date();
  const renal = assessRenal(patient);
  const liver = assessLiver(patient);
  const liverDisease = hasLiverDisease(patient);
  const withDrug = meds.map((med) => ({ med, drug: kb.drugs[med.id] }));

  const interactions = findInteractions(meds, kb.interactions, adr.onsetDate, asOf);
  const alternatives = findAlternatives({ reactionKey: adr.reactionKey, meds: withDrug, patient, causes: kb.causes, onset: adr.onsetDate });
  const missing = missingInformation({ adr, reaction: kb.reaction, meds: withDrug, patient, renal, liver });
  const organFlags = withDrug.flatMap(({ med, drug }) => (drug ? organFlagsFor(med, drug, renal, liver, liverDisease) : []));

  // Interactions that were active at onset and raise this reaction.
  const relevant = interactions.filter((f) => f.activeAtOnset && !!adr.reactionKey && f.interaction.reactionKeys.includes(adr.reactionKey));
  const worsened = new Set(adr.worsenedAfterDrugIds ?? []);
  const isCandidate = (m: M) => m.startDate <= adr.onsetDate || worsened.has(m.id);

  const suspects = withDrug.filter(({ med }) => isCandidate(med)).map(({ med, drug }) => {
    const profile = drug?.adverseEffects.find((a) => a.reactionKey === adr.reactionKey);
    const src = drug && kb.sources[drug.sourceKey];
    const interactingStarts = relevant
      .filter((f) => f.object.id === med.id && f.precipitant.startDate > med.startDate)
      .map((f) => ({ date: f.precipitant.startDate, label: `${f.precipitant.genericName} started` }));
    const temporal = assessTemporal(med, adr.onsetDate, { latency: profile?.latency, worsenedAfterStart: worsened.has(med.id), interactingStarts });
    const alts = forSuspect(alternatives, med.id).map((a) => a.label);

    const naranjoPrefill = prefillNaranjo({
      med, adr, patient, reaction: kb.reaction, temporal, alternatives: alts,
      knownAssociationSource: profile ? `${src?.title ?? drug!.sourceKey} (${profile.evidence.section.replaceAll("_", " ")})` : undefined,
    });
    const whoPrefill = prefillWhoUmc({ med, adr, temporal, alternatives: alts });
    const stored = x.stored?.find((s) => s.medicationId === med.id);
    const naranjoAnswers: NaranjoAnswers = applyNaranjoOverrides(naranjoPrefill, naranjoOverridesOf(stored?.naranjoAnswers));
    const whoCriteria: WhoCriteria = applyWhoOverrides(whoPrefill, whoOverridesOf(stored?.whoUmcCriteria));
    const whoSuggestion = suggestWhoUmc(criteriaValues(whoCriteria));

    const riskFactors = profile?.riskFactors ? matchRiskFactors(profile.riskFactors.factors, patient, renal) : [];
    const interactionRoles = relevant.flatMap((f) => {
      const label = `${f.precipitant.genericName} + ${f.object.genericName} (${f.interaction.severity.toLowerCase()})`;
      if (f.object.id === med.id) return [{ interactionId: f.interaction.id, role: "OBJECT" as const, label }];
      if (f.precipitant.id === med.id)
        return [{ interactionId: f.interaction.id, role: f.interaction.direction === "mutual" ? ("OBJECT" as const) : ("PRECIPITANT" as const), label }];
      return [];
    });

    const input: SuspectInput = {
      medicationId: med.id,
      name: med.genericName,
      naranjo: { answers: naranjoAnswers, ...scoreNaranjo(naranjoAnswers) },
      whoSuggested: whoSuggestion.category,
      whoConfirmed: stored?.whoUmcConfirmed ?? null,
      temporal: temporal.status,
      knownAssociation: !!profile,
      inKnowledgeBase: !!drug,
      interactionRoles,
      riskFactors: riskFactors.map((r) => r.description),
    };
    return { med, drug, profile, temporal, naranjoPrefill, whoPrefill, whoCriteria, whoSuggestion, riskFactors, input, saved: !!stored };
  });

  const excluded = meds.filter((m) => !isCandidate(m));
  const missingImportant = missing.filter((m) => m.importance === "IMPORTANT").length;
  const ranking = rankSuspects(suspects.map((s) => s.input), { isDemo: kb.isDemo, missingImportant });

  return { renal, liver, liverDisease, interactions, relevantInteractions: relevant, alternatives, missing, organFlags, suspects, excluded, ranking };
}

export type CaseEvaluation<M extends Med = Med> = ReturnType<typeof evaluateCase<M>>;

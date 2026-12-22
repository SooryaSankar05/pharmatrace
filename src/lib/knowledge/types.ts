// Drug-knowledge contract. Every clinical fact carries the evidence it came from, so a licensed
// source (Lexicomp, Micromedex, Stockley's, BNF) can replace the demo data behind KnowledgeProvider.

export type LabelSection =
  | "boxed_warning"
  | "contraindications"
  | "warnings_and_cautions"
  | "warnings"
  | "precautions"
  | "adverse_reactions"
  | "drug_interactions"
  | "use_in_specific_populations"
  | "dosage_and_administration";

/** A verbatim quote (whitespace-normalised) from a snapshotted source document. */
export type Evidence = { sourceKey: string; section: LabelSection; quote: string };

export type SourceRef = {
  key: string;
  title: string;
  url: string;
  kind: "FDA label (DailyMed)";
  setId: string;
  effectiveTime: string;
};

export type ReactionTerm = {
  key: string;
  name: string;
  synonyms: string[];
  /** Lab codes that give objective evidence of this reaction (Naranjo Q10). */
  objectiveLabCodes: string[];
};

export type RiskFactor =
  | { kind: "AGE_MIN"; years: number }
  | { kind: "ADVANCED_AGE" } // label gives no number; app convention ≥65 (see lib/clinical/riskFactors.ts)
  | { kind: "RENAL_IMPAIRMENT" }
  | { kind: "CONDITION"; conditionKey: string }
  | { kind: "LAB_LOW"; code: string }
  | { kind: "LOW_BODY_WEIGHT" };

export type AdrProfileEntry = {
  reactionKey: string;
  evidence: Evidence;
  /** Characteristic latency, only when a source states it. Absent = unknown. */
  latency?: { minDays: number; maxDays: number; evidence: Evidence };
  riskFactors?: { factors: RiskFactor[]; evidence: Evidence };
};

export type OrganThreshold = { measure: "CrCl" | "eGFR"; op: "<" | "<="; value: number };

export type OrganFlag = {
  organ: "RENAL" | "HEPATIC";
  /** Our neutral summary; always framed as "review dose – pharmacist decision". */
  summary: string;
  /** Absent = applies to any impairment (renal: eGFR < 60; hepatic: abnormal LFTs or liver disease). */
  threshold?: OrganThreshold;
  /** Set when the threshold is an app convention rather than a number stated in the source. */
  thresholdNote?: string;
  evidence: Evidence;
};

export type DrugEntry = {
  key: string;
  genericName: string;
  synonyms: string[];
  sourceKey: string;
  verified: boolean;
  adverseEffects: AdrProfileEntry[];
  organFlags: OrganFlag[];
};

export type InteractionSeverity = "HIGH" | "MODERATE" | "LOW";

export type InteractionEntry = {
  id: string;
  /** Precipitant drug and the drug whose effect or exposure changes. */
  precipitant: string;
  object: string;
  /** "mutual" when both drugs contribute equally (e.g. additive hyperkalaemia). */
  direction: "one-way" | "mutual";
  mechanism: string;
  consequence: string;
  /** Reactions whose likelihood the interaction raises in the object drug. */
  reactionKeys: string[];
  severity: InteractionSeverity;
  severityBasis: string;
  evidenceLevel: string;
  evidence: Evidence[];
  verified: boolean;
};

export type ConditionCause = {
  trigger: { kind: "CONDITION"; conditionKey: string } | { kind: "LAB"; code: string; direction: "HIGH" | "LOW" };
  reactionKey: string;
  note: string;
  evidence: Evidence;
};

export interface KnowledgeProvider {
  readonly id: string;
  readonly name: string;
  /** True for the demo dataset: every result must show the DEMONSTRATION DATA badge. */
  readonly isDemo: boolean;
  listDrugs(): Promise<DrugEntry[]>;
  /** Resolve a generic/brand name or key to a drug entry. */
  findDrug(nameOrKey: string): Promise<DrugEntry | undefined>;
  listReactions(): Promise<ReactionTerm[]>;
  /** Map free-text reaction wording to a reaction term. */
  matchReaction(text: string): Promise<ReactionTerm | undefined>;
  /** Map a free-text condition name to a condition key used by risk factors / alternative causes. */
  matchCondition(text: string): Promise<string | undefined>;
  listInteractions(): Promise<InteractionEntry[]>;
  listConditionCauses(): Promise<ConditionCause[]>;
  getSource(key: string): Promise<SourceRef | undefined>;
}

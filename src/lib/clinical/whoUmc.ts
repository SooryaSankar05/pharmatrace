import type { TemporalResult } from "./temporal";
import type { Adr, Med, Tri } from "./types";

// WHO-UMC system for standardised case causality assessment (Uppsala Monitoring Centre).
export const WHO_CRITERIA = [
  { id: "TIME_RELATIONSHIP", text: "Event or laboratory abnormality with a plausible time relationship to drug intake" },
  { id: "NOT_EXPLAINED_BY_OTHER", text: "Cannot be explained by disease or other drugs" },
  { id: "WITHDRAWAL_RESPONSE", text: "Response to withdrawal plausible (pharmacologically, pathologically)" },
  { id: "DEFINITIVE", text: "Event definitive pharmacologically or phenomenologically (objective and specific medical disorder or recognised pharmacological phenomenon)" },
  { id: "RECHALLENGE", text: "Rechallenge satisfactory, if necessary" },
  { id: "SUFFICIENT_INFORMATION", text: "Sufficient information available to assess" },
  { id: "ADDITIONAL_DATA_PENDING", text: "More data essential for proper assessment, or additional data under examination" },
] as const;

export type WhoCriterionId = (typeof WHO_CRITERIA)[number]["id"];
export type WhoCriteria = Record<WhoCriterionId, { value: Tri; source: string; overridden: boolean }>;
export type WhoCategory = "CERTAIN" | "PROBABLE" | "POSSIBLE" | "UNLIKELY" | "CONDITIONAL" | "UNASSESSABLE";

export const WHO_LABELS: Record<WhoCategory, string> = {
  CERTAIN: "Certain",
  PROBABLE: "Probable / Likely",
  POSSIBLE: "Possible",
  UNLIKELY: "Unlikely",
  CONDITIONAL: "Conditional / Unclassified",
  UNASSESSABLE: "Unassessable / Unclassifiable",
};

export type WhoSuggestion = { category: WhoCategory; met: WhoCriterionId[]; unmet: WhoCriterionId[]; unknown: WhoCriterionId[]; rationale: string };

/**
 * Suggest a category from the criteria. The pharmacist must confirm or change it.
 *  - Insufficient information → Conditional if more data is pending, else Unassessable
 *  - Implausible time relationship → Unlikely
 *  - Time relationship unknown → Conditional if pending, else Unassessable
 *  - Certain: plausible time, not explained by other causes, plausible withdrawal response,
 *    definitive, and rechallenge not unsatisfactory
 *  - Probable: plausible time, unlikely to be explained by other causes, plausible withdrawal response
 *  - Possible: plausible time; other explanations possible or withdrawal information lacking/unclear
 */
export function suggestWhoUmc(c: Record<WhoCriterionId, Tri>): WhoSuggestion {
  const ids = WHO_CRITERIA.map((x) => x.id);
  const by = (v: Tri) => ids.filter((id) => c[id] === v);
  const res = (category: WhoCategory, rationale: string): WhoSuggestion => ({ category, met: by("MET"), unmet: by("UNMET"), unknown: by("UNKNOWN"), rationale });
  const pending = c.ADDITIONAL_DATA_PENDING === "MET";

  if (c.SUFFICIENT_INFORMATION === "UNMET")
    return pending ? res("CONDITIONAL", "Information insufficient; more data is being obtained.") : res("UNASSESSABLE", "Information insufficient or contradictory and cannot be supplemented.");
  if (c.TIME_RELATIONSHIP === "UNMET") return res("UNLIKELY", "Time to drug intake makes a relationship improbable.");
  if (c.TIME_RELATIONSHIP === "UNKNOWN")
    return pending ? res("CONDITIONAL", "Time relationship not yet established; more data pending.") : res("UNASSESSABLE", "Time relationship cannot be established.");

  const notExplained = c.NOT_EXPLAINED_BY_OTHER === "MET";
  const withdrawal = c.WITHDRAWAL_RESPONSE === "MET";
  if (notExplained && withdrawal && c.DEFINITIVE === "MET" && c.RECHALLENGE !== "UNMET")
    return res("CERTAIN", "Plausible timing, no other explanation, plausible withdrawal response, definitive event.");
  if (notExplained && withdrawal) return res("PROBABLE", "Plausible timing, unlikely to be explained by other causes, plausible withdrawal response.");
  return res("POSSIBLE", "Plausible timing; other explanations possible or withdrawal information lacking or unclear.");
}

/** Pre-fill criteria from recorded data. DEFINITIVE is always left to the pharmacist. */
export function prefillWhoUmc(x: { med: Med; adr: Adr; temporal: TemporalResult; alternatives: string[] }): WhoCriteria {
  const v = (value: Tri, source: string) => ({ value, source, overridden: false });
  const { adr, med, temporal } = x;
  const time =
    temporal.status === "COMPATIBLE" || temporal.status === "PARTLY_COMPATIBLE"
      ? v("MET", temporal.reason)
      : temporal.status === "NOT_COMPATIBLE"
        ? v("UNMET", temporal.reason)
        : temporal.exposurePrecededOnset
          ? v("MET", `${temporal.reason} Exposure preceded onset – confirm plausibility.`)
          : v("UNKNOWN", "Timing could not be determined");
  const thisDrug = (id?: string | null) => id === med.id;
  return {
    TIME_RELATIONSHIP: time,
    NOT_EXPLAINED_BY_OTHER: x.alternatives.length
      ? v("UNMET", `Alternative explanations: ${x.alternatives.join("; ")}`)
      : v("UNKNOWN", "None identified in recorded data – pharmacist to confirm"),
    WITHDRAWAL_RESPONSE:
      adr.dechallengeDone && thisDrug(adr.dechallengeDrugId) && adr.dechallengeOutcome === "IMPROVED"
        ? v("MET", "Improved after withdrawal")
        : adr.dechallengeDone && thisDrug(adr.dechallengeDrugId) && adr.dechallengeOutcome === "NOT_IMPROVED"
          ? v("UNMET", "Did not improve after withdrawal")
          : v("UNKNOWN", "Withdrawal response not recorded for this medicine"),
    DEFINITIVE: v("UNKNOWN", "Pharmacist judgement required"),
    RECHALLENGE:
      adr.rechallengeDone && thisDrug(adr.rechallengeDrugId) && adr.rechallengeOutcome === "RECURRED"
        ? v("MET", "Reaction recurred on rechallenge")
        : adr.rechallengeDone && thisDrug(adr.rechallengeDrugId) && adr.rechallengeOutcome === "DID_NOT_RECUR"
          ? v("UNMET", "Reaction did not recur on rechallenge")
          : v("UNKNOWN", "No rechallenge recorded"),
    SUFFICIENT_INFORMATION: time.value === "UNKNOWN" ? v("UNKNOWN", "Timing unclear") : v("MET", "Onset date and exposure dates recorded"),
    ADDITIONAL_DATA_PENDING: v("UNMET", "No pending data recorded"),
  };
}

export const criteriaValues = (c: WhoCriteria) => Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.value])) as Record<WhoCriterionId, Tri>;

/** Apply pharmacist overrides on top of the pre-fill; changed criteria are flagged for the audit log. */
export function applyWhoOverrides(prefill: WhoCriteria, overrides: Partial<Record<WhoCriterionId, Tri>>): WhoCriteria {
  const out = { ...prefill };
  for (const [id, value] of Object.entries(overrides) as [WhoCriterionId, Tri][])
    if (value && value !== prefill[id].value) out[id] = { value, source: "Pharmacist override", overridden: true };
  return out;
}

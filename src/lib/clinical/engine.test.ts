import { beforeAll, describe, expect, it } from "vitest";
import { demoKnowledge } from "@/lib/knowledge/demo";
import { knowledgeBundle } from "@/lib/knowledge";
import { evaluateCase, type CaseEvaluation, type KnowledgeBundle } from "./engine";
import type { Adr, Med, PatientCtx } from "./types";

// Worked demo case end to end through the real demo knowledge base.
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const med = (id: string, drugKey: string, start: string, stop?: string): Med => ({
  id, drugKey, genericName: drugKey[0].toUpperCase() + drugKey.slice(1), dose: "x", startDate: d(start), stopDate: stop ? d(stop) : null, doseChanges: [],
});
const meds = [
  med("simva", "simvastatin", "2021-05-01", "2026-03-10"),
  med("amlo", "amlodipine", "2022-01-10"),
  med("lisi", "lisinopril", "2020-02-01"),
  med("clari", "clarithromycin", "2026-03-03", "2026-03-10"),
  med("late", "paracetamol", "2026-03-12"),
];
const patient: PatientCtx = {
  ageYears: 74, sex: "FEMALE", weightKg: 62, heightCm: 160,
  conditions: [{ name: "Hypertension" }],
  allergies: [],
  labs: [
    { code: "CREATININE", name: "Creatinine", value: 88, unit: "µmol/L", takenAt: d("2025-11-01") },
    { code: "CREATININE", name: "Creatinine", value: 140, unit: "µmol/L", takenAt: d("2026-03-10") },
    { code: "ALT", name: "ALT", value: 22, unit: "U/L", refHigh: 33, takenAt: d("2025-11-01") },
    { code: "ALP", name: "ALP", value: 80, unit: "U/L", refHigh: 130, takenAt: d("2025-11-01") },
    { code: "BILIRUBIN", name: "Bilirubin", value: 9, unit: "µmol/L", refHigh: 21, takenAt: d("2025-11-01") },
    { code: "CK", name: "Creatine kinase", value: 4850, unit: "U/L", refHigh: 200, takenAt: d("2026-03-10") },
  ],
};
const adr: Adr = {
  reactionName: "Myalgia with raised CK", reactionKey: "MYOPATHY", onsetDate: d("2026-03-09"),
  dechallengeDone: true, dechallengeOutcome: "IMPROVED", dechallengeDrugId: "simva", rechallengeDone: false,
};

describe("evaluateCase – worked case", () => {
  let kb: KnowledgeBundle;
  let r: CaseEvaluation;
  beforeAll(async () => {
    kb = await knowledgeBundle(meds, adr.reactionKey, demoKnowledge);
    r = evaluateCase({ patient, meds, adr, kb, asOf: d("2026-03-20") });
  });

  it("flags the clarithromycin–simvastatin interaction as active at onset", () => {
    expect(r.relevantInteractions.map((f) => f.interaction.id)).toEqual(expect.arrayContaining(["clarithromycin-simvastatin", "amlodipine-simvastatin"]));
    expect(r.interactions[0].interaction.severity).toBe("HIGH");
  });

  it("reduced eGFR from the latest creatinine", () => {
    expect(r.renal.egfr).toBeLessThan(60);
  });

  it("excludes medicines started after onset from the suspects", () => {
    expect(r.excluded.map((m) => m.id)).toEqual(["late"]);
  });

  it("ranks simvastatin first as a probable contributor, never 'cause'", () => {
    expect(r.ranking.ranked).toBe(true);
    const top = r.ranking.suspects[0];
    expect(top.medicationId).toBe("simva");
    expect(top.contributorLabel).toBe("Probable contributor");
    expect(top.breakdown.map((b) => b.label).join(" ")).toMatch(/Interaction \(affected drug\)/);
    expect(r.ranking.suspects.every((s) => !/cause|responsible/i.test(s.contributorLabel))).toBe(true);
  });

  it("applies stored pharmacist overrides and confirmations", () => {
    const base = r.suspects.find((s) => s.med.id === "simva")!;
    const stored = [{
      medicationId: "simva",
      naranjoAnswers: { ...base.naranjoPrefill, q5: { answer: "NO", source: "Pharmacist override", overridden: true } },
      whoUmcCriteria: { ...base.whoPrefill, NOT_EXPLAINED_BY_OTHER: { value: "MET", source: "Pharmacist override", overridden: true } },
      whoUmcConfirmed: "PROBABLE" as const,
    }];
    const r2 = evaluateCase({ patient, meds, adr, kb, stored, asOf: d("2026-03-20") });
    const s = r2.suspects.find((x) => x.med.id === "simva")!;
    expect(s.input.naranjo.total).toBe(base.input.naranjo.total + 2);
    expect(s.whoSuggestion.category).toBe("PROBABLE");
    expect(r2.ranking.suspects[0].contributorLabel).toBe("Probable contributor");
  });

  it("surfaces a sourced condition as an alternative explanation (Naranjo Q5 / WHO-UMC)", async () => {
    const withThyroid = { ...patient, conditions: [...patient.conditions, { name: "Hypothyroidism", conditionKey: "HYPOTHYROIDISM" }] };
    const r2 = evaluateCase({ patient: withThyroid, meds, adr, kb, asOf: d("2026-03-20") });
    expect(r2.alternatives.some((a) => a.kind === "CONDITION" && a.label === "Hypothyroidism")).toBe(true);
    const simva = r2.suspects.find((x) => x.med.id === "simva")!;
    expect(simva.naranjoPrefill.q5.answer).toBe("YES");
    expect(simva.whoPrefill.NOT_EXPLAINED_BY_OTHER.value).toBe("UNMET");
  });
});

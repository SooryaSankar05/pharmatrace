import { describe, expect, it } from "vitest";
import { DRUGS } from "@/lib/knowledge/demo/drugs";
import { REACTIONS } from "@/lib/knowledge/demo/vocabulary";
import { findAlternatives, forSuspect, missingInformation } from "./alternatives";
import { assessLiver } from "./liver";
import type { NaranjoAnswer, NaranjoAnswers, NaranjoQid } from "./naranjo";
import { naranjoCategory } from "./naranjo";
import { rankSuspects, scoreSuspect, type SuspectInput } from "./ranking";
import { assessRenal } from "./renal";
import type { Adr, Med, PatientCtx } from "./types";

const answers = (o: Partial<Record<NaranjoQid, NaranjoAnswer>> = {}): NaranjoAnswers =>
  Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => `q${i + 1}` as NaranjoQid).map((q) => [q, { answer: o[q] ?? "DONT_KNOW", source: "test", overridden: false }]),
  ) as NaranjoAnswers;

const suspect = (name: string, total: number, o: Partial<SuspectInput> = {}): SuspectInput => ({
  medicationId: name, name, naranjo: { answers: answers({ q2: "YES", q3: "YES", q10: "YES" }), total, category: naranjoCategory(total) },
  whoSuggested: "POSSIBLE", temporal: "UNKNOWN", knownAssociation: true, inKnowledgeBase: true, interactionRoles: [], riskFactors: [], ...o,
});

describe("scoreSuspect", () => {
  it("adds interaction and risk-factor points with caps and shows the breakdown", () => {
    const s = scoreSuspect(
      suspect("Simvastatin", 5, {
        interactionRoles: [
          { interactionId: "a", role: "OBJECT", label: "clarithromycin" },
          { interactionId: "b", role: "OBJECT", label: "amlodipine" },
        ],
        riskFactors: ["Age 74", "Renal impairment", "Hypothyroidism"],
      }),
      { isDemo: true, missingImportant: 0 },
    );
    expect(s.breakdown.map((b) => b.points)).toEqual([5, 2, 1, 1]); // second interaction capped out
    expect(s.score).toBe(9);
    expect(s.contributorLabel).toBe("Probable contributor");
  });

  it("never uses the words cause or responsible", () => {
    for (const t of [-2, 2, 6, 10]) expect(scoreSuspect(suspect("X", t), { isDemo: false, missingImportant: 0 }).contributorLabel).not.toMatch(/cause|responsible/i);
  });

  it("pharmacist-confirmed WHO-UMC drives the wording", () => {
    expect(scoreSuspect(suspect("X", 5, { whoConfirmed: "POSSIBLE" }), { isDemo: false, missingImportant: 0 }).contributorLabel).toBe("Possible contributor");
  });

  it("uncertainty: demo data alone is Low→Moderate boundary; unknowns push to High", () => {
    expect(scoreSuspect(suspect("X", 5), { isDemo: false, missingImportant: 0 }).uncertainty).toBe("Low");
    expect(scoreSuspect(suspect("X", 5), { isDemo: true, missingImportant: 1 }).uncertainty).toBe("Moderate");
    const thin = suspect("X", 2, { naranjo: { answers: answers(), total: 2, category: "Possible" }, inKnowledgeBase: false });
    expect(scoreSuspect(thin, { isDemo: true, missingImportant: 3 }).uncertainty).toBe("High");
  });
});

describe("rankSuspects", () => {
  it("orders by score, with timing-incompatible drugs last", () => {
    const r = rankSuspects([suspect("A", 3), suspect("B", 6, { temporal: "NOT_COMPATIBLE" }), suspect("C", 5)], { isDemo: true, missingImportant: 0 });
    expect(r.ranked).toBe(true);
    expect(r.suspects.map((s) => `${s.rank}:${s.name}`)).toEqual(["1:C", "2:A", "3:B"]);
  });

  it("refuses to rank when every candidate is Doubtful", () => {
    const r = rankSuspects([suspect("A", 0), suspect("B", -1)], { isDemo: true, missingImportant: 0 });
    expect(r.ranked).toBe(false);
    if (!r.ranked) expect(r.reason).toMatch(/too thin/);
  });

  it("refuses to rank when uncertainty is high for every candidate", () => {
    const thin = (n: string) => suspect(n, 2, { naranjo: { answers: answers(), total: 2, category: "Possible" } });
    expect(rankSuspects([thin("A"), thin("B")], { isDemo: true, missingImportant: 3 }).ranked).toBe(false);
  });
});

describe("alternatives and missing information", () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const drug = (k: string) => DRUGS.find((x) => x.key === k);
  const med = (id: string, key: string | null, start: string): Med => ({ id, drugKey: key, genericName: key ?? id, dose: "1", startDate: d(start), doseChanges: [] });
  const patient: PatientCtx = {
    ageYears: 74, sex: "FEMALE", weightKg: 62, conditions: [{ name: "Hypothyroidism", conditionKey: "HYPOTHYROIDISM" }], allergies: [],
    labs: [{ code: "CREATININE", name: "Creatinine", value: 115, unit: "µmol/L", takenAt: d("2026-03-10") }],
  };
  const adr: Adr = { reactionName: "Myalgia", reactionKey: "MYOPATHY", onsetDate: d("2026-03-09"), dechallengeDone: false, rechallengeDone: false };
  const meds = [
    { med: med("s", "simvastatin", "2021-01-01"), drug: drug("simvastatin") },
    { med: med("a", "amiodarone", "2025-01-01"), drug: drug("amiodarone") },
    { med: med("h", null, "2024-01-01"), drug: undefined },
  ];

  it("lists other drugs with the reaction in their profile, excluding the suspect", () => {
    const all = findAlternatives({ reactionKey: "MYOPATHY", meds, patient, causes: [], onset: adr.onsetDate });
    expect(all.map((a) => a.label)).toEqual(["simvastatin", "amiodarone"]);
    expect(forSuspect(all, "s").map((a) => a.label)).toEqual(["amiodarone"]);
  });

  it("uses condition and lab cause mappings when present", () => {
    const ev = { sourceKey: "x", section: "warnings" as const, quote: "q" };
    const all = findAlternatives({
      reactionKey: "MYOPATHY", meds: [], onset: adr.onsetDate,
      patient: { ...patient, labs: [{ code: "POTASSIUM", name: "Potassium", value: 2.9, unit: "mmol/L", refLow: 3.5, takenAt: d("2026-03-08") }] },
      causes: [
        { trigger: { kind: "CONDITION", conditionKey: "HYPOTHYROIDISM" }, reactionKey: "MYOPATHY", note: "n1", evidence: ev },
        { trigger: { kind: "LAB", code: "POTASSIUM", direction: "LOW" }, reactionKey: "MYOPATHY", note: "n2", evidence: ev },
      ],
    });
    expect(all.map((a) => a.kind)).toEqual(["CONDITION", "LAB"]);
  });

  it("builds the missing-information checklist", () => {
    const reaction = REACTIONS.find((r) => r.key === "MYOPATHY");
    const ids = missingInformation({ adr, reaction, meds, patient, renal: assessRenal(patient), liver: assessLiver(patient) }).map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining(["NO_LFTS", "NO_OBJECTIVE_LAB", "DECHALLENGE_UNKNOWN", "RECHALLENGE_UNKNOWN", "NOT_IN_KB"]));
    expect(ids).not.toContain("REACTION_UNMAPPED");
  });

  it("reports missing baseline LFTs when LFTs exist only after onset", () => {
    const p = { ...patient, labs: [...patient.labs, { code: "ALT", name: "ALT", value: 30, unit: "U/L", refHigh: 40, takenAt: d("2026-03-12") }] };
    const ids = missingInformation({ adr, meds, patient: p, renal: assessRenal(p), liver: assessLiver(p) }).map((m) => m.id);
    expect(ids).toContain("NO_BASELINE_LFTS");
    expect(ids).toContain("REACTION_UNMAPPED");
  });
});

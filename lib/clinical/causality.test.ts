import { describe, expect, it } from "vitest";
import { REACTIONS } from "@/lib/knowledge/demo/vocabulary";
import {
  applyNaranjoOverrides, naranjoCategory, naranjoTotal, prefillNaranjo, scoreNaranjo,
  type NaranjoAnswer, type NaranjoQid,
} from "./naranjo";
import { assessTemporal } from "./temporal";
import type { Adr, Med, PatientCtx, Tri } from "./types";
import { criteriaValues, prefillWhoUmc, suggestWhoUmc, type WhoCriterionId } from "./whoUmc";

const answers = (s: string): Record<NaranjoQid, NaranjoAnswer> => {
  // compact notation: 10 chars of Y/N/? for q1..q10
  const map = { Y: "YES", N: "NO", "?": "DONT_KNOW" } as const;
  return Object.fromEntries([...s].map((c, i) => [`q${i + 1}`, map[c as keyof typeof map]])) as Record<NaranjoQid, NaranjoAnswer>;
};

describe("Naranjo scoring", () => {
  it.each([
    ["all don't know", "??????????", 0, "Doubtful"],
    ["all yes", "YYYYYYYYYY", 8, "Probable"],
    ["maximum score", "YYYYNNYYYY", 13, "Definite"],
    ["minimum score", "?N?NYY????", -4, "Doubtful"],
    ["typical dechallenge-positive case", "YYY??????Y", 5, "Probable"],
    ["boundary 9 → Definite", "YYYY?NYY??", 9, "Definite"],
    ["boundary 4 → Possible", "YY?????Y??", 4, "Possible"],
    ["boundary 1 → Possible", "Y?????????", 1, "Possible"],
    ["temporal 'no' outweighs one yes", "YN????????", 0, "Doubtful"],
    ["no alternative causes adds 2", "?Y??N?????", 4, "Possible"],
  ])("%s: %s → %i %s", (_name, s, total, cat) => {
    expect(naranjoTotal(answers(s))).toBe(total);
    expect(naranjoCategory(total)).toBe(cat);
  });

  it("'no' scores per question match the published scale", () => {
    expect(naranjoTotal(answers("NNNNNNNNNN"))).toBe(0 - 1 + 0 - 1 + 2 + 1 + 0 + 0 + 0 + 0);
  });
});

describe("WHO-UMC suggestion", () => {
  const c = (o: Partial<Record<WhoCriterionId, Tri>>): Record<WhoCriterionId, Tri> => ({
    TIME_RELATIONSHIP: "MET", NOT_EXPLAINED_BY_OTHER: "UNKNOWN", WITHDRAWAL_RESPONSE: "UNKNOWN", DEFINITIVE: "UNKNOWN",
    RECHALLENGE: "UNKNOWN", SUFFICIENT_INFORMATION: "MET", ADDITIONAL_DATA_PENDING: "UNMET", ...o,
  });

  it("Certain: all core criteria met, positive rechallenge", () => {
    const s = suggestWhoUmc(c({ NOT_EXPLAINED_BY_OTHER: "MET", WITHDRAWAL_RESPONSE: "MET", DEFINITIVE: "MET", RECHALLENGE: "MET" }));
    expect(s.category).toBe("CERTAIN");
    expect(s.met).toContain("RECHALLENGE");
  });

  it("Certain is not suggested when rechallenge was negative", () => {
    expect(suggestWhoUmc(c({ NOT_EXPLAINED_BY_OTHER: "MET", WITHDRAWAL_RESPONSE: "MET", DEFINITIVE: "MET", RECHALLENGE: "UNMET" })).category).toBe("PROBABLE");
  });

  it("Probable: timing, no other explanation, withdrawal response; no rechallenge needed", () => {
    const s = suggestWhoUmc(c({ NOT_EXPLAINED_BY_OTHER: "MET", WITHDRAWAL_RESPONSE: "MET" }));
    expect(s.category).toBe("PROBABLE");
    expect(s.unknown).toEqual(["DEFINITIVE", "RECHALLENGE"]);
  });

  it("Possible: other explanations exist", () => {
    expect(suggestWhoUmc(c({ NOT_EXPLAINED_BY_OTHER: "UNMET", WITHDRAWAL_RESPONSE: "MET" })).category).toBe("POSSIBLE");
  });

  it("Possible: withdrawal information lacking", () => {
    expect(suggestWhoUmc(c({ NOT_EXPLAINED_BY_OTHER: "MET" })).category).toBe("POSSIBLE");
  });

  it("Unlikely: improbable time relationship", () => {
    expect(suggestWhoUmc(c({ TIME_RELATIONSHIP: "UNMET", NOT_EXPLAINED_BY_OTHER: "UNMET" })).category).toBe("UNLIKELY");
  });

  it("Conditional: insufficient information with more data pending", () => {
    expect(suggestWhoUmc(c({ SUFFICIENT_INFORMATION: "UNMET", ADDITIONAL_DATA_PENDING: "MET" })).category).toBe("CONDITIONAL");
  });

  it("Unassessable: insufficient information that cannot be supplemented", () => {
    expect(suggestWhoUmc(c({ SUFFICIENT_INFORMATION: "UNMET" })).category).toBe("UNASSESSABLE");
    expect(suggestWhoUmc(c({ TIME_RELATIONSHIP: "UNKNOWN" })).category).toBe("UNASSESSABLE");
  });
});

// Worked demo case: 74-year-old on long-term simvastatin starts clarithromycin, develops myalgia
// with raised CK; simvastatin withheld and symptoms improve.
describe("pre-fill on the worked case", () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const simva: Med = { id: "simva", drugKey: "simvastatin", genericName: "Simvastatin", dose: "40 mg", startDate: d("2021-05-01"), doseChanges: [] };
  const clari: Med = { id: "clari", drugKey: "clarithromycin", genericName: "Clarithromycin", dose: "500 mg", startDate: d("2026-03-02"), stopDate: d("2026-03-09"), doseChanges: [] };
  const patient: PatientCtx = {
    ageYears: 74, sex: "FEMALE", weightKg: 62, conditions: [], allergies: [],
    labs: [{ code: "CK", name: "Creatine kinase", value: 2400, unit: "U/L", refHigh: 170, takenAt: d("2026-03-10") }],
  };
  const adr: Adr = {
    reactionName: "Myalgia with raised CK", reactionKey: "MYOPATHY", onsetDate: d("2026-03-09"),
    dechallengeDone: true, dechallengeOutcome: "IMPROVED", dechallengeDrugId: "simva", rechallengeDone: false,
  };
  const reaction = REACTIONS.find((r) => r.key === "MYOPATHY");
  const temporal = assessTemporal(simva, adr.onsetDate, { interactingStarts: [{ date: clari.startDate, label: "Clarithromycin started" }] });

  it("pre-fills simvastatin Naranjo to Probable (5) with sources, Q5 left to the pharmacist", () => {
    const a = prefillNaranjo({ med: simva, adr, patient, reaction, knownAssociationSource: "ZOCOR label", temporal, alternatives: [] });
    expect(a.q1.answer).toBe("YES");
    expect(a.q2.source).toMatch(/Clarithromycin started 7 day\(s\) before onset/);
    expect(a.q3.answer).toBe("YES");
    expect(a.q5.answer).toBe("DONT_KNOW");
    expect(a.q10.source).toMatch(/Creatine kinase 2400/);
    expect(scoreNaranjo(a)).toEqual({ total: 5, category: "Probable" });
  });

  it("records pharmacist overrides and rescoring", () => {
    const a = prefillNaranjo({ med: simva, adr, patient, reaction, knownAssociationSource: "ZOCOR label", temporal, alternatives: [] });
    const o = applyNaranjoOverrides(a, { q5: "NO", q1: "YES" });
    expect(o.q5).toEqual({ answer: "NO", source: "Pharmacist override", overridden: true });
    expect(o.q1.overridden).toBe(false); // unchanged answer is not an override
    expect(scoreNaranjo(o)).toEqual({ total: 7, category: "Probable" });
  });

  it("clarithromycin: dechallenge was for another drug, so Q3 stays unknown", () => {
    const t = assessTemporal(clari, adr.onsetDate);
    const a = prefillNaranjo({ med: clari, adr, patient, reaction, temporal: t, alternatives: [] });
    expect(a.q1.answer).toBe("DONT_KNOW");
    expect(a.q3.source).toMatch(/different medicine/);
    expect(scoreNaranjo(a).total).toBe(3); // q2 +2, q10 +1
  });

  it("WHO-UMC pre-fill suggests Possible until the pharmacist rules out other causes, then Probable", () => {
    const w = prefillWhoUmc({ med: simva, adr, temporal, alternatives: [] });
    expect(w.DEFINITIVE.value).toBe("UNKNOWN");
    expect(suggestWhoUmc(criteriaValues(w)).category).toBe("POSSIBLE");
    expect(suggestWhoUmc({ ...criteriaValues(w), NOT_EXPLAINED_BY_OTHER: "MET" }).category).toBe("PROBABLE");
  });
});

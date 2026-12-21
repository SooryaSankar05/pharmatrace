import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { evaluateCase } from "@/lib/clinical/engine";
import { knowledgeBundle } from "@/lib/knowledge";
import { demoKnowledge } from "@/lib/knowledge/demo";
import { pdfSafe, ReportDocument } from "./pdf";
import { buildSnapshot, type ReportSnapshot } from "./snapshot";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const med = (id: string, drugKey: string, start: string, stop?: string) => ({
  id, drugKey, genericName: drugKey[0].toUpperCase() + drugKey.slice(1), dose: "40 mg", frequency: "Once daily", route: "Oral",
  startDate: d(start), stopDate: stop ? d(stop) : null, doseChanges: [],
});
const meds = [med("simva", "simvastatin", "2021-05-01", "2026-03-10"), med("clari", "clarithromycin", "2026-03-03", "2026-03-10"), med("late", "paracetamol", "2026-03-12")];
const patient = {
  pseudoId: "PT-1001", ageYears: 74, sex: "FEMALE" as const, weightKg: 62, heightCm: 160,
  conditions: [{ name: "Hypertension" }], allergies: [],
  labs: [{ code: "CREATININE", name: "Creatinine", value: 140, unit: "µmol/L", takenAt: d("2026-03-10") }],
};
const adr = {
  reactionName: "Myalgia with raised CK", reactionKey: "MYOPATHY", onsetDate: d("2026-03-09"), manifestations: "Proximal myalgia",
  severity: "SEVERE", seriousness: ["HOSPITALISATION"], dechallengeDone: true, dechallengeOutcome: "IMPROVED" as const, dechallengeDrugId: "simva", rechallengeDone: false,
};

describe("report snapshot", () => {
  let snap: ReportSnapshot;
  beforeAll(async () => {
    const kb = await knowledgeBundle(meds, adr.reactionKey, demoKnowledge);
    const evaluation = evaluateCase({ patient, meds, adr, kb, asOf: d("2026-03-20") });
    snap = buildSnapshot({
      reportNo: "ADR-TEST-V1", version: 1, status: "DRAFT", generatedAt: d("2026-03-20"), preparedBy: { name: "Demo", regNo: "DEMO-0001" },
      investigationId: "inv1", patient, meds, adr, kb, evaluation,
    });
  });

  it("is plain JSON (safe to store and re-render unchanged)", () => {
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
  });

  it("carries the demo flag, ranking wording and excluded medicines", () => {
    expect(snap.meta.isDemo).toBe(true);
    // Minimal fixture → high uncertainty everywhere → the report must say it is not ranked.
    expect(snap.ranking).toMatchObject({ ranked: false, reason: expect.stringMatching(/too thin/) });
    expect(snap.ranking.suspects[0]).toMatchObject({ medicine: "Simvastatin", rank: null });
    expect(snap.ranking.suspects.every((s) => !/\bcause\b/i.test(s.label))).toBe(true);
    expect(snap.timeline.find((t) => t.medicine === "Paracetamol")?.temporal).toBe("Excluded");
    expect(snap.adr.dechallenge).toBe("Simvastatin: Improved");
    expect(snap.final).toBeNull();
  });

  it("renders a PDF", async () => {
    const pdf = await renderToBuffer(createElement(ReportDocument, { r: snap }) as never);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("maps symbols Helvetica cannot encode", () => {
    expect(pdfSafe("A → B ≥ 5 µmol/L – “q”")).toBe("A -> B >= 5 µmol/L – “q”");
    expect(pdfSafe("日本")).toBe("??");
  });
});

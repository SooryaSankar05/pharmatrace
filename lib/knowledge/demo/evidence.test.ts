import { describe, expect, it } from "vitest";
import type { Evidence } from "../types";
import { CONDITION_CAUSES } from "./causes";
import { DRUGS } from "./drugs";
import { INTERACTIONS } from "./interactions";
import { LABELS } from "./labels";
import { CONDITION_SYNONYMS, REACTIONS } from "./vocabulary";
import { demoKnowledge } from ".";

// Data-integrity guard: every demo fact must quote its source label verbatim.
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

const allEvidence: { where: string; e: Evidence }[] = [
  ...DRUGS.flatMap((d) => [
    ...d.adverseEffects.flatMap((a) => [
      { where: `${d.key}/${a.reactionKey}`, e: a.evidence },
      ...(a.riskFactors ? [{ where: `${d.key}/${a.reactionKey}/risk`, e: a.riskFactors.evidence }] : []),
      ...(a.latency ? [{ where: `${d.key}/${a.reactionKey}/latency`, e: a.latency.evidence }] : []),
    ]),
    ...d.organFlags.map((f) => ({ where: `${d.key}/${f.organ}`, e: f.evidence })),
  ]),
  ...INTERACTIONS.flatMap((i) => i.evidence.map((e) => ({ where: `interaction ${i.id}`, e }))),
  ...CONDITION_CAUSES.map((c) => ({ where: `cause ${JSON.stringify(c.trigger)}→${c.reactionKey}`, e: c.evidence })),
];

describe("demo knowledge evidence", () => {
  it.each(allEvidence.map((x) => [x.where, x.e] as const))("%s quotes its label", (_where, e) => {
    const label = LABELS[e.sourceKey];
    expect(label, `missing label snapshot ${e.sourceKey}`).toBeDefined();
    expect(flat(label.sections[e.section] ?? "")).toContain(flat(e.quote));
  });

  it("is never marked verified", () => {
    expect(DRUGS.every((d) => !d.verified)).toBe(true);
    expect(INTERACTIONS.every((i) => !i.verified)).toBe(true);
  });

  it("references only known drugs and reactions", () => {
    const drugKeys = new Set(DRUGS.map((d) => d.key));
    const reactionKeys = new Set(REACTIONS.map((r) => r.key));
    for (const i of INTERACTIONS) {
      expect(drugKeys.has(i.precipitant), i.id).toBe(true);
      expect(drugKeys.has(i.object), i.id).toBe(true);
      i.reactionKeys.forEach((k) => expect(reactionKeys.has(k), `${i.id}:${k}`).toBe(true));
    }
    DRUGS.forEach((d) => d.adverseEffects.forEach((a) => expect(reactionKeys.has(a.reactionKey), `${d.key}:${a.reactionKey}`).toBe(true)));
    const conditionKeys = new Set(Object.keys(CONDITION_SYNONYMS));
    CONDITION_CAUSES.forEach((c) => {
      expect(reactionKeys.has(c.reactionKey), c.reactionKey).toBe(true);
      if (c.trigger.kind === "CONDITION") expect(conditionKeys.has(c.trigger.conditionKey), c.trigger.conditionKey).toBe(true);
    });
  });

  it("has unique interaction ids", () => {
    expect(new Set(INTERACTIONS.map((i) => i.id)).size).toBe(INTERACTIONS.length);
  });
});

describe("DemoKnowledgeProvider", () => {
  it("finds drugs by key, generic name and brand synonym", async () => {
    expect((await demoKnowledge.findDrug("Zocor"))?.key).toBe("simvastatin");
    expect((await demoKnowledge.findDrug("acetaminophen"))?.key).toBe("paracetamol");
    expect(await demoKnowledge.findDrug("unknownium")).toBeUndefined();
  });

  it("matches free-text reactions to the longest synonym", async () => {
    expect((await demoKnowledge.matchReaction("Myalgia with raised CK"))?.key).toBe("MYOPATHY");
    expect((await demoKnowledge.matchReaction("hyperkalaemia"))?.key).toBe("HYPERKALAEMIA");
    expect(await demoKnowledge.matchReaction("headache")).toBeUndefined();
  });

  it("exposes source references with DailyMed links", async () => {
    const s = await demoKnowledge.getSource("simvastatin");
    expect(s?.url).toMatch(/^https:\/\/dailymed\.nlm\.nih\.gov\/dailymed\/drugInfo\.cfm\?setid=/);
  });
});

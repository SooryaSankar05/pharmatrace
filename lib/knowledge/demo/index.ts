import type { ConditionCause, DrugEntry, KnowledgeProvider, SourceRef } from "../types";
import { DRUGS } from "./drugs";
import { INTERACTIONS } from "./interactions";
import { CONDITION_SYNONYMS, REACTIONS } from "./vocabulary";
import { LABELS } from "./labels";

const norm = (s: string) => s.trim().toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Alternative-cause mappings (condition/lab → reaction) arrive with sourced data in Phase 4.
const CONDITION_CAUSES: ConditionCause[] = [];

export class DemoKnowledgeProvider implements KnowledgeProvider {
  readonly id = "demo";
  readonly name = "PharmaTrace demo knowledge base (FDA label excerpts, unverified)";
  readonly isDemo = true;

  async listDrugs() {
    return DRUGS;
  }

  async findDrug(nameOrKey: string): Promise<DrugEntry | undefined> {
    const q = norm(nameOrKey);
    return DRUGS.find((d) => d.key === q || norm(d.genericName) === q || d.synonyms.includes(q));
  }

  async listReactions() {
    return REACTIONS;
  }

  async matchReaction(text: string) {
    const q = norm(text);
    if (!q) return undefined;
    const exact = REACTIONS.find((r) => r.key.toLowerCase() === q || norm(r.name) === q || r.synonyms.includes(q));
    if (exact) return exact;
    // Longest synonym contained in the text wins ("myalgia with raised CK" → MYOPATHY).
    let best: { r: (typeof REACTIONS)[number]; len: number } | undefined;
    for (const r of REACTIONS)
      for (const s of r.synonyms)
        if (new RegExp(`\\b${escape(s)}\\b`).test(q) && s.length > (best?.len ?? 0)) best = { r, len: s.length };
    return best?.r;
  }

  async matchCondition(text: string) {
    const q = norm(text);
    let best: { key: string; len: number } | undefined;
    for (const [key, syns] of Object.entries(CONDITION_SYNONYMS))
      for (const s of syns) if (new RegExp(`\\b${escape(s)}\\b`).test(q) && s.length > (best?.len ?? 0)) best = { key, len: s.length };
    return best?.key;
  }

  async listInteractions() {
    return INTERACTIONS;
  }

  async listConditionCauses() {
    return CONDITION_CAUSES;
  }

  async getSource(key: string): Promise<SourceRef | undefined> {
    const l = LABELS[key];
    return l && { key, title: l.title, url: l.url, kind: "FDA label (DailyMed)", setId: l.setId, effectiveTime: l.effectiveTime };
  }
}

export const demoKnowledge = new DemoKnowledgeProvider();

import type { KnowledgeBundle } from "@/lib/clinical/engine";
import type { Med } from "@/lib/clinical/types";
import { demoKnowledge } from "./demo";
import type { KnowledgeProvider, SourceRef } from "./types";

// The active knowledge source. Swap for a licensed provider (Lexicomp, Micromedex, BNF) here.
export const knowledge: KnowledgeProvider = demoKnowledge;

/** Resolve everything the case engine needs from the provider, once per evaluation. */
export async function knowledgeBundle(meds: Med[], reactionKey: string | null | undefined, provider: KnowledgeProvider = knowledge): Promise<KnowledgeBundle> {
  const [interactions, causes, reactions] = await Promise.all([provider.listInteractions(), provider.listConditionCauses(), provider.listReactions()]);
  const drugs = Object.fromEntries(await Promise.all(meds.map(async (m) => [m.id, m.drugKey ? await provider.findDrug(m.drugKey) : undefined] as const)));
  const keys = new Set(Object.values(drugs).flatMap((d) => (d ? [d.sourceKey] : [])));
  for (const ix of interactions) for (const e of ix.evidence) keys.add(e.sourceKey);
  for (const c of causes) keys.add(c.evidence.sourceKey);
  const sources: Record<string, SourceRef | undefined> = Object.fromEntries(await Promise.all([...keys].map(async (k) => [k, await provider.getSource(k)] as const)));
  return { isDemo: provider.isDemo, drugs, reaction: reactions.find((r) => r.key === reactionKey), interactions, causes, sources };
}

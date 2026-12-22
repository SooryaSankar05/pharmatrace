import { Globe } from "lucide-react";
import { lookupLabelMentions } from "@/lib/knowledge/openfda";
import { EvidenceQuote } from "./evidence";

/** Live openFDA label check for a medicine outside the knowledge base. Display only – never used in scoring. */
export async function LabelMentions({ genericName, reactionName, terms }: { genericName: string; reactionName: string; terms: string[] }) {
  const r = await lookupLabelMentions(genericName, terms);
  const text = {
    found: null,
    "no-mention": `The current FDA label for ${genericName} does not mention ${reactionName.toLowerCase()} in its warnings or adverse reactions sections. That does not rule it out.`,
    "no-label": `No FDA label was found on openFDA for “${genericName}”.`,
    unavailable: "openFDA could not be reached. Check the label manually.",
  }[r.status];
  return (
    <section aria-label={`openFDA label check for ${genericName}`} className="space-y-2 rounded-lg border border-dashed p-3">
      <p className="flex items-center gap-2 text-sm font-medium"><Globe className="size-4" aria-hidden /> openFDA label check</p>
      <p className="text-xs text-muted-foreground">Fetched live from the current US label. Unverified, not reviewed by a clinician, and not used in any pre-fill or score.</p>
      {r.status === "found" ? (
        r.mention.quotes.map((q) => (
          <EvidenceQuote
            key={q.quote}
            evidence={{ sourceKey: r.mention.source.setId, section: q.section, quote: q.quote }}
            source={{ key: r.mention.source.setId, title: r.mention.source.title, url: r.mention.source.url, kind: "FDA label (DailyMed)", setId: r.mention.source.setId, effectiveTime: r.mention.source.effectiveTime }}
          />
        ))
      ) : (
        <p className="text-sm">{text}</p>
      )}
    </section>
  );
}

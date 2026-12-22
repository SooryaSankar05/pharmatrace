import { ExternalLink } from "lucide-react";
import type { Evidence, SourceRef } from "@/lib/knowledge/types";

const effective = (t: string) => (/^\d{8}$/.test(t) ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6)}` : t);

/** A verbatim quote with its checkable source. */
export function EvidenceQuote({ evidence, source }: { evidence: Evidence; source?: SourceRef }) {
  return (
    <figure className="rounded-lg border-l-4 border-brand-teal bg-muted/50 px-3 py-2 text-sm">
      <blockquote className="italic">“{evidence.quote}”</blockquote>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {source ? (
          <>
            {source.title} – {evidence.section.replaceAll("_", " ")} · label effective {effective(source.effectiveTime)} ·{" "}
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand-teal-strong underline">
              DailyMed <ExternalLink className="size-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </>
        ) : (
          <>Source: {evidence.sourceKey} – {evidence.section.replaceAll("_", " ")}</>
        )}
      </figcaption>
    </figure>
  );
}

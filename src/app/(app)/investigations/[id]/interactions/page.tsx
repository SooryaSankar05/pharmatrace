import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EvidenceQuote } from "@/components/clinical/evidence";
import { StatusBadge, type Tone } from "@/components/clinical/status-badge";
import { EmptyState } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { getCase } from "@/lib/data/cases";
import { fmtDate } from "@/lib/format";
import { StepNav } from "../step-nav";

export const metadata: Metadata = { title: "Interactions – PharmaTrace" };

const SEV: Record<string, { tone: Tone; label: string }> = {
  HIGH: { tone: "high", label: "High" },
  MODERATE: { tone: "moderate", label: "Moderate" },
  LOW: { tone: "low", label: "Low" },
};

export default function InteractionsPage({ params }: PageProps<"/investigations/[id]/interactions">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Interactions params={params} /></Suspense>;
}

async function Interactions({ params }: { params: PageProps<"/investigations/[id]/interactions">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const { evaluation: e, kb, inv } = c;
  const notInKb = inv.patient.medications.filter((m) => !kb.drugs[m.id]).map((m) => m.genericName);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Every pair of medicines whose exposure periods overlapped was checked against the knowledge base. Severity is derived from the label wording (contraindicated/avoid/serious → High; dose limit or monitoring → Moderate; otherwise Low).
        {notInKb.length > 0 && <> <strong>Not checked</strong> (not in the knowledge base): {notInKb.join(", ")}.</>}
      </p>
      {e.interactions.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="size-8" />} title="No interactions found in the knowledge base">
          This does not mean none exist – check a current validated interaction reference.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {e.interactions.map((f) => {
            const relevant = e.relevantInteractions.includes(f);
            return (
              <li key={f.interaction.id + f.precipitant.id + f.object.id}>
                <Card className={relevant ? "border-risk-high/40" : undefined}>
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      {f.precipitant.genericName} {f.interaction.direction === "mutual" ? "⇄" : "→"} {f.object.genericName}
                      <StatusBadge tone={SEV[f.interaction.severity].tone}>{SEV[f.interaction.severity].label} severity</StatusBadge>
                      {f.activeAtOnset ? <StatusBadge tone="high">Both taken at onset</StatusBadge> : <StatusBadge tone="unknown">Not concurrent at onset</StatusBadge>}
                      {relevant && <StatusBadge tone="high">Relevant to this reaction</StatusBadge>}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[10rem_1fr]">
                      <dt className="text-muted-foreground">Mechanism</dt><dd>{f.interaction.mechanism}</dd>
                      <dt className="text-muted-foreground">Possible consequence</dt><dd>{f.interaction.consequence}</dd>
                      <dt className="text-muted-foreground">Severity basis</dt><dd>{f.interaction.severityBasis}</dd>
                      <dt className="text-muted-foreground">Evidence level</dt><dd>{f.interaction.evidenceLevel}</dd>
                      <dt className="text-muted-foreground">Overlap</dt><dd>{fmtDate(f.overlapStart)} – {fmtDate(f.overlapEnd)}</dd>
                    </dl>
                    {f.interaction.evidence.map((ev, i) => <EvidenceQuote key={i} evidence={ev} source={kb.sources[ev.sourceKey]} />)}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <StepNav id={id} step="interactions" />
    </div>
  );
}

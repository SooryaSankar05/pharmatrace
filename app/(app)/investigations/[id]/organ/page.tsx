import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EvidenceQuote } from "@/components/clinical/evidence";
import { LiverCard, RenalCard } from "@/components/clinical/organ-cards";
import { StatusBadge, type Tone } from "@/components/clinical/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { getCase } from "@/lib/data/cases";
import { StepNav } from "../step-nav";

export const metadata: Metadata = { title: "Renal / hepatic – PharmaTrace" };

const STATUS: Record<string, { tone: Tone; label: string }> = {
  APPLIES: { tone: "high", label: "Review dose" },
  NOT_APPLICABLE: { tone: "low", label: "Not triggered" },
  UNKNOWN: { tone: "unknown", label: "Insufficient data" },
};

export default function OrganPage({ params }: PageProps<"/investigations/[id]/organ">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Organ params={params} /></Suspense>;
}

async function Organ({ params }: { params: PageProps<"/investigations/[id]/organ">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const { evaluation: e, kb, inv } = c;
  const name = (medId: string) => inv.patient.medications.find((m) => m.id === medId)?.genericName ?? "";
  const flags = [...e.organFlags].sort((a, b) => ["APPLIES", "UNKNOWN", "NOT_APPLICABLE"].indexOf(a.status) - ["APPLIES", "UNKNOWN", "NOT_APPLICABLE"].indexOf(b.status));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <RenalCard renal={e.renal} />
        <LiverCard liver={e.liver} liverDisease={e.liverDisease} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Organ-function flags</CardTitle>
          <CardDescription>Label statements about renal or hepatic impairment for this patient&apos;s medicines. These are prompts to review – never dose recommendations. The pharmacist decides.</CardDescription>
        </CardHeader>
        <CardContent>
          {flags.length === 0 ? (
            <p className="text-sm text-muted-foreground">No renal or hepatic statements in the knowledge base for these medicines.</p>
          ) : (
            <ul className="divide-y">
              {flags.map((f, i) => (
                <li key={i} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{name(f.medicationId)}</span>
                    <StatusBadge tone="unknown">{f.flag.organ === "RENAL" ? "Renal" : "Hepatic"}</StatusBadge>
                    <StatusBadge tone={STATUS[f.status].tone}>{STATUS[f.status].label}</StatusBadge>
                    <span className="text-sm text-muted-foreground">{f.reason}</span>
                  </div>
                  <p className="text-sm">{f.flag.summary}</p>
                  {f.flag.threshold && (
                    <p className="text-xs text-muted-foreground">
                      Threshold: {f.flag.threshold.measure} {f.flag.threshold.op} {f.flag.threshold.value}{f.flag.thresholdNote ? ` – ${f.flag.thresholdNote}` : " (stated in the source)"}
                    </p>
                  )}
                  <EvidenceQuote evidence={f.flag.evidence} source={kb.sources[f.flag.evidence.sourceKey]} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <StepNav id={id} step="organ" />
    </div>
  );
}

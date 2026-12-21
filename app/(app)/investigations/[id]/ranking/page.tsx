import { AlertTriangle, ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { contributorTone, StatusBadge, TEMPORAL } from "@/components/clinical/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { RANKING_WEIGHTS } from "@/lib/clinical/ranking";
import { WHO_LABELS } from "@/lib/clinical/whoUmc";
import { getCase } from "@/lib/data/cases";
import { StepNav } from "../step-nav";

export const metadata: Metadata = { title: "Suspect ranking – PharmaTrace" };

export default function RankingPage({ params }: PageProps<"/investigations/[id]/ranking">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Ranking params={params} /></Suspense>;
}

async function Ranking({ params }: { params: PageProps<"/investigations/[id]/ranking">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const r = c.evaluation.ranking;
  const W = RANKING_WEIGHTS;
  const unconfirmed = r.suspects.filter((s) => !s.whoConfirmed).length;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Medicines are ordered by a transparent score. The wording describes how strongly the evidence suggests each medicine <em>may have contributed</em>; it never establishes that a medicine caused the reaction, and it does not replace the pharmacist&apos;s judgement.
      </p>
      {!r.ranked && (
        <Alert>
          <AlertTriangle aria-hidden />
          <AlertTitle>Not ranked</AlertTitle>
          <AlertDescription>{r.reason}</AlertDescription>
        </Alert>
      )}
      {unconfirmed > 0 && (
        <Alert>
          <AlertDescription>{unconfirmed} candidate(s) have no pharmacist-confirmed WHO-UMC category yet; their wording comes from the pre-filled Naranjo score.</AlertDescription>
        </Alert>
      )}
      <ol className="space-y-3" aria-label={r.ranked ? "Ranked suspects" : "Candidate medicines (not ranked)"}>
        {r.suspects.map((s) => (
          <li key={s.medicationId} className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center gap-3 p-4">
              {r.ranked && <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-label={`Rank ${s.rank}`}>{s.rank}</span>}
              <div className="min-w-0">
                <p className="font-semibold">{s.name}</p>
                <p className="text-sm text-muted-foreground">
                  Score {s.score} · Naranjo {s.naranjo.total} ({s.naranjo.category}) · WHO-UMC {s.whoConfirmed ? `${WHO_LABELS[s.whoConfirmed]} (confirmed)` : `${WHO_LABELS[s.whoSuggested]} (suggested)`}
                </p>
              </div>
              <span className="ml-auto flex flex-wrap gap-2">
                <StatusBadge tone={contributorTone(s.contributorLabel)}>{s.contributorLabel}</StatusBadge>
                <StatusBadge tone={TEMPORAL[s.temporal].tone}>{TEMPORAL[s.temporal].label}</StatusBadge>
                <StatusBadge tone="unknown">Uncertainty: {s.uncertainty}</StatusBadge>
              </span>
            </div>
            <details className="group border-t">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-medium text-brand-teal-strong [&::-webkit-details-marker]:hidden">
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /> How this score was calculated
              </summary>
              <div className="grid gap-4 px-4 pb-4 md:grid-cols-2">
                <table className="w-full text-sm">
                  <caption className="mb-1 text-left text-xs font-medium text-muted-foreground">Score breakdown</caption>
                  <tbody>
                    {s.breakdown.map((b) => <tr key={b.label} className="border-b"><td className="py-1">{b.label}</td><td className="py-1 text-right tabular-nums">{b.points > 0 ? "+" : ""}{b.points}</td></tr>)}
                    <tr className="font-semibold"><td className="py-1">Total</td><td className="py-1 text-right tabular-nums">{s.score}</td></tr>
                  </tbody>
                </table>
                <div className="text-sm">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Uncertainty ({s.uncertainty})</p>
                  {s.uncertaintyReasons.length ? <ul className="list-disc space-y-0.5 pl-5">{s.uncertaintyReasons.map((u) => <li key={u}>{u}</li>)}</ul> : <p>No uncertainty factors.</p>}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ol>
      <Card>
        <CardHeader>
          <CardTitle>Scoring method</CardTitle>
          <CardDescription>Fixed, documented weights – the same for every case.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Start from the Naranjo total.</li>
            <li>+{W.interactionObject} if the medicine is the affected drug of an interaction active at onset that raises this reaction; +{W.interactionPrecipitant} if it is the precipitant (interaction points capped at +{W.interactionCap}).</li>
            <li>+{W.perRiskFactor} per matched patient risk factor for this medicine and reaction (capped at +{W.riskFactorCap}).</li>
            <li>Medicines whose timing is not compatible are always listed last.</li>
            <li>Uncertainty: +{W.uncertainty.perKeyUnknown} per “Don&apos;t know” on Naranjo Q2, Q3, Q5, Q10; +{W.uncertainty.perMissingImportant} per important missing item (max {W.uncertainty.missingCap}); +{W.uncertainty.demoData} for demonstration data; +{W.uncertainty.notInKnowledgeBase} if not in the knowledge base. ≥{W.uncertainty.high} High, {W.uncertainty.moderate}–{W.uncertainty.high - 1} Moderate, otherwise Low.</li>
            <li>Not ranked when every candidate scores ≤0 on Naranjo or every candidate has High uncertainty.</li>
            <li>Wording: a pharmacist-confirmed WHO-UMC category takes precedence over the Naranjo category.</li>
          </ul>
        </CardContent>
      </Card>
      <StepNav id={id} step="ranking" />
    </div>
  );
}

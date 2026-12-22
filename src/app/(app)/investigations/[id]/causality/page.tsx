import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LabelMentions } from "@/components/clinical/label-mentions";
import { StatusBadge, TEMPORAL } from "@/components/clinical/status-badge";
import { EmptyState } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { WHO_LABELS } from "@/lib/clinical/whoUmc";
import { getCase } from "@/lib/data/cases";
import { StepNav } from "../step-nav";
import { AssessmentForm } from "./assessment-form";

export const metadata: Metadata = { title: "Causality – PharmaTrace" };

export default function CausalityPage({ params }: PageProps<"/investigations/[id]/causality">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Causality params={params} /></Suspense>;
}

async function Causality({ params }: { params: PageProps<"/investigations/[id]/causality">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const { evaluation: e } = c;
  const firstOpen = e.suspects.find((s) => !s.input.whoConfirmed)?.med.id;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Answers are pre-filled from the recorded data and the knowledge base; each shows where it came from. Review every answer, change any you disagree with, and confirm a WHO-UMC category for each candidate. Changes are recorded in the audit log.
      </p>
      {e.suspects.length === 0 ? (
        <EmptyState title="No candidate medicines">No medicine was taken before the reaction onset.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {e.suspects.map((s) => (
            <li key={s.med.id}>
              <details className="group rounded-xl border bg-card" open={s.med.id === firstOpen}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl p-4 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                  <span className="font-semibold">{s.med.genericName}</span>
                  <span className="text-sm text-muted-foreground">{s.med.dose} · {s.med.frequency}</span>
                  <span className="ml-auto flex flex-wrap gap-2">
                    <StatusBadge tone="unknown">Naranjo {s.input.naranjo.total} ({s.input.naranjo.category})</StatusBadge>
                    <StatusBadge tone={TEMPORAL[s.temporal.status].tone}>{TEMPORAL[s.temporal.status].label}</StatusBadge>
                    {s.input.whoConfirmed ? <StatusBadge tone="low">WHO-UMC confirmed: {WHO_LABELS[s.input.whoConfirmed]}</StatusBadge> : <StatusBadge tone="moderate">WHO-UMC not confirmed</StatusBadge>}
                    {!s.drug && <StatusBadge tone="moderate">Not in knowledge base</StatusBadge>}
                  </span>
                </summary>
                <div className="space-y-4 border-t p-4">
                  {!s.drug && c.kb.reaction && (
                    <Suspense fallback={<Skeleton className="h-20 w-full" />}>
                      <LabelMentions genericName={s.med.genericName} reactionName={c.kb.reaction.name} terms={[c.kb.reaction.name, ...c.kb.reaction.synonyms]} />
                    </Suspense>
                  )}
                  <AssessmentForm
                    investigationId={id}
                    medicationId={s.med.id}
                    name={s.med.genericName}
                    naranjoPrefill={s.naranjoPrefill}
                    naranjo={s.input.naranjo.answers}
                    whoPrefill={s.whoPrefill}
                    who={s.whoCriteria}
                    whoConfirmed={s.input.whoConfirmed ?? null}
                    locked={c.locked}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <StepNav id={id} step="causality" />
    </div>
  );
}

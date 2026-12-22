import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EvidenceQuote } from "@/components/clinical/evidence";
import { StatusBadge } from "@/components/clinical/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { CONVENTIONS } from "@/lib/clinical/riskFactors";
import { getCase } from "@/lib/data/cases";
import { StepNav } from "../step-nav";

export const metadata: Metadata = { title: "Alternative causes – PharmaTrace" };

const KIND = { DRUG: "Other medicine", CONDITION: "Condition", LAB: "Lab abnormality" } as const;

export default function AlternativesPage({ params }: PageProps<"/investigations/[id]/alternatives">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Alternatives params={params} /></Suspense>;
}

async function Alternatives({ params }: { params: PageProps<"/investigations/[id]/alternatives">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const { evaluation: e, kb } = c;
  const withRisk = e.suspects.filter((s) => s.riskFactors.length);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Alternative explanations</CardTitle>
          <CardDescription>
            Other medicines whose reference information lists this reaction, and recorded conditions or lab abnormalities that a source links to it. For each suspect, every other item counts as an alternative (Naranjo Q5, WHO-UMC).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!kb.reaction ? (
            <p className="text-sm text-muted-foreground">The reaction is not mapped to the knowledge base, so alternatives cannot be looked up. Consider other causes clinically.</p>
          ) : e.alternatives.length === 0 ? (
            <p className="text-sm text-muted-foreground">None identified in the recorded data. This does not rule out other causes – the pharmacist must confirm.</p>
          ) : (
            <ul className="space-y-4">
              {e.alternatives.map((a, i) => (
                <li key={i} className="space-y-2">
                  <p className="flex flex-wrap items-center gap-2"><StatusBadge tone="moderate">{KIND[a.kind]}</StatusBadge><span className="font-medium">{a.label}</span></p>
                  <p className="text-sm text-muted-foreground">{a.detail}</p>
                  {a.evidence && <EvidenceQuote evidence={a.evidence} source={kb.sources[a.evidence.sourceKey]} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Patient risk factors</CardTitle>
          <CardDescription>Risk factors a source names for a suspect–reaction pair that this patient has. App conventions: advanced age ≥{CONVENTIONS.advancedAgeYears}, low body weight &lt;{CONVENTIONS.lowBodyWeightKg} kg, renal impairment eGFR &lt;{CONVENTIONS.renalImpairmentEgfr}.</CardDescription>
        </CardHeader>
        <CardContent>
          {withRisk.length === 0 ? <p className="text-sm text-muted-foreground">No matched risk factors.</p> : (
            <ul className="space-y-4">
              {withRisk.map((s) => (
                <li key={s.med.id} className="space-y-2">
                  <p className="font-medium">{s.med.genericName}</p>
                  <ul className="flex flex-wrap gap-2">{s.riskFactors.map((r) => <li key={r.description}><StatusBadge tone="moderate">{r.description}</StatusBadge></li>)}</ul>
                  {s.profile?.riskFactors && <EvidenceQuote evidence={s.profile.riskFactors.evidence} source={kb.sources[s.profile.riskFactors.evidence.sourceKey]} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Missing information</CardTitle>
          <CardDescription>Gaps that limit the assessment. Important items raise the uncertainty of every suspect.</CardDescription>
        </CardHeader>
        <CardContent>
          {e.missing.length === 0 ? <p className="text-sm text-muted-foreground">No gaps detected.</p> : (
            <ul className="space-y-2">
              {e.missing.map((m) => (
                <li key={m.id} className="flex items-start gap-2 text-sm">
                  {m.importance === "IMPORTANT" ? <StatusBadge tone="high">Important</StatusBadge> : <StatusBadge tone="unknown">Info</StatusBadge>}
                  <span>{m.text}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <StepNav id={id} step="alternatives" />
    </div>
  );
}

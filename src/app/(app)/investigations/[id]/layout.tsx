import { Lock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DemoBadge } from "@/components/clinical/demo-badge";
import { InvestigationStepper } from "@/components/clinical/investigation-stepper";
import { severityTone, StatusBadge } from "@/components/clinical/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { audit } from "@/lib/audit";
import { requireVerified } from "@/lib/auth/session";
import { getCase } from "@/lib/data/cases";
import { fmtDate, humanise } from "@/lib/format";

export default function InvestigationLayout({ children, params }: LayoutProps<"/investigations/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<Skeleton className="h-36 w-full" />}>
        <Header params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function Header({ params }: { params: LayoutProps<"/investigations/[id]">["params"] }) {
  const user = await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  await audit({ userId: user.id, action: "VIEW", entityType: "Investigation", entityId: id });
  const { inv } = c;
  const base = `/investigations/${id}`;
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">
            ADR investigation · <Link href={`/patients/${inv.patientId}`} className="font-mono font-medium text-primary underline-offset-4 hover:underline">{inv.patient.pseudoId}</Link> · {inv.patient.ageYears} y {inv.patient.sex === "FEMALE" ? "F" : "M"}
          </p>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold text-primary">
            {inv.adrEvent.reactionName}
            <StatusBadge tone={severityTone(inv.adrEvent.severity)}>{humanise(inv.adrEvent.severity)}</StatusBadge>
          </h1>
          <p className="text-sm text-muted-foreground">
            Onset {fmtDate(inv.adrEvent.onsetDate)} · Knowledge-base term: {c.kb.reaction?.name ?? "not mapped"} · Status: {humanise(inv.status)}
          </p>
        </div>
        {c.kb.isDemo && <DemoBadge />}
      </div>
      {c.locked && (
        <Alert>
          <Lock aria-hidden />
          <AlertDescription>Finalised and locked. The report is frozen; the views below reflect current patient data. Start an amendment from the report step to make changes.</AlertDescription>
        </Alert>
      )}
      <InvestigationStepper
        hrefs={{
          patient: `/patients/${inv.patientId}/edit`,
          medications: `/patients/${inv.patientId}/medications`,
          adr: `/patients/${inv.patientId}/adr/${inv.adrEventId}/edit`,
          timeline: `${base}/timeline`,
          interactions: `${base}/interactions`,
          organ: `${base}/organ`,
          alternatives: `${base}/alternatives`,
          causality: `${base}/causality`,
          ranking: `${base}/ranking`,
          report: `${base}/report`,
        }}
      />
    </header>
  );
}

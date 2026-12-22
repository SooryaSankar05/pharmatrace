import { Lock, Stethoscope } from "lucide-react";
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
import { cn } from "@/lib/utils";

const CHIP = "rounded-full bg-muted px-2.5 py-1 font-medium text-foreground/80";
const EDGE = { high: "border-l-risk-high", moderate: "border-l-amber-500", low: "border-l-risk-low", unknown: "border-l-risk-unknown" } as const;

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
      <div className={cn("flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-l-4 bg-card p-5 shadow-sm", EDGE[severityTone(inv.adrEvent.severity)])}>
        <div className="flex min-w-0 items-start gap-4">
          <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-teal to-[#0b2545] text-white shadow-md sm:grid" aria-hidden>
            <Stethoscope className="size-6" />
          </span>
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold tracking-wider text-brand-teal-strong uppercase">ADR investigation</p>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-primary">
              {inv.adrEvent.reactionName}
              <StatusBadge tone={severityTone(inv.adrEvent.severity)}>{humanise(inv.adrEvent.severity)}</StatusBadge>
            </h1>
            <ul className="flex flex-wrap gap-2 text-xs">
              <li><Link href={`/patients/${inv.patientId}`} className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 font-mono font-semibold text-primary-foreground hover:bg-primary/90">{inv.patient.pseudoId}</Link></li>
              <li className={CHIP}>{inv.patient.ageYears} y {inv.patient.sex === "FEMALE" ? "F" : "M"}</li>
              <li className={CHIP}>Onset {fmtDate(inv.adrEvent.onsetDate)}</li>
              <li className={CHIP}>Knowledge-base term: {c.kb.reaction?.name ?? "not mapped"}</li>
              <li className={CHIP}>Status: {humanise(inv.status)}</li>
            </ul>
          </div>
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

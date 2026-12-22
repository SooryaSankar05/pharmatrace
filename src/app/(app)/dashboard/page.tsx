import { AlertTriangle, ClipboardCheck, FolderOpen, Pill, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { severityTone, StatusBadge } from "@/components/clinical/status-badge";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { isActiveOn, POLYPHARMACY_THRESHOLD } from "@/lib/data/patients";
import { db } from "@/lib/db";
import { fmtDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard – PharmaTrace" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Suspected adverse drug reaction investigations across your patients."
        actions={<Button asChild size="lg"><Link href="/investigations/new"><Plus aria-hidden /> Start New ADR Investigation</Link></Button>}
      />
      <Suspense fallback={<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>}>
        <Kpis />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RecentCases />
      </Suspense>
    </div>
  );
}

const OPEN = { status: { not: "FINALISED" as const } };

async function Kpis() {
  await requireVerified();
  const scope = await patientScope();
  const [patients, openInvs, adrs] = await Promise.all([
    db.patient.findMany({ where: scope, select: { medications: { select: { startDate: true, stopDate: true } } } }),
    db.investigation.findMany({
      where: { ...OPEN, patient: scope },
      select: {
        adrEvent: { select: { onsetDate: true, worsenedAfterDrugIds: true } },
        patient: { select: { medications: { select: { id: true, startDate: true } } } },
        suspects: { where: { whoUmcConfirmed: { not: null } }, select: { medicationId: true } },
      },
    }),
    db.adrEvent.findMany({ where: { patient: scope }, select: { severity: true, seriousness: true, investigations: { select: { status: true } } } }),
  ]);
  const poly = patients.filter((p) => p.medications.filter((m) => isActiveOn(m)).length >= POLYPHARMACY_THRESHOLD).length;
  // Pending: an open investigation with at least one candidate medicine lacking a confirmed WHO-UMC category.
  const pending = openInvs.filter((i) => {
    const worse = new Set((i.adrEvent.worsenedAfterDrugIds as string[] | null) ?? []);
    const candidates = i.patient.medications.filter((m) => m.startDate <= i.adrEvent.onsetDate || worse.has(m.id));
    const confirmed = new Set(i.suspects.map((s) => s.medicationId));
    return candidates.some((m) => !confirmed.has(m.id));
  }).length;
  const high = adrs.filter(
    (a) => (a.severity === "SEVERE" || a.severity === "LIFE_THREATENING" || (a.seriousness as string[]).length > 0) && !a.investigations.some((i) => i.status === "FINALISED"),
  ).length;

  const kpis = [
    { label: "Total patients", value: patients.length, icon: Users, note: "Pseudonymous records" },
    { label: "Polypharmacy patients", value: poly, icon: Pill, note: `≥${POLYPHARMACY_THRESHOLD} concurrent active medicines` },
    { label: "Active investigations", value: openInvs.length, icon: FolderOpen, note: "Not yet finalised" },
    { label: "Pending assessments", value: pending, icon: ClipboardCheck, note: "Causality not confirmed for every suspect" },
    { label: "High-priority alerts", value: high, icon: AlertTriangle, note: "Serious or severe reactions without a finalised report", alert: true },
  ];
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {kpis.map((k) => (
        <li key={k.label}>
          <Card className={k.alert && k.value > 0 ? "border-risk-high/40" : undefined}>
            <CardHeader>
              <CardDescription className="flex items-center gap-2"><k.icon className="size-4" aria-hidden />{k.label}</CardDescription>
              <CardTitle className="flex items-center gap-2 text-3xl tabular-nums">
                {k.value}
                {k.alert && (k.value > 0 ? <StatusBadge tone="high">Needs review</StatusBadge> : <StatusBadge tone="low">None</StatusBadge>)}
              </CardTitle>
            </CardHeader>
            <CardContent><p className="text-xs text-muted-foreground">{k.note}</p></CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

const statusTone = (s: string) => (s === "FINALISED" ? "low" : s === "AWAITING_REVIEW" ? "moderate" : "unknown") as "low" | "moderate" | "unknown";

async function RecentCases() {
  await requireVerified();
  const cases = await db.investigation.findMany({
    where: { patient: await patientScope() },
    orderBy: { updatedAt: "desc" },
    take: 6,
    include: { patient: { select: { pseudoId: true } }, adrEvent: { select: { reactionName: true, severity: true, onsetDate: true } } },
  });
  return (
    <section aria-labelledby="recent-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="recent-heading" className="text-lg font-semibold text-primary">Recent cases</h2>
        <Link href="/investigations" className="text-sm font-medium text-brand-teal-strong underline-offset-4 hover:underline">All investigations</Link>
      </div>
      {cases.length === 0 ? (
        <EmptyState icon={<FolderOpen className="size-8" />} title="No investigations yet">
          <Link href="/investigations/new" className="font-medium text-brand-teal-strong underline">Start the first investigation</Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {cases.map((c) => (
            <li key={c.id}>
              <Link href={`/investigations/${c.id}/timeline`} className="block h-full rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-primary">{c.patient.pseudoId}</span>
                  <StatusBadge tone={statusTone(c.status)}>{humanise(c.status)}</StatusBadge>
                </div>
                <p className="mt-2 font-medium">{c.adrEvent.reactionName}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  Onset {fmtDate(c.adrEvent.onsetDate)} <StatusBadge tone={severityTone(c.adrEvent.severity)}>{humanise(c.adrEvent.severity)}</StatusBadge>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Updated {fmtDate(c.updatedAt)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

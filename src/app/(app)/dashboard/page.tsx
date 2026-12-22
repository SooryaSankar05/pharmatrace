import { AlertTriangle, ClipboardCheck, FolderOpen, Pill, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { severityTone, StatusBadge } from "@/components/clinical/status-badge";
import { EmptyState } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { isActiveOn, POLYPHARMACY_THRESHOLD } from "@/lib/data/patients";
import { db } from "@/lib/db";
import { fmtDate, humanise } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard – PharmaTrace" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2545] via-[#0f3460] to-[#0b7a72] px-6 py-8 text-white shadow-lg sm:px-8">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-teal/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-sm font-semibold tracking-wider text-teal-200 uppercase">PharmaTrace</p>
            <h1 className="mt-1 text-3xl font-bold">Dashboard</h1>
            <p className="mt-2 text-white/85">Suspected adverse drug reaction investigations across your patients.</p>
          </div>
          <Button asChild size="lg" variant="secondary" className="bg-white text-primary shadow-md hover:bg-white/90">
            <Link href="/investigations/new"><Plus aria-hidden /> Start New ADR Investigation</Link>
          </Button>
        </div>
      </section>
      <Suspense fallback={<div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>}>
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
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
      {kpis.map((k) => (
        <li key={k.label} className={k.alert ? "col-span-2 xl:col-span-1" : undefined}>
          <Card className={cn("h-full", k.alert && k.value > 0 && "ring-risk-high/40")}>
            <CardHeader>
              <span className={cn("mb-2 grid size-10 place-items-center rounded-xl", k.alert ? "bg-risk-high-bg text-risk-high" : "bg-accent text-brand-teal-strong")} aria-hidden>
                <k.icon className="size-5" />
              </span>
              <CardDescription>{k.label}</CardDescription>
              <CardTitle className="flex items-center gap-2 font-heading text-3xl font-bold text-primary tabular-nums">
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
              <Link href={`/investigations/${c.id}/timeline`} className="block h-full rounded-xl border bg-card p-4 shadow-sm transition hover:border-brand-teal/40 hover:shadow-md motion-safe:hover:-translate-y-0.5">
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

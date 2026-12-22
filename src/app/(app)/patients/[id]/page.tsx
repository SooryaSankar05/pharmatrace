import { Activity, FlaskConical, HeartPulse, Pencil, Pill, Plus, Ruler, UserRound, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiverCard, RenalCard } from "@/components/clinical/organ-cards";
import { severityTone, StatusBadge } from "@/components/clinical/status-badge";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { audit } from "@/lib/audit";
import { requireVerified } from "@/lib/auth/session";
import { assessLiver, hasLiverDisease } from "@/lib/clinical/liver";
import { assessRenal } from "@/lib/clinical/renal";
import { adrLocked, getPatientFull, isActiveOn, POLYPHARMACY_THRESHOLD, toCtx } from "@/lib/data/patients";
import { fmtDate, humanise } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DeleteLab } from "./delete-lab";
import { startInvestigation } from "../../investigations/actions";

export const metadata: Metadata = { title: "Patient – PharmaTrace" };

export default function PatientPage({ params }: PageProps<"/patients/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
      <Patient params={params} />
    </Suspense>
  );
}

const flag = (l: { value: number; refLow: number | null; refHigh: number | null }) =>
  l.refHigh != null && l.value > l.refHigh ? <StatusBadge tone="high">High</StatusBadge> : l.refLow != null && l.value < l.refLow ? <StatusBadge tone="moderate">Low</StatusBadge> : null;
const abnormal = (l: { value: number; refLow: number | null; refHigh: number | null }) => (l.refHigh != null && l.value > l.refHigh) || (l.refLow != null && l.value < l.refLow);
const EDGE = { high: "border-l-risk-high", moderate: "border-l-amber-500", low: "border-l-risk-low", unknown: "border-l-risk-unknown" } as const;

function SectionTitle({ id, icon: Icon, children }: { id: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-lg font-semibold text-primary">
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-brand-teal-strong" aria-hidden><Icon className="size-4" /></span>
      {children}
    </h2>
  );
}

function Stat({ icon: Icon, label, value, extra }: { icon: LucideIcon; label: string; value: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
      <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-accent text-brand-teal-strong sm:grid" aria-hidden><Icon className="size-5" /></span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="flex flex-wrap items-center gap-2 font-heading font-semibold text-primary">{value}{extra}</p>
      </div>
    </li>
  );
}
const range = (l: { refLow: number | null; refHigh: number | null }) => (l.refLow == null && l.refHigh == null ? "—" : `${l.refLow ?? ""}–${l.refHigh ?? ""}`);

async function Patient({ params }: { params: PageProps<"/patients/[id]">["params"] }) {
  const user = await requireVerified();
  const { id } = await params;
  const p = await getPatientFull(id);
  if (!p) notFound();
  await audit({ userId: user.id, action: "VIEW", entityType: "Patient", entityId: p.id });

  const ctx = toCtx(p);
  const renal = assessRenal(ctx);
  const liver = assessLiver(ctx);
  const active = p.medications.filter((m) => isActiveOn(m));

  return (
    <div className="space-y-6">
      <PageHeader
        title={<span className="font-mono">{p.pseudoId}</span>}
        icon={UserRound}
        description={`${p.ageYears} years · ${p.sex === "FEMALE" ? "Female" : "Male"} · ${p.weightKg ? `${p.weightKg} kg` : "weight not recorded"} · ${p.heightCm ? `${p.heightCm} cm` : "height not recorded"}`}
        actions={
          <>
            <Button asChild variant="outline"><Link href={`/patients/${p.id}/edit`}><Pencil aria-hidden /> Edit profile</Link></Button>
            <Button asChild variant="outline"><Link href={`/patients/${p.id}/labs/new`}><FlaskConical aria-hidden /> Add lab results</Link></Button>
            <Button asChild variant="outline"><Link href={`/patients/${p.id}/medications`}><Pill aria-hidden /> Medications</Link></Button>
            <Button asChild><Link href={`/patients/${p.id}/adr/new`}><Plus aria-hidden /> Record ADR</Link></Button>
          </>
        }
      />

      <ul aria-label="Patient summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={UserRound} label="Age / sex" value={`${p.ageYears} y · ${p.sex === "FEMALE" ? "Female" : "Male"}`} />
        <Stat icon={Ruler} label="Weight / height" value={`${p.weightKg ? `${p.weightKg} kg` : "—"} · ${p.heightCm ? `${p.heightCm} cm` : "—"}`} />
        <Stat icon={Pill} label="Active medicines" value={`${active.length} of ${p.medications.length}`} extra={active.length >= POLYPHARMACY_THRESHOLD && <StatusBadge tone="moderate">Polypharmacy</StatusBadge>} />
        <Stat icon={HeartPulse} label="ADRs · lab results" value={`${p.adrEvents.length} · ${p.labs.length}`} extra={p.labs.some(abnormal) && <StatusBadge tone="high">Abnormal labs</StatusBadge>} />
      </ul>

      <section aria-labelledby="adr-heading" className="space-y-3">
        <SectionTitle id="adr-heading" icon={Activity}>Adverse drug reactions</SectionTitle>
        {p.adrEvents.length === 0 ? (
          <EmptyState icon={<Activity className="size-8" />} title="No reactions recorded">
            <Link href={`/patients/${p.id}/adr/new`} className="font-medium text-brand-teal-strong underline">Record a suspected ADR</Link>
          </EmptyState>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {p.adrEvents.map((a) => {
              const inv = a.investigations[0];
              const serious = (a.seriousness as string[]).length > 0;
              return (
                <li key={a.id}>
                  <Card size="sm" className={cn("h-full border-l-4", EDGE[severityTone(a.severity)])}>
                    <CardHeader>
                      <CardTitle className="flex flex-wrap items-center gap-2">
                        {a.reactionName}
                        <StatusBadge tone={severityTone(a.severity)}>{humanise(a.severity)}</StatusBadge>
                        {serious && <StatusBadge tone="high">Serious</StatusBadge>}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <p className="text-muted-foreground">Onset {fmtDate(a.onsetDate)}{inv ? ` · Investigation ${humanise(inv.status)}` : " · Not yet investigated"}</p>
                      <div className="flex flex-wrap gap-2">
                        {inv && <Button asChild size="sm" variant="outline"><Link href={`/investigations/${inv.id}/timeline`}>Open investigation</Link></Button>}
                        {(!inv || inv.status === "FINALISED") && (
                          <form action={startInvestigation}>
                            <input type="hidden" name="adrEventId" value={a.id} />
                            <Button type="submit" size="sm">{inv ? "Start new investigation" : "Run investigation"}</Button>
                          </form>
                        )}
                        {!adrLocked(a) && <Button asChild size="sm" variant="ghost"><Link href={`/patients/${p.id}/adr/${a.id}/edit`}>Edit reaction</Link></Button>}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <RenalCard renal={renal} />
        <LiverCard liver={liver} liverDisease={hasLiverDisease(ctx)} />
        <Card>
          <CardHeader><CardTitle>Conditions, allergies and medicines</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <h3 className="font-medium">Conditions</h3>
              {p.conditions.length ? (
                <ul className="mt-1 space-y-0.5">{p.conditions.map((c) => <li key={c.id}>{c.name}{!c.active && <span className="text-muted-foreground"> (resolved)</span>}{c.onsetDate && <span className="text-muted-foreground"> · since {fmtDate(c.onsetDate)}</span>}</li>)}</ul>
              ) : <p className="text-muted-foreground">None recorded</p>}
            </div>
            <div>
              <h3 className="font-medium">Allergies / intolerances</h3>
              {p.allergies.length ? <ul className="mt-1 space-y-0.5">{p.allergies.map((a) => <li key={a.id}>{a.allergen} – {a.reactionType}</li>)}</ul> : <p className="text-muted-foreground">None recorded</p>}
            </div>
            <div>
              <h3 className="font-medium">Medicines</h3>
              <p className="flex flex-wrap items-center gap-2">
                {active.length} active of {p.medications.length}
                {active.length >= POLYPHARMACY_THRESHOLD && <StatusBadge tone="moderate">Polypharmacy (≥{POLYPHARMACY_THRESHOLD})</StatusBadge>}
              </p>
              <Link href={`/patients/${p.id}/medications`} className="font-medium text-brand-teal-strong underline">View medication history</Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <section id="labs" aria-labelledby="labs-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <SectionTitle id="labs-heading" icon={FlaskConical}>Laboratory results</SectionTitle>
          <Button asChild size="sm" variant="outline"><Link href={`/patients/${p.id}/labs/new`}><Plus aria-hidden /> Add results</Link></Button>
        </div>
        {p.labs.length === 0 ? (
          <EmptyState icon={<FlaskConical className="size-8" />} title="No results recorded" />
        ) : (
          <>
            <Card className="hidden md:block">
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Date</TableHead><TableHead>Test</TableHead><TableHead>Result</TableHead><TableHead>Reference</TableHead><TableHead>Flag</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {p.labs.map((l) => (
                      <TableRow key={l.id} className={abnormal(l) ? "bg-risk-high-bg/40" : undefined}>
                        <TableCell>{fmtDate(l.takenAt)}</TableCell>
                        <TableCell>{l.name}</TableCell>
                        <TableCell className="font-medium">{l.value} {l.unit}</TableCell>
                        <TableCell>{range(l)}</TableCell>
                        <TableCell>{flag(l)}</TableCell>
                        <TableCell className="text-right"><DeleteLab id={l.id} label={`${l.name} ${fmtDate(l.takenAt)}`} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <ul className="space-y-2 md:hidden">
              {p.labs.map((l) => (
                <li key={l.id} className={cn("flex items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm", abnormal(l) && "border-risk-high/30 bg-risk-high-bg/40")}>
                  <div>
                    <p className="font-medium">{l.name}: {l.value} {l.unit} {flag(l)}</p>
                    <p className="text-muted-foreground">{fmtDate(l.takenAt)} · ref {range(l)}</p>
                  </div>
                  <DeleteLab id={l.id} label={`${l.name} ${fmtDate(l.takenAt)}`} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}


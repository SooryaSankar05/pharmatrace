import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusBadge, TEMPORAL } from "@/components/clinical/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { getCase } from "@/lib/data/cases";
import { isoDay } from "@/lib/format";
import { StepNav } from "../step-nav";
import { TimelineChart, type TimelineData } from "./timeline-chart";

export const metadata: Metadata = { title: "Timeline – PharmaTrace" };

export default function TimelinePage({ params }: PageProps<"/investigations/[id]/timeline">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Timeline params={params} /></Suspense>;
}

async function Timeline({ params }: { params: PageProps<"/investigations/[id]/timeline">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const { inv, evaluation: e } = c;
  const suspectIds = new Set(e.suspects.map((s) => s.med.id));
  const interacting = new Set(e.relevantInteractions.flatMap((f) => [f.object.id, f.precipitant.id]));
  const data: TimelineData = {
    onset: isoDay(inv.adrEvent.onsetDate),
    today: isoDay(new Date()),
    lanes: inv.patient.medications.map((m) => ({
      id: m.id, name: m.genericName, detail: `${m.dose} · ${m.frequency}`, start: isoDay(m.startDate), stop: m.stopDate ? isoDay(m.stopDate) : null,
      suspect: suspectIds.has(m.id), interacting: interacting.has(m.id),
      changes: m.doseChanges.map((d) => ({ date: isoDay(d.date), label: `${d.oldDose} → ${d.newDose}` })),
    })),
    // One marker per sampling date, so same-day results don't overlap.
    labs: Object.values(
      inv.patient.labs.reduce<Record<string, TimelineData["labs"][number]>>((acc, l) => {
        const date = isoDay(l.takenAt);
        const abnormal = (l.refHigh != null && l.value > l.refHigh) || (l.refLow != null && l.value < l.refLow);
        const text = `${l.name} ${l.value} ${l.unit}${abnormal ? " ⚠" : ""}`;
        acc[date] = acc[date] ? { ...acc[date], label: `${acc[date].label}; ${text}`, abnormal: acc[date].abnormal || abnormal } : { date, label: text, abnormal };
        return acc;
      }, {}),
    ),
  };
  return (
    <div className="space-y-6">
      <TimelineChart data={data} />
      <Card>
        <CardHeader>
          <CardTitle>Timing per candidate medicine</CardTitle>
          <CardDescription>
            Reference event = the latest of: drug start, dose change, or start of a drug that raises this drug&apos;s exposure. Characteristic latencies are only used when a source states them; the demo data contains none.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {e.suspects.map((s) => (
              <li key={s.med.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium">{s.med.genericName}</p>
                  <p className="text-sm text-muted-foreground">{s.temporal.reason}</p>
                </div>
                <StatusBadge tone={TEMPORAL[s.temporal.status].tone}>{TEMPORAL[s.temporal.status].label}</StatusBadge>
              </li>
            ))}
            {e.excluded.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium">{m.genericName}</p>
                  <p className="text-sm text-muted-foreground">Started after onset and no worsening recorded – not a candidate.</p>
                </div>
                <StatusBadge tone="low">Not compatible</StatusBadge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <StepNav id={id} step="timeline" />
    </div>
  );
}

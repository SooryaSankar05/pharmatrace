import { ArrowRight, Pill, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusBadge } from "@/components/clinical/status-badge";
import { patientFlowHrefs, Stepper } from "@/components/clinical/stepper";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { getPatientFull, isActiveOn, POLYPHARMACY_THRESHOLD } from "@/lib/data/patients";
import { isoDay } from "@/lib/format";
import { MedicationTable } from "./medication-table";

export const metadata: Metadata = { title: "Medication history – PharmaTrace" };

export default function MedicationsPage(props: PageProps<"/patients/[id]/medications">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Medications {...props} />
    </Suspense>
  );
}

async function Medications({ params, searchParams }: PageProps<"/patients/[id]/medications">) {
  await requireVerified();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const flow = sp.flow === "1";
  const p = await getPatientFull(id);
  if (!p) notFound();
  const rows = p.medications.map((m) => ({
    id: m.id, genericName: m.genericName, brandName: m.brandName, strength: m.strength, dose: m.dose, frequency: m.frequency, route: m.route,
    indication: m.indication, startDate: isoDay(m.startDate), stopDate: m.stopDate ? isoDay(m.stopDate) : null, active: isActiveOn(m), inKb: !!m.drugKey,
    doseChanges: m.doseChanges.map((c) => ({ date: isoDay(c.date), oldDose: c.oldDose, newDose: c.newDose, reason: c.reason })),
  }));
  const active = rows.filter((r) => r.active).length;
  return (
    <div className="space-y-6">
      {flow && <Stepper current="medications" hrefs={patientFlowHrefs(p.id)} />}
      <PageHeader icon={Pill}
        title={<>Medication history – <Link href={`/patients/${p.id}`} className="font-mono underline-offset-4 hover:underline">{p.pseudoId}</Link></>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {active} active · {rows.length} total
            {active >= POLYPHARMACY_THRESHOLD && <StatusBadge tone="moderate">Polypharmacy (≥{POLYPHARMACY_THRESHOLD} concurrent)</StatusBadge>}
          </span>
        }
        actions={
          <>
            <Button asChild variant={flow ? "outline" : "default"}><Link href={`/patients/${p.id}/medications/new${flow ? "?flow=1" : ""}`}><Plus aria-hidden /> Add medicine</Link></Button>
            {flow && <Button asChild><Link href={`/patients/${p.id}/adr/new?flow=1`}>Continue to ADR recording <ArrowRight aria-hidden /></Link></Button>}
          </>
        }
      />
      <MedicationTable patientId={p.id} meds={rows} locked={false} flow={flow} />
    </div>
  );
}

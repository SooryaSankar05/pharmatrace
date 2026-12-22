import { Pill } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { patientFlowHrefs, Stepper } from "@/components/clinical/stepper";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { db } from "@/lib/db";
import { isoDay } from "@/lib/format";
import { knowledge } from "@/lib/knowledge";
import type { MedicationInput } from "@/lib/validation/clinical";
import { MedicationForm } from "../../medication-form";

export const metadata: Metadata = { title: "Edit medicine – PharmaTrace" };

export default function EditMedicationPage(props: PageProps<"/patients/[id]/medications/[medId]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
      <EditMedication {...props} />
    </Suspense>
  );
}

async function EditMedication({ params, searchParams }: PageProps<"/patients/[id]/medications/[medId]/edit">) {
  await requireVerified();
  const [{ id, medId }, sp] = await Promise.all([params, searchParams]);
  const flow = sp.flow === "1";
  const m = await db.medication.findFirst({ where: { id: medId, patientId: id, patient: await patientScope() }, include: { doseChanges: { orderBy: { date: "asc" } }, patient: { select: { pseudoId: true } } } });
  if (!m) notFound();
  const kbDrugs = (await knowledge.listDrugs()).map((d) => d.genericName);
  const initial: MedicationInput = {
    genericName: m.genericName, brandName: m.brandName ?? "", strength: m.strength ?? "", dosageForm: m.dosageForm ?? "", dose: m.dose, frequency: m.frequency,
    route: m.route as MedicationInput["route"], indication: m.indication ?? "", startDate: isoDay(m.startDate), stopDate: m.stopDate ? isoDay(m.stopDate) : "",
    doseChanges: m.doseChanges.map((c) => ({ date: isoDay(c.date), oldDose: c.oldDose, newDose: c.newDose, reason: c.reason ?? "" })),
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flow && <Stepper current="medications" hrefs={patientFlowHrefs(id)} />}
      <PageHeader icon={Pill} title={<>Edit {m.genericName} – <span className="font-mono">{m.patient.pseudoId}</span></>} />
      <MedicationForm patientId={id} medicationId={m.id} initial={initial} kbDrugs={kbDrugs} flow={flow} />
    </div>
  );
}

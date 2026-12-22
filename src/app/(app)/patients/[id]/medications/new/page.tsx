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
import { knowledge } from "@/lib/knowledge";
import { emptyMedication } from "@/lib/validation/clinical";
import { MedicationForm } from "../medication-form";

export const metadata: Metadata = { title: "Add medicine – PharmaTrace" };

export default function NewMedicationPage(props: PageProps<"/patients/[id]/medications/new">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
      <NewMedication {...props} />
    </Suspense>
  );
}

async function NewMedication({ params, searchParams }: PageProps<"/patients/[id]/medications/new">) {
  await requireVerified();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const flow = sp.flow === "1";
  const p = await db.patient.findFirst({ where: { id, ...(await patientScope()) }, select: { id: true, pseudoId: true } });
  if (!p) notFound();
  const kbDrugs = (await knowledge.listDrugs()).map((d) => d.genericName);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flow && <Stepper current="medications" hrefs={patientFlowHrefs(p.id)} />}
      <PageHeader icon={Pill} title={<>Add medicine – <span className="font-mono">{p.pseudoId}</span></>} />
      <MedicationForm patientId={p.id} medicationId={null} initial={emptyMedication()} kbDrugs={kbDrugs} flow={flow} />
    </div>
  );
}

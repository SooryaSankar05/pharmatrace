import { UserPen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { patientFlowHrefs, Stepper } from "@/components/clinical/stepper";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { assessRenal } from "@/lib/clinical/renal";
import { getPatientFull, toCtx } from "@/lib/data/patients";
import { fmtDate, isoDay } from "@/lib/format";
import { PatientForm } from "../../patient-form";

export const metadata: Metadata = { title: "Edit patient – PharmaTrace" };

export default function EditPatientPage(props: PageProps<"/patients/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <EditPatient {...props} />
    </Suspense>
  );
}

async function EditPatient({ params, searchParams }: PageProps<"/patients/[id]/edit">) {
  await requireVerified();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const flow = sp.flow === "1";
  const p = await getPatientFull(id);
  if (!p) notFound();
  const renal = assessRenal({ ...toCtx(p), egfrOverride: null });
  const s = (v: number | null) => (v == null ? "" : String(v));
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flow && <Stepper current="patient" hrefs={patientFlowHrefs(p.id)} />}
      <PageHeader icon={UserPen}
        title={<>Edit <span className="font-mono">{p.pseudoId}</span></>}
        description={<>Profile, conditions and allergies. Lab results are added from the <Link className="underline" href={`/patients/${p.id}#labs`}>patient page</Link>.</>}
      />
      <PatientForm
        mode="edit"
        flow={flow}
        patientId={p.id}
        calculatedEgfr={renal.egfrCalculated != null && renal.creatinine ? { value: renal.egfrCalculated, date: fmtDate(renal.creatinine.takenAt) } : undefined}
        initial={{
          pseudoId: p.pseudoId, ageYears: String(p.ageYears), sex: p.sex, weightKg: s(p.weightKg), heightCm: s(p.heightCm),
          egfrOverride: s(p.egfrOverride), egfrOverrideReason: p.egfrOverrideReason ?? "",
          conditions: p.conditions.map((c) => ({ name: c.name, onsetDate: c.onsetDate ? isoDay(c.onsetDate) : "", active: c.active })),
          allergies: p.allergies.map((a) => ({ allergen: a.allergen, reactionType: a.reactionType })),
        }}
      />
    </div>
  );
}

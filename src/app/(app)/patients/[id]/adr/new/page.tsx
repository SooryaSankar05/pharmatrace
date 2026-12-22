import { Activity } from "lucide-react";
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
import { emptyAdr } from "@/lib/validation/clinical";
import { AdrForm } from "../adr-form";

export const metadata: Metadata = { title: "Record ADR – PharmaTrace" };

export default function NewAdrPage(props: PageProps<"/patients/[id]/adr/new">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <NewAdr {...props} />
    </Suspense>
  );
}

async function NewAdr({ params, searchParams }: PageProps<"/patients/[id]/adr/new">) {
  await requireVerified();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const flow = sp.flow === "1";
  const p = await db.patient.findFirst({ where: { id, ...(await patientScope()) }, include: { medications: { orderBy: { startDate: "asc" } } } });
  if (!p) notFound();
  const reactions = (await knowledge.listReactions()).map((r) => ({ key: r.key, name: r.name }));
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flow && <Stepper current="adr" hrefs={patientFlowHrefs(p.id)} />}
      <PageHeader icon={Activity} title={<>Record suspected ADR – <span className="font-mono">{p.pseudoId}</span></>} description="Describe what happened. The investigation starts once the reaction is saved." />
      <AdrForm
        patientId={p.id}
        adrId={null}
        initial={emptyAdr()}
        meds={p.medications.map((m) => ({ id: m.id, name: m.genericName, startDate: isoDay(m.startDate) }))}
        reactions={reactions}
        flow={flow}
      />
    </div>
  );
}

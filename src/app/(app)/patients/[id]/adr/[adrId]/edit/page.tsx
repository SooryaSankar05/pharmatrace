import { Activity } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { adrLocked } from "@/lib/data/patients";
import { db } from "@/lib/db";
import { isoDay } from "@/lib/format";
import { knowledge } from "@/lib/knowledge";
import type { AdrInput } from "@/lib/validation/clinical";
import { AdrForm } from "../../adr-form";

export const metadata: Metadata = { title: "Edit ADR – PharmaTrace" };

export default function EditAdrPage(props: PageProps<"/patients/[id]/adr/[adrId]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <EditAdr {...props} />
    </Suspense>
  );
}

async function EditAdr({ params }: PageProps<"/patients/[id]/adr/[adrId]/edit">) {
  await requireVerified();
  const { id, adrId } = await params;
  const scope = await patientScope();
  const [a, meds] = await Promise.all([
    db.adrEvent.findFirst({ where: { id: adrId, patientId: id, patient: scope }, include: { investigations: { select: { status: true } }, patient: { select: { pseudoId: true } } } }),
    db.medication.findMany({ where: { patientId: id, patient: scope }, orderBy: { startDate: "asc" } }),
  ]);
  if (!a) notFound();
  const reactions = (await knowledge.listReactions()).map((r) => ({ key: r.key, name: r.name }));
  const initial: AdrInput = {
    reactionName: a.reactionName, reactionKey: a.reactionKey ?? "", manifestations: a.manifestations, onsetDate: isoDay(a.onsetDate),
    durationDays: a.durationDays == null ? "" : String(a.durationDays), severity: a.severity, seriousness: a.seriousness as string[],
    relatedLabFindings: a.relatedLabFindings ?? "", previousSimilar: a.previousSimilar ?? "",
    dechallengeDone: a.dechallengeDone, dechallengeOutcome: a.dechallengeOutcome ?? "", dechallengeDrugId: a.dechallengeDrugId ?? "",
    rechallengeDone: a.rechallengeDone, rechallengeOutcome: a.rechallengeOutcome ?? "", rechallengeDrugId: a.rechallengeDrugId ?? "",
    worsenedAfterDrugIds: Array.isArray(a.worsenedAfterDrugIds) ? (a.worsenedAfterDrugIds as string[]) : [],
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader icon={Activity} title={<>Edit reaction – <span className="font-mono">{a.patient.pseudoId}</span></>} />
      {adrLocked(a) ? (
        <Alert><AlertDescription>This reaction belongs to a finalised investigation and is locked. Start a new investigation to record changes.</AlertDescription></Alert>
      ) : (
        <AdrForm patientId={id} adrId={a.id} initial={initial} meds={meds.map((m) => ({ id: m.id, name: m.genericName, startDate: isoDay(m.startDate) }))} reactions={reactions} flow={false} />
      )}
    </div>
  );
}

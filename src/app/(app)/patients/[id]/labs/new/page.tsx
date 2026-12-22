import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { db } from "@/lib/db";
import { AddLabsForm } from "../../../lab-panel";

export const metadata: Metadata = { title: "Add lab results – PharmaTrace" };

export default function NewLabsPage({ params }: PageProps<"/patients/[id]/labs/new">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <NewLabs params={params} />
    </Suspense>
  );
}

async function NewLabs({ params }: { params: PageProps<"/patients/[id]/labs/new">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const p = await db.patient.findFirst({ where: { id, ...(await patientScope()) }, select: { id: true, pseudoId: true, ageYears: true, sex: true, weightKg: true } });
  if (!p) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader icon={FlaskConical} title={<>Add results – <span className="font-mono">{p.pseudoId}</span></>} description="One sampling date per entry. Leave unused fields empty." />
      <AddLabsForm patientId={p.id} demographics={{ ageYears: p.ageYears, sex: p.sex, weightKg: p.weightKg ?? undefined }} />
    </div>
  );
}

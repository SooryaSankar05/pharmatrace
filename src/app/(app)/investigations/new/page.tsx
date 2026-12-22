import { FolderPlus, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stepper } from "@/components/clinical/stepper";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "New investigation – PharmaTrace" };

export default function NewInvestigationPage() {
  return (
    <div className="space-y-6">
      <Stepper current="patient" hrefs={{}} />
      <PageHeader icon={FolderPlus} title="Start new ADR investigation" description="Register a new patient, or continue with an existing patient's medication history." />
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>New patient</CardTitle>
            <CardDescription>Pseudonymous profile, baseline renal and liver results.</CardDescription>
          </CardHeader>
          <CardContent><Button asChild><Link href="/patients/new?flow=1"><UserPlus aria-hidden /> Register patient</Link></Button></CardContent>
        </Card>
        <Suspense fallback={<Skeleton className="h-64" />}><Existing /></Suspense>
      </div>
    </div>
  );
}

async function Existing() {
  await requireVerified();
  const patients = await db.patient.findMany({ where: await patientScope(), orderBy: { updatedAt: "desc" }, take: 50, select: { id: true, pseudoId: true, ageYears: true, sex: true, _count: { select: { medications: true } } } });
  return (
    <Card>
      <CardHeader><CardTitle>Existing patient</CardTitle><CardDescription>Most recently updated first.</CardDescription></CardHeader>
      <CardContent>
        {patients.length === 0 ? <p className="text-sm text-muted-foreground">No patients registered yet.</p> : (
          <ul className="divide-y">
            {patients.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span><span className="font-mono font-medium">{p.pseudoId}</span> <span className="text-sm text-muted-foreground">· {p.ageYears} y {p.sex === "FEMALE" ? "F" : "M"} · {p._count.medications} medicines</span></span>
                <Button asChild size="sm" variant="outline"><Link href={`/patients/${p.id}/medications?flow=1`} aria-label={`Continue with ${p.pseudoId}`}>Continue</Link></Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

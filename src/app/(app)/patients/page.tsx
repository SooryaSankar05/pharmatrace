import { Plus, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/clinical/status-badge";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { isActiveOn, POLYPHARMACY_THRESHOLD } from "@/lib/data/patients";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Patients – PharmaTrace" };

export default function PatientsPage({ searchParams }: PageProps<"/patients">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        icon={Users}
        description="Pseudonymous patient records. No names or contact details are stored."
        actions={<Button asChild><Link href="/patients/new"><Plus aria-hidden /> Register patient</Link></Button>}
      />
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <PatientList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PatientList({ searchParams }: { searchParams: PageProps<"/patients">["searchParams"] }) {
  await requireVerified();
  const q = String((await searchParams).q ?? "").trim().toUpperCase().slice(0, 20);
  const patients = await db.patient.findMany({
    where: { ...(await patientScope()), ...(q ? { pseudoId: { contains: q } } : {}) },
    orderBy: { updatedAt: "desc" },
    include: {
      medications: { select: { startDate: true, stopDate: true } },
      adrEvents: { select: { id: true } },
      investigations: { where: { status: { not: "FINALISED" } }, select: { id: true } },
    },
  });
  const rows = patients.map((p) => ({ ...p, active: p.medications.filter((m) => isActiveOn(m)).length }));
  const poly = (n: number) => (n >= POLYPHARMACY_THRESHOLD ? <StatusBadge tone="moderate">Polypharmacy</StatusBadge> : null);

  return (
    <div className="space-y-4">
      <form role="search" className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-2 shadow-sm">
        <label htmlFor="q" className="sr-only">Search by patient ID</label>
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="q" name="q" defaultValue={q} placeholder="Search patient ID" className="pl-9" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
        <span className="ml-auto hidden px-2 text-sm text-muted-foreground sm:inline">{rows.length} patient{rows.length === 1 ? "" : "s"}</span>
      </form>
      {rows.length === 0 ? (
        <EmptyState icon={<Users className="size-8" />} title={q ? `No patients match “${q}”` : "No patients yet"}>
          <Link href="/patients/new" className="font-medium text-brand-teal-strong underline">Register the first patient</Link>
        </EmptyState>
      ) : (
        <>
          <Card className="hidden md:block">
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient ID</TableHead><TableHead>Age / sex</TableHead><TableHead>Active medicines</TableHead>
                    <TableHead>ADRs</TableHead><TableHead>Open investigations</TableHead><TableHead>Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell><Link href={`/patients/${p.id}`} className="inline-flex rounded-full bg-accent px-2.5 py-1 font-mono font-semibold text-primary underline-offset-4 hover:underline">{p.pseudoId}</Link></TableCell>
                      <TableCell>{p.ageYears} · {p.sex === "FEMALE" ? "F" : "M"}</TableCell>
                      <TableCell><span className="mr-2">{p.active}</span>{poly(p.active)}</TableCell>
                      <TableCell>{p.adrEvents.length}</TableCell>
                      <TableCell>{p.investigations.length ? <StatusBadge tone="moderate">{p.investigations.length} open</StatusBadge> : <span className="text-muted-foreground">0</span>}</TableCell>
                      <TableCell>{fmtDate(p.updatedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <ul className="space-y-3 md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/patients/${p.id}`} className="block rounded-xl border bg-card p-4 shadow-sm transition hover:border-brand-teal/40 hover:shadow-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-primary">{p.pseudoId}</span>
                    {poly(p.active)}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {p.ageYears} y · {p.sex === "FEMALE" ? "Female" : "Male"} · {p.active} active medicines · {p.adrEvents.length} ADR(s)
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

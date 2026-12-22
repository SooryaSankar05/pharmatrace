import { FolderOpen, FolderSearch, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { severityTone, StatusBadge } from "@/components/clinical/status-badge";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { db } from "@/lib/db";
import { fmtDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Investigations – PharmaTrace" };

const statusTone = (s: string) => (s === "FINALISED" ? "low" : s === "AWAITING_REVIEW" ? "moderate" : "unknown") as "low" | "moderate" | "unknown";

export default function InvestigationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Investigations" icon={FolderSearch} description="Every ADR investigation across your patients, most recently updated first." actions={<Button asChild><Link href="/investigations/new"><Plus aria-hidden /> Start New ADR Investigation</Link></Button>} />
      <Suspense fallback={<Skeleton className="h-80 w-full" />}><List /></Suspense>
    </div>
  );
}

async function List() {
  await requireVerified();
  const rows = await db.investigation.findMany({
    where: { patient: await patientScope() },
    orderBy: { updatedAt: "desc" },
    include: { patient: { select: { pseudoId: true } }, adrEvent: { select: { reactionName: true, severity: true, onsetDate: true } }, createdBy: { select: { name: true } }, reports: { select: { version: true, status: true }, orderBy: { version: "desc" }, take: 1 } },
  });
  if (!rows.length) return <EmptyState icon={<FolderOpen className="size-8" />} title="No investigations yet" />;
  const report = (r?: { version: number; status: string }) => (r ? `v${r.version} ${humanise(r.status)}` : "None");
  const reportBadge = (r?: { version: number; status: string }) =>
    r ? <StatusBadge tone={r.status === "FINALISED" ? "low" : "unknown"}>{report(r)}</StatusBadge> : <span className="text-muted-foreground">None</span>;
  return (
    <>
      <Card className="hidden md:block">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Patient</TableHead><TableHead>Reaction</TableHead><TableHead>Severity</TableHead><TableHead>Onset</TableHead><TableHead>Status</TableHead><TableHead>Report</TableHead><TableHead>Updated</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><span className="inline-flex rounded-full bg-accent px-2.5 py-1 font-mono font-semibold text-primary">{r.patient.pseudoId}</span></TableCell>
                  <TableCell><Link href={`/investigations/${r.id}/timeline`} className="font-medium text-primary underline-offset-4 hover:underline">{r.adrEvent.reactionName}</Link></TableCell>
                  <TableCell><StatusBadge tone={severityTone(r.adrEvent.severity)}>{humanise(r.adrEvent.severity)}</StatusBadge></TableCell>
                  <TableCell>{fmtDate(r.adrEvent.onsetDate)}</TableCell>
                  <TableCell><StatusBadge tone={statusTone(r.status)}>{humanise(r.status)}</StatusBadge></TableCell>
                  <TableCell>{reportBadge(r.reports[0])}</TableCell>
                  <TableCell>{fmtDate(r.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/investigations/${r.id}/timeline`} className="block rounded-xl border bg-card p-4 shadow-sm transition hover:border-brand-teal/40 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{r.adrEvent.reactionName}</p>
                <StatusBadge tone={severityTone(r.adrEvent.severity)}>{humanise(r.adrEvent.severity)}</StatusBadge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-full bg-accent px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">{r.patient.pseudoId}</span>
                <StatusBadge tone={statusTone(r.status)}>{humanise(r.status)}</StatusBadge>
                {r.reports[0] ? reportBadge(r.reports[0]) : <span className="text-xs text-muted-foreground">No report yet</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

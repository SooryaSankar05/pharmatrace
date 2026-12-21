import { AlertTriangle, Download } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusBadge } from "@/components/clinical/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { getCase } from "@/lib/data/cases";
import { fmtDateTime } from "@/lib/format";
import type { ReportSnapshot } from "@/lib/report/snapshot";
import { StepNav } from "../step-nav";
import { AmendForm, FinaliseForm, GenerateForm } from "./report-forms";

export const metadata: Metadata = { title: "Report – PharmaTrace" };

export default function ReportPage({ params }: PageProps<"/investigations/[id]/report">) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Report params={params} /></Suspense>;
}

async function Report({ params }: { params: PageProps<"/investigations/[id]/report">["params"] }) {
  await requireVerified();
  const { id } = await params;
  const c = await getCase(id);
  if (!c) notFound();
  const reports = c.inv.reports;
  const draft = reports[0]?.status === "DRAFT" ? reports[0] : undefined;
  const unconfirmed = c.evaluation.ranking.suspects.filter((s) => !s.whoConfirmed).length;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        The PDF is generated from a frozen snapshot of this investigation. A draft can be refreshed at any time. Finalising attaches your written assessment, attestation and password re-entry to the draft you reviewed, and then locks the investigation; if the case data has changed since the draft was generated, refresh it and review it again first. Finalised reports never change – an amendment creates a new version.
      </p>

      {c.locked ? (
        <Card>
          <CardHeader>
            <CardTitle>Finalised and locked</CardTitle>
            <CardDescription>To correct or update this investigation, start an amendment. The finalised report remains available below.</CardDescription>
          </CardHeader>
          <CardContent><AmendForm id={id} /></CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{draft ? `Draft ${draft.reportNo}` : "Draft report"}</CardTitle>
            <CardDescription>{draft ? `Last generated ${(draft.snapshot as ReportSnapshot).meta.generatedAt}. Refresh it after changing patient data or assessments.` : "Generate a draft to review the PDF before finalising."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {unconfirmed > 0 && (
              <Alert>
                <AlertTriangle aria-hidden />
                <AlertDescription>{unconfirmed} candidate medicine(s) have no pharmacist-confirmed WHO-UMC category. The report will show their suggested category as “not confirmed”.</AlertDescription>
              </Alert>
            )}
            <GenerateForm id={id} hasDraft={!!draft} />
            {draft && (
              <Button asChild variant="outline">
                <a href={`/api/reports/${draft.id}/pdf`} download><Download aria-hidden /> Download draft PDF</a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {draft && !c.locked && (
        <Card>
          <CardHeader>
            <CardTitle>Finalise report</CardTitle>
            <CardDescription>Only finalise after reviewing the draft PDF. The report is then locked and cannot be edited.</CardDescription>
          </CardHeader>
          <CardContent><FinaliseForm id={id} reportNo={draft.reportNo} /></CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Versions</CardTitle></CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No report generated yet.</p>
          ) : (
            <ul className="divide-y">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="font-mono font-medium">{r.reportNo}</span>
                  <StatusBadge tone={r.status === "FINALISED" ? "low" : "moderate"}>{r.status === "FINALISED" ? "Finalised" : "Draft"}</StatusBadge>
                  <span className="text-muted-foreground">
                    {r.status === "FINALISED" ? `Finalised ${fmtDateTime(r.finalisedAt)} by ${r.finalisedBy?.name} (${r.finalisedBy?.regNo})` : `Created ${fmtDateTime(r.createdAt)}`}
                  </span>
                  <a href={`/api/reports/${r.id}/pdf`} download className="ml-auto inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
                    <Download className="size-4" aria-hidden /> PDF<span className="sr-only"> for {r.reportNo}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <StepNav id={id} step="report" />
    </div>
  );
}

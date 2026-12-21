import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { audit } from "@/lib/audit";
import { apiRequireVerified } from "@/lib/auth/session";
import { patientScope } from "@/lib/data/access";
import { db } from "@/lib/db";
import { ReportDocument } from "@/lib/report/pdf";
import type { ReportSnapshot } from "@/lib/report/snapshot";

/** Download a report as PDF, always rendered from its frozen snapshot. */
export async function GET(_: Request, { params }: RouteContext<"/api/reports/[reportId]/pdf">) {
  const user = await apiRequireVerified();
  if (user instanceof Response) return user;
  const { reportId } = await params;
  const report = await db.report.findFirst({ where: { id: reportId, investigation: { patient: await patientScope() } }, select: { id: true, reportNo: true, status: true, snapshot: true } });
  if (!report) return Response.json({ error: "Not found" }, { status: 404 });

  // react-pdf's typings expect <Document> itself; ReportDocument renders one.
  const pdf = await renderToBuffer(createElement(ReportDocument, { r: report.snapshot as unknown as ReportSnapshot }) as never);
  await audit({ userId: user.id, action: "EXPORT", entityType: "Report", entityId: report.id, metadata: { reportNo: report.reportNo, status: report.status } });
  const name = `${report.reportNo}${report.status === "DRAFT" ? "-DRAFT" : ""}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

import "server-only";
import { buildSnapshot, type ReportInput } from "@/lib/report/snapshot";
import type { Case } from "./cases";

/** e.g. ADR-PT1001-7NEM0Z-V2 – unique per investigation and version. */
export const reportNoFor = (c: Case, version: number) =>
  `ADR-${c.inv.patient.pseudoId.replaceAll("-", "")}-${c.inv.id.slice(-6).toUpperCase()}-V${version}`;

export function snapshotFor(
  c: Case,
  x: { version: number; status: ReportInput["status"]; preparedBy: ReportInput["preparedBy"]; final?: ReportInput["final"] },
) {
  return buildSnapshot({
    ...x,
    reportNo: reportNoFor(c, x.version),
    generatedAt: new Date(),
    investigationId: c.inv.id,
    patient: c.inv.patient,
    meds: c.inv.patient.medications,
    adr: { ...c.inv.adrEvent, ...c.adr, worsenedAfterDrugIds: c.adr.worsenedAfterDrugIds ?? null },
    kb: c.kb,
    evaluation: c.evaluation,
  });
}

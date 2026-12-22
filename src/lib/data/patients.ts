import "server-only";
import type { Adr, PatientCtx } from "@/lib/clinical/types";
import { db } from "@/lib/db";
import { patientScope } from "./access";
import type { AdrEvent, Prisma } from "@/lib/generated/prisma/client";

/** "Polypharmacy" on the dashboard: this many or more medicines active today. */
export const POLYPHARMACY_THRESHOLD = 5;

export const patientFull = {
  conditions: { orderBy: { name: "asc" } },
  allergies: true,
  labs: { orderBy: { takenAt: "desc" } },
  medications: { include: { doseChanges: { orderBy: { date: "asc" } } }, orderBy: { startDate: "asc" } },
  adrEvents: { orderBy: { onsetDate: "desc" }, include: { investigations: { select: { id: true, status: true }, orderBy: { createdAt: "desc" } } } },
} satisfies Prisma.PatientInclude;

export type PatientFull = Prisma.PatientGetPayload<{ include: typeof patientFull }>;

export const getPatientFull = async (id: string) => db.patient.findFirst({ where: { id, ...(await patientScope()) }, include: patientFull });

export const toCtx = (p: PatientFull): PatientCtx => ({
  ageYears: p.ageYears, sex: p.sex, weightKg: p.weightKg, heightCm: p.heightCm, egfrOverride: p.egfrOverride,
  conditions: p.conditions.filter((c) => c.active), allergies: p.allergies, labs: p.labs,
});

export const toAdr = (a: AdrEvent): Adr => ({
  ...a,
  worsenedAfterDrugIds: Array.isArray(a.worsenedAfterDrugIds) ? (a.worsenedAfterDrugIds as string[]) : [],
});

export const isActiveOn = (m: { startDate: Date; stopDate: Date | null }, at = new Date()) => m.startDate <= at && (!m.stopDate || m.stopDate >= at);

/** True when an ADR belongs to a finalised investigation: its recorded facts are then locked. */
export const adrLocked = (a: { investigations: { status: string }[] }) => a.investigations.some((i) => i.status === "FINALISED");

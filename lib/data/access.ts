import "server-only";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";

/** Patients the current user may see: their own, or all for admins. Nothing without a session. */
export async function patientScope(): Promise<Prisma.PatientWhereInput> {
  const u = await getCurrentUser();
  if (!u) return { id: { in: [] } };
  return u.role === "ADMIN" ? {} : { createdById: u.id };
}

/** For server actions: 404 unless the patient exists and is in the user's scope. */
export async function assertPatientAccess(patientId: string) {
  if (!(await db.patient.count({ where: { id: patientId, ...(await patientScope()) } }))) notFound();
}

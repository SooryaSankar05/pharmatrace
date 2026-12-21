"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireVerified } from "@/lib/auth/session";
import { db } from "@/lib/db";

const id = z.string().min(1).max(64);

/** Open (or resume) the investigation for an ADR event. */
export async function startInvestigation(formData: FormData) {
  const user = await requireVerified();
  const adrEventId = id.parse(formData.get("adrEventId"));
  const adr = await db.adrEvent.findUniqueOrThrow({ where: { id: adrEventId }, select: { patientId: true } });
  const open = await db.investigation.findFirst({ where: { adrEventId, status: { not: "FINALISED" } }, select: { id: true } });
  let invId = open?.id;
  if (!invId) {
    invId = (await db.investigation.create({ data: { patientId: adr.patientId, adrEventId, createdById: user.id, status: "IN_PROGRESS" } })).id;
    await audit({ userId: user.id, action: "CREATE", entityType: "Investigation", entityId: invId, metadata: { adrEventId } });
  }
  revalidatePath("/", "layout");
  redirect(`/investigations/${invId}/timeline`);
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireVerified } from "@/lib/auth/session";
import { assertPatientAccess, patientScope } from "@/lib/data/access";
import { adrLocked } from "@/lib/data/patients";
import { db } from "@/lib/db";
import { toDate } from "@/lib/format";
import { Prisma } from "@/lib/generated/prisma/client";
import { knowledge } from "@/lib/knowledge";
import {
  adrSchema, LFTS, labPanelSchema, medicationSchema, patientCreateSchema, patientSchema,
  type AdrInput, type LabPanelInput, type MedicationInput, type PatientInput,
} from "@/lib/validation/clinical";

export type ActionResult = { ok: false; error: string } | { ok: true };

const invalid = (e: z.ZodError): ActionResult => ({ ok: false, error: e.issues[0]?.message ?? "Please check the form" });
const touch = () => revalidatePath("/", "layout");
const id = z.string().min(1).max(64);

async function conditionRows(conditions: z.output<typeof patientSchema>["conditions"]) {
  return Promise.all(conditions.map(async (c) => ({
    name: c.name, active: c.active, onsetDate: c.onsetDate ? toDate(c.onsetDate) : null, conditionKey: (await knowledge.matchCondition(c.name)) ?? null,
  })));
}

const patientData = (p: z.output<typeof patientSchema>) => ({
  pseudoId: p.pseudoId, ageYears: p.ageYears, sex: p.sex, weightKg: p.weightKg ?? null, heightCm: p.heightCm ?? null,
  egfrOverride: p.egfrOverride ?? null, egfrOverrideReason: p.egfrOverride != null ? p.egfrOverrideReason : null,
});

function labRows(l: z.output<typeof labPanelSchema>) {
  const takenAt = toDate(l.takenAt);
  const rows: Prisma.LabResultCreateManyPatientInput[] = [];
  if (l.creatinine.value !== "") rows.push({ code: "CREATININE", name: "Creatinine", value: Number(l.creatinine.value), unit: l.creatinine.unit, takenAt });
  for (const t of LFTS) {
    const r = l.lfts[t.code];
    if (r.value != null) rows.push({ code: t.code, name: t.name, value: r.value, unit: t.unit, refLow: r.refLow ?? null, refHigh: r.refHigh ?? null, takenAt });
  }
  for (const o of l.other) rows.push({ code: o.code || null, name: o.name, value: o.value, unit: o.unit, refLow: o.refLow ?? null, refHigh: o.refHigh ?? null, takenAt });
  return rows;
}

const duplicateId = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ───────── Patient ─────────

export async function createPatient(values: { patient: PatientInput; labs?: LabPanelInput }, flow: boolean): Promise<ActionResult> {
  const user = await requireVerified();
  const parsed = patientCreateSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const { patient: p, labs } = parsed.data;
  let created;
  try {
    created = await db.patient.create({
      data: {
        ...patientData(p),
        createdById: user.id,
        conditions: { create: await conditionRows(p.conditions) },
        allergies: { create: p.allergies },
        labs: { createMany: { data: labs ? labRows(labs) : [] } },
      },
    });
  } catch (e) {
    if (duplicateId(e)) return { ok: false, error: "That patient ID is already in use – choose another pseudonymous ID." };
    throw e;
  }
  await audit({ userId: user.id, action: "CREATE", entityType: "Patient", entityId: created.id });
  touch();
  redirect(flow ? `/patients/${created.id}/medications?flow=1` : `/patients/${created.id}`);
}

export async function updatePatient(patientId: string, values: PatientInput, flow: boolean): Promise<ActionResult> {
  const user = await requireVerified();
  await assertPatientAccess(id.parse(patientId));
  const parsed = patientSchema.safeParse(values);
  if (!parsed.success || !id.safeParse(patientId).success) return invalid(parsed.error ?? new z.ZodError([]));
  const p = parsed.data;
  try {
    await db.$transaction([
      db.condition.deleteMany({ where: { patientId } }),
      db.allergy.deleteMany({ where: { patientId } }),
      db.patient.update({
        where: { id: patientId },
        data: { ...patientData(p), conditions: { create: await conditionRows(p.conditions) }, allergies: { create: p.allergies } },
      }),
    ]);
  } catch (e) {
    if (duplicateId(e)) return { ok: false, error: "That patient ID is already in use – choose another pseudonymous ID." };
    throw e;
  }
  await audit({ userId: user.id, action: "UPDATE", entityType: "Patient", entityId: patientId, metadata: { egfrOverride: p.egfrOverride ?? null } });
  touch();
  redirect(flow ? `/patients/${patientId}/medications?flow=1` : `/patients/${patientId}`);
}

// ───────── Labs ─────────

export async function addLabPanel(patientId: string, values: LabPanelInput): Promise<ActionResult> {
  const user = await requireVerified();
  await assertPatientAccess(id.parse(patientId));
  const parsed = labPanelSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const rows = labRows(parsed.data);
  if (!rows.length) return { ok: false, error: "Enter at least one result" };
  await db.patient.update({ where: { id: patientId }, data: { labs: { createMany: { data: rows } } } });
  await audit({ userId: user.id, action: "CREATE", entityType: "LabResult", entityId: patientId, metadata: { count: rows.length, takenAt: parsed.data.takenAt } });
  touch();
  redirect(`/patients/${patientId}#labs`);
}

export async function deleteLab(formData: FormData) {
  const user = await requireVerified();
  const labId = id.parse(formData.get("labId"));
  const lab = await db.labResult.delete({ where: { id: labId, patient: await patientScope() } });
  await audit({ userId: user.id, action: "DELETE", entityType: "LabResult", entityId: labId, metadata: { patientId: lab.patientId, name: lab.name, value: lab.value, unit: lab.unit } });
  touch();
}

// ───────── Medications ─────────

async function medicationData(m: z.output<typeof medicationSchema>) {
  const drug = (await knowledge.findDrug(m.genericName)) ?? (m.brandName ? await knowledge.findDrug(m.brandName) : undefined);
  return {
    drugKey: drug?.key ?? null, genericName: m.genericName, brandName: m.brandName || null, strength: m.strength || null, dosageForm: m.dosageForm || null,
    dose: m.dose, frequency: m.frequency, route: m.route, indication: m.indication || null,
    startDate: toDate(m.startDate), stopDate: m.stopDate ? toDate(m.stopDate) : null,
    doseChanges: { create: m.doseChanges.map((c) => ({ date: toDate(c.date), oldDose: c.oldDose, newDose: c.newDose, reason: c.reason || null })) },
  };
}

export async function saveMedication(patientId: string, medicationId: string | null, values: MedicationInput, flow: boolean): Promise<ActionResult> {
  const user = await requireVerified();
  await assertPatientAccess(id.parse(patientId));
  const parsed = medicationSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const data = await medicationData(parsed.data);
  let entityId = medicationId;
  if (medicationId) {
    await db.$transaction([
      db.doseChange.deleteMany({ where: { medicationId } }),
      db.medication.update({ where: { id: medicationId, patientId }, data }),
    ]);
  } else {
    entityId = (await db.medication.create({ data: { ...data, patientId } })).id;
  }
  await audit({ userId: user.id, action: medicationId ? "UPDATE" : "CREATE", entityType: "Medication", entityId, metadata: { patientId, genericName: data.genericName, inKnowledgeBase: !!data.drugKey } });
  touch();
  redirect(`/patients/${patientId}/medications${flow ? "?flow=1" : ""}`);
}

export async function deleteMedication(formData: FormData) {
  const user = await requireVerified();
  const medId = id.parse(formData.get("medicationId"));
  const m = await db.medication.delete({ where: { id: medId, patient: await patientScope() } });
  await audit({ userId: user.id, action: "DELETE", entityType: "Medication", entityId: medId, metadata: { patientId: m.patientId, genericName: m.genericName } });
  touch();
}

// ───────── ADR ─────────

async function adrData(patientId: string, a: z.output<typeof adrSchema>) {
  const medIds = new Set((await db.medication.findMany({ where: { patientId }, select: { id: true } })).map((m) => m.id));
  const own = (v: string) => (v && medIds.has(v) ? v : null);
  const reaction = a.reactionKey ? (await knowledge.listReactions()).find((r) => r.key === a.reactionKey) : await knowledge.matchReaction(a.reactionName);
  return {
    reactionName: a.reactionName, reactionKey: reaction?.key ?? null, manifestations: a.manifestations, onsetDate: toDate(a.onsetDate),
    durationDays: a.durationDays ?? null, severity: a.severity, seriousness: a.seriousness,
    relatedLabFindings: a.relatedLabFindings || null, previousSimilar: a.previousSimilar || null,
    dechallengeDone: a.dechallengeDone, dechallengeOutcome: a.dechallengeDone ? a.dechallengeOutcome || null : null, dechallengeDrugId: a.dechallengeDone ? own(a.dechallengeDrugId) : null,
    rechallengeDone: a.rechallengeDone, rechallengeOutcome: a.rechallengeDone ? a.rechallengeOutcome || null : null, rechallengeDrugId: a.rechallengeDone ? own(a.rechallengeDrugId) : null,
    worsenedAfterDrugIds: a.worsenedAfterDrugIds.filter((x) => medIds.has(x)),
  };
}

export async function saveAdr(patientId: string, adrId: string | null, values: AdrInput, flow: boolean): Promise<ActionResult> {
  const user = await requireVerified();
  await assertPatientAccess(id.parse(patientId));
  const parsed = adrSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const data = await adrData(patientId, parsed.data);
  let entityId = adrId;
  if (adrId) {
    const existing = await db.adrEvent.findUniqueOrThrow({ where: { id: adrId, patientId }, include: { investigations: { select: { status: true } } } });
    if (adrLocked(existing)) return { ok: false, error: "This reaction belongs to a finalised investigation and is locked." };
    await db.adrEvent.update({ where: { id: adrId }, data });
  } else {
    entityId = (await db.adrEvent.create({ data: { ...data, patientId } })).id;
  }
  await audit({ userId: user.id, action: adrId ? "UPDATE" : "CREATE", entityType: "AdrEvent", entityId, metadata: { patientId, reactionKey: data.reactionKey } });
  touch();
  if (flow && entityId && !adrId) {
    const inv = await db.investigation.create({ data: { patientId, adrEventId: entityId, createdById: user.id, status: "IN_PROGRESS" } });
    await audit({ userId: user.id, action: "CREATE", entityType: "Investigation", entityId: inv.id, metadata: { adrEventId: entityId } });
    redirect(`/investigations/${inv.id}/timeline`);
  }
  const open = adrId && (await db.investigation.findFirst({ where: { adrEventId: adrId }, orderBy: { createdAt: "desc" }, select: { id: true } }));
  redirect(open ? `/investigations/${open.id}/timeline` : `/patients/${patientId}`);
}

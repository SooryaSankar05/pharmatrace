"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireVerified } from "@/lib/auth/session";
import { applyNaranjoOverrides, scoreNaranjo, type NaranjoQid } from "@/lib/clinical/naranjo";
import { applyWhoOverrides, criteriaValues, suggestWhoUmc, WHO_LABELS, type WhoCriterionId } from "@/lib/clinical/whoUmc";
import { getCase } from "@/lib/data/cases";
import { db } from "@/lib/db";
import { assessmentSchema, type AssessmentInput } from "@/lib/validation/clinical";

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

export type SaveResult = { ok: true; message: string } | { ok: false; error: string };

/** Save the pharmacist's Naranjo answers, WHO-UMC criteria and confirmed category for one suspect. */
export async function saveAssessment(investigationId: string, medicationId: string, values: AssessmentInput): Promise<SaveResult> {
  const user = await requireVerified();
  const parsed = assessmentSchema.safeParse(values);
  if (!parsed.success || !id.safeParse(investigationId).success || !id.safeParse(medicationId).success) return { ok: false, error: "Invalid assessment" };
  const c = await getCase(investigationId);
  if (!c) return { ok: false, error: "Investigation not found" };
  if (c.locked) return { ok: false, error: "This investigation is finalised and locked." };
  const s = c.evaluation.suspects.find((x) => x.med.id === medicationId);
  if (!s) return { ok: false, error: "This medicine is not a candidate suspect for this reaction." };

  const v = parsed.data;
  const naranjo = applyNaranjoOverrides(s.naranjoPrefill, v.naranjo);
  const who = applyWhoOverrides(s.whoPrefill, v.who);
  const suggestion = suggestWhoUmc(criteriaValues(who));
  const confirmed = v.whoConfirmed || null;
  const score = scoreNaranjo(naranjo);
  if (confirmed && confirmed !== suggestion.category && !v.note) return { ok: false, error: "Give a reason for confirming a category different from the suggestion." };

  // Audit trail: every answer that differs from the data-driven pre-fill, and what it was before this save.
  const before = s.input.naranjo.answers;
  const naranjoChanges = (Object.keys(naranjo) as NaranjoQid[])
    .filter((q) => naranjo[q].answer !== before[q].answer)
    .map((q) => ({ question: q, prefill: s.naranjoPrefill[q].answer, from: before[q].answer, to: naranjo[q].answer }));
  const whoChanges = (Object.keys(who) as WhoCriterionId[])
    .filter((k) => who[k].value !== s.whoCriteria[k].value)
    .map((k) => ({ criterion: k, prefill: s.whoPrefill[k].value, from: s.whoCriteria[k].value, to: who[k].value }));

  const data = {
    naranjoAnswers: naranjo, naranjoScore: score.total, whoUmcCriteria: who,
    whoUmcSuggested: suggestion.category, whoUmcConfirmed: confirmed,
  };
  await db.suspectAssessment.upsert({
    where: { investigationId_medicationId: { investigationId, medicationId } },
    create: { investigationId, medicationId, ...data },
    update: data,
  });
  await db.investigation.update({ where: { id: investigationId }, data: { status: "IN_PROGRESS", updatedAt: new Date() } });

  const meta = { medicationId, medicine: s.med.genericName, note: v.note || null };
  if (naranjoChanges.length || whoChanges.length)
    await audit({ userId: user.id, action: "OVERRIDE", entityType: "SuspectAssessment", entityId: investigationId, metadata: { ...meta, naranjo: naranjoChanges, who: whoChanges } });
  if (confirmed !== (s.input.whoConfirmed ?? null))
    await audit({
      userId: user.id, action: confirmed && confirmed !== suggestion.category ? "OVERRIDE" : "UPDATE", entityType: "SuspectAssessment", entityId: investigationId,
      metadata: { ...meta, whoUmcSuggested: suggestion.category, whoUmcConfirmed: confirmed },
    });

  revalidatePath(`/investigations/${investigationId}`, "layout");
  return { ok: true, message: `Saved: Naranjo ${score.total} (${score.category})${confirmed ? `, WHO-UMC ${WHO_LABELS[confirmed]} confirmed` : ", WHO-UMC not yet confirmed"}.` };
}

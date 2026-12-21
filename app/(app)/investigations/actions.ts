"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { verifyPassword } from "@/lib/auth/password";
import { isReauthLimited, recordReauth } from "@/lib/auth/rateLimit";
import { requireVerified } from "@/lib/auth/session";
import { applyNaranjoOverrides, scoreNaranjo, type NaranjoQid } from "@/lib/clinical/naranjo";
import { applyWhoOverrides, criteriaValues, suggestWhoUmc, WHO_LABELS, type WhoCriterionId } from "@/lib/clinical/whoUmc";
import { patientScope } from "@/lib/data/access";
import { getCase } from "@/lib/data/cases";
import { snapshotFor } from "@/lib/data/reports";
import { finaliseSnapshot, sameContent, type ReportSnapshot } from "@/lib/report/snapshot";
import { db } from "@/lib/db";
import { assessmentSchema, finaliseSchema, type AssessmentInput } from "@/lib/validation/clinical";

const id = z.string().min(1).max(64);

/** Open (or resume) the investigation for an ADR event. */
export async function startInvestigation(formData: FormData) {
  const user = await requireVerified();
  const adrEventId = id.parse(formData.get("adrEventId"));
  const adr = await db.adrEvent.findUniqueOrThrow({ where: { id: adrEventId, patient: await patientScope() }, select: { patientId: true } });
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

// ───────────── Report: draft → finalise (locked) → amendment (next version) ─────────────

export type ReportState = { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string[] | undefined> };

/** Create a draft report, or refresh the open draft, from the current case data. */
export async function generateReport(_: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireVerified();
  const c = await getCase(id.parse(formData.get("investigationId")));
  if (!c) return { error: "Investigation not found" };
  if (c.locked) return { error: "This investigation is finalised. Start an amendment to create a new version." };
  const latest = c.inv.reports[0];
  const version = latest?.status === "DRAFT" ? latest.version : (latest?.version ?? 0) + 1;
  const snapshot = snapshotFor(c, { version, status: "DRAFT", preparedBy: { name: user.name, regNo: user.regNo } });
  const report = latest?.status === "DRAFT"
    ? await db.report.update({ where: { id: latest.id }, data: { snapshot } })
    : await db.report.create({ data: { investigationId: c.inv.id, version, reportNo: snapshot.meta.reportNo, snapshot } });
  await db.investigation.update({ where: { id: c.inv.id }, data: { status: "AWAITING_REVIEW", currentStep: "report" } });
  await audit({ userId: user.id, action: latest?.status === "DRAFT" ? "UPDATE" : "CREATE", entityType: "Report", entityId: report.id, metadata: { reportNo: report.reportNo, version } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Draft ${report.reportNo} ${latest?.status === "DRAFT" ? "refreshed" : "created"}.` };
}

/** Finalise the open draft: final assessment + attestation + password re-entry. Locks the investigation. */
export async function finaliseReport(_: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireVerified();
  const invId = id.parse(formData.get("investigationId"));
  const parsed = finaliseSchema.safeParse({
    finalAssessment: formData.get("finalAssessment") ?? "",
    attest: formData.get("attest") === "on",
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) return { error: "Check the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };

  if (await isReauthLimited(user.id)) return { error: "Too many failed password attempts. Try again in 15 minutes." };
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(passwordHash, parsed.data.password))) {
    await recordReauth(user.id, false);
    await audit({ userId: user.id, action: "LOGIN_FAILED", entityType: "Report", metadata: { context: "finalise re-authentication", investigationId: invId } });
    return { error: "Password not recognised.", fieldErrors: { password: ["Password not recognised"] } };
  }
  await recordReauth(user.id, true);

  const c = await getCase(invId);
  if (!c) return { error: "Investigation not found" };
  const draft = c.inv.reports[0];
  if (c.locked || draft?.status !== "DRAFT") return { error: "Generate a draft report before finalising." };

  // Finalise exactly the draft the pharmacist reviewed; refuse if the case data has changed since.
  const reviewed = draft.snapshot as unknown as ReportSnapshot;
  const current = snapshotFor(c, { version: draft.version, status: "DRAFT", preparedBy: { name: user.name, regNo: user.regNo } });
  if (!sameContent(reviewed, current))
    return { error: "The case data has changed since this draft was generated. Refresh the draft, review the new PDF, then finalise." };
  const attestedAt = new Date();
  const snapshot = finaliseSnapshot(reviewed, { assessment: parsed.data.finalAssessment, attestedAt, by: { name: user.name, regNo: user.regNo } });
  const done = await db.$transaction(async (tx) => {
    const r = await tx.report.updateMany({
      where: { id: draft.id, status: "DRAFT" },
      data: { status: "FINALISED", snapshot, finalAssessment: parsed.data.finalAssessment, attestedAt, finalisedAt: attestedAt, finalisedById: user.id },
    });
    if (r.count === 1) await tx.investigation.update({ where: { id: c.inv.id }, data: { status: "FINALISED" } });
    return r.count === 1;
  });
  if (!done) return { error: "This draft was already finalised." };
  await audit({ userId: user.id, action: "FINALISE", entityType: "Report", entityId: draft.id, metadata: { reportNo: draft.reportNo, version: draft.version, investigationId: c.inv.id } });
  revalidatePath("/", "layout");
  return { ok: true, message: `${draft.reportNo} finalised and locked.` };
}

/** Unlock a finalised investigation; the finalised report stays frozen and the next draft is a new version. */
export async function startAmendment(_: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireVerified();
  const reason = z.string().trim().min(5, "Give a reason for the amendment").max(1000).safeParse(formData.get("reason") ?? "");
  if (!reason.success) return { error: "Give a reason for the amendment.", fieldErrors: { reason: [reason.error.issues[0].message] } };
  const c = await getCase(id.parse(formData.get("investigationId")));
  if (!c) return { error: "Investigation not found" };
  if (!c.locked) return { error: "Only a finalised investigation can be amended." };
  await db.investigation.update({ where: { id: c.inv.id }, data: { status: "IN_PROGRESS" } });
  await audit({ userId: user.id, action: "AMEND", entityType: "Investigation", entityId: c.inv.id, metadata: { amends: c.inv.reports[0]?.reportNo ?? null, reason: reason.data } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Amendment started. Make your changes, then generate a new draft version." };
}

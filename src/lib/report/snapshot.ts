import type { CaseEvaluation, KnowledgeBundle } from "@/lib/clinical/engine";
import { NARANJO_QUESTIONS } from "@/lib/clinical/naranjo";
import type { Adr, Med } from "@/lib/clinical/types";
import { WHO_CRITERIA, WHO_LABELS } from "@/lib/clinical/whoUmc";
import { fmtDate, fmtDateTime, fmtNum, humanise } from "@/lib/format";

// Frozen, JSON-serialisable report content. The PDF is always rendered from this, never from live data,
// so a finalised report stays exactly as it was attested.

export const REPORT_DISCLAIMER =
  "Decision support only – pharmacist review required. This report summarises evidence to support a registered pharmacist's assessment. " +
  "It does not establish that any medicine caused the reaction and does not recommend stopping or changing any medicine.";

type ReportMed = Med & { frequency: string; route: string; indication?: string | null };
type ReportAdr = Adr & { severity: string; seriousness: unknown; manifestations: string; durationDays?: number | null };

export type ReportInput = {
  reportNo: string;
  version: number;
  status: "DRAFT" | "FINALISED";
  generatedAt: Date;
  preparedBy: { name: string; regNo: string };
  investigationId: string;
  patient: {
    pseudoId: string; ageYears: number; sex: string; weightKg?: number | null; heightCm?: number | null;
    conditions: { name: string; active?: boolean }[]; allergies: { allergen: string; reactionType: string }[];
  };
  meds: ReportMed[];
  adr: ReportAdr;
  kb: KnowledgeBundle;
  evaluation: CaseEvaluation<ReportMed>;
  final?: { assessment: string; attestedAt: Date; by: { name: string; regNo: string } };
};

const days = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86_400_000);
const rel = (d: Date, onset: Date) => {
  const n = days(d, onset);
  return n === 0 ? "day of onset" : n < 0 ? `${-n} d before onset` : `${n} d after onset`;
};

export function buildSnapshot(x: ReportInput) {
  const { evaluation: ev, adr, kb } = x;
  const name = (id?: string | null) => x.meds.find((m) => m.id === id)?.genericName ?? "—";
  const renal = ev.renal;
  // Only the labels this case actually draws on: the patient's medicines, interactions found and alternatives.
  const citedSources = new Set([
    ...x.meds.flatMap((m) => (kb.drugs[m.id] ? [kb.drugs[m.id]!.sourceKey] : [])),
    ...ev.interactions.flatMap((f) => f.interaction.evidence.map((e) => e.sourceKey)),
    ...ev.alternatives.flatMap((a) => (a.evidence ? [a.evidence.sourceKey] : [])),
  ]);
  const liver = ev.liver;

  return {
    meta: {
      reportNo: x.reportNo, version: x.version, status: x.status, investigationId: x.investigationId,
      generatedAt: fmtDateTime(x.generatedAt), preparedBy: `${x.preparedBy.name} (${x.preparedBy.regNo})`,
      isDemo: kb.isDemo, disclaimer: REPORT_DISCLAIMER,
    },
    patient: {
      pseudoId: x.patient.pseudoId, age: `${x.patient.ageYears} years`, sex: humanise(x.patient.sex),
      weight: x.patient.weightKg ? `${x.patient.weightKg} kg` : "Not recorded",
      height: x.patient.heightCm ? `${x.patient.heightCm} cm` : "Not recorded",
      conditions: x.patient.conditions.filter((c) => c.active !== false).map((c) => c.name),
      allergies: x.patient.allergies.map((a) => `${a.allergen} (${a.reactionType})`),
    },
    organ: {
      creatinine: renal.creatinine ? `${fmtNum(renal.creatinine.value, renal.creatinine.unit === "mg/dL" ? 2 : 0)} ${renal.creatinine.unit} (${fmtDate(renal.creatinine.takenAt)})` : "Not recorded",
      egfr: renal.egfr != null ? `${fmtNum(renal.egfr)} mL/min/1.73m² (${renal.egfrSource})${renal.stage ? ` · KDIGO ${renal.stage}` : ""}` : "Not available",
      crcl: renal.crcl ? `${fmtNum(renal.crcl.value)} mL/min (Cockcroft–Gault)` : "Not available",
      liver: liver.pattern
        ? `${humanise(liver.pattern)} pattern (R = ${fmtNum(liver.r, 1)})${liver.hysLaw ? " · meets Hy's law laboratory criteria" : ""}`
        : liver.abnormal ? "Abnormal liver tests; pattern not classifiable" : "No abnormal liver tests recorded",
      missing: [...renal.missing, ...liver.missing],
      flags: ev.organFlags.filter((f) => f.status !== "NOT_APPLICABLE").map((f) => ({ medicine: name(f.medicationId), status: humanise(f.status), reason: f.reason })),
    },
    medications: x.meds.map((m) => ({
      name: m.genericName, dose: m.dose, frequency: m.frequency, route: m.route, indication: m.indication ?? "—",
      start: fmtDate(m.startDate), stop: m.stopDate ? fmtDate(m.stopDate) : "Ongoing",
      doseChanges: m.doseChanges.map((c) => `${fmtDate(c.date)}: ${c.oldDose} → ${c.newDose}`),
    })),
    adr: {
      reaction: adr.reactionName, term: kb.reaction?.name ?? "Not mapped to a knowledge-base term",
      manifestations: adr.manifestations, onset: fmtDate(adr.onsetDate),
      duration: adr.durationDays != null ? `${adr.durationDays} days` : "Not recorded",
      severity: humanise(adr.severity),
      seriousness: (Array.isArray(adr.seriousness) ? (adr.seriousness as string[]) : []).map(humanise),
      labs: adr.relatedLabFindings ?? "—",
      dechallenge: adr.dechallengeDone ? `${name(adr.dechallengeDrugId)}: ${humanise(adr.dechallengeOutcome ?? "UNKNOWN")}` : "Not done",
      rechallenge: adr.rechallengeDone ? `${name(adr.rechallengeDrugId)}: ${humanise(adr.rechallengeOutcome ?? "UNKNOWN")}` : "Not done",
    },
    timeline: [
      ...ev.suspects.map((s) => ({
        medicine: s.med.genericName, started: `${fmtDate(s.med.startDate)} (${rel(s.med.startDate, adr.onsetDate)})`,
        stopped: s.med.stopDate ? `${fmtDate(s.med.stopDate)} (${rel(s.med.stopDate, adr.onsetDate)})` : "Ongoing",
        temporal: humanise(s.temporal.status), reason: s.temporal.reason,
      })),
      ...ev.excluded.map((m) => ({
        medicine: m.genericName, started: `${fmtDate(m.startDate)} (${rel(m.startDate, adr.onsetDate)})`,
        stopped: m.stopDate ? fmtDate(m.stopDate) : "Ongoing", temporal: "Excluded", reason: "Started after onset – not a candidate.",
      })),
    ],
    interactions: ev.interactions.map((f) => ({
      pair: `${f.precipitant.genericName} → ${f.object.genericName}`, severity: humanise(f.interaction.severity),
      activeAtOnset: f.activeAtOnset, relevant: ev.relevantInteractions.includes(f),
      mechanism: f.interaction.mechanism, consequence: f.interaction.consequence,
      evidence: f.interaction.evidence.map((e) => `“${e.quote}” – ${kb.sources[e.sourceKey]?.title ?? e.sourceKey}`),
    })),
    alternatives: ev.alternatives.map((a) => ({ kind: humanise(a.kind), label: a.label, detail: a.detail })),
    missing: ev.missing.map((m) => ({ text: m.text, important: m.importance === "IMPORTANT" })),
    causality: ev.suspects.map((s) => ({
      medicine: s.med.genericName,
      naranjo: { total: s.input.naranjo.total, category: s.input.naranjo.category },
      answers: NARANJO_QUESTIONS.map((q) => {
        const a = s.input.naranjo.answers[q.id];
        return { question: q.text, answer: a.answer === "DONT_KNOW" ? "Don't know" : humanise(a.answer), source: a.source, overridden: a.overridden };
      }),
      who: WHO_CRITERIA.map((c) => ({ criterion: c.text, value: humanise(s.whoCriteria[c.id].value), overridden: s.whoCriteria[c.id].overridden })),
      whoSuggested: WHO_LABELS[s.whoSuggestion.category],
      whoConfirmed: s.input.whoConfirmed ? WHO_LABELS[s.input.whoConfirmed] : null,
    })),
    ranking: {
      ranked: ev.ranking.ranked,
      reason: ev.ranking.ranked ? null : ev.ranking.reason,
      suspects: ev.ranking.suspects.map((r) => ({
        rank: r.rank ?? null, medicine: r.name, score: r.score, label: r.contributorLabel, uncertainty: r.uncertainty,
        breakdown: r.breakdown.map((b) => `${b.label} ${b.points > 0 ? "+" : ""}${b.points}`),
      })),
    },
    final: x.final
      ? { assessment: x.final.assessment, attestedAt: fmtDateTime(x.final.attestedAt), by: `${x.final.by.name} (${x.final.by.regNo})` }
      : null,
    sources: [...citedSources].map((k) => kb.sources[k]).filter((s) => !!s).map((s) => ({ title: s!.title, url: s!.url, effective: s!.effectiveTime })),
  };
}

export type ReportSnapshot = ReturnType<typeof buildSnapshot>;

/** Same clinical content? Ignores report metadata (number, timestamps, author) and the final block. */
export function sameContent(a: ReportSnapshot, b: ReportSnapshot) {
  const body = (s: ReportSnapshot) => canonical({ ...s, meta: null, final: null });
  return body(a) === body(b);
}

// Postgres jsonb does not keep object key order, so compare with keys sorted.
const canonical = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canonical).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`
  : JSON.stringify(v) ?? "null";

/** The reviewed draft, unchanged apart from status and the pharmacist's attested assessment. */
export function finaliseSnapshot(draft: ReportSnapshot, f: NonNullable<ReportInput["final"]>): ReportSnapshot {
  return {
    ...draft,
    meta: { ...draft.meta, status: "FINALISED" },
    final: { assessment: f.assessment, attestedAt: fmtDateTime(f.attestedAt), by: `${f.by.name} (${f.by.regNo})` },
  };
}

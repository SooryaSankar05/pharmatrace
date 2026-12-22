"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { StatusBadge, type Tone } from "@/components/clinical/status-badge";
import { selectClass } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NARANJO_QUESTIONS, naranjoCategory, naranjoTotal, questionScore, type NaranjoAnswer, type NaranjoAnswers, type NaranjoQid } from "@/lib/clinical/naranjo";
import type { Tri } from "@/lib/clinical/types";
import { suggestWhoUmc, WHO_CRITERIA, WHO_LABELS, type WhoCategory, type WhoCriteria, type WhoCriterionId } from "@/lib/clinical/whoUmc";
import { cn } from "@/lib/utils";
import { saveAssessment } from "../../actions";

const N_OPTIONS: { v: NaranjoAnswer; label: string }[] = [{ v: "YES", label: "Yes" }, { v: "NO", label: "No" }, { v: "DONT_KNOW", label: "Don't know" }];
const W_OPTIONS: { v: Tri; label: string }[] = [{ v: "MET", label: "Met" }, { v: "UNMET", label: "Not met" }, { v: "UNKNOWN", label: "Unknown" }];
const catTone = (c: string): Tone => (c === "Definite" || c === "Probable" ? "high" : c === "Possible" ? "moderate" : "low");

type Props = {
  investigationId: string;
  medicationId: string;
  name: string;
  naranjoPrefill: NaranjoAnswers;
  naranjo: NaranjoAnswers;
  whoPrefill: WhoCriteria;
  who: WhoCriteria;
  whoConfirmed: WhoCategory | null;
  locked: boolean;
};

const pick = <K extends string, V>(o: Record<K, { [k: string]: unknown }>, f: string) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, (v as Record<string, V>)[f]])) as Record<K, V>;

export function AssessmentForm(p: Props) {
  const [answers, setAnswers] = useState(() => pick<NaranjoQid, NaranjoAnswer>(p.naranjo, "answer"));
  const [criteria, setCriteria] = useState(() => pick<WhoCriterionId, Tri>(p.who, "value"));
  const [confirmed, setConfirmed] = useState<WhoCategory | "">(p.whoConfirmed ?? "");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();

  const total = naranjoTotal(answers);
  const category = naranjoCategory(total);
  const suggestion = suggestWhoUmc(criteria);
  const changed = NARANJO_QUESTIONS.filter((q) => answers[q.id] !== p.naranjoPrefill[q.id].answer).length + WHO_CRITERIA.filter((c) => criteria[c.id] !== p.whoPrefill[c.id].value).length;
  const dis = p.locked || pending;
  const idp = `${p.medicationId}`;

  const save = () => {
    if (confirmed && confirmed !== suggestion.category && !note.trim()) {
      setStatus({ ok: false, text: "Give a reason for confirming a category different from the suggestion." });
      return;
    }
    start(async () => {
      setStatus(undefined);
      const r = await saveAssessment(p.investigationId, p.medicationId, { naranjo: answers, who: criteria, whoConfirmed: confirmed, note });
      setStatus(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
      if (r.ok) setNote("");
    });
  };

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border bg-background/95 p-3 text-sm shadow-sm backdrop-blur" aria-live="polite">
        <span>Naranjo: <strong className="tabular-nums">{total}</strong></span>
        <StatusBadge tone={catTone(category)}>{category}</StatusBadge>
        <span className="text-muted-foreground">·</span>
        <span>WHO-UMC suggestion: <strong>{WHO_LABELS[suggestion.category]}</strong></span>
        {changed > 0 && <StatusBadge tone="moderate">{changed} change(s) from pre-fill</StatusBadge>}
      </div>

      <fieldset className="space-y-3" disabled={dis}>
        <legend className="text-base font-semibold text-primary">Naranjo adverse drug reaction probability scale</legend>
        <ol className="space-y-3">
          {NARANJO_QUESTIONS.map((q, i) => {
            const pre = p.naranjoPrefill[q.id];
            const diff = answers[q.id] !== pre.answer;
            return (
              <li key={q.id} className={cn("rounded-lg border p-3", diff && "border-risk-moderate/60 bg-risk-moderate-bg/40")}>
                <fieldset>
                  <legend className="text-sm font-medium">{i + 1}. {q.text}</legend>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                    {N_OPTIONS.map((o) => (
                      <label key={o.v} className="flex items-center gap-1.5 text-sm">
                        <input type="radio" name={`${idp}-${q.id}`} value={o.v} checked={answers[q.id] === o.v} onChange={() => setAnswers({ ...answers, [q.id]: o.v })} className="size-4 accent-[var(--brand-navy)]" />
                        {o.label} <span className="text-xs text-muted-foreground">({questionScore(q.id, o.v) > 0 ? "+" : ""}{questionScore(q.id, o.v)})</span>
                      </label>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Pre-filled “{N_OPTIONS.find((o) => o.v === pre.answer)?.label}” from: {pre.source}
                    {diff && <strong className="ml-1 text-risk-moderate">– changed by pharmacist</strong>}
                  </p>
                </fieldset>
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-muted-foreground">Scoring (Naranjo et al., 1981): ≥9 Definite, 5–8 Probable, 1–4 Possible, ≤0 Doubtful. “Don&apos;t know” scores 0.</p>
      </fieldset>

      <fieldset className="space-y-3" disabled={dis}>
        <legend className="text-base font-semibold text-primary">WHO-UMC causality criteria</legend>
        <ul className="space-y-3">
          {WHO_CRITERIA.map((c) => {
            const pre = p.whoPrefill[c.id];
            const diff = criteria[c.id] !== pre.value;
            return (
              <li key={c.id} className={cn("rounded-lg border p-3", diff && "border-risk-moderate/60 bg-risk-moderate-bg/40")}>
                <fieldset>
                  <legend className="text-sm font-medium">{c.text}</legend>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                    {W_OPTIONS.map((o) => (
                      <label key={o.v} className="flex items-center gap-1.5 text-sm">
                        <input type="radio" name={`${idp}-${c.id}`} value={o.v} checked={criteria[c.id] === o.v} onChange={() => setCriteria({ ...criteria, [c.id]: o.v })} className="size-4 accent-[var(--brand-navy)]" />
                        {o.label}
                      </label>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Pre-filled “{W_OPTIONS.find((o) => o.v === pre.value)?.label}” from: {pre.source}
                    {diff && <strong className="ml-1 text-risk-moderate">– changed by pharmacist</strong>}
                  </p>
                </fieldset>
              </li>
            );
          })}
        </ul>
        <div className="space-y-3 rounded-lg border-2 border-primary/20 p-4">
          <p className="text-sm">
            Suggested category: <strong>{WHO_LABELS[suggestion.category]}</strong> <span className="text-muted-foreground">– {suggestion.rationale}</span>
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1">
              <label htmlFor={`${idp}-confirm`} className="text-sm font-medium">Pharmacist-confirmed WHO-UMC category</label>
              <select id={`${idp}-confirm`} className={cn(selectClass, "w-72")} value={confirmed} onChange={(e) => setConfirmed(e.target.value as WhoCategory | "")}>
                <option value="">Not yet confirmed</option>
                {(Object.keys(WHO_LABELS) as WhoCategory[]).map((k) => <option key={k} value={k}>{WHO_LABELS[k]}</option>)}
              </select>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmed(suggestion.category)}>Use suggestion</Button>
          </div>
          {confirmed && confirmed !== suggestion.category && <p className="text-sm text-risk-moderate">Differs from the suggestion – this will be recorded as an override. Please give a reason below.</p>}
        </div>
      </fieldset>

      <div className="grid gap-1">
        <label htmlFor={`${idp}-note`} className="text-sm font-medium">Reason for changes (recorded in the audit log)</label>
        <Textarea id={`${idp}-note`} rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} disabled={dis} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={dis}>{pending && <Loader2 className="animate-spin" aria-hidden />} Save assessment for {p.name}</Button>
        <p role="status" className={cn("text-sm", status?.ok ? "text-risk-low" : "text-destructive")}>{status?.text}</p>
      </div>
    </div>
  );
}

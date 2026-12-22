import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CenterCurrentStep } from "./center-current-step";

export const STEPS = [
  { key: "patient", label: "Patient registration" },
  { key: "medications", label: "Medication history" },
  { key: "adr", label: "ADR recording" },
  { key: "timeline", label: "Timeline" },
  { key: "interactions", label: "Interactions" },
  { key: "organ", label: "Renal / hepatic" },
  { key: "alternatives", label: "Alternative causes" },
  { key: "causality", label: "Naranjo + WHO-UMC" },
  { key: "ranking", label: "Suspect ranking" },
  { key: "report", label: "PDF report" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

/** Workflow position. Steps without an href are not reachable yet. */
export function Stepper({ current, hrefs }: { current: StepKey; hrefs: Partial<Record<StepKey, string>> }) {
  const idx = STEPS.findIndex((s) => s.key === current);
  return (
    <nav aria-label="Investigation steps" className="min-w-0">
      <p className="mb-2 text-sm font-medium text-muted-foreground lg:hidden">
        Step {idx + 1} of {STEPS.length}: <span className="text-foreground">{STEPS[idx].label}</span>
      </p>
      <ol className="relative flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm [scrollbar-width:thin]">
        {STEPS.map((s, i) => {
          const done = i < idx;
          const here = i === idx;
          const href = hrefs[s.key];
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  here && "border-white/40 bg-white/15 text-white",
                  done && "border-brand-teal-strong bg-brand-teal-strong text-white",
                  !here && !done && "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className="whitespace-nowrap">{s.label}</span>
              {done && <span className="sr-only">(completed)</span>}
            </>
          );
          const cls = cn(
            "flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors",
            here ? "bg-gradient-to-r from-[#0b2545] to-[#0f3460] font-semibold text-white shadow-sm" : done ? "text-foreground" : "text-muted-foreground",
          );
          return (
            <li key={s.key} className="shrink-0">
              {href && !here ? (
                <Link href={href} className={cn(cls, "hover:bg-accent hover:text-foreground")}>{body}</Link>
              ) : (
                <span className={cn(cls, !href && !here && "opacity-60")} aria-current={here ? "step" : undefined} aria-disabled={!href && !here ? true : undefined}>
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <CenterCurrentStep />
    </nav>
  );
}

/** Stepper links for the data-entry steps (1–3) of a patient. */
export const patientFlowHrefs = (patientId: string, adrHref?: string): Partial<Record<StepKey, string>> => ({
  patient: `/patients/${patientId}/edit?flow=1`,
  medications: `/patients/${patientId}/medications?flow=1`,
  adr: adrHref ?? `/patients/${patientId}/adr/new?flow=1`,
});

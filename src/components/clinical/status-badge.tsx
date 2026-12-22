import type { TemporalStatus } from "@/lib/clinical/temporal";
import { cn } from "@/lib/utils";

export type Tone = "high" | "moderate" | "low" | "unknown";

const TONES: Record<Tone, string> = {
  high: "bg-risk-high-bg text-risk-high border-risk-high/30",
  moderate: "bg-risk-moderate-bg text-risk-moderate border-risk-moderate/30",
  low: "bg-risk-low-bg text-risk-low border-risk-low/30",
  unknown: "bg-risk-unknown-bg text-risk-unknown border-risk-unknown/30",
};

/** Colour is always paired with a visible text label. */
export function StatusBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)}>
      {children}
    </span>
  );
}

export const severityTone = (s: string): Tone => (s === "LIFE_THREATENING" || s === "SEVERE" ? "high" : s === "MODERATE" ? "moderate" : "low");

/** Timing status: colour reflects how much the timing supports suspicion; always with a label. */
export const TEMPORAL: Record<TemporalStatus, { tone: Tone; label: string }> = {
  COMPATIBLE: { tone: "high", label: "Compatible" },
  PARTLY_COMPATIBLE: { tone: "moderate", label: "Partly compatible" },
  NOT_COMPATIBLE: { tone: "low", label: "Not compatible" },
  UNKNOWN: { tone: "unknown", label: "Latency unknown" },
};

export const contributorTone = (label: string): Tone =>
  /^(Highly probable|Probable)/.test(label) ? "high" : label.startsWith("Possible") ? "moderate" : label.startsWith("Unlikely") ? "low" : "unknown";

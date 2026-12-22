import { daysBetween, type Med } from "./types";

export type TemporalStatus = "COMPATIBLE" | "PARTLY_COMPATIBLE" | "NOT_COMPATIBLE" | "UNKNOWN";

export type Latency = { minDays: number; maxDays: number };

export type ReferenceEvent = { kind: "START" | "DOSE_CHANGE" | "INTERACTING_DRUG_START"; date: Date; label: string };

export type TemporalResult = {
  status: TemporalStatus;
  /** Exposure (or an exposure change) preceded onset – used for Naranjo Q2 / WHO-UMC prefill. */
  exposurePrecededOnset: boolean | null;
  reference?: ReferenceEvent;
  daysToOnset?: number;
  reason: string;
};

/**
 * Rule C. Reference events are the drug start, any dose change, and the start of an interacting
 * drug that raises this drug's exposure. The latest reference on or before onset is used.
 * With a stored latency: inside [min, max] → compatible; within half the minimum to twice the
 * maximum → partly compatible (app convention); otherwise not compatible. Without one → unknown.
 */
export function assessTemporal(
  med: Med,
  onset: Date,
  opts: { latency?: Latency; worsenedAfterStart?: boolean; interactingStarts?: { date: Date; label: string }[] } = {},
): TemporalResult {
  if (med.startDate > onset) {
    return opts.worsenedAfterStart
      ? { status: "PARTLY_COMPATIBLE", exposurePrecededOnset: false, reason: "Started after onset, but the reaction worsened after it was started." }
      : { status: "NOT_COMPATIBLE", exposurePrecededOnset: false, reason: `Started ${daysBetween(onset, med.startDate)} day(s) after onset.` };
  }

  const refs = ([
    { kind: "START", date: med.startDate, label: "Drug started" },
    ...med.doseChanges.map((c) => ({ kind: "DOSE_CHANGE" as const, date: c.date, label: `Dose changed ${c.oldDose} → ${c.newDose}` })),
    ...(opts.interactingStarts ?? []).map((s) => ({ kind: "INTERACTING_DRUG_START" as const, date: s.date, label: s.label })),
  ] satisfies ReferenceEvent[]).filter((r) => r.date <= onset && r.date >= med.startDate);
  const reference = refs.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  const daysToOnset = daysBetween(reference.date, onset);

  const stoppedBefore = med.stopDate && med.stopDate < onset ? ` Stopped ${daysBetween(med.stopDate, onset)} day(s) before onset.` : "";
  const base = `${reference.label} ${daysToOnset} day(s) before onset.${stoppedBefore}`;

  if (!opts.latency) {
    return { status: "UNKNOWN", exposurePrecededOnset: true, reference, daysToOnset, reason: `${base} Characteristic latency not in the knowledge base.` };
  }
  const { minDays, maxDays } = opts.latency;
  // Any reference event inside the window counts (e.g. a recent dose change explains a late reaction).
  const ds = refs.map((r) => daysBetween(r.date, onset));
  const status: TemporalStatus = ds.some((d) => d >= minDays && d <= maxDays)
    ? "COMPATIBLE"
    : ds.some((d) => d >= minDays / 2 && d <= maxDays * 2)
      ? "PARTLY_COMPATIBLE"
      : "NOT_COMPATIBLE";
  return { status, exposurePrecededOnset: true, reference, daysToOnset, reason: `${base} Stored latency ${minDays}–${maxDays} days.` };
}

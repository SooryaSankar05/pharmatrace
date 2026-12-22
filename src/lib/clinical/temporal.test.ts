import { describe, expect, it } from "vitest";
import { assessTemporal } from "./temporal";
import type { Med } from "./types";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const med = (start: string, extra: Partial<Med> = {}): Med => ({
  id: "m1", drugKey: "x", genericName: "X", dose: "10 mg", startDate: d(start), stopDate: null, doseChanges: [], ...extra,
});
const ONSET = d("2026-03-15");

describe("temporal relationship", () => {
  it("drug started after onset is not compatible", () => {
    const r = assessTemporal(med("2026-03-20"), ONSET, { latency: { minDays: 1, maxDays: 30 } });
    expect(r.status).toBe("NOT_COMPATIBLE");
    expect(r.exposurePrecededOnset).toBe(false);
    expect(r.reason).toMatch(/5 day\(s\) after onset/);
  });

  it("…unless the reaction worsened after it was started", () => {
    expect(assessTemporal(med("2026-03-20"), ONSET, { worsenedAfterStart: true }).status).toBe("PARTLY_COMPATIBLE");
  });

  it("inside the stored latency window is compatible", () => {
    const r = assessTemporal(med("2026-03-05"), ONSET, { latency: { minDays: 3, maxDays: 30 } });
    expect(r.status).toBe("COMPATIBLE");
    expect(r.daysToOnset).toBe(10);
  });

  it("within half-min to double-max is partly compatible; beyond is not", () => {
    expect(assessTemporal(med("2026-03-13"), ONSET, { latency: { minDays: 3, maxDays: 30 } }).status).toBe("PARTLY_COMPATIBLE"); // 2 d
    expect(assessTemporal(med("2026-01-01"), ONSET, { latency: { minDays: 3, maxDays: 30 } }).status).toBe("NOT_COMPATIBLE"); // 73 d
  });

  it("uses the last dose change as the reference event", () => {
    const r = assessTemporal(
      med("2025-01-01", { doseChanges: [{ date: d("2026-03-01"), oldDose: "20 mg", newDose: "40 mg" }] }),
      ONSET,
      { latency: { minDays: 7, maxDays: 60 } },
    );
    expect(r.reference?.kind).toBe("DOSE_CHANGE");
    expect(r.daysToOnset).toBe(14);
    expect(r.status).toBe("COMPATIBLE");
  });

  it("uses the start of an exposure-raising interacting drug", () => {
    const r = assessTemporal(med("2020-06-01"), ONSET, { interactingStarts: [{ date: d("2026-03-08"), label: "Clarithromycin started" }] });
    expect(r.reference?.kind).toBe("INTERACTING_DRUG_START");
    expect(r.daysToOnset).toBe(7);
  });

  it("without a stored latency the status is unknown, but the sequence is recorded", () => {
    const r = assessTemporal(med("2026-03-01"), ONSET);
    expect(r.status).toBe("UNKNOWN");
    expect(r.exposurePrecededOnset).toBe(true);
    expect(r.reason).toMatch(/latency not in the knowledge base/);
  });

  it("notes a drug stopped before onset", () => {
    expect(assessTemporal(med("2026-01-01", { stopDate: d("2026-03-10") }), ONSET).reason).toMatch(/Stopped 5 day\(s\) before onset/);
  });
});

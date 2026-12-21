import { describe, expect, it } from "vitest";
import { INTERACTIONS } from "@/lib/knowledge/demo/interactions";
import { findInteractions } from "./interactions";
import type { Med } from "./types";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const med = (id: string, drugKey: string | null, start: string, stop?: string): Med => ({
  id, drugKey, genericName: drugKey ?? id, dose: "1", startDate: d(start), stopDate: stop ? d(stop) : null, doseChanges: [],
});
const ONSET = d("2026-03-15");
const AS_OF = d("2026-04-01");

describe("findInteractions", () => {
  it("finds simvastatin + clarithromycin when exposures overlap, in either order", () => {
    const r = findInteractions([med("s", "simvastatin", "2020-01-01"), med("c", "clarithromycin", "2026-03-08", "2026-03-15")], INTERACTIONS, ONSET, AS_OF);
    expect(r).toHaveLength(1);
    expect(r[0].interaction.id).toBe("clarithromycin-simvastatin");
    expect(r[0].precipitant.id).toBe("c");
    expect(r[0].object.id).toBe("s");
    expect(r[0].activeAtOnset).toBe(true);
    expect(r[0].interaction.severity).toBe("HIGH");
  });

  it("ignores pairs whose exposure windows do not overlap", () => {
    const r = findInteractions([med("s", "simvastatin", "2026-02-01"), med("c", "clarithromycin", "2025-06-01", "2025-06-10")], INTERACTIONS, ONSET, AS_OF);
    expect(r).toHaveLength(0);
  });

  it("flags overlaps that ended before onset as not active at onset", () => {
    const r = findInteractions([med("w", "warfarin", "2025-01-01"), med("a", "amiodarone", "2026-01-01", "2026-02-01")], INTERACTIONS, ONSET, AS_OF);
    expect(r[0].activeAtOnset).toBe(false);
  });

  it("skips medicines not in the knowledge base and sorts by severity", () => {
    const r = findInteractions(
      [med("x", null, "2026-01-01"), med("w", "warfarin", "2025-01-01"), med("l", "levothyroxine", "2020-01-01"), med("a", "amiodarone", "2026-01-01")],
      INTERACTIONS, ONSET, AS_OF,
    );
    expect(r.map((f) => f.interaction.id)).toEqual(["amiodarone-warfarin", "levothyroxine-warfarin"]);
  });
});

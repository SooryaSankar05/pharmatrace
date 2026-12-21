import type { InteractionEntry } from "@/lib/knowledge/types";
import type { Med } from "./types";

export type InteractionFinding = {
  interaction: InteractionEntry;
  precipitant: Med;
  object: Med;
  overlapStart: Date;
  overlapEnd: Date;
  /** Both drugs were being taken on the ADR onset date. */
  activeAtOnset: boolean;
};

const end = (m: Med, asOf: Date) => m.stopDate ?? asOf;

/** Rule B: check every pair of medicines whose exposure windows overlap. */
export function findInteractions(meds: Med[], table: InteractionEntry[], onset: Date, asOf: Date = new Date()): InteractionFinding[] {
  const out: InteractionFinding[] = [];
  for (let i = 0; i < meds.length; i++)
    for (let j = i + 1; j < meds.length; j++) {
      const a = meds[i];
      const b = meds[j];
      if (!a.drugKey || !b.drugKey) continue;
      const overlapStart = a.startDate > b.startDate ? a.startDate : b.startDate;
      const overlapEnd = end(a, asOf) < end(b, asOf) ? end(a, asOf) : end(b, asOf);
      if (overlapStart > overlapEnd) continue;
      for (const ix of table) {
        const forward = ix.precipitant === a.drugKey && ix.object === b.drugKey;
        const reverse = ix.precipitant === b.drugKey && ix.object === a.drugKey;
        if (!forward && !reverse) continue;
        out.push({
          interaction: ix,
          precipitant: forward ? a : b,
          object: forward ? b : a,
          overlapStart,
          overlapEnd,
          activeAtOnset: overlapStart <= onset && onset <= overlapEnd,
        });
      }
    }
  const rank = { HIGH: 0, MODERATE: 1, LOW: 2 };
  return out.sort((x, y) => rank[x.interaction.severity] - rank[y.interaction.severity] || Number(y.activeAtOnset) - Number(x.activeAtOnset));
}

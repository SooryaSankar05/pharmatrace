"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { Stepper, STEPS, type StepKey } from "./stepper";

/** Stepper for /investigations/[id]/<step>: the current step comes from the route segment. */
export function InvestigationStepper({ hrefs }: { hrefs: Partial<Record<StepKey, string>> }) {
  const seg = useSelectedLayoutSegment();
  const current = STEPS.some((s) => s.key === seg) ? (seg as StepKey) : "timeline";
  return <Stepper current={current} hrefs={hrefs} />;
}

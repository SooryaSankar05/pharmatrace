import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { STEPS, type StepKey } from "@/components/clinical/stepper";
import { Button } from "@/components/ui/button";

/** Previous / next links between investigation steps (4–10). */
export function StepNav({ id, step }: { id: string; step: StepKey }) {
  const i = STEPS.findIndex((s) => s.key === step);
  const prev = i > 3 ? STEPS[i - 1] : undefined;
  const next = STEPS[i + 1];
  return (
    <nav aria-label="Step navigation" className="flex flex-wrap justify-between gap-3 border-t pt-4">
      {prev ? <Button asChild variant="outline"><Link href={`/investigations/${id}/${prev.key}`}><ArrowLeft aria-hidden /> {prev.label}</Link></Button> : <span />}
      {next && <Button asChild><Link href={`/investigations/${id}/${next.key}`}>Next: {next.label} <ArrowRight aria-hidden /></Link></Button>}
    </nav>
  );
}

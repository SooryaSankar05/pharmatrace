import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export const DEMO_TEXT = "DEMONSTRATION DATA – verify against a current validated reference";

/** Shown wherever results come from the demo knowledge base. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <p role="note" className={cn("inline-flex items-center gap-2 rounded-md border border-risk-moderate/40 bg-risk-moderate-bg px-2.5 py-1 text-xs font-semibold tracking-wide text-risk-moderate", className)}>
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      {DEMO_TEXT}
    </p>
  );
}

import { Activity } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand-teal text-white" aria-hidden>
        <Activity className="size-5" />
      </span>
      <span className={inverted ? "text-white" : "text-primary"}>PharmaTrace</span>
    </span>
  );
}

import { ShieldAlert } from "lucide-react";

/** Persistent on every clinical page. */
export function DecisionSupportBanner() {
  return (
    <div role="note" className="flex items-center gap-2 border-b border-risk-moderate/30 bg-risk-moderate-bg px-4 py-2 text-sm font-medium text-risk-moderate">
      <ShieldAlert className="size-4 shrink-0" aria-hidden />
      <span>Decision support only – pharmacist review required</span>
    </div>
  );
}

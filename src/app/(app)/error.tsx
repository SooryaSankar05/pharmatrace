"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

// Generic by design: no stack traces or internal messages reach the screen.
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg space-y-4 rounded-xl border border-risk-high/30 bg-risk-high-bg p-6 text-risk-high">
      <h1 className="flex items-center gap-2 text-lg font-semibold"><AlertTriangle className="size-5" aria-hidden /> Something went wrong</h1>
      <p className="text-sm">The page could not be loaded. No changes were saved by this error. Try again, and contact an administrator if it keeps happening.</p>
      {error.digest && <p className="font-mono text-xs">Reference: {error.digest}</p>}
      <Button variant="outline" onClick={reset}>Try again</Button>
    </div>
  );
}

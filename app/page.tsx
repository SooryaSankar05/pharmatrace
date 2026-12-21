import { Button } from "@/components/ui/button";

// Phase 0 placeholder; becomes a redirect to /login or /dashboard in Phase 2.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-3xl font-semibold text-primary">PharmaTrace</h1>
      <p className="max-w-md text-muted-foreground">
        Intelligent ADR investigation. Decision support only – pharmacist review required.
      </p>
      <div className="flex gap-2">
        <span className="rounded-md bg-risk-high-bg px-2 py-1 text-sm font-medium text-risk-high">High</span>
        <span className="rounded-md bg-risk-moderate-bg px-2 py-1 text-sm font-medium text-risk-moderate">Moderate</span>
        <span className="rounded-md bg-risk-low-bg px-2 py-1 text-sm font-medium text-risk-low">Low</span>
        <span className="rounded-md bg-risk-unknown-bg px-2 py-1 text-sm font-medium text-risk-unknown">Unknown</span>
      </div>
      <Button>Theme check</Button>
    </main>
  );
}

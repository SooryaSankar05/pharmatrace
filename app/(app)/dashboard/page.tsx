import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Dashboard – PharmaTrace" };

// Phase 2 placeholder; KPIs and recent cases arrive in Phase 3.
export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-10 w-72" />}>
      <Greeting />
    </Suspense>
  );
}

async function Greeting() {
  const u = await requireVerified();
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-primary">Welcome, {u.name}</h1>
      <p className="text-muted-foreground">Dashboard KPIs and recent cases will appear here.</p>
    </div>
  );
}

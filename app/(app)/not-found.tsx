import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-3 rounded-xl border p-6">
      <h1 className="text-lg font-semibold text-primary">This page could not be found.</h1>
      <p className="text-sm text-muted-foreground">The record may have been removed, or you may not have access to it.</p>
      <Link href="/dashboard" className="text-sm font-medium text-brand-teal-strong underline">Back to the dashboard</Link>
    </div>
  );
}

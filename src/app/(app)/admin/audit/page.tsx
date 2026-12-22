import { ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Audit log – PharmaTrace" };

const PAGE_SIZE = 50;

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" icon={ScrollText} description="Who viewed, created or changed which record, and when. Newest first." />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AuditTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const fmt = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" });

async function AuditTable({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const action = one(sp.action);
  const entity = one(sp.entity);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where = { action, entityType: entity };

  const [rows, total, actions] = await Promise.all([
    db.auditLog.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { user: { select: { regNo: true, name: true } } },
    }),
    db.auditLog.count({ where }),
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/admin/audit?${new URLSearchParams({ ...(action && { action }), ...(entity && { entity }), page: String(p) })}`;

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3" aria-label="Filter audit log">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Action</span>
          <select name="action" defaultValue={action ?? ""} className="h-8 rounded-lg border border-input bg-background px-2 text-sm">
            <option value="">All actions</option>
            {actions.map((a) => <option key={a.action} value={a.action}>{a.action}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Record type</span>
          <input name="entity" defaultValue={entity ?? ""} placeholder="e.g. Patient" className="h-8 rounded-lg border border-input bg-background px-2 text-sm" />
        </label>
        <Button type="submit" size="sm" variant="outline">Filter</Button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">No audit entries match.</p>
      ) : (
        <>
          <Card className="hidden md:block">
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead>
                    <TableHead>Record</TableHead><TableHead>Details</TableHead><TableHead>IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{fmt(r.createdAt)}</TableCell>
                      <TableCell>{r.user ? <span className="font-mono">{r.user.regNo}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="font-medium">{r.action}</TableCell>
                      <TableCell>{r.entityType}{r.entityId && <span className="block font-mono text-xs text-muted-foreground">{r.entityId}</span>}</TableCell>
                      <TableCell className="max-w-xs truncate font-mono text-xs" title={r.metadata ? JSON.stringify(r.metadata) : undefined}>
                        {r.metadata ? JSON.stringify(r.metadata) : ""}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.ip}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <ul className="space-y-3 md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="rounded-lg border p-3 text-sm">
                <div className="flex justify-between gap-2 font-medium"><span>{r.action}</span><span className="font-mono text-xs">{r.user?.regNo ?? "—"}</span></div>
                <div className="text-muted-foreground">{r.entityType} · {fmt(r.createdAt)}</div>
                {r.metadata && <div className="mt-1 truncate font-mono text-xs">{JSON.stringify(r.metadata)}</div>}
              </li>
            ))}
          </ul>
        </>
      )}

      <nav aria-label="Audit log pages" className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{total} entries · page {page} of {pages}</span>
        <div className="flex gap-2">
          {page > 1 && <Button asChild size="sm" variant="outline"><Link href={href(page - 1)}>Previous</Link></Button>}
          {page < pages && <Button asChild size="sm" variant="outline"><Link href={href(page + 1)}>Next</Link></Button>}
        </div>
      </nav>
    </div>
  );
}

import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { StatusBadge, type Tone } from "@/components/clinical/status-badge";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { setVerificationStatus } from "../actions";

export const metadata: Metadata = { title: "Pharmacists – PharmaTrace" };

const TONE: Record<string, Tone> = { VERIFIED: "low", PENDING: "moderate", SUSPENDED: "high" };
const ORDER = { PENDING: 0, VERIFIED: 1, SUSPENDED: 2 } as const;

export default function PharmacistsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Pharmacist verification" icon={ShieldCheck} description="Only verified pharmacists can open patient records. Suspending an account signs it out immediately." />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <PharmacistList />
      </Suspense>
    </div>
  );
}

type Row = Awaited<ReturnType<typeof load>>[number];
const load = () =>
  db.user.findMany({ select: { id: true, regNo: true, name: true, email: true, role: true, verificationStatus: true, createdAt: true } });

function Actions({ u, selfId }: { u: Row; selfId: string }) {
  if (u.id === selfId) return <span className="text-xs text-muted-foreground">You</span>;
  const btn = (status: "VERIFIED" | "SUSPENDED", label: string, variant: "default" | "outline" | "destructive") => (
    <form action={setVerificationStatus}>
      <input type="hidden" name="userId" value={u.id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" size="sm" variant={variant} aria-label={`${label} ${u.name} (${u.regNo})`}>{label}</Button>
    </form>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {u.verificationStatus === "PENDING" && btn("VERIFIED", "Verify", "default")}
      {u.verificationStatus === "SUSPENDED" && btn("VERIFIED", "Reinstate", "outline")}
      {u.verificationStatus !== "SUSPENDED" && btn("SUSPENDED", "Suspend", "destructive")}
    </div>
  );
}

async function PharmacistList() {
  const admin = await requireAdmin();
  const users = (await load()).sort((a, b) => ORDER[a.verificationStatus] - ORDER[b.verificationStatus] || a.regNo.localeCompare(b.regNo));
  if (!users.length) return <p className="text-muted-foreground">No accounts yet.</p>;
  const status = (u: Row) => <StatusBadge tone={TONE[u.verificationStatus]}>{u.verificationStatus}</StatusBadge>;

  return (
    <>
      {/* Desktop/tablet: table */}
      <Card className="hidden md:block">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reg no</TableHead><TableHead>Name</TableHead><TableHead>Email</TableHead>
                <TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Registered</TableHead><TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-mono">{u.regNo}</TableCell>
                  <TableCell>{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{u.role === "ADMIN" ? "Admin" : "Pharmacist"}</TableCell>
                  <TableCell>{status(u)}</TableCell>
                  <TableCell>{u.createdAt.toLocaleDateString("en-GB")}</TableCell>
                  <TableCell><Actions u={u} selfId={admin.id} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {/* Mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {users.map((u) => (
          <li key={u.id}>
            <Card size="sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">{u.name} {status(u)}</CardTitle>
                <CardDescription className="font-mono">{u.regNo} · {u.email}</CardDescription>
              </CardHeader>
              <CardContent><Actions u={u} selfId={admin.id} /></CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}

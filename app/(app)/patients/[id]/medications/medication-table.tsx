"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/clinical/status-badge";
import { selectClass } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate } from "@/lib/format";
import { deleteMedication } from "../../actions";

export type MedRow = {
  id: string; genericName: string; brandName: string | null; strength: string | null; dose: string; frequency: string; route: string;
  indication: string | null; startDate: string; stopDate: string | null; active: boolean; inKb: boolean;
  doseChanges: { date: string; oldDose: string; newDose: string; reason: string | null }[];
};

type Key = "genericName" | "startDate" | "stopDate" | "status";
const value = (m: MedRow, k: Key) => (k === "status" ? (m.active ? "0" : "1") : k === "stopDate" ? (m.stopDate ?? "9999") : m[k].toLowerCase());

export function MedicationTable({ patientId, meds, locked, flow }: { patientId: string; meds: MedRow[]; locked: boolean; flow: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "stopped">("all");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "startDate", dir: -1 });

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return meds
      .filter((m) => status === "all" || (status === "active") === m.active)
      .filter((m) => !needle || [m.genericName, m.brandName, m.indication, m.route].some((v) => v?.toLowerCase().includes(needle)))
      .sort((a, b) => value(a, sort.key).localeCompare(value(b, sort.key)) * sort.dir);
  }, [meds, q, status, sort]);

  const header = (key: Key, label: string) => {
    const on = sort.key === key;
    const Icon = !on ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
    return (
      <TableHead aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button type="button" className="inline-flex items-center gap-1 font-medium hover:text-foreground" onClick={() => setSort({ key, dir: on ? (-sort.dir as 1 | -1) : 1 })}>
          {label} <Icon className="size-3.5" aria-hidden />
        </button>
      </TableHead>
    );
  };
  const editHref = (id: string) => `/patients/${patientId}/medications/${id}/edit${flow ? "?flow=1" : ""}`;
  const actions = (m: MedRow) => (
    <div className="flex justify-end gap-1">
      <Button asChild size="icon-sm" variant="ghost"><Link href={editHref(m.id)} aria-label={`Edit ${m.genericName}`}><Pencil aria-hidden /></Link></Button>
      {!locked && (
        <form action={deleteMedication} onSubmit={(e) => { if (!confirm(`Delete ${m.genericName} from the medication history?`)) e.preventDefault(); }}>
          <input type="hidden" name="medicationId" value={m.id} />
          <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Delete ${m.genericName}`}><Trash2 aria-hidden /></Button>
        </form>
      )}
    </div>
  );
  const badges = (m: MedRow) => (
    <span className="flex flex-wrap gap-1">
      {m.active ? <StatusBadge tone="low">Active</StatusBadge> : <StatusBadge tone="unknown">Stopped</StatusBadge>}
      {!m.inKb && <StatusBadge tone="moderate">Not in knowledge base</StatusBadge>}
    </span>
  );
  const changes = (m: MedRow) =>
    m.doseChanges.length > 0 && (
      <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
        {m.doseChanges.map((c, i) => <li key={i}>{fmtDate(c.date)}: {c.oldDose} → {c.newDose}{c.reason ? ` (${c.reason})` : ""}</li>)}
      </ul>
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3" role="search" aria-label="Filter medications">
        <div className="grid gap-1">
          <label htmlFor="med-q" className="text-sm font-medium">Search</label>
          <Input id="med-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, indication, route" className="w-64" />
        </div>
        <div className="grid gap-1">
          <label htmlFor="med-status" className="text-sm font-medium">Status</label>
          <select id="med-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="all">All</option><option value="active">Active</option><option value="stopped">Stopped</option>
          </select>
        </div>
        <p className="pb-1.5 text-sm text-muted-foreground" aria-live="polite">{rows.length} of {meds.length} shown</p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{meds.length ? "No medicines match the filter." : "No medicines recorded yet."}</p>
      ) : (
        <>
          <Card className="hidden md:block">
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    {header("genericName", "Medicine")}<TableHead>Dose / frequency / route</TableHead><TableHead>Indication</TableHead>
                    {header("startDate", "Start")}{header("stopDate", "Stop")}{header("status", "Status")}<TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((m) => (
                    <TableRow key={m.id} className="align-top">
                      <TableCell className="whitespace-normal">
                        <span className="font-medium">{m.genericName}</span>{m.strength && ` ${m.strength}`}
                        {m.brandName && <span className="block text-xs text-muted-foreground">{m.brandName}</span>}
                        {changes(m)}
                      </TableCell>
                      <TableCell className="whitespace-normal">{m.dose} · {m.frequency} · {m.route}</TableCell>
                      <TableCell className="whitespace-normal">{m.indication ?? "—"}</TableCell>
                      <TableCell>{fmtDate(m.startDate)}</TableCell>
                      <TableCell>{m.stopDate ? fmtDate(m.stopDate) : "Ongoing"}</TableCell>
                      <TableCell>{badges(m)}</TableCell>
                      <TableCell>{actions(m)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <ul className="space-y-3 md:hidden">
            {rows.map((m) => (
              <li key={m.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{m.genericName}{m.strength && ` ${m.strength}`}</p>
                    <p className="text-sm text-muted-foreground">{m.dose} · {m.frequency} · {m.route}</p>
                  </div>
                  {actions(m)}
                </div>
                <p className="mt-2 text-sm">{fmtDate(m.startDate)} → {m.stopDate ? fmtDate(m.stopDate) : "ongoing"}</p>
                <div className="mt-2">{badges(m)}</div>
                {changes(m)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

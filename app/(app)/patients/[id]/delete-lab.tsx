"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteLab } from "../actions";

export function DeleteLab({ id, label }: { id: string; label: string }) {
  return (
    <form action={deleteLab} onSubmit={(e) => { if (!confirm(`Delete the result ${label}? This cannot be undone.`)) e.preventDefault(); }}>
      <input type="hidden" name="labId" value={id} />
      <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Delete result ${label}`}><Trash2 aria-hidden /></Button>
    </form>
  );
}

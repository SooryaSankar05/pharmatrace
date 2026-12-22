"use client";

import { FilePlus2, Loader2, Lock, PencilLine } from "lucide-react";
import { useActionState, useState } from "react";
import { CheckboxField, TextareaField } from "@/components/form/fields";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { finaliseReport, generateReport, startAmendment, type ReportState } from "../../actions";

function Status({ s }: { s: ReportState }) {
  return <p role="status" className={cn("text-sm", s.ok ? "text-risk-low" : "text-destructive")}>{s.message ?? s.error}</p>;
}

export function GenerateForm({ id, hasDraft }: { id: string; hasDraft: boolean }) {
  const [s, act, pending] = useActionState(generateReport, {});
  return (
    <form action={act} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="investigationId" value={id} />
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <FilePlus2 aria-hidden />}
        {hasDraft ? "Refresh draft report" : "Generate draft report"}
      </Button>
      <Status s={s} />
    </form>
  );
}

export function FinaliseForm({ id, reportNo }: { id: string; reportNo: string }) {
  const [s, act, pending] = useActionState(finaliseReport, {});
  const [text, setText] = useState("");
  const err = (k: string) => s.fieldErrors?.[k]?.[0];
  return (
    <form action={act} className="space-y-4">
      <input type="hidden" name="investigationId" value={id} />
      <TextareaField
        id="finalAssessment" name="finalAssessment" label="Pharmacist final assessment" rows={6} required minLength={20}
        value={text} onChange={(e) => setText(e.target.value)} error={err("finalAssessment")}
        description="Your own professional conclusion. It appears in the report exactly as written."
      />
      <CheckboxField
        id="attest" name="attest" required
        label={`I have reviewed investigation report ${reportNo} and the final assessment is my own professional judgement.`}
        description="The system's ranking and suggestions are decision support only."
      />
      {err("attest") && <p className="text-sm text-destructive">{err("attest")}</p>}
      <TextField id="password" name="password" type="password" label="Re-enter your password" autoComplete="current-password" required error={err("password")} className="max-w-sm" />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" aria-hidden /> : <Lock aria-hidden />} Finalise and lock</Button>
        <Status s={s} />
      </div>
    </form>
  );
}

export function AmendForm({ id }: { id: string }) {
  const [s, act, pending] = useActionState(startAmendment, {});
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="investigationId" value={id} />
      <TextField id="reason" name="reason" label="Reason for amendment" required minLength={5} error={s.fieldErrors?.reason?.[0]} className="max-w-xl" />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>{pending ? <Loader2 className="animate-spin" aria-hidden /> : <PencilLine aria-hidden />} Start amendment</Button>
        <Status s={s} />
      </div>
    </form>
  );
}

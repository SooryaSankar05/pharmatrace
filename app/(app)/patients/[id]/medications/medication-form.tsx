"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { StatusBadge } from "@/components/clinical/status-badge";
import { Section, SelectField } from "@/components/form/fields";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { medicationSchema, ROUTES, type MedicationInput } from "@/lib/validation/clinical";
import { saveMedication } from "../../actions";

export function MedicationForm({ patientId, medicationId, initial, kbDrugs, flow }: { patientId: string; medicationId: string | null; initial: MedicationInput; kbDrugs: string[]; flow: boolean }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const { register, control, handleSubmit, getValues, formState: { errors } } = useForm<MedicationInput>({ resolver: zodResolver(medicationSchema) as never, defaultValues: initial });
  const changes = useFieldArray({ control, name: "doseChanges" });
  const name = (useWatch({ control, name: "genericName" }) ?? "").trim().toLowerCase();
  const inKb = kbDrugs.some((d) => d.toLowerCase() === name);

  const onSubmit = handleSubmit(() =>
    start(async () => {
      setError(undefined);
      const r = await saveMedication(patientId, medicationId, getValues(), flow);
      if (r && !r.ok) setError(r.error);
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      <Section title="Medicine">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <TextField id="genericName" label="Generic name" list="kb-drugs" autoComplete="off" error={errors.genericName?.message} {...register("genericName")} />
            <datalist id="kb-drugs">{kbDrugs.map((d) => <option key={d} value={d} />)}</datalist>
            {name.length > 1 && (inKb ? <StatusBadge tone="low">In knowledge base</StatusBadge> : <StatusBadge tone="moderate">Not in knowledge base – limited checks</StatusBadge>)}
          </div>
          <TextField id="brandName" label="Brand name (optional)" error={errors.brandName?.message} {...register("brandName")} />
          <TextField id="strength" label="Strength (optional)" placeholder="e.g. 40 mg" error={errors.strength?.message} {...register("strength")} />
          <TextField id="dosageForm" label="Dosage form (optional)" placeholder="e.g. tablet" error={errors.dosageForm?.message} {...register("dosageForm")} />
          <TextField id="dose" label="Dose" placeholder="e.g. 40 mg" error={errors.dose?.message} {...register("dose")} />
          <TextField id="frequency" label="Frequency" placeholder="e.g. once daily at night" error={errors.frequency?.message} {...register("frequency")} />
          <SelectField id="route" label="Route" options={ROUTES.map((r) => ({ value: r, label: r }))} error={errors.route?.message} {...register("route")} />
          <TextField id="indication" label="Indication (optional)" error={errors.indication?.message} {...register("indication")} />
          <TextField id="startDate" label="Start date" type="date" error={errors.startDate?.message} {...register("startDate")} />
          <TextField id="stopDate" label="Stop date (empty = ongoing)" type="date" error={errors.stopDate?.message} {...register("stopDate")} />
        </div>
      </Section>

      <Section
        title="Dose-change history"
        description="Dose changes are reference points for the timing assessment."
        actions={<Button type="button" variant="outline" size="sm" onClick={() => changes.append({ date: "", oldDose: "", newDose: "", reason: "" })}><Plus aria-hidden /> Add dose change</Button>}
      >
        {changes.fields.length === 0 && <p className="text-sm text-muted-foreground">No dose changes recorded.</p>}
        {changes.fields.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Dose change ${i + 1}`} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_2fr_auto] sm:items-end">
            <TextField id={`dc-${i}-date`} label="Date" type="date" error={errors.doseChanges?.[i]?.date?.message} {...register(`doseChanges.${i}.date`)} />
            <TextField id={`dc-${i}-old`} label="From" error={errors.doseChanges?.[i]?.oldDose?.message} {...register(`doseChanges.${i}.oldDose`)} />
            <TextField id={`dc-${i}-new`} label="To" error={errors.doseChanges?.[i]?.newDose?.message} {...register(`doseChanges.${i}.newDose`)} />
            <TextField id={`dc-${i}-reason`} label="Reason (optional)" error={errors.doseChanges?.[i]?.reason?.message} {...register(`doseChanges.${i}.reason`)} />
            <Button type="button" variant="ghost" size="sm" onClick={() => changes.remove(i)} aria-label={`Remove dose change ${i + 1}`}><Trash2 aria-hidden /></Button>
          </div>
        ))}
      </Section>
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" aria-hidden />} {medicationId ? "Save changes" : "Add medicine"}</Button>
    </form>
  );
}

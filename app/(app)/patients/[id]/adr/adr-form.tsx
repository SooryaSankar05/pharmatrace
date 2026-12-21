"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { CheckboxField, Section, SelectField, TextareaField } from "@/components/form/fields";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";
import { adrSchema, DECHALLENGE, RECHALLENGE, SERIOUSNESS, SEVERITIES, type AdrInput } from "@/lib/validation/clinical";
import { saveAdr } from "../../actions";

type MedOption = { id: string; name: string; startDate: string };

export function AdrForm({ patientId, adrId, initial, meds, reactions, flow }: {
  patientId: string; adrId: string | null; initial: AdrInput; meds: MedOption[]; reactions: { key: string; name: string }[]; flow: boolean;
}) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const { register, control, handleSubmit, getValues, formState: { errors } } = useForm<AdrInput>({ resolver: zodResolver(adrSchema) as never, defaultValues: initial });
  const [dechallenge, rechallenge, onset] = useWatch({ control, name: ["dechallengeDone", "rechallengeDone", "onsetDate"] });
  const medOptions = meds.map((m) => ({ value: m.id, label: `${m.name} (started ${fmtDate(m.startDate)})` }));
  const startedAfter = onset ? meds.filter((m) => m.startDate > onset) : [];

  const onSubmit = handleSubmit(() =>
    start(async () => {
      setError(undefined);
      const r = await saveAdr(patientId, adrId, getValues(), flow);
      if (r && !r.ok) setError(r.error);
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      <Section title="Reaction">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="reactionName" label="Reaction" placeholder="e.g. Myalgia with raised CK" error={errors.reactionName?.message} {...register("reactionName")} />
          <SelectField
            id="reactionKey"
            label="Knowledge-base term"
            placeholder="Match automatically from the description"
            options={reactions.map((r) => ({ value: r.key, label: r.name }))}
            description="Used to look up known associations. Unmapped reactions get limited checks."
            {...register("reactionKey")}
          />
        </div>
        <TextareaField id="manifestations" label="Clinical manifestations" rows={3} error={errors.manifestations?.message} {...register("manifestations")} />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField id="onsetDate" label="Onset date" type="date" error={errors.onsetDate?.message} {...register("onsetDate")} />
          <TextField id="durationDays" label="Duration (days, optional)" inputMode="numeric" error={errors.durationDays?.message} {...register("durationDays")} />
          <SelectField id="severity" label="Severity" options={SEVERITIES} error={errors.severity?.message} {...register("severity")} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Seriousness criteria (ICH E2A) – tick all that apply</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SERIOUSNESS.map((s) => <CheckboxField key={s.value} id={`ser-${s.value}`} label={s.label} value={s.value} {...register("seriousness")} />)}
          </div>
        </fieldset>
        <TextareaField id="relatedLabFindings" label="Related laboratory findings (optional)" rows={2} description="Structured results belong in the patient's lab results; they are used as objective evidence." {...register("relatedLabFindings")} />
        <TextareaField id="previousSimilar" label="Previous similar reactions (optional)" rows={2} {...register("previousSimilar")} />
      </Section>

      <Section title="Dechallenge" description="Was a suspected medicine stopped or reduced?">
        <CheckboxField id="dechallengeDone" label="Dechallenge done" {...register("dechallengeDone")} />
        {dechallenge && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField id="dechallengeDrugId" label="Medicine stopped" placeholder="Select…" options={medOptions} error={errors.dechallengeDrugId?.message} {...register("dechallengeDrugId")} />
            <SelectField id="dechallengeOutcome" label="Outcome" placeholder="Select…" options={DECHALLENGE} error={errors.dechallengeOutcome?.message} {...register("dechallengeOutcome")} />
          </div>
        )}
      </Section>

      <Section title="Rechallenge" description="Was the medicine given again after the reaction?">
        <CheckboxField id="rechallengeDone" label="Rechallenge done" {...register("rechallengeDone")} />
        {rechallenge && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField id="rechallengeDrugId" label="Medicine restarted" placeholder="Select…" options={medOptions} error={errors.rechallengeDrugId?.message} {...register("rechallengeDrugId")} />
            <SelectField id="rechallengeOutcome" label="Outcome" placeholder="Select…" options={RECHALLENGE} error={errors.rechallengeOutcome?.message} {...register("rechallengeOutcome")} />
          </div>
        )}
      </Section>

      <Section title="Worsening after a later medicine" description="Medicines started after onset normally count as incompatible in time, unless the reaction worsened after they were started.">
        {startedAfter.length === 0 ? (
          <p className="text-sm text-muted-foreground">{onset ? "No medicines were started after the onset date." : "Enter the onset date first."}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {startedAfter.map((m) => <CheckboxField key={m.id} id={`worse-${m.id}`} label={`Worsened after ${m.name} was started (${fmtDate(m.startDate)})`} value={m.id} {...register("worsenedAfterDrugIds")} />)}
          </div>
        )}
      </Section>

      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {flow ? "Save and run investigation" : adrId ? "Save changes" : "Record reaction"}
      </Button>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { CheckboxField, Section, SelectField, TextareaField } from "@/components/form/fields";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { patientCreateSchema, patientSchema, SEXES, type PatientInput } from "@/lib/validation/clinical";
import { createPatient, updatePatient } from "./actions";
import { emptyPanel, LabPanelFields, type ProfileForm } from "./lab-panel";

const randomId = () => `PT-${Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

export const emptyPatient = (): PatientInput => ({
  pseudoId: "", ageYears: "", sex: "FEMALE", weightKg: "", heightCm: "", egfrOverride: "", egfrOverrideReason: "", conditions: [], allergies: [],
});

type Props =
  | { mode: "create"; flow: boolean }
  | { mode: "edit"; flow: boolean; patientId: string; initial: PatientInput; calculatedEgfr?: { value: number; date: string } };

export function PatientForm(props: Props) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const form = useForm<ProfileForm>({
    resolver: zodResolver(props.mode === "create" ? patientCreateSchema : z.object({ patient: patientSchema })) as never,
    defaultValues: props.mode === "create" ? { patient: emptyPatient(), labs: emptyPanel() } : { patient: props.initial },
  });
  const { register, control, setValue, formState: { errors } } = form;
  const pe = errors.patient;
  const conditions = useFieldArray({ control, name: "patient.conditions" });
  const allergies = useFieldArray({ control, name: "patient.allergies" });
  const [override, setOverride] = useState(props.mode === "edit" && props.initial.egfrOverride !== "");

  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      setError(undefined);
      const v = form.getValues();
      const r = props.mode === "create" ? await createPatient({ patient: v.patient!, labs: v.labs }, props.flow) : await updatePatient(props.patientId, v.patient!, props.flow);
      if (r && !r.ok) setError(r.error);
    }),
  );

  const [ageRaw, weightRaw, sex] = useWatch({ control, name: ["patient.ageYears", "patient.weightKg", "patient.sex"] });
  const age = Number(ageRaw);
  const weight = Number(weightRaw);
  const demographics = { ageYears: ageRaw !== "" && Number.isFinite(age) ? age : undefined, sex, weightKg: weight > 0 ? weight : undefined };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}

      <Section title="Patient" description="Pseudonymous only. Do not enter names, initials, dates of birth, addresses, phone or hospital numbers.">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <TextField id="pseudoId" label="Patient ID (pseudonymous)" autoCapitalize="characters" error={pe?.pseudoId?.message} description="Letters, digits and hyphens, e.g. PT-4F2A91" {...register("patient.pseudoId")} />
          <Button type="button" variant="outline" className="sm:mb-6" onClick={() => setValue("patient.pseudoId", randomId(), { shouldValidate: true })}>
            <RefreshCw aria-hidden /> Generate ID
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField id="ageYears" label="Age (years)" inputMode="numeric" error={pe?.ageYears?.message} {...register("patient.ageYears")} />
          <SelectField id="sex" label="Sex" options={SEXES} error={pe?.sex?.message} {...register("patient.sex")} />
          <TextField id="weightKg" label="Weight (kg)" inputMode="decimal" error={pe?.weightKg?.message} {...register("patient.weightKg")} />
          <TextField id="heightCm" label="Height (cm)" inputMode="decimal" error={pe?.heightCm?.message} {...register("patient.heightCm")} />
        </div>
      </Section>

      <Section
        title="Medical conditions"
        actions={<Button type="button" variant="outline" size="sm" onClick={() => conditions.append({ name: "", onsetDate: "", active: true })}><Plus aria-hidden /> Add condition</Button>}
      >
        {conditions.fields.length === 0 && <p className="text-sm text-muted-foreground">No conditions recorded.</p>}
        {conditions.fields.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Condition ${i + 1}`} className="grid gap-3 sm:grid-cols-[2fr_1fr_auto_auto] sm:items-end">
            <TextField id={`cond-${i}-name`} label="Condition" error={pe?.conditions?.[i]?.name?.message} {...register(`patient.conditions.${i}.name`)} />
            <TextField id={`cond-${i}-onset`} label="Onset (optional)" type="date" error={pe?.conditions?.[i]?.onsetDate?.message} {...register(`patient.conditions.${i}.onsetDate`)} />
            <CheckboxField id={`cond-${i}-active`} label="Active" className="sm:mb-2" {...register(`patient.conditions.${i}.active`)} />
            <Button type="button" variant="ghost" size="sm" onClick={() => conditions.remove(i)} aria-label={`Remove condition ${i + 1}`}><Trash2 aria-hidden /></Button>
          </div>
        ))}
      </Section>

      <Section
        title="Allergies and intolerances"
        actions={<Button type="button" variant="outline" size="sm" onClick={() => allergies.append({ allergen: "", reactionType: "" })}><Plus aria-hidden /> Add allergy</Button>}
      >
        {allergies.fields.length === 0 && <p className="text-sm text-muted-foreground">No known allergies recorded.</p>}
        {allergies.fields.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Allergy ${i + 1}`} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <TextField id={`allergy-${i}-allergen`} label="Allergen / medicine" error={pe?.allergies?.[i]?.allergen?.message} {...register(`patient.allergies.${i}.allergen`)} />
            <TextField id={`allergy-${i}-type`} label="Reaction" error={pe?.allergies?.[i]?.reactionType?.message} {...register(`patient.allergies.${i}.reactionType`)} />
            <Button type="button" variant="ghost" size="sm" onClick={() => allergies.remove(i)} aria-label={`Remove allergy ${i + 1}`}><Trash2 aria-hidden /></Button>
          </div>
        ))}
      </Section>

      {props.mode === "create" && (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-primary">Baseline laboratory results <span className="text-sm font-normal text-muted-foreground">(optional)</span></h2>
          <LabPanelFields form={form} demographics={demographics} />
        </div>
      )}

      <Section title="eGFR override" description="Only when the calculated value is unsuitable (e.g. extremes of muscle mass, a measured GFR). The override is used in all assessments and recorded in the audit log.">
        {props.mode === "edit" && (
          <p className="text-sm">
            Calculated eGFR: <strong>{props.calculatedEgfr ? `${Math.round(props.calculatedEgfr.value)} mL/min/1.73 m²` : "not available"}</strong>
            {props.calculatedEgfr && <span className="text-muted-foreground"> (CKD-EPI 2021, creatinine of {props.calculatedEgfr.date})</span>}
          </p>
        )}
        <CheckboxField
          id="egfr-override-toggle"
          label="Override the calculated eGFR"
          checked={override}
          onChange={(e) => {
            setOverride(e.target.checked);
            if (!e.target.checked) { setValue("patient.egfrOverride", ""); setValue("patient.egfrOverrideReason", ""); }
          }}
        />
        {override && (
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <TextField id="egfrOverride" label="eGFR (mL/min/1.73 m²)" inputMode="decimal" error={pe?.egfrOverride?.message} {...register("patient.egfrOverride")} />
            <TextareaField id="egfrOverrideReason" label="Reason" rows={2} error={pe?.egfrOverrideReason?.message} {...register("patient.egfrOverrideReason")} />
          </div>
        )}
      </Section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {props.flow ? "Save and continue to medications" : props.mode === "create" ? "Register patient" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

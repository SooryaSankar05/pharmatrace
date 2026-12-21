"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { Section, selectClass } from "@/components/form/fields";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ckdEpi2021, cockcroftGault, creatinineToMgDl, KDIGO_LABELS, kdigoStage } from "@/lib/clinical/renal";
import { LFTS, OTHER_LAB_CODES, labPanelSchema, type LabPanelInput, type PatientInput } from "@/lib/validation/clinical";
import { addLabPanel } from "./actions";

export type ProfileForm = { patient?: PatientInput; labs?: LabPanelInput };

export const emptyPanel = (): LabPanelInput => ({
  takenAt: new Date().toISOString().slice(0, 10),
  creatinine: { value: "", unit: "µmol/L" },
  lfts: Object.fromEntries(LFTS.map((l) => [l.code, { value: "", refLow: "", refHigh: "" }])) as LabPanelInput["lfts"],
  other: [],
});

type ErrMap = { message?: string } | undefined;
const errAt = (errors: unknown, path: (string | number)[]): string | undefined =>
  (path.reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string | number, unknown>)[k] : undefined), errors) as ErrMap)?.message;

/** Creatinine (with unit toggle and live eGFR/CrCl), LFTs and free lab rows. */
export function LabPanelFields({ form, demographics }: { form: UseFormReturn<ProfileForm>; demographics: { ageYears?: number; sex?: string; weightKg?: number } }) {
  const { register, setValue, control, formState: { errors } } = form;
  const others = useFieldArray({ control, name: "labs.other" });
  const lab = (p: (string | number)[]) => errAt(errors, ["labs", ...p]);

  const unit = useWatch({ control, name: "labs.creatinine.unit" }) ?? "µmol/L";
  const raw = useWatch({ control, name: "labs.creatinine.value" }) ?? "";
  const switchUnit = (next: "µmol/L" | "mg/dL") => {
    if (next === unit) return;
    const v = Number(raw);
    if (raw !== "" && Number.isFinite(v)) setValue("labs.creatinine.value", next === "mg/dL" ? (v / 88.4).toFixed(2) : String(Math.round(v * 88.4)), { shouldValidate: true });
    setValue("labs.creatinine.unit", next, { shouldValidate: true });
  };

  const { ageYears, sex, weightKg } = demographics;
  const mgDl = raw !== "" && Number.isFinite(Number(raw)) && Number(raw) > 0 ? creatinineToMgDl(Number(raw), unit) : undefined;
  const egfr = mgDl && ageYears != null && ageYears >= 18 && (sex === "MALE" || sex === "FEMALE") ? ckdEpi2021(mgDl, ageYears, sex) : undefined;
  const crcl = mgDl && ageYears != null && weightKg && (sex === "MALE" || sex === "FEMALE") ? cockcroftGault(mgDl, ageYears, weightKg, sex) : undefined;

  return (
    <div className="space-y-6">
      <TextField id="labs-takenAt" label="Date samples taken" type="date" className="max-w-xs" error={lab(["takenAt"])} {...register("labs.takenAt")} />

      <Section title="Renal function" description="Enter creatinine in either unit; eGFR (CKD-EPI 2021, race-free) and Cockcroft-Gault CrCl are calculated automatically.">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <TextField id="labs-creatinine" label={`Serum creatinine (${unit})`} inputMode="decimal" error={lab(["creatinine", "value"])} {...register("labs.creatinine.value")} />
          <div role="radiogroup" aria-label="Creatinine unit" className="inline-flex h-8 overflow-hidden rounded-lg border">
            {(["µmol/L", "mg/dL"] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => switchUnit(u)}
                className={`px-3 text-sm font-medium ${unit === u ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <dl className="grid gap-3 rounded-lg bg-muted/60 p-3 text-sm sm:grid-cols-2" aria-live="polite">
          <div>
            <dt className="text-muted-foreground">eGFR (CKD-EPI 2021)</dt>
            <dd className="font-semibold">
              {egfr ? <>{Math.round(egfr)} mL/min/1.73 m² · {kdigoStage(egfr)} <span className="font-normal text-muted-foreground">({KDIGO_LABELS[kdigoStage(egfr)]})</span></> : ageYears != null && ageYears < 18 ? "Adults only" : "Enter creatinine, age and sex"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">CrCl (Cockcroft-Gault, actual body weight)</dt>
            <dd className="font-semibold">{crcl ? `${Math.round(crcl.value)} mL/min` : "Needs creatinine, age, sex and weight"}</dd>
          </div>
        </dl>
      </Section>

      <Section title="Liver function" description="Use the reporting laboratory's reference limits – they are needed for the R ratio and Hy's law pattern.">
        <div className="hidden grid-cols-[minmax(8rem,1fr)_repeat(3,minmax(0,1fr))] gap-3 text-xs font-medium text-muted-foreground sm:grid" aria-hidden>
          <span>Test</span><span>Result</span><span>Lower limit</span><span>Upper limit</span>
        </div>
        {LFTS.map((t) => (
          <div key={t.code} role="group" aria-label={t.name} className="grid grid-cols-3 items-start gap-3 sm:grid-cols-[minmax(8rem,1fr)_repeat(3,minmax(0,1fr))]">
            <p className="col-span-3 pt-1.5 text-sm font-medium sm:col-span-1">{t.name} <span className="text-muted-foreground">({t.unit})</span></p>
            {(["value", "refLow", "refHigh"] as const).map((f) => (
              <TextField
                key={f}
                id={`labs-${t.code}-${f}`}
                label={`${t.name} ${f === "value" ? "result" : f === "refLow" ? "lower limit" : "upper limit"}`}
                className="[&_label]:sr-only sm:[&_label]:sr-only"
                inputMode="decimal"
                placeholder={f === "value" ? "Result" : f === "refLow" ? "Low" : "High"}
                error={lab(["lfts", t.code, f])}
                {...register(`labs.lfts.${t.code}.${f}`)}
              />
            ))}
          </div>
        ))}
      </Section>

      <Section
        title="Other results"
        description="CK, potassium, drug levels and any other relevant tests."
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => others.append({ code: "", name: "", value: "", unit: "", refLow: "", refHigh: "" })}>
            <Plus aria-hidden /> Add result
          </Button>
        }
      >
        {others.fields.length === 0 && <p className="text-sm text-muted-foreground">No other results added.</p>}
        {others.fields.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Other result ${i + 1}`} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6 sm:items-end">
            <div className="grid gap-1 sm:col-span-2">
              <label htmlFor={`other-${i}-code`} className="text-sm font-medium">Test</label>
              <select
                id={`other-${i}-code`}
                className={selectClass}
                {...register(`labs.other.${i}.code`, {
                  onChange: (e) => {
                    const known = OTHER_LAB_CODES.find((c) => c.code === e.target.value);
                    if (known) {
                      setValue(`labs.other.${i}.name`, known.name);
                      setValue(`labs.other.${i}.unit`, known.unit);
                    }
                  },
                })}
              >
                <option value="">Other (free text)</option>
                {OTHER_LAB_CODES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </div>
            <TextField id={`other-${i}-name`} label="Name" className="sm:col-span-2" error={lab(["other", i, "name"])} {...register(`labs.other.${i}.name`)} />
            <TextField id={`other-${i}-value`} label="Result" inputMode="decimal" error={lab(["other", i, "value"])} {...register(`labs.other.${i}.value`)} />
            <TextField id={`other-${i}-unit`} label="Unit" error={lab(["other", i, "unit"])} {...register(`labs.other.${i}.unit`)} />
            <TextField id={`other-${i}-low`} label="Lower limit" inputMode="decimal" className="sm:col-span-2" error={lab(["other", i, "refLow"])} {...register(`labs.other.${i}.refLow`)} />
            <TextField id={`other-${i}-high`} label="Upper limit" inputMode="decimal" className="sm:col-span-2" error={lab(["other", i, "refHigh"])} {...register(`labs.other.${i}.refHigh`)} />
            <Button type="button" variant="ghost" size="sm" className="sm:col-span-2 sm:justify-self-end" onClick={() => others.remove(i)} aria-label={`Remove other result ${i + 1}`}>
              <Trash2 aria-hidden /> Remove
            </Button>
          </div>
        ))}
      </Section>
    </div>
  );
}

const labsOnly = z.object({ labs: labPanelSchema });

/** Standalone "add results" form for an existing patient. */
export function AddLabsForm({ patientId, demographics }: { patientId: string; demographics: { ageYears: number; sex: string; weightKg?: number } }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const form = useForm<ProfileForm>({ resolver: zodResolver(labsOnly) as never, defaultValues: { labs: emptyPanel() } });
  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      setError(undefined);
      const r = await addLabPanel(patientId, form.getValues("labs")!);
      if (r && !r.ok) setError(r.error);
    }),
  );
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      <LabPanelFields form={form} demographics={demographics} />
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" aria-hidden />} Save results</Button>
    </form>
  );
}

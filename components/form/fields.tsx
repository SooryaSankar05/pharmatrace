import type { ComponentProps, ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const describedBy = (id: string, description?: ReactNode, error?: string) =>
  [description && `${id}-desc`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export const selectClass =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:opacity-50";

type SelectProps = ComponentProps<"select"> & { id: string; label: string; error?: string; description?: ReactNode; options: readonly { value: string; label: string }[]; placeholder?: string };

/** Native select: fully keyboard/screen-reader accessible, works with react-hook-form register(). */
export function SelectField({ id, label, error, description, options, placeholder, className, ...select }: SelectProps) {
  return (
    <Field data-invalid={!!error || undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select id={id} aria-invalid={!!error || undefined} aria-describedby={describedBy(id, description, error)} className={selectClass} {...select}>
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {description && <FieldDescription id={`${id}-desc`}>{description}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

type TextareaProps = ComponentProps<typeof Textarea> & { id: string; label: string; error?: string; description?: ReactNode };

export function TextareaField({ id, label, error, description, className, ...rest }: TextareaProps) {
  return (
    <Field data-invalid={!!error || undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} aria-invalid={!!error || undefined} aria-describedby={describedBy(id, description, error)} {...rest} />
      {description && <FieldDescription id={`${id}-desc`}>{description}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

/** Native checkbox + label; larger hit area than the Radix one and register()-compatible. */
export function CheckboxField({ id, label, description, className, ...input }: ComponentProps<"input"> & { id: string; label: ReactNode; description?: ReactNode }) {
  return (
    <div className={cn("flex items-start gap-2", className)}>
      <input id={id} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--brand-navy)]" aria-describedby={description ? `${id}-desc` : undefined} {...input} />
      <div className="grid gap-0.5">
        <label htmlFor={id} className="text-sm font-medium leading-snug">{label}</label>
        {description && <p id={`${id}-desc`} className="text-xs text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

/** Groups related inputs under a visible legend (fieldset for screen readers). */
export function Section({ title, description, children, className, actions }: { title: string; description?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <fieldset className={cn("min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <legend className="text-base font-semibold text-primary">{title}</legend>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </fieldset>
  );
}

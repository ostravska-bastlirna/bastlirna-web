"use client";

import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { cn } from "@/lib/utils";
import { errorClass, fieldClass, hintClass, labelClass } from "./field-styles";

type FieldMetaProps = {
  id: string;
  hint?: string;
  error?: string;
};

export const describedBy = ({ id, hint, error }: FieldMetaProps) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

const FieldMeta = ({ id, hint, error }: FieldMetaProps) => (
  <>
    {hint && <p id={`${id}-hint`} className={hintClass}>{hint}</p>}
    {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
  </>
);

const LabelText = ({ label, required, requiredLabel, optionalLabel }: { label: string; required?: boolean; requiredLabel: string; optionalLabel?: string }) => (
  <>
    {label}
    {required && <span className="ml-2 text-xs text-amber">({requiredLabel})</span>}
    {!required && optionalLabel && <span className="ml-2 text-xs text-muted">({optionalLabel})</span>}
  </>
);

type TextFieldProps = FieldMetaProps & {
  label: string;
  registration: UseFormRegisterReturn;
  required?: boolean;
  requiredLabel: string;
  /** Shown next to the label of an optional field. */
  optionalLabel?: string;
  type?: "text" | "email" | "number";
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "email";
  multiline?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
};

export const TextField = ({ id, label, hint, error, registration, required, requiredLabel, optionalLabel, type = "text", autoComplete, inputMode, multiline, placeholder, maxLength, className }: TextFieldProps) => {
  const common = { id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy({ id, hint, error }), "aria-required": required || undefined, placeholder, maxLength, ...registration };
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <label htmlFor={id} className={labelClass}><LabelText label={label} required={required} requiredLabel={requiredLabel} optionalLabel={optionalLabel} /></label>
      {multiline ? <textarea rows={4} className={cn(fieldClass, "min-h-28 resize-y")} {...common} /> : <input type={type} autoComplete={autoComplete} inputMode={inputMode} className={fieldClass} {...common} />}
      <FieldMeta id={id} hint={hint} error={error} />
    </div>
  );
};

type FormSectionProps = {
  index: number;
  title: string;
  children: ReactNode;
};

export const formSectionId = (index: number) => `formular-${index}`;

export const FormSection = ({ index, title, children }: FormSectionProps) => (
  <section id={formSectionId(index)} aria-labelledby={`sekce-${index}`} className="grid scroll-mt-8 gap-8 border-t border-primary/30 pt-10">
    <h3 id={`sekce-${index}`} className="text-xl leading-tight sm:text-2xl">{title}</h3>
    {children}
  </section>
);

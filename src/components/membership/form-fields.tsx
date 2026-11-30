"use client";

import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { cn } from "@/lib/utils";
import { checkboxClass, choiceClass, errorClass, fieldClass, hintClass, labelClass } from "./field-styles";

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

const LabelText = ({ label, required, requiredLabel }: { label: string; required?: boolean; requiredLabel: string }) => (
  <>
    {label}
    {required && <span className="ml-2 text-xs text-amber">({requiredLabel})</span>}
  </>
);

type TextFieldProps = FieldMetaProps & {
  label: string;
  registration: UseFormRegisterReturn;
  required?: boolean;
  requiredLabel: string;
  type?: "text" | "email" | "number";
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "email";
  multiline?: boolean;
  maxLength?: number;
  className?: string;
};

export const TextField = ({ id, label, hint, error, registration, required, requiredLabel, type = "text", autoComplete, inputMode, multiline, maxLength, className }: TextFieldProps) => {
  const common = { id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy({ id, hint, error }), "aria-required": required || undefined, maxLength, ...registration };
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <label htmlFor={id} className={labelClass}><LabelText label={label} required={required} requiredLabel={requiredLabel} /></label>
      {multiline ? <textarea rows={4} className={cn(fieldClass, "min-h-28 resize-y")} {...common} /> : <input type={type} autoComplete={autoComplete} inputMode={inputMode} className={fieldClass} {...common} />}
      <FieldMeta id={id} hint={hint} error={error} />
    </div>
  );
};

type ChoiceGroupProps = FieldMetaProps & {
  legend: string;
  type: "checkbox" | "radio";
  registration: UseFormRegisterReturn;
  options: readonly { value: string; label: string }[];
  required?: boolean;
  requiredLabel: string;
  columns?: boolean;
  children?: ReactNode;
};

/** A fieldset of checkboxes or radios that keeps the legend, hint and error wired for screen readers. */
export const ChoiceGroup = ({ id, legend, hint, error, type, registration, options, required, requiredLabel, columns = true, children }: ChoiceGroupProps) => (
  <fieldset className="grid gap-3" aria-describedby={describedBy({ id, hint, error })} aria-invalid={error ? true : undefined}>
    <legend className={cn(labelClass, "mb-1")}><LabelText label={legend} required={required} requiredLabel={requiredLabel} /></legend>
    {hint && <p id={`${id}-hint`} className={hintClass}>{hint}</p>}
    <div className={cn("grid gap-2", columns && "sm:grid-cols-2")}>
      {options.map((option) => (
        <label key={option.value} className={choiceClass}>
          <input type={type} value={option.value} className={checkboxClass} {...registration} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
    {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
    {children}
  </fieldset>
);

type FormSectionProps = {
  index: number;
  title: string;
  children: ReactNode;
};

export const formSectionId = (index: number) => `formular-${index}`;

export const FormSection = ({ index, title, children }: FormSectionProps) => (
  <section id={formSectionId(index)} aria-labelledby={`sekce-${index}`} className="grid scroll-mt-8 gap-8 border-t border-primary/30 pt-10">
    <h3 id={`sekce-${index}`} className="text-xl leading-tight sm:text-2xl"><span aria-hidden="true" className="mr-3 text-sm text-primary">[{String(index).padStart(2, "0")}]</span>{title}</h3>
    {children}
  </section>
);

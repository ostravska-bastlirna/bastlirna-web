"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, type FieldError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { emptyMembershipInput, membershipSchema, type MembershipInput, type MembershipRegistration } from "@/lib/membership/schema";
import type { MembershipApiResponse } from "@/lib/membership/api-types";
import { FormSection, TextField } from "./form-fields";
import { SuccessBanner } from "./success-banner";
import { Turnstile } from "./turnstile";

export type RegistrationStatus = "live" | "disabled";

type MembershipFormProps = {
  status: RegistrationStatus;
  turnstileSiteKey?: string;
  privacyHref: string;
};

type SubmitState = { kind: "idle" } | { kind: "submitting" } | { kind: "success" } | { kind: "error"; messageKey: string };

const SUBMISSION_KEY = "bastlirna-membership-submission";

// One submission ID per registration attempt; kept across retries and reloads so a retry after a network
// error is recognised by the server as the same registration. Cleared only after confirmed success.
const loadSubmissionId = () => {
  try {
    const stored = window.sessionStorage.getItem(SUBMISSION_KEY);
    if (stored && /^[0-9a-f-]{36}$/i.test(stored)) return stored;
    const created = crypto.randomUUID();
    window.sessionStorage.setItem(SUBMISSION_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
};

const ERROR_KEYS: Record<string, string> = {
  validation: "summary",
  verification: "verification",
  disabled: "disabled",
  rate_limited: "rateLimited",
};

export const MembershipForm = ({ status, turnstileSiteKey, privacyHref }: MembershipFormProps) => {
  const t = useTranslations("membershipForm");
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: "idle" });
  const [turnstileReset, setTurnstileReset] = useState(0);
  const inFlight = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const { register, handleSubmit, setValue, setError, getValues, formState: { errors } } = useForm<MembershipInput, unknown, MembershipRegistration>({
    resolver: zodResolver(membershipSchema),
    defaultValues: emptyMembershipInput("00000000-0000-4000-8000-000000000000"),
    mode: "onTouched",
  });

  useEffect(() => setValue("submissionId", loadSubmissionId()), [setValue]);

  const needsTurnstile = status === "live" && Boolean(turnstileSiteKey);
  const onToken = useCallback((token: string) => setValue("turnstileToken", token), [setValue]);

  // Option keys come from the shared schema, so their message keys are built at runtime.
  const dynamicT = t as unknown as (key: string) => string;
  const errorText = (error?: FieldError | { message?: string }) => {
    if (!error?.message) return undefined;
    const key = `errors.${error.message}`;
    return t.has(key) ? dynamicT(key) : t("errors.invalid");
  };

  const showError = (messageKey: string, moveFocus = true) => {
    setSubmitState({ kind: "error", messageKey });
    if (moveFocus) requestAnimationFrame(() => alertRef.current?.focus());
  };

  const onValid = async (data: MembershipRegistration) => {
    if (inFlight.current || status === "disabled") return;
    if (needsTurnstile && !data.turnstileToken) return showError("turnstile");
    inFlight.current = true;
    setSubmitState({ kind: "submitting" });
    try {
      const response = await fetch("/api/membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Send the raw input; the server validates it again with the same schema.
        body: JSON.stringify(getValues()),
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = (await response.json().catch(() => undefined)) as MembershipApiResponse | undefined;
      if (response.ok && result?.ok) {
        try { window.sessionStorage.removeItem(SUBMISSION_KEY); } catch { /* storage unavailable */ }
        setSubmitState({ kind: "success" });
        return;
      }
      const code = result && !result.ok ? result.error.code : "unavailable";
      if (result && !result.ok && result.error.fields) {
        for (const [name, message] of Object.entries(result.error.fields)) setError(name as keyof MembershipInput, { type: "server", message });
      }
      setTurnstileReset((value) => value + 1);
      showError(ERROR_KEYS[code] ?? "unavailable");
    } catch {
      setTurnstileReset((value) => value + 1);
      showError("network");
    } finally {
      inFlight.current = false;
    }
  };

  // React Hook Form already focuses the first invalid field; keep focus there.
  const onInvalid = () => showError("summary", false);

  if (submitState.kind === "success") return <SuccessBanner />;

  const submitting = submitState.kind === "submitting";
  const required = t("required");

  return (
    <form noValidate onSubmit={(event) => handleSubmit(onValid, onInvalid)(event)} className="grid gap-12" aria-describedby="registrace-uvod" aria-busy={submitting}>
      <div className="grid gap-4">
        <h2 id="registrace" className="text-3xl leading-tight tracking-[-.05em] sm:text-4xl">{t("title")}</h2>
        <p id="registrace-uvod" className="max-w-[62ch] text-sm leading-7 text-foreground sm:text-base">{t("intro")}</p>
        <p className="max-w-[62ch] text-xs leading-6 text-muted sm:text-sm">{t("notOnlyTech")}</p>        {status === "disabled" && <p className="border-l-2 border-amber pl-4 text-sm leading-6 text-amber">{t("disabled")}</p>}
      </div>

      {/* Honeypot: hidden from people and assistive tech, bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">{t("fields.website")}</label>
        <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <FormSection index={1} title={t("sections.basics")}>
        <div className="grid gap-6 md:grid-cols-2">
          <TextField id="name" label={t("fields.name")} required requiredLabel={required} autoComplete="nickname" maxLength={80} registration={register("name")} error={errorText(errors.name)} />
          <TextField id="email" type="email" label={t("fields.email")} required requiredLabel={required} autoComplete="email" inputMode="email" maxLength={254} registration={register("email")} error={errorText(errors.email)} />
          <TextField id="discordUsername" label={t("fields.discordUsername")} required requiredLabel={required} autoComplete="off" maxLength={40} hint={t("fields.discordUsernameHint")} registration={register("discordUsername")} error={errorText(errors.discordUsername)} />
        </div>
        <TextField id="note" label={t("fields.note")} optionalLabel={t("optional")} requiredLabel={required} placeholder={t("fields.notePlaceholder")} multiline maxLength={2000} registration={register("note")} error={errorText(errors.note)} />
      </FormSection>

      <div className="grid gap-8">
        <div className="border-l-2 border-primary/40 pl-4">
          <p className="text-xs leading-6 text-muted">{t("fields.privacy")}</p>
          <a href={privacyHref} className="mt-2 inline-block border-b border-primary/60 text-xs text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{t("fields.privacyLink")}</a>
        </div>
        {needsTurnstile && turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetSignal={turnstileReset} onToken={onToken} />}
        <div ref={alertRef} tabIndex={-1} role="alert" aria-live="assertive" className="focus:outline-none">
          {submitState.kind === "error" && <p className="border-l-2 border-amber pl-4 text-sm leading-6 text-amber">{dynamicT(`errors.${submitState.messageKey}`)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Button type="submit" disabled={submitting || status === "disabled"} aria-disabled={submitting || status === "disabled"}>{submitting ? t("submitting") : t("submit")}</Button>
          {submitting && <span className="text-xs text-primary" aria-hidden="true">[....]</span>}
        </div>
      </div>
    </form>
  );
};

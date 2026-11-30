"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch, type FieldError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  CONTRIBUTION_CONDITIONS, EQUIPMENT_OFFER, emptyMembershipInput,
  INVOLVEMENT_AREAS, membershipSchema, MONTHLY_CONTRIBUTIONS, SKILLS, TIME_COMMITMENTS,
  type MembershipInput, type MembershipRegistration,
} from "@/lib/membership/schema";
import type { MembershipApiResponse } from "@/lib/membership/api-types";
import { ChoiceGroup, FormSection, formSectionId, TextField } from "./form-fields";
import { checkboxClass, errorClass, hintClass } from "./field-styles";
import { FormOutline } from "./form-outline";
import { SuccessBanner } from "./success-banner";
import { Turnstile } from "./turnstile";

export type RegistrationStatus = "live" | "mock" | "disabled";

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

const SECTION_KEYS = ["basics", "areas", "finance", "equipment", "time", "projects", "confirm"] as const;

const ERROR_KEYS: Record<string, string> = {
  validation: "summary",
  verification: "verification",
  disabled: "disabled",
  rate_limited: "rateLimited",
  unauthorized: "unauthorized",
};

export const MembershipForm = ({ status, turnstileSiteKey, privacyHref }: MembershipFormProps) => {
  const t = useTranslations("membershipForm");
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: "idle" });
  const [turnstileReset, setTurnstileReset] = useState(0);
  const inFlight = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const { register, control, handleSubmit, setValue, setError, getValues, formState: { errors } } = useForm<MembershipInput, unknown, MembershipRegistration>({
    resolver: zodResolver(membershipSchema),
    defaultValues: emptyMembershipInput("00000000-0000-4000-8000-000000000000"),
    mode: "onTouched",
  });

  useEffect(() => setValue("submissionId", loadSubmissionId()), [setValue]);

  const [areas, monthly, conditions, equipmentOffer, skills] = useWatch({ control, name: ["areas", "monthlyContribution", "contributionConditions", "equipmentOffer", "skills"] });

  const needsTurnstile = status === "live" && Boolean(turnstileSiteKey);
  const onToken = useCallback((token: string) => setValue("turnstileToken", token), [setValue]);

  // Option keys come from the shared schema, so their message keys are built at runtime.
  const dynamicT = t as unknown as (key: string) => string;
  const errorText = (error?: FieldError | { message?: string }) => {
    if (!error?.message) return undefined;
    const key = `errors.${error.message}`;
    return t.has(key) ? dynamicT(key) : t("errors.invalid");
  };

  const options = <T extends string>(group: string, values: readonly T[]) => values.map((value) => ({ value, label: dynamicT(`options.${group}.${value}`) }));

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

  const outlineSections = useMemo(() => SECTION_KEYS.map((key, i) => ({ id: formSectionId(i + 1), title: t(`sections.${key}`) })), [t]);

  if (submitState.kind === "success") return <SuccessBanner />;

  const submitting = submitState.kind === "submitting";
  const required = t("required");

  return (
    <div className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
      <aside className="hidden lg:block">
        <FormOutline label={t("outline.label")} title={t("outline.title")} sections={outlineSections} />
      </aside>
      <form noValidate onSubmit={(event) => handleSubmit(onValid, onInvalid)(event)} className="grid gap-12" aria-describedby="registrace-uvod" aria-busy={submitting}>
        <div className="grid gap-4">
          <h2 id="registrace" className="text-3xl leading-tight tracking-[-.05em] sm:text-4xl">{t("title")}</h2>
          <p id="registrace-uvod" className="max-w-[62ch] text-sm leading-7 text-foreground sm:text-base">{t("intro")}</p>
          {status === "disabled" && <p className="border-l-2 border-amber pl-4 text-sm leading-6 text-amber">{t("disabled")}</p>}
          {status === "mock" && <p className="border-l-2 border-amber pl-4 text-sm leading-6 text-amber">{t("mock")}</p>}
        </div>

        {/* Honeypot: hidden from people and assistive tech, bots tend to fill it. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="website">{t("fields.website")}</label>
          <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
        </div>

        <FormSection index={1} title={t("sections.basics")}>
          <div className="grid gap-6 md:grid-cols-2">
            <TextField id="name" label={t("fields.name")} required requiredLabel={required} autoComplete="nickname" maxLength={80} registration={register("name")} error={errorText(errors.name)} />
            <TextField id="email" type="email" label={t("fields.email")} required requiredLabel={required} autoComplete="email" inputMode="email" maxLength={254} hint={t("fields.emailHint")} registration={register("email")} error={errorText(errors.email)} />
            <TextField id="discordUsername" label={t("fields.discordUsername")} required requiredLabel={required} autoComplete="off" maxLength={40} hint={t("fields.discordUsernameHint")} registration={register("discordUsername")} error={errorText(errors.discordUsername)} />
          </div>
        </FormSection>

        <FormSection index={2} title={t("sections.areas")}>
          <ChoiceGroup id="areas" type="checkbox" legend={t("fields.areas")} hint={t("fields.areasHint")} required requiredLabel={required} options={options("areas", INVOLVEMENT_AREAS)} registration={register("areas")} error={errorText(errors.areas)}>
            {areas?.includes("other") && <TextField id="areasOther" label={t("fields.areasOther")} required requiredLabel={required} multiline maxLength={500} registration={register("areasOther")} error={errorText(errors.areasOther)} />}
          </ChoiceGroup>
        </FormSection>

        <FormSection index={3} title={t("sections.finance")}>
          <p className={hintClass}>{t("fields.financeHint")}</p>
          <ChoiceGroup id="monthlyContribution" type="radio" legend={t("fields.monthlyContribution")} requiredLabel={required} options={options("monthly", MONTHLY_CONTRIBUTIONS)} registration={register("monthlyContribution")} error={errorText(errors.monthlyContribution)}>
            {monthly === "custom" && <TextField id="monthlyCustomAmount" type="number" inputMode="numeric" label={t("fields.monthlyCustomAmount")} required requiredLabel={required} registration={register("monthlyCustomAmount")} error={errorText(errors.monthlyCustomAmount)} className="max-w-xs" />}
          </ChoiceGroup>
          <ChoiceGroup id="contributionConditions" type="checkbox" legend={t("fields.contributionConditions")} requiredLabel={required} options={options("conditions", CONTRIBUTION_CONDITIONS)} registration={register("contributionConditions")} error={errorText(errors.contributionConditions)}>
              {conditions?.includes("other") && <TextField id="contributionConditionsOther" label={t("fields.contributionConditionsOther")} required requiredLabel={required} multiline maxLength={500} registration={register("contributionConditionsOther")} error={errorText(errors.contributionConditionsOther)} />}
          </ChoiceGroup>
          <TextField id="oneTimeContribution" type="number" inputMode="numeric" label={t("fields.oneTimeContribution")} hint={t("fields.oneTimeContributionHint")} requiredLabel={required} registration={register("oneTimeContribution")} error={errorText(errors.oneTimeContribution)} className="max-w-md" />
        </FormSection>

        <FormSection index={4} title={t("sections.equipment")}>
          <ChoiceGroup id="equipmentOffer" type="radio" legend={t("fields.equipmentOffer")} requiredLabel={required} columns={false} options={options("equipmentOffer", EQUIPMENT_OFFER)} registration={register("equipmentOffer")} error={errorText(errors.equipmentOffer)} />
          {equipmentOffer === "yes" && <TextField id="equipmentDetails" label={t("fields.equipmentDetails")} hint={t("fields.equipmentHint")} required requiredLabel={required} multiline maxLength={2000} registration={register("equipmentDetails")} error={errorText(errors.equipmentDetails)} />}
        </FormSection>

        <FormSection index={5} title={t("sections.time")}>
          <ChoiceGroup id="timeCommitment" type="radio" legend={t("fields.timeCommitment")} requiredLabel={required} options={options("time", TIME_COMMITMENTS)} registration={register("timeCommitment")} error={errorText(errors.timeCommitment)} />
          <ChoiceGroup id="skills" type="checkbox" legend={t("fields.skills")} requiredLabel={required} options={options("skills", SKILLS)} registration={register("skills")} error={errorText(errors.skills)}>
            {skills?.includes("other") && <TextField id="skillsOther" label={t("fields.skillsOther")} requiredLabel={required} maxLength={500} registration={register("skillsOther")} error={errorText(errors.skillsOther)} />}
          </ChoiceGroup>
          <TextField id="experience" label={t("fields.experience")} requiredLabel={required} multiline maxLength={2000} registration={register("experience")} error={errorText(errors.experience)} />
        </FormSection>

        <FormSection index={6} title={t("sections.projects")}>
          <div className="grid gap-6 md:grid-cols-2">
            <TextField id="projectsInterest" label={t("fields.projectsInterest")} requiredLabel={required} multiline maxLength={2000} registration={register("projectsInterest")} error={errorText(errors.projectsInterest)} />
            <TextField id="projectIdea" label={t("fields.projectIdea")} requiredLabel={required} multiline maxLength={2000} registration={register("projectIdea")} error={errorText(errors.projectIdea)} />
            <TextField id="partnerContacts" label={t("fields.partnerContacts")} requiredLabel={required} multiline maxLength={2000} registration={register("partnerContacts")} error={errorText(errors.partnerContacts)} />
            <TextField id="otherContribution" label={t("fields.otherContribution")} requiredLabel={required} multiline maxLength={2000} registration={register("otherContribution")} error={errorText(errors.otherContribution)} />
          </div>
        </FormSection>

        <FormSection index={7} title={t("sections.confirm")}>
          <div className="grid gap-2">
            <label className="flex cursor-pointer items-start gap-3 text-sm leading-6">
              <input type="checkbox" className={checkboxClass} aria-invalid={errors.commitmentConfirmed ? true : undefined} aria-describedby={errors.commitmentConfirmed ? "commitment-error" : undefined} {...register("commitmentConfirmed")} />
              <span>{t("fields.commitment")} <span className="text-xs text-amber">({required})</span></span>
            </label>
            {errors.commitmentConfirmed && <p id="commitment-error" className={errorClass}>{errorText(errors.commitmentConfirmed)}</p>}
          </div>
          <div className="border-l-2 border-primary/40 pl-4">
            <p className="text-xs leading-6 text-muted">{t("legalNote")}</p>
            <p className="mt-3 text-xs leading-6 text-muted">{t("fields.privacy")}</p>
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
        </FormSection>
      </form>
    </div>
  );
};

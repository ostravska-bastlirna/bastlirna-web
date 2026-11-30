import { z } from "zod";

// Shared by the client form (React Hook Form) and the API route. Option keys are stable identifiers;
// Czech labels live in src/messages/cs.json under "membershipForm.options".

export const INVOLVEMENT_AREAS = ["hackerspace", "projects", "infrastructure", "events", "financial", "equipment", "spaces", "promotion", "other"] as const;
export const MONTHLY_CONTRIBUTIONS = ["none", "upTo250", "250to500", "500to750", "750to1000", "1000to1500", "over1500", "custom"] as const;
export const CONTRIBUTION_CONDITIONS = ["now", "ownSpace", "regularAccess", "sharedEquipment", "projects", "infrastructure", "other"] as const;
export const EQUIPMENT_OFFER = ["yes", "no", "unsure"] as const;
export const TIME_COMMITMENTS = ["occasional", "1to2", "3to5", "6to10", "over10"] as const;
export const SKILLS = ["software", "aiMl", "linux", "devops", "selfHosting", "cybersecurity", "networking", "electronics", "embedded", "robotics", "printing3d", "hardware", "design", "organization", "business", "science", "other"] as const;

export const MAX_BODY_BYTES = 64 * 1024;
/** Version of the privacy notice shown next to the form; stored with each registration. */
export const PRIVACY_NOTICE_VERSION = "2026-11-29-draft";

const MEDIUM = 500;
const LONG = 2000;

// Strips control characters except newlines and tabs, normalises line endings and trims.
const clean = (value: string) => value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "").trim();

const text = (max: number) => z.string().max(max * 2).transform(clean).pipe(z.string().max(max, { error: "tooLong" }));
const singleLine = (max: number) => text(max).transform((value) => value.replace(/\s+/g, " "));

const optionalAmount = z.union([z.literal(""), z.coerce.number({ error: "number" }).int({ error: "number" }).min(1, { error: "min1" }).max(1_000_000, { error: "tooBig" })]);

const membershipObject = z.object({
    submissionId: z.uuid({ error: "invalid" }),
    turnstileToken: z.string().max(4096),
    // Hidden honeypot; humans leave it empty.
    website: z.string().max(200),

    name: singleLine(80).pipe(z.string().min(1, { error: "required" })),
    email: z.string().trim().max(254).pipe(z.email({ error: "email" })),
    discordUsername: singleLine(40).pipe(z.string().regex(/^@?[a-z0-9_.]{2,32}$/i, { error: "discordUsername" })),

    areas: z.array(z.enum(INVOLVEMENT_AREAS)).min(1, { error: "areasRequired" }).max(INVOLVEMENT_AREAS.length),
    areasOther: text(MEDIUM),

    monthlyContribution: z.union([z.literal(""), z.enum(MONTHLY_CONTRIBUTIONS)]),
    monthlyCustomAmount: optionalAmount,
    contributionConditions: z.array(z.enum(CONTRIBUTION_CONDITIONS)).max(CONTRIBUTION_CONDITIONS.length),
    contributionConditionsOther: text(MEDIUM),
    oneTimeContribution: optionalAmount,

    equipmentOffer: z.union([z.literal(""), z.enum(EQUIPMENT_OFFER)]),
    equipmentDetails: text(LONG),

    timeCommitment: z.union([z.literal(""), z.enum(TIME_COMMITMENTS)]),
    skills: z.array(z.enum(SKILLS)).max(SKILLS.length),
    skillsOther: text(MEDIUM),
    experience: text(LONG),

    projectsInterest: text(LONG),
    projectIdea: text(LONG),
    partnerContacts: text(LONG),
    otherContribution: text(LONG),

    commitmentConfirmed: z.literal(true, { error: "confirmRequired" }),
  });

export const membershipSchema = membershipObject
  .superRefine((data, ctx) => {
    if (data.areas.includes("other") && !data.areasOther) ctx.addIssue({ code: "custom", path: ["areasOther"], message: "required" });
    if (data.monthlyContribution === "custom" && data.monthlyCustomAmount === "") ctx.addIssue({ code: "custom", path: ["monthlyCustomAmount"], message: "required" });
    if (data.contributionConditions.includes("other") && !data.contributionConditionsOther) ctx.addIssue({ code: "custom", path: ["contributionConditionsOther"], message: "required" });
    if (data.equipmentOffer === "yes" && !data.equipmentDetails) ctx.addIssue({ code: "custom", path: ["equipmentDetails"], message: "equipmentRequired" });
  })
  // Drop values of hidden conditional fields so they never reach Outline.
  .transform((data) => ({
    ...data,
    discordUsername: data.discordUsername.replace(/^@/, ""),
    areasOther: data.areas.includes("other") ? data.areasOther : "",
    monthlyCustomAmount: data.monthlyContribution === "custom" ? data.monthlyCustomAmount : ("" as const),
    contributionConditionsOther: data.contributionConditions.includes("other") ? data.contributionConditionsOther : "",
    equipmentDetails: data.equipmentOffer === "yes" ? data.equipmentDetails : "",
    skillsOther: data.skills.includes("other") ? data.skillsOther : "",
  }));

export type MembershipInput = z.input<typeof membershipObject>;
export type MembershipRegistration = z.output<typeof membershipSchema>;

export const emptyMembershipInput = (submissionId: string): MembershipInput => ({
  submissionId, turnstileToken: "", website: "",
  name: "", email: "", discordUsername: "",
  areas: [], areasOther: "",
  monthlyContribution: "", monthlyCustomAmount: "", contributionConditions: [], contributionConditionsOther: "", oneTimeContribution: "",
  equipmentOffer: "", equipmentDetails: "",
  timeCommitment: "", skills: [], skillsOther: "", experience: "",
  projectsInterest: "", projectIdea: "", partnerContacts: "", otherContribution: "",
  commitmentConfirmed: false as never,
});

/** Stable, non-sequential membership ID derived from the submission ID, so retries keep the same ID. */
export const membershipIdFor = async (submissionId: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`membership:${submissionId.toLowerCase()}`));
  const hex = Array.from(new Uint8Array(digest).slice(0, 5), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `MEM-${hex.toUpperCase()}`;
};

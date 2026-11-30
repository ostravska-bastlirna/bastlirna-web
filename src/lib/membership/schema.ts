import { z } from "zod";

// Shared by the client form (React Hook Form) and the API route.

export const MAX_BODY_BYTES = 64 * 1024;
/** Version of the privacy notice shown next to the form; stored with each registration. */
export const PRIVACY_NOTICE_VERSION = "2026-11-30";

const LONG = 2000;

// Strips control characters except newlines and tabs, normalises line endings and trims.
const clean = (value: string) => value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "").trim();

const text = (max: number) => z.string().max(max * 2).transform(clean).pipe(z.string().max(max, { error: "tooLong" }));
const singleLine = (max: number) => text(max).transform((value) => value.replace(/\s+/g, " "));

const membershipObject = z.object({
    submissionId: z.uuid({ error: "invalid" }),
    turnstileToken: z.string().max(4096),
    // Hidden honeypot; humans leave it empty.
    website: z.string().max(200),

    name: singleLine(80).pipe(z.string().min(1, { error: "required" })),
    email: z.string().trim().max(254).pipe(z.email({ error: "email" })),
    discordUsername: singleLine(40).pipe(z.string().regex(/^@?[a-z0-9_.]{2,32}$/i, { error: "discordUsername" })),

    note: text(LONG),
  });

export const membershipSchema = membershipObject.transform((data) => ({ ...data, discordUsername: data.discordUsername.replace(/^@/, "") }));

export type MembershipInput = z.input<typeof membershipObject>;
export type MembershipRegistration = z.output<typeof membershipSchema>;

export const emptyMembershipInput = (submissionId: string): MembershipInput => ({
  submissionId, turnstileToken: "", website: "",
  name: "", email: "", discordUsername: "",
  note: "",
});

/** Stable, non-sequential membership ID derived from the submission ID, so retries keep the same ID. */
export const membershipIdFor = async (submissionId: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`membership:${submissionId.toLowerCase()}`));
  const hex = Array.from(new Uint8Array(digest).slice(0, 5), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `MEM-${hex.toUpperCase()}`;
};

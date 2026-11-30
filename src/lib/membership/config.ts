// Server-side configuration of the membership registration. Never import this from client components.

export type OutlineConfig = {
  url: string;
  apiKey: string;
  collectionId: string;
  parentDocumentId: string;
  accessClientId?: string;
  accessClientSecret?: string;
};

export type ResendConfig = {
  apiKey: string;
  from: string;
  notificationEmail?: string;
  /** Published Resend template IDs; without one the e-mail is sent as inline HTML from the same template source. */
  templateIds: { confirmation?: string; coreTeam?: string };
};

export type RegistrationConfig =
  | { mode: "disabled" }
  | { mode: "mock" }
  | { mode: "live"; outline: OutlineConfig; turnstileSecret: string; resend?: ResendConfig; discordWebhookUrl?: string; contactEmail?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
// Accepts "Name <a@b.cz>" or "a@b.cz".
const FROM = /^(?:[^<>\r\n]{1,80} <[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/;

/** Mocked integrations only ever run under `next dev`, never in a production build. */
export const isMockAllowed = (env: NodeJS.ProcessEnv = process.env) => env.NODE_ENV === "development" && env.MEMBERSHIP_MOCK_INTEGRATIONS === "true";

export const getContactEmail = (env: NodeJS.ProcessEnv = process.env) => {
  const value = env.MEMBERSHIP_CONTACT_EMAIL?.trim();
  return value && EMAIL.test(value) ? value : undefined;
};

const getOutlineConfig = (env: NodeJS.ProcessEnv): OutlineConfig | undefined => {
  const url = env.OUTLINE_URL?.trim().replace(/\/+$/, "");
  const apiKey = env.OUTLINE_API_KEY?.trim();
  const collectionId = env.OUTLINE_MEMBERSHIP_COLLECTION_ID?.trim();
  const parentDocumentId = env.OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID?.trim();
  if (!url?.startsWith("https://") || !apiKey || !collectionId || !parentDocumentId) return undefined;
  if (!UUID.test(collectionId) || !UUID.test(parentDocumentId)) return undefined;
  const accessClientId = env.OUTLINE_CF_ACCESS_CLIENT_ID?.trim() || undefined;
  const accessClientSecret = env.OUTLINE_CF_ACCESS_CLIENT_SECRET?.trim() || undefined;
  return { url, apiKey, collectionId, parentDocumentId, accessClientId, accessClientSecret };
};

const getResendConfig = (env: NodeJS.ProcessEnv): ResendConfig | undefined => {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.MEMBERSHIP_FROM_EMAIL?.trim();
  if (!apiKey || !from || !FROM.test(from)) return undefined;
  const notificationEmail = env.MEMBERSHIP_NOTIFICATION_EMAIL?.trim();
  return {
    apiKey,
    from,
    notificationEmail: notificationEmail && EMAIL.test(notificationEmail) ? notificationEmail : undefined,
    templateIds: {
      confirmation: env.RESEND_TEMPLATE_MEMBERSHIP_CONFIRMATION_ID?.trim() || undefined,
      coreTeam: env.RESEND_TEMPLATE_MEMBERSHIP_CORE_TEAM_ID?.trim() || undefined,
    },
  };
};

const getDiscordWebhookUrl = (env: NodeJS.ProcessEnv) => {
  const url = env.DISCORD_MEMBERSHIP_WEBHOOK_URL?.trim();
  return url && /^https:\/\/(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(url) ? url : undefined;
};

/**
 * Registrations stay off unless MEMBERSHIP_REGISTRATION_ENABLED is "true" and Outline plus Turnstile are configured.
 * Resend and Discord are optional; a missing one only skips that notification.
 */
export const getRegistrationConfig = (env: NodeJS.ProcessEnv = process.env): RegistrationConfig => {
  if (env.MEMBERSHIP_REGISTRATION_ENABLED !== "true") return { mode: "disabled" };
  if (isMockAllowed(env)) return { mode: "mock" };
  const outline = getOutlineConfig(env);
  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!outline || !turnstileSecret) return { mode: "disabled" };
  return { mode: "live", outline, turnstileSecret, resend: getResendConfig(env), discordWebhookUrl: getDiscordWebhookUrl(env), contactEmail: getContactEmail(env) };
};

/** Public site key for the widget. Not a secret, but still read on the server and passed as a prop. */
export const getTurnstileSiteKey = (env: NodeJS.ProcessEnv = process.env) => env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined;

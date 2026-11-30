import { block, EMPTY, inline } from "./markdown";
import { PRIVACY_NOTICE_VERSION, type MembershipRegistration } from "./schema";

export const INITIAL_STATUS = "REGISTERED";
export const MEMBERSHIP_STATUSES = ["REGISTERED", "CONTACTED", "COMMITMENTS_CONFIRMED", "ACTIVE_MEMBER", "WITHDRAWN", "ARCHIVED"] as const;

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("cs-CZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Prague" }).format(date);

export const documentTitle = (membershipId: string, name: string) => {
  // Title is plain text in Outline, not markdown; only strip characters that break single-line titles.
  const safeName = name.replace(/\s+/g, " ").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80);
  return `${membershipId} – ${safeName}`;
};

type BuildOptions = {
  membershipId: string;
  submissionId: string;
  createdAt: Date;
  possibleDuplicateOf?: string[];
};

/** Full Outline document for one registration. Only ever created, never rewritten by the app. */
export const buildMembershipDocument = (data: MembershipRegistration, { membershipId, submissionId, createdAt, possibleDuplicateOf = [] }: BuildOptions) => {
  const date = formatDate(createdAt);

  const sections = [
    "## Metadata registrace",
    [
      `- **Membership ID:** ${inline(membershipId)}`,
      `- **Submission ID:** ${inline(submissionId)}`,
      `- **Datum a čas registrace:** ${inline(date)}`,
      `- **Stav registrace:** ${INITIAL_STATUS}`,
      `- **Datum poslední změny stavu:** ${inline(date)}`,
      `- **Odpovědný organizátor:** ${EMPTY}`,
      ...(possibleDuplicateOf.length ? [`- **Možný duplikát:** ${possibleDuplicateOf.map(inline).join(", ")} (stejný e-mail, zkontrolovat ručně)`] : []),
    ].join("\n"),
    `Povolené stavy: ${MEMBERSHIP_STATUSES.join(", ")}. Stav mění Core Team ručně.`,

    "## Kontaktní informace",
    [
      `- **Jméno nebo přezdívka:** ${inline(data.name)}`,
      `- **E-mail:** ${inline(data.email)}`,
      `- **Discord username:** ${inline(data.discordUsername)}`,
    ].join("\n"),

    "## Poznámka",
    block(data.note),

    "## Potvrzení registrace",
    [
      `- **Verze informací o zpracování osobních údajů:** ${inline(PRIVACY_NOTICE_VERSION)}`,
      `- **Datum registrace:** ${inline(date)}`,
    ].join("\n"),

    "## Interní poznámky Core Teamu",
    "Tuto sekci vyplňuje Core Team ručně. Aplikace dokument po vytvoření nikdy neupravuje.",
    [
      "- **Datum kontaktování:** ",
      "- **Kontaktoval:** ",
      "- **Potvrzené možnosti zapojení:** ",
      "- **Další kroky:** ",
      "- **Historie stavů:** ",
      "- **Interní poznámky:** ",
    ].join("\n"),
  ];

  return sections.join("\n\n");
};

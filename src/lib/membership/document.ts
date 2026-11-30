import messages from "@/messages/cs.json";
import { block, EMPTY, inline } from "./markdown";
import { PRIVACY_NOTICE_VERSION, type MembershipRegistration } from "./schema";

const options = messages.membershipForm.options;

type OptionGroup = keyof typeof options;

const label = (group: OptionGroup, value: string) => (options[group] as Record<string, string>)[value] ?? value;
const labels = (group: OptionGroup, values: readonly string[]) => (values.length ? values.map((value) => label(group, value)) : []);
const list = (items: string[]) => (items.length ? items.map((item) => `- ${inline(item)}`).join("\n") : EMPTY);

export const INITIAL_STATUS = "REGISTERED";
export const MEMBERSHIP_STATUSES = ["REGISTERED", "CONTACTED", "COMMITMENTS_CONFIRMED", "ACTIVE_MEMBER", "WITHDRAWN", "ARCHIVED"] as const;

const formatCzk = (value: number | "") => (value === "" ? EMPTY : `${new Intl.NumberFormat("cs-CZ").format(value)} Kč`);

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("cs-CZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Prague" }).format(date);

export const monthlyContributionLabel = (data: MembershipRegistration) => {
  if (data.monthlyContribution === "") return EMPTY;
  if (data.monthlyContribution === "custom") return `${formatCzk(data.monthlyCustomAmount)} měsíčně`;
  return label("monthly", data.monthlyContribution);
};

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
  const conditions = [...labels("conditions", data.contributionConditions.filter((value) => value !== "other")), ...(data.contributionConditionsOther ? [data.contributionConditionsOther] : [])];
  const skills = labels("skills", data.skills.filter((value) => value !== "other"));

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

    "## Oblasti zapojení",
    list(labels("areas", data.areas)),
    "**Doplňující informace:**",
    block(data.areasOther),

    "## Finanční přísliby",
    [
      `- **Nabídnutý měsíční příspěvek:** ${inline(monthlyContributionLabel(data))}`,
      `- **Nabídnutý jednorázový příspěvek:** ${inline(formatCzk(data.oneTimeContribution))}`,
      `- **Potvrzená částka:** nepotvrzeno`,
      `- **Skutečně přijaté prostředky:** ${EMPTY}`,
      `- **Stav finančního příslibu:** Nabídnuto, nepotvrzeno`,
    ].join("\n"),
    "**Podmínky příspěvku:**",
    list(conditions),

    "## Vybavení a materiální podpora",
    `- **Nabídka vybavení:** ${data.equipmentOffer ? inline(label("equipmentOffer", data.equipmentOffer)) : EMPTY}`,
    "**Nabízené vybavení a podmínky:**",
    block(data.equipmentDetails),
    ...(data.equipmentDetails ? ["**Stav nabídky:** Nabídnuto, nepotvrzeno"] : []),
    "Nabídnuté vybavení není převzaté vybavení. Stav nabídky mění Core Team ručně (Nabídnuto → Potvrzeno → Převzato / Odmítnuto). Jednotlivé položky přepiš do Equipment Registry s ID MEM-…-E01, E02…",

    "## Časové možnosti a znalosti",
    [
      `- **Dostupný čas:** ${data.timeCommitment ? inline(label("time", data.timeCommitment)) : EMPTY}`,
      `- **Technologické znalosti a oblasti zájmu:** ${skills.length ? skills.map(inline).join(", ") : EMPTY}`,
      `- **Další oblasti zájmu:** ${inline(data.skillsOther)}`,
    ].join("\n"),
    "**Konkrétní zkušenosti:**",
    block(data.experience),

    "## Komunitní projekty",
    "**Projekty, na kterých chce člen pracovat:**",
    block(data.projectsInterest),
    "**Vlastní nápady:**",
    block(data.projectIdea),
    "**Další možnosti zapojení:**",
    block(data.otherContribution),

    "## Partnerství a kontakty",
    "**Potenciální prostory, partneři, sponzoři a další nabídky:**",
    block(data.partnerContacts),

    "## Potvrzení registrace",
    [
      `- **Potvrzení aktivního zapojení:** ano`,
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

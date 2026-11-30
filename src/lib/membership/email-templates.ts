// Membership e-mails in the Bastlírna look (near-black, cyan, amber, IBM Plex Mono, square corners, no gradients).
// Single source of truth: `pnpm emails:export` writes the paste-ready Resend templates in emails/resend/,
// and the app fills the same markup inline when no Resend template ID is configured.
// Placeholders use Resend's `{{{VARIABLE}}}` syntax. Keep this file free of imports so Node can run the export script.

const MONO = "'IBM Plex Mono','SFMono-Regular',Menlo,Consolas,monospace";
const C = { background: "#05080c", surface: "#0b1219", border: "#1c5a72", primary: "#2fd6ff", amber: "#f3b21b", text: "#f0f1ed", muted: "#a9b3bf" };
const SITE_URL = "https://bastlirna-ostrava.vantuch.dev";
const SITE_LABEL = "bastlirna-ostrava.vantuch.dev";

type Layout = { title: string; preheader: string; prompt: string; body: string; footer: string };

const layout = ({ title, preheader, prompt, body, footer }: Layout) => `<!doctype html>
<html lang="cs" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="dark" />
    <meta name="supported-color-schemes" content="dark" />
    <title>${title}</title>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&amp;display=swap" rel="stylesheet" />
    <style>
      body { margin: 0; padding: 0; background: ${C.background}; }
      a { color: ${C.primary}; }
      @media (max-width: 600px) {
        .container { width: 100% !important; }
        .px { padding-left: 22px !important; padding-right: 22px !important; }
        .title { font-size: 22px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${C.background};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.background};">
      <tr><td align="center" style="padding:32px 12px;">
        <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
          <tr><td class="px" style="padding:0 4px 20px;font-family:${MONO};font-size:16px;line-height:1;letter-spacing:-0.04em;color:${C.text};">ostravská<span style="color:${C.primary};">_bastlírna</span></td></tr>
          <tr><td style="background:${C.surface};border:1px solid ${C.border};border-top:4px solid ${C.primary};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td class="px" style="padding:32px 36px 34px;font-family:${MONO};color:${C.text};">
                <p style="margin:0 0 20px;font-size:12px;line-height:1.5;color:${C.primary};">&gt; ${prompt}</p>
${body}
              </td></tr>
            </table>
          </td></tr>
          <tr><td class="px" style="padding:20px 4px 0;font-family:${MONO};font-size:11px;line-height:1.7;color:${C.muted};">${footer}<br /><a href="${SITE_URL}" style="color:${C.primary};">${SITE_LABEL}</a></td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>
`;

const title = (text: string) => `                <h1 class="title" style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:400;letter-spacing:-0.05em;color:${C.text};">${text}</h1>`;
const paragraph = (text: string, color = C.text) => `                <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:${color};">${text}</p>`;
const label = (text: string, color = C.muted) => `<span style="display:block;font-size:11px;line-height:1.5;color:${color};">${text}</span>`;

const steps = (items: string[]) =>
  `                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">\n${items
    .map((item, i) => `                  <tr><td valign="top" style="padding:0 12px 10px 0;width:36px;font-family:${MONO};font-size:13px;line-height:1.6;color:${C.primary};">[${String(i + 1).padStart(2, "0")}]</td><td style="padding:0 0 10px;font-family:${MONO};font-size:14px;line-height:1.6;color:${C.muted};">${item}</td></tr>`)
    .join("\n")}\n                </table>`;

const fields = (rows: [string, string][]) =>
  `                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 24px;border:1px solid ${C.border};background:${C.background};">\n${rows
    .map(([name, value], i) => `                  <tr><td style="padding:12px 16px;${i < rows.length - 1 ? `border-bottom:1px solid ${C.border};` : ""}font-family:${MONO};">${label(name)}<span style="display:block;margin-top:2px;font-size:14px;line-height:1.55;color:${C.text};white-space:pre-line;">${value}</span></td></tr>`)
    .join("\n")}\n                </table>`;

const button = (href: string, text: string) =>
  `                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px;"><tr><td style="background:${C.primary};"><a href="${href}" style="display:inline-block;padding:12px 20px;font-family:${MONO};font-size:13px;font-weight:600;color:${C.background};text-decoration:none;">${text}</a></td></tr></table>`;

const NEXT_STEPS = [
  "Core Team projde tvoji registraci.",
  "Někdo z Core Teamu tě kontaktuje prostřednictvím Discordu.",
  "Společně potvrdíme možnosti tvého zapojení.",
  "Propojíme tě s příslušnými lidmi, projekty a pracovními skupinami.",
];

export type MembershipEmailTemplate = {
  /** Paste-ready file in emails/resend/ */
  file: string;
  /** Env variable holding the published Resend template ID */
  envVar: string;
  subject: string;
  variables: readonly string[];
  html: string;
  text: string;
};

export const MEMBERSHIP_EMAIL_TEMPLATES = {
  confirmation: {
    file: "membership-confirmation.html",
    envVar: "RESEND_TEMPLATE_MEMBERSHIP_CONFIRMATION_ID",
    subject: "Registrace do Ostravské Bastlírny",
    variables: ["NAME", "MEMBERSHIP_ID", "CONTACT_NOTE"],
    html: layout({
      title: "Registrace do Ostravské Bastlírny",
      preheader: "Tvoji registraci jsme přijali. Ozveme se ti přes Discord.",
      prompt: "./registrace --stav=prijato",
      body: [
        title("Díky, že buduješ Bastlírnu s námi."),
        paragraph("Ahoj {{{NAME}}},"),
        paragraph("tvoji registraci aktivního člena jsme úspěšně přijali. Díky, že se chceš zapojit do budování Ostravské Bastlírny."),
        fields([["Číslo registrace", `<span style="color:${C.amber};">{{{MEMBERSHIP_ID}}}</span>`]]),
        `                <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:${C.amber};">Co bude následovat?</p>`,
        steps(NEXT_STEPS),
        paragraph("Ozveme se ti přes Discord. Pokud potřebuješ registraci opravit nebo smazat, {{{CONTACT_NOTE}}}", C.muted),
        paragraph("Ostravská Bastlírna"),
      ].join("\n"),
      footer: "Tento e-mail potvrzuje odeslání registrace aktivního člena na webu Ostravské Bastlírny. Neposíláme ti žádný newsletter.",
    }),
    text: [
      "Ahoj {{{NAME}}},",
      "",
      "tvoji registraci aktivního člena jsme úspěšně přijali. Díky, že se chceš zapojit do budování Ostravské Bastlírny.",
      "",
      "Číslo registrace: {{{MEMBERSHIP_ID}}}",
      "",
      "Co bude následovat?",
      ...NEXT_STEPS.map((step, i) => `${i + 1}. ${step}`),
      "",
      "Ozveme se ti přes Discord. Pokud potřebuješ registraci opravit nebo smazat, {{{CONTACT_NOTE}}}",
      "",
      "Ostravská Bastlírna",
      SITE_URL,
    ].join("\n"),
  },
  coreTeam: {
    file: "membership-core-team.html",
    envVar: "RESEND_TEMPLATE_MEMBERSHIP_CORE_TEAM_ID",
    subject: "Nová registrace aktivního člena",
    variables: ["MEMBERSHIP_ID", "NAME", "DISCORD_USERNAME", "AREAS", "REGISTERED_AT", "OUTLINE_URL"],
    html: layout({
      title: "Nová registrace aktivního člena",
      preheader: "{{{MEMBERSHIP_ID}}} · {{{NAME}}} čeká na kontaktování.",
      prompt: "./registrace --novy-clen",
      body: [
        title("Nová registrace aktivního člena"),
        paragraph("Někdo odeslal registraci na webu. Stav: čeká na kontaktování přes Discord.", C.muted),
        fields([
          ["Membership ID", `<span style="color:${C.amber};">{{{MEMBERSHIP_ID}}}</span>`],
          ["Jméno nebo přezdívka", "{{{NAME}}}"],
          ["Discord username", "{{{DISCORD_USERNAME}}}"],
          ["Oblasti zapojení", "{{{AREAS}}}"],
          ["Datum registrace", "{{{REGISTERED_AT}}}"],
        ]),
        button("{{{OUTLINE_URL}}}", "Otevřít dokument v Outline"),
        paragraph("Finanční přísliby, vybavení a kontakty jsou jen v privátním dokumentu v Outline.", C.muted),
      ].join("\n"),
      footer: "Interní upozornění pro Core Team Ostravské Bastlírny. Nepřeposílej ho mimo Core Team.",
    }),
    text: [
      "Nová registrace aktivního člena",
      "",
      "Membership ID: {{{MEMBERSHIP_ID}}}",
      "Jméno nebo přezdívka: {{{NAME}}}",
      "Discord username: {{{DISCORD_USERNAME}}}",
      "Oblasti zapojení: {{{AREAS}}}",
      "Datum registrace: {{{REGISTERED_AT}}}",
      "Dokument v Outline: {{{OUTLINE_URL}}}",
    ].join("\n"),
  },
} satisfies Record<string, MembershipEmailTemplate>;

export type MembershipEmailName = keyof typeof MEMBERSHIP_EMAIL_TEMPLATES;

export const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/** Values for Resend templates: Resend renders `{{{VAR}}}` unescaped, so escape here; empty becomes an em dash. */
export const templateVariables = (variables: Record<string, string>) =>
  Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, escapeHtml(value.trim()) || "—"]));

const fill = (source: string, variables: Record<string, string>) => source.replace(/\{\{\{([A-Z_]+)\}\}\}/g, (_, key: string) => variables[key] ?? "—");

/** Inline version of a template, used when its Resend template ID is not configured. */
export const renderMembershipEmail = (name: MembershipEmailName, variables: Record<string, string>) => {
  const template = MEMBERSHIP_EMAIL_TEMPLATES[name];
  return {
    subject: template.subject,
    html: fill(template.html, templateVariables(variables)),
    text: fill(template.text, Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, value.trim() || "—"]))),
  };
};

// Same placeholder rules as Zemiro brand templates (renderBrandTemplate in
// @zemiro/shared/brand-template), so a template renders identically here and
// through the Zemiro MCP: {{key}} inserts a value and {{#list}}…{{/list}}
// repeats its body per row, where {{field}} reads the row.

export type TemplateValues = Record<string, string | Array<Record<string, string>>>;

const SECTION = /\{\{#([a-zA-Z][a-zA-Z0-9_]*)\}\}([\s\S]*?)\{\{\/\1\}\}/gu;
const PLACEHOLDER = /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/gu;

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/** Fills a template; `html: false` leaves values unescaped for plain text. */
export const fillTemplate = (
  source: string,
  values: TemplateValues,
  { html = true }: { html?: boolean } = {},
): { output: string; unresolved: string[] } => {
  const encode = html ? escapeHtml : (value: string) => value;
  const scalar = (key: string) => {
    const value = values[key];
    return typeof value === "string" ? value : undefined;
  };
  const fill = (text: string, lookup: (key: string) => string | undefined) =>
    text.replace(PLACEHOLDER, (match, key: string) => {
      const value = lookup(key);
      return value === undefined ? match : encode(value);
    });
  const withSections = source.replace(SECTION, (match, key: string, body: string) => {
    const rows = values[key];
    if (!Array.isArray(rows)) return match;
    return rows.map((row) => fill(body, (field) => row[field] ?? scalar(field))).join("");
  });
  const output = fill(withSections, scalar);
  const unresolved = [...new Set([...output.matchAll(PLACEHOLDER)].map((match) => match[1]))];
  return { output, unresolved };
};

const WEEKDAYS = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
const WEEKDAYS_ON = ["v neděli", "v pondělí", "v úterý", "ve středu", "ve čtvrtek", "v pátek", "v sobotu"];

export type MeetupInput = {
  number: number;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  time: string;
  venue: string;
  venueAddress: string;
  registrationUrl: string;
  program: string[];
};

/** Derives every template value from the confirmed meetup facts. */
export const meetupValues = (input: MeetupInput): TemplateValues => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(input.date);
  if (!match) throw new Error(`Date must be YYYY-MM-DD, got "${input.date}".`);
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    throw new Error(`"${input.date}" is not a calendar date.`);
  if (!Number.isInteger(input.number) || input.number < 1)
    throw new Error(`Meetup number must be a positive integer, got ${input.number}.`);
  if (!input.program.length) throw new Error("Program needs at least one item.");
  return {
    number: String(input.number),
    numberPadded: String(input.number).padStart(2, "0"),
    weekday: WEEKDAYS[date.getUTCDay()],
    weekdayOn: WEEKDAYS_ON[date.getUTCDay()],
    date: `${day}. ${month}.`,
    time: input.time,
    timeFrom: `${input.time.split(/[–-]/u)[0].trim()} h`,
    venue: input.venue,
    venueShort: input.venue.replace(/\s+Ostrava$/u, ""),
    venueAddress: input.venueAddress,
    registrationUrl: input.registrationUrl,
    registrationUrlShort: input.registrationUrl.replace(/^https?:\/\/(www\.)?/u, ""),
    program: input.program.map((label, index) => ({
      index: String(index + 1).padStart(2, "0"),
      label,
    })),
  };
};

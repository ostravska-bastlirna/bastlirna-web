// Escaping for untrusted values placed into Outline markdown.

// Every ASCII punctuation character may be backslash-escaped in CommonMark; escaping all characters that start
// markdown syntax, HTML, links, mentions, emoji shortcodes and table cells keeps user input as plain text.
const SPECIAL = /[\\`*_{}[\]()#+\-.!|<>~=:@$&^%"']/g;

const stripControl = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "");

export const EMPTY = "—";

/** Single-line value: newlines collapse to spaces, safe inside table cells and list items. */
export const inline = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === "") return EMPTY;
  const text = stripControl(String(value)).replace(/\s+/g, " ").trim();
  return text ? text.replace(SPECIAL, (char) => `\\${char}`) : EMPTY;
};

/** Multi-line value: every line becomes its own escaped paragraph line inside a quote block. */
export const block = (value: string | undefined | null) => {
  if (!value?.trim()) return EMPTY;
  return stripControl(value)
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `> ${inline(line)}`)
    .join("\n>\n");
};

export const table = (headers: string[], rows: (string | number)[][]) =>
  [`| ${headers.map(inline).join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map((row) => `| ${row.map(inline).join(" | ")} |`)].join("\n");

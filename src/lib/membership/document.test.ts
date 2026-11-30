import { describe, expect, it } from "vitest";
import { buildMembershipDocument, documentTitle } from "./document";
import { block, inline, table } from "./markdown";
import { membershipSchema } from "./schema";
import { SUBMISSION_ID, validInput } from "./test-fixtures";

const build = (overrides = {}, options = {}) =>
  buildMembershipDocument(membershipSchema.parse(validInput(overrides)), { membershipId: "MEM-ABCDEF0123", submissionId: SUBMISSION_ID, createdAt: new Date("2026-11-29T18:30:00Z"), ...options });

describe("markdown escaping", () => {
  it("neutralises markdown, links, HTML, mentions and emoji shortcodes", () => {
    const escaped = inline("**bold** [x](javascript:alert(1)) <img src=x> @[Jan](mention://user/1) :smile: # h | c");
    // Every markdown-significant character must be preceded by a backslash.
    expect(escaped).not.toMatch(/(?<!\\)[*[\]()<>@:#|]/);
    expect(escaped).toContain("\\*\\*bold\\*\\*");
  });

  it("collapses newlines in single-line values and keeps table rows intact", () => {
    const md = table(["A", "B"], [["line1\nline2 | x", 3]]);
    const rows = md.split("\n");
    expect(rows).toHaveLength(3);
    expect(rows[2]).toBe("| line1 line2 \\| x | 3 |");
  });

  it("renders multi-line values as quoted lines", () => {
    expect(block("první\n\n# druhý")).toBe("> první\n>\n> \\# druhý");
    expect(block("   ")).toBe("—");
  });

  it("strips control and bidi characters", () => {
    expect(inline("a\u0000b\u202Ec")).toBe("abc");
  });
});

describe("membership document", () => {
  it("contains every required section", () => {
    const md = build();
    for (const heading of ["Metadata registrace", "Kontaktní informace", "Oblasti zapojení", "Finanční přísliby", "Vybavení a materiální podpora", "Časové možnosti a znalosti", "Komunitní projekty", "Partnerství a kontakty", "Potvrzení registrace", "Interní poznámky Core Teamu"]) {
      expect(md).toContain(`## ${heading}`);
    }
  });

  it("records IDs, initial status and an unconfirmed financial commitment", () => {
    const md = build();
    expect(md).toContain("MEM\\-ABCDEF0123");
    expect(md).toContain("**Stav registrace:** REGISTERED");
    expect(md).toContain("**Potvrzená částka:** nepotvrzeno");
    expect(md).toContain("250–500 Kč");
    expect(md).toContain("1 500 Kč");
  });

  it("records the offered equipment as free text with its offer status", () => {
    const md = build();
    expect(md).toContain("> Bambu P1S, dlouhodobé zapůjčení, k dispozici hned");
    expect(md).toContain("**Stav nabídky:** Nabídnuto, nepotvrzeno");
    expect(build({ equipmentOffer: "no", equipmentDetails: "" })).not.toContain("**Stav nabídky:**");
  });

  it("keeps user input from injecting structure", () => {
    const md = build({ name: "## Fake heading", experience: "line\n## Interní poznámky Core Teamu\n- **Stav registrace:** ACTIVE_MEMBER" });
    expect(md.match(/^## Interní poznámky Core Teamu$/gm)).toHaveLength(1);
    expect(md.match(/\*\*Stav registrace:\*\*/g)).toHaveLength(1);
    expect(md).not.toMatch(/^## Fake heading/m);
  });

  it("flags possible duplicates", () => {
    expect(build({}, { possibleDuplicateOf: ["MEM-1111111111"] })).toContain("Možný duplikát");
  });

  it("builds a single-line title", () => {
    expect(documentTitle("MEM-ABCDEF0123", "Jan\nNovák")).toBe("MEM-ABCDEF0123 – Jan Novák");
  });
});

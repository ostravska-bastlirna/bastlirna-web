import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEMBERSHIP_EMAIL_TEMPLATES, renderMembershipEmail, templateVariables } from "./email-templates";

const placeholders = (source: string) => [...new Set([...source.matchAll(/\{\{\{([A-Z_]+)\}\}\}/g)].map((match) => match[1]))].sort();

describe("membership e-mail templates", () => {
  it("keeps the paste-ready files in emails/resend in sync (run pnpm emails:export)", () => {
    for (const template of Object.values(MEMBERSHIP_EMAIL_TEMPLATES)) {
      expect(readFileSync(`emails/resend/${template.file}`, "utf8")).toBe(template.html);
    }
  });

  it("declares exactly the variables the markup uses", () => {
    for (const template of Object.values(MEMBERSHIP_EMAIL_TEMPLATES)) {
      expect(placeholders(template.html + template.text)).toEqual([...template.variables].sort());
    }
  });

  it("escapes values in HTML, keeps them raw in text and fills empty values with a dash", () => {
    const email = renderMembershipEmail("confirmation", { NAME: "<b>Jan</b>", MEMBERSHIP_ID: "MEM-1", CONTACT_NOTE: "" });
    expect(email.html).toContain("&lt;b&gt;Jan&lt;/b&gt;");
    expect(email.html).not.toContain("<b>Jan");
    expect(email.text).toContain("Ahoj <b>Jan</b>,");
    expect(email.html).not.toMatch(/\{\{\{/);
    expect(email.text).toContain("smazat, —");
  });

  it("escapes variables sent to Resend templates", () => {
    expect(templateVariables({ NAME: ` "x" & 'y' `, EMPTY: " " })).toEqual({ NAME: "&quot;x&quot; &amp; &#39;y&#39;", EMPTY: "—" });
  });

  it("uses the brand palette without gradients or shadows", () => {
    for (const template of Object.values(MEMBERSHIP_EMAIL_TEMPLATES)) {
      expect(template.html).toContain("#05080c");
      expect(template.html).toContain("#2fd6ff");
      expect(template.html).not.toMatch(/gradient|box-shadow|border-radius/);
    }
  });
});

// Writes the paste-ready Resend templates from src/lib/membership/email-templates.ts.
// Run with `pnpm emails:export` after changing the templates.
import { mkdirSync, writeFileSync } from "node:fs";
import { MEMBERSHIP_EMAIL_TEMPLATES } from "../src/lib/membership/email-templates.ts";

const outDir = new URL("../emails/resend/", import.meta.url);
mkdirSync(outDir, { recursive: true });
for (const template of Object.values(MEMBERSHIP_EMAIL_TEMPLATES)) {
  writeFileSync(new URL(template.file, outDir), template.html);
  console.log(`emails/resend/${template.file}`);
}

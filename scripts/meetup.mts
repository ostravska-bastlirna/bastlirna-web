// Generates every graphic and text for one meetup from the confirmed facts.
//
//   pnpm meetup --number 5 --date 2027-02-10
//   pnpm meetup --number 5 --date 2027-02-10 --time "17–20 h" --program "a|b|c"
//
// Time, venue and program default to brand/templates/meetup.json. Output goes
// to ~/Downloads/bastlirna-meetup-NN/: PNGs, the A4 poster as PDF, texty.md,
// plus zemiro-templates.json and zemiro-values.json for the Zemiro MCP
// (zemiro_create_brand_template / zemiro_render_brand_template).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { fillTemplate, meetupValues } from "./meetup/fill-template.ts";

type TemplateMeta = {
  slug: string;
  name: string;
  description: string;
  platform: string;
  width: number;
  height: number;
  scale: number;
  outputFormat: "png" | "pdf";
  safeZone: Record<string, number | string>;
  html: string;
  output: string;
};

const templatesDir = new URL("../brand/templates/", import.meta.url);
const config = JSON.parse(readFileSync(new URL("meetup.json", templatesDir), "utf8")) as {
  defaults: { time: string; venue: string; venueAddress: string; registrationUrl: string; program: string[] };
  templates: TemplateMeta[];
  variables: unknown[];
};

const { values: args } = parseArgs({
  options: {
    number: { type: "string" },
    date: { type: "string" },
    time: { type: "string" },
    venue: { type: "string" },
    "venue-address": { type: "string" },
    program: { type: "string" },
    out: { type: "string" },
  },
});
if (!args.number || !args.date) {
  console.error('Usage: pnpm meetup --number <n> --date <YYYY-MM-DD> [--time "18–21 h"] [--venue …] [--program "a|b|c"]');
  process.exit(1);
}

const values = meetupValues({
  number: Number(args.number),
  date: args.date,
  time: args.time ?? config.defaults.time,
  venue: args.venue ?? config.defaults.venue,
  venueAddress: args["venue-address"] ?? config.defaults.venueAddress,
  registrationUrl: config.defaults.registrationUrl,
  program: args.program ? args.program.split("|").map((item) => item.trim()).filter(Boolean) : config.defaults.program,
});

const outDir = args.out ?? join(homedir(), "Downloads", `bastlirna-meetup-${values.numberPadded}`);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
try {
  for (const template of config.templates) {
    const source = readFileSync(new URL(template.html, templatesDir), "utf8");
    const { output, unresolved } = fillTemplate(source, values);
    if (unresolved.length) throw new Error(`${template.slug}: missing values ${unresolved.join(", ")}`);
    const page = await browser.newPage({
      viewport: { width: template.width, height: template.height },
      deviceScaleFactor: template.scale,
    });
    await page.setContent(output, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const pngPath = join(outDir, template.output);
    await page.screenshot({ path: pngPath });
    console.log(pngPath);
    if (template.outputFormat === "pdf") {
      const pdfPath = pngPath.replace(/\.png$/u, ".pdf");
      await page.pdf({ path: pdfPath, format: "A4", printBackground: true, pageRanges: "1" });
      console.log(pdfPath);
    }
    await page.close();
  }
} finally {
  await browser.close();
}

const texts = fillTemplate(readFileSync(new URL("meetup-texts.md", templatesDir), "utf8"), values, { html: false });
if (texts.unresolved.length) throw new Error(`texts: missing values ${texts.unresolved.join(", ")}`);
writeFileSync(join(outDir, "texty.md"), texts.output);
console.log(join(outDir, "texty.md"));

// Zemiro-ready payloads: one brand template per graphic, and the values to render them with.
// Each template gets only the variables its HTML uses; the program default
// comes from meetup.json so Zemiro can render without a program override.
const programDefault = config.defaults.program.map((label, index) => ({
  index: String(index + 1).padStart(2, "0"),
  label,
}));
const zemiroTemplates = config.templates.map((template) => {
  const { html: file, ...meta } = template;
  delete (meta as Partial<TemplateMeta>).output;
  const html = readFileSync(new URL(file, templatesDir), "utf8");
  const variables = (config.variables as Array<{ key: string; type: string }>)
    .filter((variable) => html.includes(`{{${variable.key}}}`) || html.includes(`{{#${variable.key}}}`))
    .map((variable) => (variable.key === "program" ? { ...variable, defaultValue: programDefault } : variable));
  return { ...meta, html, variables };
});
writeFileSync(join(outDir, "zemiro-templates.json"), `${JSON.stringify(zemiroTemplates, null, 2)}\n`);
writeFileSync(join(outDir, "zemiro-values.json"), `${JSON.stringify(values, null, 2)}\n`);

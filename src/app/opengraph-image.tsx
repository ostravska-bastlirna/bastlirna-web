import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import messages from "@/messages/cs.json";

export const alt = `${messages.site.name}: ${messages.home.intro}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COLORS = { background: "#05080c", foreground: "#f0f1ed", primary: "#2fd6ff", muted: "#a9b3bf", amber: "#f3b21b" };
const asset = (path: string) => readFile(join(process.cwd(), "src/assets", path));

export default async function OpengraphImage() {
  const [regular, medium, workshop, wordmark] = await Promise.all([asset("fonts/IBMPlexMono-Regular.ttf"), asset("fonts/IBMPlexMono-Medium.ttf"), asset("og-workshop.png"), asset("og-wordmark.png")]);
  const png = (data: Buffer) => `data:image/png;base64,${data.toString("base64")}`;
  const workshopSrc = png(workshop);
  const wordmarkSrc = png(wordmark);

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: COLORS.background, fontFamily: "IBM Plex Mono", color: COLORS.foreground }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600, padding: "64px 40px 56px 72px" }}>
          <div style={{ display: "flex", fontSize: 22, color: COLORS.primary }}>{`> ${messages.home.prompt}`}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {/* The brand wordmark is a fixed asset, never re-typeset. */}
            <img src={wordmarkSrc} width={470} height={196} alt="" style={{ marginLeft: -4 }} />
            <div style={{ display: "flex", marginTop: 28, fontSize: 28, lineHeight: 1.45, fontWeight: 500 }}>{messages.home.intro}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", fontSize: 19, whiteSpace: "nowrap", color: COLORS.amber }}>{messages.home.topics}</div>
            <div style={{ display: "flex", fontSize: 20, color: COLORS.muted }}>ostravska-bastlirna.cz</div>
          </div>
        </div>
        <div style={{ display: "flex", width: 2, height: "100%", background: COLORS.primary }} />
        <img src={workshopSrc} width={598} height={630} alt="" style={{ objectFit: "cover" }} />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "IBM Plex Mono", data: regular, style: "normal", weight: 400 },
        { name: "IBM Plex Mono", data: medium, style: "normal", weight: 500 },
      ],
    },
  );
}

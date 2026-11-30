import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/hackerspace", "/membership", "/membership/osobni-udaje", "/qrcode"].map((path) => ({
    url: `https://www.ostravska-bastlirna.cz${path === "/" ? "" : path}`,
  }));
}

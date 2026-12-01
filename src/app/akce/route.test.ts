import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const request = () => new NextRequest("https://www.ostravska-bastlirna.cz/akce");

describe("/akce redirect", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends visitors to the Luma calendar with a temporary redirect", () => {
    vi.stubEnv("LUMA_CALENDAR_URL", "https://luma.com/ostravska-bastlirna");
    const response = GET(request());
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://luma.com/ostravska-bastlirna");
  });

  it("falls back to the homepage when the calendar is not configured", () => {
    vi.stubEnv("LUMA_CALENDAR_URL", "");
    expect(GET(request()).headers.get("location")).toBe("https://www.ostravska-bastlirna.cz/");
  });
});

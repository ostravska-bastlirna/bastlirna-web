import { NextResponse } from "next/server";
import { clientKey, createAttemptLimiter, isSameOrigin, NO_STORE_HEADERS, readLimitedText } from "@/lib/http";
import { createPreviewToken, getPreviewConfig, PREVIEW_COOKIE, PREVIEW_SESSION_SECONDS, safePreviewTarget, verifyPreviewPassword } from "@/lib/preview/session";

export const dynamic = "force-dynamic";

const limiter = createAttemptLimiter(5, 15 * 60 * 1000);
const FAILURE_DELAY_MS = 750;

const redirect = (request: Request, path: string) => NextResponse.redirect(new URL(path, request.url), { status: 303, headers: NO_STORE_HEADERS });

export const POST = async (request: Request) => {
  const config = getPreviewConfig();
  if (!config) return new NextResponse("Not Found", { status: 404, headers: NO_STORE_HEADERS });
  if (!isSameOrigin(request)) return new NextResponse("Forbidden", { status: 403, headers: NO_STORE_HEADERS });

  const key = clientKey(request);
  if (limiter.isBlocked(key)) return redirect(request, "/preview?stav=limit");

  const body = await readLimitedText(request, 2048);
  const form = new URLSearchParams(body ?? "");
  const target = safePreviewTarget(form.get("next"));
  const valid = body !== undefined && (await verifyPreviewPassword(config, form.get("password") ?? ""));

  if (!valid) {
    limiter.record(key);
    await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
    return redirect(request, `/preview?stav=chyba&next=${encodeURIComponent(target)}`);
  }

  limiter.reset(key);
  const response = redirect(request, target);
  response.cookies.set(PREVIEW_COOKIE, await createPreviewToken(config), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: PREVIEW_SESSION_SECONDS,
  });
  return response;
};

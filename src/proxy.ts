import { NextResponse, type NextRequest } from "next/server";
import { getPreviewConfig, isProtectedPath, PREVIEW_COOKIE, verifyPreviewToken } from "@/lib/preview/session";

// Unpublished pages: unauthorised visitors get a plain 404 so the pages do not reveal they exist.
// Pages and the API check access again on their own (see src/lib/preview/guard.ts).
const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  // Not "no-referrer": that makes browsers send `Origin: null` on form posts and breaks the CSRF check.
  "Referrer-Policy": "same-origin",
};

const withPrivateHeaders = (response: NextResponse) => {
  for (const [name, value] of Object.entries(PRIVATE_HEADERS)) response.headers.set(name, value);
  return response;
};

export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  const config = getPreviewConfig();

  if (pathname === "/preview" || pathname.startsWith("/api/preview/")) {
    if (!config) return withPrivateHeaders(new NextResponse("Not Found", { status: 404 }));
    return withPrivateHeaders(NextResponse.next());
  }

  if (!isProtectedPath(pathname)) return NextResponse.next();

  const authorised = await verifyPreviewToken(config, request.cookies.get(PREVIEW_COOKIE)?.value);
  if (authorised) return withPrivateHeaders(NextResponse.next());

  if (pathname.startsWith("/api/")) {
    return withPrivateHeaders(NextResponse.json({ ok: false, error: { code: "unauthorized" } }, { status: 401 }));
  }
  return withPrivateHeaders(new NextResponse("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
};

// Covers HTML, RSC payload and prefetch requests, which all use the page path.
export const config = {
  matcher: ["/membership", "/membership/:path*", "/api/membership", "/preview", "/api/preview/:path*"],
};

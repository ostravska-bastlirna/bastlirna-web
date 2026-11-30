import { NextResponse } from "next/server";
import { isSameOrigin, NO_STORE_HEADERS } from "@/lib/http";
import { PREVIEW_COOKIE } from "@/lib/preview/session";

export const dynamic = "force-dynamic";

export const POST = async (request: Request) => {
  if (!isSameOrigin(request)) return new NextResponse("Forbidden", { status: 403, headers: NO_STORE_HEADERS });
  const response = NextResponse.redirect(new URL("/", request.url), { status: 303, headers: NO_STORE_HEADERS });
  response.cookies.set(PREVIEW_COOKIE, "", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
};

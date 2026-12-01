import { NextResponse, type NextRequest } from "next/server";
import { getLumaCalendarUrl } from "@/lib/links";

// Printed QR codes point here, so the target can change without reprinting.
// A temporary redirect keeps browsers from caching the current destination.
export const GET = (request: NextRequest) => NextResponse.redirect(getLumaCalendarUrl() ?? new URL("/", request.url), 307);

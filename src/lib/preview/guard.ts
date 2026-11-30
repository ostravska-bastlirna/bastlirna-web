import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getPreviewConfig, PREVIEW_COOKIE, verifyPreviewToken } from "./session";

export const hasPreviewAccess = async () => {
  const store = await cookies();
  return verifyPreviewToken(getPreviewConfig(), store.get(PREVIEW_COOKIE)?.value);
};

/**
 * Second line of defence behind proxy.ts: every protected page calls this before rendering anything.
 * Reading cookies also makes the page dynamic, so it is never prerendered or cached publicly.
 */
export const requirePreviewAccess = async () => {
  if (!(await hasPreviewAccess())) notFound();
};

/** Metadata shared by all unpublished pages. Remove together with the preview guard when publishing. */
export const previewRobots = { index: false, follow: false, nocache: true, noarchive: true, googleBot: { index: false, follow: false, noarchive: true } } as const;

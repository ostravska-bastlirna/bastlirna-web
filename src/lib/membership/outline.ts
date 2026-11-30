import { isTimeout } from "@/lib/http";
import type { OutlineConfig } from "./config";

// Minimal Outline REST client (https://www.getoutline.com/developers). All calls are POST with JSON bodies.

const TIMEOUT_MS = 8000;
const LIST_PAGE_SIZE = 100;
const LIST_MAX_PAGES = 10;

export class OutlineError extends Error {
  constructor(readonly kind: "timeout" | "network" | "http" | "invalid", readonly status?: number) {
    super(`outline_${kind}${status ? `_${status}` : ""}`);
  }
}

type OutlineDocument = { id: string; title: string; url: string; collectionId: string | null; parentDocumentId: string | null; text?: string };
type OutlineCollection = { id: string; permission: string | null; sharing?: boolean };

export type OutlineClient = ReturnType<typeof createOutlineClient>;

export const createOutlineClient = (config: OutlineConfig, fetchImpl: typeof fetch = fetch) => {
  const call = async <T>(method: string, body: Record<string, unknown>, timeoutMs = TIMEOUT_MS): Promise<{ status: number; data?: T }> => {
    const headers: Record<string, string> = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", Accept: "application/json" };
    if (config.accessClientId && config.accessClientSecret) {
      headers["CF-Access-Client-Id"] = config.accessClientId;
      headers["CF-Access-Client-Secret"] = config.accessClientSecret;
    }
    let response: Response;
    try {
      response = await fetchImpl(`${config.url}/api/${method}`, {
        method: "POST", headers, body: JSON.stringify(body), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new OutlineError(isTimeout(error) ? "timeout" : "network");
    }
    if (response.status === 404) return { status: 404 };
    if (!response.ok) throw new OutlineError("http", response.status);
    const json = (await response.json().catch(() => undefined)) as { data?: T } | undefined;
    if (!json || json.data === undefined) throw new OutlineError("invalid", response.status);
    return { status: response.status, data: json.data };
  };

  /** Fails closed unless the collection is private (no workspace-wide permission) and the parent lives in it. */
  const verifyTarget = async () => {
    const [collection, parent] = await Promise.all([
      call<OutlineCollection>("collections.info", { id: config.collectionId }),
      call<OutlineDocument>("documents.info", { id: config.parentDocumentId }),
    ]);
    if (!collection.data || !parent.data) return { ok: false as const, reason: "target_missing" };
    if (collection.data.permission !== null) return { ok: false as const, reason: "collection_not_private" };
    if (parent.data.collectionId !== config.collectionId) return { ok: false as const, reason: "parent_outside_collection" };
    return { ok: true as const };
  };

  const documentUrl = (doc: Pick<OutlineDocument, "url">) => (doc.url.startsWith("http") ? doc.url : `${config.url}${doc.url}`);

  /** Looks the registration up by its document ID (the submission ID) and by its Membership ID in the title. */
  const findRegistration = async (submissionId: string, membershipId: string) => {
    const byId = await call<OutlineDocument>("documents.info", { id: submissionId });
    if (byId.data && byId.data.parentDocumentId === config.parentDocumentId) return byId.data;
    for (let page = 0; page < LIST_MAX_PAGES; page++) {
      const result = await call<OutlineDocument[]>("documents.list", { parentDocumentId: config.parentDocumentId, limit: LIST_PAGE_SIZE, offset: page * LIST_PAGE_SIZE, sort: "createdAt", direction: "DESC" });
      const docs = result.data ?? [];
      const match = docs.find((doc) => doc.title.startsWith(`${membershipId} `));
      if (match) return match;
      if (docs.length < LIST_PAGE_SIZE) break;
    }
    return undefined;
  };

  /** Best-effort: other registrations in the registry that mention the same e-mail. Never throws. */
  const findByEmail = async (email: string) => {
    try {
      const result = await call<{ document: OutlineDocument }[]>("documents.search", { query: `"${email}"`, collectionId: config.collectionId, limit: 10 }, 5000);
      return (result.data ?? []).map((hit) => hit.document).filter((doc) => doc.parentDocumentId === config.parentDocumentId).map((doc) => doc.title.split(" ")[0]);
    } catch {
      return [];
    }
  };

  /**
   * Creates the registration as a published child of the Membership Registry. The collection and parent come only
   * from server configuration. The submission ID is passed as the document ID so a duplicate create collides.
   */
  const createRegistration = async ({ submissionId, title, text }: { submissionId: string; title: string; text: string }) => {
    const result = await call<OutlineDocument>("documents.create", { id: submissionId, title, text, collectionId: config.collectionId, parentDocumentId: config.parentDocumentId, publish: true }, 10000);
    if (!result.data) throw new OutlineError("invalid", result.status);
    if (result.data.collectionId !== config.collectionId || result.data.parentDocumentId !== config.parentDocumentId) throw new OutlineError("invalid", result.status);
    return result.data;
  };

  return { verifyTarget, findRegistration, findByEmail, createRegistration, documentUrl };
};

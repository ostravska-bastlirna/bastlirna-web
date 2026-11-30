// Small helpers shared by Route Handlers.

export const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
} as const;

/** Rejects cross-site posts. Browsers send Origin on POST; Sec-Fetch-Site covers the `Origin: null` case. */
export const isSameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return request.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
};

/** Reads at most `limit` bytes of the body; returns undefined when the body is larger. */
export const readLimitedText = async (request: Request, limit: number) => {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > limit) return undefined;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
};

export const isTimeout = (error: unknown) => error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");

/**
 * Per-instance attempt counter. On Vercel every function instance has its own memory, so this only slows
 * down naive brute force; it is not a guarantee across instances. Pair it with a Vercel WAF rate-limit rule.
 */
export const createAttemptLimiter = (maxAttempts: number, windowMs: number) => {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  return {
    isBlocked: (key: string, now = Date.now()) => {
      const entry = attempts.get(key);
      return Boolean(entry && entry.resetAt > now && entry.count >= maxAttempts);
    },
    record: (key: string, now = Date.now()) => {
      const entry = attempts.get(key);
      if (!entry || entry.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + windowMs });
      else entry.count++;
      if (attempts.size > 5000) attempts.clear();
    },
    reset: (key: string) => attempts.delete(key),
  };
};

/** Client address as seen by Vercel; used only as an in-memory limiter key, never logged. */
export const clientKey = (request: Request) =>
  request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

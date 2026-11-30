import { describe, expect, it, vi } from "vitest";
import { createOutlineClient, OutlineError } from "./outline";

const COLLECTION = "11111111-1111-4111-8111-111111111111";
const PARENT = "22222222-2222-4222-8222-222222222222";
const config = { url: "https://outline.example", apiKey: "key", collectionId: COLLECTION, parentDocumentId: PARENT, accessClientId: "cf-id", accessClientSecret: "cf-secret" };

type Handler = (method: string, body: Record<string, unknown>) => Response | Promise<Response>;

const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });

const fakeFetch = (handler: Handler) =>
  vi.fn(async (url: string | URL | Request, init?: RequestInit) => handler(String(url).split("/api/")[1], JSON.parse(String(init?.body ?? "{}")))) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe("Outline client", () => {
  it("creates the document only in the configured collection and parent, with the submission ID", async () => {
    const fetchImpl = fakeFetch((method, body) => ok({ id: body.id, title: body.title, url: "/doc/x", collectionId: body.collectionId, parentDocumentId: body.parentDocumentId }));
    const client = createOutlineClient(config, fetchImpl);
    await client.createRegistration({ submissionId: "sub-id", title: "MEM-1 – A", text: "body" });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit & { body: string }];
    expect(url).toBe("https://outline.example/api/documents.create");
    expect(JSON.parse(init.body)).toEqual({ id: "sub-id", title: "MEM-1 – A", text: "body", collectionId: COLLECTION, parentDocumentId: PARENT, publish: true });
    expect(init.headers).toMatchObject({ Authorization: "Bearer key", "CF-Access-Client-Id": "cf-id", "CF-Access-Client-Secret": "cf-secret" });
  });

  it("rejects a created document that ended up elsewhere", async () => {
    const client = createOutlineClient(config, fakeFetch(() => ok({ id: "x", title: "t", url: "/doc/x", collectionId: "other", parentDocumentId: PARENT })));
    await expect(client.createRegistration({ submissionId: "x", title: "t", text: "" })).rejects.toBeInstanceOf(OutlineError);
  });

  it("only accepts a private collection with the parent inside it", async () => {
    const run = (permission: string | null, parentCollection = COLLECTION) =>
      createOutlineClient(config, fakeFetch((method) => (method === "collections.info" ? ok({ id: COLLECTION, permission }) : ok({ id: PARENT, collectionId: parentCollection })))).verifyTarget();
    expect(await run(null)).toEqual({ ok: true });
    expect(await run("read")).toEqual({ ok: false, reason: "collection_not_private" });
    expect(await run("read_write")).toEqual({ ok: false, reason: "collection_not_private" });
    expect(await run(null, "elsewhere")).toEqual({ ok: false, reason: "parent_outside_collection" });
  });

  it("finds an existing registration by document ID or by Membership ID in the title", async () => {
    const byId = createOutlineClient(config, fakeFetch(() => ok({ id: "sub", title: "MEM-1 – A", url: "/doc/a", parentDocumentId: PARENT })));
    expect(await byId.findRegistration("sub", "MEM-1")).toMatchObject({ id: "sub" });

    const byTitle = createOutlineClient(config, fakeFetch((method) => (method === "documents.info" ? new Response("", { status: 404 }) : ok([{ id: "z", title: "MEM-1 – A", url: "/doc/z", parentDocumentId: PARENT }]))));
    expect(await byTitle.findRegistration("sub", "MEM-1")).toMatchObject({ id: "z" });

    const none = createOutlineClient(config, fakeFetch((method) => (method === "documents.info" ? new Response("", { status: 404 }) : ok([]))));
    expect(await none.findRegistration("sub", "MEM-1")).toBeUndefined();
  });

  it("maps timeouts, network and HTTP failures to OutlineError", async () => {
    const timeout = createOutlineClient(config, fakeFetch(() => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }));
    await expect(timeout.verifyTarget()).rejects.toMatchObject({ kind: "timeout" });
    const network = createOutlineClient(config, fakeFetch(() => { throw new TypeError("fetch failed"); }));
    await expect(network.verifyTarget()).rejects.toMatchObject({ kind: "network" });
    const http = createOutlineClient(config, fakeFetch(() => new Response("", { status: 502 })));
    await expect(http.verifyTarget()).rejects.toMatchObject({ kind: "http", status: 502 });
  });

  it("returns no duplicates when search fails", async () => {
    const client = createOutlineClient(config, fakeFetch(() => new Response("", { status: 500 })));
    expect(await client.findByEmail("a@b.cz")).toEqual([]);
  });

  it("never modifies existing documents", async () => {
    const fetchImpl = fakeFetch((method, body) => ok(method === "documents.create" ? { ...body, url: "/doc/x" } : []));
    const client = createOutlineClient(config, fetchImpl);
    await client.createRegistration({ submissionId: "s", title: "t", text: "x" });
    await client.findRegistration("s", "MEM-1").catch(() => undefined);
    const methods = (fetchImpl.mock.calls as [string][]).map(([url]) => url.split("/api/")[1]);
    expect(methods.some((method) => /update|delete|move|archive/.test(method))).toBe(false);
  });
});

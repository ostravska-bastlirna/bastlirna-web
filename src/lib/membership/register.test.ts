import { describe, expect, it, vi } from "vitest";
import type { RegistrationConfig } from "./config";
import { OutlineError, type OutlineClient } from "./outline";
import { registerMembership, type RegisterDeps } from "./register";
import { SUBMISSION_ID, validInput } from "./test-fixtures";

const liveConfig: RegistrationConfig = {
  mode: "live",
  outline: { url: "https://outline.example", apiKey: "k", collectionId: "11111111-1111-4111-8111-111111111111", parentDocumentId: "22222222-2222-4222-8222-222222222222" },
  turnstileSecret: "secret",
};

type Doc = { url: string; title: string };

type CreateArgs = { submissionId: string; title: string; text: string };

const fakeOutline = (overrides: Partial<Record<keyof OutlineClient, unknown>> = {}) => {
  const docs = new Map<string, Doc>();
  const client = {
    verifyTarget: vi.fn(async () => ({ ok: true as const })),
    findRegistration: vi.fn(async (submissionId: string) => docs.get(submissionId)),
    findByEmail: vi.fn(async () => [] as string[]),
    createRegistration: vi.fn(async ({ submissionId, title }: CreateArgs) => {
      const doc = { id: submissionId, title, url: `/doc/${submissionId}`, collectionId: "c", parentDocumentId: "p" };
      docs.set(submissionId, doc);
      return doc;
    }),
    documentUrl: (doc: { url: string }) => `https://outline.example${doc.url}`,
  };
  Object.assign(client, overrides);
  return { client, docs };
};

const setup = (overrides: Partial<RegisterDeps> = {}, outlineOverrides: Partial<Record<keyof OutlineClient, unknown>> = {}) => {
  const { client, docs } = fakeOutline(outlineOverrides);
  const sendNotifications = vi.fn(async () => [{ name: "confirmation_email", ok: true }]);
  const log = vi.fn();
  const deps: RegisterDeps = { config: liveConfig, outline: client as unknown as OutlineClient, verifyTurnstile: vi.fn(async () => true), sendNotifications, log, ...overrides };
  return { deps, outline: client, docs, sendNotifications, log };
};

describe("registerMembership", () => {
  it("stores the registration in Outline and then notifies", async () => {
    const { deps, outline, sendNotifications } = setup();
    const result = await registerMembership(validInput(), deps);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, membershipId: expect.stringMatching(/^MEM-/) });
    expect(outline.createRegistration).toHaveBeenCalledTimes(1);
    expect(outline.createRegistration.mock.invocationCallOrder[0]).toBeLessThan(sendNotifications.mock.invocationCallOrder[0]);
  });

  it("is off when registrations are disabled", async () => {
    const { deps, outline } = setup({ config: { mode: "disabled" } });
    expect((await registerMembership(validInput(), deps)).status).toBe(503);
    expect(outline.createRegistration).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input without touching Outline", async () => {
    const { deps, outline } = setup();
    const result = await registerMembership(validInput({ email: "x", discordUsername: "a" }), deps);
    expect(result.status).toBe(422);
    expect(result.body).toEqual({ ok: false, error: { code: "validation", fields: { email: "email", discordUsername: "discordUsername" } } });
    expect(outline.verifyTarget).not.toHaveBeenCalled();
  });

  it("rejects a failed Turnstile check", async () => {
    const { deps, outline } = setup({ verifyTurnstile: vi.fn(async () => false) });
    expect((await registerMembership(validInput(), deps)).body).toEqual({ ok: false, error: { code: "verification" } });
    expect(outline.createRegistration).not.toHaveBeenCalled();
  });

  it("rejects the honeypot", async () => {
    const { deps, outline } = setup();
    expect((await registerMembership(validInput({ website: "spam" }), deps)).status).toBe(400);
    expect(outline.createRegistration).not.toHaveBeenCalled();
  });

  it("fails without notifications when Outline is unavailable", async () => {
    const { deps, sendNotifications } = setup({}, { verifyTarget: vi.fn(async () => { throw new OutlineError("timeout"); }) });
    expect((await registerMembership(validInput(), deps)).body).toEqual({ ok: false, error: { code: "unavailable" } });
    expect(sendNotifications).not.toHaveBeenCalled();
  });

  it("refuses to write into a collection that is not private", async () => {
    const { deps, outline } = setup({}, { verifyTarget: vi.fn(async () => ({ ok: false as const, reason: "collection_not_private" })) });
    expect((await registerMembership(validInput(), deps)).status).toBe(503);
    expect(outline.createRegistration).not.toHaveBeenCalled();
  });

  it("does not create or notify again for an already stored submission", async () => {
    const { deps, outline, sendNotifications } = setup();
    await registerMembership(validInput(), deps);
    const second = await registerMembership(validInput(), deps);
    expect(second.status).toBe(200);
    expect(outline.createRegistration).toHaveBeenCalledTimes(1);
    expect(sendNotifications).toHaveBeenCalledTimes(1);
  });

  it("after an ambiguous create, reports success only when the document is found", async () => {
    const found = setup();
    found.outline.createRegistration.mockImplementationOnce(async ({ submissionId, title }: CreateArgs) => {
      found.docs.set(submissionId, { url: `/doc/${submissionId}`, title });
      throw new OutlineError("timeout");
    });
    expect((await registerMembership(validInput(), found.deps)).status).toBe(200);
    expect(found.outline.createRegistration).toHaveBeenCalledTimes(1);
    expect(found.sendNotifications).toHaveBeenCalledTimes(1);

    const missing = setup();
    missing.outline.createRegistration.mockRejectedValueOnce(new OutlineError("timeout"));
    expect((await registerMembership(validInput(), missing.deps)).body).toEqual({ ok: false, error: { code: "unavailable" } });
    expect(missing.outline.createRegistration).toHaveBeenCalledTimes(1);
    expect(missing.sendNotifications).not.toHaveBeenCalled();
  });

  it("succeeds even when every notification fails", async () => {
    const { deps } = setup({ sendNotifications: vi.fn(async () => { throw new Error("all down"); }) });
    expect((await registerMembership(validInput(), deps)).status).toBe(200);
  });

  it("flags but still stores registrations with an e-mail already in the registry", async () => {
    const { deps, outline } = setup({}, { findByEmail: vi.fn(async () => ["MEM-0000000001"]) });
    await registerMembership(validInput(), deps);
    expect(outline.createRegistration.mock.calls[0][0].text).toContain("Možný duplikát");
  });

  it("concurrent requests with one submission ID target the same document ID (documented limit)", async () => {
    const { deps, outline } = setup();
    await Promise.all([registerMembership(validInput(), deps), registerMembership(validInput(), deps)]);
    const ids = outline.createRegistration.mock.calls.map(([args]: [CreateArgs]) => args.submissionId);
    expect(new Set(ids)).toEqual(new Set([SUBMISSION_ID]));
  });

  it("logs IDs and codes but no personal data", async () => {
    const { deps, log } = setup();
    await registerMembership(validInput(), deps);
    const logged = JSON.stringify(log.mock.calls);
    for (const value of ["test@example.com", "Testovací", "test_user", "Bambu"]) expect(logged).not.toContain(value);
  });
});

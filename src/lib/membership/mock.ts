import type { OutlineClient } from "./outline";

// In-memory stand-ins for local development (`next dev` with MEMBERSHIP_MOCK_INTEGRATIONS=true).
// getRegistrationConfig only returns mode "mock" when NODE_ENV is "development", so this never runs in production.

type StoredDoc = { id: string; title: string; url: string; text: string };

const store = (globalThis as { __membershipMockStore?: Map<string, StoredDoc> }).__membershipMockStore ??= new Map();

export const createMockOutline = (delayMs = 600): OutlineClient => ({
  verifyTarget: async () => ({ ok: true as const }),
  findRegistration: async (submissionId, membershipId) => store.get(submissionId) ?? [...store.values()].find((doc) => doc.title.startsWith(`${membershipId} `)),
  findByEmail: async () => [],
  createRegistration: async ({ submissionId, title, text }) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const doc = { id: submissionId, title, text, url: `/mock/doc/${submissionId}` };
    store.set(submissionId, doc);
    return { ...doc, collectionId: "mock", parentDocumentId: "mock" };
  },
  documentUrl: (doc) => `http://localhost${doc.url}`,
});

export const mockSendNotifications = async () => [
  { name: "confirmation_email", ok: true, skipped: true },
  { name: "core_team_email", ok: true, skipped: true },
  { name: "discord_webhook", ok: true, skipped: true },
];

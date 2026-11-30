import { emptyMembershipInput, type MembershipInput } from "./schema";

export const SUBMISSION_ID = "6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5";

export const validInput = (overrides: Partial<MembershipInput> = {}): MembershipInput => ({
  ...emptyMembershipInput(SUBMISSION_ID),
  turnstileToken: "token",
  name: "Testovací Bastlíř",
  email: "test@example.com",
  discordUsername: "test_user",
  note: "Umím pájet a můžu pomoct s meetupy.",
  ...overrides,
});

import { describe, expect, it } from "vitest";
import { membershipIdFor, membershipSchema } from "./schema";
import { SUBMISSION_ID, validInput } from "./test-fixtures";

const issues = (input: unknown) => {
  const result = membershipSchema.safeParse(input);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join("."), issue.message]));
};

describe("membership schema", () => {
  it("accepts a valid registration", () => {
    const result = membershipSchema.parse(validInput());
    expect(result.name).toBe("Testovací Bastlíř");
    expect(result.note).toContain("pájet");
  });

  it("requires the name, e-mail and Discord username", () => {
    const errors = issues(validInput({ name: "", email: "nope", discordUsername: "a" }));
    expect(errors).toEqual({ name: "required", email: "email", discordUsername: "discordUsername" });
  });

  it("keeps the note optional", () => {
    expect(issues(validInput({ note: "" }))).toEqual({});
  });

  it("strips the leading @ from Discord usernames", () => {
    expect(membershipSchema.parse(validInput({ discordUsername: "@test_user" })).discordUsername).toBe("test_user");
  });

  it("limits field lengths", () => {
    expect(issues(validInput({ note: "x".repeat(2001) }))).toHaveProperty("note", "tooLong");
    expect(issues(validInput({ name: "x".repeat(81) }))).toHaveProperty("name", "tooLong");
  });

  it("strips control and bidi characters and normalises newlines", () => {
    const result = membershipSchema.parse(validInput({ note: "a\u0000b\u202Ec\r\nd" }));
    expect(result.note).toBe("abc\nd");
  });

  it("rejects a missing submission ID", () => {
    expect(issues(validInput({ submissionId: "not-a-uuid" }))).toHaveProperty("submissionId");
  });

  it("derives a stable, non-sequential membership ID", async () => {
    const id = await membershipIdFor(SUBMISSION_ID);
    expect(id).toMatch(/^MEM-[0-9A-F]{10}$/);
    expect(await membershipIdFor(SUBMISSION_ID)).toBe(id);
    expect(await membershipIdFor("6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e6")).not.toBe(id);
  });
});

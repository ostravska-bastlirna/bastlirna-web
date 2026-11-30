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
    expect(result.equipmentDetails).toContain("Bambu");
  });

  it("requires the basics, one area and the commitment", () => {
    const errors = issues(validInput({ name: "", email: "nope", discordUsername: "a", areas: [], commitmentConfirmed: false as never }));
    expect(errors).toMatchObject({ name: "required", email: "email", discordUsername: "discordUsername", areas: "areasRequired", commitmentConfirmed: "confirmRequired" });
  });

  it("strips the leading @ from Discord usernames", () => {
    expect(membershipSchema.parse(validInput({ discordUsername: "@test_user" })).discordUsername).toBe("test_user");
  });

  it("requires conditional fields only when their trigger is selected", () => {
    expect(issues(validInput({ areas: ["other"] }))).toHaveProperty("areasOther", "required");
    expect(issues(validInput({ monthlyContribution: "custom" }))).toHaveProperty("monthlyCustomAmount", "required");
    expect(issues(validInput({ contributionConditions: ["other"] }))).toHaveProperty("contributionConditionsOther", "required");
    expect(issues(validInput({ equipmentOffer: "yes", equipmentDetails: "  " }))).toHaveProperty("equipmentDetails", "equipmentRequired");
  });

  it("drops values of hidden conditional fields", () => {
    const result = membershipSchema.parse(validInput({ areas: ["projects"], areasOther: "skryté", monthlyContribution: "none", monthlyCustomAmount: 900 }));
    expect(result.areasOther).toBe("");
    expect(result.monthlyCustomAmount).toBe("");
  });

  it("drops the equipment description when the answer is not yes", () => {
    const result = membershipSchema.parse(validInput({ equipmentOffer: "no", equipmentDetails: "skryté" }));
    expect(result.equipmentDetails).toBe("");
  });

  it("limits field lengths", () => {
    expect(issues(validInput({ experience: "x".repeat(2001) }))).toHaveProperty("experience", "tooLong");
    expect(issues(validInput({ name: "x".repeat(81) }))).toHaveProperty("name", "tooLong");
  });

  it("validates financial amounts", () => {
    expect(issues(validInput({ oneTimeContribution: -5 }))).toHaveProperty("oneTimeContribution");
    expect(issues(validInput({ monthlyContribution: "custom", monthlyCustomAmount: 2.5 }))).toHaveProperty("monthlyCustomAmount");
    expect(membershipSchema.parse(validInput({ monthlyContribution: "custom", monthlyCustomAmount: "800" as never })).monthlyCustomAmount).toBe(800);
  });

  it("strips control and bidi characters and normalises newlines", () => {
    const result = membershipSchema.parse(validInput({ experience: "a\u0000b\u202Ec\r\nd" }));
    expect(result.experience).toBe("abc\nd");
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

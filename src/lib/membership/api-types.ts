// Response contract of POST /api/membership, shared by the route and the client form.

export type MembershipErrorCode =
  | "bad_request"
  | "payload_too_large"
  | "validation"
  | "verification"
  | "unauthorized"
  | "disabled"
  | "rate_limited"
  | "unavailable";

export type MembershipApiResponse =
  | { ok: true; membershipId: string }
  | { ok: false; error: { code: MembershipErrorCode; fields?: Record<string, string> } };

// Content data for the /hackerspace page. Texts live in src/messages/cs.json under "hackerspace".

export const POLL_SOURCE_URL = "https://anonylist.app/p/ce8s-5veq";

/** Results of community poll #1. Votes, not confirmed members. Do not add numbers that are not in the poll. */
export const POLL_RESULTS = [
  { key: "makerspace", yes: 10, total: 11 },
  { key: "projects", yes: 9, total: 11 },
  { key: "access", yes: 8, total: 10 },
  { key: "printing", yes: 8, total: 10 },
  { key: "selfHosted", yes: 7, total: 10 },
  { key: "electronics", yes: 6, total: 10 },
] as const;

export const FACILITIES = ["access", "printing", "electronics", "infrastructure"] as const;

export const ROADMAP_PHASES = ["community", "resources", "spaces", "funding", "opening"] as const;

export type RoadmapPhase = (typeof ROADMAP_PHASES)[number];

/** Change this to move the roadmap forward; the component derives everything else. */
export const CURRENT_PHASE: RoadmapPhase = "community";

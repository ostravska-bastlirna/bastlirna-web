# Public membership implementation plan

**Goal:** Publish membership pages and remove preview sessions and enable flags, as requested in this chat.
**Architecture:** Public pages and API; registration availability depends on valid integration configuration. Preserve Origin checks, Turnstile, rate limits, private Outline storage and optional Discord.
**Tech stack:** Next.js App Router, TypeScript, next-intl, Vitest.

## Steps

- [x] Update configuration, page and API tests to require anonymous access without enable flags; run them and confirm failures.
- [x] Remove preview routes, helpers, proxy, UI and obsolete tests. Remove the registration enable check; preserve integration validation and development-only mock mode.
- [x] Expose membership links and indexable metadata; add public sitemap. Update env example and operational documentation.
- [x] Run tests, lint, typecheck and production build; inspect resulting routes and review diff.

## Review focus

Missing integration configuration must fail closed without affecting page access. Cross-origin and oversized API requests must remain rejected. Mock integrations must remain unavailable in production. Discord remains optional. Existing privacy placeholders cannot be replaced with invented legal facts.

Validation: RED confirmed 10 expected failures; GREEN 13 targeted tests; full suite 68 passing; lint and typecheck passed. Independent review found no actionable regression. Production build passed with `next build --webpack` after the default Turbopack build stalled. HTTP checks on the production server: public pages and sitemap 200 without cookies, retired preview routes 404, cross-origin API POST 403. Existing privacy placeholders remain unchanged.

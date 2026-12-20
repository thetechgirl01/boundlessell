# Development notes

## Audit record

- Repository: `https://github.com/thetechgirl01/boundlessell.git`
- Starting state: initial commit only, with `README.md`.
- Runtime: Node.js 22.23.4 and npm 10.9.9 detected.
- No `assets/logo.png` was present at audit time.
- No AWS resources were created and no deployment was performed.

## Milestone 1 acceptance

- [x] Local React/TypeScript/Vite foundation.
- [x] Responsive application shell and navigation.
- [x] Design tokens and accessible button/label patterns.
- [x] Explicit preview-data boundary in product copy and documentation.
- [x] Architecture and product requirement notes.
- [x] Dependencies installed from the committed npm lockfile with `npm ci`.
- [x] TypeScript compilation and Vite production build pass.
- [x] `npm audit --audit-level=moderate` reports zero vulnerabilities.
- [x] Static accessibility review fixed the unlabeled account-menu button.
- [ ] Full Playwright browser screenshots: blocked because the available host is reported as `mac13`, which the current Playwright Chromium package does not support.

## Verification record

The local Vite server responded successfully on `http://localhost:5173/` and returned the expected HTML entry point. Playwright was available as a temporary tool, but its Chromium launch could not be completed: `Playwright does not support chromium on mac13`. No browser screenshot or end-to-end click result is claimed from this environment. Source-level interaction checks cover the sidebar navigation state changes and mobile navigation open/close handlers; a real-browser pass should be repeated on a supported macOS host before release.

## Next implementation decisions

Authentication and persistent data should be introduced together so that ownership rules exist before business records or uploads are exposed. Use schema validation at the function boundary and test owner isolation before adding AI or external retrieval.

## Milestone 2 acceptance

- [x] Local Express API and SQLite persistence.
- [x] Registration, local email verification, login, logout and recovery flows.
- [x] Secure scrypt password hashing and opaque HttpOnly session cookies.
- [x] Persistent user profile view/update.
- [x] Multiple-business data model with create, list and update screens.
- [x] Backend ownership enforcement and authentication tests.
- [x] No AWS resources, Amplify configuration or deployment.

## Milestone 3 acceptance

- [x] Expansion project create, list, retrieve, update, delete and active selection.
- [x] Project-to-business ownership validation and foreign-project IDOR tests.
- [x] Maintained searchable ISO country selectors with flags and country-code search.
- [x] Country swap control with same-country prevention.
- [x] Canonical country-pair identity with direction-preserving project fields.
- [x] Project empty, loading, validation and destructive-action confirmation states.
- [x] Dashboard reflects saved active project data without fabricated research metrics.
- [x] No usage restrictions, payments, subscriptions or AWS resources.

## Milestone 3 UI refinement notes

An authenticated account does not automatically receive a business profile, so the Expansion Projects page now loads businesses first, shows an explicit empty-business explanation, and links to business-profile creation. It does not call the project list endpoint when there is no business to attach.

The `Not found.` message was caused by the project list request reaching an older Express process that predated the project routes. The current page converts that specific stale-API response into a restart instruction. A clean `npm run dev:full` start must be used after backend route changes.

## Registration incident verification

The registration route was traced through the full local stack. Express and SQLite were healthy: a clean request through `http://localhost:5173/api/auth/register` returned JSON `201 Created`, inserted the user, and returned a one-time verification path. The defect was in `src/api.ts`: it unconditionally called `response.json()` and converted any non-JSON response into `{}`, after which the UI displayed the generic `Something went wrong.` message. A stale or incorrectly started Vite process can return an HTML fallback instead of proxying `/api`, which triggered that masking behavior in the browser.

The client now distinguishes an unreachable API from a non-JSON HTTP response and gives a safe startup/status message. Registration is atomic across the user and verification-token inserts, duplicate races return a clear `409`, and Express has a safe JSON error boundary. No stack traces, passwords or tokens are sent to the user.

## Milestone 4 acceptance

- [x] Source registry seeded with integration status and official source documentation links.
- [x] Research run, finding, evidence and retrieval-log persistence with owner/project constraints.
- [x] World Bank Indicators adapter with fixed endpoint, timeout, retry and short cache.
- [x] Partial-result workflow with explicit missing-information findings for unintegrated categories.
- [x] Protected research history/detail/run APIs and per-user research rate limit.
- [x] Market intelligence screen with project scope, run history, source registry and evidence citations.
- [x] Automated coverage, persistence, provenance, unsupported-scope and ownership regression tests.
- [x] No AWS resources, Amplify configuration, deployment or AI response simulation.

The World Bank API documentation is available at https://datahelpdesk.worldbank.org/knowledgebase/articles/889392-about-the-indicators-api. Browser automation remains unavailable on this host because the installed Playwright Chromium package does not support `mac13`; no real-browser verification is claimed here.

## Universal foundation expansion

- [x] Additive industry category and business-model catalogs with stable keys.
- [x] Structured classification fields on businesses and projects while preserving legacy fields.
- [x] Legacy cosmetics/skincare records mapped to `beauty_personal_care` when clearly identifiable.
- [x] Worldwide project country selection remains separate from research coverage.
- [x] Module-level research coverage and relevance statuses.
- [x] World Bank evidence generalized to `all_industries` with country-context limitations.
- [x] Regression coverage for digital services, catalog endpoints and worldwide country pairs.

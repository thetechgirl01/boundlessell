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

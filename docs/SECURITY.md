# Security notes

## Implemented in Milestone 2

- Passwords are never stored in plain text; Node `scryptSync` hashes them with a per-user random salt.
- Session cookies are `HttpOnly`, `SameSite=Lax`, path-scoped and `Secure` when `NODE_ENV=production`.
- Only SHA-256 hashes of session, verification and password-reset tokens are stored.
- Protected profile and business endpoints resolve the current user from the server-side session.
- Business SQL queries include both the business ID and authenticated owner ID, preventing ID-only access.
- Request bodies are size-limited and validated before database writes.
- Authentication endpoints have a local per-IP rate limiter.
- Research requests have a local per-user rate limiter; external retrieval uses fixed allowlisted URLs, an eight-second timeout, two attempts and no user-supplied URL.
- Retrieved evidence is stored with provenance and limitations. External source text is displayed as cited content, not executed or treated as an instruction.
- Classification and research coverage are advisory metadata; backend ownership checks remain authoritative for business, project, research and evidence access.
- Responses remove the Express fingerprint and set basic anti-sniffing, frame and referrer headers.
- `.env*`, database files, build outputs and dependencies are excluded from Git.

## Local email strategy

Local development does not send email. Registration and recovery create expiring, one-time tokens. In non-production mode only, the API returns a development link so the flow can be tested without a mail provider. Production mode intentionally omits the link; an approved email delivery adapter is required before production use.

## Known limits

The rate limiter is process-local and resets when the server restarts. There is no CSRF token because the current session cookie is `SameSite=Lax` and the local API is same-origin through Vite's proxy; a production deployment should add an explicit CSRF strategy if cross-site requests or non-browser clients are introduced. SQLite is appropriate for local development and a single process, not a multi-instance production deployment without a deliberate migration.

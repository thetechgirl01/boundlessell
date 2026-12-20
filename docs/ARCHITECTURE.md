# Architecture

## Current state

Milestone 2 adds a local Node/Express API and SQLite persistence beside the existing React/Vite client. The client uses Vite's `/api` development proxy; the API owns authentication, validation and authorization. No AWS services or external identity providers are used.

## Target state

The data model is designed around tenant ownership: `User` → `Business` → `ExpansionProject`, `ResearchRun`, `EvidenceRecord`, `Requirement`, `Document`, `RoadmapTask` and `Report`. Milestone 4 adds `SourceRegistry`, `ResearchRun`, `ResearchFinding`, `EvidenceRecord`, `FindingEvidence` and `SourceRetrievalLog`. One server-side adapter currently calls the allowlisted World Bank Indicators API. The research engine persists partial results and missing-information findings instead of filling unsupported categories with guesses.

Source retrieval and AI reasoning will be separate steps. Retrieval stores the source URL, title, relevant passage, retrieval timestamp and verification status. The model may summarize a stored passage, but it must not create a citation when retrieval failed.

Private uploads will use S3 object keys scoped by business/project ownership in a future deployment. Every current business read and write enforces the authenticated user ID in the SQL query. OpenAI credentials, document extraction and PDF generation remain server-side.

Scheduled monitoring can be added with EventBridge and a server function after the supported source registry is defined. It should create a review item first; it must not notify users from an unverified model guess.

## Boundaries

- Client: presentation, forms, optimistic UI and accessible navigation.
- Auth/data: local Express endpoints, SQLite and owner-scoped SQL queries for Milestone 2.
- Server functions: retrieval adapters, validation, AI orchestration, reports and audit events.
- Storage: local database now; private object storage is a later boundary.
- Observability: CloudWatch logs with request IDs and redacted errors.

## Universal business and research boundary

`POST /api/projects/:id/research` validates project ownership and coverage before running modules sequentially. Businesses have an extensible category, specific-industry description and business model. The existing legacy `industry`, `products`, `product_category` and `product_description` fields remain available for compatibility. Country selection uses the maintained ISO dataset worldwide; research availability is evaluated separately per module.

The research module contract provides a key, label, description, relevance decision, coverage status and optional runner. The current real integration is the World Bank module, which retrieves population and GDP indicators as general country-level context for any industry. It does not establish product or service demand, market size, trade, competitors or regulatory obligations. Other modules report `partial`, `official_guidance_only`, `unavailable` or `not_relevant` without fabricating evidence.

The local increment uses one coherent SQLite data layer and avoids an ORM or a second database service. A later AWS deployment can replace the persistence adapter without changing the domain model or API contracts.

## Project and country decisions

Projects keep origin and destination ISO alpha-2 codes separately because future research is directional. `countryPairIdentity` is a deterministic, sorted `CODE-CODE` value used only as the future billing/usage identity; no credits or payments are implemented. The country selector and backend validation use the maintained `countries-list` package. The browser consumes only name, ISO code, generated flag and search text fields.

One `active_projects` row per user stores the selected project. Creating a first project selects it automatically. Deleting the active project selects the most recently updated remaining project, and deleting a project never deletes its business because the project-to-business foreign key uses `ON DELETE RESTRICT`.

## Authentication decisions

- Passwords use Node's built-in `scryptSync` with a random salt and constant-time comparison.
- Sessions are random opaque tokens. Only a SHA-256 token hash is stored in SQLite; the raw token is sent in an `HttpOnly`, `SameSite=Lax` cookie.
- Sessions expire after 14 days and are deleted on logout, password reset, or expiry.
- Local email verification and recovery return one-time development links in the API response. A production email provider is intentionally not configured; production mode omits those links.
- Authentication endpoints have a small in-memory rate limiter for local abuse resistance. It is not a distributed production limiter.

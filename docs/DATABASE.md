# Local database

Milestone 2 uses SQLite through `better-sqlite3`. The default database is `data/boundlessell.sqlite`, which is ignored by Git. The database is initialized automatically when the API starts; the schema uses `CREATE TABLE IF NOT EXISTS` so startup is repeatable without destructive migrations.

## Tables

- `users`: account identity, scrypt password hash, verification state and timestamps. Email is unique case-insensitively.
- `sessions`: hashed opaque session tokens, owner and expiry.
- `email_verification_tokens`: hashed one-time verification tokens and expiry.
- `password_reset_tokens`: hashed one-time recovery tokens, expiry and consumption timestamp.
- `businesses`: business profile fields owned by a user. The owner foreign key and owner-scoped queries support multiple businesses per user.
- `industry_categories`: extensible category keys, labels, descriptions, parent categories and active status.
- `business_models`: extensible business-model keys and descriptions.
- `projects`: directional expansion projects owned by a user and attached to that user's business. It stores separate origin/destination codes and a canonical country-pair identity. Project names are unique per owner/business.
- `active_projects`: one selected project per user, with cascade cleanup when a project is deleted.
- `research_modules`: module definitions for demand, trade, compliance, digital services and other research areas.
- `source_module_coverage`: source/module coverage metadata without requiring a row for every country/category combination.
- `source_registry`: source metadata, adapter key, supported coverage and integration status.
- `research_runs`: owner/project-scoped research requests, status, coverage status and limitations.
- `research_findings`: categorized findings with explicit finding and confidence labels.
- `evidence_records`: copied source metadata, passage/data reference, applicability, retrieval time and limitations.
- `finding_evidence`: many-to-many links between findings and cited evidence.
- `source_retrieval_logs`: adapter URL, outcome, HTTP status, timing and safe error message.

Foreign keys are enabled and business/session/token rows are deleted when their user is deleted. No credentials or raw authentication tokens are persisted.

Research rows are scoped by both `owner_id` and `project_id`, with foreign keys and cascade cleanup. Evidence stores provenance at write time so later source metadata changes do not silently rewrite an old finding. `module_key` identifies which research capability produced each evidence record.

## Project constraints

Project status is constrained to `planning`, `active`, `on_hold` or `completed`. Project routes validate that country codes exist in the maintained ISO dataset, reject equal origin/destination countries, and calculate the canonical pair identity in application code. All project queries include the authenticated owner ID.

## Configuration

Copy `.env.example` to `.env.local` if you need a custom local path. The default setup requires no environment file:

```bash
npm run dev:server
```

For a clean local database, stop the server and remove only `data/boundlessell.sqlite` and its SQLite WAL/SHM files, then start the API again. This is local development data only.

# Local database

Milestone 2 uses SQLite through `better-sqlite3`. The default database is `data/boundlessell.sqlite`, which is ignored by Git. The database is initialized automatically when the API starts; the schema uses `CREATE TABLE IF NOT EXISTS` so startup is repeatable without destructive migrations.

## Tables

- `users`: account identity, scrypt password hash, verification state and timestamps. Email is unique case-insensitively.
- `sessions`: hashed opaque session tokens, owner and expiry.
- `email_verification_tokens`: hashed one-time verification tokens and expiry.
- `password_reset_tokens`: hashed one-time recovery tokens, expiry and consumption timestamp.
- `businesses`: business profile fields owned by a user. The owner foreign key and owner-scoped queries support multiple businesses per user.

Foreign keys are enabled and business/session/token rows are deleted when their user is deleted. No credentials or raw authentication tokens are persisted.

## Configuration

Copy `.env.example` to `.env.local` if you need a custom local path. The default setup requires no environment file:

```bash
npm run dev:server
```

For a clean local database, stop the server and remove only `data/boundlessell.sqlite` and its SQLite WAL/SHM files, then start the API again. This is local development data only.

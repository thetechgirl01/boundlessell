# Borderless Sell

Borderless Sell is an evidence-driven intelligence workspace for businesses preparing to expand into international markets. It supports product businesses, software and SaaS companies, digital businesses and professional services across worldwide country pairs.

This repository currently contains Milestone 4: a local-first product foundation with functional authentication, account profiles, business profiles, expansion project management and a provenance-first market intelligence workflow. It is intentionally free of fabricated market statistics, regulatory claims, customer metrics and credentials. The first integrated provider is the credential-free World Bank Indicators API for directional country-level indicators; product-specific trade, demand, competitor and regulatory retrieval remain explicit gaps.

## Product direction

The platform is designed around one expansion project:

1. A business defines its product, origin and target market.
2. Borderless Sell retrieves reputable sources and stores claims in an Evidence Ledger.
3. The workspace separates verified findings, estimates, assumptions and unknowns.
4. The business compares market fit, compliance readiness and landed cost.
5. The system turns gaps into a tracked market-entry roadmap and a shareable report.

## Technology direction

- React, TypeScript and Vite for the local web application.
- Tailwind-compatible design tokens are represented in CSS now; a utility layer can be added when the component surface is larger.
- Express and SQLite for the local API, accounts and business data in the current milestone.
- Node's built-in `scrypt` and opaque database-backed cookies for local identity and sessions.
- `countries-list` for maintained ISO 3166-1 country names, codes and flag generation.
- Server-side TypeScript functions for source retrieval, AI orchestration, document analysis and PDF generation.
- AWS deployment and managed identity are deliberately not configured in Milestone 2.
- OpenAI is an optional server-side provider behind an adapter; no API key belongs in the browser.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the working design and next milestones.

## Local development

Prerequisites: Node.js 20+ and npm 10+.

```bash
npm install
npm run dev:full
```

This starts the local API on `http://127.0.0.1:3001` and the Vite client on the local URL shown in the terminal. Authentication and business data persist in `data/boundlessell.sqlite`. No AWS resources or paid services are created by this repository state.

Useful commands:

```bash
npm run build
npm run preview
npm run typecheck
npm run test:server
```

For a reproducible clean install, use `npm ci` after cloning; the committed `package-lock.json` is the source of truth for resolved versions.

## Environment and security

The defaults in `.env.example` are sufficient for local development. Use a non-committed `.env.local` for overrides. Never put database credentials, session secrets or AI provider keys in frontend code or commit them to Git. Local email verification and recovery use development links returned by the local API; no email is sent.

## Status

Implemented: responsive application shell, authentication, secure local sessions, email verification/recovery test flows, user profiles, owner-scoped business profiles, expansion projects, searchable country selectors, active-project selection and backend tests.

Milestone 4 adds saved research runs, an extensible industry taxonomy, business-model classification, module-level coverage, a source registry and an Evidence Ledger. Research is partial by design: every run records coverage limits, retrieval status, source URL, passage/data reference and retrieval time. No AI responses or unsupported market claims are simulated.

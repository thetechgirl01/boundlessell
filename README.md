# Borderless Sell

Borderless Sell is an evidence-driven intelligence workspace for businesses preparing to expand into international markets. The initial product focus is cosmetics and skincare businesses operating between Nigeria, Canada, the United Kingdom and the European Union.

This repository currently contains Milestone 1: the local-first product foundation and dashboard shell. It is intentionally free of fabricated market statistics, regulatory claims, customer metrics and credentials. Research, compliance, trade calculations, document storage and AI features will be connected in later milestones behind server-side services.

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
- AWS Amplify Hosting for deployment.
- Amazon Cognito / Amplify Auth for identity.
- Amplify Data backed by a relational model for business, projects, findings and roadmap data.
- Amplify Storage / Amazon S3 for private documents.
- Server-side TypeScript functions for source retrieval, AI orchestration, document analysis and PDF generation.
- OpenAI is an optional server-side provider behind an adapter; no API key belongs in the browser.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the working design and next milestones.

## Local development

Prerequisites: Node.js 20+ and npm 10+.

```bash
npm install
npm run dev
```

The application starts at the local Vite URL shown in the terminal. The current shell uses local prototype data only. No AWS resources or paid services are created by this repository state.

Useful commands:

```bash
npm run build
npm run preview
```

For a reproducible clean install, use `npm ci` after cloning; the committed `package-lock.json` is the source of truth for resolved versions.

## Environment and security

There are no required environment variables in Milestone 1. Future server integrations must use a non-committed `.env.local` file and a documented `.env.example`. Never put Cognito secrets, database credentials or AI provider keys in frontend code or commit them to Git.

## Status

Implemented: repository audit, architecture documentation, design tokens, responsive application shell, dashboard navigation and honest empty/preview states.

Next: authentication and business profiles, then project creation and persistent data.

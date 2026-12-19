# Architecture

## Current state

Milestone 1 is a browser-only React/Vite shell using local, explicitly labelled preview data. It proves the navigation and visual language without pretending that research or compliance data has been retrieved.

## Target state

The web client will authenticate with Cognito through Amplify Auth and call server-side functions for all sensitive operations. The data model is designed around tenant ownership: `User` → `Business` → `ExpansionProject` → `ResearchRun`, `EvidenceClaim`, `Requirement`, `Document`, `RoadmapTask` and `Report`.

Source retrieval and AI reasoning will be separate steps. Retrieval stores the source URL, title, relevant passage, retrieval timestamp and verification status. The model may summarize a stored passage, but it must not create a citation when retrieval failed.

Private uploads use S3 object keys scoped by business/project ownership. Every read and write enforces the authenticated subject and business membership on the server. OpenAI credentials, document extraction and PDF generation remain server-side.

Scheduled monitoring can be added with EventBridge and a server function after the supported source registry is defined. It should create a review item first; it must not notify users from an unverified model guess.

## Boundaries

- Client: presentation, forms, optimistic UI and accessible navigation.
- Auth/data: Amplify Auth and Amplify Data with owner/group authorization.
- Server functions: retrieval adapters, validation, AI orchestration, reports and audit events.
- Storage: Amplify Storage/S3 with private access paths.
- Observability: CloudWatch logs with request IDs and redacted errors.

The first production increment should use one coherent Amplify data layer and avoid adding a second ORM or a separate database service without a measured need.

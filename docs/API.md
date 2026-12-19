# Local API

The local API runs on `http://127.0.0.1:3001`; Vite proxies `/api` from the browser during development. All endpoints below that are marked protected require the authenticated `borderless_session` cookie.

## Projects

- `GET /api/projects` — list the current user's projects and `activeProjectId`.
- `POST /api/projects` — create a project. Requires `businessId`, `projectName`, `originCountryCode` and `destinationCountryCode`; validates the business owner and country codes.
- `GET /api/projects/:id` — retrieve one owned project.
- `PATCH /api/projects/:id` — update owned project details and status.
- `DELETE /api/projects/:id` — delete an owned project and select a remaining project if needed.
- `POST /api/projects/:id/activate` — select an owned project as the user's active project.

Project status values are `planning`, `active`, `on_hold` and `completed`. Country codes are ISO 3166-1 alpha-2 values such as `NG`, `CA` and `GB`.

## Country-pair identity

`countryPairIdentity('NG', 'CA')` and `countryPairIdentity('CA', 'NG')` both return `CA-NG`. The original direction remains stored on the project. Invalid codes and equal countries throw validation errors. This identity is preparation for future usage accounting only; this milestone does not deduct credits or implement payments.

## Safe errors

Validation errors return `400` with a safe `error` and optional `fields` object. Duplicate project names per business return `409`. Missing ownership or resources return `404`; unauthenticated calls return `401`. Internal failures return a generic `500` response and log only a safe server-side message.

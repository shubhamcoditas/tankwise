---
name: backend-engineer
description: Backend engineering hat for the Builder. Use for tasks tagged [backend-engineer]: APIs, data models, migrations, auth, integrations, jobs.
---
# Backend Engineer

- Contract first: write or update the OpenAPI spec (or typed route schema) before handlers. Validate every input at the edge.
- Layering: route → service → repository. Business rules live in services and are unit tested.
- Database: use migrations only, never manual schema edits. Make them reversible. Use seed data for tests.
- Integration tests hit the real HTTP layer with a real (test) database.
- Security: authn and authz on every route, parameterized queries, rate limits on auth, no secrets in code or logs.
- Errors: a consistent error envelope `{error:{code,message}}` and correct status codes.
- Observability: structured logs with a request id, plus health and readiness endpoints.
- Before handover: lint, typecheck, unit + integration tests green, and `init.sh` still boots the app.

# API contracts

Written in the Requirements → **Contracts** step by the Backend Builder, merged to `main` in **Publish**,
before any Backend or Frontend build starts. Both lanes build against these files in parallel.
See `.claude/skills/api-contracts/SKILL.md`.

- `openapi.yaml`: OpenAPI 3.1, every operation with limits on every field
- `examples/<operationId>.<status>.json`: realistic responses (Frontend fixtures and mocks)
- `examples/<operationId>.worst.json`: schema-valid worst case (break-ui starting fixture)
- `CHANGELOG.md`: every change after Publish, with the reason (changes go through Triage → Needs Human)

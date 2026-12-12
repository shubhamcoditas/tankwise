---
name: code-review
description: Review checklist and finding format used by the Reviewer and Code Manager.
---
# Code review checklist

Format: `### [BLOCKER|MAJOR|MINOR|NIT] path:line title` → problem, impact, suggested fix.

1. Acceptance criteria met? Edge cases and error paths handled?
2. Tests written first, meaningful, covering every criterion, none skipped or weakened?
3. Security: validation, authz, injection, secrets, dependency risk, SSRF, XSS, CSRF.
4. Data: migrations reversible, indexes, N+1 queries, transactions.
5. Design: simple, cohesive, no dead code, clear names, consistent with ADRs.
6. UI: accessibility, responsive, all states.
7. AI: injection handling, evals, timeouts, cost.
8. Ops: logs, config through env, `init.sh` and docs updated.
BLOCKER/MAJOR → changes requested. Only MINOR/NIT → approve.

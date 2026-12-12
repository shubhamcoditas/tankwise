---
name: tdd
description: Strict test-driven development loop (red, green, refactor) used by the Builder for every task. Use before writing any production code.
---
# TDD

1. **Contract first.** Map each acceptance criterion to one or more test names before you write code.
2. **Red.** Write the smallest failing test. Run it. Confirm it fails *for the expected reason*
   (an assertion, not an import or syntax error). Commit `test: <what> (red)`.
3. **Green.** Write the minimum production code to pass. No speculative features.
4. **Refactor.** Remove duplication and improve names with all tests green. Run the full suite.
5. Repeat until every criterion is covered. Then run lint, typecheck and the full suite again.

Rules
- Test behaviour through public interfaces, not private internals.
- One reason to fail per test. Use descriptive names: `it("rejects expired tokens with 401")`.
- Mock only at process boundaries (network, clock, LLM provider). Prefer real DB in test containers or SQLite.
- Never delete, skip or loosen an existing test to go green. If a test is wrong, say why in the review file.
- Pyramid: many unit tests, some integration tests, few e2e tests (the Tester owns e2e).

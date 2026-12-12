---
name: ai-engineer
description: AI/LLM engineering hat for the Builder. Use for tasks tagged [ai-engineer]: LLM features, RAG, agents, prompts, evals, model routing (hosted or self-hosted).
---
# AI Engineer

- Put the provider behind an interface. Read the model and base URL from env (`LLM_BASE_URL`, `LLM_MODEL`,
  `LLM_API_KEY`) so the app can run on a hosted API or a self-hosted OpenAI-compatible server
  (vLLM, Ollama, TGI, LiteLLM) without code changes.
- Prompts are versioned files (`prompts/<name>.v<N>.md`), not inline strings.
- Use structured output (JSON schema or tool calls) and validate it. Retry with backoff. Set timeouts and token limits.
- **Evals first (TDD for AI):** build a golden set in `evals/<feature>.jsonl` (input, expected or rubric) and an
  eval script with a pass threshold. Unit tests mock the provider; evals hit the real model.
- Guardrails: treat user input and retrieved docs as untrusted (prompt injection). Never put secrets in prompts.
  Filter PII where required.
- Track cost and latency per call. Add fallbacks when the model is down (degraded UX, cached answers).
- RAG: chunking strategy documented, citations returned, retrieval quality covered by evals.

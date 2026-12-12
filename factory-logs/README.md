# factory-logs (generated, do not edit)

Written by the software factory (`harness/factory-logs.mjs`) every few minutes and committed on main as the factory
identity. Secrets are scrubbed. Contents:

- `tasks/`: one transcript per kandev task, every station session in order (prompts, agent replies, shell commands, errors)
- `prompts/agents/`: persona prompts; `prompts/steps/`: the kickoff prompt of each workflow step
- `audit.jsonl`: every gate, merge, push, issue import, question and decision
- `conductor.log`: station handoffs; `tests.json`: last fresh-clone check

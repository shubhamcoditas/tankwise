---
name: factory-floor
description: How to report status events to the Factory Floor dashboard from inside an agent session.
---
# Factory Floor reporting

The kandev bridge posts board state (stage, progress, agents, heartbeat) automatically.
Use the `ff` CLI only for facts that only you know:

```bash
FF="${FACTORY_HOME:-$HOME/Workspace/software-factory}/harness/bin/ff"
$FF now "Builder: writing failing tests for login API"   # what you are doing
$FF tests 42 1                                          # Tester: passed failed
$FF artifact "PRD auth" factory/prd/01-auth.md           # documents and releases
$FF human "Need decision: SSO provider"                  # escalation to a human
```
Never call `ff done`. It is reserved for the human who ships the final product.
Never echo the token or read `.env` of the factory.

# COUNCIL

**One invocation. Multiple minds. One direction.**

Council is a local-first, model-agnostic MCP server and CLI that gives developers independent blind peer review (**Claude, Codex, and Gemini**), authorization-checked engineering directives, evidence-based verification, and portable task continuity across any repository or AI coding host.

## Core Principles
- **Invoke once, stay in flow:** Start or resume a task with `/council` from Claude Code, Codex, Antigravity, or Cursor.
- **Consensus is not correctness:** Reviewer agreement is tracked separately from evidence-backed requirement dispositions (`Satisfied`, `Failed`, `Unverified`, `Not applicable`).
- **Developer authority is structural:** Read-only and restricted sessions construct safe directives programmatically and preserve constraints verbatim.
- **Private & zero-touch:** Session memory lives outside your repository under `~/.council/` so Council never dirties tracked files.

## Eight Council tools
- `council_start` — Establish objective, requirements (`REQ-xx`), boundaries, provider ceiling, and mode (`guided` / `on_demand`).
- `council_ask` — Blind parallel review over one immutable, secret-scanned context packet.
- `council_direct` — Generate the next authorization-checked engineering directive.
- `council_verify` — Evidence-based verification bound to exact repository snapshot (including untracked files).
- `council_handoff` — Save a local report and evidence for the next host. Submitted results need independent verification.
- `council_resume` — Recover active or historical tasks across coding hosts with drift/staleness detection.
- `council_inspect` — Inspect raw model answers (workspace-isolated).
- `council_status` — Show active task, boundaries, and provider readiness.

## Quick Setup
```bash
node src/cli.mjs init
```

## Continue in one chat

Use `/council` with an objective to begin. Continue in the same conversation or resume the task in a host sharing the same Council home and workspace. Run `node src/cli.mjs resume --json` from this checkout to see the latest handoff and next action. Records stay on this computer. GitHub syncs source code only.

# COUNCIL

**One invocation. Multiple minds. One direction.**

Council is a local-first, model-agnostic MCP server and CLI that gives developers independent blind peer review (**Claude, Codex, and Gemini**), authorization-checked engineering directives, evidence-based verification, quota-aware failover, and portable cross-agent task continuity across any repository or AI coding host.

> Read the engineering story & adversarial audit receipts in [CASE_STUDY.md](./CASE_STUDY.md) and our threat model in [SECURITY.md](./SECURITY.md).

---

## 60-Second Quickstart (Works With Just ONE Subscription)

You do **not** need Claude + OpenAI + Gemini accounts to get value on Day 1. If you only have one subscription (e.g. Claude, Codex, or Antigravity), Council automatically spins up a **3-seat blind quorum** on your existing account using distinct Role Lenses (`Architect · Red-Team · Minimalist`) — and adds cross-vendor diversity whenever you connect another provider.

```bash
git clone https://github.com/jasonhyde68-coder/council.git && cd council
npm install && npm run init
```

Restart your AI app (Claude Code, Codex, Cursor, or Antigravity), open any repo (or a blank chat), and type:

```text
/council is this auth change safe to merge?
```

- **Quick questions** stay fast and read-only (no branch ceremony).
- **Implementation tasks** auto-isolate onto `council/<slug>`, auto-checkpoint across hosts, and gate merges to `main` on verified diffs (`council_merge`).
- Type `/council off` anytime to pause back to solo mode.

---

## Architecture

```text
  Claude Code  ·  Codex  ·  Antigravity  ·  Cursor  ·  CLI
                           │
                     MCP stdio / CLI
                           │
                  ┌────────▼────────┐
                  │     COUNCIL     │
                  │                 │
                  │ • 3-tier memory │  (~/.council — zero repo mutation)
                  │ • Secret gate   │  (fail-closed, symlink-safe)
                  │ • Authz policy  │  (constructive read-only guards)
                  │ • Cooldowns     │  (2/3 failover + return notices)
                  └────────┬────────┘
                           │
            ┌──────────────┼──────────────┐
            ▼              ▼              ▼
          Claude         Codex          Gemini
            └──────────────┼──────────────┘
                           ▼
        Anonymous Shuffled Synthesis & Evidence Verification
                           ▼
      Compact Card  ·  Authorized Directive  ·  Structured Handoff
```

---

## Core Design Principles
- **Invoke once, stay in flow:** Start or resume a task with `/council` from Claude Code, Codex, Antigravity, or Cursor.
- **Consensus is not correctness:** Reviewer agreement is tracked separately from evidence-backed requirement dispositions (`Satisfied`, `Failed`, `Unverified`, `Not applicable`).
- **Developer authority is structural:** Read-only and restricted sessions construct safe directives programmatically and preserve constraints verbatim.
- **Never leave the user in limbo:** Live presence (`2/3 present` / `3/3 present`), automatic usage-limit cooldowns, and one-time return announcements when a capped model comes back online.
- **Every model gets its time:** Up to 200 seconds each, and nobody is cut off because the others were faster. Codex stops waiting for any tool after 60 seconds, so set `tool_timeout_sec = 330` under `[mcp_servers.council]` in `~/.codex/config.toml` when asking from there.
- **Private & zero-touch:** Session memory lives outside your repository under `~/.council/` so Council never dirties tracked files.

---

## 8-Tool Contract (MCP & CLI Parity)

| Tool | Responsibility |
| :--- | :--- |
| `council_start` | Establish objective, requirements (`REQ-xx`), boundaries, provider ceiling, and mode (`guided` / `on_demand`). |
| `council_resume` | Recover active or historical tasks, latest handoff, drift warnings, and structured `nextAction` across hosts. |
| `council_handoff` | Submit structured completion evidence (`agent_supplied` vs. `independently_reproduced`) for another host to pick up. |
| `council_ask` | Blind parallel review over one immutable, secret-scanned context packet (with `--preview` dry-run). `team` asks a saved team by name. |
| `council_teams` | List, save or delete named teams of reviewers. `council teams "what you need"` suggests one. |
| `council_direct` | Author the next authorization-checked engineering directive preserving constraints and `[F-xx]` HIGH findings. |
| `council_verify` | Evidence-based verification bound to exact repository snapshot (including untracked files). |
| `council_inspect` | Inspect raw model answers (workspace-isolated). |
| `council_status` | Show active task, live member presence, cooldowns, and provider readiness. |
| `council_open_points` | What a project still has open; an editor chat says here what it solved or what is no longer needed, so Council's list stays true. |

---

## Quickstart & Offline Verification

```bash
npm install
npm test          # Runs 18/18 offline tests (zero API keys or network required)
node src/cli.mjs init
```

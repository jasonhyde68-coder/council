# COUNCIL

**One invocation. Multiple minds. One direction.**

You ask once. Several AIs (Claude, Codex, Gemini, Grok and others) answer, and none of them sees what the others say. Council puts the answers together into **one next step**, and shows who agrees, who does not, and what only one of them saw. One press gets that step done in a separate copy of your project, and you decide whether to keep it.

It runs on your own computer, with the AI plans or keys you already have. Use it as an app, inside your code editor or AI app, or from the command line.

> **New here, or an AI about to work on this project? Start at [COUNCIL.md](./COUNCIL.md).** It is one page: what Council is, what the words mean, what is settled, and where to go next.

---

## Start using it (one subscription is enough)

```bash
git clone https://github.com/jasonhyde68-coder/council.git && cd council
npm install && npm run init
npm run app
```

The second line says which of your AIs can answer now, and which still needs you to sign in. The last line opens Council in your browser, where you sign in and choose your project. To use it where you already work, restart your AI app (Claude Code, Codex, Cursor or Antigravity) and type:

```text
/council is this change safe to merge?
```

With only one plan, three members of the same AI answer, each with its own job (architect, red team, minimalist). Other AIs join as soon as you connect them.

- **Quick questions** stay read-only.
- **Work on a project** happens on its own branch, and reaches `main` only after a check and your yes.
- `/council off` pauses it.

How it was built and tested is in [CASE_STUDY.md](./CASE_STUDY.md). What is read, sent and kept is in [SECURITY.md](./SECURITY.md).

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

## The main tools for AI apps (MCP)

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
| `council_guide` | How Council works, for the AI in your chat to answer questions about it. Asks no AI. |
| `council_lenses` | Lets Council's sidebar show the lenses you can pick. Asks no AI. |
| `council_panel_place` | Remembers where Council's sidebar was, so it opens there again when you come back to the chat. Asks no AI. |
| `council_follow` | Shows in Council's sidebar what the chat beside it is about. Asks no AI. |

---

## Quickstart & Offline Verification

```bash
npm install
npm test          # Runs every test offline: no keys, no network, no plan used
node src/cli.mjs init
```

> **Faster local & shared test/build caching:** See companion project **[FlashCI](https://github.com/jasonhyde68-coder/flash-ci)** — a zero-config, zero-dependency local-first & shared-cache CI accelerator (Node, Vitest, Jest, Python, Go, plus generic build/lint task caching).

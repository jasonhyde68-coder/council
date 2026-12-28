# Security & Privacy Policy

Council is designed as a **local-first, fail-closed** developer tool.

## Data & Privacy Guarantees
- **No central Council backend:** All orchestration, context packaging, secret scanning, and task records run locally on your machine.
- **Zero-touch repositories:** Private session state is stored outside target repositories under `~/.council/` (overridable via `COUNCIL_HOME`), so read-only sessions never modify tracked files or `.gitignore`.
- **Fail-closed secret gate:** `.env*`, `*.pem`, `*.key`, credentials, lockfiles, and `.councilignore` patterns are excluded by default. Regex secret scanning runs on questions, attached diffs/files, directive inputs, and handoff fields (`test_command`, `scope`, paths), blocking outbound transmission unless `allow_redact: true` is explicitly passed.
- **Canonical workspace & symlink containment:** File reads and saved-run lookups are validated against canonical `realpathSync` boundaries and startup `--workspace` / `COUNCIL_ALLOWED_WORKSPACES` allowlists.
- **Only this computer's own address is answered:** The app listens on `127.0.0.1` and refuses every request that names another host, so a website that points its own name at your computer (DNS rebinding) gets nothing. `--remote-auth` allows other addresses, and there each device has to be paired first.
- **Only a person can add a folder:** Council reads folders you allowed with `council trust`, or picked yourself in the Windows folder window. That request takes no path. When you drop a folder on Council, the browser tells only its name and what is in it. Council looks in the usual places for a folder like that, by names and without opening a file, and opens the window there. Your press in the window is what lets Council in. The request works only from a page on the same computer, and refuses whole drives, your user folder and anything above it. It is not an MCP tool, so no model can call it.
- **Council never sees your password:** Signing in happens on the page of the AI's own maker. Council starts that app's own sign-in command, offers its address only when it is a page of that maker over HTTPS, and hears from the app whether it worked. If the page shows a one-time code, Council hands it to the app and keeps it nowhere. A sign-in can only be started from a page on the same computer.
- **Provider authorization ceilings:** Task-level provider restrictions cannot be expanded by individual tool calls, previews, synthesis, or directive generation. Legacy runs without recorded provider permissions fail closed to deterministic fallbacks.
- **Prompt-injection defense:** Attached diffs and source files are explicitly framed as untrusted data; child CLI adapters run with tools, memory, and web search disabled and `COUNCIL_ACTIVE=1` recursion protection.

## Documented Limits
- Regex-based secret scanning reduces accidental disclosure but cannot guarantee detection of arbitrary undocumented secret formats. Always use `.councilignore` and `--preview` for sensitive codebases.
- Once a directive is emitted to a third-party coding agent, Council cannot kernel-sandbox that host agent's own file or shell tools; host-level execution safety relies on the executing host's permissions.

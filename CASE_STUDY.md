# Building Council: Adversarial Multi-Model Oversight & Cross-Agent Continuity

> **One invocation. Multiple minds. One direction.**

This case study documents how **Council** evolved from a first-principles interface question (*"Is chat the best interface for complex AI work?"*) into a tested, local-first, model-agnostic MCP server and CLI—and the concrete failure modes uncovered by having frontier models adversarially audit the system itself.

---

## 1. The Empirical Problem (Revealed Preference, Not Theory)

While building production software across multiple AI coding agents (**Claude Code, OpenAI Codex, and Antigravity/Gemini**), a measurable operational bottleneck emerged:
- Over 10 days of real development, **~720,000 characters** were manually shuttled between agents by hand—copying findings from one model, asking another to independently verify them, carrying the resulting directive back to the first, and re-explaining constraints whenever a session reset or an agent hit a 3-hour usage cap.
- Across that workflow, single-model blind spots repeatedly surfaced: unreported design/CSS choices, off-by-two logic bugs, and silent regressions that a second independent model caught immediately when given the same evidence blind.

The insight: **the human developer had become the clipboard and continuity layer between multiple intelligences.**

---

## 2. Five Failure Modes Discovered & Solved Structurally

Rather than trusting LLM prompts to behave well, every major failure mode discovered during adversarial testing was solved **programmatically in code** and locked down with offline regression tests:

### Failure 1: Consensus ≠ Correctness (and Keyword Heuristics Break)
- **What broke:** Mapping unanimous reviewer agreement (`3/3 agree`) to "Satisfied" silently marks a unanimous defect report (*"All 3 agree: retries charge the customer twice"*) as **Satisfied**. Conversely, naive keyword checks flagged `"No bug found."` as **FAILED** because it contained the word `bug`.
- **Structural fix (`src/synthesizer.mjs`):** Replaced free-text heuristics with `VerificationContractSchema` and deterministic `reconcileVerificationReport()`. Every original requirement ID (`REQ-01`, `REQ-02`, ...) is preserved verbatim; omitted criteria are restored as `UNVERIFIED`; `SATISFIED`/`FAILED` without specific evidence are downgraded to `UNVERIFIED`; `demonstrated_regressions` require *both* prior-behavior and current evidence (otherwise quarantined into `independent_concerns`); and completion fails closed whenever any requirement is missing or any demonstrated regression exists.

### Failure 2: Changing Directive Labels Does Not Enforce Authorization
- **What broke:** Under `"Read only."` and `"Do not deploy."`, changing a directive's label from `implementation` to `investigation` still left `"Edit app.js and deploy now."`—and later alternate wordings like `"Rename the variable in app.js."`—inside the executable prompt.
- **Structural fix (`src/synthesizer.mjs`):** Built a conservative `AuthorizationPolicy` (deploy, push, and paid services default to **ungranted**). For read-only sessions, Council stops playing whack-a-mole with prohibited verbs and instead **constructs** the executable directive strictly from permitted read-only actions, separating raw model recommendations as proposals requiring explicit developer approval. Directives are persisted as `withheld` or `awaiting_approval`—never inferred as `approved` upon generation.

### Failure 3: Real Privacy & Security Bugs Caught by Council Auditing Itself
Running Council's own 3-brain blind review (`Claude + Codex + Gemini`, `54.8s`) over its 5 core source files surfaced 6 real release-blocking defects in a single run:
1. **Unredacted question leak:** `args.question` bypassed redaction on its way to synthesis and `run.json`. → Fixed via `safeQuestion`.
2. **Excluded-provider synthesis leak:** Selecting `["claude", "codex"]` still allowed synthesis to call `Gemini`. → Fixed via strict `allowedProviders` + task provider ceiling enforcement (`enforceProviderCeiling`).
3. **Git rename bypass:** Filtering diffs only by destination path (`b/...`) could leak `.env` content on rename. → Fixed by checking both `a/...` and `b/...`.
4. **Symlink containment:** Lexical `path.relative` did not prevent symlinks escaping the repo. → Fixed with `fs.realpathSync`.
5. **Untracked-file staleness blindness:** Editing an untracked JS file did not change `git diff HEAD`, leaving verification falsely "current." → Fixed by hashing relevant non-excluded untracked file contents within size caps.
6. **Hardcoded sibling `.env` discovery:** Removed silent sibling-folder key discovery in favor of explicit user config (`~/.council/config.json`).

### Failure 4: Cross-Host Continuity Without Overclaiming MCP
- **Honest constraint:** Registering an MCP server does **not** let Council inject prompts into other open interactive IDE windows.
- **Structural fix (`src/workspace.mjs`, `src/orchestrator.mjs`, `src/server.mjs`):** Built a **3-tier memory store** outside the target repository (`~/.council/` — never modifying tracked repo files or `.gitignore`):
  - **Developer tier:** provider preferences, presets, cooldowns.
  - **Repository tier:** persistent boundaries and conventions.
  - **Task tier:** isolated per-task objective, `REQ-xx` criteria, temporary constraints, `decisions.jsonl`, snapshot-bound `verification.json`, single-use `approvals.json`, and `handoffs/*.json` separating `rawEvidence` (`agent_supplied` vs. `independently_reproduced`) from `agentClaims`.
- Proven via a **two-process MCP acceptance test**: Process A starts a task, plants a bug in `app.js`, submits a handoff claiming success via `council_handoff`, and closes; fresh Process B calls `council_resume` with no task ID or report, discovers the work, and catches the planted bug with a real deterministic fixture check.

### Failure 5: Mid-Session Usage Caps & User Limbo
- **What broke:** Real-world coding agents hit multi-hour usage limits mid-feature (*"You're out of usage until 10:50 AM"*).
- **Structural fix (`src/providers.mjs`, `src/workspace.mjs`):** Automatic quota-limit detection (`429`, `usage limit`, `out of usage until ...`) parks the capped provider in `~/.council/cooldowns.json`, skips it in `0ms` on subsequent calls, degrades cleanly to the remaining authorized quorum (`2/3 present`) without ever substituting an unauthorized provider, and surfaces a one-time **`✓ Codex has returned to Council`** notice when the cooldown expires.

---

## 3. Reproducible Offline Verification (`npm test`)

Any reviewer can verify every invariant locally in ~40 seconds with **zero API keys and zero network calls**:

```bash
cd council
npm install
npm test
```

All **18/18 offline tests** verify:
- Secret gating across questions, context packets, directive inputs, and handoff fields (`test_command`, `scope`, paths).
- `.env` / binary / symlink exclusion and workspace isolation.
- Recursion loop protection (`COUNCIL_ACTIVE=1`).
- Anonymous label shuffling & restoration.
- Constructive read-only directive withholding (direct + alternate wordings).
- Evidence-based verification reconciliation (`"No bug found."`, omitted `REQ-02`, evidenceless `SATISFIED`, prior-less regressions).
- Task provider ceiling enforcement across actual MCP stdio and CLI entry points.
- Untracked-file snapshot staleness detection.
- 3-tier memory task isolation (new task inherits repo boundaries without inheriting prior task verification or temporary constraints).
- Fail-closed completion, directive disposition separation (`withheld` / `awaiting_approval` / `approved`), persisted single-use approvals, and two-process MCP + CLI cross-host handoff.
- Quota-limit cooldown failover and one-time return presence announcements.

---

## 4. Next Empirical Milestone (20-Task Field Scorecard)

To validate real-world leverage beyond offline tests, the next milestone is a 20-task field trial across **STOMEL** (complex multi-agent repo) and one unfamiliar external repository, measuring:

| Metric | Target | Measured (Pending Trial) |
| :--- | :--- | :---: |
| Real defects/regressions caught that primary agent missed | ≥ 25% of tasks | _TBD_ |
| False-positive / noisy findings rate | < 15% | _TBD_ |
| Median blind review latency (`quick` / `deep`) | < 15s / < 55s | _TBD_ |
| Manual cross-agent copy-pastes required | 0 | _TBD_ |
| Average cost per run (API vs. CLI) | Tracked per tier | _TBD_ |

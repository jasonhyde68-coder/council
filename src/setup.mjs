import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkProviderStatus } from './providers.mjs';
import { addTrustedWorkspace, isAppInstallDir, isOverbroadRoot } from './workspace.mjs';

const HOME = os.homedir();
const SERVER_PATH = path.resolve(import.meta.dirname, 'server.mjs').replaceAll('\\', '/');

export const COUNCIL_SKILL_MD = `---
name: council
description: One-shot multi-model second opinion or opt-in tracked Council session (Claude + Codex + Gemini) with a live sidebar panel, Plain English/Technical mode, instant On/Off toggle, and blind same-model variance.
argument-hint: your question, "start <objective>", "off", "on", or omit to open/resume
---

# Council — Seamless Multi-Model Continuity Layer

> **Rule:** Stay out of the user's way. One-shot by default. Opt-in for tracked sessions. Always show the bottom line in under 30 seconds.

Coordinate in the current conversation (inline by default, with optional Sidebar or Full-screen layout in Preferences). Respect selected providers and sharing permissions. Offline/local tasks (\`preset: "local"\` or empty \`allowedProviders\`) never call external providers and use only local checks and handoffs.

## 1. One-Shot by Default, Opt-In Session Mode & Instant On/Off
- **Layout Preference (\`layoutMode\`):** Default is \`inline\` (stays right in chat without popping open the sidebar). Only call \`council_open_panel\` if \`layoutMode === "sidebar"\` or the user explicitly asks to open the sidebar. If \`layoutMode === "fullscreen"\`, remind them they can open the full-page Council view from the left rail (or standalone app from any IDE). Users can switch anytime via the gear menu or by saying *"keep council inline"*, *"open council in sidebar"*, or *"go fullscreen"*.
- **Invoke Council IMMEDIATELY (never hijack with host subagents):** When the user types \`/council <question>\`, call \`council_ask\` directly on your first move (attaching \`files\` or \`diff_mode\` if asking about code: \`"head"\` for uncommitted changes, \`"branch"\` for a finished branch or "is this safe to merge?"). Do **NOT** spawn host subagents, run multi-step solo code audits, or spend turns researching on your own before calling Council — the whole point of \`/council\` is to let the seated Council experts (Claude, Codex, Gemini) perform the blind multi-model review directly.
- **One-shot consult (default for \`/council <question>\`):** When the user is in an outside workflow and asks \`/council <question>\`, call \`council_ask\` directly **without** \`council_start\` or creating a git branch. Do **not** hijack the rest of the session — after answering, the user is back in their normal solo workflow unless they invoke \`/council\` again or opt into a tracked session. Always attach \`files\` or \`diff_mode\` when asking about code.
- **Questions about Council itself:** If the user asks how to use Council, what it costs, or what a word on its screen means, answer it yourself in one or two plain sentences. Do not call \`council_ask\` for it: one voice is enough, and it costs them nothing.
- **Opt-in tracked session (\`/council start <objective>\` or \`/council on\`):** Only when the user asks to track a build/refactor/fix across turns or hosts, call \`council_start\` with \`auto_branch: true\` so work is isolated on \`council/<slug>\` and \`main\` stays untouched. For non-git folders or brainstorming, use \`scope: "general"\`.
- **Instant On/Off toggle (works with or without an active task):**
  - On \`/council off\` or "pause council": call \`council_resume(paused: true)\`, print \`[COUNCIL ⏸ PAUSED — Solo Mode]\` once, and operate solo with zero Council interruptions until they type \`/council\` or \`/council on\`.
  - On \`/council on\`: call \`council_resume(paused: false)\` to wake Council back up.
- **Be honest about Solo vs. Reviewed replies:** Begin Council replies with the exact state line:
  - \`[COUNCIL ● REVIEWED · N/M]\` — when this reply includes a live \`council_ask\` / \`council_verify\` run
  - \`[COUNCIL ● ACTIVE · N/M present]\` — when a tracked Council session is active (host reply without a new review call)
  - \`[COUNCIL ○ READY · N/M present]\` — when no tracked session is active
  - \`[COUNCIL ⏸ PAUSED — Solo Mode]\` — when switched off via \`/council off\`
  - \`[SOLO · host only]\` — if answering directly without consulting Council
- **Guided vs. Developer Presentation (Same Canonical Review, 0 Extra Calls):** Check \`detailLevel\` from Council state (default \`plain\` = **Guided**, \`technical\` = **Developer**, toggleable anytime via sidebar or natural language such as *"show me the evidence"* or *"keep it simple"*):
  - **Guided (\`plain\`, default):** Speak in plain human language with **zero implementation terminology** (no internal variable names, branch slugs, port numbers, or run IDs) unless requested. Fit on one screen: lead with the outcome, why it matters, and **one** recommended next action (plus at most two secondary numbered options). Clearly distinguish **configured models** from **actual participants**. Keep full details behind Inspect or a linked record.
  - **Developer (\`technical\`):** Show exact paths and lines, revision, evidence provenance, verification status, reviewer contributions, dissent, and cost breakdown up front — keeping the exact same recommended next action and execution authority. Never make an extra model call when switching views.
- **Per-issue advanced runs & Same-Model Blind Variance:** If the user asks to run the same model multiple times blind on a single issue (e.g., \`/council 3x gemini-4-neon on this race condition\`), pass \`variance: { model, runs: 3, temperature: 0.7 }\` (or custom \`seats\` with \`temperature\`) to \`council_ask\`.
- **Skip Council on trivial edits:** Do not burn \`council_ask\` calls on typos, renames, formatting, or obvious 1-line fixes.
- **Works immediately on 1 connected provider:** Codex supports either the local ChatGPT Codex CLI or \`OPENAI_API_KEY\`; Claude uses \`ANTHROPIC_API_KEY\` or \`OPENROUTER_API_KEY\`; Gemini uses \`GEMINI_API_KEY\` or \`GOOGLE_API_KEY\`. With only 1 provider connected, Council automatically runs 3 blind seats with distinct Role Lenses (\`Architect\`, \`Red-Team Skeptic\`, \`Minimalist\`).
- **Anti-Drift Alert:** If \`driftAlerts\` is non-empty, halt immediately and surface \`⚠ DRIFT DETECTED\` before continuing or calling providers.

## 2. Independent Review, Secret Gate & Authorization-Checked Directive
- **Secret Gate — never auto-redact silently:** If \`council_ask\`, \`council_start\`, or \`council_handoff\` returns \`BLOCKED BY SECRET GATE\`, stop and ask the user before retrying with \`allow_redact: true\` (or use \`preview: true\` to inspect what would be sent).
- **Workspace trust is human-only:** If a folder is outside authorized roots, tell the user to run \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" trust "<folder>"\` in their terminal (never attempt to bypass workspace boundaries).
- Call \`council_direct(run_id)\` to convert a review into one executable directive. Developer constraints are enforced programmatically; if unsafe model prose is withheld, present the decision request to the developer.

## 3. Branch-Bound Continuity, Handoffs & Verified Merge Gate
- **Protect main automatically:** With \`auto_branch: true\`, every host (Claude Code, Codex, Antigravity) continues on the same \`council/<slug>\` branch automatically.
- **Verified Merge Gate (no self-attestation):** Before merging back to \`main\`, run \`council_verify\` against the actual diff. Only after verification passes with 0 failures and 0 demonstrated regressions—and ONLY after the human user explicitly confirms the merge in the current conversation—call \`council_merge(approved_by_developer: true)\`.
- **Consensus is NOT correctness:** Surface \`Failed\`, \`Unverified\`, and \`Independent Concerns\` honestly alongside any \`Satisfied\` requirements.

## Fallback (if MCP tools are not yet loaded)
Tell the user briefly that Council MCP tools are not loaded in this session (re-run \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" init\` and restart the host to enable them), then use the CLI fallback from the authorized project directory:
- \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" resume --json\`
- \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" ask "<question>" --file <path> --mode quick|deep\`
`;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function patchJsonMcpConfig(filePath, hostName) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) return { host: hostName, status: 'skipped (host not installed)' };

    let data = {};
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8').trim();
      if (raw) {
        fs.copyFileSync(filePath, `${filePath}.bak`);
        data = JSON.parse(raw);
      }
    }
    if (!data.mcpServers || typeof data.mcpServers !== 'object') {
      data.mcpServers = {};
    }
    data.mcpServers.council = {
      command: 'node',
      args: [SERVER_PATH],
    };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
    return { host: hostName, status: `connected (${filePath})` };
  } catch (err) {
    return { host: hostName, status: `skipped (${err?.message?.split('\n')[0] || 'error'})` };
  }
}

function patchCodexToml(filePath) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) return { host: 'Codex', status: 'skipped (host not installed)' };

    let raw = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
    if (raw.includes('[mcp_servers.council]')) {
      return { host: 'Codex', status: `already connected (${filePath})` };
    }
    if (raw) fs.copyFileSync(filePath, `${filePath}.bak`);
    const block = `\n[mcp_servers.council]\ncommand = "node"\nargs = ["${SERVER_PATH}"]\n`;
    fs.writeFileSync(filePath, raw.trimEnd() + '\n' + block);
    return { host: 'Codex', status: `connected (${filePath})` };
  } catch (err) {
    return { host: 'Codex', status: `skipped (${err?.message?.split('\n')[0] || 'error'})` };
  }
}

function installGlobalSkill(skillPath, label) {
  try {
    ensureDir(path.dirname(skillPath));
    fs.writeFileSync(skillPath, COUNCIL_SKILL_MD);
    return { target: label, status: `installed (${skillPath})` };
  } catch (err) {
    return { target: label, status: `skipped (${err?.message?.split('\n')[0] || 'error'})` };
  }
}

export function runInit() {
  const hosts = [
    patchJsonMcpConfig(path.join(HOME, '.gemini', 'config', 'mcp_config.json'), 'Antigravity'),
    patchJsonMcpConfig(path.join(HOME, '.claude.json'), 'Claude Code'),
    patchJsonMcpConfig(path.join(HOME, '.cursor', 'mcp.json'), 'Cursor'),
    patchCodexToml(path.join(HOME, '.codex', 'config.toml')),
  ];

  const skills = [
    installGlobalSkill(path.join(HOME, '.claude', 'skills', 'council', 'SKILL.md'), 'Global Claude /council'),
    installGlobalSkill(path.join(HOME, '.agents', 'skills', 'council', 'SKILL.md'), 'Global Agents /council'),
  ];

  // Auto-trust current working directory when invoked from a real project folder
  let trustedCwd = '';
  const cwd = process.cwd();
  if (!isAppInstallDir(cwd) && !isOverbroadRoot(cwd)) {
    try {
      trustedCwd = addTrustedWorkspace(cwd);
    } catch {
      // ignore
    }
  }

  const providers = checkProviderStatus();

  console.log('\n=== Council 1-Command Setup ===\n');
  console.log('Brains:');
  for (const [name, info] of Object.entries(providers)) {
    console.log(`  ${info.ready ? '✓' : '✗'} ${name.padEnd(7)} ${info.transport} (${info.model})`);
  }
  console.log('\nMCP Hosts:');
  for (const h of hosts) {
    console.log(`  • ${h.host.padEnd(12)} ${h.status}`);
  }
  console.log('\nGlobal /council Skills:');
  for (const s of skills) {
    console.log(`  • ${s.target.padEnd(23)} ${s.status}`);
  }
  if (trustedCwd) {
    console.log(`\nTrusted Workspace:\n  • ${trustedCwd}`);
  }
  console.log('\nDone! Restart your AI app (or open a new session) and type `/council <your question>` in ANY repo.\n');
}

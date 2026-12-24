import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkProviderStatus } from './providers.mjs';

const HOME = os.homedir();
const SERVER_PATH = path.resolve(import.meta.dirname, 'server.mjs').replaceAll('\\', '/');

export const COUNCIL_SKILL_MD = `---
name: council
description: Start or resume a guided Council session (Claude + Codex + Gemini) that preserves intent, consults at key milestones, authors authorization-checked directives, and verifies completion across any IDE or agent.
argument-hint: your objective and constraints (or omit to resume previous task)
---

# Council — Guided Multi-Model Continuity Layer

> **Rule:** Invoke once. Preserve intent. Consult when necessary. Verify before completion.

Coordinate in the current conversation. Accept follow-ups without asking the user to copy reports between hosts. Respect the selected providers and sharing permissions. Offline tasks use only local checks and handoffs.

## 1. Live Mode Indicator, Zero-Ceremony Quick Questions & Off/Resume Toggle
- **Quick questions stay fast & read-only:** If the user asks a simple read-only question (e.g., \`/council is this function safe?\` or \`/council compare these two approaches\`), call \`council_ask\` directly **without** creating a git branch or task setup ceremony.
- **Implementation objectives get branch protection:** Only when the user asks to build, refactor, or fix code in a repository, call \`council_start\` with \`auto_branch: true\` so Council isolates work on \`council/<slug>\` and keeps \`main\` untouched.
- **Always show live mode:** While a Council session is active, begin responses with a single status line: \`[COUNCIL ● ACTIVE · N/M present]\`.
- **Card or Prose — user's choice:** Interactive MCP App cards render by default in supported hosts (with a 1-click \`Prose\` toggle), and if the user asks for prose (e.g. \`/council prose\` or "just give me prose"), present clean Markdown prose directly.
- **Turn off cleanly:** If the user says \`/council off\` or "pause council", call \`council_resume(repo_path, paused: true)\`, print \`[COUNCIL ⏸ PAUSED — Solo Mode]\` once, and operate normally until they type \`/council\` again.
- **Works immediately on ONE subscription:** If only one provider account is connected (e.g., only Claude, only Codex, or only Gemini), automatically run a 3-seat blind Council on that account using distinct Role Lenses (\`Architect\`, \`Red-Team Skeptic\`, \`Minimalist\`) and mention once—quietly—that connecting a second provider adds cross-vendor diversity.
- **Host-guided walkthrough on demand:** If the user asks how Council works or seems new, give a brief 3-bullet walkthrough tailored to their *exact current repo or task*.
- **Anti-Drift Alert:** If \`driftAlerts\` is non-empty, halt and surface \`⚠ DRIFT DETECTED\` immediately before continuing.

## 2. Independent Review & Authorization-Checked Directive
- Run \`council_ask\` for independent blind review when starting a non-trivial objective, before major architectural changes, or when stuck in repeated failed fixes.
- Display the Council comparison card cleanly (or let the MCP App interactive review card render)—never paraphrase or soften disagreements or minority catches.
- Call \`council_direct(run_id)\` to convert a review into one executable directive. Developer constraints are enforced programmatically; if unsafe model prose is withheld, present the decision request to the developer.

## 3. Branch-Bound Continuity, Progressive Learning & Verified Merge Gate
- **Protect main automatically:** For repository implementation tasks, pass \`auto_branch: true\` to \`council_start\` so Council isolates work on \`council/<slug>\`. Every agent (Claude Code, Codex, Antigravity) continues on that exact same branch automatically—no manual handoff ceremony needed.
- **Auto-checkpoints:** Every time \`council_resume\` runs across any host, Council automatically checkpoints working-tree changes and carries forward promoted repository guardrails so round-tripping drops every session.
- **Verified Merge Gate:** Before merging back to \`main\`, run \`council_verify\` against the actual diff. Only after verification passes with 0 failures and 0 demonstrated regressions—and with explicit developer approval—call \`council_merge(approved_by_developer: true)\`.
- **Consensus is NOT correctness:** surface \`Failed\`, \`Unverified\`, and \`Independent Concerns\` honestly alongside any \`Satisfied\` requirements.

## Fallback (if MCP tools are not yet loaded)
Run \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" resume --json\` from the authorized project directory. Use start, status or handoff as appropriate. Check evidence locally and summarize the next action here. A handoff never grants permission to merge.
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
    patchJsonMcpConfig(path.join(HOME, '.gemini', 'antigravity', 'mcp_config.json'), 'Antigravity'),
    patchJsonMcpConfig(path.join(HOME, '.claude.json'), 'Claude Code'),
    patchJsonMcpConfig(path.join(HOME, '.cursor', 'mcp.json'), 'Cursor'),
    patchCodexToml(path.join(HOME, '.codex', 'config.toml')),
  ];

  const skills = [
    installGlobalSkill(path.join(HOME, '.claude', 'skills', 'council', 'SKILL.md'), 'Global Claude /council'),
    installGlobalSkill(path.join(HOME, '.agents', 'skills', 'council', 'SKILL.md'), 'Global Agents /council'),
  ];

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
  console.log('\nDone! Restart your AI app (or open a new session) and type `/council <your question>` in ANY repo.\n');
}

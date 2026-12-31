import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appToSignIn, checkProviderStatus, noteSignedIn } from './providers.mjs';
import { askWhoIsSignedIn } from './sign-in.mjs';
import { accessTo } from './my-table.mjs';
import { addTrustedWorkspace, isAppInstallDir, isCouncilsOwn, isOverbroadRoot } from './workspace.mjs';

const SERVER_PATH = path.resolve(import.meta.dirname, 'server.mjs').replaceAll('\\', '/');

export const COUNCIL_SKILL_MD = `---
name: council
description: One-shot multi-model second opinion or opt-in tracked Council session (Claude + Codex + Gemini) with a live sidebar panel, Plain English/Technical mode, instant On/Off toggle, and blind same-model variance.
argument-hint: your question, "start <objective>", "off", "on", or nothing to open your table
---

# Council — Seamless Multi-Model Continuity Layer

> **Rule:** Stay out of the user's way. One-shot by default. Opt-in for tracked sessions. Always show the bottom line in under 30 seconds.

Coordinate in the current conversation (inline by default, with optional Sidebar or Full-screen layout in Preferences). Respect selected providers and sharing permissions. Offline/local tasks (\`preset: "local"\` or empty \`allowedProviders\`) never call external providers and use only local checks and handoffs.

## 1. One-Shot by Default, Opt-In Session Mode & Instant On/Off
- **\`/council\` with nothing after it opens Council:** Call \`council_open_table\` on your first move and do nothing else. Council opens with the chat where the app can show it (the tool then tells you to call \`council_open_panel\`), and otherwise in its own window. On a first visit its window has one button, **Set up my Council**: it finds the plans and keys the user already has and adds the AIs that can answer. A sidebar that shows members is ready as it is. Give \`council_open_panel\` one short line on what they are working on here (\`working_on\`), so it opens where they are. Say in one short sentence that Council is open, fitting what they were doing, and not where: the app decides that. Do not explain how to use it: who calls it knows. Only on a first visit, help them start the way the guide in the tool's answer says. They stay in this chat, with you. No status report, no list of providers, no questions.
- **You are the Lead:** The AI app someone calls Council from leads. Pass their question on word for word, show what came back, and carry on from it with them. You never decide which member was right, and your own view never takes the place of an answer. It never goes along to the members either: a step you already suggested goes in \`lead_step\`, which keeps it back and shows it beside the outcome.
- **Keep the sidebar in step:** Once Council is open beside the chat, call \`council_follow\` when the subject changes or something is decided: one short line, never the whole chat. Do not mention that you did.
- **Layout Preference (\`layoutMode\`):** Default is \`inline\` (stays right in chat without popping open the sidebar). Only call \`council_open_panel\` if \`council_open_table\` tells you to, if \`layoutMode === "sidebar"\`, or if the user explicitly asks to open the sidebar. If \`layoutMode === "fullscreen"\`, remind them they can open the full-page Council view from the left rail (or standalone app from any IDE). Users can switch anytime via the gear menu or by saying *"keep council inline"*, *"open council in sidebar"*, or *"go fullscreen"*.
- **Invoke Council IMMEDIATELY (never hijack with host subagents):** When the user types \`/council <question>\`, call \`council_ask\` directly on your first move (attaching \`files\` or \`diff_mode\` if asking about code: \`"head"\` for uncommitted changes, \`"branch"\` for a finished branch or "is this safe to merge?"). Do **NOT** spawn host subagents, run multi-step solo code audits, or spend turns researching on your own before calling Council — the whole point of \`/council\` is to let the seated Council experts (Claude, Codex, Gemini) perform the blind multi-model review directly.
- **One-shot consult (default for \`/council <question>\`):** When the user is in an outside workflow and asks \`/council <question>\`, call \`council_ask\` directly **without** \`council_start\` or creating a git branch. Do **not** hijack the rest of the session — after answering, the user is back in their normal solo workflow unless they invoke \`/council\` again or opt into a tracked session. Always attach \`files\` or \`diff_mode\` when asking about code.
- **Questions about Council itself:** If the user asks how to use Council, what it costs, or what a word on its screen means, call \`council_guide\` (free, asks no AI) and answer from it in one or two plain sentences. Do not call \`council_ask\` for it: one voice is enough, and it costs them nothing.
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
- **One way of telling it, for everyone (same review, 0 extra calls):** Everybody gets the plain version first. The details are one request away, such as *"show me the evidence"*, and *"keep it simple"* leaves them out again. When \`detailLevel\` in Council state is \`technical\`, the user wants the details without asking:
  - **Always first:** Speak in plain human language with **zero implementation terminology** (no internal variable names, branch slugs, port numbers, or run IDs) unless requested. Fit on one screen: lead with the outcome, why it matters, and **one** recommended next action (plus at most two secondary numbered options). Clearly distinguish **configured models** from **actual participants**. Keep full details behind Inspect or a linked record.
  - **Details, when asked for:** Show exact paths and lines, revision, evidence provenance, verification status, reviewer contributions, dissent, and cost breakdown under the same recommended next action, with the same execution authority. Never make an extra model call to show them.
- **Per-issue advanced runs & Same-Model Blind Variance:** If the user asks to run the same model multiple times blind on a single issue (e.g., \`/council 3x gemini-4-neon on this race condition\`), pass \`variance: { model, runs: 3, temperature: 0.7 }\` (or custom \`seats\` with \`temperature\`) to \`council_ask\`.
- **Keep Council's list true:** Council remembers what is still open in each project and offers it later. When work in this chat takes care of one of those points, or the user drops it or changes direction, call \`council_open_points\` with \`solved\` or \`not_needed\`. It is free. Commits are noticed without it.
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
**Never play Council.** Without its tools, do not write member answers, votes or a verdict as if a review had run.
Tell the user briefly that Council MCP tools are not loaded in this session (re-run \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" init\` and restart the host to enable them), then use the CLI fallback from the authorized project directory:
- \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" resume --json\`
- \`node "${path.resolve(import.meta.dirname, 'cli.mjs').replaceAll('\\', '/')}" ask "<question>" --file <path> --mode quick|deep\`
`;

/** The AI apps that can run Council on this computer: how each shows it is here, where it lists its tools, and where it looks for /council. */
const APPS = [
  { id: 'claude', name: 'Claude Code', signs: ['.claude.json', '.claude'], tools: '.claude.json', skills: '.claude/skills' },
  { id: 'codex', name: 'Codex', signs: ['.codex'], tools: '.codex/config.toml', skills: '.agents/skills' },
  { id: 'antigravity', name: 'Antigravity', signs: ['.gemini/config'], tools: '.gemini/config/mcp_config.json', skills: '.gemini/config/skills' },
  { id: 'cursor', name: 'Cursor', signs: ['.cursor'], tools: '.cursor/mcp.json', skills: '.cursor/skills' },
];
const CODEX_ENTRY = /^\[mcp_servers\.council\][^\n]*\n?([^]*?)(?=^\[|(?![^]))/m;
const samePath = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const skillOf = (app, home) => path.join(home, app.skills, 'council', 'SKILL.md');
const textOf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') : '');

/** How an app starts Council. The installed app does it by itself, so nobody needs Node for it. 'exact' names this very program, for when "node" is not found. */
export function howToStart({ electron = process.versions.electron, exe = process.execPath, exact = false } = {}) {
  return electron
    ? { command: exe.replaceAll('\\', '/'), args: [SERVER_PATH], env: { ELECTRON_RUN_AS_NODE: '1' } }
    : { command: exact ? exe.replaceAll('\\', '/') : 'node', args: [SERVER_PATH] };
}

/** What an app has listed for Council: null for nothing, else which copy of Council it starts ('' when that is not a file). */
function listedIn(app, home) {
  const raw = textOf(path.join(home, app.tools));
  if (app.id === 'codex') {
    const entry = raw.match(CODEX_ENTRY);
    return entry && { server: entry[1].match(/["']([^"'\n]+\.mjs)["']/)?.[1] || '' };
  }
  const entry = raw.trim() ? JSON.parse(raw).mcpServers?.council : null;
  return entry ? { server: (entry.args || []).find((arg) => /\.mjs$/.test(arg)) || '' } : null;
}

/** The start command an app has listed for Council, as that app would run it. */
function startIn(app, home) {
  const raw = textOf(path.join(home, app.tools));
  if (app.id !== 'codex') {
    const { command, args, env, cwd, disabled } = JSON.parse(raw).mcpServers.council;
    return { command, args, env, cwd, off: disabled === true };
  }
  const entry = raw.match(CODEX_ENTRY)[1];
  const text = (quoted) => (quoted[0] === '"' ? JSON.parse(quoted) : quoted.slice(1, -1));
  const QUOTED = /"(?:[^"\\]|\\.)*"|'[^']*'/g;
  const texts = (name, value) => (entry.match(new RegExp(`^${name}\\s*=\\s*(${value})`, 'm'))?.[1].match(QUOTED) || []).map(text);
  const env = entry.match(/^env\s*=\s*\{([^}\n]*)\}/m)?.[1] || raw.match(/^\[mcp_servers\.council\.env\][^\n]*\n([^]*?)(?=^\[|(?![^]))/m)?.[1] || '';
  return {
    command: texts('command', '[^\\n]*')[0],
    args: texts('args', '\\[[^\\]]*\\]'),
    env: Object.fromEntries([...env.matchAll(/([\w-]+)\s*=\s*("(?:[^"\\]|\\.)*"|'[^']*')/g)].map(([, name, value]) => [name, text(value)])),
    cwd: texts('cwd', '[^\\n]*')[0],
    off: /^enabled\s*=\s*false/m.test(entry),
  };
}

/** Settings only: 'on', 'off' (nothing listed), 'old' (something is missing or out of date) or 'unreadable'. Whether Council starts there is for tryApps. */
function stateOf(app, home) {
  try {
    const listed = listedIn(app, home);
    if (!listed) return 'off';
    if (listed.server && !fs.existsSync(listed.server)) return 'old';
    const skill = textOf(skillOf(app, home));
    // Another copy of Council looks after its own /council
    return !skill || (listed.server && samePath(listed.server, SERVER_PATH) && skill !== COUNCIL_SKILL_MD) ? 'old' : 'on';
  } catch {
    return 'unreadable';
  }
}

/** The AI apps found on this computer, and whether each has Council in its settings. Only looks. */
export function appsHere({ home = os.homedir() } = {}) {
  return APPS.filter((app) => app.signs.some((sign) => fs.existsSync(path.join(home, sign))))
    .map((app) => ({ id: app.id, name: app.name, state: stateOf(app, home) }));
}

/** Starts Council the way an app would and waits for its list of tools. No AI is asked. '' when it answers, else what went wrong. */
async function whyNot({ off, command, args = [], env = {}, cwd }, { home, wait }) {
  if (off) return 'off';
  if (!command) return 'missing';
  const [{ Client }, { StdioClientTransport }] = await Promise.all([import('@modelcontextprotocol/sdk/client/index.js'), import('@modelcontextprotocol/sdk/client/stdio.js')]);
  const client = new Client({ name: 'council-check', version: '1.0.0' });
  let why = 'stopped';
  const notThere = (err) => { if (err?.code === 'ENOENT') why = 'missing'; };
  client.onerror = notThere;
  let timer;
  try {
    return await Promise.race([
      client.connect(new StdioClientTransport({ command, args, env, cwd: cwd || home, stderr: 'ignore' }))
        .then(() => client.listTools())
        .then(({ tools }) => (tools.some((tool) => tool.name === 'council_ask') ? '' : 'other')),
      new Promise((done) => { timer = setTimeout(done, wait, 'slow'); }),
    ]);
  } catch (err) {
    notThere(err);
    return why;
  } finally {
    clearTimeout(timer);
    await client.close().catch(() => {});
  }
}

/** The same apps after really starting Council as each has it listed: 'works', or 'silent' with the reason. Apps that start it the same way share one try. */
export async function tryApps({ home = os.homedir(), wait = 20_000 } = {}) {
  const tries = new Map();
  return Promise.all(appsHere({ home }).map(async (app) => {
    if (app.state !== 'on') return app;
    let why = 'other';
    try {
      const start = startIn(APPS.find(({ id }) => id === app.id), home);
      const key = JSON.stringify(start);
      if (!tries.has(key)) tries.set(key, whyNot(start, { home, wait }));
      why = await tries.get(key);
    } catch {
      // Written in a way Council cannot follow: not something to call connected
    }
    return why ? { ...app, state: 'silent', why } : { ...app, state: 'works' };
  }));
}

/** Writes beside the file first, so an app never reads half of one. What was there stays next to it as .bak. */
function writeWhole(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const there = fs.existsSync(file);
  const real = there ? fs.realpathSync(file) : file;
  if (there) fs.copyFileSync(real, `${real}.bak`);
  const next = `${real}.council-new`;
  fs.writeFileSync(next, text, there ? { mode: fs.statSync(real).mode } : {});
  try {
    fs.renameSync(next, real);
  } catch {
    // Windows says no while another program has the file open
    fs.writeFileSync(real, text);
    fs.rmSync(next, { force: true });
  }
}

/** Lists Council in one app and gives it /council. Everything else in the app's settings stays as it was. */
function connectApp(app, home, { again = false, repair = false } = {}) {
  const file = path.join(home, app.tools);
  const listed = listedIn(app, home);
  const works = !repair && listed && (!listed.server || fs.existsSync(listed.server));
  const start = howToStart({ exact: repair });
  if (app.id === 'codex') {
    if (!works) {
      const raw = textOf(file);
      // Codex reads nothing at all when a name is there twice, so an env table that is already there gets the line
      const ENV_TABLE = /^(\[mcp_servers\.council\.env\][^\n]*\n)(?:ELECTRON_RUN_AS_NODE\s*=.*\n)?/m;
      const table = start.env && ENV_TABLE.test(raw);
      const lines = [`command = ${JSON.stringify(start.command)}`, `args = ${JSON.stringify(start.args)}`, ...(start.env && !table ? ['env = { ELECTRON_RUN_AS_NODE = "1" }'] : [])].join('\n');
      const kept = (rest) => rest.replace(start.env ? /^(?:command|url|cwd|enabled|env)\s*=.*\n?/gm : /^(?:command|url|cwd|enabled)\s*=.*\n?/gm, '').replace(/^args\s*=\s*\[[^\]]*\]\s*\n?/m, '');
      const next = listed
        ? raw.replace(CODEX_ENTRY, (all, rest) => `[mcp_servers.council]\n${lines}\n${kept(rest)}`)
        : `${raw.trimEnd()}${raw.trim() ? '\n\n' : ''}[mcp_servers.council]\n${lines}\n`;
      writeWhole(file, table ? next.replace(ENV_TABLE, (all, head) => `${head}ELECTRON_RUN_AS_NODE = "1"\n`) : next);
    }
  } else if (!works || (again && !samePath(listed.server || '.', SERVER_PATH))) {
    const raw = textOf(file);
    const all = raw.trim() ? JSON.parse(raw) : {};
    const others = all.mcpServers && typeof all.mcpServers === 'object' ? all.mcpServers : {};
    // What someone added themselves, such as their own keys, stays. What decides how it starts is replaced.
    const { type, url, cwd, disabled, env, ...own } = others.council || {};
    const council = { ...own, ...start, ...(env ? { env: { ...env, ...start.env } } : {}) };
    writeWhole(file, JSON.stringify({ ...all, mcpServers: { ...others, council } }, null, 2) + '\n');
  }
  const skill = skillOf(app, home);
  if (textOf(skill) !== COUNCIL_SKILL_MD) writeWhole(skill, COUNCIL_SKILL_MD);
}

/** One press: every AI app on this computer that needs it gets Council. One that cannot be changed does not stop the others. */
export function connectApps({ home = os.homedir(), again = false } = {}) {
  const failed = [];
  for (const { id, name, state } of appsHere({ home })) {
    if (state === 'on' && !again) continue;
    try {
      connectApp(APPS.find((app) => app.id === id), home, { again });
    } catch (err) {
      failed.push({ id, name, why: String(err?.message || err).split('\n')[0] });
    }
  }
  return { apps: appsHere({ home }), failed };
}

/** One press, start to finish: connects what needs it, tries every app, and writes the start command anew where Council does not start. */
export async function connectAndTry({ home = os.homedir(), again = false, wait } = {}) {
  const { failed } = connectApps({ home, again });
  const apps = await tryApps({ home, wait });
  // Too slow is not broken: that one only needs another try
  const broken = apps.filter((app) => app.state === 'silent' && app.why !== 'slow');
  if (!broken.length) return { apps, failed };
  for (const { id, name } of broken) {
    try {
      connectApp(APPS.find((app) => app.id === id), home, { repair: true });
    } catch (err) {
      failed.push({ id, name, why: String(err?.message || err).split('\n')[0] });
    }
  }
  return { apps: await tryApps({ home, wait }), failed };
}

/**
 * For a chat that cannot reach this computer. Without it, an AI asked for /council plays all the members itself.
 * With it, the AI says it is not connected and gives one answer that Council can check.
 */
export const CHAT_MESSAGE = `I use Council, a program on my computer that asks several AIs the same question separately and compares their answers. This chat may not be connected to it.

From now on in this chat, when I write /council and a question:

1. Look at the tools you really have. If one of them is called council_ask, use it and show me what it returned.
2. If you don't have that tool, make this your first line: Not connected to Council. This is one opinion, mine.
3. Never act as Council. Don't make up members, votes, reviews or a result.
4. Then answer the question yourself, short and in plain words, in this form:
QUESTION: my question, word for word
NEXT STEP: the one thing to do
WHY: two or three sentences
NOT CHECKED: what you could not look up or see
WHAT WOULD CHANGE MY MIND: the one fact that would turn your answer around

I paste that into Council, and the other AIs check it.

For now, reply with one line: whether you have a tool called council_ask.`;

/** What the setup says at the end. An app that is there but signed out can't answer yet, so it gets no tick. */
export function setupWords({ providers = {}, apps = [], failed = [], added = '', start = 'npm run app' } = {}) {
  const how = accessTo(providers);
  const words = {
    plan: ['✓', 'ready, on your plan'],
    key: ['✓', 'ready, with your key. Each question costs a little'],
    signin: ['○', 'installed, not signed in yet'],
    none: ['○', 'not found on this computer'],
  };
  const line = ([mark, text], name) => `  ${mark} ${name.padEnd(12)} ${text}`;
  const own = Object.entries({ claude: 'Claude', codex: 'Codex', gemini: 'Antigravity', grok: 'Grok', openrouter: 'OpenRouter' })
    .filter(([id]) => id !== 'openrouter' || how[id] !== 'none')
    .map(([id, name]) => line(how[id] === 'resting' ? ['○', `signed in, at its limit${providers[id]?.cooldownUntil ? ` until ${providers[id].cooldownUntil}` : ''}`] : words[how[id]], name));
  const inside = apps.map((app) => {
    const problem = failed.find((f) => f.id === app.id);
    if (!problem && app.state === 'works') return line(['✓', 'connected'], app.name);
    return line(['✗', problem ? `not changed (${problem.why})` : `Council does not start there (${app.why})`], app.name);
  });
  const canAnswer = Object.values(how).some((h) => h === 'plan' || h === 'key');
  return [
    '', 'Council is installed.', '',
    'Your AIs', ...own, '',
    '/council in your AI apps', ...(inside.length ? inside : ['  None found (Claude Code, Codex, Antigravity, Cursor)']), '',
    ...(added ? ['Your project', `  ${added}`, ''] : []),
    `Next:  ${start}`,
    canAnswer ? 'That opens Council.' : 'That opens Council, where you sign in to one of them.',
    ...(inside.some((l) => l.startsWith('  ✓')) ? ['To use /council in an AI app that is open now, restart that app first.'] : []),
    '',
  ].join('\n');
}

export async function runInit() {
  console.log('\nLooking at the AIs and apps on this computer. This takes a few seconds.');
  const [{ apps, failed }] = await Promise.all([connectAndTry({ again: true }), askWhoIsSignedIn({ find: appToSignIn, signedIn: noteSignedIn })]);

  // Started inside a project, that project is added. Council's own folder is not one.
  let added = '';
  const cwd = process.cwd();
  if (!isCouncilsOwn(cwd) && !isAppInstallDir(cwd) && !isOverbroadRoot(cwd)) {
    try {
      added = addTrustedWorkspace(cwd);
    } catch {
      // ignore
    }
  }
  const start = isCouncilsOwn(cwd) ? 'npm run app' : `node "${path.resolve(import.meta.dirname, 'cli.mjs')}" ui`;
  console.log(setupWords({ providers: checkProviderStatus(), apps, failed, added, start }));
}

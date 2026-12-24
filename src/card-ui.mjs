import {
  buildAutoRoster,
  DEFAULT_PRESETS,
  detectSessionDrift,
  recommendCouncilStrength,
} from './workspace.mjs';
import { formatUsageOneLiner, MODEL_PRICING_PER_1M } from './usage.mjs';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const MODEL_CATALOG = [
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-opus-5.6', label: 'Claude Opus 5.6 (Flagship)', weight: 3, secs: 24 },
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-sonnet-5.6', label: 'Claude Sonnet 5.6 (Balanced)', weight: 2, secs: 11 },
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-haiku-4.5', label: 'Claude Haiku 4.5 (Fast/Light)', weight: 1, secs: 4 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'codex-cli', label: 'Codex CLI (ChatGPT Plan)', weight: 2.5, secs: 14 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'gpt-4.1', label: 'GPT-4.1 (API)', weight: 2.5, secs: 14 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast/Light)', weight: 1, secs: 4 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-4-neon', label: 'Gemini 4 Neon (Flagship)', weight: 3, secs: 22 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Balanced)', weight: 2, secs: 9 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fast/Light)', weight: 1, secs: 3 },
  { group: 'OpenRouter', provider: 'openrouter', value: 'deepseek/deepseek-r1', label: 'DeepSeek R1 (OpenRouter)', weight: 3, secs: 26 },
  { group: 'OpenRouter', provider: 'openrouter', value: 'x-ai/grok-4', label: 'Grok 4 (OpenRouter)', weight: 2.5, secs: 15 },
  { group: 'OpenRouter', provider: 'openrouter', value: 'qwen/qwen-2.5-coder-32b-instruct', label: 'Qwen 2.5 Coder 32B (OpenRouter)', weight: 2, secs: 10 },
  { group: 'Local', provider: 'ollama', value: 'ollama:qwen2.5-coder:32b', label: 'Ollama Qwen 2.5 Coder (Local)', weight: 2, secs: 12 },
];

export const ROLE_LENSES = [
  { value: 'neutral', label: 'Neutral Reviewer' },
  { value: 'architect', label: 'Architect Lens' },
  { value: 'red_team', label: 'Red-Team Skeptic' },
  { value: 'minimalist', label: 'Minimalist Lens' },
  { value: 'security', label: 'Security Auditor' },
];

/**
 * Renders a self-contained, zero-CDN interactive MCP App HTML document for Council.
 * Supports three live views driven by MCP App structuredContent:
 *   1. 'start'  — Calm First Card (Repo/General, Cross-Host Continue, 2-7 switchable seats, live Ensemble Depth)
 *   2. 'review' — 1-Minute Actionable Review Card (Do First, checkable minority catches, Agreed/Split, 1-click Fix)
 *   3. 'ship'   — Confident Merge Card (Verified checklist + Merge to main)
 * Implements the MCP Apps JSON-RPC handshake (ui/initialize + ui/notifications/initialized + tools/call).
 */
export function renderInteractiveFlightCard(state = {}, providers = {}, knownWorkspaces = []) {
  const scope = state.task?.scope === 'general' ? 'general' : 'repo';
  const objective = state.task?.objective || '';
  const recommended =
    state.task?.strengthRecommendation ||
    recommendCouncilStrength(objective, {
      dirtyFiles: state.snapshot?.dirtyFiles || [],
      constraints: state.effectiveConstraints || [],
    });
  const tier = state.task?.preset || recommended.tier;
  const autoRoster = buildAutoRoster(providers, tier);
  const rawSeats =
    Array.isArray(state.task?.seats) && state.task.seats.length > 0
      ? state.task.seats
      : autoRoster.seats;
  const seats = rawSeats.map((s, i) => ({
    id: s.id || `seat-${i + 1}`,
    provider: s.provider || s.id || 'claude',
    model: s.model || 'anthropic/claude-sonnet-5.6',
    reasoningEffort: s.reasoningEffort || 'medium',
    roleLens: s.roleLens || 'neutral',
  }));
  const quorum =
    typeof state.task?.quorum === 'number'
      ? Math.min(7, Math.max(2, state.task.quorum))
      : Math.min(Math.max(2, seats.length), Math.max(2, Math.ceil(seats.length * 0.6)));
  const driftAlerts = Array.isArray(state.driftAlerts)
    ? state.driftAlerts
    : detectSessionDrift(state);
  const paused = Boolean(state.task?.paused);
  const currentRepoPath =
    scope === 'general' ? '' : state.snapshot?.repoPath || state.task?.repoPath || '';
  const repoName = state.snapshot?.repoName || 'General Workspace';
  const branch = state.snapshot?.branch || (scope === 'general' ? 'general' : 'main');
  const boundaries = state.effectiveConstraints || [];

  const workspaceOptions = [...knownWorkspaces];
  if (
    currentRepoPath &&
    currentRepoPath !== '__general__' &&
    !workspaceOptions.some((w) => w.path === currentRepoPath)
  ) {
    workspaceOptions.unshift({ name: repoName, path: currentRepoPath });
  }

  const initialPayload = JSON.stringify({
    view: state.view || 'start',
    scope,
    repoPath: currentRepoPath,
    repoName,
    branch,
    knownWorkspaces: workspaceOptions,
    paused,
    objective,
    tier,
    recommended,
    autoRosterNote: autoRoster.note,
    autoRosterMode: autoRoster.mode,
    connectedProviders: autoRoster.connected,
    lastActiveSession: state.lastActiveSession || null,
    usage: state.usage || null,
    usageOneLiner: formatUsageOneLiner(state.usage),
    pricing: MODEL_PRICING_PER_1M,
    review: state.review || null,
    directive: state.directive || null,
    proseMarkdown: state.proseMarkdown || '',
    proseMode: false,
    verification: state.verification || null,
    seats,
    quorum,
    boundaries,
    providers,
    presets: DEFAULT_PRESETS,
    catalog: MODEL_CATALOG,
    lenses: ROLE_LENSES,
    driftAlerts,
  }).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>COUNCIL — Interactive Flight Card</title>
<style>
  :root {
    color-scheme: dark;
    --bg: var(--color-background-primary, #0b0d12);
    --card: var(--color-background-secondary, #121621);
    --panel: var(--color-background-tertiary, #0e121b);
    --border: var(--color-border-primary, #232a3b);
    --text: var(--color-text-primary, #e6e9ef);
    --muted: var(--color-text-secondary, #8b95a7);
    --amber: #f59e0b;
    --green: #34d399;
    --rose: #fb7185;
    --sky: #38bdf8;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; background: var(--bg); color: var(--text); font-family: var(--font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif); line-height: 1.45; }
  .shell { max-width: 780px; margin: 0 auto; background: var(--card); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; box-shadow: 0 12px 36px rgba(0,0,0,.35); }
  .top { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--border); background: var(--panel); gap: 10px; flex-wrap: wrap; }
  .badge { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; padding: 3px 9px; border-radius: 999px; border: 1px solid rgba(52,211,153,.4); background: rgba(52,211,153,.12); color: var(--green); font-weight: 600; }
  .badge.paused { border-color: rgba(245,158,11,.4); background: rgba(245,158,11,.12); color: var(--amber); }
  .brand { font-weight: 700; letter-spacing: .08em; font-size: 13px; }
  .sub { font-size: 11px; color: var(--muted); }
  .btn { cursor: pointer; border: 1px solid var(--border); background: #192030; color: var(--text); padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 500; transition: .12s; }
  .btn:hover:not(:disabled) { border-color: var(--amber); color: #fff; }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .btn.primary { background: var(--amber); border-color: var(--amber); color: #0b0d12; font-weight: 600; }
  .btn.emerald { background: var(--green); border-color: var(--green); color: #0b0d12; font-weight: 600; }
  .btn.danger { padding: 4px 8px; color: var(--rose); border-color: rgba(251,113,133,.3); }
  .section { padding: 14px 16px; border-bottom: 1px solid var(--border); }
  .label { font-family: ui-monospace, monospace; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .scope-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .segmented { display: inline-flex; background: var(--panel); border: 1px solid var(--border); border-radius: 8px; padding: 2px; gap: 2px; }
  .seg-btn { cursor: pointer; border: none; background: transparent; color: var(--muted); padding: 4px 11px; border-radius: 6px; font-size: 12px; font-weight: 600; }
  .seg-btn.active { background: var(--amber); color: #0b0d12; }
  input[type=text], textarea, select { width: 100%; background: var(--panel); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 8px 10px; font-size: 13px; font-family: inherit; }
  input:focus, textarea:focus, select:focus { outline: none; border-color: var(--amber); }
  .roster-pill { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 9px 11px; border-radius: 9px; background: var(--panel); border: 1px solid var(--border); margin-top: 10px; }
  .avail-note { font-size: 12px; color: var(--muted); margin-top: 7px; }
  .tiers { display: inline-flex; gap: 5px; flex-wrap: wrap; }
  .tier { cursor: pointer; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: var(--muted); font-size: 11px; font-weight: 600; }
  .tier.active { border-color: var(--amber); background: rgba(245,158,11,.15); color: #fcd34d; }
  details.advanced { margin-top: 10px; }
  details.advanced summary { cursor: pointer; list-style: none; font-size: 12px; color: var(--muted); user-select: none; padding: 4px 0; display: inline-flex; align-items: center; gap: 6px; }
  details.advanced summary:hover { color: var(--text); }
  details.advanced summary::-webkit-details-marker { display: none; }
  .adv-body { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--border); }
  .seat-row { display: grid; grid-template-columns: 88px 1.4fr 130px 115px 30px; gap: 6px; align-items: center; margin-top: 7px; }
  .quorum-bar { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; gap: 8px; flex-wrap: wrap; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 3px 9px; border-radius: 999px; background: #161c2a; border: 1px solid var(--border); }
  .chip button { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 13px; padding: 0; }
  .drift { background: rgba(251,113,133,.09); border: 1px solid rgba(251,113,133,.35); border-radius: 10px; padding: 10px 12px; font-size: 12px; color: #fecdd3; }
  .signal-row { display: flex; gap: 10px; align-items: flex-start; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--panel); margin-top: 7px; font-size: 12px; }
  .signal-row.catch { border-color: rgba(245,158,11,.4); background: rgba(245,158,11,.08); }
  .footer { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: var(--panel); gap: 8px; flex-wrap: wrap; }
  .toast { font-size: 11px; font-family: ui-monospace, monospace; color: var(--green); }
  .hidden { display: none !important; }
  @media (max-width: 660px) { .seat-row { grid-template-columns: 1fr 1fr; } }
</style>
</head>
<body>
<div class="shell">
  <div class="top">
    <div>
      <div class="brand">COUNCIL <span id="headerRepo" class="sub">· ${esc(repoName)} (${esc(branch)})</span></div>
      <div class="sub">One invocation. Multiple minds. One direction.</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;">
      <span id="modeBadge" class="badge ${paused ? 'paused' : ''}">${paused ? '[COUNCIL ⏸ PAUSED — Solo Mode]' : '[COUNCIL ● ACTIVE]'}</span>
      <button id="toggleProseBtn" class="btn" title="Switch between interactive Card and plain Markdown Prose">Prose</button>
      <button id="togglePause" class="btn">${paused ? 'Resume Council' : '/council off'}</button>
    </div>
  </div>

  <!-- PROSE VIEW (1-click toggle for users who prefer plain Markdown) -->
  <div id="proseView" class="hidden">
    <div class="section">
      <div class="label"><span>Plain Markdown Prose</span><button id="copyProseBtn" class="btn">Copy Markdown</button></div>
      <pre id="proseBody" style="margin:0;padding:12px;border-radius:8px;background:var(--panel);border:1px solid var(--border);font-size:12px;white-space:pre-wrap;word-break:break-word;max-height:420px;overflow:auto;"></pre>
    </div>
  </div>

  <!-- VIEW 1: START / CONFIGURE -->
  <div id="viewStart">
    <div id="resumeBanner" class="section" style="display:none;background:rgba(245,158,11,.07);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:12px;font-weight:600;color:#fde68a;">↻ Continue last Council session?</div>
          <div id="resumeMeta" class="sub" style="margin-top:2px;"></div>
        </div>
        <div style="display:flex;gap:6px;">
          <button id="continueLastBtn" class="btn primary">Continue</button>
          <button id="dismissLastBtn" class="btn">Start fresh</button>
        </div>
      </div>
    </div>

    <div id="driftSection" class="section" style="display:${driftAlerts.length > 0 ? 'block' : 'none'};">
      <div id="driftBox" class="drift"></div>
    </div>

    <div class="section">
      <div class="scope-bar">
        <div class="segmented" role="tablist" aria-label="Workspace scope">
          <button id="scopeRepoBtn" class="seg-btn ${scope === 'repo' ? 'active' : ''}" data-scope="repo">Repo</button>
          <button id="scopeGeneralBtn" class="seg-btn ${scope === 'general' ? 'active' : ''}" data-scope="general">General</button>
        </div>
        <div id="repoSelectorWrap" style="flex:1;min-width:200px;display:${scope === 'repo' ? 'flex' : 'none'};gap:6px;">
          <select id="repoSelect" aria-label="Repository selector"></select>
          <input id="customRepoInput" type="text" placeholder="Custom repo path..." style="display:none;" />
        </div>
        <div id="generalPill" class="sub" style="display:${scope === 'general' ? 'block' : 'none'};">
          General Workspace (strategy, writing, research — no Git repo required)
        </div>
      </div>

      <div style="margin-top:12px;">
        <div class="label"><span>What are we working on?</span><span id="recBadge" style="color:var(--amber);"></span></div>
        <input id="northStar" type="text" value="${esc(objective)}" placeholder="Describe your goal (e.g., Review my auth refactor or compare two product ideas)" />
      </div>

      <div class="roster-pill">
        <div id="rosterSummary" style="font-size:12px;font-weight:600;"></div>
        <div class="tiers" id="tierButtons">
          <button class="tier" data-tier="light">Light</button>
          <button class="tier" data-tier="balanced">Balanced</button>
          <button class="tier" data-tier="heavy">Heavy</button>
          <button class="tier" data-tier="local">Local</button>
        </div>
      </div>
      <div id="availNote" class="avail-note"></div>

      <details id="advancedPanel" class="advanced">
        <summary>▸ Customize seats (2–7), role lenses, quorum &amp; boundaries</summary>
        <div class="adv-body">
          <div id="seatList"></div>
          <div class="quorum-bar">
            <div style="display:flex;align-items:center;gap:8px;">
              <button id="addSeatBtn" class="btn">+ Add Seat</button>
              <span id="seatCountLabel" class="sub"></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="sub">Quorum:</span>
              <select id="quorumSelect" style="width:auto;min-width:110px;"></select>
            </div>
          </div>

          <div style="margin-top:12px;">
            <div class="label"><span>Preserved Boundaries</span></div>
            <div id="boundaryChips" class="chips"></div>
            <div style="display:flex;gap:8px;margin-top:6px;">
              <input id="newBoundary" type="text" placeholder="Add boundary (e.g., Read only., Do not touch ios/)" />
              <button id="addBoundaryBtn" class="btn">+ Add</button>
            </div>
          </div>

          <div style="margin-top:12px;">
            <div class="label"><span>Editable Next Prompt</span></div>
            <textarea id="nextPrompt" rows="3" placeholder="Editable directive ready to copy or send..."></textarea>
          </div>
        </div>
      </details>
    </div>

    <div class="footer">
      <span id="toast" class="toast">${esc(formatUsageOneLiner(state.usage))} · Local-first</span>
      <div style="display:flex;gap:8px;">
        <button id="copyCmd" class="btn">Copy CLI Command</button>
        <button id="copyPrompt" class="btn primary">Start Council</button>
      </div>
    </div>
  </div>

  <!-- VIEW 2: 1-MINUTE ACTIONABLE REVIEW CARD -->
  <div id="viewReview" class="hidden">
    <div class="section">
      <div class="label"><span style="color:var(--amber);">Do This First</span><span id="reviewRunMeta" class="sub"></span></div>
      <div id="reviewDoFirst" style="font-size:14px;font-weight:600;line-height:1.45;"></div>

      <div id="reviewCatchesWrap" style="margin-top:12px;">
        <div class="label"><span>Only 1 Caught (Select to include in directive)</span></div>
        <div id="reviewCatches"></div>
      </div>

      <div id="reviewConflictsWrap" style="margin-top:12px;">
        <div class="label"><span>Splits &amp; Disagreements</span></div>
        <div id="reviewConflicts"></div>
      </div>

      <div id="reviewAgreeWrap" style="margin-top:12px;">
        <div class="label"><span>Agreed</span></div>
        <div id="reviewAgree"></div>
      </div>

      <details id="rawSeatsPanel" class="advanced" style="margin-top:12px;">
        <summary id="rawSeatsSummary">▸ Inspect raw seat answers (no smoothing)</summary>
        <div class="adv-body">
          <div id="rawSeatTabs" class="tiers" style="margin-bottom:8px;"></div>
          <pre id="rawSeatBody" style="margin:0;padding:10px;border-radius:8px;background:var(--panel);border:1px solid var(--border);font-size:11px;white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto;"></pre>
        </div>
      </details>
    </div>
    <div class="footer">
      <button id="backToStartBtn" class="btn">← Setup</button>
      <div style="display:flex;gap:8px;">
        <button id="copyReviewBtn" class="btn">Copy Summary</button>
        <button id="fixSelectedBtn" class="btn primary">Generate Directive →</button>
      </div>
    </div>
  </div>

  <!-- VIEW 3: EDITABLE DIRECTIVE CARD -->
  <div id="viewDirect" class="hidden">
    <div class="section">
      <div class="label"><span id="directTypeBadge" style="color:var(--amber);">Engineering Directive</span><span id="directExecutor" class="sub"></span></div>
      <div id="directWithheld" class="drift hidden" style="margin-bottom:10px;"></div>
      <textarea id="directBody" rows="6" placeholder="Editable engineering directive..."></textarea>
      <div id="directConstraints" class="chips" style="margin-top:8px;"></div>
    </div>
    <div class="footer">
      <button id="directBackBtn" class="btn">← Back</button>
      <div style="display:flex;gap:8px;">
        <button id="copyDirectBtn" class="btn primary">Copy Approved Directive</button>
      </div>
    </div>
  </div>

  <!-- VIEW 4: CONFIDENT SHIP / VERIFY CARD -->
  <div id="viewShip" class="hidden">
    <div class="section">
      <div class="label"><span style="color:var(--green);">Verification Report</span><span id="shipMeta" class="sub"></span></div>
      <div id="shipReqs"></div>
    </div>
    <div class="footer">
      <button id="shipBackBtn" class="btn">← Setup</button>
      <button id="mergeNowBtn" class="btn emerald">Merge Verified Branch →</button>
    </div>
  </div>
</div>

<script>
const state = ${initialPayload};

// --- MCP Apps JSON-RPC 2.0 Host Bridge ---
let mcpHostReady = false;
let rpcId = 1;
const pendingRpc = new Map();

function postToHost(payload) {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(payload, '*');
    return true;
  }
  return false;
}

function callMcpTool(name, args) {
  if (!mcpHostReady) return Promise.resolve({ ok: false, standalone: true });
  return new Promise((resolve) => {
    const id = rpcId++;
    const timer = setTimeout(() => {
      pendingRpc.delete(id);
      resolve({ ok: false, timeout: true });
    }, 8000);
    pendingRpc.set(id, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
    postToHost({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
  });
}

// Perform standard MCP Apps ui/initialize handshake on mount
if (window.parent && window.parent !== window) {
  const initId = rpcId++;
  pendingRpc.set(initId, () => {
    mcpHostReady = true;
    postToHost({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
  });
  postToHost({
    jsonrpc: '2.0',
    id: initId,
    method: 'ui/initialize',
    params: {
      protocolVersion: '2026-01-26',
      clientInfo: { name: 'council-flight-card', version: '0.7.0' },
      capabilities: {},
    },
  });
}

function setToast(msg) {
  const el = document.getElementById('toast');
  if (el) el.textContent = msg;
}

function classifyLocal(text) {
  const t = String(text || '').toLowerCase();
  if (/air[\\s-]*gapped|local[\\s-]*only|confidential/.test(t)) return { tier: 'local', reason: 'Sensitive boundary detected — restricted to local/private seats.' };
  if (/auth|passkey|jwt|payment|billing|stripe|charge|migration|schema|security|encrypt|delete|production|race condition|architecture|sync|rollover/.test(t)) return { tier: 'heavy', reason: 'High-stakes domain — heavy reasoning recommended.' };
  if (/css|style|spacing|padding|color|font|copy|typo|rename|label|button|readme|docs?/.test(t)) return { tier: 'light', reason: 'Low blast radius — fast ~4s check.' };
  return { tier: 'balanced', reason: 'Balanced speed and depth.' };
}

function providerForModel(model) {
  const found = state.catalog.find((c) => c.value === model);
  return found ? found.provider : 'claude';
}

function computeEnsembleDepth() {
  const weights = state.seats.map((s) => state.catalog.find((c) => c.value === s.model)?.weight ?? 2);
  const secs = state.seats.map((s) => state.catalog.find((c) => c.value === s.model)?.secs ?? 10);
  const avg = weights.reduce((a, b) => a + b, 0) / Math.max(1, weights.length);
  const estSec = Math.round(Math.max(...secs, 4) + Math.max(0, state.seats.length - 3) * 2);
  const tier = avg <= 1.35 ? 'light' : avg >= 2.45 ? 'heavy' : 'balanced';
  const label = tier[0].toUpperCase() + tier.slice(1);
  let estUsd = 0;
  state.seats.forEach((s) => {
    const p = (state.pricing && state.pricing[s.model]) || { input: 1.5, output: 6.0, billing: 'api' };
    if (p.billing === 'api') estUsd += (3000 / 1e6) * p.input + (900 / 1e6) * p.output;
  });
  const costLabel = estUsd === 0 ? 'plan quota' : (estUsd < 0.005 ? '~$0.003' : '~$' + estUsd.toFixed(2));
  return { tier, label, estSec, costLabel };
}

function pickModelsForConnectedProviders(tierName) {
  const connected = Array.isArray(state.connectedProviders) && state.connectedProviders.length > 0
    ? state.connectedProviders
    : [...new Set(state.seats.map((s) => s.provider))];
  const lenses = ['architect', 'red_team', 'minimalist'];
  const effort = tierName === 'light' ? 'low' : tierName === 'heavy' ? 'high' : 'medium';
  const wantWeight = tierName === 'light' ? 1 : tierName === 'heavy' ? 3 : 2;
  const result = [];
  for (let i = 0; i < 3; i++) {
    const prov = connected[i % connected.length];
    const candidates = state.catalog.filter((c) => c.provider === prov);
    candidates.sort((a, b) => Math.abs((a.weight || 2) - wantWeight) - Math.abs((b.weight || 2) - wantWeight));
    const chosen = candidates[0] || state.catalog[0];
    result.push({
      id: prov + '-' + lenses[i],
      provider: chosen.provider,
      model: chosen.value,
      reasoningEffort: effort,
      roleLens: lenses[i],
    });
  }
  return result;
}

function renderViewSwitch() {
  const proseOn = Boolean(state.proseMode);
  document.getElementById('proseView').classList.toggle('hidden', !proseOn);
  document.getElementById('viewStart').classList.toggle('hidden', proseOn || state.view !== 'start');
  document.getElementById('viewReview').classList.toggle('hidden', proseOn || state.view !== 'review');
  document.getElementById('viewDirect').classList.toggle('hidden', proseOn || state.view !== 'direct');
  document.getElementById('viewShip').classList.toggle('hidden', proseOn || state.view !== 'ship');
  document.getElementById('toggleProseBtn').textContent = proseOn ? 'Card' : 'Prose';
  if (proseOn) {
    document.getElementById('proseBody').textContent =
      state.proseMarkdown || document.getElementById('nextPrompt')?.value || 'No prose report loaded yet.';
  }
}

function renderDirectView() {
  const d = state.directive;
  if (!d) return;
  document.getElementById('directTypeBadge').textContent =
    String(d.directive_type || 'directive').toUpperCase() + ' DIRECTIVE';
  document.getElementById('directExecutor').textContent = d.recommended_executor
    ? 'Recommended executor: ' + d.recommended_executor
    : '';
  const withheldEl = document.getElementById('directWithheld');
  if (d.authorization_withheld) {
    withheldEl.classList.remove('hidden');
    withheldEl.textContent = '⚠ Authorization withheld: model prose contradicted preserved constraints.';
  } else {
    withheldEl.classList.add('hidden');
  }
  document.getElementById('directBody').value = d.directive_body || '';
  const chips = document.getElementById('directConstraints');
  chips.innerHTML = '';
  (d.preserved_constraints || []).forEach((c) => {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = '✓ ' + c;
    chips.appendChild(span);
  });
}

function renderReviewView() {
  const r = state.review;
  if (!r) return;
  document.getElementById('reviewRunMeta').textContent =
    (r.respondedCount || 0) + '/' + (r.totalSeats || 0) + ' blind · run ' + (r.runId || '');
  document.getElementById('reviewDoFirst').textContent = r.doFirst || 'Review findings below.';

  const catches = Array.isArray(r.onlyOne) ? r.onlyOne : [];
  document.getElementById('reviewCatchesWrap').style.display = catches.length ? 'block' : 'none';
  const catchEl = document.getElementById('reviewCatches');
  catchEl.innerHTML = '';
  catches.forEach((c, idx) => {
    const row = document.createElement('label');
    row.className = 'signal-row catch';
    row.style.cursor = 'pointer';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.dataset.idx = String(idx);
    cb.style.width = 'auto';
    const txt = document.createElement('span');
    txt.textContent = '[' + (c.id || ('F-0' + (idx + 1))) + '] ' + (c.reviewer ? c.reviewer + ': ' : '') + (c.point || '');
    row.append(cb, txt);
    catchEl.appendChild(row);
  });

  const conflicts = Array.isArray(r.conflicts) ? r.conflicts : [];
  document.getElementById('reviewConflictsWrap').style.display = conflicts.length ? 'block' : 'none';
  const confEl = document.getElementById('reviewConflicts');
  confEl.innerHTML = '';
  conflicts.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'signal-row';
    row.textContent = (c.topic || 'Split') + ' — ' + (c.how_to_settle || '');
    confEl.appendChild(row);
  });

  const agree = Array.isArray(r.agree) ? r.agree : [];
  document.getElementById('reviewAgreeWrap').style.display = agree.length ? 'block' : 'none';
  const agreeEl = document.getElementById('reviewAgree');
  agreeEl.innerHTML = '';
  agree.forEach((a) => {
    const row = document.createElement('div');
    row.className = 'signal-row';
    row.textContent = '✓ ' + (a.point || a);
    agreeEl.appendChild(row);
  });

  const rawSeats = Array.isArray(r.rawSeats) ? r.rawSeats : [];
  const rawPanel = document.getElementById('rawSeatsPanel');
  rawPanel.style.display = rawSeats.length ? 'block' : 'none';
  if (rawSeats.length) {
    const summaryLabels = rawSeats
      .map((s) => (s.provider || s.id) + ' · ' + ((s.durationMs || 0) / 1000).toFixed(1) + 's')
      .join(' | ');
    document.getElementById('rawSeatsSummary').textContent = '▸ Inspect raw seat answers (' + summaryLabels + ')';
    const tabs = document.getElementById('rawSeatTabs');
    const body = document.getElementById('rawSeatBody');
    tabs.innerHTML = '';
    const activeIdx = typeof state.activeRawSeatIdx === 'number' && state.activeRawSeatIdx < rawSeats.length
      ? state.activeRawSeatIdx
      : 0;
    rawSeats.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.className = 'tier' + (i === activeIdx ? ' active' : '');
      btn.textContent = (s.provider || s.id) + (s.roleLens && s.roleLens !== 'neutral' ? ' [' + s.roleLens + ']' : '');
      btn.onclick = () => { state.activeRawSeatIdx = i; renderReviewView(); };
      tabs.appendChild(btn);
    });
    const cur = rawSeats[activeIdx];
    const p = cur.parsed || {};
    const lines = [
      'Model: ' + (cur.model || 'unknown') + '  (' + ((cur.durationMs || 0) / 1000).toFixed(1) + 's)',
      'Verdict: ' + (p.verdict || '(none)'),
      '',
      'Key Points:',
      ...(Array.isArray(p.key_points) && p.key_points.length ? p.key_points.map((k) => '  • ' + k) : ['  (none)']),
      '',
      'Bugs / Risks:',
      ...(Array.isArray(p.bugs_or_risks) && p.bugs_or_risks.length
        ? p.bugs_or_risks.map((b) => '  • [' + String(b.severity || 'med').toUpperCase() + '] ' + (b.location ? b.location + ' — ' : '') + (b.issue || ''))
        : ['  (none)']),
    ];
    body.textContent = lines.join('\n');
  }
}

function renderShipView() {
  const v = state.verification;
  if (!v) return;
  const reqs = Array.isArray(v.requirements) ? v.requirements : [];
  const wrap = document.getElementById('shipReqs');
  wrap.innerHTML = '';
  reqs.forEach((req) => {
    const row = document.createElement('div');
    row.className = 'signal-row';
    const icon = req.disposition === 'satisfied' ? '✓ ' : req.disposition === 'failed' ? '✗ ' : '? ';
    row.textContent = icon + '[' + req.id + '] ' + req.requirement + ' (' + String(req.disposition).toUpperCase() + ')';
    wrap.appendChild(row);
  });
  const regs = (v.demonstrated_regressions || []).length;
  document.getElementById('shipMeta').textContent = reqs.length + ' requirements · ' + regs + ' regressions';
}

function renderResumeBanner() {
  const banner = document.getElementById('resumeBanner');
  const last = state.lastActiveSession;
  if (!last || !last.objective || state.dismissedResume) {
    banner.style.display = 'none';
    return;
  }
  banner.style.display = 'block';
  document.getElementById('resumeMeta').textContent =
    '"' + last.objective + '" · ' + (last.scope === 'general' ? 'General Workspace' : (last.workspacePath || 'Repo'));
}

function renderDrift() {
  const sec = document.getElementById('driftSection');
  const box = document.getElementById('driftBox');
  const alerts = Array.isArray(state.driftAlerts) ? state.driftAlerts : [];
  if (alerts.length === 0) {
    sec.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  sec.style.display = 'block';
  box.innerHTML = '';
  const strong = document.createElement('strong');
  strong.textContent = '⚠ DRIFT DETECTED (' + alerts.length + ')';
  const ul = document.createElement('ul');
  ul.style.cssText = 'margin:6px 0 0 18px;padding:0;';
  alerts.forEach((a) => {
    const li = document.createElement('li');
    const sev = document.createElement('strong');
    sev.textContent = '[' + String(a.severity || 'high').toUpperCase() + '] ';
    li.append(sev, document.createTextNode(String(a.message || '')));
    ul.appendChild(li);
  });
  box.append(strong, ul);
}

function renderRepoSelector() {
  document.getElementById('scopeRepoBtn').classList.toggle('active', state.scope === 'repo');
  document.getElementById('scopeGeneralBtn').classList.toggle('active', state.scope === 'general');
  document.getElementById('repoSelectorWrap').style.display = state.scope === 'repo' ? 'flex' : 'none';
  document.getElementById('generalPill').style.display = state.scope === 'general' ? 'block' : 'none';

  const headerRepo = document.getElementById('headerRepo');
  headerRepo.textContent = state.scope === 'general'
    ? ' · General Workspace (general)'
    : ' · ' + (state.repoName || 'Repo') + ' (' + (state.branch || 'main') + ')';

  const sel = document.getElementById('repoSelect');
  sel.innerHTML = '';
  const list = Array.isArray(state.knownWorkspaces) ? state.knownWorkspaces : [];
  list.forEach((ws) => {
    const opt = document.createElement('option');
    opt.value = ws.path;
    opt.textContent = ws.name + ' — ' + ws.path;
    if (ws.path === state.repoPath) opt.selected = true;
    sel.appendChild(opt);
  });
  const customOpt = document.createElement('option');
  customOpt.value = '__custom__';
  customOpt.textContent = '+ Custom repository path...';
  if (list.length === 0) customOpt.selected = true;
  sel.appendChild(customOpt);
}

function renderAll() {
  renderViewSwitch();
  renderReviewView();
  renderDirectView();
  renderShipView();

  const maxQ = Math.max(2, Math.min(7, state.seats.length));
  if (state.quorum > maxQ) state.quorum = maxQ;
  if (state.quorum < 2) state.quorum = 2;

  const badge = document.getElementById('modeBadge');
  badge.textContent = state.paused
    ? '[COUNCIL ⏸ PAUSED — Solo Mode]'
    : '[COUNCIL ● ACTIVE · ' + state.seats.length + ' seats · Quorum ' + state.quorum + '+]';
  badge.className = 'badge' + (state.paused ? ' paused' : '');
  document.getElementById('togglePause').textContent = state.paused ? 'Resume Council' : '/council off';

  renderResumeBanner();
  renderDrift();
  renderRepoSelector();

  const rec = classifyLocal(state.objective + ' ' + state.boundaries.join(' '));
  const ensemble = computeEnsembleDepth();
  document.getElementById('recBadge').textContent =
    'Ensemble: ' + ensemble.label + ' (~' + ensemble.estSec + 's · ' + ensemble.costLabel + ') · Suggested: ' + rec.tier.toUpperCase();

  const uniqueProviders = [...new Set(state.seats.map((s) => s.provider))];
  document.getElementById('rosterSummary').textContent =
    '● ' + state.seats.length + ' blind seats (' + uniqueProviders.join(' · ') + ') · ' + ensemble.label + ' (~' + ensemble.estSec + 's · ' + ensemble.costLabel + ') · Quorum ' + state.quorum + '+';
  document.getElementById('availNote').textContent = state.autoRosterNote || rec.reason;

  document.querySelectorAll('.tier').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tier === ensemble.tier);
  });

  const seatList = document.getElementById('seatList');
  seatList.innerHTML = '';
  state.seats.forEach((seat, idx) => {
    const row = document.createElement('div');
    row.className = 'seat-row';

    const lbl = document.createElement('div');
    lbl.style.fontSize = '12px';
    lbl.style.fontWeight = '600';
    lbl.textContent = 'Seat ' + (idx + 1) + ' (' + seat.provider + ')';

    const selModel = document.createElement('select');
    state.catalog.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      if (item.value === seat.model) opt.selected = true;
      selModel.appendChild(opt);
    });
    selModel.onchange = () => {
      state.seats[idx].model = selModel.value;
      state.seats[idx].provider = providerForModel(selModel.value);
      renderAll();
    };

    const selLens = document.createElement('select');
    state.lenses.forEach((lens) => {
      const opt = document.createElement('option');
      opt.value = lens.value;
      opt.textContent = lens.label;
      if ((seat.roleLens || 'neutral') === lens.value) opt.selected = true;
      selLens.appendChild(opt);
    });
    selLens.onchange = () => {
      state.seats[idx].roleLens = selLens.value;
      syncPrompt();
    };

    const selEff = document.createElement('select');
    ['low', 'medium', 'high'].forEach((lvl) => {
      const opt = document.createElement('option');
      opt.value = lvl;
      opt.textContent = 'Reasoning: ' + lvl;
      if ((seat.reasoningEffort || 'medium') === lvl) opt.selected = true;
      selEff.appendChild(opt);
    });
    selEff.onchange = () => {
      state.seats[idx].reasoningEffort = selEff.value;
      syncPrompt();
    };

    const rm = document.createElement('button');
    rm.className = 'btn danger';
    rm.textContent = '×';
    rm.title = 'Remove seat (min 2)';
    rm.disabled = state.seats.length <= 2;
    rm.onclick = () => {
      if (state.seats.length <= 2) return;
      state.seats.splice(idx, 1);
      renderAll();
    };

    row.append(lbl, selModel, selLens, selEff, rm);
    seatList.appendChild(row);
  });

  document.getElementById('addSeatBtn').disabled = state.seats.length >= 7;
  document.getElementById('seatCountLabel').textContent = state.seats.length + ' / 7 seats active';

  const qSel = document.getElementById('quorumSelect');
  qSel.innerHTML = '';
  for (let q = 2; q <= Math.max(2, state.seats.length); q++) {
    const opt = document.createElement('option');
    opt.value = String(q);
    opt.textContent = q + ' of ' + state.seats.length + ' (' + (q === state.seats.length ? 'Unanimous' : 'Quorum ' + q + '+') + ')';
    if (q === state.quorum) opt.selected = true;
    qSel.appendChild(opt);
  }

  const chips = document.getElementById('boundaryChips');
  chips.innerHTML = '';
  state.boundaries.forEach((b, i) => {
    const c = document.createElement('span');
    c.className = 'chip';
    const txt = document.createElement('span');
    txt.textContent = '✓ ' + b;
    const x = document.createElement('button');
    x.textContent = '×';
    x.onclick = () => { state.boundaries.splice(i, 1); renderAll(); };
    c.append(txt, x);
    chips.appendChild(c);
  });

  syncPrompt();
}

function syncPrompt() {
  const el = document.getElementById('nextPrompt');
  const seatSummary = state.seats
    .map((s) => s.model + ' [' + (s.roleLens || 'neutral') + ', ' + (s.reasoningEffort || 'medium') + ']')
    .join(', ');
  const scopeLine = state.scope === 'general' ? 'General Workspace' : (state.repoPath || state.repoName || 'Current Repo');
  el.value =
    'Scope: ' + scopeLine +
    '\\nNorth Star: ' + (state.objective || '(set objective)') +
    '\\nSeats (' + state.seats.length + ', quorum ' + state.quorum + '+): ' + seatSummary +
    '\\nConstraints: ' + (state.boundaries.join('; ') || 'none');
}

document.getElementById('continueLastBtn').onclick = async () => {
  const last = state.lastActiveSession;
  if (!last) return;
  const res = await callMcpTool('council_resume', {
    scope: last.scope === 'general' ? 'general' : 'repo',
    repo_path: last.scope === 'general' ? undefined : last.workspacePath,
    task_id: last.taskId,
    paused: false,
  });
  state.scope = last.scope === 'general' ? 'general' : 'repo';
  if (last.workspacePath && last.workspacePath !== '__general__') state.repoPath = last.workspacePath;
  state.objective = last.objective || state.objective;
  document.getElementById('northStar').value = state.objective;
  state.dismissedResume = true;
  setToast(res.ok ? 'Resumed session via Council MCP!' : 'Loaded locally — run /council in chat to sync.');
  renderAll();
};

document.getElementById('dismissLastBtn').onclick = () => {
  state.dismissedResume = true;
  renderAll();
};

document.getElementById('scopeRepoBtn').onclick = () => { state.scope = 'repo'; renderAll(); };
document.getElementById('scopeGeneralBtn').onclick = () => { state.scope = 'general'; renderAll(); };

document.getElementById('repoSelect').onchange = (e) => {
  const customInput = document.getElementById('customRepoInput');
  if (e.target.value === '__custom__') {
    customInput.style.display = 'block';
    customInput.focus();
  } else {
    customInput.style.display = 'none';
    state.repoPath = e.target.value;
    const found = (state.knownWorkspaces || []).find((w) => w.path === e.target.value);
    if (found) state.repoName = found.name;
    renderAll();
  }
};

document.getElementById('customRepoInput').onchange = (e) => {
  if (!e.target.value.trim()) return;
  state.repoPath = e.target.value.trim();
  state.repoName = state.repoPath.split(/[\\\\/]/).filter(Boolean).pop() || 'Custom Repo';
  renderAll();
};

// [F-03] Single-subscription safe + Add Seat: picks from connected providers first!
document.getElementById('addSeatBtn').onclick = () => {
  if (state.seats.length >= 7) return;
  const connected = Array.isArray(state.connectedProviders) && state.connectedProviders.length > 0
    ? state.connectedProviders
    : [...new Set(state.seats.map((s) => s.provider))];
  const nextProvider = connected[state.seats.length % connected.length] || 'claude';
  const catalogMatch = state.catalog.find((c) => c.provider === nextProvider) || state.catalog[0];
  const lensOrder = ['security', 'red_team', 'architect', 'minimalist', 'neutral'];
  const nextLens = lensOrder[state.seats.length % lensOrder.length];
  state.seats.push({
    id: nextProvider + '-' + nextLens + '-' + (state.seats.length + 1),
    provider: catalogMatch.provider,
    model: catalogMatch.value,
    reasoningEffort: 'medium',
    roleLens: nextLens,
  });
  renderAll();
};

document.getElementById('quorumSelect').onchange = (e) => {
  state.quorum = Number(e.target.value) || 2;
  renderAll();
};

document.getElementById('northStar').oninput = (e) => { state.objective = e.target.value; renderAll(); };

document.getElementById('togglePause').onclick = async () => {
  const nextPaused = !state.paused;
  const res = await callMcpTool('council_resume', {
    scope: state.scope,
    repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
    paused: nextPaused,
  });
  state.paused = nextPaused;
  setToast(res.ok ? (nextPaused ? 'Council paused.' : 'Council resumed.') : 'Preview toggled — type /council off in chat to sync.');
  renderAll();
};

// [F-03] Tier buttons respect connected providers instead of overwriting single-account rosters
document.querySelectorAll('.tier').forEach((btn) => {
  btn.onclick = () => {
    state.tier = btn.dataset.tier;
    if (state.tier === 'local') {
      state.seats = [
        { id: 'local-1', provider: 'ollama', model: 'ollama:qwen2.5-coder:32b', reasoningEffort: 'medium', roleLens: 'architect' },
        { id: 'local-2', provider: 'ollama', model: 'ollama:qwen2.5-coder:32b', reasoningEffort: 'medium', roleLens: 'red_team' },
      ];
    } else {
      state.seats = pickModelsForConnectedProviders(state.tier);
    }
    renderAll();
  };
});

document.getElementById('addBoundaryBtn').onclick = () => {
  const inp = document.getElementById('newBoundary');
  if (!inp.value.trim()) return;
  state.boundaries.push(inp.value.trim());
  inp.value = '';
  renderAll();
};

// [F-01] Start Council calls council_start via MCP App bridge when hosted, with clean clipboard fallback
document.getElementById('copyPrompt').onclick = async () => {
  if (state.objective.trim().length >= 3) {
    const res = await callMcpTool('council_start', {
      objective: state.objective.trim(),
      scope: state.scope,
      repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
      seats: state.seats,
      quorum: state.quorum,
      constraints: state.boundaries,
      preset: state.tier,
    });
    if (res.ok) {
      setToast('Council session started!');
      return;
    }
  }
  navigator.clipboard?.writeText(document.getElementById('nextPrompt').value);
  setToast('Copied Council brief to clipboard (paste into chat).');
};

function shellQuoteSingle(str) {
  return "'" + String(str ?? '').replaceAll("'", "'\\\\''") + "'";
}

document.getElementById('copyCmd').onclick = () => {
  const scopeFlags = state.scope === 'general'
    ? ' --general'
    : (state.repoPath ? ' --repo ' + shellQuoteSingle(state.repoPath) : '');
  const modelsFlag = [...new Set(state.seats.map((s) => s.provider))].join(',');
  const cmd =
    'council start ' +
    shellQuoteSingle(state.objective || 'Review current changes') +
    scopeFlags +
    ' --preset ' + shellQuoteSingle(state.tier) +
    (modelsFlag ? ' --models ' + shellQuoteSingle(modelsFlag) : '') +
    state.boundaries.map((b) => ' --constraint ' + shellQuoteSingle(b)).join('');
  navigator.clipboard?.writeText(cmd);
  setToast('Copied portable CLI command!');
};

document.getElementById('toggleProseBtn').onclick = () => {
  state.proseMode = !state.proseMode;
  renderViewSwitch();
};
document.getElementById('copyProseBtn').onclick = () => {
  navigator.clipboard?.writeText(document.getElementById('proseBody').textContent || '');
  setToast('Copied Markdown prose!');
};
document.getElementById('directBackBtn').onclick = () => { state.view = 'start'; renderAll(); };
document.getElementById('copyDirectBtn').onclick = () => {
  navigator.clipboard?.writeText(document.getElementById('directBody').value || '');
  setToast('Copied directive to clipboard!');
};
document.getElementById('backToStartBtn').onclick = () => { state.view = 'start'; renderAll(); };
document.getElementById('shipBackBtn').onclick = () => { state.view = 'start'; renderAll(); };

document.getElementById('copyReviewBtn').onclick = () => {
  navigator.clipboard?.writeText(state.review?.doFirst || '');
  setToast('Copied review summary.');
};

document.getElementById('fixSelectedBtn').onclick = async () => {
  if (state.review?.runId) {
    const res = await callMcpTool('council_direct', {
      run_id: state.review.runId,
      repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
      constraints: state.boundaries,
    });
    if (res.ok) {
      setToast('Directive generated via Council MCP!');
      return;
    }
  }
  navigator.clipboard?.writeText('Generate directive for run ' + (state.review?.runId || ''));
  setToast('Copied directive command.');
};

document.getElementById('mergeNowBtn').onclick = async () => {
  const res = await callMcpTool('council_merge', {
    repo_path: state.repoPath || undefined,
    approved_by_developer: true,
  });
  setToast(res.ok ? 'Verified branch merged to main!' : 'Run council_merge(approved_by_developer: true) in chat.');
};

// Handle MCP Apps JSON-RPC responses & ui/notifications/tool-result
window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.id && pendingRpc.has(msg.id)) {
    const cb = pendingRpc.get(msg.id);
    pendingRpc.delete(msg.id);
    cb({ ok: !msg.error, result: msg.result, error: msg.error });
    return;
  }
  const payload =
    msg.method === 'ui/notifications/tool-result'
      ? msg.params?.structuredContent || msg.params
      : msg.structuredContent;
  if (!payload || typeof payload !== 'object') return;
  if (payload.view) state.view = payload.view;
  if (payload.scope) state.scope = payload.scope;
  if (payload.repoPath !== undefined) state.repoPath = payload.repoPath;
  if (payload.repoName) state.repoName = payload.repoName;
  if (payload.branch) state.branch = payload.branch;
  if (Array.isArray(payload.knownWorkspaces)) state.knownWorkspaces = payload.knownWorkspaces;
  if (typeof payload.objective === 'string') {
    state.objective = payload.objective;
    document.getElementById('northStar').value = payload.objective;
  }
  if (typeof payload.paused === 'boolean') state.paused = payload.paused;
  if (Array.isArray(payload.seats) && payload.seats.length > 0) state.seats = payload.seats;
  if (typeof payload.quorum === 'number') state.quorum = payload.quorum;
  if (Array.isArray(payload.boundaries)) state.boundaries = payload.boundaries;
  if (Array.isArray(payload.driftAlerts)) state.driftAlerts = payload.driftAlerts;
  if (payload.review) state.review = payload.review;
  if (payload.directive) state.directive = payload.directive;
  if (typeof payload.proseMarkdown === 'string') state.proseMarkdown = payload.proseMarkdown;
  if (payload.verification) state.verification = payload.verification;
  if (payload.lastActiveSession !== undefined) state.lastActiveSession = payload.lastActiveSession;
  renderAll();
});

renderAll();
</script>
</body>
</html>`;
}

export function renderMcpAppHtml(defaultState = {}, defaultProviders = {}, knownWorkspaces = []) {
  return renderInteractiveFlightCard(defaultState, defaultProviders, knownWorkspaces);
}

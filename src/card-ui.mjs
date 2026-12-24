import {
  buildAutoRoster,
  DEFAULT_PRESETS,
  detectSessionDrift,
  recommendCouncilStrength,
} from './workspace.mjs';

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

const EXTRA_SEAT_DEFAULTS = [
  { id: 'deepseek-r1', provider: 'openrouter', model: 'deepseek/deepseek-r1', reasoningEffort: 'high', roleLens: 'red_team' },
  { id: 'grok-4', provider: 'openrouter', model: 'x-ai/grok-4', reasoningEffort: 'medium', roleLens: 'architect' },
  { id: 'claude-sec', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high', roleLens: 'security' },
  { id: 'gemini-min', provider: 'gemini', model: 'gemini-3.8-flash', reasoningEffort: 'low', roleLens: 'minimalist' },
];

/**
 * Renders a clean, uncluttered, zero-dependency interactive HTML Council Flight Card.
 * - Progressive disclosure keeps the first card calm and high-retention (3-second start).
 * - Auto-detects connected accounts: even with a single account (e.g. only Claude),
 *   immediately configures a 3-seat blind quorum with Role Lenses and a quiet availability note.
 * - Expands on click to reveal 2-7 dynamic seats, Quorum, Role Lenses, and Boundaries.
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
    provider: s.provider || s.id || 'openrouter',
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
    lastActiveSession: state.lastActiveSession || null,
    seats,
    quorum,
    boundaries,
    providers,
    presets: DEFAULT_PRESETS,
    catalog: MODEL_CATALOG,
    lenses: ROLE_LENSES,
    extraSeatDefaults: EXTRA_SEAT_DEFAULTS,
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
  .btn.primary:hover { filter: brightness(1.08); }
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
  .avail-note strong { color: var(--green); font-weight: 600; }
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
  .footer { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: var(--panel); gap: 8px; flex-wrap: wrap; }
  .toast { font-size: 11px; font-family: ui-monospace, monospace; color: var(--green); }
  @media (max-width: 660px) {
    .seat-row { grid-template-columns: 1fr 1fr; }
  }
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
      <button id="togglePause" class="btn">${paused ? 'Resume Council' : '/council off'}</button>
    </div>
  </div>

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
    <span id="toast" class="toast">Ready</span>
    <div style="display:flex;gap:8px;">
      <button id="copyCmd" class="btn">Copy CLI Command</button>
      <button id="copyPrompt" class="btn primary">Start Council</button>
    </div>
  </div>
</div>

<script>
const state = ${initialPayload};

function classifyLocal(text) {
  const t = String(text || '').toLowerCase();
  if (/air[\\s-]*gapped|local[\\s-]*only|confidential/.test(t)) return { tier: 'local', reason: 'Sensitive boundary detected — restricted to local/private seats.' };
  if (/auth|passkey|jwt|payment|billing|stripe|charge|migration|schema|security|encrypt|delete|production|race condition|architecture|sync|rollover/.test(t)) return { tier: 'heavy', reason: 'High-stakes domain — heavy reasoning recommended.' };
  if (/css|style|spacing|padding|color|font|copy|typo|rename|label|button|readme|docs?/.test(t)) return { tier: 'light', reason: 'Low blast radius — fast ~4s check.' };
  return { tier: 'balanced', reason: 'Balanced speed and depth.' };
}

function providerForModel(model) {
  const found = state.catalog.find((c) => c.value === model);
  return found ? found.provider : 'openrouter';
}

function computeEnsembleDepth() {
  const weights = state.seats.map((s) => state.catalog.find((c) => c.value === s.model)?.weight ?? 2);
  const secs = state.seats.map((s) => state.catalog.find((c) => c.value === s.model)?.secs ?? 10);
  const avg = weights.reduce((a, b) => a + b, 0) / Math.max(1, weights.length);
  const estSec = Math.round(Math.max(...secs, 4) + Math.max(0, state.seats.length - 3) * 2);
  const tier = avg <= 1.35 ? 'light' : avg >= 2.45 ? 'heavy' : 'balanced';
  const label = tier[0].toUpperCase() + tier.slice(1);
  return { tier, label, estSec };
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
    'Ensemble: ' + ensemble.label + ' (~' + ensemble.estSec + 's) · Suggested: ' + rec.tier.toUpperCase();

  const uniqueProviders = [...new Set(state.seats.map((s) => s.provider))];
  document.getElementById('rosterSummary').textContent =
    '● ' + state.seats.length + ' blind seats (' + uniqueProviders.join(' · ') + ') · ' + ensemble.label + ' (~' + ensemble.estSec + 's) · Quorum ' + state.quorum + '+';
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

document.getElementById('continueLastBtn').onclick = () => {
  const last = state.lastActiveSession;
  if (!last) return;
  state.scope = last.scope === 'general' ? 'general' : 'repo';
  if (last.workspacePath && last.workspacePath !== '__general__') state.repoPath = last.workspacePath;
  state.objective = last.objective || state.objective;
  document.getElementById('northStar').value = state.objective;
  state.dismissedResume = true;
  document.getElementById('toast').textContent = 'Resumed last Council session!';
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

document.getElementById('addSeatBtn').onclick = () => {
  if (state.seats.length >= 7) return;
  const pick = state.extraSeatDefaults[(state.seats.length - 3 + state.extraSeatDefaults.length) % state.extraSeatDefaults.length];
  state.seats.push({
    id: pick.id + '-' + (state.seats.length + 1),
    provider: pick.provider,
    model: pick.model,
    reasoningEffort: pick.reasoningEffort,
    roleLens: pick.roleLens,
  });
  renderAll();
};

document.getElementById('quorumSelect').onchange = (e) => {
  state.quorum = Number(e.target.value) || 2;
  renderAll();
};

document.getElementById('northStar').oninput = (e) => { state.objective = e.target.value; renderAll(); };
document.getElementById('togglePause').onclick = () => { state.paused = !state.paused; renderAll(); };
document.querySelectorAll('.tier').forEach((btn) => {
  btn.onclick = () => {
    state.tier = btn.dataset.tier;
    if (state.presets[state.tier]?.seats) {
      state.seats = JSON.parse(JSON.stringify(state.presets[state.tier].seats)).map((s, i) => ({
        id: s.id || 'seat-' + (i + 1),
        provider: s.provider || s.id,
        model: s.model,
        reasoningEffort: s.reasoningEffort || 'medium',
        roleLens: s.roleLens || 'neutral',
      }));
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
document.getElementById('copyPrompt').onclick = () => {
  navigator.clipboard?.writeText(document.getElementById('nextPrompt').value);
  document.getElementById('toast').textContent = 'Copied Council brief to clipboard!';
};
function shellQuoteSingle(str) {
  return "'" + String(str ?? '').replaceAll("'", "'\\\\''") + "'";
}

document.getElementById('copyCmd').onclick = () => {
  const scopeFlags = state.scope === 'general'
    ? ' --general'
    : (state.repoPath ? ' --repo ' + shellQuoteSingle(state.repoPath) : '');
  const cmd =
    'node src/cli.mjs start ' +
    shellQuoteSingle(state.objective) +
    scopeFlags +
    ' --preset ' + shellQuoteSingle(state.tier) +
    state.boundaries.map((b) => ' --constraint ' + shellQuoteSingle(b)).join('');
  navigator.clipboard?.writeText(cmd);
  document.getElementById('toast').textContent = 'Copied shell-safe CLI command!';
};

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  const payload =
    msg.method === 'ui/notifications/tool-result'
      ? msg.params?.structuredContent || msg.params
      : msg.structuredContent;
  if (!payload || typeof payload !== 'object') return;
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
  renderAll();
});

renderAll();
</script>
</body>
</html>`;
}

/**
 * Renders the self-contained MCP App HTML document served at ui://council/app.html
 * with MIME type text/html;profile=mcp-app.
 */
export function renderMcpAppHtml(defaultState = {}, defaultProviders = {}, knownWorkspaces = []) {
  return renderInteractiveFlightCard(defaultState, defaultProviders, knownWorkspaces);
}

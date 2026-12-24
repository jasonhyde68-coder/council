import { DEFAULT_PRESETS, detectSessionDrift, recommendCouncilStrength } from './workspace.mjs';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const MODEL_CATALOG = [
  { group: 'Claude', value: 'anthropic/claude-opus-5.6', label: 'Claude Opus 5.6 (Flagship)' },
  { group: 'Claude', value: 'anthropic/claude-sonnet-5.6', label: 'Claude Sonnet 5.6 (Balanced)' },
  { group: 'Claude', value: 'anthropic/claude-haiku-4.5', label: 'Claude Haiku 4.5 (Fast/Light)' },
  { group: 'OpenAI / Codex', value: 'codex-cli', label: 'Codex CLI (ChatGPT Plan)' },
  { group: 'OpenAI / Codex', value: 'gpt-4.1', label: 'GPT-4.1 (API)' },
  { group: 'OpenAI / Codex', value: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast/Light)' },
  { group: 'Gemini', value: 'gemini-4-neon', label: 'Gemini 4 Neon (Flagship)' },
  { group: 'Gemini', value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Balanced)' },
  { group: 'Gemini', value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fast/Light)' },
  { group: 'Open / Local', value: 'deepseek/deepseek-r1', label: 'DeepSeek R1 (OpenRouter)' },
  { group: 'Open / Local', value: 'ollama:qwen2.5-coder:32b', label: 'Ollama Qwen 2.5 Coder (Local)' },
];

/**
 * Renders a self-contained, zero-dependency interactive HTML Council Flight Card.
 * Safe against XSS (all dynamic values HTML-escaped and JSON-encoded safely).
 */
export function renderInteractiveFlightCard(state, providers = {}) {
  const objective = state.task?.objective || '';
  const recommended =
    state.task?.strengthRecommendation ||
    recommendCouncilStrength(objective, {
      dirtyFiles: state.snapshot?.dirtyFiles || [],
      constraints: state.effectiveConstraints || [],
    });
  const seats = state.task?.seats || recommended.seats || DEFAULT_PRESETS.balanced.seats;
  const driftAlerts = Array.isArray(state.driftAlerts)
    ? state.driftAlerts
    : detectSessionDrift(state);
  const paused = Boolean(state.task?.paused);
  const repoLabel = `${state.snapshot?.repoName || 'General Workspace'} (${state.snapshot?.branch || 'general'})`;
  const boundaries = state.effectiveConstraints || [];

  const initialPayload = JSON.stringify({
    paused,
    objective,
    tier: state.task?.preset || recommended.tier,
    recommended,
    seats,
    boundaries,
    providers,
    presets: DEFAULT_PRESETS,
    catalog: MODEL_CATALOG,
  }).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>COUNCIL — Interactive Flight Card</title>
<style>
  :root { color-scheme: dark; --bg: #0b0d12; --card: #121621; --panel: #0e121b; --border: #232a3b; --text: #e6e9ef; --muted: #8b95a7; --amber: #f59e0b; --green: #34d399; --rose: #fb7185; --sky: #38bdf8; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: var(--bg); color: var(--text); font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.45; }
  .shell { max-width: 780px; margin: 0 auto; background: var(--card); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; box-shadow: 0 18px 50px rgba(0,0,0,.45); }
  .top { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--border); background: #0f131d; gap: 12px; flex-wrap: wrap; }
  .badge { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(52,211,153,.4); background: rgba(52,211,153,.12); color: var(--green); font-weight: 600; }
  .badge.paused { border-color: rgba(245,158,11,.4); background: rgba(245,158,11,.12); color: var(--amber); }
  .brand { font-weight: 700; letter-spacing: .08em; font-size: 13px; }
  .sub { font-size: 11px; color: var(--muted); }
  .btn { cursor: pointer; border: 1px solid var(--border); background: #192030; color: var(--text); padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 500; transition: .12s; }
  .btn:hover { border-color: var(--amber); color: #fff; }
  .btn.primary { background: var(--amber); border-color: var(--amber); color: #0b0d12; font-weight: 600; }
  .btn.primary:hover { filter: brightness(1.08); }
  .section { padding: 16px 18px; border-bottom: 1px solid var(--border); }
  .label { font-family: ui-monospace, monospace; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; }
  input[type=text], textarea, select { width: 100%; background: var(--panel); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 9px 11px; font-size: 13px; font-family: inherit; }
  input:focus, textarea:focus, select:focus { outline: none; border-color: var(--amber); }
  .tiers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 8px; }
  .tier { cursor: pointer; text-align: left; padding: 9px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--panel); color: var(--text); }
  .tier.active { border-color: var(--amber); background: rgba(245,158,11,.12); }
  .tier-name { font-size: 12px; font-weight: 600; }
  .tier-sub { font-size: 10px; color: var(--muted); margin-top: 2px; }
  .reason { margin-top: 8px; font-size: 12px; color: #fcd34d; background: rgba(245,158,11,.08); border: 1px solid rgba(245,158,11,.25); padding: 8px 10px; border-radius: 8px; }
  .seat-row { display: grid; grid-template-columns: 110px 1fr 120px; gap: 8px; align-items: center; margin-top: 8px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 4px 10px; border-radius: 999px; background: #161c2a; border: 1px solid var(--border); }
  .chip button { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 13px; padding: 0; }
  .drift { background: rgba(251,113,133,.09); border: 1px solid rgba(251,113,133,.35); border-radius: 10px; padding: 10px 12px; font-size: 12px; color: #fecdd3; }
  .footer { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; background: #0f131d; gap: 8px; flex-wrap: wrap; }
  .toast { font-size: 11px; font-family: ui-monospace, monospace; color: var(--green); }
</style>
</head>
<body>
<div class="shell">
  <div class="top">
    <div>
      <div class="brand">COUNCIL <span class="sub">· ${esc(repoLabel)}</span></div>
      <div class="sub">One invocation. Multiple minds. One direction.</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;">
      <span id="modeBadge" class="badge ${paused ? 'paused' : ''}">${paused ? '[COUNCIL ⏸ PAUSED — Solo Mode]' : '[COUNCIL ● ACTIVE]'}</span>
      <button id="togglePause" class="btn">${paused ? 'Resume Council' : '/council off'}</button>
    </div>
  </div>

  ${
    driftAlerts.length > 0
      ? `<div class="section"><div class="drift"><strong>⚠ DRIFT DETECTED (${driftAlerts.length})</strong><ul style="margin:6px 0 0 18px;padding:0;">${driftAlerts
          .map((a) => `<li><strong>[${esc(String(a.severity).toUpperCase())}]</strong> ${esc(a.message)}</li>`)
          .join('')}</ul></div></div>`
      : ''
  }

  <div class="section">
    <div class="label"><span>Session North Star (Shared Across All Seats)</span><span id="recBadge" style="color:var(--amber);"></span></div>
    <input id="northStar" type="text" value="${esc(objective)}" placeholder="What are we shipping? (e.g., Fix payment retry double-charge without migrations)" />
    <div id="recReason" class="reason"></div>
  </div>

  <div class="section">
    <div class="label"><span>Council Strength &amp; Per-Seat Customization</span><span class="sub">Pick a preset or mix any model + reasoning tier</span></div>
    <div class="tiers" id="tierButtons">
      <button class="tier" data-tier="light"><div class="tier-name">Light</div><div class="tier-sub">~4s · ~95% cheaper</div></button>
      <button class="tier" data-tier="balanced"><div class="tier-name">Balanced</div><div class="tier-sub">~10s · everyday</div></button>
      <button class="tier" data-tier="heavy"><div class="tier-name">Heavy</div><div class="tier-sub">~30s · flagship high</div></button>
      <button class="tier" data-tier="local"><div class="tier-name">Local</div><div class="tier-sub">private boundary</div></button>
    </div>
    <div id="seatList" style="margin-top:10px;"></div>
  </div>

  <div class="section">
    <div class="label"><span>Preserved Boundaries</span></div>
    <div id="boundaryChips" class="chips"></div>
    <div style="display:flex;gap:8px;margin-top:8px;">
      <input id="newBoundary" type="text" placeholder="Add boundary (e.g., Read only., Do not touch ios/)" />
      <button id="addBoundaryBtn" class="btn">+ Add</button>
    </div>
  </div>

  <div class="section">
    <div class="label"><span>Generated / Editable Next Prompt</span></div>
    <textarea id="nextPrompt" rows="3" placeholder="Editable directive ready to copy or send..."></textarea>
  </div>

  <div class="footer">
    <span id="toast" class="toast">Ready</span>
    <div style="display:flex;gap:8px;">
      <button id="copyCmd" class="btn">Copy CLI Command</button>
      <button id="copyPrompt" class="btn primary">Approve &amp; Copy Prompt</button>
    </div>
  </div>
</div>

<script>
const state = ${initialPayload};

function classifyLocal(text) {
  const t = text.toLowerCase();
  if (/air[\\s-]*gapped|local[\\s-]*only|confidential/.test(t)) return { tier: 'local', reason: 'Sensitive boundary detected — restricted to local/private seats.' };
  if (/auth|passkey|jwt|payment|billing|stripe|charge|migration|schema|security|encrypt|delete|production|race condition|architecture|sync|rollover/.test(t)) return { tier: 'heavy', reason: 'High-stakes or hard-to-reverse domain — maximum reasoning strength recommended.' };
  if (/css|style|spacing|padding|color|font|copy|typo|rename|label|button|readme|docs?/.test(t)) return { tier: 'light', reason: 'Low blast radius — fast ~4s check saves ~95% of token cost.' };
  return { tier: 'balanced', reason: 'Standard engineering task — balanced speed and bug-catching depth.' };
}

function renderAll() {
  const badge = document.getElementById('modeBadge');
  badge.textContent = state.paused ? '[COUNCIL ⏸ PAUSED — Solo Mode]' : '[COUNCIL ● ACTIVE · ' + state.seats.length + ' seats]';
  badge.className = 'badge' + (state.paused ? ' paused' : '');
  document.getElementById('togglePause').textContent = state.paused ? 'Resume Council' : '/council off';

  const rec = classifyLocal(state.objective + ' ' + state.boundaries.join(' '));
  document.getElementById('recBadge').textContent = 'Suggested: ' + rec.tier.toUpperCase();
  document.getElementById('recReason').textContent = 'Suggested (' + rec.tier + '): ' + rec.reason;

  document.querySelectorAll('.tier').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tier === state.tier);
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
    state.catalog.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      if (item.value === seat.model) opt.selected = true;
      selModel.appendChild(opt);
    });
    selModel.onchange = () => { state.seats[idx].model = selModel.value; syncPrompt(); };

    const selEff = document.createElement('select');
    ['low', 'medium', 'high'].forEach(lvl => {
      const opt = document.createElement('option');
      opt.value = lvl;
      opt.textContent = 'Reasoning: ' + lvl;
      if ((seat.reasoningEffort || 'medium') === lvl) opt.selected = true;
      selEff.appendChild(opt);
    });
    selEff.onchange = () => { state.seats[idx].reasoningEffort = selEff.value; syncPrompt(); };

    row.append(lbl, selModel, selEff);
    seatList.appendChild(row);
  });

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
  const seatSummary = state.seats.map(s => s.model + ' (' + (s.reasoningEffort || 'medium') + ')').join(', ');
  el.value = 'North Star: ' + (state.objective || '(set objective)') + '\\nSeats: ' + seatSummary + '\\nConstraints: ' + (state.boundaries.join('; ') || 'none');
}

document.getElementById('northStar').oninput = (e) => { state.objective = e.target.value; renderAll(); };
document.getElementById('togglePause').onclick = () => { state.paused = !state.paused; renderAll(); };
document.querySelectorAll('.tier').forEach(btn => {
  btn.onclick = () => {
    state.tier = btn.dataset.tier;
    if (state.presets[state.tier]?.seats) {
      state.seats = JSON.parse(JSON.stringify(state.presets[state.tier].seats));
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
  document.getElementById('toast').textContent = 'Copied approved prompt to clipboard!';
};
function shellQuoteSingle(str) {
  return "'" + String(str ?? '').replaceAll("'", "'\\''") + "'";
}

document.getElementById('copyCmd').onclick = () => {
  const cmd = 'node src/cli.mjs start ' + shellQuoteSingle(state.objective) + ' --preset ' + shellQuoteSingle(state.tier) + state.boundaries.map(b => ' --constraint ' + shellQuoteSingle(b)).join('');
  navigator.clipboard?.writeText(cmd);
  document.getElementById('toast').textContent = 'Copied shell-safe CLI command!';
};

renderAll();
</script>
</body>
</html>`;
}

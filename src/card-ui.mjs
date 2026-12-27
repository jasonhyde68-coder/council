import {
  buildAutoRoster,
  DEFAULT_PRESETS,
  detectSessionDrift,
  recommendCouncilStrength,
} from './workspace.mjs';
import { CHECK_LEGEND } from './code-check.mjs';
import { PLAIN_WORDS } from './plain-words.mjs';
import { defaultModels } from './providers.mjs';
import { aboutCouncil, findHowTo, HOW_TO, howWords, leadFor, leadSeat } from './how-to.mjs';
import { LEAD_CSS, LEAD_HTML, LEAD_JS } from './lead-page.mjs';
import { CONNECT_CSS, CONNECT_HTML, CONNECT_JS } from './connect-page.mjs';
import { CHAT_MESSAGE } from './setup.mjs';
import { POLISH_SCALE_CSS } from './polish-scale.mjs';
import { ORBS_TABLE_CSS, ORBS_TABLE_JS } from './orbs-table.mjs';
import { ideaCast, soundsLikeReview } from './ideas.mjs';
import { askTime, currentPricing, estimateAskCost, formatUsageOneLiner, planPays, whoPays } from './usage.mjs';
import { openRouterPrices } from './plan-models.mjs';
import { memberChoices } from './member-choices.mjs';
import { orbitCss, orbitControls, orbitScript } from './living-orbit.mjs';
import { spaceCss } from './space-look.mjs';
import { classicCss, styleButtons, styleCss } from './styles.mjs';
import { aboutMyCode, checkInDue, CODE_WORDS, filesRead, workFor } from './your-work.mjs';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const MODEL_CATALOG = [
  { group:'Cursor', provider:'cursor', value:'cursor:auto', label:'Cursor · Default model', weight:2 },
  { group: 'Claude', provider: 'claude', value: 'claude-cli', label: 'Claude Plan · Auto (Default)', weight: 2.5 },
  { group: 'Claude', provider: 'claude', value: 'claude-cli:claude-opus-5-6', label: 'Claude Plan · Opus 5.6 (Flagship)', weight: 3 },
  { group: 'Claude', provider: 'claude', value: 'claude-cli:claude-sonnet-5-6', label: 'Claude Plan · Sonnet 5.6 (Balanced)', weight: 2 },
  { group: 'Claude', provider: 'claude', value: 'claude-cli:claude-haiku-5-5', label: 'Claude Plan · Haiku 5.5 (Fast)', weight: 1 },
  { group: 'Claude', provider: 'claude', value: 'claude-cli:claude-fable-5-2', label: 'Claude Plan · Fable 5.2', weight: 3 },
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-opus-5.6', label: 'Claude Opus 5.6 (API · Flagship)', weight: 3 },
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-sonnet-5.6', label: 'Claude Sonnet 5.6 (API · Balanced)', weight: 2 },
  { group: 'Claude', provider: 'claude', value: 'anthropic/claude-haiku-5.5', label: 'Claude Haiku 5.5 (API · Fast)', weight: 1 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'codex-cli', label: 'Codex Plan · Default', weight: 2.5 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'codex-cli:gpt-6.3-astra', label: 'Codex Plan · GPT-6.3 Astra (Flagship)', weight: 3 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'codex-cli:gpt-6.2-sol', label: 'Codex Plan · GPT-6.2 Sol (Balanced)', weight: 2 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'codex-cli:gpt-6-luna', label: 'Codex Plan · GPT-6 Luna (Fast)', weight: 1 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'gpt-4.1', label: 'GPT-4.1 (API)', weight: 2.5 },
  { group: 'OpenAI / Codex', provider: 'codex', value: 'gpt-4o-mini', label: 'GPT-4o Mini (API · Fast)', weight: 1 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli', label: 'Antigravity Plan · Gemini (Default)', weight: 2 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-neon', label: 'Antigravity Plan · Gemini 4 Neon', weight: 2.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-carbon', label: 'Antigravity Plan · Gemini 4 Carbon', weight: 2.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-helium', label: 'Antigravity Plan · Gemini Helium', weight: 2 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-hydrogen', label: 'Antigravity Plan · Gemini 4 Hydrogen', weight: 1.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-neon-high', label: 'Antigravity Plan · Gemini 4 Neon (High)', weight: 3 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-neon-xhigh', label: 'Antigravity Plan · Gemini 4 Neon (XHigh)', weight: 3.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-carbon-high', label: 'Antigravity Plan · Gemini 4 Carbon (High)', weight: 3 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-carbon-medium', label: 'Antigravity Plan · Gemini 4 Carbon (Medium)', weight: 2.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-helium-high', label: 'Antigravity Plan · Gemini Helium (High)', weight: 2.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-4-hydrogen-high', label: 'Antigravity Plan · Gemini 4 Hydrogen (High)', weight: 1.5 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-cli:gemini-pro-orchestrator-neon', label: 'Antigravity Plan · Orchestrator (Neon)', weight: 3 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-4-neon', label: 'Gemini 4 Neon (API · Flagship)', weight: 3 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (API · Balanced)', weight: 2 },
  { group: 'Gemini', provider: 'gemini', value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (API · Fast)', weight: 1 },
  { group: 'OpenRouter', provider: 'openrouter', value: 'x-ai/grok-4.7', label: 'Grok 4.7 (OpenRouter)', weight: 2.5 },
  { group: 'OpenRouter', provider: 'openrouter', value: 'qwen/qwen4-max', label: 'Qwen4 Max (OpenRouter)', weight: 2 },
  { group: 'Local', provider: 'ollama', value: 'ollama:qwen2.5-coder:32b', label: 'Ollama Qwen 2.5 Coder (Local)', weight: 2 },
];

export const ROLE_LENSES = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'architect', label: 'Architect' },
  { value: 'red_team', label: 'Red-Team' },
  { value: 'root_cause', label: 'Bug hunt' },
  { value: 'polish', label: 'Polish & UX' },
  { value: 'distill', label: 'Distill (Cut bloat)' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'security', label: 'Security' },
];

/**
 * Renders a self-contained, zero-CDN, dual-surface Council workspace (narrow IDE sidebar + full-screen app).
 * Design language: Linear's organization, Claude's calmness, GitHub's accountability.
 * - Warm porcelain (light) & graphite (dark) palettes with restrained burnt-copper accent
 * - Custom 3-ring intersecting SVG mark + crisp inline SVG icons (zero emojis)
 * - Persistent left rail (>= 900px) with real Review History & Workspaces; slide-over drawer on narrow panes
 * - Single calm composer with live "What to expect" summary, depth selector, + Add diff, and Ctrl+Enter guard
 * - 10-second decision-first Results view with checkable unique findings and context-aware 1-Prompt action
 */
// Runs inside the standalone page. Never send code just because a repo is selected.
function reviewTarget(question, workspaces, current) {
  const names = [...question.matchAll(/\b(?:use|in|inspect|review|check|audit|target|switch to)\s+(?:the\s+)?([\w.-]+)\s+(?:repo(?:sitory)?|workspace|codebase)\b/gi)]
    .map(m => m[1].toLowerCase());
  const matches = workspaces.filter(w => names.includes(w.name.toLowerCase()));
  return matches.length === 1 && matches[0].path !== current ? matches[0] : null;
}

async function checkReviewContext(q, lead = '', leadId = '') {
  const repo = state.repoPath;
  const target = reviewTarget(q, state.knownWorkspaces || [], repo);
  const codeQuestion = Boolean(state.parentRunId) || aboutMyCode(q);
  const preview = (more) => callMcpTool('council_preview', {repo_path:repo, question:q, context_summary:askContext(), check_context:true, ...more});
  const wanted = state.attachDiff || state.workAlong;
  /** Questions about the work take the work along: finished on this branch, not committed yet, or both. */
  const pickWork = (work, files = []) => {
    if (!work || (state.workAlong === false && !state.attachDiff)) return null;
    if (typeof state.workAlong === 'string' && !state.attachDiff) return state.workAlong;
    if (state.attachDiff && work.edited.length) return 'head';
    const changed = files.some(f => work.edited.includes(f.replace(/:\d+-\d+$/, '')));
    // The Lead reads whole files, so what changed in them goes along only when the question is about that
    return wanted || aboutMyCode(q) || (changed && !lead) ? workFor(q, work) : null;
  };
  // Council looks for the files the question is about, on this computer. Nothing is sent until the names have been seen.
  const guess = pickWork(state.work) || 'none';
  const talk = lead ? null : state.chat || (state.ideaChat?.goal && state.ideaChat.goal === state.activeGoalId ? state.ideaChat.chat : null);
  const look = {suggest:true, ...(lead ? {for_lead:leadId} : {for_members:[...new Set((typeof whoIsAsked === 'function' ? whoIsAsked() : state.seats || []).map(s => s.provider))]}), chat_files:talk?.context?.files};
  let first = await preview({...look, diff_mode:guess});
  if (!first.ok && guess !== 'none') first = await preview({...look, diff_mode:'none'});
  const found = first.result?.structuredContent || {};
  if (!target && !wanted && !codeQuestion && !state.pickFiles && !found.suggested?.length) return {};
  const work = found.work;
  const along = pickWork(work, found.suggested);
  if (lead && !target && !wanted && !state.pickFiles) {
    // They sent the question alone last time. A question about the code asks again.
    if (found.alone && !codeQuestion) return {};
    // Every name was shown before, so the chat is not stopped for it
    if (found.seen && found.suggested?.length && found.diffMode === (along || 'none') && !found.secretCount && !found.droppedFiles.length) return { diff_mode: found.diffMode, files: found.suggested };
  }
  // What the project says about itself goes along with every question in it. Its names were seen once, so nobody is stopped for them again.
  const onlyNotes = !lead && !found.about && Boolean(found.suggested?.length);
  if (!lead && !target && !wanted && !aboutMyCode(q) && !state.pickFiles && !along && (!found.about || (state.parentRunId && found.seen))) {
    if (found.alone && !codeQuestion) return {};
    if (found.seen && !found.secretCount && !found.droppedFiles.length) return { diff_mode: 'none', files: found.suggested };
  }
  // One press on "Review them" means the changes, not files that happen to share a word with it
  const notes = found.notes || [];
  const fits = typeof state.workAlong === 'string' && along ? notes : (found.suggested || []).filter(f => state.workAlong !== false || !notes.includes(f)); // kept their work back: then nothing goes along by itself
  let mode = along || 'none';
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check';
  dialog.setAttribute('aria-labelledby', 'checkHeading');
  document.body.append(dialog);
  function add(tag, text, parent=dialog) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function action(label, fn, primary=false, parent=dialog) {
    const b = add('button', label, parent);
    b.className = primary ? 'btn primary' : 'btn';
    b.onclick = fn;
    return b;
  }
  const heading = add('h2', lead ? 'What ' + lead + ' will see' : 'What members will see');
  heading.id = 'checkHeading';
  const name = state.repoName || repo || 'Selected workspace';
  let result = null;
  const closed = new Promise(resolve => dialog.onclose = () => { dialog.remove(); resolve(result); });
  if (target) {
    add('p', 'Your question mentions ' + target.name + '. You have ' + name + ' selected.');
    action('Switch to ' + target.name, () => {
      dialog.close();
      return selectFolder(target.path,'',true);

    }, true);
  }
  if (previousRecommendation()) add('p',say('Includes the previous recommendation and your new question.'));
  const told = typeof chatNotes === 'function' && !lead && [chatNotes() && 'what you told your Lead', wantsNote() && 'what you said this project has to be'].filter(Boolean).join(' and ');
  if (told) add('p', 'Also goes along: ' + told + '.');
  const options = add('div','');
  const manifest = add('div','');
  manifest.setAttribute('role','status');
  if (typeof pageArea === 'function') [options, manifest].forEach((el) => pageArea(el));
  const footer = add('footer','');
  action(say('Back to draft'), () => dialog.close(), false, footer);
  let key, version = 0;
  const selected = new Set(fits);
  // New files are in no list of changes, so they come along by name
  if (along && !along.startsWith('HEAD~')) work.freshToSend.forEach(f => selected.add(f));
  if (mode !== found.diffMode || [...selected].join() !== (found.suggested || []).join()) first = null;
  const send = action('Checking…', () => {
    if (!key || send.disabled) return;
    result = { diff_mode: mode, files: [...selected], preview_key: key, kept_back: fits.filter(f => !selected.has(f)) };
    dialog.close();
  }, true, footer);
  send.disabled = true;
  function choice(text, checked, change) {
    const label = add('label','',options);
    const box = add('input','',label);
    box.type = 'checkbox';
    box.checked = checked;
    label.append(document.createTextNode(text));
    box.onchange = () => { change(box.checked); refresh(); };
    return label;
  }
  const fileChoice = (file,checked,note='') => {
    const row = choice(file + note,checked,v => v ? selected.add(file) : selected.delete(file));
    row.dataset.file = file;
    return row;
  };
  function filePicker(files) {
    const list = add('datalist','',options);
    list.id = 'projectFileNames';
    list.append(...files.map(value => Object.assign(document.createElement('option'),{value})));
    const pick = add('input','',options);
    pick.type = 'text';
    pick.setAttribute('list',list.id);
    pick.placeholder = selected.size ? 'Add another file…' : 'Add a file…';
    pick.setAttribute('aria-label',pick.placeholder);
    pick.onchange = pick.oninput = () => {
      const file = pick.value.trim();
      if (!files.includes(file)) return;
      pick.value = '';
      if ([...options.querySelectorAll('label')].some(l => l.dataset.file === file)) return;
      selected.add(file);
      pick.before(fileChoice(file,true));
      refresh();
    };
  }
  /** One tick at most: everything on the branch already holds what is not committed yet. */
  function workChoices() {
    const count = (n, one, many=one + 's') => n + ' ' + (n === 1 ? one : many);
    const back = Number(mode.split('~')[1]) || 1;
    const unsaved = work.edited.length ? say(', and what is not committed yet', ', and my latest changes') : '';
    const offers = [
      work.edited.length && ['head', say('Your changes since the last commit') + ' · ' + count(work.edited.length, 'file')],
      work.commits && ['branch', say('Everything on this branch that ' + work.base + ' does not have · ' + count(work.commits, 'commit') + ', ' + count(work.branchFiles, 'file'),
        'All my work that is not in the main project yet · ' + count(work.branchFiles, 'file'))],
      work.back && (mode.startsWith('HEAD~') || (!work.edited.length && !work.commits)) && ['HEAD~' + back, back === 1
        ? say('Your last commit') + unsaved : say('Your last ' + back + ' commits', 'The last ' + back + ' versions I saved') + unsaved],
    ].filter(Boolean);
    if (!['none', ...offers.map(o => o[0])].includes(mode)) offers.push([mode, mode]);
    const rows = offers.map(([value, label]) => choice(label, mode === value, on => {
      mode = on ? value : 'none';
      rows.forEach((row, i) => { row.firstChild.checked = offers[i][0] === mode; });
    }));
  }
  async function refresh() {
    const seq = ++version;
    send.disabled = true;
    key = null;
    manifest.textContent = say('Checking locally…');
    const res = first || await preview({diff_mode:mode, files:[...selected]});
    first = null;
    if (seq !== version || !dialog.open) return;
    const m = res.result?.structuredContent;
    manifest.replaceChildren();
    if (!res.ok || !m?.previewKey) {
      add('p',say(res.error) || say('Choose an authorized repository to preview.'),manifest);
      return;
    }
    if (!options.children.length) {
      const fresh = codeQuestion || wanted || along ? (work?.fresh || []).filter(f => !fits.includes(f)) : [];
      add('p',along ? 'This goes along with your question. Untick anything you want to keep back.'
        : selected.size ? (lead ? 'From ' + name + ', so ' + lead + ' knows what this is about. Untick any to keep back.'
          : onlyNotes ? 'What ' + name + ' says about itself, so members know its rules and where it stands. Untick any to keep back.'
          : 'Files from ' + name + ' that fit your question' + (found.notes?.length ? ', and what it says about itself' : '') + '. Untick any to keep back.')
        : (lead || 'Members') + ' cannot open ' + name + ' themselves. If this is about ' + (work ? 'your code' : 'something in it') + ', add the file.',options);
      if (work) workChoices();
      else if (!found.projectFiles?.length) add('p',say('Git changes unavailable here. Choose a repository or send the question alone.'),options);
      for (const file of fits) fileChoice(file,true);
      for (const file of fresh.slice(0,40)) fileChoice(file,selected.has(file),' · new');
      if (found.projectFiles?.length) filePicker(found.projectFiles);
    }
    const hasCode = m.diffFiles.length || m.includedFiles.length;
    const blocked = m.secretCount || (mode !== 'none' && !m.diffFiles.length) || m.droppedFiles.length || selected.size !== m.includedFiles.length;
    add('strong',hasCode ? (lead || 'Members') + ' will read' : say('Only your question. No code is sent.'),manifest);
    if (hasCode) add('p',[...new Set(m.diffFiles.concat(m.includedFiles))].join(' · '),manifest);
    if (mode !== 'none' && !m.diffFiles.length) add('p',say('No tracked changes available. Uncheck changes to continue.'),manifest);
    if (m.leftOut?.length) add('p','Too much to send in one go. Not included · '+m.leftOut.join(' · '),manifest);
    else if (m.truncated) add('p',say('Only part of the code fits. Narrow the selection for full coverage.'),manifest);
    if (m.excludedFiles.length) add('p','Skipped · '+m.excludedFiles.join(' · '),manifest);
    if (m.droppedFiles.length) add('p','Does not fit with the rest: '+m.droppedFiles.map(f => f.replace(/ \(~[^)]*\)$/, '')).join(', ')+'. Untick it, or something else to make room.',manifest);
    if (m.secretCount) add('p',say('Possible secret detected. Remove it before sending.'),manifest);
    if (lead && hasCode) add('small',(found.others ? 'Also goes along: the names of ' + (found.others === 1 ? 'the other file' : 'the other files') + ', so ' + lead + ' can ask for one. ' : '') + 'You see this again only for files that are new to ' + lead + '.',manifest);
    if (onlyNotes && hasCode) add('small','You see this again only when something in it is new to a member.',manifest);
    add('small','Cost if you send it: '+(lead ? leadCostLabel(m.estimatedTokens) : askCostLabel(m.estimatedTokens)),manifest);
    add('small',say('Local preview · ~'+m.estimatedTokens.toLocaleString()+' tokens · Nothing sent','Nothing has been sent yet.'),manifest);
    key = m.previewKey;
    send.textContent = blocked ? say('Check selection') : hasCode ? say('Send with code') : say('Send question only');
    send.disabled = Boolean(blocked);
  }
  dialog.showModal();
  refresh();
  return closed;
}

export function renderInteractiveFlightCard(state = {}, providers = {}, knownWorkspaces = []) {
  const scope = (state.task?.scope || state.scope) === 'general' ? 'general' : 'repo';
  const objective = state.task?.objective || '';
  const recommended =
    state.task?.strengthRecommendation ||
    recommendCouncilStrength(objective, {
      dirtyFiles: state.snapshot?.dirtyFiles || [],
      constraints: state.effectiveConstraints || [],
    });
  const tier = state.task?.preset || recommended.tier;
  const autoRoster = buildAutoRoster(providers, tier, { hostProvider: state.hostIde?.provider || null });
  const rawSeats =
    Array.isArray(state.task?.seats) && state.task.seats.length > 0
      ? state.task.seats
      : Array.isArray(state.preferredSeats) && state.preferredSeats.length >= 2
        ? state.preferredSeats
        : autoRoster.seats;
  const seats = rawSeats.map((s, i) => ({
    id: s.id || `seat-${i + 1}`,
    chair: s.chair,
    provider: s.provider || s.id || 'claude',
    model: s.model || 'anthropic/claude-sonnet-5.6',
    reasoningEffort: s.reasoningEffort || 'medium',
    roleLens: s.roleLens || 'neutral',
    temperature: typeof s.temperature === 'number' ? s.temperature : 0.2,
    isHostIde: Boolean(s.isHostIde || (i === 0 && state.hostIde?.provider && (s.provider || s.id) === state.hostIde.provider)),
  }));
  const quorum =
    typeof state.task?.quorum === 'number'
      ? Math.min(7, Math.max(2, state.task.quorum))
      : Math.min(Math.max(2, seats.length), Math.max(2, Math.ceil(seats.length * 0.6)));
  const driftAlerts = Array.isArray(state.driftAlerts)
    ? state.driftAlerts
    : detectSessionDrift(state);
  const paused = Boolean(state.paused || state.task?.paused);
  const detailLevel = state.detailLevel === 'technical' ? 'technical' : 'plain';
  const layoutMode = ['inline', 'sidebar', 'fullscreen'].includes(state.layoutMode) ? state.layoutMode : 'inline';
  const surface = state.surface === 'companion' ? 'companion' : 'standalone';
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

  const plainWords = JSON.stringify(PLAIN_WORDS).replaceAll('<', '\\u003c');
  const initialPayload = JSON.stringify({
    liveRev: typeof state.liveRev === 'number' ? state.liveRev : 1,
    activity: state.activity || 'idle',
    activityMessage: state.activityMessage || '',
    liveProgress: state.liveProgress || null,
    view: state.view || 'start',
    scope,
    repoPath: currentRepoPath,
    repoName,
    branch,
    taskId: state.task?.taskId || null,
    workstreamId: state.task?.workstreamId || state.task?.taskId || null,
    trackingMode: state.task?.trackingMode || null,
    worktreePath: state.task?.worktreePath || null,
    branchStatus: state.task?.branchStatus || null,
    childRepos: Array.isArray(state.childRepos) ? state.childRepos : [],
    ambiguousOwnership: Boolean(state.ambiguousOwnership),
    knownWorkspaces: workspaceOptions,
    recentRuns: Array.isArray(state.recentRuns) ? state.recentRuns : [],
    prompts: Array.isArray(state.prompts) ? state.prompts : [],
    teams: Array.isArray(state.teams) && state.teams.length > 0 ? state.teams : [
      { id: 'everyday', name: 'Everyday', line: 'A plain second opinion', seats: null, ready: true },
      { id: 'red-team', name: 'Red team', line: 'Everyone tries to break it', seats: [{ provider: 'claude', roleLens: 'red_team' }, { provider: 'codex', roleLens: 'security' }, { provider: 'gemini', roleLens: 'red_team' }], ready: true },
      { id: 'bug-hunt', name: 'Bug hunt', line: 'Likely causes and quick tests', seats: [{ provider: 'claude', roleLens: 'root_cause' }, { provider: 'codex', roleLens: 'root_cause' }, { provider: 'gemini', roleLens: 'root_cause' }], ready: true },
      { id: 'full-sweep', name: 'Full sweep', line: 'Red team, Bug hunt, and Polish — then one ordered plan to ship', seats: [{ provider: 'claude', roleLens: 'red_team' }, { provider: 'codex', roleLens: 'root_cause' }, { provider: 'gemini', roleLens: 'polish' }], ready: true },
      { id: 'distill', name: 'Distill', line: 'Cut dead code, duplicate helpers, and AI bloat without changing behavior', seats: [{ provider: 'claude', roleLens: 'distill' }, { provider: 'codex', roleLens: 'distill' }, { provider: 'gemini', roleLens: 'distill' }], ready: true },
    ],
    activeTeamId: 'everyday',
    tablePlayback: false,
    playbackStep: 0,
    journalMeta: state.journalMeta || { starred: {}, pinned: {} },
    shiplistItems: [],
    ideasList: [],
    askMode: 'review',
    ideaBoard: null,
    ideaChairs: [],
    ideaProblem: '',
    left: state.left || null,
    chat: null,
    chatAsk: '',
    shiplistTab: 'shiplist',
    whereWereWeSummary: null,
    promptFilter: '',
    promptFavOnly: false,
    paused,
    detailLevel,
    layoutMode,
    hostIde: state.hostIde || null,
    surface,
    attachDiff: false,
    workAlong: null,
    work: state.work,
    files: state.files,
    readable: state.readable,
    attachedImages: [],
    activityLog: [],
    activityUnread: 0,
    searchQuery: '',
    searchMatches: null,
    activeSearchMatch: null,
    uncheckedCatches: {},
    temperature: 0.2,
    objective: '',
    savedObjective: objective,
    tier,
    recommended,
    tableSet: state.tableSet !== false,
    autoRosterNote: autoRoster.note,
    autoRosterMode: autoRoster.mode,
    connectedProviders: autoRoster.connected,
    lastActiveSession: state.lastActiveSession || null,
    usage: state.usage || null,
    usageOneLiner: formatUsageOneLiner(state.usage),
    pricing: { ...openRouterPrices([...seats, ...(providers.openrouter?.planModels || [])].map((s) => s.model || s.id)), ...currentPricing() },
    compareModels: defaultModels(providers),
    checkLegend: CHECK_LEGEND,
    review: state.review || null,
    directive: state.directive || null,
    proseMarkdown: state.proseMarkdown || '',
    proseMode: false,
    lateReview: null,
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
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#003740" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Council" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="icon" type="image/svg+xml" href="/icon.svg" />
<title>Council</title>
<style>
  :root {
    --sp-1: 8px;
    --sp-2: 16px;
    --sp-3: 24px;
    --sp-4: 32px;
    /* The palette: Natural Indigo #003740 and Blaze Orange #fe6700, with the steps between. Orange fills carry indigo text. */
    --blaze: #fe6700;
    --blaze-hover: #ff8d43;
    --on-blaze: #002934;
    --glow: 254 103 0;
    --tint: #a92e00;
    --paper: #f3fafc;
    --side: #e2f1f5;
    --card: #ffffff;
    --ink: #002934;
    --fg: #002934;
    --muted: #3a616b;
    --line: #b9d9e0;
    --grid-dot: rgba(0,55,64,.07);
    --accent: #a92e00;
    --soft: rgb(var(--glow) / .12);
    --green: #0c6150;
    --green-soft: rgba(12,97,80,.11);
    --seat-claude: #a92e00;
    --seat-codex: #0c6150;
    --seat-gemini: #415ab0;
    --rose: #ab2838;
    --spent: #c81e1e;
    --rose-soft: rgba(201,59,75,.09);
    --shadow: 0 10px 28px rgba(0,41,52,.08), 0 1px 2px rgba(0,41,52,.06);
    color-scheme: light;
  }
  body.dark {
    --paper: var(--color-background-primary, #003740);
    --side: var(--color-background-tertiary, #002934);
    --card: var(--color-background-secondary, #004857);
    --ink: var(--color-text-primary, #f1f9fb);
    --fg: var(--color-text-primary, #f1f9fb);
    --muted: var(--color-text-secondary, #a3d0d9);
    --line: var(--color-border-primary, #16616e);
    --grid-dot: rgba(145,206,217,.075);
    --accent: #ff9c5a;
    --tint: #ffb476;
    --amber: #ffc44d;
    --soft: rgb(var(--glow) / .18);
    --green: #5fe3b8;
    --green-soft: rgba(95,227,184,.14);
    --seat-claude: #ff9c5a;
    --seat-codex: #5fe3b8;
    --seat-gemini: #b9c2ff;
    --rose: #ffa3ae;
    --spent: #ff6464;
    --rose-soft: rgba(255,120,136,.16);
    --shadow: 0 14px 36px rgba(0,15,24,.45), 0 1px 0 rgba(255,255,255,.03) inset;
    color-scheme: dark;
  }
  /* LIGHT THEME: many rules below are drawn for the dark theme (dark panels, pale text). These make the same parts readable on light. */
  body:not(.dark) { --panel: var(--card); --amber: #92400e; }
  body:not(.dark) :is(.table-chair.occupied, .chair-bubble, .scroll-more-cue, .confess-scene) { background: var(--card); }
  body:not(.dark) .chair-bubble, body:not(.dark) .chair-bubble::after, body:not(.dark) .scroll-more-cue:not(:hover) { border-color: var(--line); }
  body:not(.dark) .confess-bubble { background: var(--side); }
  body:not(.dark) :is(.chair-fuel-bar, .chamber-progress-track) { background: var(--line); }
  body:not(.dark) .seat-map-center { background: var(--card); }
  body:not(.dark) .seat-card.vacant-slot:not(:hover) { background: transparent; }
  body:not(.dark) .chair-model { color: var(--accent); }
  body:not(.dark) :is(.chair-billing.api, .fuel-row.warn b, .chair-fuel-lbl.warn, .chair-stance.objects, .chamber-live-note, .plan-burn-notice) { color: var(--amber); }
  body:not(.dark) :is(.chair-billing.signin, .fuel-row.low b, .chair-fuel-lbl.low, .chair-stance.silent, .playback-why-strip, .plan-burn-notice.high) { color: var(--rose); }


  body:not(.dark) :is(.team-pill.active, .vibe-btn.active, .plan-signin-btn, .btn.copied-flash) { color: var(--ink) !important; }

  body:not(.dark) #cliSignInStatus { color: var(--green) !important; }
  body:not(.dark) .btn.emerald { color: #fff; }
  body:not(.dark) .guided-blocker-box { --muted: var(--ink); }
  body:not(.dark) .exec-rec-supervision, body:not(.dark) .composer textarea::placeholder, body:not(.dark) .table-chair:is(.cooldown, .needs-signin):not(.dragging) { opacity: 1; }
  body:not(.dark) .signal-row.unchecked { opacity: 1; background: transparent; color: var(--muted); }
  body:not(.dark) #vacantChairs .vacant { background: var(--card); color: var(--accent); }
  body:not(.dark) #vacantChairs .vacant:is(:hover, :focus-visible) { background: var(--side); border-color: var(--accent); }
  body:not(.dark) #vacantChairs b { color: var(--ink); }
  body:not(.dark) .member-picker { background: var(--card); color: var(--ink); border-color: var(--line); }
  body:not(.dark) .member-picker small { color: var(--accent); }
  body:not(.dark) .member-picker button { background: var(--side); border-color: var(--line); color: var(--ink); }
  body:not(.dark) .member-picker button:hover { border-color: var(--accent); }
  body:not(.dark) .member-picker button small { color: var(--ink); }
  * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--line); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--muted); }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  }
  body {
    margin: 0;
    background-color: var(--paper);
    background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
    background-size: 22px 22px;
    color: var(--ink);
    font-family: var(--font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
    font-size: 14px;
    line-height: 1.5;
    min-height: 100vh;
  }
  svg.ico { width: 16px; height: 16px; flex: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; fill: none; }
  button, input, textarea, select { font: inherit; color: inherit; }
  button, select { cursor: pointer; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

  /* App Frame: Desktop Left Rail (>= 900px) + Main Workspace */
  .app { display: flex; min-height: 100vh; }
  aside.rail {
    position: fixed;
    inset: 0 auto 0 0;
    width: 244px;
    background: var(--side);
    border-right: 1px solid var(--line);
    padding: 16px 12px 14px;
    display: flex;
    flex-direction: column;
    z-index: 20;
    overflow-y: auto;
  }
  .rail-backdrop { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 19; }
  .rail-brand { display: flex; align-items: center; gap: 9px; padding: 2px 8px 16px; font-size: 17px; font-weight: 650; letter-spacing: -.4px; }
  .rail-brand svg { width: 26px; height: 24px; color: var(--accent); transform-origin: 50% 51.35%; animation: councilIdleOrbit 36s linear infinite; will-change: transform; }
  body.is-thinking .rail-brand svg { animation-duration: 9s; }
  @keyframes councilIdleOrbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @keyframes composerRimPulse {
    0%, 100% { border-color: rgb(var(--glow) / 0.42); box-shadow: 0 0 0 1px rgb(var(--glow) / 0.16), 0 0 18px rgb(var(--glow) / 0.08); }
    50% { border-color: rgb(var(--glow) / 0.85); box-shadow: 0 0 0 2px rgb(var(--glow) / 0.34), 0 0 28px rgb(var(--glow) / 0.22); }
  }
  .composer.thinking { border-color: var(--accent); animation: composerRimPulse 2.6s ease-in-out infinite; }
  .rail-btn {
    width: 100%;
    border: 0;
    background: transparent;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
    text-align: left;
    margin-bottom: 2px;
    transition: .12s;
  }
  .rail-btn:hover { background: var(--line); }
  .rail-btn.active { background: var(--card); box-shadow: 0 1px 2px rgba(0,0,0,.08), 0 0 0 1px var(--line); }
  .rail-btn kbd { margin-left: auto; font-size: 10.5px; color: var(--muted); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-family: ui-monospace, monospace; }
  .rail-section { padding: 16px 9px 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
  .ws-avatar { width: 20px; height: 20px; border-radius: 5px; display: grid; place-items: center; font-size: 11px; font-weight: 700; background: var(--green-soft); color: var(--green); flex: none; }
  .rail-run { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .rail-run-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12.5px; font-weight: 500; }
  .rail-run-meta { font-size: 11px; color: var(--muted); }
  .rail-spacer { flex: 1; }
  .rail-footer { border-top: 1px solid var(--line); margin-top: 10px; padding-top: 10px; }

  /* Main column */
  main.workspace { flex: 1; margin-left: 244px; display: flex; flex-direction: column; min-width: 0; }
  body[data-surface="companion"] main.workspace { margin-left: 0 !important; }

  /* Understated Single Header */
  header.topbar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 20px;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
    flex-wrap: wrap;
  }
  .top-left, .top-right { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }

  /* Controls */
  .btn {
    border: 1px solid var(--line);
    background: var(--card);
    color: var(--ink);
    padding: 6px 11px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition: .12s;
  }
  .btn:hover:not(:disabled) { border-color: var(--accent); }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .btn.primary { background: var(--blaze); border-color: var(--blaze); color: var(--on-blaze); font-weight: 650; }
  .btn.primary:hover:not(:disabled) { background: var(--blaze-hover); border-color: var(--blaze-hover); }
  .btn.emerald { background: var(--green); border-color: var(--green); color: var(--on-blaze); font-weight: 600; }
  .btn.ghost { background: transparent; border-color: transparent; color: var(--muted); padding: 5px 8px; }
  .btn.ghost:hover:not(:disabled) { background: var(--side); color: var(--ink); border-color: transparent; }
  .btn.danger { padding: 3px 7px; color: var(--rose); border-color: transparent; background: transparent; }
  .btn.danger:hover:not(:disabled) { background: var(--rose-soft); }

  /* Icon buttons in the header: the words show at once on hover, and are read aloud as the button's name. */
  .top-right { column-gap:2px; }
  .top-right > .segmented { margin-right:6px; }
  .icon-btn { position:relative; display:inline-flex; align-items:center; justify-content:center; gap:4px; min-width:31px; height:32px; padding:0 6px; border:1px solid transparent; border-radius:9px; background:transparent; color:var(--muted); font-size:12px; font-weight:600; line-height:1; cursor:pointer; transition:background .12s, color .12s; }
  .icon-btn .ico { width:17px; height:17px; }
  .icon-btn:is(:hover, [aria-expanded="true"]) { background:var(--card); border-color:var(--line); color:var(--ink); }
  .icon-btn:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
  .icon-btn.paused { background:var(--soft); color:var(--accent); }
  .icon-btn .activity-badge { position:absolute; top:-2px; right:-3px; margin:0; }
  #configuredRoster{display:none}
  @media(min-width:641px){
    .one-screen #modeBadge:not(.paused) #modeBadgeText::before{content:'Models · '}
    .one-screen .top-right :is(#modeBadge,#healthTogglePill){border-radius:999px;padding-inline:10px;white-space:nowrap;border-color:var(--line)}
    .one-screen #healthTogglePill:not(.warn,.alert,.open)::before{position:static;flex:none}
    .one-screen #healthTogglePill:not(.warn,.alert,.open) .ico{display:none}
    .one-screen #healthTogglePill:not(.warn,.alert,.open){color:var(--green)}
  }
  @media(min-width:1450px){
    .one-screen:has(#viewStart.orbs:not(.snug,.hidden)) #modeBadge:not(.paused) #modeBadgeText{display:none}
    .one-screen:has(#viewStart.orbs:not(.snug,.hidden)) #modeBadge #configuredRoster:not(:empty){display:block;max-width:23vw;text-overflow:ellipsis;overflow:hidden}
  }
  .one-screen .pulse-head{flex-wrap:wrap;overflow-wrap:anywhere}
  .one-screen .pulse-seat-count{white-space:nowrap}
  .one-screen #healthTogglePill.unknown:not(.warn,.alert,.open){color:var(--muted)}
  .one-screen #healthTogglePill.unknown::before{background:var(--muted)}
  .health-btn #healthPillLabel:not(:empty) { font-size:12px; }
  .health-btn::before { content:''; position:absolute; top:5px; right:5px; width:7px; height:7px; border-radius:999px; background:var(--green); box-shadow:0 0 0 2px var(--paper); }
  .health-btn:is(.warn, .alert, .open)::before { display:none; }
  .health-btn.warn { color:var(--amber, #ffc44d); background:rgba(255,196,77,.13); border-color:rgba(255,196,77,.4); }
  .health-btn.alert { color:var(--rose); background:rgba(255,95,115,.13); border-color:rgba(255,95,115,.42); }
  .health-btn.open .ico { display:none; }
  .calm-btn .slash { display:none; }
  .calm-mode .calm-btn { color:var(--accent); }
  .calm-mode .calm-btn .slash { display:inline; }
  .icon-btn[data-tip]::after { content:attr(data-tip); position:absolute; top:calc(100% + 7px); right:0; z-index:60; width:max-content; max-width:230px; padding:6px 10px; border-radius:8px; background:var(--ink); color:var(--paper); font-size:12px; font-weight:500; line-height:1.35; text-align:left; box-shadow:0 6px 18px rgba(0,0,0,.28); visibility:hidden; opacity:0; transition:opacity .12s; pointer-events:none; }
  @media (hover: hover) { .icon-btn:not([aria-expanded="true"]):hover::after { visibility:visible; opacity:1; } }
  .icon-btn:not([aria-expanded="true"]):focus-visible::after { visibility:visible; opacity:1; }
  .subbar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:6px 20px 0; flex-wrap:wrap; }
  .subbar #councilTableSub { margin-left:auto; font-size:11.5px; }
  .subbar:has(> .nav-tabs.hidden):has(> #councilTableSub:empty) { display:none; }

  .segmented { display: inline-flex; background: var(--side); border: 1px solid var(--line); border-radius: 8px; padding: 2px; gap: 2px; }
  .seg-btn { border: 0; background: transparent; color: var(--muted); padding: 3px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 600; }
  .seg-btn.active { background: var(--card); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.08); }

  select, input[type=text] {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 5px 8px;
    font-size: 12.5px;
  }
  select:focus, input[type=text]:focus { outline: none; border-color: var(--accent); }

  /* View tabs (only when results exist) */
  .nav-tabs {
    display: flex;
    gap: 4px;
    padding: 8px 20px;
    border-bottom: 1px solid var(--line);
    background: var(--side);
    overflow-x: auto;
  }
  .nav-tab {
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    padding: 4px 11px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .nav-tab.active { background: var(--card); border-color: var(--line); color: var(--ink); }
  .nav-tab.has-new {
    border-color: var(--accent);
    background: var(--soft);
    color: var(--accent);
    animation: tabGlow 1.6s ease-in-out infinite;
  }
  @keyframes tabGlow {
    0%, 100% { box-shadow: 0 0 0 0 rgb(var(--glow) / .45); }
    50% { box-shadow: 0 0 0 5px rgb(var(--glow) / 0); }
  }

  /* Live activity strip */
  .activity-bar { display: flex; align-items: center; gap: 9px; padding: 8px 20px; background: var(--soft); border-bottom: 1px solid var(--line); font-size: 12.5px; color: var(--accent); font-weight: 500; }
  .late-notice { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 20px; background: var(--card); border-bottom: 1px solid var(--line); font-size: 12.5px; color: var(--fg); }
  .late-notice-actions { display: flex; align-items: center; gap: 6px; flex: none; }
  .tracking-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 6px 20px; background: var(--side); border-bottom: 1px solid var(--line); font-size: 11.5px; color: var(--muted); }
  .tracking-strip strong { color: var(--fg); font-weight: 600; }
  .pulse-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--blaze); animation: pulse 1.2s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.8); } }

  /* Centered Reading Column */
  .stage { width: 100%; max-width: 880px; margin: 0 auto; padding: 6px 20px 10px; flex: 1; }
  .intro { text-align: center; margin-bottom: 4px; }
  .intro svg.mark-hero { width: 28px; height: 24px; color: var(--accent); }
  .intro h1 { font-family: Georgia, "Times New Roman", serif; font-weight: 400; font-size: clamp(19px, 2vw, 23px); letter-spacing: -.03em; margin: 1px 0 1px; line-height: 1.1; }
  .intro p { margin: 0; color: var(--muted); font-size: 12px; }

  /* Calm Single Composer Card with signature Copper -> Verdigris focus rim */
  .composer {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 16px;
    box-shadow: var(--shadow);
    padding: 15px 15px 11px;
    transition: border-color .18s, box-shadow .18s;
    position: relative;
  }
  .composer::before {
    content: "";
    position: absolute;
    inset: -1px;
    border-radius: 17px;
    padding: 1px;
    background: linear-gradient(125deg, var(--seat-claude), var(--seat-codex), var(--seat-gemini));
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    opacity: .22;
    pointer-events: none;
    transition: opacity .2s;
  }
  .composer:focus-within::before { opacity: .85; }
  .composer:focus-within { border-color: transparent; }
  .composer textarea {
    display: block;
    width: 100%;
    border: 0;
    background: transparent;
    outline: none;
    resize: vertical;
    min-height: 92px;
    font-size: 15px;
    line-height: 1.5;
    padding: 2px 4px;
  }
  .composer textarea::placeholder { color: var(--muted); opacity: .75; }
  .composer-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-top: 8px;
    margin-top: 6px;
    border-top: 1px solid var(--line);
    flex-wrap: wrap;
  }
  .composer-bar .attached { background: var(--soft); color: var(--accent); border-color: var(--accent); }
  .composer-bar .spacer { flex: 1; min-width: 8px; }

  /* Quiet Meta + Expect Strip */
  .meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 4px 2px;
    font-size: 12px;
    color: var(--muted);
    flex-wrap: wrap;
  }
  .avatars { display: inline-flex; align-items: center; gap: 6px; }
  .avatar-stack { display: inline-flex; padding-left: 4px; }
  .avatar-stack i {
    margin-left: -4px;
    width: 21px;
    height: 21px;
    border-radius: 999px;
    display: grid;
    place-items: center;
    font-style: normal;
    font-size: 10.5px;
    font-weight: 700;
    border: 2px solid var(--paper);
    background: var(--side);
    color: var(--muted);
  }
  .avatar-stack i.seat-claude { background: rgb(var(--glow) / .18); color: var(--seat-claude); }
  .avatar-stack i.seat-codex { background: rgba(95,227,184,.18); color: var(--seat-codex); }
  .avatar-stack i.seat-gemini { background: rgba(124,147,232,.2); color: var(--seat-gemini); }

  /* 3-Mind Convergence Visual Strip on Verdict Card */
  .convergence-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--line);
    flex-wrap: wrap;
  }
  .mind-node {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--side);
  }
  .mind-node .m-dot { width: 6px; height: 6px; border-radius: 999px; background: currentColor; }
  .mind-node.claude { color: var(--seat-claude); border-color: rgb(var(--glow) / .32); }
  .mind-node.codex { color: var(--seat-codex); border-color: rgba(95,227,184,.32); }
  .mind-node.gemini { color: var(--seat-gemini); border-color: rgba(124,147,232,.35); }
  .conv-arrow { color: var(--muted); font-size: 11px; font-family: ui-monospace, monospace; letter-spacing: .04em; }

  /* Each model's position side by side */
  .sides-panel { margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
  .mini-head { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); margin-bottom: 6px; }
  .sides-topic { font-size: 14px; font-weight: 600; line-height: 1.45; margin: 0 0 8px; }
  .sides { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-bottom: 6px; }
  .side { min-width: 0; padding: 9px 11px; border: 1px solid var(--line); border-radius: 10px; background: var(--side); }
  .side-said { margin-top: 5px; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
  .sides-settle { font-size: 13px; line-height: 1.45; margin: 4px 0 12px; }
  .against-line { font-size: 13px; line-height: 1.45; }
  .check-mark { display: inline-block; margin-left: 7px; font-size: 11.5px; color: var(--muted); overflow-wrap: anywhere; }
  .check-mark.found { color: var(--green); }
  .check-mark.wrong { color: var(--rose); }

  /* Mineral left accents per reviewer on findings */
  .signal-row.catch.by-claude { border-left: 3px solid var(--seat-claude); }
  .signal-row.catch.by-codex { border-left: 3px solid var(--seat-codex); }
  .signal-row.catch.by-gemini { border-left: 3px solid var(--seat-gemini); }
  .seat-tag {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 5px;
    margin-right: 6px;
    vertical-align: 1px;
    background: var(--side);
    color: var(--muted);
  }
  .seat-tag.claude { background: rgb(var(--glow) / .15); color: var(--seat-claude); }
  .seat-tag.codex { background: rgba(95,227,184,.15); color: var(--seat-codex); }
  .seat-tag.gemini { background: rgba(124,147,232,.16); color: var(--seat-gemini); }

  /* Preferences Popover Menu (consolidates Plain/Tech, Prose, Theme, Pause) */
  .prefs-wrap { position: relative; }
  .prefs-wrap:has(> .prefs-menu:not(.hidden)) .icon-btn::after { display: none; }
  .prefs-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    width: 248px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow);
    padding: 12px;
    z-index: 30;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .prefs-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12.5px; }
  .style-row { display: none; }
  .prefs-divider { height: 1px; background: var(--line); margin: 2px 0; }

  /* Live 3-Ring Convergence Chamber (compact horizontal strip so the living Table stays in view) */
  .chamber {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow);
    padding: 9px 14px;
    margin-bottom: 10px;
    text-align: center;
  }
  .chamber-rings { width: 28px; height: 24px; margin: 0 6px 0 0; display: inline-block; vertical-align: middle; }
  .chamber-rings .orbit { transform-origin: 40px 36px; transition: transform .55s ease, opacity .4s ease; }
  .chamber.reviewing .orbit-0 { animation: orbitDriftA 2.6s ease-in-out infinite; }
  .chamber.reviewing .orbit-1 { animation: orbitDriftB 2.9s ease-in-out infinite; }
  .chamber.reviewing .orbit-2 { animation: orbitDriftC 3.2s ease-in-out infinite; }
  .chamber .orbit.settled { animation: none !important; opacity: 1; }
  .chamber.synthesizing .orbit { animation: none !important; transform: scale(.94); }
  .chamber.synthesizing .core-dot { animation: corePulse 1.1s ease-in-out infinite; }
  @keyframes orbitDriftA { 0%,100% { transform: translate(0, -4px); } 50% { transform: translate(0, -8px); } }
  @keyframes orbitDriftB { 0%,100% { transform: translate(4px, 3px); } 50% { transform: translate(7px, 6px); } }
  @keyframes orbitDriftC { 0%,100% { transform: translate(-4px, 3px); } 50% { transform: translate(-7px, 6px); } }
  @keyframes corePulse { 0%,100% { r: 3.4; opacity: 1; } 50% { r: 5.5; opacity: .7; } }
  .chamber-title { display: inline-block; vertical-align: middle; font-size: 13.5px; font-weight: 600; margin: 0; }
  .chamber-list { max-width: 100%; margin: 6px auto 0; display: flex; flex-direction: row; flex-wrap: wrap; justify-content: center; gap: 6px; }
  .chamber-row { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; padding: 3px 9px; border-radius: 999px; background: var(--side); border: 1px solid var(--line); }
  .chamber-seat { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
  .chamber-status { font-size: 11px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .chamber-status.done { color: var(--green); }
  .chamber-status.working::after {
    content: '...'; display: inline-block; width: 3ch; text-align: left;
  }
  @media (prefers-reduced-motion: no-preference) {
    .chamber-status.working::after { animation: reviewDots 1.35s steps(3, start) infinite; }
  }
  @keyframes reviewDots { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
  .chamber-elapsed { display: inline-block; margin: 0 0 0 8px; font-size: 11px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; vertical-align: middle; }
  .composer.receded { opacity: .35; pointer-events: none; transform: scale(.99); transition: opacity .25s, transform .25s; }

  /* Living Convergence animation on the hero mark when consulting */
  body.consulting .mark-hero { animation: convergeSpin 3.6s ease-in-out infinite; }
  @keyframes convergeSpin {
    0%, 100% { transform: scale(1) rotate(0deg); filter: drop-shadow(0 0 0 rgb(var(--glow) / 0)); }
    50% { transform: scale(1.06) rotate(60deg); filter: drop-shadow(0 0 12px rgb(var(--glow) / .45)); }
  }
  .expect-note {
    margin-top: 10px;
    padding: 9px 12px;
    border-radius: 10px;
    background: var(--side);
    border: 1px solid var(--line);
    font-size: 12px;
    color: var(--muted);
  }

  /* Expandable Models & Seats */
  details.advanced { margin-top: 14px; }
  details.advanced summary {
    cursor: pointer;
    list-style: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--muted);
    padding: 6px 10px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: var(--card);
  }
  details.advanced summary:hover { color: var(--ink); border-color: var(--accent); }
  details.advanced summary::-webkit-details-marker { display: none; }
  .adv-body { margin-top: 12px; padding: 14px; border-radius: 12px; background: var(--side); border: 1px solid var(--line); }
  .seat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; margin-top: 8px; }
  .seat-card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .seat-card select { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .seat-card-head { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 600; }
  .seat-card-sub { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; min-width: 0; }
  .seat-card-sub > * { min-width: 0; max-width: 100%; }
  .provenance-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 500;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--side);
    color: var(--muted);
    margin-bottom: 10px;
  }
  .provenance-pill.warn { border-color: rgb(var(--glow) / .45); background: var(--soft); color: var(--accent); }
  .brief-decision {
    margin-top: 12px;
    color: var(--muted);
    font-size: 13px;
  }
  .diff-manifest {
    margin-top: 8px;
    padding: 7px 10px;
    border-radius: 8px;
    background: var(--side);
    border: 1px solid var(--line);
    font-size: 11.5px;
    color: var(--muted);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .followup-pill {
    display: inline-flex;
    align-self: center;
    max-width: 100%;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--soft);
    color: var(--accent);
    border: 1px solid rgb(var(--glow) / .4);
    margin-bottom: 8px;
  }
  @media (max-width: 380px) { .seat-card-sub { grid-template-columns: 1fr; } }

  /* Recent Reviews List */
  .recent-wrap { margin-top: 28px; }
  .recent-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  .recent-head h2 { font-size: 14px; font-weight: 600; margin: 0; }
  .run-row {
    width: 100%;
    border: 0;
    border-top: 1px solid var(--line);
    background: transparent;
    padding: 12px 6px;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    transition: .12s;
  }
  .run-row:hover { background: var(--side); }
  .run-icon { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: var(--soft); color: var(--accent); flex: none; }
  .run-icon.ok { background: var(--green-soft); color: var(--green); }
  .run-text { min-width: 0; flex: 1; }
  .run-title { font-weight: 500; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .run-sub { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Decision-First Results View */
  .verdict-card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 18px;
    box-shadow: var(--shadow);
    margin-bottom: 18px;
  }
  .kicker { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--accent); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; }
  .verdict-title { font-size: 16.5px; font-weight: 600; line-height: 1.45; }
  .group-block { margin-top: 16px; }
  .group-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
  .signal-row {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 11px 12px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--card);
    margin-bottom: 7px;
    font-size: 13.5px;
    line-height: 1.5;
  }
  .signal-row.catch { border-left: 3px solid var(--accent); }
  .signal-row.unchecked { opacity: .45; }
  .signal-row input[type=checkbox] { accent-color: var(--accent); margin-top: 3px; flex: none; }

  .sticky-review-bar {
    position: sticky;
    bottom: 0;
    background: var(--paper);
    border-top: 1px solid var(--line);
    padding: 11px 20px;
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }

  /* Misc */
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; padding: 3px 9px; border-radius: 999px; background: var(--card); border: 1px solid var(--line); }
  .chip button { border: 0; background: none; color: var(--muted); padding: 0; }
  .drift { background: var(--rose-soft); border: 1px solid var(--rose); border-radius: 10px; padding: 10px 12px; font-size: 12.5px; color: var(--rose); margin-bottom: 14px; }
  .footer { display: flex; justify-content: space-between; align-items: center; padding: 9px 20px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted); background: var(--side); gap: 8px; }
  .toast { color: var(--green); font-family: ui-monospace, monospace; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { font-size: 12px; color: var(--muted); }
  .hidden { display: none !important; }

  /* Narrow IDE Sidebar / Mobile (< 900px) */
  @media (max-width: 899px) {
    aside.rail { display: none; }
    aside.rail.open { display: flex; box-shadow: 8px 0 32px rgba(0,0,0,.35); }
    .rail-backdrop.open { display: block; }
    main.workspace { margin-left: 0; }
    header.topbar { padding: 8px 12px; }
    .stage { padding: 14px 12px 24px; }
    .intro { margin-bottom: 14px; }
    .intro svg.mark-hero { width: 40px; height: 34px; }
    .intro h1 { font-size: 22px; }
    .composer { padding: 10px; border-radius: 12px; }
    .composer textarea { min-height: 70px; font-size: 13.5px; }
    .sticky-review-bar, .footer, .nav-tabs, .activity-bar { padding-left: 12px; padding-right: 12px; }
    .seat-grid { grid-template-columns: 1fr; }
  }
  .context-check { width:min(480px,94vw); max-height:85vh; padding:24px; border:1px solid var(--line); border-radius:18px; background:var(--card); color:var(--ink); overflow-wrap:anywhere; font:inherit; }
  .context-check::backdrop { background:rgba(0,0,0,.55); }
  .context-check h2 { margin:0 0 16px; font-size:21px; }
  .context-check p { margin:10px 0; line-height:1.45; }
  .context-check label { display:flex; gap:10px; align-items:center; padding:7px 0; cursor:pointer; }
  .context-check input[type=text] { width:100%; box-sizing:border-box; margin:6px 0; padding:8px 11px; border:1px solid var(--line); border-radius:9px; background:var(--side); color:var(--ink); font:inherit; }
  .context-check input[type=checkbox] { width:16px; height:16px; accent-color:var(--accent); flex:none; }
  .context-check > div { margin:16px 0; }
  .context-check > div:first-of-type { overflow:auto; max-height:32vh; }
  .context-check [role=status] { background:var(--side); padding:14px; border-radius:10px; }
  .context-check small { display:block; margin-top:8px; color:var(--muted); }
  .context-check footer { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; }
  .participant-strip { display:flex; flex-wrap:wrap; align-items:center; gap:6px; font-size:12px; color:var(--muted); margin:0 0 10px; padding:7px 10px; border-radius:8px; background:var(--side); border:1px solid var(--line); }
  .participant-strip strong { color:var(--fg); font-weight:600; }
  .dev-meta { margin:12px 0; padding:12px; border-radius:10px; background:var(--side); border:1px solid var(--line); font-size:12px; display:flex; flex-direction:column; gap:8px; }
  .dev-meta-row { display:flex; flex-wrap:wrap; gap:6px 14px; color:var(--muted); }
  .dev-meta-row strong { color:var(--fg); font-weight:600; }
  .dev-meta-list { margin:2px 0 0; padding-left:16px; color:var(--fg); }
  .dev-meta-list li { margin-bottom:3px; line-height:1.4; }
  .companion-only { display:none; }
  body[data-surface="companion"] .rail,
  body[data-surface="companion"] #railToggleBtn,
  body[data-surface="companion"] .intro { display:none !important; }
  body[data-surface="companion"] .companion-only { display:block; }
  body[data-surface="companion"] .workspace { width:100%; }
  body[data-surface="companion"] .stage { max-width:100%; padding:14px 16px; }
  body[data-surface="companion"] #composerCard.companion-collapsed { display:none; }
  .companion-card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:8px 12px; margin-bottom:8px; }
  .companion-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px; }
  .companion-recent-toggle { margin-top:6px; }
  .companion-recent-toggle summary { cursor:pointer; font-size:11.5px; color:var(--muted); user-select:none; }
  .companion-recent-toggle summary:hover { color:var(--fg); }
  .companion-live-pill { display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:var(--muted); padding:2px 8px; border-radius:999px; background:var(--side); border:1px solid var(--line); }
  .companion-live-dot { width:7px; height:7px; border-radius:999px; background:var(--green); box-shadow:0 0 8px rgba(95,227,184,.45); }
  .companion-live-pill.busy .companion-live-dot { background:var(--accent); animation:councilDotPulse 1.4s ease-in-out infinite; }
  @keyframes councilDotPulse { 0%,100% { transform:scale(1); opacity:1; } 50% { transform:scale(1.35); opacity:.55; } }
  .companion-recent { display:flex; flex-direction:column; gap:6px; margin-top:10px; }
  .companion-recent-btn { display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; text-align:left; padding:9px 11px; border-radius:9px; border:1px solid var(--line); background:var(--side); color:var(--fg); cursor:pointer; font-size:12.5px; transition:.15s; }
  .companion-recent-btn:hover { border-color:var(--accent); background:var(--soft); transform:translateY(-1px); }
  .companion-recent-meta { display:inline-flex; align-items:center; gap:6px; font-size:11px; color:var(--muted); flex-shrink:0; }
  .companion-recent-open { color:var(--accent); font-weight:600; }
  /* 7-CHAIR COUNCIL TABLE (signature living chamber) */
  .council-table-wrap { margin:2px 0 4px; padding:6px 8px; border-radius:18px; background:radial-gradient(ellipse at 50% 50%, rgb(var(--glow) / .06), transparent 70%); overflow:visible; }
  .council-table-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; padding:0 6px; flex-wrap:wrap; }
  .council-table-title { font-size:11.5px; font-weight:600; text-transform:uppercase; letter-spacing:.07em; color:var(--muted); }
  .table-tip-btn { display:inline-flex; align-items:center; justify-content:center; width:19px; height:19px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--muted); font-size:11px; font-weight:700; cursor:help; padding:0; }
  .table-tip-btn:hover { border-color:var(--accent); color:var(--fg); }
  .council-table-sub { font-size:11.5px; color:var(--muted); }
  .council-table-stage { display:grid; grid-template-columns:96px minmax(0,1fr) minmax(0,1fr) 96px; grid-template-rows:auto auto auto; grid-template-areas:"c7 c1 c1 c2" "c6 tbl tbl c3" ". c5 c4 ."; row-gap:6px; column-gap:10px; align-items:center; justify-items:center; width:100%; }
  .table-slot { display:flex; align-items:center; justify-content:center; width:100%; }
  .table-slot-0 { grid-area:c1; flex-direction:column; gap:3px; }
  .orchestrator-note { display:none; }
  .table-slot-1 { grid-area:c2; }
  .table-slot-2 { grid-area:c3; }
  .table-slot-3 { grid-area:c4; }
  .table-slot-4 { grid-area:c5; }
  .table-slot-5 { grid-area:c6; }
  .table-slot-6 { grid-area:c7; }
  .table-center-surface { grid-area:tbl; width:100%; min-width:0; }
  .table-center-surface .composer { border:1.5px solid rgb(var(--glow) / .34); box-shadow:0 0 32px rgb(var(--glow) / .08), inset 0 1px 0 rgba(255,255,255,.04); box-sizing:border-box; max-width:100%; padding:9px 11px; }
  .table-center-surface .composer textarea { min-height:56px; }
  .table-center-surface .composer-bar { flex-wrap:wrap; row-gap:6px; column-gap:5px; }
  .table-center-surface .composer-bar .spacer { display:none; }
  .table-center-surface .composer-bar #copyPrompt { margin-left:auto; }
  .table-center-surface .composer-bar .btn { padding:4px 8px; font-size:11.5px; white-space:nowrap; }
  .table-center-surface .composer-bar select { font-size:11.5px; }
  .council-table-stage.live .table-center-surface .composer { border-color:rgb(var(--glow) / .75); box-shadow:0 0 38px rgb(var(--glow) / .2); }
  .table-chair { position:relative; width:92px; padding:3px 4px 4px; border-radius:10px; border:1px solid var(--line); background:var(--side); color:var(--fg); cursor:grab; text-align:center; transition:border-color .18s, box-shadow .18s, transform .18s, background .18s; display:flex; flex-direction:column; align-items:center; gap:1px; box-shadow:0 4px 14px rgba(0,0,0,.26); z-index:2; }
  .table-chair:active { cursor:grabbing; }
  .table-chair:hover { border-color:var(--accent); transform:translateY(-2px); z-index:6; }
  .table-chair.orchestrator-chair { border-color:var(--blaze); box-shadow:0 0 0 1px rgb(var(--glow) / .28), 0 6px 18px rgb(var(--glow) / .18); }
  .table-chair.drag-over { border-color:var(--accent) !important; box-shadow:0 0 0 3px rgb(var(--glow) / .45) !important; transform:scale(1.04); z-index:7; }
  .table-chair.dragging { opacity:.45; }
  .chair-crown { font-size:8.5px; font-weight:700; letter-spacing:.03em; text-transform:uppercase; color:var(--on-blaze); background:var(--blaze); border:1px solid var(--blaze); border-radius:999px; padding:1px 5px; margin-bottom:1px; white-space:nowrap; }
  .chair-billing { font-size:8.5px; font-weight:600; border-radius:999px; padding:1px 5px; margin-top:1px; white-space:nowrap; }
  .chair-name > span:first-child { overflow:hidden; text-overflow:ellipsis; }
  .chair-pay { flex:none; padding:0 5px; border:1px solid; border-radius:999px; font-size:10px; font-weight:700; line-height:1.4; }
  .chair-pay.plan { color:var(--green); background:color-mix(in srgb, var(--green) 6%, transparent); border-color:color-mix(in srgb, var(--green) 40%, transparent); }
  .chair-pay.api { color:var(--amber); background:color-mix(in srgb, var(--amber) 6%, transparent); border-color:color-mix(in srgb, var(--amber) 45%, transparent); }
  .chair-billing.api { color:#ffc44d; background:rgba(255,196,77,.12); border:1px solid rgba(255,196,77,.3); }
  .chair-billing.signin { color:#fecdd3; background:rgba(255,95,115,.16); border:1px solid rgba(255,95,115,.5); animation:actionRadiateRose 2.1s ease-in-out infinite; }
  .chair-fuel { width:100%; box-sizing:border-box; padding:0 5px; margin-top:2px; display:flex; flex-direction:column; align-items:center; gap:3px; }
  .fuel-row { display:block; width:100%; }
  .fuel-top { display:flex; gap:6px; justify-content:space-between; font-size:10.5px; line-height:1.3; color:var(--muted); white-space:nowrap; }
  .fuel-top b { font-weight:600; color:var(--fg); }
  .chair-fuel-bar { display:block; width:100%; height:3px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; }
  .chair-fuel-fill { display:block; height:100%; border-radius:999px; background:var(--green); transition:width .35s ease; }
  .fuel-row.warn .chair-fuel-fill { background:#ffc44d; }
  .fuel-row.low .chair-fuel-fill { background:var(--spent); }
  .chair-fuel-lbl { font-size:10px; line-height:1.25; color:var(--muted); text-wrap:balance; }
  :is(.fuel-row.warn b, .chair-fuel-lbl.warn) { color:#ffc44d; font-weight:700; }
  :is(.fuel-row.low b, .chair-fuel-lbl.low) { color:var(--spent); font-weight:700; }
  .table-chair.needs-signin { border-color:rgba(255,95,115,.55) !important; opacity:.88; }
  .plan-banner { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px; padding:10px 12px; border-radius:11px; background:linear-gradient(90deg, rgba(95,227,184,.14), rgba(95,227,184,.04)); border:1.5px solid rgba(95,227,184,.48); box-shadow:0 0 18px rgba(95,227,184,.12); }
  .plan-banner-title { font-size:12.5px; font-weight:600; color:var(--fg); display:flex; align-items:center; gap:7px; }
  .plan-banner-badge { font-size:10.5px; font-weight:700; color:var(--green); background:rgba(95,227,184,.16); border:1px solid rgba(95,227,184,.4); border-radius:999px; padding:1px 7px; }
  .plan-signin-btn { border:1px solid rgba(95,227,184,.55) !important; background:rgba(95,227,184,.14) !important; color:#ecfdf5 !important; font-weight:600 !important; animation:actionRadiateGreen 2.2s ease-in-out infinite; }
  .plan-signin-btn:hover { background:rgba(95,227,184,.26) !important; border-color:var(--green) !important; }
  /* LIVING ATTENTION BEACONS: radiate calmly whenever an action is waiting on the user */
  @keyframes actionRadiateAmber {
    0%, 100% { box-shadow: 0 0 0 0 rgb(var(--glow) / .55), 0 0 12px rgb(var(--glow) / .22); }
    55% { box-shadow: 0 0 0 7px rgb(var(--glow) / 0), 0 0 22px rgb(var(--glow) / .42); }
  }
  @keyframes actionRadiateGreen {
    0%, 100% { box-shadow: 0 0 0 0 rgba(95,227,184,.52), 0 0 10px rgba(95,227,184,.2); }
    55% { box-shadow: 0 0 0 6px rgba(95,227,184,0), 0 0 18px rgba(95,227,184,.38); }
  }
  @keyframes actionRadiateRose {
    0%, 100% { box-shadow: 0 0 0 0 rgba(255,95,115,.52), 0 0 10px rgba(255,95,115,.2); }
    55% { box-shadow: 0 0 0 6px rgba(255,95,115,0), 0 0 18px rgba(255,95,115,.36); }
  }
  .needs-action, #sendNextActionBtn, #playbackSendBtn, #openReadyReviewBtn, #openLateReviewBtn { animation:actionRadiateAmber 2.1s ease-in-out infinite; }


  #copyPrompt.ready-primary:not(:disabled) { animation:actionRadiateAmber 2.8s ease-in-out infinite; }
  .chamber-live-note { display:inline-flex; align-items:center; justify-content:center; gap:6px; font-size:11.5px; color:#fde68a; margin:0 0 0 10px; vertical-align:middle; }
  .chamber-live-dot { width:6px; height:6px; border-radius:999px; background:var(--blaze); animation:liveDotPulse 1.2s ease-in-out infinite; flex-shrink:0; }
  @keyframes liveDotPulse { 0%, 100% { opacity:1; transform:scale(1); } 50% { opacity:.35; transform:scale(.72); } }
  .chamber-progress-track { width:100%; max-width:420px; height:3px; border-radius:999px; background:rgba(255,255,255,.08); overflow:hidden; margin:6px auto 4px; position:relative; }
  .chamber-progress-sweep { position:absolute; top:0; left:-40%; width:42%; height:100%; border-radius:999px; background:linear-gradient(90deg, transparent, var(--accent), #ffc44d, transparent); animation:chamberSweep 1.5s ease-in-out infinite; }
  .chamber.reviewing .chamber-progress-sweep { background:linear-gradient(90deg, transparent, var(--green), var(--green), transparent); }
  @keyframes chamberSweep { 0% { left:-42%; } 100% { left:102%; } }
  .plan-signedin-btn { border:1px solid var(--line) !important; background:var(--side) !important; color:var(--muted) !important; font-weight:500 !important; }
  .plan-signedin-btn:hover { color:var(--fg) !important; border-color:var(--muted) !important; }
  .plan-banner.all-signed-in { background:var(--side); border:1px solid var(--line); box-shadow:none; }
  .plan-burn-notice { margin-top:8px; padding:8px 11px; border-radius:9px; font-size:12px; line-height:1.45; background:rgba(255,196,77,.1); border:1px solid rgba(255,196,77,.4); color:#fde68a; }
  .plan-burn-notice.high { background:rgba(255,95,115,.11); border-color:rgba(255,95,115,.45); color:#fecdd3; }
  .table-chair.vacant { cursor:pointer; background:color-mix(in srgb, var(--side) 55%, transparent); border-style:dashed; border-color:rgba(145,206,217,.34); color:var(--muted); box-shadow:none; width:88px; padding:6px 6px; }
  .table-chair.vacant:hover { border-color:var(--accent); color:var(--fg); background:rgb(var(--glow) / .08); }
  @media (max-width: 780px) {
    .council-table-stage { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
    .table-center-surface { order:10; width:100%; }
    .table-slot { width:auto; }
    .table-chair { width:92px; }
  }
  body[data-surface="companion"] .council-table-stage { display:grid; grid-template-columns:86px minmax(0,1fr) minmax(0,1fr) 86px; grid-template-rows:auto auto auto; grid-template-areas:"c7 c1 c1 c2" "c6 tbl tbl c3" ". c5 c4 ."; gap:6px; align-items:center; justify-items:center; }
  body[data-surface="companion"] .table-chair { width:84px; padding:4px 4px; }
  body[data-surface="companion"] .chair-mascot { width:32px; height:36px; }
  body[data-surface="companion"] .chair-name { font-size:11px !important; max-width:94px !important; display:block !important; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:center; }
  body[data-surface="companion"] .chair-status, body[data-surface="companion"] .chair-billing { font-size:9px; }
  body[data-surface="companion"] .table-center-surface .composer textarea { min-height:54px; font-size:12.5px; }

  @media (max-width: 500px) {
    body[data-surface="companion"] .council-table-stage { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; }
    body[data-surface="companion"] .table-center-surface { order:10; width:100%; }
    body[data-surface="companion"] .table-slot { width:auto; }
  }
  .table-chair.occupied.tone-claude { border-color:rgb(var(--glow) / .55); }
  .table-chair.occupied.tone-codex { border-color:rgba(95,227,184,.55); }
  .table-chair.occupied.tone-gemini { border-color:rgba(139,92,246,.55); }
  .table-chair.speaking { box-shadow:0 0 0 2px rgb(var(--glow) / .35), 0 0 18px rgb(var(--glow) / .28); animation:chairSpeak 1.6s ease-in-out infinite; }
  .table-chair.finished { box-shadow:0 0 0 1.5px rgba(95,227,184,.55); }
  .table-chair.cooldown { border-color:var(--rose); opacity:.82; }
  @keyframes chairSpeak { 0%,100% { box-shadow:0 0 0 2px rgb(var(--glow) / .25), 0 0 12px rgb(var(--glow) / .18); } 50% { box-shadow:0 0 0 4px rgb(var(--glow) / .45), 0 0 22px rgb(var(--glow) / .34); } }
  .chair-name { font-size:11.5px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:116px; display:inline-flex; align-items:center; gap:4px; }
  .chair-model { font-size:10.5px; font-weight:600; color:var(--tint); line-height:1.2; max-width:116px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  body[data-surface="companion"] .chair-model { font-size:9.5px; max-width:90px; }
  .chair-status { font-size:10px; color:var(--muted); white-space:nowrap; }
  .table-chair.speaking .chair-status { color:var(--accent); font-weight:600; }
  .table-chair.finished .chair-status { color:var(--green); font-weight:600; }
  .table-chair.cooldown .chair-status { color:var(--rose); }
  /* ANIMATED PROVIDER LOGO MASCOTS WITH ARMS & LEGS */
  .chair-mascot { width:34px; height:36px; overflow:visible; display:block; margin-bottom:1px; }
  .chair-mascot .m-arm-l, .chair-mascot .m-arm-r, .chair-mascot .m-leg-l, .chair-mascot .m-leg-r { transform-box:fill-box; transform-origin:top center; }
  .table-chair.arriving .chair-mascot { animation:mascotWalkIn .85s cubic-bezier(.22,1,.36,1) both; }
  .table-chair.arriving .m-leg-l { animation:mascotStrideA .24s ease-in-out 3; }
  .table-chair.arriving .m-leg-r { animation:mascotStrideB .24s ease-in-out 3; }
  .table-chair.arriving .m-arm-l { animation:mascotStrideB .24s ease-in-out 3; }
  .table-chair.arriving .m-arm-r { animation:mascotStrideA .24s ease-in-out 3; }
  .table-chair.effort-high .chair-mascot { filter:drop-shadow(0 0 6px rgb(var(--glow) / .32)); }
  .table-chair.buff-flex .chair-mascot { animation:mascotFlex .45s ease-out; }
  @keyframes mascotFlex { 0% { transform:scale(1); } 45% { transform:scale(1.14); } 100% { transform:scale(1); } }
  .table-chair.speaking .m-arm-l { animation:mascotTalkL 1.1s ease-in-out infinite; }
  .table-chair.speaking .m-arm-r { animation:mascotTalkR 1.1s ease-in-out infinite .18s; }
  .table-chair.speaking .chair-mascot { animation:mascotBob 1.6s ease-in-out infinite; }
  .table-chair.seated-idle .m-leg-l, .table-chair.seated-idle .m-leg-r { transform:scaleY(.82); }
  /* LIVING MASCOT PERSONALITIES: blink, breathe, wave on hover, type when listening */
  .chair-mascot .m-eye { transform-box:fill-box; transform-origin:center; animation:mascotBlink 5.2s ease-in-out infinite; animation-delay:var(--blink-delay, 0s); }
  .table-chair.seated-idle .chair-mascot { animation:mascotBreathe 4.2s ease-in-out infinite; animation-delay:var(--idle-delay, 0s); }
  .table-chair.seated-idle.personality-claude .m-arm-r { animation:mascotIdleWave 7.5s ease-in-out infinite; animation-delay:var(--idle-delay, 1s); }
  .table-chair.seated-idle.personality-codex .m-arm-l { animation:mascotTypeL 2.8s ease-in-out infinite; }
  .table-chair.seated-idle.personality-codex .m-arm-r { animation:mascotTypeR 2.8s ease-in-out infinite .35s; }
  .table-chair.seated-idle.personality-gemini .chair-mascot { animation:mascotSparkBob 4.8s ease-in-out infinite; animation-delay:var(--idle-delay, .6s); }
  .table-chair.occupied:hover .m-arm-r { animation:mascotWave .65s ease-in-out 2 !important; }
  .council-table-stage.user-typing .table-chair.occupied .chair-mascot { transform:translateY(-2px) scale(1.04); transition:transform .2s; }
  .council-table-stage.user-typing .table-chair.occupied .m-arm-l { animation:mascotTypeL .55s ease-in-out infinite !important; }
  .council-table-stage.user-typing .table-chair.occupied .m-arm-r { animation:mascotTypeR .55s ease-in-out infinite .15s !important; }
  .m-laptop { opacity:.85; }
  .council-table-stage.user-typing .m-laptop, .table-chair.speaking .m-laptop { opacity:1; filter:drop-shadow(0 0 4px rgba(95,227,184,.55)); }
  .chair-bubble { position:absolute; top:50%; left:calc(100% + 12px); transform:translateY(-50%) scale(.92); width:max-content; min-width:144px; max-width:206px; padding:8px 13px; border-radius:20px 20px 20px 6px; background:linear-gradient(135deg, var(--line), var(--card)); border:1.5px solid rgba(255,255,255,.16); color:var(--fg); font-size:11.5px; font-style:italic; font-weight:500; line-height:1.38; text-align:left; white-space:normal; pointer-events:none; opacity:0; transition:opacity .32s ease, transform .38s cubic-bezier(.34,1.56,.64,1); box-shadow:0 10px 24px rgba(0,0,0,.38); z-index:12; }
  .chair-bubble.visible { opacity:1; transform:translateY(-50%) scale(1); }
  .chair-bubble::after { content:''; position:absolute; bottom:10px; left:-7px; width:10px; height:10px; background:inherit; border-left:1.5px solid rgba(255,255,255,.16); border-bottom:1.5px solid rgba(255,255,255,.16); transform:rotate(45deg); border-radius:0 0 0 3px; }
  /* Speaker-tinted character glow */
  .table-chair.tone-claude .chair-bubble { border-color:rgb(var(--glow) / .55); box-shadow:0 10px 24px rgba(0,0,0,.38), 0 0 16px rgb(var(--glow) / .16); }
  .table-chair.tone-claude .chair-bubble::after { border-color:rgb(var(--glow) / .55); }
  .table-chair.tone-codex .chair-bubble { border-color:rgba(95,227,184,.55); box-shadow:0 10px 24px rgba(0,0,0,.38), 0 0 16px rgba(95,227,184,.16); }
  .table-chair.tone-codex .chair-bubble::after { border-color:rgba(95,227,184,.55); }
  .table-chair.tone-gemini .chair-bubble { border-color:rgba(139,92,246,.55); box-shadow:0 10px 24px rgba(0,0,0,.38), 0 0 16px rgba(139,92,246,.16); }
  .table-chair.tone-gemini .chair-bubble::after { border-color:rgba(139,92,246,.55); }
  /* placeBubble picks the side where it covers nothing */
  .chair-bubble { translate:var(--slide, 0px) 0; }
  /* Members keep quiet while a panel is open, so nothing shows from under it. */
  body:has(:is(#prefsMenu, #contextMenu, #activityDrawer):not(.hidden)) .chair-bubble { visibility:hidden; }
  .chair-bubble[data-side="left"] { left:auto; right:calc(100% + 12px); border-radius:20px 20px 6px 20px; }
  .chair-bubble[data-side="left"]::after { left:auto; right:-7px; transform:rotate(225deg); }
  .chair-bubble:is([data-side="above"], [data-side="below"]) { left:50%; transform:translateX(-50%) scale(.92); border-radius:18px; }
  .chair-bubble:is([data-side="above"], [data-side="below"]).visible { transform:translateX(-50%) scale(1); }
  .chair-bubble[data-side="above"] { top:auto; bottom:calc(100% + 12px); }
  .chair-bubble[data-side="below"] { top:calc(100% + 12px); }
  .chair-bubble:is([data-side="above"], [data-side="below"])::after { left:calc(50% - var(--slide, 0px)); bottom:-7px; transform:translateX(-50%) rotate(-45deg); }
  .chair-bubble[data-side="below"]::after { top:-7px; bottom:auto; transform:translateX(-50%) rotate(135deg); }







  /* SAVED TEAMS PILLS & LIVE TABLE PLAYBACK */
  .teams-bar { display:inline-flex; align-items:center; gap:5px; flex-wrap:wrap; }
  .team-pill { padding:3px 9px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--muted); font-size:11.5px; font-weight:600; cursor:pointer; transition:.15s; }
  .team-pill:hover { border-color:var(--accent); color:var(--fg); }
  .team-pill.active { border-color:var(--accent); background:rgb(var(--glow) / .16); color:#fef3c7; }
  .team-save-btn { padding:3px 8px; border-radius:999px; border:1px dashed rgba(145,206,217,.4); background:transparent; color:var(--muted); font-size:11px; cursor:pointer; }
  .team-save-btn:hover { border-color:var(--accent); color:var(--fg); }
  .table-playback-card { padding:12px 14px; border-radius:14px; background:var(--card); border:1.5px solid rgb(var(--glow) / .48); box-shadow:0 0 32px rgb(var(--glow) / .14); display:flex; flex-direction:column; gap:8px; }
  .playback-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
  .playback-action { font-size:14px; font-weight:600; line-height:1.4; color:var(--fg); display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
  .playback-action.expanded { display:block; max-height:220px; overflow:auto; }
  .playback-expand-btn { align-self:flex-start; padding:0; border:0; background:transparent; color:var(--accent); font-size:11.5px; font-weight:600; cursor:pointer; }
  .playback-expand-btn:hover { text-decoration:underline; }
  .playback-why-strip { font-size:11.5px; color:#fecdd3; background:rgba(255,95,115,.1); border:1px solid rgba(255,95,115,.35); border-radius:8px; padding:6px 9px; line-height:1.38; }
  .playback-voice-note { font-size:12px; color:var(--muted); line-height:1.4; padding:7px 10px; border-radius:9px; background:var(--side); border:1px solid var(--line); }
  .playback-bar { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
  .table-chair.playback-active { transform:translateY(-4px) scale(1.06); box-shadow:0 0 0 2.5px var(--accent), 0 0 24px rgb(var(--glow) / .36); z-index:8; }
  .chair-stance { font-size:9px; font-weight:700; border-radius:999px; padding:1px 6px; margin-top:2px; white-space:nowrap; }
  .chair-stance.agrees { color:var(--green); background:rgba(95,227,184,.16); border:1px solid rgba(95,227,184,.4); }
  .chair-stance.objects { color:#fde68a; background:rgba(255,196,77,.16); border:1px solid rgba(255,196,77,.4); }
  .chair-stance.silent { color:#fecdd3; background:rgba(255,95,115,.16); border:1px solid rgba(255,95,115,.45); }
  .seat-card.just-added { border-color:var(--accent) !important; box-shadow:0 0 0 2px rgb(var(--glow) / .35), 0 0 20px rgb(var(--glow) / .18) !important; }
  #advancedPanel, #viewReview, #viewDirect, #viewShip { scroll-margin-top:68px; }
  dialog { max-height:calc(100vh - 48px); overflow-y:auto; margin:auto; }
  /* SPATIAL 7-CHAIR TABLE MAP INSIDE MODELS & SEATS */
  .seat-grid.table-map { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); grid-template-areas:"s7 s1 s2" "s6 mid s3" "s5 mid s4"; gap:10px; align-items:stretch; }
  .seat-slot-0 { grid-area:s1; }
  .seat-slot-1 { grid-area:s2; }
  .seat-slot-2 { grid-area:s3; }
  .seat-slot-3 { grid-area:s4; }
  .seat-slot-4 { grid-area:s5; }
  .seat-slot-5 { grid-area:s6; }
  .seat-slot-6 { grid-area:s7; }
  .seat-map-center { grid-area:mid; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:14px 10px; border-radius:16px; background:radial-gradient(ellipse at 50% 45%, rgb(var(--glow) / .14), color-mix(in srgb, var(--side) 88%, transparent) 75%); border:1.5px solid rgb(var(--glow) / .34); min-height:110px; gap:4px; }
  .seat-card.vacant-slot { border-style:dashed; border-color:rgba(145,206,217,.3); background:color-mix(in srgb, var(--side) 35%, transparent); display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:92px; cursor:pointer; color:var(--muted); gap:4px; transition:.15s; }
  .seat-card.vacant-slot:hover { border-color:var(--accent); color:var(--fg); background:rgb(var(--glow) / .07); }
  .seat-card.orch-card { border-color:rgb(var(--glow) / .6); }
  @media (max-width: 720px) { .seat-grid.table-map { display:grid; grid-template-columns:1fr; grid-template-areas:none; } .seat-grid.table-map > * { grid-area:auto !important; } }
  @keyframes mascotBlink { 0%,44%,48%,100% { transform:scaleY(1); } 46% { transform:scaleY(.12); } }
  @keyframes mascotBreathe { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-1.5px); } }
  @keyframes mascotSparkBob { 0%,100% { transform:translateY(0) rotate(0deg); } 35% { transform:translateY(-2.5px) rotate(-2deg); } 70% { transform:translateY(-1px) rotate(2deg); } }
  @keyframes mascotWave { 0%,100% { transform:rotate(0deg); } 25% { transform:rotate(-118deg); } 55% { transform:rotate(-88deg); } 80% { transform:rotate(-122deg); } }
  @keyframes mascotIdleWave { 0%,82%,100% { transform:rotate(0deg); } 87% { transform:rotate(-95deg); } 92% { transform:rotate(-68deg); } 96% { transform:rotate(-100deg); } }
  @keyframes mascotTypeL { 0%,100% { transform:rotate(0deg); } 50% { transform:rotate(-18deg) translateY(1px); } }
  @keyframes mascotTypeR { 0%,100% { transform:rotate(0deg); } 50% { transform:rotate(18deg) translateY(1px); } }
  /* EXPRESSIVE MOOD ANIMATIONS TIED TO REAL WORK STATE */
  .table-chair.mood-excited .chair-mascot { animation:mascotCheer 1.3s ease-in-out infinite; }
  .table-chair.mood-excited .m-arm-l { animation:mascotTalkL .7s ease-in-out infinite; }
  .table-chair.mood-excited .m-arm-r { animation:mascotTalkR .7s ease-in-out infinite; }
  .table-chair.mood-irritated .chair-mascot { animation:mascotGrump 2.6s ease-in-out infinite; }
  .table-chair.mood-skeptical .chair-mascot { animation:mascotTilt 3.8s ease-in-out infinite; }
  @keyframes mascotCheer { 0%,100% { transform:translateY(0) scale(1); } 45% { transform:translateY(-4px) scale(1.06); } }
  @keyframes mascotGrump { 0%,78%,100% { transform:translateX(0); } 82% { transform:translateX(-2px) rotate(-3deg); } 88% { transform:translateX(2px) rotate(3deg); } 94% { transform:translateX(-1.5px); } }
  @keyframes mascotTilt { 0%,100% { transform:rotate(0deg); } 50% { transform:rotate(-5deg); } }
  .mind-mascot-mini { width:18px; height:18px; display:inline-flex; align-items:center; justify-content:center; vertical-align:middle; margin-right:4px; flex-shrink:0; }
  .mind-mascot-mini svg { width:18px; height:18px; }
  .chair-mascot { width:26px; height:28px; overflow:visible; display:block; margin-bottom:0; }
  .scroll-more-cue { position:fixed; right:22px; bottom:46px; z-index:35; padding:5px 11px; border-radius:999px; border:1px solid rgba(255,255,255,.22); background:color-mix(in srgb, var(--side) 94%, transparent); color:var(--fg); font-size:11.5px; font-weight:600; cursor:pointer; box-shadow:0 6px 18px rgba(0,0,0,.38); backdrop-filter:blur(6px); transition:opacity .2s ease, transform .2s ease; }
  .scroll-more-cue:hover { border-color:var(--accent); transform:translateY(1px); }
  .scroll-more-cue.hidden { opacity:0; pointer-events:none; }
  /* SHAKE & CONFESS MINI-SCENE (when a seat drops out or hits a limit) */
  .confess-scene { display:flex; align-items:center; gap:10px; margin-top:6px; padding:8px 10px; border-radius:11px; background:color-mix(in srgb, var(--side) 55%, transparent); border:1px solid rgba(255,95,115,.28); flex-wrap:wrap; }
  .confess-stage { display:inline-flex; align-items:center; gap:2px; flex-shrink:0; }
  .confess-shaker { width:38px; height:40px; animation:shakerNudge 1.2s ease-in-out infinite; }
  .confess-culprit { width:38px; height:40px; animation:culpritShake .35s ease-in-out infinite; }
  .confess-bubble { flex:1; min-width:160px; padding:7px 11px; border-radius:14px 14px 14px 4px; background:var(--card); border:1px solid rgba(255,95,115,.42); font-size:12px; color:var(--fg); line-height:1.38; }
  @keyframes shakerNudge { 0%,100% { transform:translateX(0); } 50% { transform:translateX(4px) rotate(4deg); } }
  @keyframes culpritShake { 0%,100% { transform:translateX(0) rotate(0deg); } 25% { transform:translateX(-3px) rotate(-6deg); } 75% { transform:translateX(3px) rotate(6deg); } }
  @keyframes mascotWalkIn {
    0% { transform:translate(var(--walk-dx, 0px), var(--walk-dy, -26px)) scale(.9); opacity:.25; }
    65% { transform:translate(0px, -4px) scale(1.03); opacity:1; }
    82% { transform:translate(0px, 3px) scale(.96, .92); }
    100% { transform:translate(0px, 0px) scale(1); opacity:1; }
  }
  @keyframes mascotStrideA { 0%,100% { transform:rotate(0deg); } 50% { transform:rotate(24deg); } }
  @keyframes mascotStrideB { 0%,100% { transform:rotate(0deg); } 50% { transform:rotate(-24deg); } }
  @keyframes mascotTalkL { 0%,100% { transform:rotate(8deg); } 50% { transform:rotate(-28deg); } }
  @keyframes mascotTalkR { 0%,100% { transform:rotate(-8deg); } 50% { transform:rotate(28deg); } }
  @keyframes mascotBob { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-2px); } }
  @media (prefers-reduced-motion: reduce) {
    .table-chair.arriving .chair-mascot, .table-chair.arriving .m-leg-l, .table-chair.arriving .m-leg-r,
    .table-chair.arriving .m-arm-l, .table-chair.arriving .m-arm-r,
    .table-chair.speaking .chair-mascot, .table-chair.speaking .m-arm-l, .table-chair.speaking .m-arm-r,
    .table-chair.seated-idle .chair-mascot, .table-chair.seated-idle .m-arm-l, .table-chair.seated-idle .m-arm-r,
    .chair-mascot .m-eye, .table-chair.occupied:hover .m-arm-r { animation:none !important; }
  }
  /* CALM MODE (1-click Animations Off for serious distraction-free building) */
  body.calm-mode *, body.calm-mode *::before, body.calm-mode *::after { animation:none !important; transition:none !important; }
  body.calm-mode .chair-bubble { display:none !important; }
  /* CONSENSUS-FIRST HERO & HONEST CERTAINTY SCORE */
  .certainty-hero { padding:14px 16px; border-radius:12px; background:var(--side); border:1px solid var(--line); margin-bottom:14px; }
  .btn.copied-flash { background:rgba(95,227,184,.22) !important; border-color:var(--green) !important; color:#ecfdf5 !important; animation:none !important; }
  .deliverable-box { margin:10px 0 12px; padding:12px 14px; border-radius:10px; border:1px solid rgba(95,227,184,.42); background:rgba(95,227,184,.07); }
  .deliverable-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
  .deliverable-label { font-size:11px; font-weight:700; letter-spacing:.04em; text-transform:uppercase; color:var(--green); }
  .deliverable-body { font-size:12.5px; line-height:1.5; color:var(--fg); white-space:pre-wrap; max-height:220px; overflow:auto; user-select:all; background:rgba(0,0,0,.22); padding:10px 12px; border-radius:8px; border:1px solid rgba(255,255,255,.08); }
  .certainty-hero.single-voice { border-color:rgba(255,95,115,.55); background:rgba(255,95,115,.06); }
  .certainty-top { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:8px; }
  .certainty-pill { display:inline-flex; align-items:center; gap:7px; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:700; letter-spacing:.01em; }
  .certainty-pill.high { background:rgba(95,227,184,.16); color:var(--green); border:1px solid rgba(95,227,184,.35); }
  .certainty-pill.medium { background:rgb(var(--glow) / .16); color:var(--accent); border:1px solid rgb(var(--glow) / .35); }
  .certainty-pill.low, .certainty-pill.none { background:rgba(255,95,115,.16); color:var(--rose); border:1px solid rgba(255,95,115,.4); }
  .certainty-reason { font-size:13px; color:var(--muted); line-height:1.45; margin-bottom:10px; }
  .certainty-why { margin:8px 0 12px; padding:9px 11px; border-radius:9px; background:rgba(255,95,115,.09); border:1px solid rgba(255,95,115,.3); font-size:12.5px; line-height:1.45; }
  .certainty-why strong { color:var(--rose); display:block; margin-bottom:4px; }
  .action-send-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:12px; }
  .vibe-row { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:10px; padding-top:10px; border-top:1px solid var(--line); }
  .vibe-label { font-size:11.5px; color:var(--muted); margin-right:2px; }
  .vibe-btn { padding:4px 9px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--fg); font-size:11.5px; cursor:pointer; transition:.15s; }
  .vibe-btn:hover { border-color:var(--accent); transform:translateY(-1px); }
  .vibe-btn.active { border-color:var(--accent); background:rgb(var(--glow) / .16); color:#fef3c7; font-weight:600; }
  .vibe-reply { font-size:12px; font-style:italic; color:var(--muted); margin-left:4px; }
  .guided-secondary-toggle { margin-top:10px; }
  .guided-secondary-toggle > summary { cursor:pointer; font-size:12.5px; font-weight:600; color:var(--muted); padding:6px 0; user-select:none; }
  .guided-secondary-toggle > summary:hover { color:var(--fg); }
  .ctx-wrap { position:relative; }
  .ctx-menu { position:absolute; bottom:calc(100% + 6px); left:0; min-width:240px; background:var(--card); border:1px solid var(--line); border-radius:10px; padding:6px; box-shadow:0 8px 24px rgba(0,0,0,.28); z-index:40; display:flex; flex-direction:column; gap:4px; }
  .ctx-item { display:flex; flex-direction:column; align-items:flex-start; gap:2px; width:100%; text-align:left; padding:7px 9px; border-radius:7px; border:0; background:transparent; color:var(--fg); cursor:pointer; font-size:12.5px; }
  .ctx-item:hover { background:var(--soft); }
  .ctx-item small { color:var(--muted); font-size:11px; }
  .ctx-chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; align-items:center; }
  .ctx-chip { display:inline-flex; align-items:center; gap:6px; padding:4px 8px; border-radius:8px; background:var(--side); border:1px solid var(--line); font-size:11.5px; color:var(--fg); }
  .ctx-chip img { width:26px; height:26px; object-fit:cover; border-radius:4px; border:1px solid var(--line); }
  .ctx-chip button { border:0; background:transparent; color:var(--muted); cursor:pointer; padding:0 2px; font-size:13px; line-height:1; }
  .ctx-chip button:hover { color:var(--fg); }
  .img-compat { margin-top:8px; padding:7px 10px; border-radius:8px; font-size:11.5px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; background:var(--side); border:1px solid var(--line); color:var(--muted); }
  .img-compat.warn { border-color:var(--amber, #d97706); color:var(--fg); }
  .composer.drag-over { outline:2px dashed var(--accent); outline-offset:2px; }
  .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
  button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible, summary:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .activity-drawer { background:var(--card); border-bottom:1px solid var(--line); padding:10px 20px; max-height:240px; overflow:auto; }
  .activity-drawer-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; font-size:12px; font-weight:600; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; }
  .activity-item { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; padding:6px 8px; border-radius:8px; background:var(--side); border:1px solid var(--line); margin-bottom:5px; font-size:12px; }
  .activity-item > div:first-child { flex:1; min-width:0; }
  .activity-item .low-fix { flex:none; align-self:center; white-space:nowrap; }
  .activity-when { font-size:11px; }
  .activity-item.persistent { border-left:3px solid var(--accent); }
  .activity-badge { display:inline-flex; align-items:center; justify-content:center; min-width:16px; height:16px; padding:0 4px; border-radius:999px; background:var(--blaze); color:var(--on-blaze); font-size:10px; font-weight:700; margin-left:4px; }
  .member-pulse-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(195px, 1fr)); gap:8px; margin-top:8px; }
  .pulse-card { background:var(--card); border:1px solid var(--line); border-radius:11px; padding:8px 10px; text-align:left; cursor:pointer; transition:.15s; display:flex; flex-direction:column; gap:4px; width:100%; }
  .pulse-card:hover { border-color:var(--accent); }
  .pulse-card.warn { border-color:var(--amber, #d97706); }
  .pulse-card.cooldown { border-color:var(--rose); }
  .pulse-seat-count { font-size:10.5px; font-weight:600; padding:1px 6px; border-radius:999px; background:var(--side); border:1px solid var(--line); color:var(--muted); margin-left:5px; }
  .pulse-swap-btn { margin-top:2px; align-self:flex-start; padding:3px 8px; font-size:11px; border-radius:7px; border:1px solid var(--line); background:var(--side); color:var(--fg); cursor:pointer; }
  .pulse-swap-btn:hover { border-color:var(--accent); color:var(--accent); }
  .rail-search-wrap { padding:4px 8px 6px; }
  .rail-search-wrap input { width:100%; font-size:12px; padding:5px 8px; border-radius:8px; background:var(--card); border:1px solid var(--line); color:var(--fg); }
  .rail-btn.search-hit { border-left:2px solid var(--accent); background:var(--soft); }
  .rail-snippet { font-size:11px; color:var(--muted); line-height:1.35; margin-top:3px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .match-hl { background:rgb(var(--glow) / 0.28); color:var(--fg); border-radius:3px; padding:0 2px; font-weight:600; }
  .match-callout { margin:0 0 14px; padding:11px 12px; border-radius:10px; background:var(--side); border:1px solid var(--accent); font-size:12.5px; }
  .match-callout-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; font-size:11.5px; font-weight:600; color:var(--accent); text-transform:uppercase; letter-spacing:.05em; }
  .match-callout-item { margin-bottom:6px; line-height:1.45; }
  .match-callout-item:last-child { margin-bottom:0; }
  .match-callout-sec { font-weight:600; color:var(--fg); margin-right:5px; }
  .adv-footer { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-top:14px; padding-top:12px; border-top:1px solid var(--line); }
  @keyframes pillFlash { 0% { box-shadow:0 0 0 0 rgba(95,227,184,.7); } 100% { box-shadow:0 0 0 10px rgba(95,227,184,0); } }
  .icon-btn.just-activated { animation:pillFlash .65s ease-out; }
  .prompt-grid { display:flex; flex-direction:column; gap:10px; margin-top:12px; }
  .prompt-card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; gap:6px; }
  .prompt-card-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .prompt-card-body { font-size:12.5px; color:var(--muted); white-space:pre-wrap; max-height:100px; overflow:auto; line-height:1.45; }
  .prompt-card-actions { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:4px; }
  .prompt-tag { font-size:10.5px; padding:2px 7px; border-radius:999px; background:var(--side); border:1px solid var(--line); color:var(--muted); }
  .finding-actions { display:flex; flex-wrap:wrap; gap:5px; margin-top:6px; }
  .finding-act-btn { padding:2px 7px; font-size:11px; border-radius:6px; border:1px solid var(--line); background:var(--side); color:var(--muted); cursor:pointer; }
  .finding-act-btn:hover { border-color:var(--accent); color:var(--fg); }
  .mobile-dock { display:none; }
  @media (max-width: 600px) {
    .mobile-dock { position:sticky; bottom:0; z-index:30; display:flex; align-items:center; justify-content:space-around; gap:8px; padding:8px 12px calc(8px + env(safe-area-inset-bottom, 0px)); background:var(--card); border-top:1px solid var(--line); }
    .mobile-dock button { flex:1; min-height:42px; font-size:13px; justify-content:center; }
    .sticky-review-bar button.primary { min-height:44px; flex:1; }
    .footer { display:none; }
  }
  .pulse-head { display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:12.5px; font-weight:600; color:var(--fg); }
  .pulse-state { font-size:11px; font-weight:500; color:var(--green); }
  .pulse-card.warn .pulse-state { color:var(--amber, #d97706); }
  .pulse-card.cooldown .pulse-state { color:var(--rose); }
  .pulse-track { width:100%; height:6px; border-radius:999px; background:var(--side); overflow:hidden; border:1px solid var(--line); }
  .pulse-fill { height:100%; border-radius:999px; background:var(--blaze); transition:width .35s ease; }
  .pulse-card.warn .pulse-fill { background:var(--amber, #d97706); }
  .pulse-card.cooldown .pulse-fill { background:var(--rose); }
  .pulse-metric { font-size:11.5px; color:var(--fg); display:flex; justify-content:space-between; gap:6px; }
  .pulse-sub { font-size:11px; color:var(--muted); line-height:1.35; }
  body[data-surface="companion"] #memberPulseGrid { display:none !important; }
  @media (max-width: 720px) { .member-pulse-grid { grid-template-columns:1fr; } }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration:0.001ms !important; animation-iteration-count:1 !important; transition-duration:0.001ms !important; }
  }
  @media (max-width: 520px) {
    header.topbar { flex-wrap:wrap; gap:6px; padding:8px 10px; }
    .top-left, .top-right { flex-wrap:wrap; gap:5px; max-width:100%; }
    #modeBadge { max-width:100%; overflow:hidden; text-overflow:ellipsis; }
    .composer-bar { flex-wrap:wrap; gap:6px; }
    .workspace { max-width:100vw; overflow-x:hidden; }
  }
.council-table-wrap{container-type:inline-size}
#councilTableStage{
 display:grid;grid-template-areas:"c1 c1 c1 c1" "c3 tbl tbl c2" "c4 c4 c4 c4";
 grid-template-columns:108px repeat(2,minmax(0,1fr)) 108px;grid-template-rows:auto auto auto;
 gap:16px;position:relative;isolation:isolate;margin:14px auto}
#councilTableStage[data-count="2"]{grid-template-areas:"c1 c1 c1 c1" "tbl tbl tbl tbl" "c2 c2 c2 c2";max-width:640px}
#councilTableStage[data-count="3"]{grid-template-areas:"c1 c1 c1 c1" "c3 tbl tbl c2";grid-template-rows:auto auto}
#councilTableStage[data-count="5"]{grid-template-areas:"c1 c1 c1 c1" "c3 tbl tbl c2" ". c5 c4 ."}
#councilTableStage[data-count="6"]{grid-template-areas:"c6 c1 c1 c5" "c3 tbl tbl c2" "c4 c4 c4 c4"}
#councilTableStage[data-count="7"]{grid-template-areas:"c7 c1 c1 c6" "c3 tbl tbl c2" ". c5 c4 ."}
#councilTableStage .table-slot:has(.vacant){display:none}
.table-chair.occupied{width:124px;min-height:122px;justify-content:center;gap:3px;border-radius:15px;background:linear-gradient(165deg,var(--card),var(--side));box-shadow:0 6px 16px #000f1855}
.table-chair.orchestrator-chair{border-color:var(--blaze);box-shadow:0 0 22px rgb(var(--glow) / .19)}
.chair-crown{font-size:9px;letter-spacing:.06em}
.chair-name{font-size:13px}
.chair-status{font-size:11px}
.table-center-surface{position:relative}
.table-center-surface:before{content:'';position:absolute;inset:-6px;border-radius:22px;border:1px solid rgb(var(--glow) / .27);box-shadow:0 0 38px rgb(var(--glow) / .11);pointer-events:none}
.table-center-surface .composer{border-color:rgb(var(--glow) / .69)}
.table-slot-1,.table-slot-2{align-self:stretch}
.table-slot:is(.table-slot-1,.table-slot-2) .table-chair{min-height:122px}
#councilTableStage:is([data-count="6"],[data-count="7"]) .table-slot-5{transform:translateX(55%)}
#councilTableStage[data-count="6"] .table-slot-4{transform:translateX(55%)}
#councilTableStage[data-count="6"] .table-slot-5,#councilTableStage[data-count="7"] .table-slot-6{transform:translateX(55%)}
#councilTableStage[data-count="6"] .table-slot-4,#councilTableStage[data-count="7"] .table-slot-5{transform:translateX(-55%)}
.intro .mark-hero{overflow:visible}
@container(max-width:680px){
 #councilTableStage[data-count]{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
 #councilTableStage[data-count] .table-slot{width:auto;transform:none}
 #councilTableStage .table-center-surface{order:-1;margin:5px 0 9px}
 #councilTableStage .table-chair.occupied{width:94px;min-height:100px}
}
@media(max-height:740px){
 .intro p:not(.motto){display:none}
 #councilTableStage .table-chair.occupied{min-height:85px;gap:1px}
 #councilTableStage .chair-mascot{height:24px}
}
#councilTableStage[data-count="4"] .table-center-surface:after{
content:"";position:absolute;inset:-16px;pointer-events:none;
background:linear-gradient(var(--blaze),var(--blaze)) top center/1px 10px,
linear-gradient(var(--blaze),var(--blaze)) bottom center/1px 10px,
linear-gradient(var(--blaze),var(--blaze)) left center/10px 1px,
linear-gradient(var(--blaze),var(--blaze)) right center/10px 1px;background-repeat:no-repeat}
#councilTableStage .chair-mascot{width:33px;height:33px}
#councilTableStage .chair-name{font-size:13px}
.intro svg.mark-hero{width:40px;height:34px}
@container(max-width:680px){#councilTableStage .table-center-surface:after{display:none}}
@media(max-height:740px){#councilTableStage .chair-mascot{height:25px}}
#vacantChairs:not([hidden]){display:flex;justify-content:center;flex-wrap:wrap;gap:10px;margin:18px auto 6px}
#vacantChairs .table-slot{display:flex;width:auto}
#vacantChairs .vacant{width:158px;min-height:54px;display:flex;flex-direction:row;justify-content:center;gap:10px;text-align:left;border:1px dashed var(--muted);background:var(--side);border-radius:13px;font-size:12px;color:var(--tint);line-height:1.45}
#vacantChairs b{color:var(--ink);font-size:12px;font-weight:500}
#vacantChairs .add{border-radius:50%;border:1px solid rgb(var(--glow) / .60);font-size:17px;width:26px;text-align:center}
#vacantChairs .vacant:hover,#vacantChairs .vacant:focus-visible{background:var(--card);border-color:var(--blaze)}

.member-picker{color:var(--ink);background:var(--paper);padding:22px 24px;width:min(720px,94vw);box-sizing:border-box;max-height:90dvh;overflow:auto;border:1px solid var(--line);border-radius:18px;box-shadow:0 24px 80px #0009}
.member-picker::backdrop{background:#000f18b3;backdrop-filter:blur(4px)}
.member-picker small{color:var(--tint);letter-spacing:1px}
.member-picker h2{font:26px Georgia;margin:10px 0 18px}
.member-picker button{display:block;text-align:left;background:var(--card);border:1px solid var(--line);color:var(--ink);padding:12px;border-radius:9px;width:100%;margin:6px 0;cursor:pointer}
.member-picker button:hover{border-color:var(--blaze)}
#cancel{color:var(--muted);background:none;text-align:center;border:none}
.member-picker button small{display:block;color:var(--muted);margin-top:3px;letter-spacing:0}
.member-picker .picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:4px 16px;align-items:start}
.member-picker .picks>section:only-child{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));column-gap:16px}
.member-picker .picks>section:only-child>:not(button){grid-column:1/-1}
.member-picker h3{font-size:13.5px;margin:4px 0 2px;color:var(--ink)}
.member-picker section{margin-bottom:8px}
.member-picker section>p,.member-picker .pick-left{font-size:12px;color:var(--muted);margin:0 0 6px}
.member-picker section button{padding:8px 12px;margin:5px 0}
.member-picker .pick-name{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600}
.member-picker [aria-current]{border-color:var(--blaze);background:var(--soft)}
.member-picker .pick-next{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:12px 14px;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:8px}
.member-picker .pick-next p{flex:1 1 100%;margin:0 0 2px;line-height:1.45}
.member-picker :is(.pick-next,.pick-foot,.pick-typed) button{width:auto;margin:0;padding:8px 14px}
.member-picker .pick-next .main{background:var(--blaze);border-color:var(--blaze);color:var(--on-blaze);font-weight:600}
.member-picker .pick-foot{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.member-picker .pick-typed{display:flex;gap:8px;margin-top:6px}
.low-fix{padding:3px 9px;font-size:12px}.member-picker input{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:9px;background:var(--side);color:var(--ink)}.member-picker p{overflow-wrap:anywhere}body[data-surface="companion"] main.workspace{margin-left:0}#vacantChairs .table-slot{transform:none} @container(max-width:530px){#vacantChairs:not([hidden]){gap:5px}#vacantChairs .vacant{width:100%;padding:4px;gap:4px}#vacantChairs .table-slot{flex:1 1 125px}}
.first-run-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 auto 14px;padding:11px 14px;max-width:720px;border-radius:13px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font-size:12.5px;line-height:1.45;box-shadow:0 4px 16px rgba(0,0,0,.12)}
.first-run-banner.hidden{display:none}
.first-run-copy{flex:1 1 280px;min-width:0}
.first-run-copy strong{color:var(--ink);font-weight:600}
.first-run-copy span{color:var(--muted)}
.first-run-actions{display:flex;align-items:center;gap:6px;flex-shrink:0}
.guide-dialog{width:min(660px,94vw);max-height:86dvh;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--ink);box-shadow:0 24px 72px rgba(0,0,0,.45);overflow:hidden}
.guide-dialog::backdrop{background:rgba(0,15,24,.7);backdrop-filter:blur(4px)}
.guide-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 20px 14px;border-bottom:1px solid var(--line);background:var(--side)}
.guide-head h2{margin:0;font-size:17px;font-weight:650;color:var(--ink)}
.guide-head p{margin:3px 0 0;font-size:12.5px;color:var(--muted)}
.guide-tabs{display:flex;gap:6px;padding:10px 20px;border-bottom:1px solid var(--line);background:var(--side);flex-wrap:wrap}
.guide-tab{padding:5px 11px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--muted);font-size:12.5px;font-weight:500;cursor:pointer}
.guide-tab:hover{color:var(--ink);background:var(--panel)}
.guide-tab.active{color:var(--ink);background:var(--panel);border-color:var(--line);font-weight:600}
.guide-body{padding:18px 20px 20px;overflow-y:auto;max-height:calc(86dvh - 165px);font-size:13px;line-height:1.55;color:var(--ink)}
.guide-pane.hidden{display:none}
.guide-step{padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--side);margin-bottom:10px}
.guide-step:last-child{margin-bottom:0}
.guide-step h3{margin:0 0 6px;font-size:13.5px;font-weight:650;color:var(--ink)}
.guide-step ul{margin:0;padding-left:18px;color:var(--muted)}
.guide-step li{margin:4px 0}
.guide-step strong{color:var(--ink)}
.guide-cmd-list{display:flex;flex-direction:column;gap:8px}
.guide-cmd-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--side);flex-wrap:wrap}
.guide-cmd-meta{flex:1 1 260px;min-width:0}
.guide-cmd-code{display:inline-block;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;padding:2px 7px;border-radius:6px;background:var(--panel);border:1px solid var(--line);color:var(--ink);word-break:break-word}
.guide-cmd-desc{margin-top:4px;font-size:12px;color:var(--muted)}
.guide-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 20px;border-top:1px solid var(--line);background:var(--side);flex-wrap:wrap}
.exec-rec-strip{display:flex;flex-direction:column;gap:5px;margin:0 0 10px;padding:11px 13px;border-radius:11px;border:1px solid var(--line);background:var(--side);font-size:12.5px;line-height:1.45;color:var(--ink)}
.exec-rec-strip.hidden{display:none}
.exec-rec-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.exec-rec-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.02em;text-transform:uppercase}
.exec-rec-badge.fast{background:rgba(95,227,184,.16);color:var(--green);border:1px solid rgba(95,227,184,.35)}
.exec-rec-badge.balanced{background:rgba(255,196,77,.16);color:#ffc44d;border:1px solid rgba(255,196,77,.35)}
.exec-rec-badge.flagship{background:rgba(255,95,115,.16);color:var(--rose);border:1px solid rgba(255,95,115,.35)}
body:not(.dark) .exec-rec-badge.fast{color:var(--green)}
body:not(.dark) .exec-rec-badge.balanced{color:var(--amber)}
body:not(.dark) .exec-rec-badge.flagship{color:var(--rose)}
.exec-rec-models{font-weight:600;color:var(--ink);font-size:12.5px}
.exec-rec-plan{font-size:11.5px;color:var(--green);font-weight:500}
.exec-rec-reason{color:var(--muted);font-size:12px}
.exec-rec-supervision{color:var(--muted);font-size:11.5px;opacity:.88}
body:not(.guided) .for-guided,body.guided .for-dev{display:none!important}
.guided-plan-box{margin:12px 0 14px;padding:13px 15px;border-radius:12px;border:1px solid var(--line);background:var(--side);display:flex;flex-direction:column;gap:8px}
.guided-plan-box.hidden{display:none}
.guided-plan-head{font-size:12px;font-weight:650;color:var(--ink);letter-spacing:.01em}
.guided-plan-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--muted)}
.guided-plan-steps li{display:flex;align-items:flex-start;gap:8px;line-height:1.45}
.guided-plan-steps li::before{content:'✓';color:var(--green);font-weight:700;flex-shrink:0;margin-top:1px}
.guided-plan-safety{font-size:12px;color:var(--muted);padding-top:6px;border-top:1px solid var(--line);font-weight:500}
.work-line{font-size:14px;line-height:1.5;color:var(--ink)}
.work-line strong{display:block;font-size:12px;font-weight:600;color:var(--muted)}
.work-problem{color:var(--warn,var(--ink));font-weight:600}
#workBox details{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
#workBox summary{cursor:pointer}
#workBox pre{white-space:pre-wrap;max-height:180px;overflow:auto;margin:6px 0 0}
.guided-blocker-box{padding:11px 13px;border-radius:10px;border:1px solid rgba(255,95,115,.4);background:rgba(255,95,115,.1);color:var(--ink);font-size:12.5px;line-height:1.45}
.guided-blocker-box strong{display:block;color:var(--rose);margin-bottom:3px;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
body:not(.dark) .guided-blocker-box strong{color:var(--rose)}
.guided-auth-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px}
.guided-auth-row.hidden{display:none}
.guided-auth-btn{padding:10px 18px;font-size:13.5px;font-weight:650;border-radius:10px}
.guided-sec-link{font-size:12.5px;color:var(--muted);padding:6px 10px}
.guided-sec-link:hover{color:var(--ink)}
#viewReview.guided-governance .action-send-row,
#viewReview.guided-governance #reviewVibeRow,
#viewReview.guided-governance #convergenceStrip,
#viewReview.guided-governance #participantBreakdown,
#viewReview.guided-governance #provenanceBadge,
#viewReview.guided-governance #sendSelectedBtn,
#viewReview.guided-governance #fixSelectedBtn,
#viewReview.guided-governance #copyReviewBtn{display:none}
@property --orbit-angle{syntax:'<angle>';initial-value:0deg;inherits:false}
@keyframes councilOrbitTrace{from{--orbit-angle:0deg}to{--orbit-angle:360deg}}
body.is-thinking #composerCard,
body.is-thinking #viewReview .verdict-card{position:relative;border-color:rgb(var(--glow) / .35);box-shadow:0 0 28px rgb(var(--glow) / .14)}
body.is-thinking #composerCard::after,
body.is-thinking #viewReview .verdict-card::after{
  content:'';
  position:absolute;
  inset:-2px;
  border-radius:inherit;
  padding:2px;
  background:conic-gradient(from var(--orbit-angle),transparent 0%,transparent 70%,rgb(var(--glow) / .45) 82%,var(--blaze) 91%,var(--tint) 96%,transparent 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  mask-composite:exclude;
  animation:councilOrbitTrace 1.8s linear infinite;
  pointer-events:none;
  z-index:4;
}
.guided-auth-btn.is-busy{opacity:.85;cursor:wait}
.guided-auth-btn.is-busy::before{content:'';display:inline-block;width:10px;height:10px;margin-right:7px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:councilSpin .8s linear infinite;vertical-align:-1px}
@keyframes councilSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){
  body.is-thinking #composerCard::after,
  body.is-thinking #viewReview .verdict-card::after{animation:none;background:rgb(var(--glow) / .55)}
  .guided-auth-btn.is-busy::before{animation:none}
}
.rail-chronicle-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;width:calc(100% - 8px);margin:10px 4px 6px;padding:7px 10px;border-radius:9px;border:1px solid rgb(var(--glow) / .42);background:linear-gradient(135deg,rgb(var(--glow) / .14),rgb(var(--glow) / .05));color:var(--ink);font-size:11.5px;font-weight:650;letter-spacing:.02em;cursor:pointer;text-align:left;transition:border-color .15s,background .15s}
.rail-chronicle-bar:hover{border-color:rgb(var(--glow) / .78);background:linear-gradient(135deg,rgb(var(--glow) / .22),rgb(var(--glow) / .08))}
.rail-chronicle-bar.hidden{display:none}
.rail-chronicle-count{padding:1px 6px;border-radius:999px;background:rgb(var(--glow) / .22);color:var(--tint);font-size:10.5px;font-weight:700}
body:not(.dark) .rail-chronicle-count{color:var(--ink)}
#viewStart.stage{padding-top:10px;padding-bottom:10px}
#viewStart .intro{margin:2px 0 10px}
#viewStart .intro h1{margin:4px 0 2px;font-size:25px}
#viewStart .intro p{margin:0;font-size:12.5px}
#vacantChairs:not([hidden]){margin:12px auto 4px}
#viewStart .meta-row{justify-content:center;gap:14px;text-align:center;margin-top:8px}
#viewStart #expectBox,
#viewStart #availNote{text-align:center}
.session-chronicle{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.session-chronicle-item{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:8px;background:var(--side);border:1px solid transparent;cursor:pointer;text-align:left;width:100%;color:var(--ink);font-size:12px;line-height:1.4}
.session-chronicle-item:hover{border-color:var(--line);background:var(--card)}
.session-chronicle-dot{width:7px;height:7px;border-radius:50%;background:var(--green);margin-top:5px;flex-shrink:0}
.session-chronicle-item.latest .session-chronicle-dot{background:var(--accent)}
.session-brief-rec{padding:8px 10px;border-radius:8px;background:var(--side);border-left:2px solid var(--accent);font-size:12px;color:var(--muted);line-height:1.45}
.session-brief-rec strong{color:var(--ink)}
.session-brief-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.telemetry-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 0;padding:8px 11px;border-radius:10px;border:1px solid var(--line);background:var(--side);font-size:11.5px;color:var(--muted);line-height:1.4}
.telemetry-strip.hidden{display:none}
.telemetry-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;background:var(--panel);border:1px solid var(--line);color:var(--ink);font-weight:600;font-size:11px}
.telemetry-pill.savings{border-color:rgba(95,227,184,.35);color:var(--green);background:rgba(95,227,184,.12)}
body:not(.dark) .telemetry-pill.savings{color:var(--green)}
aside.dev-inspector{position:fixed;inset:0 0 0 auto;width:390px;background:var(--side);border-left:1px solid var(--line);display:flex;flex-direction:column;z-index:22;color:var(--ink)}
aside.dev-inspector.hidden{display:none}
body.dev-inspector-open main.workspace{margin-right:390px}
@media (max-width:1179px){
  aside.dev-inspector{width:min(390px,92vw);box-shadow:-12px 0 40px rgba(0,0,0,.45);z-index:35}
  body.dev-inspector-open main.workspace{margin-right:0}
}
body[data-surface="companion"] aside.dev-inspector{display:none !important}
body[data-surface="companion"].dev-inspector-open main.workspace{margin-right:0}
.dev-insp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line);background:var(--panel)}
.dev-insp-tabs{display:flex;gap:2px;padding:6px 8px 0;border-bottom:1px solid var(--line);background:var(--panel);overflow-x:auto}
.dev-insp-tab{padding:6px 10px;border:1px solid transparent;border-bottom:0;border-radius:7px 7px 0 0;background:transparent;color:var(--muted);font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap}
.dev-insp-tab:hover{color:var(--ink)}
.dev-insp-tab.active{color:var(--ink);background:var(--side);border-color:var(--line);font-weight:600;position:relative;top:1px}
.dev-insp-body{flex:1;overflow-y:auto;padding:12px;font-size:12px;line-height:1.5;display:flex;flex-direction:column;gap:10px}
.dev-insp-pane.hidden{display:none}
.dev-insp-card{padding:10px 11px;border-radius:9px;border:1px solid var(--line);background:var(--panel)}
.dev-insp-pre{margin:6px 0 0;padding:9px;border-radius:8px;background:var(--card);border:1px solid var(--line);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;white-space:pre-wrap;word-break:break-word;max-height:360px;overflow:auto;color:var(--ink)}
.dev-insp-file{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:7px;background:var(--card);border:1px solid var(--line);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;color:var(--ink)}
/* One button for the sidebar. It never moves, so the click that closes it also brings it back. */
#railToggleBtn{position:fixed;top:8px;left:12px;z-index:21;width:34px;height:34px;padding:0;justify-content:center}
.rail-brand{padding-left:44px;margin-top:-6px}
body.rail-closed main.workspace{margin-left:0}
@media (min-width:900px){body.rail-closed aside.rail{display:none}body.rail-closed:not([data-surface="companion"]) .top-left{padding-left:38px}}
@media (max-width:899px){body:not([data-surface="companion"]) .top-left{padding-left:44px}}
.bb-section{padding:10px 12px;margin-bottom:10px;border-radius:10px;border:1px solid var(--line);background:var(--side);-webkit-box-decoration-break:clone;box-decoration-break:clone}
.bb-section>*+*{margin-top:6px}
.bb-section>:not(pre){break-inside:avoid}
.bb-section h4{break-after:avoid;margin:0;font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.bb-delta{padding:9px 11px;border-radius:9px;border:1px solid var(--line);background:var(--panel);display:flex;flex-direction:column;gap:4px}
.bb-delta-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.bb-stance{padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:.03em;text-transform:uppercase}
.bb-stance.revised{background:rgba(95,227,184,.16);color:var(--green);border:1px solid rgba(95,227,184,.35)}
.bb-stance.kept{background:rgba(255,196,77,.16);color:#ffc44d;border:1px solid rgba(255,196,77,.35)}
.bb-stance.other{background:rgba(145,206,217,.16);color:var(--ink);border:1px solid var(--line)}
body:not(.dark) .bb-stance.revised{color:var(--green)}
body:not(.dark) .bb-stance.kept{color:var(--amber)}
.bb-plain{font-size:14px}
.bb-plain h3{margin:0 0 10px;font-size:17px}
.bb-plain h4{margin:14px 0 4px;font-size:14px}
.bb-plain ul{margin:0;padding-left:20px}
.bb-plain li{margin-bottom:4px}
.bb-mind{margin-bottom:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--side);break-inside:avoid}
.bb-mind.changed{border-left:3px solid var(--green)}
/* ONE SCREEN: the app window never scrolls. Each view fills the space between header and footer, and whatever is longer
   than its space becomes pages to turn (see pageArea). The card inside chat apps keeps its own height. */
.review-pages{display:none}
@media screen{
body.one-screen{height:100dvh;min-height:0;overflow:hidden}
.one-screen .app{height:100%;min-height:0;overflow:clip}
.one-screen main.workspace{height:100%;min-height:0;overflow:clip;position:relative}
.one-screen main.workspace>*{flex:none}
.one-screen main.workspace>:is(.stage,#viewReview){flex:1 1 0;min-height:0;display:flex;flex-direction:column}
.one-screen main.workspace>.stage>*{flex:none}
.one-screen #pausedView{justify-content:center;align-items:center;padding-top:0!important}
.one-screen .scroll-more-cue{display:none}
.one-screen .footer{padding:5px 20px}
.one-screen .paged{column-count:1;column-gap:40px;column-fill:auto;overflow:hidden!important;min-height:0;overflow-wrap:anywhere}
.one-screen main.workspace>.stage>.paged,.one-screen #viewReview>.paged,.one-screen .dev-insp-body.paged,.one-screen #railHistory.paged{flex:1 1 0}
.one-screen .paged :is(pre,.deliverable-body,#questionBody,.prompt-card-body){max-height:none!important;overflow:visible!important}
.one-screen .paged :is(.signal-row,.prompt-card,.seat-card,.pulse-card,.rail-btn,.guide-step,.guide-cmd-row,.side-card,.guided-plan-box,.action-send-row,.guided-auth-row,li){break-inside:avoid}
.one-screen .paged :is(h2,h3,.group-head,.kicker){break-after:avoid}
.pager{display:flex;align-items:center;justify-content:center;gap:10px;flex:none;padding:6px 0 2px;font-size:12.5px;color:var(--muted)}
.pager.hidden{display:none}
.pager .btn{padding:4px 12px;font-size:12.5px}
.pager .btn:disabled{opacity:.35;cursor:default}
.rail .pager{padding:2px 0 0;gap:4px;font-size:11.5px}
.rail .pager .btn{padding:2px 8px;font-size:11.5px}

/* Left menu */
.one-screen aside.rail{overflow:clip;padding-bottom:8px}
.one-screen aside.rail>*{flex:none}
.one-screen .rail-spacer{display:none}
.one-screen .rail-brand{padding-bottom:10px}
.one-screen .rail-section{padding:9px 9px 3px}
.one-screen .rail-projects{display:flex;align-items:center;justify-content:space-between;gap:8px}
.one-screen .rail-add{padding:2px 7px;border:0;border-radius:7px;background:transparent;color:var(--accent);font:inherit;font-size:12px;text-transform:none;letter-spacing:0;cursor:pointer}
.one-screen .rail-add:hover{background:var(--soft)}
.one-screen .rail-add:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.one-screen .rail-footer{display:flex;flex-wrap:wrap;gap:2px;margin-top:6px;padding-top:6px}
.one-screen .rail-footer .rail-btn{width:auto;flex:1 1 auto;gap:5px;padding:5px 6px;font-size:11.5px;margin:0;justify-content:center}
.one-screen .rail-footer .rail-btn .ico{width:13px;height:13px}
.one-screen #railUsage{flex:1 0 100%;padding:3px 9px 0!important}
.one-screen #railWorkspaces .rail-btn>span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.one-screen aside.rail:is(.snug-1,.snug-2) :is(.rail-section:not(.rail-projects),#railUsage){display:none}
.one-screen aside.rail:is(.snug-1,.snug-2) .rail-btn{padding-top:4px;padding-bottom:4px}
.one-screen aside.rail *{transition-property:color,background-color,border-color,opacity}
.one-screen aside.rail:is(.snug-1,.snug-2) .teams-bar{margin-top:6px}
.one-screen aside.rail.snug-2 :is(#railGuideBtn,#railModelsBtn){display:none}

/* Cards side by side leave no room for speech bubbles, and what is left of each plan is on the card itself. */
@container(max-width:680px){.one-screen #councilTableStage .table-chair.occupied{width:min(120px,calc((100cqw - 18px)/3))}.one-screen .chair-bubble{display:none}}
.one-screen #viewStart{max-width:1060px}
@container(min-width:681px){.one-screen #councilTableStage{grid-template-columns:124px repeat(2,minmax(0,1fr)) 124px}}
/* Ask: trims itself step by step until everything fits (see fitStart). The face, the model and what is left of the plan always stay. */
.one-screen #viewStart{justify-content:center;position:relative;padding-top:4px;padding-bottom:4px}
.one-screen #viewStart .meta-row{margin-top:4px}
.one-screen #reviewerMetaBtn{display:none}
@media(min-width:900px){.one-screen #railUsage{display:none}}
.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) :is(#vacantChairs .vacant b,#vacantChairs .vacant br){display:none}
.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) #councilTableStage{margin:8px auto;gap:14px}
.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) #vacantChairs:not([hidden]){margin:6px auto 0}
.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) #vacantChairs .vacant{min-height:0;width:auto;padding:4px 14px;border-radius:999px;align-items:center}
/* Too low for the face on top: it goes beside the words, where it costs no height */
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .table-chair.occupied{display:grid;grid-template-columns:38px minmax(0,1fr);gap:0 8px;align-content:center;justify-items:start;min-height:0!important;padding:6px 10px 6px 8px;text-align:left}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .table-chair.occupied>:not(.chair-bubble,.chair-crown,.chair-face){grid-column:2;max-width:100%}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .chair-face{grid-column:1;grid-row:1/span 6;align-self:center;justify-self:center;line-height:0}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) #councilTableStage .chair-mascot{width:36px;height:38px}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .chair-crown{position:absolute;top:0;left:50%;margin:0;transform:translate(-50%,-55%);line-height:1.35}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .table-chair.occupied:has(.chair-crown){padding-top:10px}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .chair-fuel{padding:0;align-items:flex-start}
@container(min-width:681px){.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) #councilTableStage{grid-template-columns:152px repeat(2,minmax(0,1fr)) 152px}.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) #councilTableStage .table-chair.occupied{width:152px}}
@container(max-width:680px){.one-screen #councilTableStage:is([data-count="1"],[data-count="2"]) .table-chair.occupied{width:min(150px,calc((100cqw - 12px)/2))}.one-screen #councilTableStage .chair-name{gap:3px;font-size:12px}.one-screen .chair-pay{padding:0 3px;font-size:9px}.one-screen .chair-pay.credits{padding:0 1px;letter-spacing:-.2px}.one-screen #councilTableStage .chair-name.long{flex-wrap:wrap;gap:0 3px}}
.one-screen #councilTableStage .chair-model.long{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;line-height:1.1;font-size:11px}
@container(min-width:681px){.one-screen .chair-pay.credits{padding:0 2px;letter-spacing:-.2px}.one-screen #councilTableStage .chair-name.long{font-size:11px;letter-spacing:-.3px;gap:3px}.one-screen .chair-name.long .chair-pay{padding:0 3px;font-size:9px}}
@container(max-width:680px){.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .table-chair.occupied{grid-template-columns:24px minmax(0,1fr);gap:1px 6px;padding:5px 7px}.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .chair-face{grid-row:1}.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) #councilTableStage .chair-mascot{width:24px;height:26px}.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .chair-name{align-self:center}.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) .table-chair.occupied>:not(.chair-bubble,.chair-crown,.chair-face,.chair-name){grid-column:1/-1}}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5) :is(.chair-status,.intro svg.mark-hero){display:none}
.one-screen #viewStart:is(.fit-3,.fit-4,.fit-5) :is(.intro,#expectBox){display:none}
/* The motto stays, however small the window is. With little height it shares a row with Review and Ideas. */
.one-screen .motto{margin:0;color:var(--ink);font-size:14px;font-weight:600;line-height:1.35;white-space:nowrap}
.one-screen .mode-row{display:flex;flex-direction:column;align-items:center;gap:8px;flex:none;width:min(720px,calc(100% - 32px));margin:0 auto}
@media(min-width:700px){.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) .mode-row{flex-direction:row;justify-content:space-between}.one-screen #viewStart:is(.fit-1,.fit-2,.fit-3,.fit-4,.fit-5) .ask-modes{margin-right:0}}
.one-screen #viewStart:is(.fit-4,.fit-5) :is(.chair-billing.api,.meta-row,.fuel-word){display:none}
.one-screen #viewStart:is(.fit-4,.fit-5) .chair-fuel{display:grid;grid-template-columns:auto auto minmax(16px,1fr);align-items:center;gap:0 5px;margin-top:0}
.one-screen #viewStart:is(.fit-4,.fit-5) :is(.fuel-row,.fuel-top){display:contents}
.one-screen #viewStart:is(.fit-4,.fit-5) .chair-fuel-lbl{grid-column:1/-1}
.one-screen #viewStart.fit-5>*{zoom:.82}
/* Models and Health open as their own screen instead of below the table */
.one-screen #viewStart:has(#advancedPanel[open])>:not(#advancedPanel),
.one-screen #viewStart:not(:has(#advancedPanel[open])):has(>#memberPulseGrid:not(.hidden))>:not(#memberPulseGrid){display:none!important}
.one-screen #advancedPanel[open]{margin:0;border:0}
.one-screen #advancedPanel[open] .adv-body{position:absolute;inset:4px 20px 8px;margin:0;display:flex;flex-direction:column}
.one-screen #advancedPanel .adv-body>*{flex:none}
.one-screen #advancedPanel #modelsPages{flex:1 1 0}

/* Review: one tab at a time */
.one-screen .review-pages{display:flex;flex-wrap:wrap;gap:4px;width:100%;max-width:880px;margin:0 auto;padding:6px 20px 0;flex:none}
.one-screen .review-pages .btn{padding:5px 12px;font-size:12.5px;border-color:transparent;background:transparent;color:var(--muted)}
.one-screen .review-pages .btn[aria-selected="true"]{background:var(--card);border-color:var(--line);color:var(--ink);font-weight:600}
.one-screen #viewReview>.stage{padding-top:8px;padding-bottom:0!important}
.one-screen #viewReview .verdict-card{margin-bottom:0;padding:14px 18px}
.one-screen #viewReview .sticky-review-bar{position:static;flex:none}
.one-screen #viewReview .verdict-card>div:has(>#toggleDetailsBtn){display:none!important}
.one-screen #viewReview :is(#guidedSecondarySummary,#rawSeatsSummary){display:none}
.one-screen #missedMembers{display:grid;gap:5px;margin-bottom:10px}
.one-screen #missedMembers:empty{display:none}
.one-screen #missedMembers>div{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px}
.one-screen .missed-why{padding:0;font-size:12.5px;color:var(--rose);background:none;border:0;text-align:left}
.one-screen .fix-btn{padding:4px 11px;font-size:12px;border-color:var(--rose);font-weight:600}
.one-screen .dev-insp-tabs{overflow:visible;flex-wrap:wrap}
.one-screen #viewReview:not([data-page="decision"]) :is(#reviewMatchCallout,#reviewQuestion),
.one-screen #viewReview:not([data-page="decision"]):not([data-page="prompt"]) #certaintyHero,
.one-screen #viewReview[data-page="prompt"] #certaintyHero>:not(#deliverableBox),
.one-screen #viewReview[data-page="decision"] #deliverableBox,
.one-screen #viewReview:not([data-page="views"]) #guidedSecondaryDetails,
.one-screen #viewReview:not([data-page="about"]) :is(#convergenceStrip,#participantBreakdown,#provenanceBadge,#devMetaPanel),
.one-screen #viewReview:not([data-page="findings"]) :is(#reviewCatchesWrap,#reviewConflictsWrap,#reviewAgreeWrap),
.one-screen #viewReview:not([data-page="raw"]) #rawSeatsPanel,
.one-screen #viewReview:is([data-page="findings"],[data-page="raw"]) .verdict-card,
.one-screen #viewReview:not([data-page="findings"]):not([data-page="raw"]) #reviewFullDetails{display:none!important}

/* Ways to start, in the question box. Its height never changes, so nothing jumps while someone types */
  .start-line{display:none}
.one-screen .check-kinds{justify-self:start;width:max-content;max-width:100%;margin:0 0 12px}
.one-screen .start-line{display:flex;grid-column:1;align-items:center;gap:6px 10px;height:28px;margin:4px 0 6px;min-width:0;color:var(--muted);font-size:13px;line-height:1.3}
.one-screen .start-line.hidden{display:none}
.one-screen .start-line.quiet{visibility:hidden}
.one-screen .start-line>span{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.one-screen .start-line>span:empty{display:none}
.one-screen .start-do{display:flex;flex:none;gap:6px}
.one-screen .start-do button{padding:4px 12px;border:1px solid var(--line);border-radius:var(--r-pill,999px);background:none;color:var(--ink);font:inherit;font-size:12.5px;white-space:nowrap;cursor:pointer}
.one-screen .start-do button:is(:hover,:focus-visible){border-color:var(--accent);background:var(--side)}
/* Setting the table */
.one-screen .work-start{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px;width:min(720px,100%);min-height:50px;box-sizing:border-box;margin:2px auto 8px;padding:7px 9px 7px 16px;border:1px solid var(--line);border-radius:13px;background:var(--card)}
.one-screen .work-start.hidden{display:none}
.one-screen .work-start.quiet{visibility:hidden}
.one-screen .work-words{flex:1 1 200px;min-width:0;font-size:13.5px;line-height:1.35}
.one-screen .work-words strong{display:block;font-weight:650}
.one-screen .work-words span{display:block;overflow:hidden;color:var(--muted);font-size:12px;text-overflow:ellipsis;white-space:nowrap}
.one-screen .work-do{display:flex;flex:none;gap:6px}
.one-screen .work-do .btn{padding:6px 14px;font-size:13px;white-space:nowrap}
.one-screen #viewStart:is(.fit-2,.fit-3,.fit-4,.fit-5):has(>.work-start:not(.hidden,.quiet)) .intro{display:none}

/* Ideas */
/* In the corner of the box, so the buttons below never move over for it. */
.one-screen #composerCard{position:relative}
.one-screen #clearDraftBtn{position:absolute;top:7px;right:9px;padding:2px 8px;font-size:12px}
.one-screen #composerCard:has(#clearDraftBtn:not(.hidden)) #northStar{padding-right:62px}
/* Only the members who work on this question stay in sight. The rest keep their place. */
.one-screen .table-slot{transition:opacity .2s}
.one-screen .table-slot.resting{opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s .2s}
.one-screen #councilTableStage.few .table-center-surface:after{background:linear-gradient(var(--blaze),var(--blaze)) top center/1px 10px no-repeat}
.one-screen #councilTableStage.few.without-lead .table-center-surface:after{display:none}
.one-screen .how-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:7px}
.one-screen .how-list .btn{justify-content:flex-start;padding:8px 12px;text-align:left;white-space:normal}
.one-screen .how-to p strong,.one-screen .tour-card strong{color:var(--accent);font-weight:650}
.one-screen .how-to footer{margin-top:18px}
.one-screen dialog.tour{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;color:var(--ink);overflow:hidden}
.one-screen dialog.tour::backdrop{background:transparent}
.one-screen .tour-spot{position:absolute;border:2px solid var(--blaze);border-radius:16px;box-shadow:0 0 0 200vmax rgba(0,0,0,.62);pointer-events:none;transition:left .25s,top .25s,width .25s,height .25s}
.one-screen .tour.no-spot .tour-spot{border:0}
.one-screen .tour-card{position:absolute;box-sizing:border-box;width:min(400px,calc(100vw - 16px));padding:18px 20px;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:0 18px 50px rgba(0,0,0,.4)}
.one-screen .tour-card{display:flex;flex-direction:column;max-height:calc(100dvh - 16px);overflow:auto}
.one-screen .tour-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.one-screen .tour-card .tour-say{min-height:0;overflow:auto;overscroll-behavior:contain}
.one-screen .tour-card .tour-exit{padding:6px 10px;font-size:13px;color:var(--ink);border:1px solid var(--line)}
.one-screen .tour-card h2{margin:2px 0 8px;font-size:19px}
.one-screen .tour-card small{color:var(--muted);font-size:12px}
.one-screen .tour-card p{margin:7px 0;line-height:1.45}
.one-screen .tour-card footer{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:14px}
.one-screen .tour-card footer .ghost{margin-right:auto}
.one-screen .tour-example{margin:0 0 10px;padding:10px 13px;border-radius:12px;background:var(--side);font-size:13.5px}
.one-screen .tour-example>span{color:var(--muted);font-size:11.5px;font-weight:600}
.one-screen .tour-example b{display:block;color:var(--accent)}
.one-screen .ask-modes{display:flex;justify-content:center;gap:4px;width:max-content;margin:2px auto 6px;padding:3px;border:1px solid var(--line);border-radius:999px;background:var(--card)}
.one-screen .ask-modes .btn{padding:4px 18px;border-color:transparent;border-radius:999px;background:transparent;color:var(--muted);font-weight:600}
.one-screen .ask-modes .btn[aria-pressed="true"]{background:var(--blaze);color:var(--on-blaze)}
.one-screen #viewStart.ideas-mode :is(.ctx-wrap,#depthSelect,#craftPromptBtn,#trackSessionBtn,#diffManifestChip,#contextChipsBar,#imageCompatNotice,#resumeInline),
.one-screen #viewStart.ideas-mode>:is(#followUpPill,#priorContext,#workStart,#firstRunBanner,#expectBox,#availNote){display:none!important}
.one-screen .idea-cast:not(.hidden){display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 10px;margin:6px auto 0;padding:0 16px;font-size:13px;text-align:center}
.one-screen .idea-cast.problem{color:var(--rose)}
.one-screen .idea-cast .btn{padding:3px 10px;font-size:12px}
.one-screen #viewIdeas{width:100%;max-width:1120px;margin:0 auto}
.one-screen .ideas-head h2{margin:2px 0 8px;font-size:19px;font-weight:600;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.one-screen #ideasMissed{color:var(--rose);font-size:12.5px;margin-bottom:6px}
.one-screen #ideasMissed:empty{display:none}
.one-screen .idea-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;break-inside:avoid;margin-bottom:14px}
.one-screen .idea-card{display:flex;flex-direction:column;gap:8px;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--card);font-size:13.5px;line-height:1.5;break-inside:avoid}
.one-screen .idea-card.saved{border-color:var(--accent)}
.one-screen .idea-card :is(h3,p){margin:0}
.one-screen .idea-card h3{font-size:17px;line-height:1.3}
.one-screen .idea-card .by{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted)}
.one-screen .idea-card .by b{color:var(--accent)}
.one-screen .idea-card small{display:block;font-size:11.5px;font-weight:600;color:var(--muted)}
.one-screen .idea-card .pick{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}
.one-screen #ideasNext:not(.hidden){display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:0 0 8px;font-size:13.5px;color:var(--muted)}
.one-screen #ideasNext .btn{padding:3px 10px;font-size:12px}
.one-screen #ideaPages.snug .idea-card{gap:5px;padding:11px 13px;font-size:12.5px;line-height:1.4}
.one-screen #ideaPages.snug .idea-card h3{font-size:15px}
.one-screen #ideaPages.stacked .idea-row{display:block;break-inside:auto;margin:0}
.one-screen #ideaPages.stacked .idea-card{display:grid;grid-template-columns:1fr auto;gap:6px 10px;padding:12px 14px;margin-bottom:12px}
.one-screen #ideaPages.stacked .idea-card>:not(.by,.pick){grid-column:1/-1}
.one-screen #ideaPages.stacked .idea-card .by{justify-content:flex-start;flex-wrap:wrap;gap:0 10px;align-self:center}
.one-screen #ideaPages.stacked .idea-card .pick{grid-area:1/2;margin:0;align-self:center}
.one-screen.guided #ideaPages.stacked .idea-card .pick{grid-area:auto;grid-column:1/-1}
@media (min-width:900px) and (max-width:1440px){.one-screen header.topbar{padding-left:14px;padding-right:14px}.dev-inspector-open.one-screen #repoSelect{max-width:104px!important}.dev-inspector-open.one-screen .icon-btn{min-width:29px;padding:0 5px}}
.one-screen .top-right{margin-left:auto}
.one-screen .app-pill{margin-right:8px;padding:5px 13px;border-radius:999px;background:var(--blaze);color:var(--on-blaze);font-size:12.5px;font-weight:650;line-height:1.35;text-decoration:none;white-space:nowrap}
.one-screen .app-pill:hover{background:var(--blaze-hover)}
.one-screen #appRow .btn{text-decoration:none}
@media (max-width:500px){
.one-screen .icon-btn{min-width:24px;padding:0 3px}
.one-screen .top-right{gap:4px 1px}.one-screen .top-right .segmented button{padding-left:7px;padding-right:7px}
.one-screen #modeBadge::after{right:auto;left:0}
.one-screen .top-right>.segmented{margin-right:2px}
.one-screen .work-start{padding:7px 10px}
.one-screen .work-do{flex:1 1 100%}
.one-screen .work-do .btn{flex:1 1 auto;padding:6px 4px;font-size:12px}
  /* On a phone the menu uses the whole width. */
  .one-screen .prefs-wrap{position:static}
  .one-screen .prefs-menu{left:10px;right:10px;width:auto}
}
/* Drop-down lists in the picked colors, where the browser allows it. Elsewhere the browser draws its own list. */
@supports (appearance:base-select){
.one-screen select,.one-screen select::picker(select){appearance:base-select}
.one-screen select{display:inline-block;position:relative;min-height:0;min-width:0;padding-right:25px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.one-screen select::picker-icon{position:absolute;inset:0 0 0 auto;width:27px;content:'';background:linear-gradient(45deg,transparent calc(50% - .8px),var(--muted) 0 calc(50% + .8px),transparent 0) 10px 50%/5px 5px no-repeat,linear-gradient(-45deg,transparent calc(50% - .8px),var(--muted) 0 calc(50% + .8px),transparent 0) 15px 50%/5px 5px no-repeat,linear-gradient(to right,transparent,var(--list-back,var(--card)) 7px)}
.one-screen #depthSelect{--list-back:transparent}
.one-screen select:open::picker-icon{transform:scaleY(-1)}
.one-screen select::picker(select){margin-block:5px;padding:5px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);box-shadow:var(--shadow)}
.one-screen option{min-height:0;gap:8px;padding:7px 12px 7px 8px;border-radius:8px;font-size:13px;font-weight:500;color:var(--ink)}
.one-screen option:is(:hover,:focus){outline:none;background:var(--blaze);color:var(--on-blaze)}
.one-screen select:has(option:hover) option:focus:not(:hover){background:none;color:var(--ink)}
.one-screen option:checked{font-weight:700}
.one-screen:has(select:open) .chair-bubble{visibility:hidden}
.one-screen option:disabled{background:none;color:var(--muted)}
}
/* The styles in Settings: each shows its own colors */
.one-screen .appearance-row{display:none}
@media (min-width:501px){.one-screen .prefs-menu{width:372px}}
.one-screen .style-row{display:grid;gap:7px;font-size:12.5px}
.one-screen .style-list{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:4px 0}
.one-screen .style-pick{grid-column:span 5}
.one-screen .style-pick:nth-child(-n+5){grid-column:span 4}
.one-screen .style-pick:nth-child(-n+5) .style-colors i{display:none}
.one-screen .style-pick{display:grid;gap:4px;padding:5px;border:1px solid transparent;border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:11px;text-align:center;cursor:pointer}
.one-screen .style-pick:hover{background:var(--side)}
.one-screen .style-pick[aria-pressed="true"]{border-color:var(--accent);background:var(--side);font-weight:700}
.one-screen .style-colors{display:flex;height:34px;border:1px solid var(--line);border-radius:7px;overflow:hidden}
.one-screen .style-colors i{flex:1}
.one-screen .style-colors i:first-child{flex:1.6}
${styleCss()}
.one-screen[data-style] aside.rail{color:var(--ink)}
.one-screen[data-style] .rail-chronicle-count{background:var(--card);color:var(--ink)}
.one-screen .rail-search-wrap input::placeholder{color:var(--muted);opacity:1}
.one-screen[data-style]:not(.dark) .chair-fuel-bar{background:color-mix(in srgb,var(--line) 45%,var(--card))}
.one-screen .ideas-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:8px 0}

/* Other screens */
.one-screen #directBody{flex:1 1 0!important;min-height:90px;resize:none}
.one-screen #directConstraints{max-height:84px}
.one-screen.guided #directConstraints{align-items:flex-start}
.one-screen #whereWereWeCard{max-height:40%}
.one-screen #activityDrawer{position:absolute;top:92px;right:16px;z-index:15;width:min(440px,calc(100% - 32px));border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);max-height:none;overflow:visible}
.one-screen #activityLogList{max-height:min(380px,calc(100dvh - 230px))}
.one-screen dialog{max-height:calc(100dvh - 24px);overflow:hidden}
.one-screen dialog.guide-dialog[open]{display:flex;flex-direction:column;height:min(700px,calc(100dvh - 24px));max-height:none}
.one-screen .guide-dialog>*{flex:none}
.one-screen .guide-body.paged{flex:1 1 0;max-height:none}
.one-screen :is(#promptLibraryList,#shiplistContent).paged{display:block}
.one-screen :is(#promptLibraryList,#shiplistContent)>*{margin-bottom:12px}
.one-screen #promptLibraryList .prompt-card-body{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden!important}
.one-screen .guide-body.paged:not([hidden]):not(.hidden){display:block}
.one-screen .context-check>div:first-of-type:not(.paged){max-height:none;overflow:visible}
.one-screen .context-check>.paged{max-height:26vh}
/* A pop-up taller than the window tightens up, then uses the width, then shrinks a little (see fitDialogs) */
.one-screen dialog:is(.tight-1,.tight-2,.tight-3){padding:14px 18px}
.one-screen dialog:is(.tight-1,.tight-2,.tight-3) :is(h2,h3,p){margin-top:4px;margin-bottom:6px}
.one-screen .context-check:is(.tight-1,.tight-2,.tight-3)>div{margin:8px 0}
.one-screen .member-picker:is(.tight-1,.tight-2,.tight-3) section button{padding:5px 10px;margin:4px 0}
.one-screen .member-picker:is(.tight-2,.tight-3) .picks{grid-template-columns:1fr 1fr;gap:2px 8px}
.one-screen .member-picker:is(.tight-2,.tight-3) button small{font-size:11px;margin-top:1px}
.one-screen .context-check:is(.tight-2,.tight-3){width:min(640px,94vw)}
.one-screen dialog.tight-3{zoom:.8;max-height:calc((100dvh - 24px)/.8)}
.one-screen .guide-dialog .pager{border-top:1px solid var(--line);padding:7px 0}
.one-screen .dev-insp-body{display:block}
.one-screen .dev-insp-body .dev-insp-card{margin-bottom:10px}
.one-screen .dev-inspector .pager{border-top:1px solid var(--line);padding:6px 0}
${LEAD_CSS}
${CONNECT_CSS}
.one-screen .to-connect #appPill{display:none}
${POLISH_SCALE_CSS}
${ORBS_TABLE_CSS}}
${spaceCss()}
${classicCss()}
${orbitCss}

</style>
</head>
<body class="dark" data-surface="${surface}">
<!-- Inline SVG Symbol: 3 intersecting rings with exact 3-fold symmetry around (40,38) -->
<svg style="display:none" aria-hidden="true">
  <defs>
    <symbol id="mark" viewBox="0 0 80 74">
      <g fill="none" stroke="currentColor" stroke-width="2">
        <g id="loop">
          <ellipse cx="40" cy="23" rx="18" ry="21"/>
          <ellipse cx="40" cy="23" rx="12.5" ry="15.5" opacity=".6"/>
        </g>
        <use href="#loop" transform="rotate(120 40 38)"/>
        <use href="#loop" transform="rotate(240 40 38)"/>
      </g>
      <circle cx="40" cy="38" r="3.4" fill="currentColor"/>
    </symbol>
  </defs>
</svg>
<div id="srAnnouncer" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>

<div class="app">
  <button id="railToggleBtn" type="button" class="btn ghost" aria-controls="rail" aria-expanded="true" aria-label="Close sidebar" title="Close sidebar">
    <svg class="ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>
  </button>
  <div id="railBackdrop" class="rail-backdrop"></div>

  <!-- PERSISTENT LEFT RAIL (desktop >= 900px) / SLIDE-OVER DRAWER (narrow sidebar < 900px) -->
  <aside id="rail" class="rail" aria-label="Council navigation">
    <div class="rail-brand">
      <svg aria-hidden="true"><use href="#mark"/></svg>
      <span>Council</span>
    </div>

    <button id="railNewBtn" class="rail-btn active">
      <svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
      <span>New review</span>
      <kbd>Alt N</kbd>
    </button>
    ${LEAD_HTML.work}
    <button id="railPromptsBtn" class="rail-btn">
      <svg class="ico" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
      <span>Prompt Library</span>
      <kbd id="railPromptCount">0</kbd>
    </button>
    <button id="railShiplistBtn" class="rail-btn">
      <svg class="ico" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
      <span>Shiplist &amp; Ideas</span>
    </button>
    ${LEAD_HTML.railNeeded}

    <div class="rail-section">Table teams</div>
    <div id="tableTeamsBar" class="teams-bar" style="padding:2px 4px 6px;"></div>

    <div class="rail-section rail-projects"><span>Workspaces</span><button id="addFolderBtn" type="button" class="rail-add hidden">+ Add folder</button></div>
    <div id="railWorkspaces"></div>

    <button id="sessionBriefBar" type="button" class="rail-chronicle-bar" title="Open chronological summary of your session, where you left off, and Chief of Staff audit">
      <span style="display:flex;align-items:center;gap:6px;min-width:0;">
        <span class="session-chronicle-dot" style="margin-top:0;background:var(--accent);"></span>
        <span>Session Chronicle</span>
      </span>
      <span id="sessionBriefCount" class="rail-chronicle-count">0</span>
    </button>
    <div class="rail-search-wrap">
      <input id="railSearchInput" type="search" placeholder="Search reviews… (Ctrl+K)" aria-label="Search recent reviews" />
    </div>
    <div id="railHistory"></div>

    <div class="rail-spacer"></div>
    <div class="rail-footer">
      <button id="railGuideBtn" class="rail-btn">
        <svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
        <span>Quick Guide</span>
      </button>
      <button id="railModelsBtn" class="rail-btn">
        <svg class="ico" viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>
        <span>Models &amp; Seats</span>
      </button>
      <button id="railThemeBtn" class="rail-btn">
        <svg class="ico" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        <span id="railThemeLabel">Light theme</span>
      </button>
      <div id="railUsage" class="sub" style="padding:8px 9px 2px;font-size:11px;">${esc(formatUsageOneLiner(state.usage))}</div>
    </div>
  </aside>

  <!-- MAIN WORKSPACE -->
  <main class="workspace">
    <!-- 1. UNDERSTATED SINGLE HEADER -->
    <header class="topbar">
      <div class="top-left">
        <div class="segmented" role="tablist" aria-label="Workspace scope">
          <button id="scopeRepoBtn" class="seg-btn ${scope === 'repo' ? 'active' : ''}" data-scope="repo">Repo</button>
          <button id="scopeGeneralBtn" class="seg-btn ${scope === 'general' ? 'active' : ''}" data-scope="general">General</button>
        </div>
        <div id="repoSelectorWrap" style="display:${scope === 'repo' ? 'flex' : 'none'};gap:5px;align-items:center;">
          <select id="repoSelect" aria-label="Repository selector" style="max-width:170px;"></select>
          <input id="customRepoInput" type="text" placeholder="Repo path..." style="display:none;max-width:160px;" />
        </div>
        <span id="headerRepo" class="sub" style="display:none;">${esc(repoName)} (${esc(branch)})</span>
        <span id="generalPill" class="sub" style="display:${scope === 'general' ? 'inline' : 'none'};">General</span>
      </div>

      <div class="top-right">
        <a id="appPill" class="app-pill hidden" download>Download app</a>
        <button id="connectPill" type="button" class="app-pill hidden">Connect your apps</button>
        <div class="segmented" role="tablist" aria-label="View mode">
          <button id="tonePlainBtn" class="seg-btn ${detailLevel === 'plain' ? 'active' : ''}" data-tone="plain" title="Plain language outcome, why it matters, and one next action">Guided</button>
          <button id="toneTechBtn" class="seg-btn ${detailLevel === 'technical' ? 'active' : ''}" data-tone="technical" title="Paths, lines, evidence, dissent, and cost up front">Developer</button>
        </div>
        <button id="modeBadge" type="button" class="icon-btn${paused ? ' paused' : ''}">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>
          <span id="modeBadgeText"></span><span id="configuredRoster"></span>
        </button>
        <button id="healthTogglePill" type="button" class="icon-btn health-btn" aria-expanded="false">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          <span id="healthPillLabel"></span>
        </button>
        <button id="calmModeToggleBtn" type="button" class="icon-btn calm-btn">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path class="slash" d="M3 3l18 18"/></svg>
        </button>
        <button id="activityBtn" type="button" class="icon-btn" aria-label="Activity log" data-tip="Activity log" aria-expanded="false">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
          <span id="activityBadge" class="activity-badge hidden">0</span>
        </button>
        <button id="guideBtn" type="button" class="icon-btn" aria-label="Quick start guide" data-tip="Quick start guide">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
        </button>
        <button id="devInspectorToggleBtn" class="icon-btn hidden" aria-label="Developer Inspector" data-tip="Developer Inspector">
          <svg class="ico" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></svg>
        </button>
        <div class="prefs-wrap">
          <button id="prefsBtn" class="icon-btn" aria-label="Preferences" data-tip="Preferences">
            <svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
          <div id="prefsMenu" class="prefs-menu hidden" role="menu">
            <div class="prefs-row">
              <span>Layout</span>
              <div class="segmented" role="group" aria-label="Council layout">
                <button id="layoutInlineBtn" class="seg-btn ${layoutMode === 'inline' ? 'active' : ''}" data-layout="inline" title="Stay inline in chat (default)">Inline</button>
                <button id="layoutSidebarBtn" class="seg-btn ${layoutMode === 'sidebar' ? 'active' : ''}" data-layout="sidebar" title="Open in the IDE side pane">Sidebar</button>
                <button id="layoutFullscreenBtn" class="seg-btn ${layoutMode === 'fullscreen' ? 'active' : ''}" data-layout="fullscreen" title="Full-screen Council view">Full</button>
              </div>
            </div>
            <div class="style-row">
              <span id="styleLabel">Colors</span>
              <div class="style-list" role="group" aria-labelledby="styleLabel">${styleButtons()}</div>
              ${orbitControls}
            </div>
            <div class="prefs-row appearance-row">
              <span>Appearance</span>
              <button id="themeBtn" class="btn" style="padding:3px 9px;font-size:11.5px;">Light theme</button>
            </div>
            <div class="prefs-row">
              <span>Output view</span>
              <button id="toggleProseBtn" class="btn" style="padding:3px 9px;font-size:11.5px;">Prose</button>
            </div>
            <div id="connectRow" class="prefs-row hidden">
              <span>Your AI apps</span>
              <button id="connectBtn" type="button" class="btn" style="padding:3px 10px;font-size:11.5px;">Connect</button>
            </div>
            <div id="appRow" class="prefs-row hidden">
              <span>Desktop app</span>
              <a class="btn" style="padding:3px 10px;font-size:11.5px;" download>Download app</a>
            </div>
            <div class="prefs-divider"></div>
            <div class="prefs-row">
              <span>Refresh / Restart <kbd style="font-size:10px;border:1px solid var(--line);border-radius:4px;padding:1px 4px;color:var(--muted);">Alt R</kbd></span>
              <button id="restartCouncilBtn" class="btn" style="padding:3px 10px;font-size:11.5px;">Restart</button>
            </div>
            <div class="prefs-row">
              <span>Council status <kbd style="font-size:10px;border:1px solid var(--line);border-radius:4px;padding:1px 4px;color:var(--muted);">Alt P</kbd></span>
              <button id="togglePause" class="btn" style="padding:3px 10px;font-size:11.5px;">${paused ? 'Turn On' : 'Pause'}</button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- LIVE ACTIVITY BAR -->
    <div id="activityBar" class="activity-bar hidden">
      <span class="pulse-dot"></span>
      <span id="activityText">Consulting Council...</span>
    </div>

    <!-- QUICK VIEW TABS + PERIPHERAL TABLE UTILITIES (keeps center stage 100% uncluttered) -->
    <div class="subbar">
      <div id="navTabs" class="nav-tabs hidden" style="padding:0;border:0;margin:0;">
        <button class="nav-tab" data-view="start">Ask</button>
        <button class="nav-tab" data-view="review" id="tabReview">Review</button>
        <button class="nav-tab hidden" data-view="ideas" id="tabIdeas">Ideas</button>
        <button class="nav-tab" data-view="direct" id="tabDirect">Create directive</button>
        <button class="nav-tab" data-view="ship" id="tabShip">Verify</button>
      </div>
      <span id="councilTableTitle" class="hidden">The Council Table</span>
      <span id="councilTableSub" class="sub"></span>
    </div>

    <!-- QUIET LATE-RESULT NOTIFICATION (never takes over current view or draft) -->
    <div id="lateReviewNotice" class="late-notice hidden" role="status" aria-live="polite">
      <span id="lateReviewText">Review finished.</span>
      <div class="late-notice-actions">
        <button id="openLateReviewBtn" class="btn primary" style="padding:4px 10px;font-size:12px;">Open review</button>
        <button id="dismissLateReviewBtn" class="btn ghost" style="padding:2px 6px;" aria-label="Dismiss notification">×</button>
      </div>
    </div>

    <!-- PERSISTENT TRUTHFUL TRACKING STATUS STRIP -->
    <div id="trackingStatusStrip" class="tracking-strip hidden"></div>

    <!-- PERSISTENT DEDUPLICATED ACTIVITY FEED -->
    <section id="activityDrawer" class="activity-drawer hidden" role="region" aria-label="Activity log">
      <div class="activity-drawer-head">
        <span>Activity</span>
        <button id="clearActivityBtn" class="btn ghost" style="padding:2px 7px;font-size:11px;">Clear</button>
      </div>
      <div id="activityLogList"></div>
    </section>

    <!-- PAUSED / SOLO MODE VIEW -->
    <div id="pausedView" class="stage hidden" style="text-align:center;padding-top:64px;">
      <svg class="mark-hero" style="width:52px;height:44px;color:var(--muted);opacity:.6;" aria-hidden="true"><use href="#mark"/></svg>
      <h2 style="margin:12px 0 6px;font-weight:600;">Council is Off</h2>
      <p class="sub" style="max-width:340px;margin:0 auto 18px;">Your normal AI workflow runs solo with zero interruptions. Turn Council back on anytime you want a second opinion.</p>
      <button id="wakeCouncilBtn" class="btn primary">Turn Council On</button>
    </div>

    <!-- PROSE VIEW -->
    <div id="proseView" class="stage hidden">
      <div class="group-head">
        <span>Plain Markdown Prose</span>
        <button id="copyProseBtn" class="btn" style="padding:4px 9px;font-size:12px;">Copy Markdown</button>
      </div>
      <pre id="proseBody" style="margin:0;padding:14px;border-radius:10px;background:var(--card);border:1px solid var(--line);font-size:12.5px;white-space:pre-wrap;word-break:break-word;max-height:60vh;overflow:auto;"></pre>
    </div>

    <!-- VIEW 1: CALM OPENING COMPOSER -->
    <div id="viewStart" class="stage">
      <button id="scrollMoreCue" type="button" class="scroll-more-cue hidden" aria-label="Scroll down for more">↓ More below</button>
      <div id="driftSection" style="display:${driftAlerts.length > 0 ? 'block' : 'none'};">
        <div id="driftBox" class="drift"></div>
      </div>

      <div class="intro">
        <svg class="mark-hero" aria-hidden="true"><use href="#mark"/></svg>
        <h1>What should we review?</h1>
        <p class="motto">One invocation. Multiple minds. One direction.</p>
      </div>
      <div id="askModes" class="ask-modes hidden" role="group" aria-label="What do you need?">
        <button type="button" class="btn" data-ask-mode="review" aria-pressed="true">Review</button>
        <button type="button" class="btn" data-ask-mode="ideas" aria-pressed="false">Ideas</button>
      </div>

      <!-- SETTING THE TABLE: who can answer, and what to do about it. Ways to start are in the question box (startLine) -->
      <div id="workStart" class="work-start hidden" role="group" aria-label="Your table">
        <div class="work-words"><strong></strong><span></span></div>
        <div class="work-do"></div>
      </div>

      <div id="firstRunBanner" class="first-run-banner hidden" role="region" aria-label="Getting started with Council">
        <div class="first-run-copy">
          <strong>First time in Council?</strong>
          <span>Ask one question, get blind answers from multiple AI models, and see where they agree or clash.</span>
        </div>
        <div class="first-run-actions">
          <button id="firstRunGuideBtn" type="button" class="btn" style="padding:4px 10px;font-size:12px;">30-sec guide</button>
          <button id="firstRunExampleBtn" type="button" class="btn primary" style="padding:4px 10px;font-size:12px;">Try an example</button>
          <button id="dismissFirstRunBtn" type="button" class="btn ghost" style="padding:3px 7px;font-size:14px;" aria-label="Dismiss getting started banner" title="Dismiss">×</button>
        </div>
      </div>

      <!-- EMBEDDED COMPANION SIDEBAR OVERVIEW (complements host chat without duplicating standalone app) -->
      <div id="companionOverview" class="companion-card companion-only">
        <div class="companion-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>Council Companion</strong>
            <span id="companionLivePill" class="companion-live-pill"><span class="companion-live-dot"></span><span id="companionLiveLabel">Ready · listening</span></span>
          </div>
          <button id="toggleCompanionComposerBtn" class="btn ghost" style="padding:3px 8px;font-size:11.5px;">Quick ask</button>
        </div>
        <div id="companionStatusText" class="sub" style="font-size:11.5px;">Ready alongside your conversation.</div>
        <details class="companion-recent-toggle">
          <summary>Recent reviews</summary>
          <div id="companionRecent" class="companion-recent"></div>
        </details>
      </div>

      <!-- LIVE 3-RING CONVERGENCE CHAMBER (stays visible with Open Review button on completion!) -->
      <div id="chamberCard" class="chamber hidden">
        <svg class="chamber-rings" viewBox="-14 -14 108 98" aria-hidden="true">
          <g fill="none" stroke-width="2">
            <g id="orbit0" class="orbit orbit-0" stroke="var(--seat-claude)">
              <ellipse cx="40" cy="23" rx="17" ry="20"/>
              <ellipse cx="40" cy="23" rx="12" ry="15" opacity=".55"/>
            </g>
            <g id="orbit1" class="orbit orbit-1" stroke="var(--seat-codex)">
              <g transform="rotate(120 40 38)">
                <ellipse cx="40" cy="23" rx="17" ry="20"/>
                <ellipse cx="40" cy="23" rx="12" ry="15" opacity=".55"/>
              </g>
            </g>
            <g id="orbit2" class="orbit orbit-2" stroke="var(--seat-gemini)">
              <g transform="rotate(240 40 38)">
                <ellipse cx="40" cy="23" rx="17" ry="20"/>
                <ellipse cx="40" cy="23" rx="12" ry="15" opacity=".55"/>
              </g>
            </g>
          </g>
          <circle class="core-dot" cx="40" cy="38" r="3.4" fill="var(--accent)"/>
        </svg>
        <div id="chamberTitle" class="chamber-title">Council is reviewing</div>
        <div id="chamberElapsed" class="chamber-elapsed">0 seconds elapsed</div>
        <div id="chamberLiveNote" class="chamber-live-note hidden"><span class="chamber-live-dot"></span><span id="chamberLiveText">Working…</span></div>
        <div id="chamberProgressTrack" class="chamber-progress-track hidden"><div class="chamber-progress-sweep"></div></div>
        <div id="chamberList" class="chamber-list"></div>
        <div id="chamberReadyActions" class="hidden" style="margin-top:12px;display:flex;justify-content:center;gap:8px;">
          <button id="openReadyReviewBtn" class="btn primary">Open Review →</button>
          <button id="dismissChamberBtn" class="btn ghost">Dismiss</button>
        </div>
      </div>

      <div id="followUpPill" class="followup-pill hidden">
        <button type="button" id="followUpLabel" class="btn ghost" style="padding:0;color:inherit;font:inherit">Following up on review</button>
        <button id="clearFollowUpBtn" class="btn ghost" style="padding:0 4px;color:inherit;" aria-label="Clear follow-up">×</button>
      </div>

      <details id="priorContext" class="hidden" style="margin:0 0 12px;overflow-wrap:anywhere"><summary style="cursor:pointer">Previous recommendation included</summary><p id="priorText"></p></details>

      <!-- THE COUNCIL TABLE: Clean, unobstructed center stage surrounded by 7 chairs -->
      <section id="councilTableWrap" class="council-table-wrap" aria-label="Council table with 7 chairs surrounding the chat composer">
        <div id="councilTableStage" class="council-table-stage">
          <div id="tableChairSlot0" class="table-slot table-slot-0"></div>
          <div id="tableChairSlot1" class="table-slot table-slot-1"></div>
          <div id="tableChairSlot2" class="table-slot table-slot-2"></div>
          <div id="tableChairSlot3" class="table-slot table-slot-3"></div>
          <div id="tableChairSlot4" class="table-slot table-slot-4"></div>
          <div id="tableChairSlot5" class="table-slot table-slot-5"></div>
          <div id="tableChairSlot6" class="table-slot table-slot-6"></div>
          <div class="table-center-surface">
            <span class="track-haze" aria-hidden="true"><i></i></span>
            <div id="tablePlaybackCard" class="table-playback-card hidden">
              <div class="playback-head">
                <span id="playbackCertPill" class="certainty-pill high">Consensus</span>
                <div style="display:flex;align-items:center;gap:5px;">
                  <button id="playbackNextBtn" type="button" class="btn ghost" style="padding:3px 8px;font-size:11.5px;">Next speaker ▶</button>
                  <button id="playbackToBriefBtn" type="button" class="btn" style="padding:3px 9px;font-size:11.5px;">Full report →</button>
                  <button id="playbackCloseBtn" type="button" class="btn ghost" style="padding:3px 7px;font-size:11.5px;" title="Start a new question — this review stays saved in Recent Reviews">New question</button>
                </div>
              </div>
              <div id="playbackActionText" class="playback-action"></div>
              <button id="playbackExpandBtn" type="button" class="playback-expand-btn hidden">Read full output</button>
              <div id="playbackWhyStrip" class="playback-why-strip hidden"></div>
              <div id="playbackVoiceNote" class="playback-voice-note"></div>
              <div class="playback-bar">
                <button id="playbackSendBtn" type="button" class="btn primary" style="font-size:12px;">Use in table →</button>
                <button id="playbackCopyBtn" type="button" class="btn" style="font-size:12px;">Copy</button>
                <button id="playbackAskSeatBtn" type="button" class="btn" style="font-size:12px;">Ask this expert</button>
                <button id="playbackFollowUpBtn" type="button" class="btn ghost" style="font-size:12px;">Ask whole table</button>
              </div>
            </div>
            <div id="composerCard" class="composer ${surface === 'companion' ? 'companion-collapsed' : ''}">
              <textarea id="northStar" rows="3" placeholder="Write on the Council Table — ask a question, compare approaches, or describe a decision…"></textarea>
              <div id="startLine" class="start-line hidden" role="group" aria-label="Ways to start"><span></span><div class="start-do"></div></div>
              <div class="composer-bar">
                <div class="ctx-wrap">
                  <button id="attachDiffBtn" class="btn ghost" title="Add code changes or screenshots to this review">
                    <svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
                    <span id="attachDiffLabel">Add context</span>
                  </button>
                  <div id="contextMenu" class="ctx-menu hidden" role="menu">
                    <button id="ctxCodeChangesBtn" class="ctx-item" role="menuitem">
                      <span>Current code changes</span>
                      <small>Uncommitted changes since the last commit (preview before sending)</small>
                    </button>
                    <button id="ctxFilesBtn" class="ctx-item hidden" role="menuitem">
                      <span>Files from this project</span>
                      <small>Council picks the ones your question is about, and you can change them</small>
                    </button>
                    <button id="ctxAddScreenshotBtn" class="ctx-item" role="menuitem">
                      <span>Add screenshot</span>
                      <small>Choose PNG, JPEG, WebP, or GIF (or paste / drag-and-drop)</small>
                    </button>
                    <button id="ctxGoalBtn" class="ctx-item" role="menuitem">
                      <span>Track work</span>
                      <small>Keep this question as a goal across sessions</small>
                    </button>
                  </div>
                  <input id="imageFileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple class="hidden" />
                </div>
                <select id="depthSelect" aria-label="Review depth" style="border:0;background:transparent;color:var(--muted);font-weight:500;">
                  <option value="light">Fast</option>
                  <option value="balanced" selected>Balanced</option>
                  <option value="heavy">Deep</option>
                  <option value="variance">3× Same Model</option>
                </select>
                <span class="spacer"></span>
                <button id="craftPromptBtn" class="btn ghost" title="Turn a rough idea into an expert prompt — converge on one direction or vary wildly into distinct creative worlds">Craft prompt</button>
                <button id="trackSessionBtn" class="btn ghost" title="Save goal into a remembered thread across sessions (optionally on its own branch or worktree)">Track work</button>
                <button id="clearDraftBtn" type="button" class="btn ghost hidden" title="Clear the input box">Clear</button>
                ${LEAD_HTML.buttons}
                <button id="copyPrompt" class="btn primary" title="Run a one-shot blind review (Ctrl+Enter)">
                  <span id="askBtnText">Ask Council</span>
                  <svg class="ico" viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg>
                </button>
                </span>
              </div>
              <div id="diffManifestChip" class="diff-manifest hidden">
                <span id="diffManifestText"></span>
              </div>
              <div id="contextChipsBar" class="ctx-chips hidden"></div>
              <div id="imageCompatNotice" class="img-compat hidden" role="status" aria-live="polite"></div>
            </div>
          </div>
        </div>
        <div id="vacantChairs" aria-label="Vacant chairs"></div>
      </section>
      <div id="ideaCastLine" class="idea-cast hidden" aria-live="polite"><span></span><button type="button" class="btn hidden">Choose who is at the table</button></div>

      <!-- Quiet Meta Row: Clickable Reviewer Avatars + Cost + Contextual Continue Review -->
      <div class="meta-row">
        <button id="reviewerMetaBtn" class="btn ghost" style="padding:3px 6px;font-size:12px;" title="Click to configure models, seats, and variance">
          <span id="providerAvatars" class="avatars"></span>
        </button>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span id="estMeta"></span>
          <span id="resumeInline" class="hidden" style="display:inline-flex;align-items:center;gap:3px;">
            <button id="continueLastBtn" class="btn ghost" style="padding:2px 6px;font-size:12px;" title="Continue: ${esc(objective)}">Continue review</button>
            <button id="dismissLastBtn" class="btn ghost" style="padding:2px 4px;" aria-label="Dismiss">×</button>
          </span>
        </div>
      </div>

      <!-- First-use guidance (disappears automatically once you have completed a review) -->
      <div id="expectBox" class="expect-note"></div>
      <div id="availNote" class="sub" style="margin-top:6px;padding:0 4px;"></div>

      <!-- HONEST MEMBER PULSE & USAGE BARS (real headers / real spend vs soft cap / real cooldowns; never faked %) -->
      <section id="memberPulseGrid" class="member-pulse-grid" aria-label="Council member usage and status"></section>

      <!-- COLLAPSIBLE MODELS & SEATS CONFIGURATOR (opened via reviewer avatars or header pill) -->
      <details id="advancedPanel" class="advanced">
        <summary style="display:none;">Models &amp; Seats</summary>
        <div class="adv-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button id="variancePresetBtn" class="btn" style="font-size:12px;">Same Model × 3 (Blind Variance)</button>
              <button id="refreshModelsBtn" type="button" class="btn" style="font-size:12px;" title="Query connected providers for current active models &amp; pricing (skipped in local/offline mode)">↻ Refresh models</button>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="sub">Temp:</span>
              <select id="tempSelect" style="width:auto;">
                <option value="0.2">0.2 Focused</option>
                <option value="0.5">0.5 Balanced</option>
                <option value="0.7">0.7 Variance</option>
                <option value="1.0">1.0 Explore</option>
              </select>
              <button id="closeModelsBtn" type="button" class="btn ghost" aria-label="Close model selector" title="Close model selector" style="padding:3px 7px;font-size:13px;">×</button>
            </div>
          </div>

          <div id="modelsPages">
          <div id="cliSignInBar" class="plan-banner">
            <span class="plan-banner-title"><span class="plan-banner-badge">PLAN · \$0</span><span>Sign in &amp; use your existing subscriptions</span></span>
            <div id="cliSignInBtns" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"></div>
          </div>

          <div id="seatList" class="seat-grid table-map"></div>
          <div id="planBurnNotice" class="plan-burn-notice hidden" role="status" aria-live="polite"></div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button id="addSeatBtn" class="btn" style="font-size:12px;">+ Add Seat</button>
              <span id="seatCountLabel" class="sub"></span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="sub">Quorum:</span>
              <select id="quorumSelect" style="width:auto;"></select>
            </div>
          </div>

          <div style="margin-top:12px;">
            <div class="sub" style="font-weight:600;margin-bottom:4px;">Boundaries</div>
            <div id="boundaryChips" class="chips"></div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <input id="newBoundary" type="text" placeholder="e.g., Read only. or Do not touch ios/" style="flex:1;" />
              <button id="addBoundaryBtn" class="btn">Add</button>
            </div>
          </div>

          <!-- Technical-only helpers (hidden in Plain English mode) -->
          <div id="techExtras" style="margin-top:12px;">
            <div id="invokeBar" style="display:flex;align-items:center;gap:6px;padding:6px 9px;border-radius:8px;background:var(--card);border:1px solid var(--line);">
              <code id="invokeCommand" style="flex:1;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;user-select:all;">/council</code>
              <button id="copyInvokeBtn" class="btn ghost" style="padding:3px 7px;font-size:11.5px;">Copy</button>
            </div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <button id="copyCmd" class="btn" style="font-size:12px;">Copy CLI Command</button>
            </div>
            <textarea id="nextPrompt" rows="2" class="hidden"></textarea>
          </div>
          </div>
          <div class="adv-footer">
            <span id="seatApplyStatus" class="sub">Active roster ready</span>
            <button id="applySeatsBtn" type="button" class="btn primary" style="font-size:12.5px;">Apply &amp; Activate Roster</button>
          </div>
        </div>
      </details>
    </div>

    <!-- VIEW 2: 10-SECOND DECISION BRIEF (default) + PROGRESSIVE DISCLOSURE DETAILS (off by default) -->
    <div id="viewReview" class="hidden" style="display:flex;flex-direction:column;flex:1;">
      <div id="reviewPages" class="review-pages" role="tablist" aria-label="Parts of this review"></div>
      <div class="stage" style="padding-bottom:18px;">
        <div class="verdict-card">
          <div id="reviewMatchCallout" class="match-callout hidden"></div>
          <details id="reviewQuestion" style="margin-bottom:12px;overflow-wrap:anywhere"><summary style="cursor:pointer" id="questionTitle"></summary><div id="questionBody" style="white-space:pre-wrap;max-height:180px;overflow:auto;margin-top:10px"></div></details>

          <!-- CONSENSUS-FIRST HERO: Honest Certainty %, Short Reasoning, Single-Voice "Why?", & Clickable Send -->
          <div id="certaintyHero" class="certainty-hero">
            <div class="certainty-top">
              <span id="certaintyPill" class="certainty-pill high">Consensus</span>
              <button id="watchBlackboardBtn" type="button" class="btn hidden" style="margin-right:auto;padding:3px 11px;font-size:12.5px;">Who changed their mind?</button>
              <span id="reviewRunMeta" style="font-size:12px;font-weight:500;color:var(--muted);"></span>
            </div>
            <div class="kicker" style="margin-top:4px;">
              <span id="adviceHead">Recommended next action</span>
            </div>
            <div tabindex="-1" aria-live="polite" id="reviewDoFirst" class="verdict-title"></div>
            <div id="certaintyReason" class="certainty-reason"></div>
            <div id="reviewLeftOut" class="certainty-reason hidden"></div>
            <div id="guidedAuthRow" class="guided-auth-row hidden">
              <button id="authorizeProceedBtn" type="button" class="btn primary guided-auth-btn">Authorize &amp; proceed →</button>
              <button id="inspectReasoningBtn" type="button" class="btn ghost guided-sec-link">Inspect reasoning</button>
              <button id="challengeDecisionBtn" type="button" class="btn ghost guided-sec-link">Challenge decision</button>
            </div>
            <div id="workBox" class="guided-plan-box hidden" role="status" aria-live="polite"></div>
            <div id="guidedPlanBox" class="guided-plan-box hidden"></div>
            <div id="deliverableBox" class="deliverable-box hidden">
              <div class="deliverable-head">
                <span id="deliverableLabel" class="deliverable-label">Ready-to-use consensus prompt</span>
                <button id="copyDeliverableBtn" type="button" class="btn emerald" style="font-size:11.5px;padding:4px 10px;font-weight:600;">Copy prompt</button>
              </div>
              <div id="deliverableBody" class="deliverable-body"></div>
            </div>
            <div id="certaintyWhyBox" class="certainty-why hidden"></div>
            <div id="reviewTelemetryStrip" class="telemetry-strip hidden" aria-label="Review completion telemetry"></div>
            <div class="action-send-row">
              <button id="sendNextActionBtn" type="button" class="btn">Send next step to chat →</button>
              <button id="playReviewAtTableBtn" type="button" class="btn" style="font-size:12px;">Play out at Table</button>
              <button id="reviewCodeBtn" class="btn hidden">Choose code</button>
              <button id="followUpFromReviewBtn" class="btn" style="font-size:12px;">Ask follow-up</button>
            </div>
            <div id="reviewVibeRow" class="vibe-row">
              <span class="vibe-label">Steer next answer</span>
              <button type="button" class="vibe-btn" data-vibe="confused">Explain more</button>
              <button type="button" class="vibe-btn" data-vibe="frustrated">Look harder</button>
              <span id="reviewVibeReply" class="vibe-reply"></span>
            </div>
          </div>

          <div id="convergenceStrip" class="convergence-strip"></div>
          <div id="participantBreakdown" class="participant-strip hidden"></div>
          <div id="provenanceBadge" class="provenance-pill hidden"></div>

          <!-- Secondary reasoning & watch-outs (collapsed in Guided mode, expanded in Developer mode) -->
          <details id="guidedSecondaryDetails" class="guided-secondary-toggle">
            <summary id="guidedSecondarySummary">Show individual views &amp; watch-outs</summary>
            <div id="sidesPanel" class="sides-panel hidden" style="margin-top:10px;"></div>
            <div id="briefAgainst" style="margin-top:12px;"></div>
            <div id="briefTopRisks" style="margin-top:12px;"></div>
            <div id="briefDecision" class="brief-decision hidden"></div>
          </details>
          <div id="devMetaPanel" class="dev-meta hidden"></div>
          <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <button id="toggleDetailsBtn" class="btn ghost" style="padding:4px 8px;font-size:12px;">Show full details (all models &amp; findings)</button>
            <div id="reviewTools" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button id="starReviewBtn" class="btn ghost" style="padding:4px 8px;font-size:13px;" title="Star this review in your Journal">☆</button>
              <button id="reconveneBtn" class="btn ghost hidden" style="padding:4px 9px;font-size:12px;" title="Members see each other's points, without names, and answer again. You see the cost first.">Second round</button>
              <button id="exportReviewBtn" class="btn ghost" style="padding:4px 9px;font-size:12px;" title="Export this review to Markdown, HTML, JSON, or printable PDF">Export</button>
              <button id="saveReviewPromptBtn" class="btn ghost" style="padding:4px 9px;font-size:12px;" title="Save this prompt or recommendation to your Personal Prompt Library">Save to Library</button>
            </div>
          </div>
        </div>

        <!-- GRANULAR DETAILS (collapsed by default — toggled via Show full details) -->
        <div id="reviewFullDetails" class="hidden">
          <div id="reviewCatchesWrap" class="group-block">
            <div class="group-head">
              <span>Unique findings (Only 1 caught)</span>
              <span id="selectedCountLabel" style="text-transform:none;font-weight:400;"></span>
            </div>
            <div id="reviewCatches"></div>
          </div>

          <div id="reviewConflictsWrap" class="group-block">
            <div class="group-head"><span>Other open points</span></div>
            <div id="reviewConflicts"></div>
          </div>

          <div id="reviewAgreeWrap" class="group-block">
            <div class="group-head"><span>Agreement</span></div>
            <div id="reviewAgree"></div>
          </div>

          <details id="rawSeatsPanel" class="advanced">
            <summary id="rawSeatsSummary">Inspect raw seat evidence</summary>
            <div class="adv-body">
              <div id="rawSeatTabs" style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;"></div>
              <pre id="rawSeatBody" style="margin:0;padding:10px;border-radius:8px;background:var(--card);border:1px solid var(--line);font-size:12px;white-space:pre-wrap;word-break:break-word;max-height:280px;overflow:auto;"></pre>
            </div>
          </details>
        </div>
      </div>

      <div class="sticky-review-bar">
        <button id="backToStartBtn" class="btn">Back</button>
        <button id="sendSelectedBtn" class="btn" title="Bundles your decision or checked items into 1 ready-to-paste prompt for your coding AI">Copy findings</button>
        <button id="fixSelectedBtn" class="btn" title="Generate a formal authorization-checked directive">Directive</button>
        <button id="copyReviewBtn" class="btn ghost" title="Copy Recommended Next Action">Copy next step</button>
        <span id="clipboardFeedback" role="status" style="color:var(--green);font-size:13px"></span>
      </div>
    </div>

    <!-- VIEW 3: EDITABLE DIRECTIVE -->
    <div id="viewDirect" class="stage hidden">
      <div class="group-head" style="margin-bottom:4px;">
        <span id="directTypeBadge" style="color:var(--accent);">Ready-to-Execute Directive</span>
        <span id="directExecutor" style="text-transform:none;font-weight:400;"></span>
      </div>
      <p class="sub" style="margin:0 0 12px;font-size:12.5px;line-height:1.45;">Council turned the review into one prompt for your coding agent. Review or edit below, click <strong>Copy Prompt for Coding Agent</strong>, and paste it into Antigravity, Claude Code, or Codex.</p>
      <div id="directWithheld" class="drift hidden"></div>
      <div id="directExecRec" class="exec-rec-strip hidden" role="status" aria-label="Recommended execution model"></div>
      <textarea id="directBody" rows="10" style="width:100%;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:13px;line-height:1.5;" placeholder="Editable directive prompt..."></textarea>
      <div id="directConstraints" class="chips" style="margin-top:8px;"></div>
      <div style="display:flex;gap:8px;margin-top:12px;align-items:center;flex-wrap:wrap;">
        <button id="directBackBtn" class="btn">Back to Review</button>
        <button id="copyDirectBtn" class="btn primary">Copy Prompt for Coding Agent</button>
        <span id="directCopyStatus" class="sub" style="color:var(--green);font-size:12px;"></span>
      </div>
    </div>

    <!-- VIEW 4: VERIFICATION & MERGE -->
    <div id="viewShip" class="stage hidden">
      <div class="group-head">
        <span style="color:var(--green);">Verification</span>
        <span id="shipMeta" style="text-transform:none;font-weight:400;"></span>
      </div>
      <div id="shipReqs"></div>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button id="shipBackBtn" class="btn">Back</button>
        <button id="mergeNowBtn" class="btn emerald" style="flex:1;">Merge Verified Branch</button>
      </div>
    </div>

    <!-- VIEW 5: PERSONAL PROMPT LIBRARY -->
    <div id="viewPrompts" class="stage hidden">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <h2 style="margin:0 0 3px;font-size:20px;font-weight:600;">Prompt Library</h2>
          <div class="sub">Save prompts you bring in, write yourself, or craft with Council. Prior versions are preserved automatically.</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button id="openCraftFromLibBtn" class="btn primary" style="font-size:12px;">Craft with Council</button>
          <button id="newPromptToggleBtn" class="btn" style="font-size:12px;">+ Save Prompt</button>
          <button id="promptsBackBtn" class="btn ghost" style="font-size:12px;">Back</button>
        </div>
      </div>

      <div id="newPromptForm" class="verdict-card hidden" style="margin-bottom:14px;">
        <div class="kicker"><span>Save a prompt to your library</span></div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <input id="promptTitleInput" type="text" placeholder="Short title (e.g., Calm luxury UI critic)" />
          <textarea id="promptBodyInput" rows="4" placeholder="Paste or write the prompt you want to keep and reuse…"></textarea>
          <input id="promptTagsInput" type="text" placeholder="Tags (comma-separated, e.g., design, architecture, audit)" />
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button id="cancelSavePromptBtn" class="btn ghost">Cancel</button>
            <button id="submitSavePromptBtn" class="btn primary">Save Prompt</button>
          </div>
        </div>
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
        <input id="promptSearchInput" type="search" placeholder="Search saved prompts by title, text, or tag…" style="flex:1;min-width:180px;" />
        <button id="promptFavFilterBtn" class="btn ghost" style="font-size:12px;">Favorites only</button>
      </div>
      <div id="promptLibraryList" class="prompt-grid"></div>
    </div>

    <!-- VIEW 6: FULL-SCREEN SHIPLIST & IDEAS INBOX -->
    <div id="viewIdeas" class="stage hidden">
      <div class="ideas-head">
        <h2>Ideas for <span id="ideasFor"></span></h2>
        <div id="ideasNext" class="hidden"><span></span><button type="button" class="btn hidden">Ask for a review instead</button></div>
        <div id="ideasMissed"></div>
      </div>
      <div id="ideaPages"></div>
      <div class="ideas-actions">
        <button id="moreIdeasBtn" type="button" class="btn">Show me different ideas</button>
        <button id="savedIdeasBtn" type="button" class="btn ghost">See my saved ideas</button>
      </div>
    </div>

    ${LEAD_HTML.needed}
    <div id="viewShiplist" class="stage hidden">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <h2 style="margin:0 0 3px;font-size:20px;font-weight:600;">Shiplist &amp; Ideas Inbox</h2>
          <div class="sub">Protect your original goals through interruptions and capture tangents quietly without derailing your work.</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button id="whereWereWeBtn" class="btn primary" style="font-size:12px;">Where were we?</button>
          <button id="shiplistBackBtn" class="btn ghost" style="font-size:12px;">Back</button>
        </div>
      </div>

      <div id="whereWereWeCard" class="verdict-card hidden" style="margin-bottom:14px;"></div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div class="segmented" role="tablist" aria-label="Workspace memory tabs">
          <button id="tabShiplistBtn" class="seg-btn active">Shiplist</button>
          <button id="tabIdeasBtn" class="seg-btn">Ideas Inbox</button>
        </div>
        <button id="addShiplistToggleBtn" class="btn" style="font-size:12px;">+ Add item</button>
      </div>

      <div id="addShiplistForm" class="verdict-card hidden" style="margin-bottom:12px;">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <input id="shipItemTitleInput" type="text" placeholder="Short title…" />
          <textarea id="shipItemDetailInput" rows="2" placeholder="Original intent or rationale…"></textarea>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button id="cancelShipItemBtn" class="btn ghost">Cancel</button>
            <button id="submitShipItemBtn" class="btn primary">Save</button>
          </div>
        </div>
      </div>

      <div id="shiplistContent" class="prompt-grid"></div>
    </div>

    <!-- MOBILE DECISION DOCK (<= 600px phone companion) -->
    <nav id="mobileActionDock" class="mobile-dock" aria-label="Mobile quick actions">
      <button id="mobAskBtn" type="button" class="btn ghost">Ask</button>
      <button id="mobReviewBtn" type="button" class="btn ghost">Review</button>
      <button id="mobIdeaBtn" type="button" class="btn primary">+ Idea</button>
    </nav>

    <!-- QUIET 1-LINE FOOTER -->
    <footer class="footer">
      <span id="toast" class="toast">${esc(formatUsageOneLiner(state.usage))}</span>
      <div style="display:flex;align-items:center;gap:10px;">
        <button id="shortcutsBtn" class="btn ghost" style="padding:2px 7px;font-size:11.5px;" title="View keyboard shortcuts (?)">Shortcuts <kbd style="font-size:10px;border:1px solid var(--line);border-radius:4px;padding:0 4px;margin-left:3px;">?</kbd></button>
        <span>Local-first · Read-only until approved</span>
      </div>
    </footer>
  </main>

  <!-- RIGHT-SIDE DEVELOPER INSPECTOR PANE (IDE-style tabs in Developer mode; Council center stays untouched) -->
  <aside id="devInspectorPane" class="dev-inspector hidden" aria-label="Developer Inspector">
    <div class="dev-insp-head">
      <div style="display:flex;align-items:center;gap:6px;min-width:0;">
        <strong style="font-size:12.5px;">Inspector</strong>
        <span id="devInspRunBadge" class="sub" style="font-size:11px;font-family:ui-monospace,monospace;"></span>
      </div>
      <button id="closeDevInspectorBtn" type="button" class="btn ghost" style="padding:2px 7px;font-size:14px;" aria-label="Close Developer Inspector" title="Collapse Inspector">×</button>
    </div>
    <div class="dev-insp-tabs" role="tablist" aria-label="Developer Inspector tabs">
      <button type="button" class="dev-insp-tab active" data-insp-tab="seats" role="tab" aria-selected="true">Seats</button>
      <button type="button" class="dev-insp-tab" data-insp-tab="files" role="tab" aria-selected="false">Files &amp; Diff</button>
      <button type="button" class="dev-insp-tab" data-insp-tab="blackboard" role="tab" aria-selected="false">Blackboard</button>
      <button type="button" class="dev-insp-tab" data-insp-tab="directive" role="tab" aria-selected="false">Directive</button>
      <button type="button" class="dev-insp-tab" data-insp-tab="chronicle" role="tab" aria-selected="false">Chronicle</button>
    </div>
    <div class="dev-insp-body">
      <div id="devInspSeatsPane" class="dev-insp-pane" data-insp-pane="seats"></div>
      <div id="devInspFilesPane" class="dev-insp-pane hidden" data-insp-pane="files"></div>
      <div id="devInspBlackboardPane" class="dev-insp-pane hidden" data-insp-pane="blackboard"></div>
      <div id="devInspDirectivePane" class="dev-insp-pane hidden" data-insp-pane="directive"></div>
      <div id="devInspChroniclePane" class="dev-insp-pane hidden" data-insp-pane="chronicle"></div>
    </div>
  </aside>
</div>

<!-- KEYBOARD SHORTCUTS CHEATSHEET MODAL -->
<div id="shortcutsModal" class="hidden" style="position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.48);display:grid;place-items:center;padding:16px;">
  <div style="width:min(380px,100%);background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);padding:16px 18px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <strong style="font-size:14px;">Keyboard Shortcuts</strong>
      <button id="closeShortcutsBtn" class="btn ghost" style="padding:2px 7px;" aria-label="Close shortcuts">×</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>Ask Council (submit)</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">Ctrl + Enter</kbd></div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>Pause / Resume Council (Off / On)</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">Alt + P</kbd></div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>Restart &amp; re-sync Council</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">Alt + R</kbd></div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>New review</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">Alt + N</kbd></div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>Close menus / modals</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">Esc</kbd></div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><span>Show / hide this cheatsheet</span><kbd style="font-family:ui-monospace,monospace;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:2px 7px;background:var(--side);">?</kbd></div>
    </div>
  </div>
</div>

<dialog id="blackboardDialog" class="guide-dialog" aria-labelledby="blackboardDialogTitle">
  <div class="guide-head">
    <div>
      <h2 id="blackboardDialogTitle">Who changed their mind?</h2>
      <p id="blackboardDialogSub">Members saw each other's points, without names, and answered again.</p>
    </div>
    <button id="closeBlackboardBtn" type="button" class="btn ghost" style="padding:4px 8px;font-size:15px;" aria-label="Close">×</button>
  </div>
  <div id="blackboardDialogBody" class="guide-body"></div>
  <div class="guide-foot">
    <span class="sub" style="font-size:11.5px;">They had seen each other's points, so agreeing now counts for less than it did the first time.</span>
    <button id="doneBlackboardBtn" type="button" class="btn primary" style="font-size:12px;">Close</button>
  </div>
</dialog>

${CONNECT_HTML}

<dialog id="sessionBriefCard" class="guide-dialog" aria-labelledby="sessionBriefTitle">
  <div class="guide-head">
    <div>
      <h2 id="sessionBriefTitle">Session Chronicle</h2>
      <p id="sessionBriefMeta">Your chronological accomplishments &amp; where you left off</p>
    </div>
    <button id="closeSessionBriefBtn" type="button" class="btn ghost" style="padding:4px 8px;font-size:15px;" aria-label="Close session chronicle">×</button>
  </div>
  <div class="guide-body" style="display:flex;flex-direction:column;gap:12px;">
    <div id="sessionChronicleList" class="session-chronicle"></div>
    <div id="sessionBriefRec" class="session-brief-rec"></div>
  </div>
  <div class="guide-foot">
    <button id="sessionWrapUpBtn" type="button" class="btn ghost" style="font-size:12px;">Wrap up &amp; start new</button>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button id="sessionAuditBtn" type="button" class="btn" style="font-size:12px;">Audit session with Council</button>
      <button id="sessionContinueBtn" type="button" class="btn primary" style="font-size:12px;">Continue where I left off →</button>
    </div>
  </div>
</dialog>

<dialog id="guideDialog" class="guide-dialog" aria-labelledby="guideDialogTitle">
  <div class="guide-head">
    <div>
      <h2 id="guideDialogTitle">How Council Works</h2>
      <p>One question. Multiple independent minds. One clear next step.</p>
    </div>
    <button id="closeGuideBtn" type="button" class="btn ghost" style="padding:4px 8px;font-size:15px;" aria-label="Close guide">×</button>
  </div>
  <div class="guide-tabs" role="tablist" aria-label="Guide sections">
    <button type="button" class="guide-tab active" data-guide-tab="quickstart" role="tab" aria-selected="true">Quick Start</button>
    <button type="button" class="guide-tab" data-guide-tab="questions" role="tab" aria-selected="false">Common questions</button>
    <button type="button" class="guide-tab" data-guide-tab="ide" role="tab" aria-selected="false">IDE /council</button>
    <button type="button" class="guide-tab for-dev" data-guide-tab="web" role="tab" aria-selected="false">Web Connectors</button>
    <button type="button" class="guide-tab" data-guide-tab="safety" role="tab" aria-selected="false">Privacy &amp; Billing</button>
  </div>
  <div class="guide-body">
    <div class="guide-pane for-guided" data-guide-pane="quickstart">
      <div class="guide-step">
        <h3>1. Ask</h3>
        <ul>
          <li>A question, a choice you need to make, or a problem.</li>
          <li><strong>Add files or pictures</strong> lets members see what it is about.</li>
          <li><strong>Ideas</strong> gives you a few suggestions side by side instead.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>2. Several AIs answer</h3>
        <ul>
          <li>Each one answers on its own, without seeing what the others say, so they can't copy each other.</li>
          <li>Council compares the answers and tells you one clear next step.</li>
          <li>What each one said is always there to read.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>3. You decide</h3>
        <ul>
          <li>Say yes to the next step, ask a follow-up, or do nothing. Nothing changes until you say yes.</li>
          <li>If Council does work for you, it uses a separate copy. You then keep it or throw it away.</li>
        </ul>
      </div>
    </div>
    <div class="guide-pane hidden" data-guide-pane="questions"><div id="howList" class="how-list"></div></div>
    <div class="guide-pane for-guided hidden" data-guide-pane="ide">
      <div class="connect-do" style="margin:0 0 12px"><p>Council also works inside Claude Code, Codex, Antigravity and Cursor. These go in your chat there:</p><button type="button" class="btn" data-open-connect>Connect your apps</button></div>
      <div class="guide-cmd-list">
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council Is this a good plan?</code>
            <div class="guide-cmd-desc">Asks everyone at the table your question.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council Is this a good plan?" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council off</code>
            <div class="guide-cmd-desc">Turns Council off. Your other AI apps work as usual.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council off" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council on</code>
            <div class="guide-cmd-desc">Turns it back on.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council on" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">keep it simple</code>
            <div class="guide-cmd-desc">Asks for everyday words.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="keep it simple" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
      </div>
      <p style="margin:12px 0 0;color:var(--muted);font-size:12.5px;">For ChatGPT or Claude in a web browser, <strong>Developer</strong> has a technical setup on this page.</p>
    </div>
    <div class="guide-pane for-guided hidden" data-guide-pane="safety">
      <div class="guide-step">
        <h3>What it costs</h3>
        <ul>
          <li>Council uses the AI plans you already pay for, such as Claude, ChatGPT or Gemini. That costs nothing extra, but it does count toward the limits of those plans.</li>
          <li>Some members cost a little for each question. You see about how much before you ask.</li>
          <li>One AI is enough to start. Council then lets it look at your question from three sides.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>What is shared</h3>
        <ul>
          <li>Members see your question, and only the files you choose. You see what will be sent first.</li>
          <li>If something looks like a password or a secret key, Council stops and asks you.</li>
          <li>Your questions and answers are saved on this computer.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>What can change</h3>
        <ul>
          <li>Asking never changes your files.</li>
          <li>Work you approve is done on a separate copy. It is added to your project only when you say so.</li>
        </ul>
      </div>
    </div>
    <div class="guide-pane for-dev" data-guide-pane="quickstart">
      <div class="guide-step">
        <h3>1. Ask the table</h3>
        <ul>
          <li>Type any question, architecture decision, or bug in the box on the Council Table.</li>
          <li>Click <strong>Add context</strong> to attach <strong>Current code changes</strong> (git diff), specific files, or <strong>screenshots</strong> (paste or drag-and-drop).</li>
          <li>Pick a <strong>Team</strong> in the left rail: <strong>Everyday</strong> (balanced second opinion), <strong>Bug hunt</strong> (root-cause focus), or <strong>Red team</strong> (stress-test before shipping).</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>2. Watch the blind review</h3>
        <ul>
          <li>Every seated model answers <strong>blind</strong> — without seeing what the other models said, eliminating groupthink.</li>
          <li>Council synthesizes <strong>Do First</strong> (one clear next step), <strong>Where they agree</strong>, <strong>Where they clash</strong>, and the strongest <strong>Case Against</strong>.</li>
          <li>Expand <strong>Inspect raw answers</strong> anytime to verify each model's exact words.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>3. Act or dig deeper</h3>
        <ul>
          <li><strong>Ask follow-up</strong> to refine with the whole table or a single expert.</li>
          <li><strong>Create directive</strong> to turn the review into one copyable execution plan for your coding agent.</li>
          <li>Toggle <strong>Guided</strong> (plain English) and <strong>Developer</strong> (file paths, lines, dissent, cost) anytime with zero extra model calls.</li>
        </ul>
      </div>
    </div>

    <div class="guide-pane for-dev hidden" data-guide-pane="ide">
      <div class="connect-do" style="margin:0 0 12px"><p>Copy any command straight into Antigravity, Claude Code, Codex or Cursor:</p><button type="button" class="btn" data-open-connect>Connect hosts</button></div>
      <div class="guide-cmd-list">
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council Is this migration safe?</code>
            <div class="guide-cmd-desc">One-shot blind review. Doesn't hijack your session or create a branch.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council Is this migration safe?" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council start Fix checkout race</code>
            <div class="guide-cmd-desc">Starts a tracked session on a safe task branch (keeps <code>main</code> untouched).</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council start Fix checkout race" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council off</code>
            <div class="guide-cmd-desc">Instant Solo Mode — zero Council interruptions until you type <code>/council on</code>.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council off" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council on</code>
            <div class="guide-cmd-desc">Wakes Council back up right where you left off.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council on" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">/council 3x claude on this lock</code>
            <div class="guide-cmd-desc">Same-model blind variance — runs one model 3 times blind to catch flaky reasoning.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="/council 3x claude on this lock" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">show me the evidence</code>
            <div class="guide-cmd-desc">Switch between Guided (<code>keep it simple</code>) and Developer view with 0 extra calls.</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="show me the evidence" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
      </div>
    </div>

    <div class="guide-pane for-dev hidden" data-guide-pane="web">
      <div class="guide-step">
        <h3>Connect ChatGPT Web, Claude.ai Web &amp; Cloud IDEs</h3>
        <ul>
          <li>Browser web apps run in the cloud and cannot reach <code>127.0.0.1</code> directly. Start Council's authenticated Remote MCP gateway and expose it over HTTPS:</li>
        </ul>
      </div>
      <div class="guide-cmd-list" style="margin-bottom:10px;">
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">council remote</code>
            <div class="guide-cmd-desc">Starts the Bearer-authenticated Streamable HTTP MCP gateway on <code>127.0.0.1:4174/mcp</code> (safe read/review mode by default).</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="council remote" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
        <div class="guide-cmd-row">
          <div class="guide-cmd-meta">
            <code class="guide-cmd-code">cloudflared tunnel --url http://127.0.0.1:4174</code>
            <div class="guide-cmd-desc">Creates an instant HTTPS URL (or use <code>tailscale funnel 4174</code>).</div>
          </div>
          <button type="button" class="btn guide-copy-btn" data-copy-cmd="cloudflared tunnel --url http://127.0.0.1:4174" style="padding:4px 10px;font-size:11.5px;">Copy</button>
        </div>
      </div>
      <div class="guide-step">
        <h3>Paste into ChatGPT Web or Claude.ai Web</h3>
        <ul>
          <li>Add a <strong>Custom MCP Connector</strong> pointing to <code>https://&lt;your-tunnel-host&gt;/mcp</code> with header <code>Authorization: Bearer &lt;token&gt;</code>.</li>
          <li><strong>Safety:</strong> Remote mode defaults to review/read-only (<code>council_ask</code>, <code>council_status</code>, <code>council_teams</code>, <code>council_inspect</code>, <code>council_direct</code>, <code>council_verify</code>). Pass <code>--allow-writes</code> only if you want branch/merge actions enabled remotely.</li>
          <li><strong>Gemini Web:</strong> Does not yet support custom user MCP connectors — use Antigravity, Gemini CLI, or keep this Council window open alongside it.</li>
        </ul>
      </div>
    </div>

    <div class="guide-pane for-dev hidden" data-guide-pane="safety">
      <div class="guide-step">
        <h3>Works with 1 account or many</h3>
        <ul>
          <li>Have Claude, Codex, and Gemini connected? All 3 review blind side-by-side.</li>
          <li>Only have 1 provider connected? Council automatically seats 3 blind lenses (<strong>Architect</strong>, <strong>Red-Team Skeptic</strong>, <strong>Minimalist</strong>).</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>Plan CLI ($0) vs. API keys</h3>
        <ul>
          <li>Signed-in CLI plans (Claude Code, Codex CLI, Antigravity/Gemini CLI) use your existing subscription at <strong>$0 extra cost</strong>.</li>
          <li>API keys show a pre-flight cost estimate before you send, and you can switch seats anytime in <strong>Models &amp; Seats</strong>.</li>
        </ul>
      </div>
      <div class="guide-step">
        <h3>Secret Gate &amp; merge safety</h3>
        <ul>
          <li>Before anything leaves your machine, Council scans for API keys, tokens, and private keys. If something looks like a secret, it <strong>stops and asks you</strong> — it never silently uploads or auto-redacts behind your back.</li>
          <li>Verified merges back to <code>main</code> always require your explicit confirmation.</li>
        </ul>
      </div>
    </div>
  </div>
  <div class="guide-foot">
    <span class="sub" style="font-size:12px;">Keyboard shortcuts: <strong>?</strong></span>
    <div style="display:flex;gap:8px;align-items:center;">
      <button id="guideTryExampleBtn" type="button" class="btn" style="font-size:12px;">Try an example</button>
      <button id="guideDoneBtn" type="button" class="btn" style="font-size:12px;">Got it</button>
      <button id="guideTourBtn" type="button" class="btn primary" style="font-size:12px;">Show me around</button>
    </div>
  </div>
</dialog>

<script>
const state = ${initialPayload};
state.showFullDetails = false;

// Guided says it in everyday words. Developer always gets its own words back, exactly as written here.
const PLAIN_WORDS = ${plainWords};
const isGuided = () => state.detailLevel !== 'technical';
function say(words, plain) {
  if (!isGuided()) return words;
  return plain ?? (Object.hasOwn(PLAIN_WORDS, words) ? PLAIN_WORDS[words] : words);
}
// The words that are part of the page itself: found once, then swapped when the view changes.
const fixedWords = [];
(function findFixedWords() {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode());) {
    if (node.parentElement.closest('script,style')) continue;
    const words = node.nodeValue.replace(/\\s+/g, ' ').trim();
    if (!Object.hasOwn(PLAIN_WORDS, words)) continue;
    const own = node.nodeValue;
    fixedWords.push((guided) => { node.nodeValue = guided ? own.replace(own.trim(), () => PLAIN_WORDS[words]) : own; });
  }
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach((el) => ['title', 'placeholder', 'aria-label', 'data-tip'].forEach((name) => {
    const words = el.getAttribute(name);
    if (words && Object.hasOwn(PLAIN_WORDS, words)) fixedWords.push((guided) => el.setAttribute(name, guided ? PLAIN_WORDS[words] : words));
  }));
})();
function wordSpending(atTheBottomToo) {
  const line = say(state.usageOneLiner, 'Spent today: $' + Number(state.usage?.today?.costUsd || 0).toFixed(2));
  const side = document.getElementById('railUsage'), bottom = document.getElementById('toast');
  if (atTheBottomToo && bottom.textContent === side.textContent) bottom.textContent = line;
  side.textContent = line;
}
let wordedFor = null;
function wordPage() {
  const guided = isGuided();
  if (wordedFor === guided) return;
  wordedFor = guided;
  document.body.classList.toggle('guided', guided);
  document.querySelectorAll('[data-orig-label]').forEach((b) => { delete b.dataset.origLabel; });
  fixedWords.forEach((swap) => swap(guided));
  wordSpending(true);
}
state.parentRunId = '';
state.parentRunTitle = '';
state.chamberReady = false;
state.diffManifest = null;
let clientSessionId = 'sess-' + Math.random().toString(36).slice(2, 10);
try {
  clientSessionId = window.sessionStorage?.getItem('council_session_id') || clientSessionId;
  window.sessionStorage?.setItem('council_session_id', clientSessionId);
} catch {
  // Opaque iframe origin without sessionStorage
}

// --- MCP Apps JSON-RPC 2.0 Host Bridge + Standalone Local Web App Bridge ---
const standaloneCfg = window.__COUNCIL_STANDALONE__ || null;
let mcpHostReady = Boolean(standaloneCfg);
let hostCapabilities = {};
let rpcId = 1;
const pendingRpc = new Map();

function postToHost(payload) {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(payload, '*');
    return true;
  }
  return false;
}

function callMcpTool(name, args, ticket) {
  if (standaloneCfg) {
    return fetch('/api/tool', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-council-token': standaloneCfg.token,
      },
      body: JSON.stringify({ name, arguments: args, ticket }),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status }));
        if (r.status === 403 && /invalid session token/i.test(String(data?.error || '')) && typeof window !== 'undefined' && window.location) {
          try {
            const last = Number(sessionStorage.getItem('council_reauth_ts') || 0);
            if (!last || Date.now() - last > 5000) {
              sessionStorage.setItem('council_reauth_ts', String(Date.now()));
              if (typeof persistTabState === 'function') persistTabState();
              window.location.reload();
            }
          } catch {}
        }
        return data;
      })
      .catch((err) => ({ ok: false, lost: true, error: String(err) }));
  }
  if (!mcpHostReady) return Promise.resolve({ ok: false, standalone: true });
  return new Promise((resolve) => {
    const id = rpcId++;
    const timer = setTimeout(() => {
      pendingRpc.delete(id);
      resolve({ ok: false, timeout: true });
    }, /ask|verify|direct|reconvene/.test(name) ? 330000 : 60000); // models get up to 200s, then 90s to compare
    pendingRpc.set(id, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
    postToHost({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
  });
}

function sendHostMessage(text) {
  if (!mcpHostReady || standaloneCfg) return Promise.resolve({ ok: false, standalone: true });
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
    postToHost({
      jsonrpc: '2.0',
      id,
      method: 'ui/message',
      params: { role: 'user', content: { type: 'text', text } },
    });
  });
}

if (window.parent && window.parent !== window) {
  const sendInlineSize = () => {
    try {
      const h = Math.max(260, Math.min(2400, Math.ceil(document.documentElement.scrollHeight || document.body.scrollHeight || 480)));
      postToHost({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { height: h } });
    } catch {}
  };
  if (typeof ResizeObserver === 'function' && document.body) {
    new ResizeObserver(() => sendInlineSize()).observe(document.body);
  }
  setTimeout(sendInlineSize, 120);
  const initId = rpcId++;
  pendingRpc.set(initId, (res) => {
    mcpHostReady = true;
    hostCapabilities = res?.result?.hostCapabilities || {};
    postToHost({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    syncPrompt();
  });
  postToHost({
    jsonrpc: '2.0',
    id: initId,
    method: 'ui/initialize',
    params: {
      protocolVersion: '2026-01-26',
      clientInfo: { name: 'council-workspace', version: '0.8.2' },
      capabilities: {},
    },
  });
}

function announceAccessible(text) {
  const sr = document.getElementById('srAnnouncer');
  if (!sr || !text) return;
  sr.textContent = '';
  setTimeout(() => { sr.textContent = String(text); }, 10);
}

function recordActivity({ kind = 'info', title = '', detail = '', persistent = false, key = '', step = null } = {}) {
  if (!title) return;
  if (!Array.isArray(state.activityLog)) state.activityLog = [];
  const dedupeKey = key || (kind + ':' + title);
  const existing = state.activityLog.find((item) => item.key === dedupeKey);
  if (existing) {
    existing.count = (existing.count || 1) + 1;
    existing.detail = detail || existing.detail;
    existing.step = step || existing.step;
    existing.at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else {
    state.activityLog.unshift({
      id: 'act-' + Math.random().toString(36).slice(2, 8),
      key: dedupeKey,
      kind,
      title,
      detail,
      persistent: Boolean(persistent),
      step,
      count: 1,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    if (state.activityLog.length > 40) state.activityLog.length = 40;
    const drawer = document.getElementById('activityDrawer');
    if (!drawer || drawer.classList.contains('hidden')) {
      state.activityUnread = (state.activityUnread || 0) + 1;
    }
  }
  announceAccessible(title + (detail ? '. ' + detail : ''));
  renderActivityFeed();
}

function renderActivityFeed() {
  const badge = document.getElementById('activityBadge');
  const list = document.getElementById('activityLogList');
  const unread = Number(state.activityUnread || 0);
  if (badge) {
    badge.textContent = String(unread);
    badge.classList.toggle('hidden', unread <= 0);
  }
  if (!list) return;
  list.innerHTML = '';
  const items = Array.isArray(state.activityLog) ? state.activityLog : [];
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'sub';
    empty.textContent = say('No notifications yet.');
    list.appendChild(empty);
    return;
  }
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'activity-item' + (item.persistent ? ' persistent' : '');
    const body = document.createElement('div');
    const head = document.createElement('div');
    head.style.fontWeight = '600';
    head.textContent = item.title + (item.count > 1 ? ' (×' + item.count + ')' : '');
    const when = document.createElement('div');
    when.className = 'sub activity-when';
    when.textContent = item.at;
    body.append(head, when);
    if (item.detail) {
      const d = document.createElement('div');
      d.className = 'sub';
      d.textContent = item.detail;
      body.appendChild(d);
    }
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'btn ghost';
    dismiss.style.cssText = 'padding:1px 5px;font-size:12px;';
    dismiss.setAttribute('aria-label', 'Dismiss ' + item.title);
    dismiss.textContent = '×';
    dismiss.onclick = () => {
      state.activityLog = state.activityLog.filter((x) => x.id !== item.id);
      renderActivityFeed();
    };
    row.append(body);
    if (item.step) {
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'btn low-fix';
      go.textContent = item.step[0];
      go.onclick = () => {
        state.activityLog = state.activityLog.filter((x) => x.id !== item.id);
        renderActivityFeed();
        document.getElementById('activityDrawer')?.classList.add('hidden');
        document.getElementById('activityBtn')?.setAttribute('aria-expanded', 'false');
        item.step[1]();
      };
      row.append(go);
    }
    row.append(dismiss);
    list.appendChild(row);
  });
}

document.getElementById('activityBtn')?.addEventListener('click', () => {
  const drawer = document.getElementById('activityDrawer');
  if (!drawer) return;
  const open = !drawer.classList.toggle('hidden');
  document.getElementById('activityBtn')?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    state.activityUnread = 0;
    renderActivityFeed();
  }
});
document.getElementById('clearActivityBtn')?.addEventListener('click', () => {
  state.activityLog = (state.activityLog || []).filter((x) => x.persistent);
  state.activityUnread = 0;
  renderActivityFeed();
});

/**
 * A short message at the bottom of the screen, gone after a moment. It only goes into Activity when it is worth coming
 * back to: "news" is something that finished or needs the person, and so is anything that went wrong.
 * What they just did themselves, like switching views or copying text, never asks for their attention again.
 * News can bring its next step along, as ['Open it', what that does].
 */
let toastTimer = null;
function setToast(words, news = false) {
  const msg = words && say(String(words));
  const el = document.getElementById('toast');
  if (el) el.textContent = msg;
  clearTimeout(toastTimer);
  if (!msg) return;
  toastTimer = setTimeout(() => { if (el) el.textContent = document.getElementById('railUsage')?.textContent || ''; }, 8000);
  const wrong = /\\b(?:fail|failed|unavailable|cooldown|cannot|conflict|could not|couldn't|did not work|didn't work|didn't finish)\\b|without branch/i.test(words + ' ' + msg);
  if (news || wrong) recordActivity({ kind: wrong ? 'warning' : 'notice', title: String(msg), persistent: wrong, step: Array.isArray(news) ? news : null });
  else announceAccessible(msg);
}

function toggleRail(open) {
  const rail = document.getElementById('rail');
  const bd = document.getElementById('railBackdrop');
  const next = typeof open === 'boolean' ? open : !rail.classList.contains('open');
  rail.classList.toggle('open', next);
  bd.classList.toggle('open', next);
  if (open === true) document.body.classList.remove('rail-closed');
  syncRailButton();
}
const isWide = () => !window.matchMedia || window.matchMedia('(min-width: 900px)').matches;
function syncRailButton() {
  const shown = isWide() ? !document.body.classList.contains('rail-closed') : document.getElementById('rail').classList.contains('open');
  const button = document.getElementById('railToggleBtn');
  button.setAttribute('aria-expanded', String(shown));
  button.title = shown ? 'Close sidebar' : 'Open sidebar';
  button.setAttribute('aria-label', button.title);
  if (typeof wordRailButton === 'function') wordRailButton();
}
/** Closes the sidebar, or brings it back. Every session starts with it closed; on a narrow window it slides over the page. */
function pressRailButton() {
  if (!isWide()) return toggleRail();
  document.body.classList.toggle('rail-closed');
  syncRailButton();
}

function toggleTheme() {
  const isDark = document.body.classList.toggle('dark');
  const text = isDark ? 'Light theme' : 'Dark theme';
  const lbl = document.getElementById('railThemeLabel');
  if (lbl) lbl.textContent = text;
  const tbtn = document.getElementById('themeBtn');
  if (tbtn) tbtn.textContent = text;
}

/** The app's own colors: Dark, Light or one of the color sets. The choice is kept for next time. */
function pickStyle(id, keep) {
  const btn = document.querySelector('.style-pick[data-style-id="' + id + '"]');
  if (!btn) return;
  document.body.classList.toggle('dark', btn.dataset.base === 'dark');
  document.body.dataset.style = id;
  document.querySelectorAll('.style-pick').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue('--paper').trim();
  if (keep) try { localStorage.setItem('council_style', id); } catch {}
}

function providerForModel(model) {
  const found = state.catalog.find((c) => c.value === model);
  return found ? found.provider : 'claude';
}

function computeEnsembleDepth() {
  const weights = state.seats.map((s) => state.catalog.find((c) => c.value === s.model)?.weight ?? 2);
  const avg = weights.reduce((a, b) => a + b, 0) / Math.max(1, weights.length);
  const allSameModel = state.seats.length >= 2 && state.seats.every((s) => s.model === state.seats[0].model) && (state.temperature || 0.2) >= 0.6;
  const efforts = state.seats.map((s) => String(s.reasoningEffort || '').toLowerCase()).filter(Boolean);
  const uniformEffort = efforts.length === state.seats.length && efforts.every((e) => e === efforts[0]) ? efforts[0] : '';
  const tier = allSameModel
    ? 'variance'
    : uniformEffort === 'low'
      ? 'light'
      : uniformEffort === 'high'
        ? 'heavy'
        : uniformEffort === 'medium'
          ? 'balanced'
          : avg <= 1.35 ? 'light' : avg >= 2.45 ? 'heavy' : 'balanced';
  const time = askTime({ seats: askedSeats(), level: { light: 'low', heavy: 'high' }[tier] });
  return { tier, time, costLabel: askCostLabel() };
}

/** Who pays for a member: your plan, its paid credits, or a key charged per question. The one place the page decides this. */
function paidBy(seat) {
  const p = String(seat.provider || '').toLowerCase();
  return whoPays(seat.model, p, (state.providers || {})[p]);
}
const onPlan = (seat) => paidBy(seat) === 'plan';
/** What is left on OpenRouter, for a member that is paid from there. */
function creditLeft(seat) {
  const p = String(seat.provider || '').toLowerCase();
  const there = p === 'openrouter' || (p === 'claude' && paidBy(seat) === 'key' && state.providers?.claude?.keyFrom === 'OpenRouter');
  return there ? state.providers?.openrouter?.balance || null : null;
}
/** A plan that can take a member's place right now: its own, else one that is not at the table yet. */
function planReady(seat) {
  const free = ['claude', 'codex', 'gemini'].filter((p) => state.providers?.[p]?.cliSignedIn && state.providers[p].ready && !state.providers[p].cooldownUntil);
  return free.includes(seat?.provider) ? seat.provider : free.find((p) => !state.seats.some((s) => s.provider === p)) || free[0];
}
/** Everyone who is paid from OpenRouter moves to a plan the person already has. */
function useMyPlan() {
  state.seats.forEach((s, i) => {
    const p = creditLeft(s) && planReady(s);
    if (p) state.seats[i] = { ...s, id: p + '-plan-' + (i + 1), provider: p, model: p + '-cli' };
  });
  renderAll();
  callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum }).catch(() => {});
  setToast('Done. Everyone at the table now uses a plan you already pay for.');
}
/** What one question costs with a model, in words. */
function questionPrice(model) {
  const price = state.pricing?.[model];
  if (price && price.output === 0 && price.input === 0) return 'Free';
  const typed = Math.ceil(String(state.objective || '').length / 4) + codeTokens();
  const ask = estimateAskCost({ seats: [{ model, provider: '' }], pricing: state.pricing, packetTokens: typed });
  return ask.unknown.length || !(ask.usd > 0) ? 'Pay per question' : (ask.usd < 0.01 ? 'Under $0.01' : 'About $' + ask.usd.toFixed(2)) + ' a question';
}
function knowPrice(m) {
  state.pricing[m.id] = { input: m.input, output: m.output, billing: 'api', checked: 'today' };
}
/** Who gets the next question: everyone at the table, or the one member a follow-up is meant for. */
function whoIsAsked() {
  const one = state.parentRunId && state.onlyFor?.run === state.parentRunId && seatOf(state.onlyFor.who);
  return one ? [one] : state.seats || [];
}
/** The place at the table of whoever gave this answer, if they still sit there. */
function seatOf(who) {
  const answer = (state.review?.rawSeats || []).find((s) => s.provider === who);
  const from = (id) => (state.seats || []).filter((s) => String(s.provider || '').toLowerCase() === id);
  const first = (text) => String(text || '').toLowerCase().split(/[ #(-]/)[0];
  const same = from(first(who)).length ? from(first(who)) : from(first(answer?.id));
  // Two members can come from the same AI: by model, or else by the number behind the name
  return same.find((s) => answer?.model && s.model === answer.model) || same[Number(String(who).split('#')[1]?.charAt(0) || 1) - 1];
}
const askedSeats = () => whoIsAsked().map((s) => ({ ...s, onPlan: onPlan(s), onCredits: paidBy(s) === 'credits' }));

/** What the app itself says is left of the plan that pays for this member. */
function planLeft(seat) {
  return onPlan(seat) ? (state.providers || {})[String(seat.provider || '').toLowerCase()]?.planQuota || null : null;
}
/** The color of what is left: yellow from half, red under 30%. */
function fuelTone(left) {
  return left < 30 ? 'low' : left <= 50 ? 'warn' : '';
}
const atTime = (label) => (/^[0-9]/.test(label) ? 'at ' : '') + label;
function planLeftWords(pq, resets) {
  const part = (left, reset, dev, plain) => left === null ? []
    : [say(dev + ' ' + left + '% left' + (resets && reset ? ' (resets ' + reset + ')' : ''), left + '% left ' + plain + (resets && reset ? ', fresh again ' + atTime(reset) : ''))];
  return [...part(pq.fiveHourPct, pq.fiveHourResetLabel, '5h', 'for now'), ...part(pq.weeklyPct, pq.weeklyResetLabel, 'Weekly', 'this week')].join(' · ')
    + (pq.seenLabel ? ' (as of ' + pq.seenLabel + ')' : '');
}
/** Members at the table that are nearly out, in words. Their step goes up as it gets worse. */
function runningLow() {
  const seen = new Set();
  return (state.seats || []).flatMap((seat) => {
    const id = String(seat.provider || '').toLowerCase();
    const money = creditLeft(seat);
    if (money?.low && !seen.has('money')) {
      seen.add('money');
      return [{ id: 'money', step: money.low, words: 'OpenRouter: ' + (money.left ? 'only $' + money.left.toFixed(2) + ' left' : 'nothing left') }];
    }
    const pq = planLeft(seat);
    if (!pq || pq.minPct > 20 || seen.has(id) || state.providers[id].limitNote) return [];
    seen.add(id);
    const week = pq.weeklyPct !== null && pq.weeklyPct <= 20;
    const left = week ? pq.weeklyPct : pq.fiveHourPct;
    return [{ id, step: left <= 0 ? 3 : left <= 5 ? 2 : 1, words: id[0].toUpperCase() + id.slice(1) + ': ' + (left ? 'only ' + left + '% left ' : 'nothing left ') + (week ? 'this week' : say('in this 5h window', 'for now')) }];
  });
}

/** Each choice says how long it takes with the members at the table now. */
function renderDepthTimes() {
  [['light', 'low', say('Fast', 'Quick')], ['balanced', 'medium', say('Balanced', 'Normal')], ['heavy', 'high', say('Deep', 'Think hard')]].forEach(([tier, level, name]) => {
    const choice = document.querySelector('#depthSelect option[value="' + tier + '"]');
    if (choice) choice.textContent = name + ' (' + askTime({ seats: askedSeats(), level }) + ')';
  });
}

// The same estimate the server uses, so the panel, the preview and the CLI never disagree
${whoPays.toString()}
${planPays.toString()}
${memberChoices.toString()}
${askTime.toString()}
${ideaCast.toString()}
${soundsLikeReview.toString()}
const HOW_TO = ${JSON.stringify(HOW_TO).replaceAll('<', '\\u003c')};
${findHowTo.toString()}
${aboutCouncil.toString()}
${howWords.toString()}
${leadFor.toString()}
${leadSeat.toString()}
const CODE_WORDS = ${CODE_WORDS};
${aboutMyCode.toString()}
${workFor.toString()}
${filesRead.toString()}
${checkInDue.toString()}
${estimateAskCost.toString()}

function askCostLabel(packetTokens, seats = askedSeats()) {
  const typed = String(state.objective || '').length + (typeof askContext === 'function' ? askContext() : previousRecommendation()).length;
  return sayCost(estimateAskCost({
    seats,
    packetTokens: packetTokens ?? Math.ceil(typed / 4) + codeTokens(),
    pricing: state.pricing,
    compareModels: state.compareModels,
    blocked: Object.keys(state.providers || {}).filter((p) => state.providers[p]?.limitNote),
  }));
}

/** About how much code goes along with the question as it stands, so the cost under it already counts it. */
function codeTokens() {
  if (state.scope !== 'repo') return 0;
  if (state.attachDiff) return Number(state.diffManifest?.estimatedTokens) || 0;
  const work = state.work;
  const along = work && (state.workAlong ?? aboutMyCode(state.objective));
  const mode = typeof along === 'string' ? along : along ? workFor(state.objective, work) : 'none';
  if (mode === 'none') return 0;
  return (mode === 'branch' ? work.branchTokens : work.editedTokens || work.branchTokens) || 0;
}

function sayCost(ask) {
  const price = ask.usd > 0 ? (ask.usd < 0.01 ? 'under $0.01' : 'about $' + ask.usd.toFixed(2)) : '';
  if (ask.onCredits.length) return say(ask.label, (price ? price + ', plus ' : '') + 'paid credits for Claude');
  return say(ask.label, ask.unknown.length ? (price ? price + ', and more for a member whose price is not known' : 'not known for every member')
    : price || 'nothing extra, your plans cover it');
}

function renderAskCost() {
  const el = document.getElementById('estMeta');
  if (!el) return;
  if (typeof onlyThese === 'function' && JSON.stringify(onlyThese()) !== tableWho) renderCouncilTable();
  const how = typeof howToFor === 'function' && howToFor();
  if (how) {
    const lead = leadMember();
    el.textContent = how === 'lead' ? 'Only ' + lead.name + ' answers · ' + (lead.onPlan ? 'covered by your plan' : estimateAskCost({ seats: [lead], packetTokens: 2000, pricing: state.pricing, chat: true }).label) : 'Free. No AI is used for this answer';
    el.style.color = 'var(--muted)';
    return;
  }
  if (state.askMode === 'ideas' && typeof renderIdeaCast === 'function') return renderIdeaCast(el);
  const both = (words) => (typeof costOfBoth === 'function' ? costOfBoth(words) : words);
  if ((state.seats || []).some(s=>['custom','cursor'].includes(s.provider) || (s.provider === 'openrouter' && !state.pricing?.[s.model]))) {
    el.textContent = both(say('Usage or API charges may apply · Read-only'));
    el.style.color = 'var(--muted)';
    return;
  }
  if ((state.seats || []).every(onPlan)) {
    el.textContent = say('All seats in your plan · Read-only');
    el.style.color = 'var(--muted)';
    return;
  }
  const ensemble = computeEnsembleDepth();
  el.textContent = both(say('API credits: ' + ensemble.costLabel + ' · Read-only', 'Cost: ' + ensemble.costLabel));
  el.style.color = 'var(--amber, #fbbf24)';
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
    const candidates = state.catalog.filter((c) => c.provider === prov && paidBy({ provider: prov, model: c.value }) !== 'credits');
    const key = (c) => (paidBy({ provider: prov, model: c.value }) === 'plan' ? 0 : 1);
    candidates.sort((a, b) => key(a) - key(b) || Math.abs((a.weight || 2) - wantWeight) - Math.abs((b.weight || 2) - wantWeight));
    const chosen = candidates[0] || state.catalog[0];
    result.push({
      id: prov + '-' + lenses[i],
      provider: chosen.provider,
      model: chosen.value,
      reasoningEffort: effort,
      roleLens: lenses[i],
      temperature: 0.2,
    });
  }
  return result;
}

function applyDepthTier(t) {
  state.tier = t;
  if (t === 'variance') {
    const baseSeat = state.seats[0] || { provider: 'claude', model: 'anthropic/claude-sonnet-5.6' };
    const labelBase = baseSeat.provider[0].toUpperCase() + baseSeat.provider.slice(1);
    state.temperature = 0.7;
    state.seats = [1, 2, 3].map((n) => ({
      id: baseSeat.provider + '-run-' + n,
      label: labelBase + ' #' + n,
      provider: baseSeat.provider,
      model: baseSeat.model,
      reasoningEffort: baseSeat.reasoningEffort || 'medium',
      roleLens: 'neutral',
      temperature: 0.7,
    }));
    setToast(say('3× blind variance on ' + baseSeat.model, 'The same AI will answer 3 times, without seeing its other answers.'));
  } else {
    state.temperature = 0.2;
    const effort = t === 'heavy' ? 'high' : t === 'light' ? 'low' : 'medium';
    if (Array.isArray(state.seats) && state.seats.length > 0) {
      state.seats = state.seats.map((s) => ({ ...s, reasoningEffort: effort }));
    } else {
      state.seats = pickModelsForConnectedProviders(t);
    }
    if (typeof callMcpTool === 'function') {
      callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum }).catch(() => {});
    }
    const label = t === 'heavy' ? 'Deep thinking' : t === 'light' ? 'Fast thinking' : 'Balanced thinking';
    if (typeof setToast === 'function') setToast(say(label + ' applied to all ' + state.seats.length + ' seated chairs.', 'All ' + state.seats.length + ' members will now ' + (t === 'heavy' ? 'think hard.' : t === 'light' ? 'answer quickly.' : 'think for a normal time.')));
  }
  renderAll();
}

function formatActiveRosterSummary() {
  const counts = {};
  (state.seats || []).forEach((s) => {
    const p = String(s.provider || 'seat').toLowerCase();
    counts[p] = (counts[p] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([p, n]) => (p[0].toUpperCase() + p.slice(1)) + (n > 1 ? ' ×' + n : ''))
    .join(' · ');
}

/** Names an icon button, for the label on hover and for people who hear the page. */
function nameIcon(el, words) {
  if (!el || el.getAttribute('data-tip') === words) return;
  el.setAttribute('data-tip', words);
  el.setAttribute('aria-label', words);
}

function renderProviderAvatars() {
  const wrap = document.getElementById('providerAvatars');
  if (!wrap) return;
  wrap.innerHTML = '';
  const stack = document.createElement('span');
  stack.className = 'avatar-stack';
  const map = state.providers || {};
  const seats = Array.isArray(state.seats) && state.seats.length > 0 ? state.seats : [];
  seats.forEach((seat) => {
    const id = String(seat.provider || 'seat').toLowerCase();
    const info = map[id] || {};
    const badge = document.createElement('i');
    badge.textContent = id[0].toUpperCase();
    if (info.ready !== false) badge.className = 'seat-' + id;
    badge.title = say(seat.model || id, id[0].toUpperCase() + id.slice(1)) + (info.limitNote ? ' (' + info.limitNote + ')' : '');
    stack.appendChild(badge);
  });
  const txt = document.createElement('span');
  txt.textContent = formatActiveRosterSummary() || say('No seats configured');
  wrap.append(stack, txt);

  const statusEl = document.getElementById('seatApplyStatus');
  if (statusEl) {
    statusEl.textContent = say('Live roster: ' + (formatActiveRosterSummary() || 'None') + ' (' + seats.length + ' seat' + (seats.length === 1 ? '' : 's') + ')', 'At the table: ' + (formatActiveRosterSummary() || 'nobody yet'));
  }
}

// Keep unsent text in this tab only. Never reuse another folder's prompt or evidence.
const folderSessions = new Map();
const folderViews = new Map();
let folderRevision = 0;
let folderLoading = false;
let lastRepo = state.repoPath;
function folderKey(path) {
  return /^[a-z]:/i.test(path) ? path.toLowerCase() : path;
}
function currentFolder() {
  return folderKey(state.scope === 'general' ? '__general__' : state.repoPath);
}
function sessionForFolder(folderOverride = '') {
  const key = folderOverride ? folderKey(folderOverride) : currentFolder();
  if (typeof standaloneCfg !== 'undefined' && !standaloneCfg) return clientSessionId;
  if (!folderSessions.has(key)) {
    const storageKey = 'council-folder:' + key;
    let id = 'sess-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10));
    try {
      id = sessionStorage.getItem(storageKey) || id;
      sessionStorage.setItem(storageKey,id);
    } catch {}
    folderSessions.set(key,id);
  }
  return folderSessions.get(key);
}
let browsing = false;
/** Opens the normal Windows folder window. The folder picked there is one Council may read from then on. */
async function browseFolder() {
  if (browsing) return setToast('The folder window is already open.');
  browsing = true;
  renderRepoSelector();
  setToast('Pick a folder in the window that opens.');
  const res = await callMcpTool('council_browse_folder', {});
  browsing = false;
  renderRepoSelector();
  const picked = res.result?.structuredContent;
  if (!res.ok || !picked) return setToast(res.error || "The folder window couldn't be opened.", ['Browse again', browseFolder]);
  if (picked.cancelled) return setToast('No folder picked. Nothing has changed.');
  state.knownWorkspaces = picked.knownWorkspaces;
  // A question that is already typed was meant for this folder, so it comes along
  return selectFolder(picked.path, '', state.view === 'start' && Boolean(state.objective.trim()));
}
async function selectFolder(path, runId='', transferDraft=false) {
  const dest = folderKey(path);
  if (!dest) return;
  const cameFrom = state.scope === 'general' ? '__general__' : state.repoPath;
  toggleRail(false);
  if (dest === currentFolder() && !runId && !folderLoading && state.review && !transferDraft) {
    state.view = 'review';
    state.chamberReady = false;
    renderAll();
    return;
  }
  const revision = ++folderRevision;
  state.tablePlayback = false;
  state.attachedImages = [];
  state.vibeSteering = '';
  if (typeof renderContextAttachments === 'function') renderContextAttachments();
  const field = document.getElementById('northStar');
  const draft = state.objective;
  const empty = { activeGoalId:'', ideaOpen:'', parkedDraft:'', objective:'', view:'start', review:null, directive:null, verification:null,
    parentRunId:'', parentRunTitle:'', proseMarkdown:'', proseMode:false, chamberReady:false,
    unreadReview:false, unreadDirect:false, unreadShip:false, activeRawSeatIdx:0, showFullDetails:false,
    diffManifest:null, attachDiff:false, workAlong:null, pickFiles:false, dismissedResume:false, scroll:0, ideaBoard:null, ideaProblem:'', chat:null, chatAsk:'' };
  if (!folderLoading && currentFolder()) {
    const saved = {};
    for (const k of Object.keys(empty)) saved[k] = state[k];
    saved.scroll = field.scrollTop;
    if (draft || saved.review || saved.chat || saved.attachDiff || saved.directive || saved.verification || state.activity !== 'idle') folderViews.set(currentFolder(), saved);
  }
  const saved = folderViews.get(dest);
  if (transferDraft && saved?.objective && saved.objective !== draft) {
    setToast('A draft is already open there. Switch from the sidebar to resume it.');
    return;
  }
  const general = dest === '__general__';
  if (!general) lastRepo = path;
  const repoName = general ? 'General' : state.knownWorkspaces.find(w=>folderKey(w.path)===dest)?.name || path;
  Object.assign(state,empty,{repoPath:general?'':path,repoName,scope:general?'general':'repo',
    activity:'idle',activityMessage:'',liveProgress:null,branch:'',boundaries:[],driftAlerts:[],lastActiveSession:null,savedObjective:'',work:undefined,readable:undefined,files:undefined});
  field.value = '';
  folderLoading = true;
  field.disabled = true;
  renderAll();
  setToast(say('Opening ' + repoName + '…', general ? 'Opening…' : undefined));
  const res = await callMcpTool('council_workspace_view',{scope:state.scope,repo_path:state.repoPath,run_id:runId || saved?.review?.runId,session_id:sessionForFolder()});
  if (revision !== folderRevision) return;
  folderLoading = false;
  field.disabled = false;
  const data = res.result?.structuredContent;
  if (/authorization denied/.test(res.error || '') && standaloneCfg?.browse && folderKey(cameFrom) !== dest) {
    lastRepo = cameFrom === '__general__' ? '' : cameFrom;
    await selectFolder(cameFrom || '__general__');
    return setToast(say('Not allowed yet: ' + path, 'Council may not read that folder yet. Pick it yourself to allow it.'), ['Browse', browseFolder]);
  }
  if (!res.ok || !data) {
    setToast(res.error || 'Could not open workspace.');
    if (saved) Object.assign(state,saved);
  } else {
    Object.assign(state,data);
    if (saved) Object.assign(state,saved);
    if (runId || !saved || (!saved.review && !saved.objective && !saved.attachDiff)) {
      Object.assign(state,{review:data.review,view:data.review?'review':'start',chamberReady:false,
        directive:null,verification:null,proseMode:false,proseMarkdown:'',parentRunId:'',parentRunTitle:'',activeGoalId:data.review && typeof goalOfRun === 'function' ? goalOfRun(data.review.runId) : ''});
      if (!saved || !saved.objective || saved.objective === saved.review?.question) state.objective = data.review?.question || data.savedObjective || '';
    }
    if (transferDraft) Object.assign(state,{objective:draft,view:'start',attachDiff:false,diffManifest:null,
      parentRunId:'',parentRunTitle:'',activeGoalId:'',chamberReady:false,proseMode:false});
    setToast(say('Opened ' + repoName, general ? 'Your question is not about a project now.' : undefined));
  }
  field.value = state.objective;
  field.scrollTop = saved?.scroll || 0;
  if (state.askMode === 'ideas' && !state.ideaBoard) loadIdeaBoard();
  if (typeof persistTabState === 'function') persistTabState();
  renderAll();
  if (typeof refreshWork === 'function') refreshWork();
  if (typeof waiting !== 'undefined') for (const job of waiting.values()) showJob(job);
}

function appendHighlightedText(parent, text, query) {
  const str = String(text || '');
  const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) {
    parent.appendChild(document.createTextNode(str));
    return;
  }
  const escaped = terms.map((t) => t.replace(/[.*+?^\\x24{}()|[\\]\\\\]/g, '\\\\$&')).sort((a, b) => b.length - a.length);
  const re = new RegExp('(' + escaped.join('|') + ')', 'gi');
  str.split(re).forEach((part) => {
    if (!part) return;
    if (terms.includes(part.toLowerCase())) {
      const m = document.createElement('mark');
      m.className = 'match-hl';
      m.textContent = part;
      parent.appendChild(m);
    } else {
      parent.appendChild(document.createTextNode(part));
    }
  });
}

function renderReviewMatchCallout(r) {
  const box = document.getElementById('reviewMatchCallout');
  if (!box) return;
  const active = state.activeSearchMatch;
  if (!r || !active || active.runId !== r.runId || !active.query || !Array.isArray(active.snippets) || active.snippets.length === 0) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'match-callout-head';
  const title = document.createElement('span');
  title.textContent = say('Matched "' + active.query + '" in this review', 'Found "' + active.query + '" here');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn ghost';
  close.style.cssText = 'padding:1px 6px;font-size:12px;';
  close.setAttribute('aria-label', say('Dismiss search highlight'));
  close.textContent = '×';
  close.onclick = () => {
    state.activeSearchMatch = null;
    renderReviewMatchCallout(state.review);
  };
  head.append(title, close);
  box.appendChild(head);

  active.snippets.forEach((sn) => {
    const row = document.createElement('div');
    row.className = 'match-callout-item';
    const sec = document.createElement('span');
    sec.className = 'match-callout-sec';
    sec.textContent = sn.section + ':';
    row.appendChild(sec);
    appendHighlightedText(row, sn.text, active.query);
    box.appendChild(row);
  });
  box.classList.remove('hidden');
}

async function openHistoricalRun(runId, searchMatch = null) {
  state.activeSearchMatch = searchMatch;
  if (standaloneCfg) {
    const run = (Array.isArray(state.searchMatches) ? state.searchMatches : []).find((r) => r.runId === runId)
      || state.recentRuns.find((r) => r.runId === runId);
    if (run?.workspacePath) return selectFolder(run.workspacePath, runId);
    return setToast('Cannot identify this review’s workspace.');
  }
  toggleRail(false);
  if (!mcpHostReady) {
    setToast(say('Run ' + runId, 'Opened.'));
    return;
  }
  const res = await callMcpTool('council_open_run', { run_id: runId });
  if (res.ok && res.result?.structuredContent) {
    applyStructuredPayload(res.result.structuredContent, { autoSwitchView: true });
    setToast(say('Loaded review ' + runId, 'Opened.'));
  }
}

/** What is ticked in an answer, fixed together in one go. Only what a member can fix and nobody has dealt with since. */
function offerTicked(label, r, picked) {
  label.parentElement?.querySelector('.fix-ticked')?.remove();
  if (typeof standaloneCfg === 'undefined' || !standaloneCfg || typeof pointNow !== 'function') return;
  const keyOf = (i) => r.runId + '#warned' + i;
  const able = picked.filter((i) => r.fixers?.warned?.[i] && !pointNow(keyOf(i)));
  if (able.length < 2 || able.length > 8) return;
  const who = able.map((i) => nowFixes[keyOf(i)] || r.fixers.warned[i]);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'finding-act-btn fix-now fix-ticked';
  b.textContent = 'Fix these ' + able.length;
  const worker = who.find((w) => w.id === 'opus') || who[0];
  b.title = worker.name + ' does them together, on a separate copy. You decide whether to keep it.';
  b.onclick = () => fixPoints(able.map(keyOf), worker, b);
  label.after(b);
}
/** "Fix it" on one thing that was found, or what became of it since. False when nobody can fix it from here. */
function addFix(bar, r, kind, i) {
  if (typeof standaloneCfg === 'undefined' || !standaloneCfg || typeof pointNow !== 'function') return false;
  const key = (r.runId || '') + '#' + kind + i;
  const now = pointNow(key);
  const who = nowFixes[key] || r.fixers?.[kind]?.[i];
  if (!now && !who) return false;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'finding-act-btn fix-now';
  b.textContent = now ? now.words + (now.hash ? ' · ' + now.hash : '') : 'Fix it';
  b.title = now ? '' : who.name + ' does it on a separate copy. You decide whether to keep it.';
  b.disabled = Boolean(now && !now.runId && !now.hash);
  b.onclick = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (now?.runId) openWork({ runId: now.runId });
    else if (now?.hash) openCommit(now.hash);
    else fixPoints([key], who, b);
  };
  bar.prepend(b);
  return true;
}
function renderRailAndRecent() {
  // Workspaces in left rail
  const wsEl = document.getElementById('railWorkspaces');
  if (wsEl) {
    wsEl.innerHTML = '';
    const list = Array.isArray(state.knownWorkspaces) ? state.knownWorkspaces : [];
    list.forEach((ws) => {
      const btn = document.createElement('button');
      btn.className = 'rail-btn' + (state.scope === 'repo' && currentFolder() === folderKey(ws.path) ? ' active' : '');
      const av = document.createElement('span');
      av.className = 'ws-avatar';
      av.textContent = (ws.name || 'R')[0].toUpperCase();
      const lbl = document.createElement('span');
      lbl.textContent = ws.name;
      btn.append(av, lbl);
      btn.onclick = () => {
        if (standaloneCfg) return selectFolder(ws.path);
        state.scope = 'repo';
        state.repoPath = ws.path;
        state.repoName = ws.name;
        state.view = 'start';
        toggleRail(false);
        renderAll();
      };
      wsEl.appendChild(btn);
    });
    const genBtn = document.createElement('button');
    genBtn.className = 'rail-btn' + (state.scope === 'general' ? ' active' : '');
    const gav = document.createElement('span');
    gav.className = 'ws-avatar';
    gav.style.background = 'var(--soft)';
    gav.style.color = 'var(--accent)';
    gav.textContent = 'G';
    const glbl = document.createElement('span');
    glbl.textContent = say('General');
    genBtn.append(gav, glbl);
    genBtn.onclick = () => {
      if (standaloneCfg) return selectFolder('__general__');
      state.scope = 'general';
      state.attachDiff = false;
      state.view = 'start';
      toggleRail(false);
      renderAll();
    };
    wsEl.appendChild(genBtn);
  }

  // Real Recent Reviews (or highlighted search results) in left rail
  const q = String(state.searchQuery || '').trim();
  const isSearching = q.length > 0;
  let runs = isSearching && Array.isArray(state.searchMatches)
    ? state.searchMatches
    : (Array.isArray(state.recentRuns) ? state.recentRuns : []);
  // In the app the list is this project's own sessions, with what still waits above it. A search looks everywhere.
  const mine = typeof standaloneCfg !== 'undefined' && standaloneCfg && state.left;
  if (mine) runs = isSearching ? [...state.left.earlier.filter((r) => r.chatId && r.question.toLowerCase().includes(q.toLowerCase())), ...runs] : state.left.earlier;
  const railHist = document.getElementById('railHistory');
  if (railHist) {
    railHist.innerHTML = '';
    if (mine && !isSearching) drawSessions(railHist);
    else if (runs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sub';
      empty.style.padding = '4px 9px';
      empty.textContent = isSearching ? say('No matching reviews for "' + q + '"', 'Nothing found for "' + q + '"') : say('No saved reviews yet');
      railHist.appendChild(empty);
    } else {
      runs.slice(0, mine ? 60 : 15).forEach((r) => {
        const btn = document.createElement('button');
        btn.className = 'rail-btn'
          + (state.view === 'review' && state.review?.runId === r.runId ? ' active' : '')
          + (isSearching ? ' search-hit' : '');
        const wrap = document.createElement('div');
        wrap.className = 'rail-run';
        const t = document.createElement('span');
        t.className = 'rail-run-title';
        if (isSearching) appendHighlightedText(t, r.title || r.question || r.runId, q);
        else t.textContent = r.title || r.question || r.runId;
        t.title = r.question || r.runId;
        const m = document.createElement('span');
        m.className = 'rail-run-meta';
        const isStarred = Boolean(state.journalMeta?.starred?.[r.runId]);
        m.textContent = (isStarred ? '★ ' : '') + say(r.repoName + ' · ' + r.respondedCount + '/' + r.totalSeats, say(r.repoName) + ' · ' + r.respondedCount + (r.respondedCount === 1 ? ' answer' : ' answers'));
        const day = r.createdAt ? new Date(r.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
        if (r.chatId) m.textContent = 'With your Lead · ' + day;
        else if (mine && !isSearching) m.textContent = (isStarred ? '★ ' : '') + ({ done: 'Done · ', kept: 'Work kept · ' }[r.state] || 'Council · ') + day;
        if (mine && r.needs) m.textContent += ' · ' + r.needs + ' still needed';
        wrap.append(t, m);
        if (isSearching && Array.isArray(r.snippets) && r.snippets.length > 0) {
          const sn = document.createElement('div');
          sn.className = 'rail-snippet';
          appendHighlightedText(sn, r.snippets[0].section + ': ' + r.snippets[0].text, q);
          wrap.appendChild(sn);
        }
        btn.appendChild(wrap);
        btn.onclick = () => (mine && (r.chatId || !isSearching) ? openWork(r) : openHistoricalRun(
          r.runId,
          isSearching ? { runId: r.runId, query: q, snippets: r.snippets || [] } : null
        ));
        railHist.appendChild(btn);
      });
    }
  }
}

function renderNavTabs() {
  const hasAny = Boolean(state.review || state.directive || state.verification || state.ideaBoard);
  const bar = document.getElementById('navTabs');
  bar.classList.toggle('hidden', !hasAny || Boolean(state.paused));
  if (!hasAny) return;
  const tabRev = document.getElementById('tabReview');
  const tabDir = document.getElementById('tabDirect');
  const tabShip = document.getElementById('tabShip');
  tabRev.classList.toggle('hidden', !state.review);
  tabDir.classList.toggle('hidden', !state.directive);
  document.getElementById('tabIdeas')?.classList.toggle('hidden', !state.ideaBoard);
  tabShip.classList.toggle('hidden', !state.verification);

  tabRev.classList.toggle('has-new', Boolean(state.unreadReview) && state.view !== 'review' && !state.tablePlayback);
  tabRev.textContent = state.unreadReview && state.view !== 'review' ? say('Read Report (New)') : 'Review';
  tabDir.classList.toggle('has-new', Boolean(state.unreadDirect) && state.view !== 'direct');
  tabDir.textContent = state.unreadDirect && state.view !== 'direct' ? say('Directive (New)') : say('Directive');
  tabShip.classList.toggle('has-new', Boolean(state.unreadShip) && state.view !== 'ship');
  tabShip.textContent = state.unreadShip && state.view !== 'ship' ? say('Verify (New)') : say('Verify');

  bar.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', !state.proseMode && btn.dataset.view === state.view);
  });
}

function renderConvergenceChamber() {
  const chamber = document.getElementById('chamberCard');
  const composer = document.getElementById('composerCard');
  if (!chamber || !composer) return;
  const active = !state.paused && (state.activity === 'reviewing' || state.activity === 'synthesizing');
  const ready = !state.paused && !active && Boolean(state.chamberReady) && Boolean(state.review);
  chamber.classList.toggle('hidden', !active && !ready);
  composer.classList.toggle('receded', active);
  if (typeof renderCouncilTable === 'function') renderCouncilTable();
  const readyBar = document.getElementById('chamberReadyActions');
  if (readyBar) readyBar.classList.toggle('hidden', !ready);
  if (!active && !ready) return;

  const isSynth = state.activity === 'synthesizing' || state.liveProgress?.phase === 'synthesizing';
  const forIdeas = state.askMode === 'ideas' && active;
  chamber.classList.toggle('reviewing', active && !isSynth);
  chamber.classList.toggle('synthesizing', active && isSynth);
  document.getElementById('chamberTitle').textContent = ready
    ? say('Review ready (' + (state.review.respondedCount || 0) + '/' + (state.review.totalSeats || 0) + ' complete)', 'Your answer is ready')
    : isSynth
      ? say('Converging into one direction')
      : forIdeas ? 'Coming up with ideas' : state.asking ? state.asking[0].name + ' is answering' : say('Council is reviewing');
  const liveNoteEl = document.getElementById('chamberLiveNote');
  const liveTextEl = document.getElementById('chamberLiveText');
  const progTrackEl = document.getElementById('chamberProgressTrack');
  if (liveNoteEl && liveTextEl && progTrackEl) {
    liveNoteEl.classList.toggle('hidden', !active);
    progTrackEl.classList.toggle('hidden', !active);
    if (active) {
      const doneN = (Array.isArray(state.liveProgress?.seats) ? state.liveProgress.seats : []).filter((s) => s.status === 'complete').length;
      const totN = (Array.isArray(state.liveProgress?.seats) && state.liveProgress.seats.length) || state.seats.length || 3;
      liveTextEl.textContent = isSynth
        ? say('Still working — weaving ' + (doneN || totN) + ' independent answers into one clear direction…', 'Turning ' + (doneN || totN) + ' answers into one clear next step…')
        : forIdeas ? 'Thinking of many, keeping the best three…' : state.asking ? 'Only one member is needed for this…'
        : say('Still working — ' + doneN + ' of ' + totN + ' experts finished so far…', doneN + ' of ' + totN + ' have answered so far…');
    }
  }

  let seats = Array.isArray(state.liveProgress?.seats) && state.liveProgress.seats.length > 0
    ? state.liveProgress.seats
    : (state.asking || forIdeas ? state.seats.filter((s, i) => (state.asking ? state.asking.some((m) => m.chair === i) : state.ideaChairs.includes(i))) : state.seats).map((s, i) => ({
        seatKey: s.id || ('s' + i),
        provider: s.provider,
        label: s.label || (s.provider[0].toUpperCase() + s.provider.slice(1)),
        status: 'reviewing',
        durationMs: 0,
      }));

  // Completion clears liveProgress. Restore the actual run, never the current picker.
  if (ready) {
    const review = state.review;
    const finished = (review.rawSeats || []).map(s => ({
      ...s, seatKey: s.id, status: 'complete',
    }));
    const failed = (review.failures || []).map(s => ({
      ...s, provider: s.provider || s.id || 'Reviewer', status: s.status === 'cooldown' || s.isQuota ? 'cooldown' : 'failed',
    }));
    const order = s => Number(s.seatKey?.split('-').pop()) || Infinity;
    const finalRows = finished.concat(failed).sort((a, b) => order(a) - order(b));
    if (finalRows.length) seats = finalRows;
    else {
      const allDone = review.totalSeats === seats.length && review.respondedCount === seats.length;
      seats = seats.map(s => ({ ...s, status: allDone ? 'complete' : 'unknown', durationMs: 0 }));
    }
  }

  // Settle individual rings as each real reviewer finishes!
  [0, 1, 2].forEach((idx) => {
    const orbit = document.getElementById('orbit' + idx);
    if (!orbit) return;
    const st = seats[idx]?.status;
    orbit.classList.toggle('settled', ready || st === 'complete' || isSynth);
  });

  const listEl = document.getElementById('chamberList');
  listEl.innerHTML = '';
  seats.forEach((s) => {
    const row = document.createElement('div');
    row.className = 'chamber-row';
    const left = document.createElement('span');
    left.className = 'chamber-seat';
    const dot = document.createElement('span');
    dot.className = 'm-dot';
    dot.style.width = '7px';
    dot.style.height = '7px';
    dot.style.borderRadius = '999px';
    const tone = seatToneClass(s.provider || s.label);
    dot.style.background = tone === 'claude' ? 'var(--seat-claude)' : tone === 'codex' ? 'var(--seat-codex)' : 'var(--seat-gemini)';
    left.append(dot, document.createTextNode(String(s.label || s.provider).replace(/^[a-z]/, (c) => c.toUpperCase())));

    const right = document.createElement('span');
    right.className = 'chamber-status' + (s.status === 'complete' ? ' done' : '');
    if (s.status === 'complete') {
      right.textContent = say('Finished') + (s.durationMs && !isGuided() ? ' · ' + (s.durationMs / 1000).toFixed(1) + 's' : '');
    } else if (s.status === 'cooldown') {
      right.textContent = s.note || 'Hit its usage limit';
    } else if (s.status === 'failed') {
      right.textContent = say('Unavailable');
    } else if (ready || isSynth) {
      right.textContent = say('Status unavailable');
    } else {
      right.className += ' working';
      right.textContent = forIdeas ? 'Thinking' : state.attachDiff || state.workAlong ? say('Reviewing changes') : say('Reviewing');
    }
    row.append(left, right);
    listEl.appendChild(row);
  });
}

function renderViewSwitch() {
  const pausedOn = Boolean(state.paused);
  const proseOn = Boolean(state.proseMode) && !pausedOn;
  const actBar = document.getElementById('activityBar');
  const busy = !pausedOn && state.activity && state.activity !== 'idle';
  document.body.classList.toggle('consulting', Boolean(busy));
  if (actBar) {
    actBar.classList.toggle('hidden', !busy || state.view === 'start');
    if (busy) {
      document.getElementById('activityText').textContent = say(state.activityMessage) || say('Consulting Council...');
    }
  }
  renderConvergenceChamber();
  document.getElementById('pausedView').classList.toggle('hidden', !pausedOn);
  document.getElementById('proseView').classList.toggle('hidden', !proseOn);
  document.getElementById('viewStart').classList.toggle('hidden', pausedOn || proseOn || state.view !== 'start');
  document.getElementById('viewReview').classList.toggle('hidden', pausedOn || proseOn || state.view !== 'review');
  document.getElementById('viewDirect').classList.toggle('hidden', pausedOn || proseOn || state.view !== 'direct');
  document.getElementById('viewShip').classList.toggle('hidden', pausedOn || proseOn || state.view !== 'ship');
  document.getElementById('viewPrompts')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'prompts');
  document.getElementById('viewShiplist')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'shiplist');
  document.getElementById('viewIdeas')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'ideas');
  document.getElementById('viewNeeded')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'needed');
  document.getElementById('viewIdea')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'idea');
  document.getElementById('viewChanges')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'changes');
  document.getElementById('viewSession')?.classList.toggle('hidden', pausedOn || proseOn || state.view !== 'session');
  document.getElementById('railNeededBtn')?.classList.toggle('active', state.view === 'needed');
  document.getElementById('railPromptsBtn')?.classList.toggle('active', state.view === 'prompts');
  document.getElementById('railShiplistBtn')?.classList.toggle('active', state.view === 'shiplist');
  document.getElementById('railNewBtn')?.classList.toggle('active', state.view === 'start');
  document.getElementById('toggleProseBtn').textContent = proseOn ? say('Panel') : say('Prose');
  if (proseOn) {
    document.getElementById('proseBody').textContent =
      state.proseMarkdown || document.getElementById('nextPrompt')?.value || say('No prose report loaded yet.');
  }
  renderNavTabs();
}

function renderDirectView() {
  const d = state.directive;
  if (!d) return;
  const rawType = String(d.directive_type || 'implementation').toLowerCase();
  const typeLabels = {
    implementation: say('Ready-to-Execute Fix Prompt'),
    investigation: say('Ready-to-Execute Investigation Prompt'),
    decision_request: say('Decision Required Before Editing'),
  };
  document.getElementById('directTypeBadge').textContent = typeLabels[rawType] || say('Ready-to-Execute ' + rawType.toUpperCase() + ' Prompt', 'Instructions for your AI');
  document.getElementById('directExecutor').textContent = d.recommended_executor ? say('Target: ' + d.recommended_executor, '') : '';
  const withheldEl = document.getElementById('directWithheld');
  if (d.authorization_withheld) {
    withheldEl.classList.remove('hidden');
    withheldEl.textContent = say('Authorization withheld: model prose conflicted with preserved boundaries.');
  } else {
    withheldEl.classList.add('hidden');
  }
  const execRecEl = document.getElementById('directExecRec');
  const rec = d.execution_recommendation;
  if (execRecEl) {
    execRecEl.innerHTML = '';
    if (rec && rec.label) {
      execRecEl.classList.remove('hidden');
      const topRow = document.createElement('div');
      topRow.className = 'exec-rec-top';
      const badge = document.createElement('span');
      badge.className = 'exec-rec-badge ' + (rec.tier === 'fast' || rec.tier === 'balanced' || rec.tier === 'flagship' ? rec.tier : 'balanced');
      badge.textContent = say('Model to run this fix: ' + rec.label, 'Which AI to use: ' + ({ fast: 'a quick, low-cost one is enough', flagship: 'the strongest one you have' }[rec.tier] || 'an all-round one'));
      topRow.appendChild(badge);

      const modelsSpan = document.createElement('span');
      modelsSpan.className = 'exec-rec-models';
      modelsSpan.textContent = Array.isArray(rec.models) ? rec.models.join(' · ') : '';
      topRow.appendChild(modelsSpan);

      if (rec.topic && rec.topic.label && rec.topic.id !== 'general' && !isGuided()) {
        const topicSpan = document.createElement('span');
        topicSpan.className = 'chip';
        topicSpan.style.cssText = 'font-size:10.5px;padding:1px 7px;';
        topicSpan.textContent = rec.topic.label;
        topRow.appendChild(topicSpan);
      }

      const hasPlanCli = Object.values(state.providers || {}).some((p) => p && p.ready && p.billingType === 'plan');
      if (hasPlanCli && rec.tier !== 'flagship') {
        const planSpan = document.createElement('span');
        planSpan.className = 'exec-rec-plan';
        planSpan.textContent = say('· Or run on your Plan CLI ($0)');
        topRow.appendChild(planSpan);
      }
      execRecEl.appendChild(topRow);

      if (rec.reason) {
        const reasonEl = document.createElement('div');
        reasonEl.className = 'exec-rec-reason';
        reasonEl.textContent = say(rec.reason, { fast: 'This is a small, clear job, so there is no need to pay for a stronger one.', flagship: 'A mistake here could be costly or hard to spot, so it is worth the best one.' }[rec.tier] || 'There is a bit to get right here, but it does not need the strongest one.');
        execRecEl.appendChild(reasonEl);
      }
      if (rec.supervision) {
        const supEl = document.createElement('div');
        supEl.className = 'exec-rec-supervision';
        supEl.textContent = say(rec.supervision);
        execRecEl.appendChild(supEl);
      }
    } else {
      execRecEl.classList.add('hidden');
    }
  }
  const promptParts = [d.directive_body || ''];
  if (Array.isArray(d.verified_findings) && d.verified_findings.length) {
    promptParts.push('', say('Key findings to address:'), ...d.verified_findings.map((f) => '- ' + f));
  }
  if (Array.isArray(d.acceptance_criteria) && d.acceptance_criteria.length) {
    promptParts.push('', say('Acceptance criteria:'), ...d.acceptance_criteria.map((c) => '- ' + c));
  }
  if (Array.isArray(d.preserved_constraints) && d.preserved_constraints.length) {
    promptParts.push('', say('Constraints (must preserve):'), ...d.preserved_constraints.map((c) => '- ' + c));
  }
  document.getElementById('directBody').value = promptParts.join('\\n').trim();
  const chips = document.getElementById('directConstraints');
  chips.innerHTML = '';
  (d.preserved_constraints || []).forEach((c) => {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = c;
    chips.appendChild(span);
  });
}

function seatToneClass(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('claude')) return 'claude';
  if (n.includes('codex') || n.includes('gpt') || n.includes('openai')) return 'codex';
  if (n.includes('gemini')) return 'gemini';
  return '';
}

function renderParticipantBreakdown(r, isDev) {
  const el = document.getElementById('participantBreakdown');
  if (!el || !r) return;
  const raw = Array.isArray(r.rawSeats) ? r.rawSeats : [];
  const failures = Array.isArray(r.failures) ? r.failures : [];
  const configuredKeys = Object.entries(state.providers || {})
    .filter(([, info]) => info && info.ready)
    .map(([k]) => k[0].toUpperCase() + k.slice(1));
  const actualNames = raw.map((s) => s.provider || s.id).filter(Boolean);
  const failedNames = failures.map((f) => (f.provider || f.id || 'Reviewer').replace(/^[a-z]/, (c) => c.toUpperCase()) + (f.status === 'cooldown' || f.isQuota
    ? ' (' + (f.note && Date.parse(f.resetAtIso) > Date.now() ? f.note[0].toLowerCase() + f.note.slice(1) : f.note || f.isQuota ? 'hit its usage limit' : 'cooldown') + ')'
    : f.timedOut ? ' (ran out of time)' : ' (gave no answer)'));
  const actualLower = new Set(actualNames.map((n) => String(n).toLowerCase().split(/\s+/)[0]));
  const failedLower = new Set(failures.map((f) => String(f.provider || f.id || '').toLowerCase().split(/\s+/)[0]));
  const notIncluded = configuredKeys.filter((c) => !actualLower.has(c.toLowerCase()) && !failedLower.has(c.toLowerCase()));

  el.innerHTML = '';
  const actualSpan = document.createElement('span');
  const actualStrong = document.createElement('strong');
  actualStrong.textContent = 'Participated: ';
  actualSpan.append(actualStrong, document.createTextNode(actualNames.length ? actualNames.join(', ') : 'None'));
  el.appendChild(actualSpan);

  if (configuredKeys.length > 0) {
    const cfgSpan = document.createElement('span');
    cfgSpan.textContent = '· Configured: ' + configuredKeys.join(', ');
    el.appendChild(cfgSpan);
  }
  if (failedNames.length > 0) {
    const failSpan = document.createElement('span');
    failSpan.textContent = '· Unavailable: ' + failedNames.join(', ');
    el.appendChild(failSpan);
  } else if (notIncluded.length > 0) {
    const skipSpan = document.createElement('span');
    skipSpan.textContent = '· Not included: ' + notIncluded.join(', ');
    el.appendChild(skipSpan);
  }
  if (isDev && Array.isArray(r.allowedProviders) && r.allowedProviders.length > 0) {
    const ceilSpan = document.createElement('span');
    ceilSpan.textContent = '· Allowed ceiling: ' + r.allowedProviders.join(', ');
    el.appendChild(ceilSpan);
  }
  el.classList.remove('hidden');
}

function renderDeveloperMeta(r, isDev) {
  const panel = document.getElementById('devMetaPanel');
  if (!panel) return;
  if (!isDev || !r) {
    panel.classList.add('hidden');
    panel.innerHTML = '';
    return;
  }
  panel.innerHTML = '';
  const addRow = (pairs) => {
    const row = document.createElement('div');
    row.className = 'dev-meta-row';
    pairs.forEach(([label, val]) => {
      if (!val) return;
      const item = document.createElement('span');
      const strong = document.createElement('strong');
      strong.textContent = label + ': ';
      item.append(strong, document.createTextNode(String(val)));
      row.appendChild(item);
    });
    if (row.childNodes.length) panel.appendChild(row);
  };

  addRow([
    ['Run', r.runId || 'unsaved'],
    ['Parent', r.parentRunId || 'none'],
    ['Workspace', r.workspacePath || state.repoPath || 'General'],
    ['Branch', state.branch || 'n/a'],
    ['Workstream', r.workstreamId || state.workstreamId || 'unassigned'],
  ]);

  const manifest = r.manifest || {};
  const filesList = Array.isArray(manifest.includedFiles) && manifest.includedFiles.length
    ? manifest.includedFiles.join(', ')
    : 'none';
  const diffInfo = manifest.diffHunks ? ((manifest.diffMode || 'diff') + ' (' + manifest.diffHunks + ' hunks)') : 'none';
  const verStatus = state.verification
    ? ((state.verification.demonstrated_regressions || []).length ? 'Failed / regressions' : 'Verified')
    : 'Not yet verified';
  addRow([
    ['Files inspected', filesList],
    ['Diff', diffInfo],
    ['Verification', verStatus],
    ['Cost', r.decisionBrief?.cost?.label || ((r.rawSeats || []).every((s) => /-cli/.test(s.model || '')) ? 'Covered by your plans' : 'Not reported')],
    ['Authority', 'Read-only presentation (permissions unchanged)'],
  ]);

  const raw = Array.isArray(r.rawSeats) ? r.rawSeats : [];
  if (raw.length) {
    addRow([
      ['Models & timing', raw.map((s) => (s.provider || s.id) + ' (' + (s.model || 'default') + ', ' + (((s.durationMs || 0) / 1000).toFixed(1)) + 's)').join(' · ')],
    ]);
  }

  const cited = [];
  raw.forEach((s) => {
    (s.parsed?.bugs_or_risks || []).forEach((b) => {
      if (b && (b.location || b.issue)) {
        cited.push('[' + String(b.severity || 'med').toUpperCase() + '] ' + (b.location ? b.location + ' — ' : '') + (b.issue || ''));
      }
    });
  });
  if (cited.length) {
    const lbl = document.createElement('strong');
    lbl.textContent = 'Cited paths & findings:';
    const ul = document.createElement('ul');
    ul.className = 'dev-meta-list';
    cited.slice(0, 8).forEach((line) => {
      const li = document.createElement('li');
      li.textContent = line;
      ul.appendChild(li);
    });
    panel.append(lbl, ul);
  }
  if (Array.isArray(r.integrityNotes) && r.integrityNotes.length) {
    addRow([['Integrity notes', r.integrityNotes.join(' · ')]]);
  }
  panel.classList.remove('hidden');
}

function checkMark(item) {
  const found = item?.codeCheck?.status === 'found';
  const wrong = item?.codeCheck?.why === 'not_found';
  const mark = document.createElement('span');
  mark.className = 'check-mark' + (found ? ' found' : wrong ? ' wrong' : '');
  mark.textContent = say(item?.checkNote || 'Not checked');
  if (item?.codeCheck?.quote) mark.title = item.codeCheck.quote;
  return mark;
}

// Each model's own position, side by side, before any advice
function renderSides(r) {
  const el = document.getElementById('sidesPanel');
  if (!el) return;
  el.innerHTML = '';
  const brief = r.decisionBrief || {};
  const splits = (brief.disagreements || []).filter((d) => Array.isArray(d.sides));
  const answers = splits.length ? [] : (brief.answers || []).filter((a) => a.stance);
  el.classList.toggle('hidden', !splits.length && !answers.length);
  const add = (parent, cls, text) => {
    const d = document.createElement('div');
    d.className = cls;
    d.textContent = text;
    parent.appendChild(d);
    return d;
  };
  const grid = (sides) => {
    const g = add(el, 'sides', '');
    sides.forEach((s) => {
      const box = add(g, 'side', '');
      const tag = document.createElement('span');
      tag.className = 'seat-tag ' + seatToneClass(s.reviewer);
      tag.textContent = s.reviewer;
      box.appendChild(tag);
      add(box, 'side-said', s.stance);
      if (!standaloneCfg || !seatOf(s.reviewer)) return;
      const ask = document.createElement('button');
      ask.type = 'button';
      ask.className = 'btn ghost side-ask';
      ask.textContent = 'Ask only ' + memberName({ seat: s.reviewer });
      ask.onclick = () => askOnly(s.reviewer, s.stance);
      box.appendChild(ask);
    });
  };
  if (answers.length) {
    const failed = brief.comparison === 'not_compared';
    add(el, 'mini-head', failed ? 'Not compared' : answers.length > 1 ? 'What each one said' : 'The one answer');
    if (failed) add(el, 'sides-topic', say('The step that compares the answers failed, so here is each one on its own.'));
    grid(answers);
    return;
  }
  if (splits.length) add(el, 'mini-head', behindStep(r) ? 'They agree on the step, but not on this' : 'Where they disagree');
  splits.forEach((d) => {
    add(el, 'sides-topic', d.topic || 'Disagreement');
    grid(d.sides);
    if (d.silent && d.silent.length) add(el, 'sub', d.silent.join(' and ') + " didn't take a side.");
    if (d.settleCheck) add(el, 'sides-settle', 'To settle it: ' + d.settleCheck);
  });
  if (splits.length && brief.nextAction?.askAgain && !r.work) {
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn';
    again.textContent = say('Ask them again about this', 'Ask them again about this');
    again.onclick = () => askThemAgain(r);
    el.appendChild(again);
  }
}

/** A follow-up for one member. Only that one is asked, and only that one is paid for. */
function askOnly(who, said) {
  beginFollowUp();
  state.onlyFor = { run: state.review.runId, who };
  state.parentRunTitle = who + say(' follow-up', "'s answer");
  state.objective = say('Explain your point more clearly and show the exact next step: "', 'Can you explain this more simply, and tell me exactly what to do next? "') + String(said || '').slice(0, 120) + '"';
  renderAll();
  const f = document.getElementById('northStar');
  f.value = state.objective;
  f.focus();
}

function extractReviewDeliverable(r) {
  if (!r) return '';
  const direct = String(r.deliverable || r.synthesis?.deliverable || '').trim();
  if (direct.length >= 40) return direct;
  const q = String(r.question || '').toLowerCase();
  const wantsDeliverable = /prompt craft|prompt for|write a|draft a|create a prompt|ready-to-use prompt|converge on one/.test(q);
  if (!wantsDeliverable) return '';
  const seats = Array.isArray(r.rawSeats) ? r.rawSeats : [];
  const candidates = seats
    .map((s) => String(s?.parsed?.recommended_action || '').trim())
    .filter((txt) => txt.length >= 80)
    .sort((a, b) => b.length - a.length);
  return candidates[0] || '';
}

function renderReviewView() {
  const r = state.review;
  if (!r) return;
  const isDev = state.detailLevel === 'technical';
  const question = String(r.question || '').trim();
  const questionBox = document.getElementById('reviewQuestion');
  if (questionBox.dataset.run !== r.runId) {
    questionBox.dataset.run = r.runId;
    questionBox.open = false;
    document.getElementById('clipboardFeedback').textContent = '';
  }
  questionBox.hidden = !question;
  document.getElementById('questionTitle').textContent =
    r.influencedRound ? 'Second round · ' + truncateWordsUi(question.replace(/^Second round: /, ''), 85)
      : (r.parentRunId ? 'Your follow-up · ' : 'Your question · ') + (typeof truncateWordsUi === 'function' ? truncateWordsUi(question, 110) : question);
  document.getElementById('questionBody').textContent = question;
  const needsCode = standaloneCfg && state.scope === 'repo' &&
    Boolean(r.evidenceProvenance?.summaryOnly || r.decisionBrief?.summaryOnly);
  document.getElementById('reviewCodeBtn').classList.toggle('hidden', !needsCode);
  document.getElementById('followUpFromReviewBtn').classList.toggle('primary', !needsCode);
  document.getElementById('reviewRunMeta').textContent = isDev
    ? (r.respondedCount || 0) + '/' + (r.totalSeats || 0) + (r.influencedRound ? ' in round 2 · ' : ' blind · ') + (r.manifest?.filesTotal ? 'read ' + readOf(r.manifest) + ' · ' : '') + (r.runId || '')
    : (r.respondedCount || 0) + ' of ' + (r.totalSeats || 0) + ' answered' + (r.manifest?.filesTotal ? ' · read ' + readOf(r.manifest) : '') + (r.decisionBrief?.cost ? ' · cost ' + r.decisionBrief.cost.label : '');
  const headline = document.getElementById('reviewDoFirst');
  headline.textContent = r.work?.step || r.doFirst || say('Review findings below.', r.respondedCount ? undefined : 'Get one of the members ready, then ask again.');
  headline.classList.toggle('long', headline.textContent.length > 120);
  const leftOut = document.getElementById('reviewLeftOut');
  leftOut.textContent = r.decisionBrief?.leftOut || '';
  leftOut.classList.toggle('hidden', !leftOut.textContent);

  const delivText = extractReviewDeliverable(r);
  const delivBox = document.getElementById('deliverableBox');
  const delivBody = document.getElementById('deliverableBody');
  const delivBtn = document.getElementById('copyDeliverableBtn');
  if (delivBox && delivBody) {
    delivBox.classList.toggle('hidden', !delivText);
    delivBody.textContent = delivText;
    if (delivBtn) {
      delivBtn.onclick = async () => {
        if (typeof copyReviewText === 'function') await copyReviewText(delivText);
        if (typeof flashCopiedBtn === 'function') flashCopiedBtn(delivBtn, '✓ Copied!');
        if (typeof setToast === 'function') setToast('Copied ready-to-use prompt to clipboard.');
      };
    }
  }
  const sendNextBtn = document.getElementById('sendNextActionBtn');
  if (sendNextBtn) {
    const canSend = !standaloneCfg && mcpHostReady && hostCapabilities && hostCapabilities.message;
    sendNextBtn.textContent = canSend ? say('Send next step to chat →') : say('Use next step in table →');
  }
  const cert = (r.decisionBrief && r.decisionBrief.certainty) || (() => {
    const resp = Number(r.respondedCount || (r.rawSeats || []).length || 0);
    const tot = Math.max(Number(r.totalSeats || 0), resp + (r.failures || []).length);
    const single = resp <= 1;
    const summaryOnly = Boolean(r.evidenceProvenance?.summaryOnly || r.decisionBrief?.summaryOnly);
    const conflictCount = (r.conflicts || []).length;
    const hasOpenDisagreement = conflictCount > 0;
    const rawPct = resp === 0 ? 0 : single ? (summaryOnly ? 18 : 25) : Math.min(96, Math.max(15, Math.round((resp / Math.max(1, tot)) * 45) + (hasOpenDisagreement ? 20 : 38) + (summaryOnly ? 5 : 15)));
    const pct = hasOpenDisagreement ? Math.min(rawPct, 72) : rawPct;
    const whyMissing = (r.failures || []).map((f) => {
      const seat = f.seatLabel || f.provider || f.id || 'Seat';
      const raw = String(f.error || f.note || 'Did not respond');
      const pKey = String(f.provider || seat).toLowerCase();
      const links = {
        gemini: { label: 'Add credits in AI Studio', url: 'https://aistudio.google.com/projects' },
        claude: { label: 'Add credits in Anthropic Console', url: 'https://console.anthropic.com/settings/billing' },
        codex: { label: 'Check Codex / OpenAI billing', url: 'https://platform.openai.com/settings/organization/billing/overview' },
        openrouter: { label: 'Add credits in OpenRouter', url: 'https://openrouter.ai/credits' },
        deepseek: { label: 'Add credits in DeepSeek', url: 'https://platform.deepseek.com/top_up' },
        grok: { label: 'Add credits in xAI Console', url: 'https://console.x.ai/' },
        qwen: { label: 'Check Qwen billing', url: 'https://dashscope.console.aliyun.com/' },
      };
      const mk = Object.keys(links).find((k) => pKey.includes(k)) || '';
      const info = mk ? links[mk] : null;
      let reason = raw;
      let actionUrl = '';
      let actionLabel = '';
      if (/402|credit|billing|prepayment|depleted|insufficient_quota|balance/i.test(raw)) {
        reason = 'Out of prepaid credits or billing balance';
        if (info) { actionUrl = info.url; actionLabel = info.label; }
      } else if (f.isQuota || f.status === 'cooldown' || /limit|quota|rate|429/i.test(raw)) {
        reason = 'Hit usage limit or cooldown';
        if (info) { actionUrl = info.url; actionLabel = info.label; }
      } else if (/timeout|timed out|abort/i.test(raw)) {
        reason = 'Timed out before finishing';
      } else if (/auth|key|login|token|401|403/i.test(raw)) {
        reason = 'Needs sign-in or a valid API key';
        if (info) { actionUrl = info.url; actionLabel = info.label; }
      }
      return { seat, provider: mk || pKey, reason, actionUrl, actionLabel };
    });
    const band = single ? 'low' : (!hasOpenDisagreement && pct >= 78) ? 'high' : pct >= 55 ? 'medium' : 'low';
    return {
      pct,
      band,
      singleVoice: single,
      label: resp === 0
        ? 'No response'
        : single
          ? 'Single voice — no consensus'
          : hasOpenDisagreement
            ? (band === 'medium' ? 'Moderate consensus — open disagreement' : 'Low certainty — split or partial')
            : band === 'high'
              ? 'Strong consensus'
              : band === 'medium'
                ? 'Moderate consensus'
                : 'Low certainty — split or partial',
      shortReason: single
        ? 'Only ' + resp + ' of ' + Math.max(1, tot) + ' seated members responded. Treat this as one opinion, not council consensus.'
        : resp + ' of ' + Math.max(1, tot) + ' seated members responded' + (conflictCount ? ', ' + conflictCount + ' open ' + (conflictCount === 1 ? 'disagreement remains.' : 'disagreements remain.') : ' with aligned reasoning.'),
      whyMissing,
    };
  })();
  const heroEl = document.getElementById('certaintyHero');
  if (heroEl) heroEl.classList.toggle('single-voice', Boolean(cert.singleVoice));
  const pillEl = document.getElementById('certaintyPill');
  if (pillEl) {
    pillEl.className = 'certainty-pill ' + (cert.band || 'medium');
    pillEl.textContent = say(cert.pct + '% Certainty · ' + cert.label, howSure(cert));
  }
  const reasonEl = document.getElementById('certaintyReason');
  if (reasonEl) reasonEl.textContent = cert.shortReason || '';
  if (typeof renderReviewTelemetry === 'function') renderReviewTelemetry(r);
  if (typeof renderGuidedGovernance === 'function') renderGuidedGovernance(r, isDev, cert);
  if (typeof renderWork === 'function') renderWork(r);
  const whyEl = document.getElementById('certaintyWhyBox');
  if (whyEl) {
    const missing = (Array.isArray(cert.whyMissing) ? cert.whyMissing : []).map((m) => (typeof missNow === 'function' ? missNow(r, m) : m));
    const showWhy = Boolean(cert.singleVoice || missing.length > 0);
    whyEl.classList.toggle('hidden', !showWhy);
    whyEl.innerHTML = '';
    if (showWhy) {
      const h = document.createElement('strong');
      h.textContent = cert.singleVoice ? say('Why only 1 seat responded:') : say('Why not all seated members responded:');
      whyEl.appendChild(h);
      if (missing.length > 0) {
        const chairOneProv = (state.seats && state.seats[0]?.provider) || 'claude';
        missing.forEach((m) => {
          const scene = document.createElement('div');
          scene.className = 'confess-scene';
          const stageWrap = document.createElement('span');
          stageWrap.className = 'confess-stage';
          const prettySeat = String(m.seat || 'Seat').replace(/^[a-z]/, (c) => c.toUpperCase());
          if (typeof buildMascotSvg === 'function') {
            const shaker = document.createElement('span');
            shaker.className = 'confess-shaker';
            shaker.innerHTML = buildMascotSvg(chairOneProv, 'high', 'irritated', 0);
            const culprit = document.createElement('span');
            culprit.className = 'confess-culprit';
            culprit.innerHTML = buildMascotSvg(m.provider || m.seat, 'low', 'irritated', 2);
            stageWrap.append(shaker, culprit);
          }
          const bubble = document.createElement('div');
          bubble.className = 'confess-bubble';
          const whoStrong = document.createElement('strong');
          whoStrong.textContent = say(prettySeat + ' confesses:', prettySeat + ':');
          bubble.append(whoStrong, document.createTextNode(' “Okay, okay! ' + say(String(m.reason || 'I did not answer.')) + '”'));
          const actions = document.createElement('span');
          actions.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';
          const fix = typeof fixButton === 'function' ? fixButton(r, m) : null;
          if (fix) actions.appendChild(fix);
          if (m.detail && m.detail !== m.reason) bubble.title = m.detail;
          if (!fix && m.actionUrl && String(m.actionUrl).indexOf('https://') === 0) {
            const a = document.createElement('a');
            a.href = m.actionUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'btn';
            a.style.cssText = 'padding:3px 9px;font-size:11.5px;text-decoration:none;';
            a.textContent = say(m.actionLabel || 'Open billing', 'Add credit') + ' ↗';
            actions.appendChild(a);
          }
          const swapBtn = document.createElement('button');
          swapBtn.type = 'button';
          swapBtn.className = 'btn ghost';
          swapBtn.style.cssText = 'padding:3px 8px;font-size:11.5px;';
          swapBtn.textContent = say('Swap chair');
          swapBtn.onclick = () => {
            state.askMode = 'review';
            state.view = 'start';
            if (typeof renderAll === 'function') renderAll();
            if (typeof openModelsConfigurator === 'function') openModelsConfigurator(m.provider || '');
          };
          actions.appendChild(swapBtn);
          scene.append(stageWrap, bubble, actions);
          whyEl.appendChild(scene);
        });
      } else {
        const line = document.createElement('div');
        line.textContent = say('• Only 1 seat participated. Add another active seat or check provider limits.');
        whyEl.appendChild(line);
      }
    }
  }
  const secDet = document.getElementById('guidedSecondaryDetails');
  if (secDet && secDet.dataset.run !== (r.runId || 'cur')) {
    secDet.dataset.run = r.runId || 'cur';
    secDet.open = Boolean(isDev);
  }
  const secSum = document.getElementById('guidedSecondarySummary');
  if (secSum) {
    const riskCount = (r.decisionBrief?.topRisks || r.onlyOne || []).length;
    secSum.textContent = say('Show individual views, objection & ' + riskCount + ' watch-' + (riskCount === 1 ? 'out' : 'outs'), 'See what each one said, and ' + riskCount + (riskCount === 1 ? ' thing' : ' things') + ' to look out for');
  }

  renderParticipantBreakdown(r, isDev);
  renderDeveloperMeta(r, isDev);
  if (typeof renderReviewMatchCallout === 'function') renderReviewMatchCallout(r);
  const starBtn = document.getElementById('starReviewBtn');
  if (starBtn) {
    const starred = Boolean(state.journalMeta?.starred?.[r.runId]);
    starBtn.textContent = starred ? '★' : '☆';
    starBtn.setAttribute?.('aria-label', starred ? say('Unstar review') : say('Star review'));
  }
  const reconBtn = document.getElementById('reconveneBtn');
  if (reconBtn) {
    const canReconvene = Boolean(r.runId) && !r.influencedRound && ((r.conflicts || []).length > 0 || (r.onlyOne || []).length > 0);
    reconBtn.classList.toggle('hidden', !canReconvene);
  }

  // 3-Mind Convergence Visual Strip
  const convEl = document.getElementById('convergenceStrip');
  if (convEl) {
    convEl.innerHTML = '';
    const raw = Array.isArray(r.rawSeats) ? r.rawSeats : [];
    raw.forEach((s) => {
      const node = document.createElement('span');
      const tone = seatToneClass(s.provider || s.id);
      node.className = 'mind-node ' + tone;
      const brief = r.decisionBrief || {};
      const splits = (brief.disagreements || []).filter((d) => Array.isArray(d.sides)).length;
      const hasHigh = (r.onlyOne || []).some((o) => String(o.severity || '').toLowerCase() === 'high');
      const revMood = splits > 0 && !behindStep(r) ? 'skeptical' : hasHigh ? 'irritated' : (brief.certainty?.band === 'high' ? 'excited' : 'calm');
      const mini = document.createElement('span');
      mini.className = 'mind-mascot-mini';
      if (typeof buildMascotSvg === 'function') mini.innerHTML = buildMascotSvg(s.provider || s.id, 'medium', revMood);
      node.append(mini, document.createTextNode(s.provider || s.id));
      convEl.appendChild(node);
    });
    if (raw.length > 0) {
      const arr = document.createElement('span');
      arr.className = 'conv-arrow';
      const brief = r.decisionBrief || {};
      const splits = (brief.disagreements || []).filter((d) => Array.isArray(d.sides)).length;
      arr.textContent = splits
        ? (behindStep(r) ? '→ same step, ' + splits + (splits === 1 ? ' open point' : ' open points') : '→ they disagree on ' + splits + (splits === 1 ? ' point' : ' points'))
        : brief.comparison === 'not_compared'
          ? '→ not compared'
          : brief.comparison === 'single'
            ? '→ one answer, nothing to compare'
            : '→ 1 direction';
      convEl.appendChild(arr);
    }
  }

  // Provenance badge + concise Founder Decision Brief (default view)
  const provEl = document.getElementById('provenanceBadge');
  if (provEl) {
    const prov = r.evidenceProvenance;
    const brief = r.decisionBrief;
    const badgeText = brief?.provenanceBadge || prov?.note || '';
    provEl.classList.toggle('hidden', !badgeText || needsCode);
    provEl.classList.toggle('warn', Boolean(prov?.summaryOnly || brief?.summaryOnly));
    provEl.textContent = badgeText;
  }

  renderSides(r);
  const adviceHead = document.getElementById('adviceHead');
  if (adviceHead) {
    const from = r.decisionBrief?.adviceFrom;
    adviceHead.textContent = r.work ? 'What you approved' : from ? from + say("'s suggestion only", "'s suggestion") : say('Recommended next action', 'What to do next');
  }

  const againstEl = document.getElementById('briefAgainst');
  if (againstEl) {
    againstEl.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'mini-head';
    head.textContent = say('Strongest case against this advice');
    const line = document.createElement('div');
    line.className = 'against-line';
    const against = r.decisionBrief?.caseAgainst;
    if (against && against.point) {
      const tag = document.createElement('span');
      tag.className = 'seat-tag ' + seatToneClass(against.reviewer);
      tag.textContent = against.reviewer;
      line.append(tag, document.createTextNode(against.point));
    } else {
      line.textContent = say('No model gave one for this review.');
    }
    againstEl.append(head, line);
  }

  const topRisksEl = document.getElementById('briefTopRisks');
  if (topRisksEl) {
    topRisksEl.innerHTML = '';
    const briefRisks = (r.decisionBrief?.topRisks || (r.onlyOne || []).slice(0, 3));
    if (briefRisks.length > 0 && !state.showFullDetails) {
      const h = document.createElement('div');
      h.className = 'sub';
      h.style.cssText = 'font-weight:600;margin-bottom:6px;text-transform:uppercase;font-size:11px;letter-spacing:.05em;break-after:avoid;';
      h.textContent = say('Key watch-outs');
      topRisksEl.appendChild(h);
      briefRisks.forEach((item) => {
        const line = document.createElement('div');
        line.style.cssText = 'font-size:13px;margin-bottom:5px;line-height:1.45;';
        (item.reviewers || [item.reviewer]).filter(Boolean).forEach((name) => {
          const tag = document.createElement('span');
          tag.className = 'seat-tag ' + seatToneClass(name);
          tag.textContent = name;
          line.appendChild(tag);
        });
        line.appendChild(document.createTextNode(item.point || ''));
        line.appendChild(checkMark(item));
        topRisksEl.appendChild(line);
      });
      const legend = document.createElement('div');
      legend.className = 'sub';
      const whys = briefRisks.map((c) => c.codeCheck).filter(Boolean);
      legend.textContent = whys.some((c) => c.status === 'found' || c.why === 'not_found')
        ? state.checkLegend || ''
        : whys.some((c) => c.why === 'no_code') ? say('No code was sent, so there was nothing to check these against.') : '';
      topRisksEl.appendChild(legend);
    }
  }

  const decEl = document.getElementById('briefDecision');
  if (decEl) {
    const dec = r.decisionBrief?.decisionNeeded || '';
    decEl.classList.toggle('hidden', !dec && !needsCode);
    decEl.textContent = needsCode ? say('I didn’t see your code. Want me to check it?', 'Members have not seen your files. Want them to?') : say(dec);
  }

  const detWrap = document.getElementById('reviewFullDetails');
  const detBtn = document.getElementById('toggleDetailsBtn');
  const showDetails = isDev || Boolean(state.showFullDetails);
  if (detWrap && detBtn) {
    detWrap.classList.toggle('hidden', !showDetails);
    detBtn.classList.toggle('hidden', isDev);
    detBtn.textContent = state.showFullDetails
      ? say('Hide full details')
      : say('Show full details (all models & findings)');
  }

  const catches = Array.isArray(r.onlyOne) ? r.onlyOne : [];
  document.getElementById('reviewCatchesWrap').style.display = catches.length ? 'block' : 'none';
  const catchEl = document.getElementById('reviewCatches');
  catchEl.innerHTML = '';
  const updateSelectedLabel = () => {
    const boxes = [...catchEl.querySelectorAll('input[type=checkbox]')];
    const checked = boxes.filter((b) => b.checked);
    const lbl = document.getElementById('selectedCountLabel');
    if (lbl) lbl.textContent = say(checked.length + ' of ' + boxes.length + ' kept (uncheck to skip)', checked.length + ' of ' + boxes.length + ' ticked');
    if (lbl) offerTicked(lbl, r, checked.map((b) => Number(b.dataset.idx)));
    const sendBtn = document.getElementById('sendSelectedBtn');
    if (sendBtn) {
      const canSendToChat = !standaloneCfg && mcpHostReady && hostCapabilities && hostCapabilities.message;
      const n = checked.length;
      if (canSendToChat) {
        sendBtn.textContent = n > 0 ? 'Send 1 Prompt (' + n + ' items) to Chat' : 'Send Summary to Chat';
      } else {
        sendBtn.textContent = n > 0 ? 'Copy findings (' + n + ')' : 'Copy summary prompt';
      }
    }
  };
  catches.forEach((c, idx) => {
    const tone = seatToneClass(c.reviewer);
    const catchKey = (r.runId || 'cur') + ':' + idx;
    const isChecked = !(state.uncheckedCatches && state.uncheckedCatches[catchKey]);
    const row = document.createElement('label');
    row.className = 'signal-row catch' + (tone ? ' by-' + tone : '') + (isChecked ? '' : ' unchecked');
    row.style.cursor = 'pointer';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = isChecked;
    cb.dataset.idx = String(idx);
    cb.onchange = () => {
      if (!state.uncheckedCatches) state.uncheckedCatches = {};
      if (cb.checked) delete state.uncheckedCatches[catchKey];
      else state.uncheckedCatches[catchKey] = true;
      row.classList.toggle('unchecked', !cb.checked);
      updateSelectedLabel();
    };
    const txt = document.createElement('span');
    if (c.reviewer) {
      const tag = document.createElement('span');
      tag.className = 'seat-tag ' + tone;
      tag.textContent = c.reviewer;
      txt.appendChild(tag);
    }
    if (c.severity) {
      const sev = document.createElement('span');
      sev.className = 'finding-sev ' + String(c.severity).toLowerCase();
      sev.style.cssText = 'display:inline-block;margin-right:6px;padding:0 6px;border-radius:999px;font-size:12px;font-weight:650;border:1px solid var(--line);color:var(--accent);';
      sev.textContent = String(c.severity).toUpperCase();
      txt.appendChild(sev);
    }
    txt.appendChild(document.createTextNode(c.point || ''));
    txt.appendChild(checkMark(c));
    const actBar = document.createElement('div');
    actBar.className = 'finding-actions';
    const mkAct = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'finding-act-btn';
      b.textContent = label;
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fn(b); };
      actBar.appendChild(b);
      return b;
    };
    const fixable = addFix(actBar, r, 'warned', idx);
    const fileMatch = (c.file ? [c.file + (c.line ? ':' + c.line : ''), c.file, c.line || ''] : null)
      || String(c.point || '').match(/([A-Za-z0-9_./-]+\.(?:mjs|cjs|js|ts|tsx|jsx|py|go|rs|java|cs|sql|json|ya?ml|css|html|md)):(\d+)/);
    if (fileMatch && standaloneCfg && r.workspacePath && r.workspacePath !== '__general__') {
      const refFile = fileMatch[1];
      const refLine = Number(fileMatch[2]) || 1;
      mkAct('Open ' + refFile + ':' + refLine, async () => {
        try {
          const res = await callMcpTool('council_read_file', { repo_path: r.workspacePath, file: refFile, line: refLine });
          const sc = res.result?.structuredContent;
          if (!sc?.ok) throw new Error(res?.error || 'Could not open file');
          let dlg = document.getElementById('filePreviewDialog');
          if (!dlg) {
            dlg = document.createElement('dialog');
            dlg.id = 'filePreviewDialog';
            dlg.className = 'guide-dialog';
            dlg.style.maxWidth = '760px';
            dlg.style.width = '92vw';
            document.body.appendChild(dlg);
          }
          dlg.innerHTML = '';
          const h = document.createElement('div');
          h.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;';
          const title = document.createElement('strong');
          title.textContent = sc.file + ':' + sc.line + ' (current file on disk)';
          const closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'btn ghost';
          closeBtn.textContent = 'Close';
          closeBtn.onclick = () => dlg.close();
          h.append(title, closeBtn);
          const pre = document.createElement('pre');
          pre.className = 'dev-insp-pre';
          pre.style.maxHeight = '62vh';
          pre.textContent = sc.text || '';
          dlg.append(h, pre);
          dlg.showModal();
        } catch (err) {
          setToast(err.message || 'Could not open file.');
        }
      });
    }
    mkAct(say('Investigate'), () => {
      state.parentRunId = r.runId || '';
      state.parentRunTitle = String(c.point || r.runId || '').slice(0, 48);
      state.objective = say('Investigate this finding and propose the smallest verified check: ', 'Is this true, and what is the quickest way to check it? ') + (c.point || '');
      state.askMode = 'review';
      state.view = 'start';
      const f = document.getElementById('northStar');
      if (f) { f.value = state.objective; f.focus(); }
      renderAll();
    });
    if (!fixable) mkAct(say('Prepare fix'), () => {
      document.getElementById('fixSelectedBtn')?.click();
    });
    mkAct(say('Defer to Ideas'), async () => {
      if (typeof callMcpTool === 'function') {
        const repoArgs = { scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined) };
        const res = await callMcpTool('council_ideas', {
          op: 'capture',
          title: String(c.point || 'Deferred finding').slice(0, 72),
          rationale: 'Deferred from review ' + (r.runId || ''),
          ...repoArgs,
        });
        if (res.ok && res.result?.structuredContent?.idea) {
          await callMcpTool('council_ideas', { op: 'update', ideaId: res.result.structuredContent.idea.id, action: 'defer', ...repoArgs });
          setToast('Deferred finding to Ideas Inbox.');
        }
      }
    });
    txt.appendChild(actBar);
    row.append(cb, txt);
    catchEl.appendChild(row);
  });
  updateSelectedLabel();

  // Disagreements with two sides are shown at the top. Only what's left over is listed here.
  const compared = !['not_compared', 'single'].includes(r.decisionBrief?.comparison);
  const conflicts = (Array.isArray(r.conflicts) ? r.conflicts : []).filter(
    (c) => compared && new Set((c.positions || []).map((p) => p.reviewer)).size < 2
  );
  document.getElementById('reviewConflictsWrap').style.display = conflicts.length ? 'block' : 'none';
  const confEl = document.getElementById('reviewConflicts');
  confEl.innerHTML = '';
  conflicts.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'signal-row';
    row.textContent = (c.topic || say('Split')) + (c.settle_check || c.how_to_settle ? ' — ' + (c.settle_check || c.how_to_settle) : '');
    confEl.appendChild(row);
  });

  const agree = Array.isArray(r.agree) ? r.agree : [];
  document.getElementById('reviewAgreeWrap').style.display = agree.length ? 'block' : 'none';
  const agreeEl = document.getElementById('reviewAgree');
  agreeEl.innerHTML = '';
  agree.forEach((a, i) => {
    const row = document.createElement('div');
    row.className = 'signal-row';
    const said = document.createElement('span');
    said.append(document.createTextNode(isGuided() ? String(a.point || a).replace(/^\\s*\\[[^\\]]{1,160}\\]\\s*/, '') : a.point || a), checkMark(a));
    const acts = document.createElement('div');
    acts.className = 'finding-actions';
    if (addFix(acts, r, 'agreed', i)) said.append(acts);
    row.appendChild(said);
    agreeEl.appendChild(row);
  });

  const rawSeats = Array.isArray(r.rawSeats) ? r.rawSeats : [];
  const rawPanel = document.getElementById('rawSeatsPanel');
  rawPanel.style.display = rawSeats.length ? 'block' : 'none';
  if (rawSeats.length) {
    document.getElementById('rawSeatsSummary').textContent = say('Inspect raw seat evidence (' + rawSeats.length + ')', 'Read every answer in full (' + rawSeats.length + ')');
    const tabs = document.getElementById('rawSeatTabs');
    const body = document.getElementById('rawSeatBody');
    tabs.innerHTML = '';
    const activeIdx = typeof state.activeRawSeatIdx === 'number' && state.activeRawSeatIdx < rawSeats.length
      ? state.activeRawSeatIdx
      : 0;
    rawSeats.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn' + (i === activeIdx ? ' primary' : '');
      btn.style.padding = '4px 9px';
      btn.style.fontSize = '12px';
      btn.textContent = (s.provider || s.id) + (s.roleLens && s.roleLens !== 'neutral' && !isGuided() ? ' [' + s.roleLens + ']' : '');
      btn.onclick = () => { state.activeRawSeatIdx = i; renderReviewView(); };
      tabs.appendChild(btn);
    });
    const cur = rawSeats[activeIdx];
    const p = cur.parsed || {};
    const lines = [
      ...say(['Model: ' + (cur.model || 'unknown') + '  (' + ((cur.durationMs || 0) / 1000).toFixed(1) + 's)'], []),
      say('Verdict: ', 'Answer: ') + (p.verdict || '(none)'),
      '',
      say('Key Points:', 'Why:'),
      ...(Array.isArray(p.key_points) && p.key_points.length ? p.key_points.map((k) => '  - ' + k) : ['  (none)']),
      '',
      say('Bugs / Risks:', 'What could go wrong:'),
      ...(Array.isArray(p.bugs_or_risks) && p.bugs_or_risks.length
        ? p.bugs_or_risks.map((b) => say('  - [' + String(b.severity || 'med').toUpperCase() + '] ' + (b.location ? b.location + ' — ' : '') + (b.issue || ''), '  - ' + (b.issue || '')))
        : ['  (none)']),
    ];
    body.textContent = lines.join('\\n');
  }
  if (typeof renderReviewPages === 'function') renderReviewPages(r, isDev);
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
    row.textContent = say('[' + req.id + '] ' + req.requirement + ' (' + String(req.disposition).toUpperCase() + ')', { satisfied: '✓ ' + req.requirement, failed: '✗ ' + req.requirement + ' (not right yet)', not_applicable: '– ' + req.requirement + ' (not needed)' }[req.disposition] || '? ' + req.requirement + ' (nobody could check this)');
    wrap.appendChild(row);
  });
  const regs = (v.demonstrated_regressions || []).length;
  document.getElementById('shipMeta').textContent = say(reqs.length + ' requirements · ' + regs + ' regressions', reqs.length + (reqs.length === 1 ? ' thing' : ' things') + ' checked · ' + (regs ? regs + ' got worse' : 'nothing got worse'));
}

function renderResumeInline() {
  const wrap = document.getElementById('resumeInline');
  const last = state.lastActiveSession;
  if (!last || !last.objective || state.dismissedResume) {
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  document.getElementById('continueLastBtn').title = say('Resume: "', 'Go on with: "') + last.objective + '"';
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
  strong.textContent = say('DRIFT DETECTED (' + alerts.length + ')', 'This may be moving away from your goal');
  const ul = document.createElement('ul');
  ul.style.cssText = 'margin:5px 0 0 16px;padding:0;';
  alerts.forEach((a) => {
    const li = document.createElement('li');
    li.textContent = say('[' + String(a.severity || 'high').toUpperCase() + '] ', '') + String(a.message || '');
    ul.appendChild(li);
  });
  box.append(strong, ul);
}

function renderRepoSelector() {
  document.getElementById('scopeRepoBtn').classList.toggle('active', state.scope === 'repo');
  document.getElementById('scopeGeneralBtn').classList.toggle('active', state.scope === 'general');
  document.getElementById('repoSelectorWrap').style.display = state.scope === 'repo' ? 'flex' : 'none';
  document.getElementById('generalPill').style.display = state.scope === 'general' ? 'inline' : 'none';
  const diffBtn = document.getElementById('attachDiffBtn');
  diffBtn.classList.remove('hidden');
  const hasCtx = Boolean((state.scope === 'repo' && (state.attachDiff || state.pickFiles)) || (state.attachedImages && state.attachedImages.length > 0));
  diffBtn.classList.toggle('attached', hasCtx);
  document.getElementById('ctxCodeChangesBtn')?.classList.toggle('hidden', state.scope !== 'repo');
  document.getElementById('ctxFilesBtn')?.classList.toggle('hidden', !standaloneCfg || state.scope !== 'repo' || state.askMode === 'ideas');
  document.getElementById('attachDiffLabel').textContent = hasCtx ? say('Context added') : say('Add context');
  for (const id of ['trackSessionBtn', 'ctxGoalBtn']) document.getElementById(id)?.classList.toggle('hidden', state.scope !== 'repo');
  if (typeof renderContextAttachments === 'function') renderContextAttachments();

  const manifestChip = document.getElementById('diffManifestChip');
  const manifestText = document.getElementById('diffManifestText');
  if (manifestChip && manifestText) {
    const showM = state.scope === 'repo' && Boolean(state.attachDiff) && Boolean(state.diffManifest);
    manifestChip.classList.toggle('hidden', !showM);
    if (showM) {
      const m = state.diffManifest;
      const excl = Array.isArray(m.excludedFiles) ? m.excludedFiles.length : 0;
      const secs = Number(m.secretCount || 0);
      manifestText.textContent = say(
        'Will share: ' + (m.diffHunks || 0) + ' diff hunk(s) (~' + (m.estimatedTokens || 0) + ' tok) · ' +
        excl + ' excluded' + (secs > 0 ? ' · ' + secs + ' secret(s) detected!' : ' · 0 secrets'),
        secs > 0 ? 'Your changes seem to hold a password or a secret key. Take it out before sending.'
          : 'Members will see ' + (m.diffHunks || 0) + (m.diffHunks === 1 ? ' change' : ' changes') + ' you made' + (excl ? '. Left out: ' + excl + (excl === 1 ? ' file' : ' files') : ''));
    }
  }

  const prior = previousRecommendation();
  document.getElementById('priorContext').classList.toggle('hidden', !prior);
  document.getElementById('priorText').textContent = prior;
  const fuPill = document.getElementById('followUpPill');
  if (fuPill) {
    const idea = !state.parentRunId && state.activeGoalId && (state.left?.goals || []).find((g) => g.id === state.activeGoalId);
    fuPill.classList.toggle('hidden', !state.parentRunId && !idea);
    if (state.parentRunId || idea) {
      const label = document.getElementById('followUpLabel');
      label.textContent = idea ? 'About your idea: ' + idea.title : 'Following up on: ' + (state.parentRunTitle || state.parentRunId);
      label.onclick = () => (idea ? openIdeaPath(idea.id) : selectFolder(state.scope === 'general' ? '__general__' : state.repoPath, state.parentRunId));
    }
  }

  const sel = document.getElementById('repoSelect');
  sel.innerHTML = '';
  const list = Array.isArray(state.knownWorkspaces) ? state.knownWorkspaces : [];
  list.forEach((ws) => {
    const opt = document.createElement('option');
    opt.value = ws.path;
    opt.textContent = ws.name;
    opt.title = ws.path;
    if (folderKey(ws.path) === currentFolder()) opt.selected = true;
    sel.appendChild(opt);
  });
  const customOpt = document.createElement('option');
  customOpt.value = '__custom__';
  customOpt.textContent = standaloneCfg?.browse ? say('+ Browse for a folder…') : say('+ Other folder...');
  if (!list.some(w => folderKey(w.path) === currentFolder())) { customOpt.selected = true; customOpt.textContent = state.repoName || customOpt.textContent; }
  sel.appendChild(customOpt);
  if (standaloneCfg?.browse && !isGuided()) {
    const typeOpt = document.createElement('option');
    typeOpt.value = '__typed__';
    typeOpt.textContent = '+ Type a path…';
    sel.appendChild(typeOpt);
  }
  const add = document.getElementById('addFolderBtn');
  if (!add) return;
  add.classList.toggle('hidden', !standaloneCfg?.browse);
  add.disabled = browsing;
  add.textContent = browsing ? say('Waiting for you…') : say('+ Add folder');
}

function renderAll() {
  wordPage();
  renderViewSwitch();
  renderReviewView();
  const applyBtn = document.getElementById('applySeatsBtn');
  if (applyBtn) applyBtn.classList.toggle('needs-action', Boolean(state.seatsDirty));
  const clearDraftBtn = document.getElementById('clearDraftBtn');
  const hasDraftNow = Boolean(String(document.getElementById('northStar')?.value || state.objective || '').trim());
  clearDraftBtn?.classList?.toggle('hidden', !hasDraftNow);
  const askSubmitBtn = document.getElementById('copyPrompt');
  if (askSubmitBtn) {
    askSubmitBtn.classList.toggle('ready-primary', hasDraftNow && !state.unreadReview && !state.tablePlayback && state.activity === 'idle');
  }
  renderDirectView();
  renderShipView();
  renderProviderAvatars();
  renderRailAndRecent();
  renderResumeInline();
  renderDrift();
  renderRepoSelector();
  const isThinking = !state.paused && ['reviewing', 'synthesizing', 'directing'].includes(state.activity);
  document.body?.classList.toggle('is-thinking', isThinking);
  document.getElementById('composerCard')?.classList.toggle('thinking', isThinking);
  if (typeof renderLateReviewNotice === 'function') renderLateReviewNotice();
  if (typeof renderTrackingStatusStrip === 'function') renderTrackingStatusStrip();
  if (typeof renderMemberPulseGrid === 'function') renderMemberPulseGrid();
  if (typeof renderPromptLibrary === 'function') renderPromptLibrary();
  if (typeof renderIdeas === 'function') renderIdeas();
  if (typeof renderFirstRunBanner === 'function') renderFirstRunBanner();
  if (typeof renderWorkStart === 'function') renderWorkStart();
  if (typeof renderLead === 'function') renderLead();
  if (typeof renderSessionBrief === 'function') renderSessionBrief();
  if (typeof renderDevInspector === 'function') renderDevInspector();
  if (typeof persistTabState === 'function') persistTabState();

  const maxQ = Math.max(2, Math.min(7, state.seats.length));
  if (state.quorum > maxQ) state.quorum = maxQ;
  if (state.quorum < 2) state.quorum = 2;

  const badge = document.getElementById('modeBadge');
  badge.classList.toggle('paused', Boolean(state.paused));
  const seatNames = [...new Set(state.seats.map((s) => (s.provider || 'seat')[0].toUpperCase() + (s.provider || 'seat').slice(1)))];
  document.getElementById('modeBadgeText').textContent = state.paused ? say('Paused') : String(state.seats.length);
  document.getElementById('configuredRoster').textContent = state.paused ? '' : 'Models · ' + formatActiveRosterSummary();
  nameIcon(badge, state.paused ? say('Paused') : say('Configured: ', 'At the table: ') + (formatActiveRosterSummary() || seatNames.join(' · ')) + say('. Click to configure.', '. Choose who answers'));
  document.getElementById('togglePause').textContent = state.paused ? say('Turn On') : say('Pause');

  const compLivePill = document.getElementById('companionLivePill');
  const compLiveLabel = document.getElementById('companionLiveLabel');
  if (compLivePill && compLiveLabel) {
    const busy = state.activity === 'reviewing' || state.activity === 'synthesizing';
    compLivePill.classList.toggle('busy', busy);
    compLiveLabel.textContent = state.paused ? say('Paused') : busy ? say('Reviewing live…') : say('Ready · listening');
  }
  const compStatus = document.getElementById('companionStatusText');
  if (compStatus) {
    compStatus.textContent = state.paused
      ? say('Council is paused — host chat runs solo.')
      : say('Seated: ', 'At the table: ') + seatNames.join(', ') + say(' (' + state.seats.length + ' of 7 chairs) · ', ' · ') + say(state.repoName || 'General');
  }
  const compRecent = document.getElementById('companionRecent');
  if (compRecent) {
    compRecent.innerHTML = '';
    const runs = (state.recentRuns || []).slice(0, 4);
    if (runs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sub';
      empty.textContent = say('No reviews in this workspace yet. Run /council in chat or click Quick ask.');
      compRecent.appendChild(empty);
    } else {
      runs.forEach((run) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'companion-recent-btn';
        const title = document.createElement('span');
        title.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        title.textContent = run.title || run.runId;
        const meta = document.createElement('span');
        meta.className = 'companion-recent-meta';
        meta.innerHTML = '<span>' + run.respondedCount + say('/' + run.totalSeats, run.respondedCount === 1 ? ' answer' : ' answers') + '</span><span class="companion-recent-open">Open →</span>';
        btn.append(title, meta);
        btn.onclick = () => openHistoricalRun(run.runId);
        compRecent.appendChild(btn);
      });
    }
  }

  const isPlain = state.detailLevel !== 'technical';
  document.getElementById('tonePlainBtn')?.classList.toggle('active', isPlain);
  document.getElementById('toneTechBtn')?.classList.toggle('active', !isPlain);
  const curLayout = ['inline', 'sidebar', 'fullscreen'].includes(state.layoutMode) ? state.layoutMode : 'inline';
  document.getElementById('layoutInlineBtn')?.classList.toggle('active', curLayout === 'inline');
  document.getElementById('layoutSidebarBtn')?.classList.toggle('active', curLayout === 'sidebar');
  document.getElementById('layoutFullscreenBtn')?.classList.toggle('active', curLayout === 'fullscreen');
  const techExtras = document.getElementById('techExtras');
  if (techExtras) techExtras.classList.toggle('hidden', isPlain);
  const tempSel = document.getElementById('tempSelect');
  if (tempSel) tempSel.value = String(state.temperature ?? 0.2);

  const ensemble = computeEnsembleDepth();
  renderDepthTimes();
  document.getElementById('depthSelect').value = ensemble.tier;
  const depthControl = document.getElementById('depthSelect');
  depthControl.title = 'Review depth · ' + (depthControl.selectedOptions?.[0]?.textContent || ensemble.tier);
  renderAskCost();
  const limits = Object.entries(state.providers || {})
    .filter(([, info]) => info && info.limitNote)
    .map(([p, info]) => p[0].toUpperCase() + p.slice(1) + ': ' + info.limitNote)
    .concat(runningLow().map((m) => m.words));
  const avail = document.getElementById('availNote');
  avail.textContent = limits
    .concat(state.autoRosterMode === 'single_account' && state.autoRosterNote && !isGuided() ? [state.autoRosterNote] : [])
    .join(' · ');
  if (runningLow().some((m) => m.id === 'money')) {
    [['Add credits ↗', () => window.open('https://openrouter.ai/settings/credits', '_blank', 'noopener')], planReady() && ['Use my plan instead', useMyPlan]].filter(Boolean).forEach(([label, go]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn low-fix';
      b.textContent = label;
      b.onclick = go;
      avail.append(' ', b);
    });
  }

  // First-use guidance: disappears automatically after the first completed review
  const expectEl = document.getElementById('expectBox');
  if (expectEl) {
    const hasHistory = Array.isArray(state.recentRuns) && state.recentRuns.length > 0;
    expectEl.classList.toggle('hidden', hasHistory);
    const toneWord = isPlain ? 'Guided view' : 'Developer view';
    const diffPart = state.scope === 'repo' && state.attachDiff ? ' using your current git changes' : '';
    const rosterPart = ensemble.tier === 'variance'
      ? state.seats.length + ' blind runs of the same model for variety'
      : state.seats.length + ' reviewers (' + seatNames.join(', ') + ') blindly';
    expectEl.textContent = say(
      'First-use guide: Asks ' + rosterPart + diffPart +
      ' (' + ensemble.time + ', ' + ensemble.costLabel + '), then converges on 1 recommended next step in ' +
      toneWord + '. Read-only — no files are edited.',
      seatNames.join(', ') + ' will each answer on their own. Then Council gives you one next step. Nothing in your project is changed.');
  }

  const seatList = document.getElementById('seatList');
  seatList.innerHTML = '';

  const centerTable = document.createElement('div');
  centerTable.className = 'seat-map-center';
  centerTable.innerHTML = '<div style="font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--fg);">Council Table</div>'
    + '<div class="sub" style="font-size:11.5px;">' + say(state.seats.length + ' of 7 chairs filled', state.seats.length + ' of 7 places filled') + '</div>'
    + '<div class="sub" style="font-size:10.5px;">' + say('Top center = ★ Orchestrator', 'The ★ lead compares the answers') + '</div>';
  seatList.appendChild(centerTable);

  for (let idx = 0; idx < 7; idx++) {
    const seat = state.seats[idx] || null;
    if (!seat) {
      const vac = document.createElement('button');
      vac.type = 'button';
      vac.className = 'seat-card vacant-slot seat-slot-' + idx;
      vac.innerHTML = '<strong style="font-size:12px;">' + say('+ Fill Chair ' + (idx + 1), '+ Add a member') + '</strong><span class="sub" style="font-size:11px;">' + say('Vacant', 'Empty place') + '</span>';
      vac.onclick = () => {
        const addBtn = document.getElementById('addSeatBtn');
        if (addBtn && state.seats.length < 7) addBtn.click();
      };
      seatList.appendChild(vac);
      continue;
    }
    const card = document.createElement('div');
    card.className = 'seat-card seat-slot-' + idx + (idx === 0 ? ' orch-card' : '');

    const head = document.createElement('div');
    head.className = 'seat-card-head';
    const title = document.createElement('span');
    title.style.cssText = 'display:inline-flex;align-items:center;gap:5px;';
    if (typeof buildMascotSvg === 'function') {
      const mini = document.createElement('span');
      mini.className = 'mind-mascot-mini';
      mini.innerHTML = buildMascotSvg(seat.provider, seat.reasoningEffort || 'medium', 'calm', idx);
      title.appendChild(mini);
    }
    const isHostSeat = idx === 0 && Boolean(seat.isHostIde || (state.hostIde?.provider && seat.provider === state.hostIde.provider));
    title.appendChild(document.createTextNode((idx === 0 ? (isHostSeat ? say('★ Seat 1 · Host IDE Orchestrator') : say('★ Seat 1 · Orchestrator')) : say('Seat ' + (idx + 1) + ' · Filled', 'Member ' + (idx + 1)))));
    const rm = document.createElement('button');
    rm.className = 'btn danger';
    rm.textContent = '×';
    rm.title = say('Remove seat (min 2)');
    rm.disabled = state.seats.length <= 2;
    rm.onclick = () => {
      if (state.seats.length <= 2) return;
      state.seats.splice(idx, 1);
      renderAll();
    };
    head.append(title, rm);

    const selModel = document.createElement('select');
    const inCatalog = listChoices(seat).some((g) => g.items.some((item) => item.value === seat.model || (item.also && item.also === seat.model)));
    if (!inCatalog && seat.model) {
      const curOpt = document.createElement('option');
      curOpt.value = seat.model;
      const own = formatChairLabels(seat);
      curOpt.textContent = own.providerLabel + ' · ' + own.modelLabel;
      curOpt.selected = true;
      selModel.appendChild(curOpt);
    }
    listChoices(seat).forEach(({ title, items }) => {
      const part = document.createElement('optgroup');
      part.label = title;
      items.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.name;
        if (item.value === seat.model || (item.also && item.also === seat.model)) opt.selected = true;
        part.appendChild(opt);
      });
      selModel.appendChild(part);
    });
    const customModelOpt = document.createElement('option');
    customModelOpt.value = '__custom_model__';
    customModelOpt.textContent = say('+ Custom model ID… (any Claude / Codex / Gemini / OpenRouter model)');
    selModel.appendChild(customModelOpt);
    selModel.onchange = () => {
      if (selModel.value === '__custom_model__') {
        const raw = window.prompt ? window.prompt(say('Enter any model ID (e.g. claude-cli:claude-opus-5-6, claude-cli:fable, codex-cli:gpt-6.3-astra, gemini-cli:gemini-4-neon):'), seat.model || '') : '';
        const val = String(raw || '').trim();
        if (!val) { renderAll(); return; }
        state.seats[idx].model = val;
        const low = val.toLowerCase();
        state.seats[idx].provider = low.startsWith('claude') || low.includes('anthropic') ? 'claude'
          : low.startsWith('codex') || low.startsWith('gpt') || low.startsWith('o4') || low.startsWith('o3') ? 'codex'
          : low.startsWith('gemini') ? 'gemini'
          : 'openrouter';
        state.seatsDirty = true;
        renderAll();
        return;
      }
      state.seats[idx].model = selModel.value;
      state.seats[idx].provider = providerForModel(selModel.value);
      state.seatsDirty = true;
      renderAll();
    };

    const subRow = document.createElement('div');
    subRow.className = 'seat-card-sub';

    const selLens = document.createElement('select');
    state.lenses.forEach((lens) => {
      const opt = document.createElement('option');
      opt.value = lens.value;
      opt.textContent = say('Lens: ' + lens.label, PLAIN_WORDS[lens.label]);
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
      opt.textContent = lvl === 'low' ? say('Thinking: Fast') : lvl === 'high' ? say('Thinking: Deep (buff)') : say('Thinking: Balanced');
      if ((seat.reasoningEffort || 'medium') === lvl) opt.selected = true;
      selEff.appendChild(opt);
    });
    selEff.onchange = () => {
      state.seats[idx].reasoningEffort = selEff.value;
      syncPrompt();
      if (typeof renderCouncilTable === 'function') renderCouncilTable();
    };

    subRow.append(selLens, selEff);
    card.append(head, selModel, subRow);
    seatList.appendChild(card);
  }

  document.getElementById('addSeatBtn').disabled = state.seats.length >= 7;
  document.getElementById('seatCountLabel').textContent = say(state.seats.length + ' of 7 seats active', state.seats.length + ' of 7 places filled');

  const qSel = document.getElementById('quorumSelect');
  qSel.innerHTML = '';
  for (let q = 2; q <= Math.max(2, state.seats.length); q++) {
    const opt = document.createElement('option');
    opt.value = String(q);
    opt.textContent = say(q + ' of ' + state.seats.length + (q === state.seats.length ? ' (All)' : '+'), q === state.seats.length ? 'All ' + q : 'At least ' + q);
    if (q === state.quorum) opt.selected = true;
    qSel.appendChild(opt);
  }

  // Honest multi-chair plan burn warning (e.g., 4 or 7 chairs on one $20 subscription burns usage 4x-7x faster)
  const burnEl = document.getElementById('planBurnNotice');
  if (burnEl) {
    const planCounts = {};
    (state.seats || []).forEach((s) => {
      const p = String(s.provider || '').toLowerCase();
      if (onPlan(s) && p) planCounts[p] = (planCounts[p] || 0) + 1;
    });
    const heavy = Object.entries(planCounts).filter(([, n]) => n >= 2);
    if (heavy.length > 0) {
      const maxN = Math.max(...heavy.map(([, n]) => n));
      burnEl.classList.remove('hidden');
      burnEl.classList.toggle('high', maxN >= 4);
      const parts = heavy.map(([p, n]) => {
        const pretty = p[0].toUpperCase() + p.slice(1);
        return say(n + ' chairs share your ' + pretty + ' plan (~' + n + '× your normal plan usage per question)', n + ' members use your ' + pretty + ' plan, so each question uses about ' + n + ' times as much of it');
      });
      burnEl.textContent = (maxN >= 4 ? say('High plan usage: ', 'This uses a lot of your plan: ') : 'Heads up: ')
        + parts.join('; ')
        + (maxN >= 4 ? say('. You will reach your plan limit much faster.', '. You will reach its limit much sooner.') : '.');
    } else {
      burnEl.classList.add('hidden');
      burnEl.textContent = '';
    }
  }

  const signInBtns = document.getElementById('cliSignInBtns');
  if (signInBtns) {
    signInBtns.innerHTML = '';
    const cliDefs = [
      { id: 'claude', short: 'Claude Plan', label: 'Sign in: Claude Plan', cmd: 'claude' },
      { id: 'gemini', short: 'Antigravity Plan', label: 'Sign in: Antigravity Plan', cmd: 'agy login' },
      { id: 'codex', short: 'Codex Plan', label: 'Sign in: Codex Plan', cmd: 'codex' },
    ];
    const bannerEl = document.getElementById('cliSignInBar');
    const needsAnySignIn = cliDefs.some((c) => {
      const pi = (state.providers || {})[c.id] || {};
      return pi.cliAvailable && !pi.cliSignedIn;
    });
    if (bannerEl) bannerEl.classList.toggle('all-signed-in', !needsAnySignIn);
    cliDefs.forEach((c) => {
      const pInfo = (state.providers || {})[c.id] || {};
      const b = document.createElement('button');
      b.type = 'button';
      const isSignedIn = Boolean(pInfo.cliAvailable && pInfo.cliSignedIn);
      const plainName = memberName({ seat: c.id });
      b.className = isSignedIn ? 'btn plan-signedin-btn' : pInfo.cliAvailable ? 'btn plan-signin-btn' : 'btn';
      b.style.cssText = 'font-size:11.5px;padding:5px 10px;';
      b.textContent = isSignedIn
        ? say('✓ ' + c.short + ' · Signed in', '✓ ' + plainName + ' · Signed in')
        : pInfo.cliAvailable
          ? say(c.label, 'Sign in to ' + plainName) + ' ↗'
          : say('Install ' + c.cmd, 'Set up ' + plainName);
      b.title = isSignedIn
        ? say(c.short + ' is signed in — click anytime to switch accounts', 'You are signed in. Use a different account')
        : pInfo.cliAvailable
          ? say('Opens the official ' + c.cmd + ' sign-in window on your computer', 'Opens the ' + plainName + ' sign-in window on your computer')
          : say('Copy install command for ' + c.cmd, 'Copies what you need to set up ' + plainName);
      b.onclick = async () => {
        if (!pInfo.cliAvailable) {
          const pkg = c.id === 'claude' ? '@anthropic-ai/claude-code' : c.id === 'gemini' ? '@google/gemini-cli' : '@openai/codex';
          if (typeof copyReviewText === 'function') await copyReviewText('npm install -g ' + pkg);
          if (typeof setToast === 'function') setToast(say('Copied install command for ' + c.cmd + '.', 'Copied. This command, in a terminal window, sets up ' + plainName + '.'));
          return;
        }
        const statusEl = document.getElementById('cliSignInStatus') || (() => {
          const s = document.createElement('div');
          s.id = 'cliSignInStatus';
          s.style.cssText = 'font-size:11.5px;color:#a7f3d0;margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;';
          if (bannerEl) bannerEl.appendChild(s);
          return s;
        })();
        if (standaloneCfg && typeof callMcpTool === 'function') {
          const prevLabel = b.textContent;
          b.textContent = say('Opening ' + c.short + '…', 'Opening ' + plainName + '…');
          try {
            const res = await callMcpTool('council_cli_login', { provider: c.id });
            const msg = say(res?.result?.structuredContent?.message || res?.error || ('Opened ' + c.short + ' sign-in window.'), res?.result?.structuredContent?.launched === false ? plainName + ' is not set up on this computer yet.' : res?.error || 'Finish signing in to ' + plainName + ' in the window that opened. Council notices when you are done.');
            if (typeof setToast === 'function') setToast(msg);
            statusEl.innerHTML = '';
            const txt = document.createElement('span');
            txt.textContent = msg;
            const refreshBtn = document.createElement('button');
            refreshBtn.type = 'button';
            refreshBtn.className = 'btn';
            refreshBtn.style.cssText = 'font-size:11px;padding:3px 9px;';
            refreshBtn.textContent = say('Refresh status');
            refreshBtn.onclick = async () => {
              const chk = await callMcpTool('council_cli_login', { check_only: true }).catch(() => null);
              if (chk?.result?.structuredContent?.providers) {
                state.providers = chk.result.structuredContent.providers;
                renderAll();
              }
            };
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'btn';
            copyBtn.style.cssText = 'font-size:11px;padding:3px 9px;';
            copyBtn.textContent = say('Copy "' + c.cmd + '"', 'No window opened? Copy the command');
            copyBtn.onclick = async () => {
              if (typeof copyReviewText === 'function') await copyReviewText(c.cmd);
              if (typeof setToast === 'function') setToast(say('Copied "' + c.cmd + '" — paste in any terminal to sign in.', 'Copied. This command, in a terminal window, signs you in.'));
            };
            statusEl.appendChild(txt);
            statusEl.appendChild(refreshBtn);
            statusEl.appendChild(copyBtn);
            // Auto-detect when the user finishes signing in (polls every 3s for 90s)
            if (window.__councilSignInPoll) clearInterval(window.__councilSignInPoll);
            let polls = 0;
            window.__councilSignInPoll = setInterval(async () => {
              polls += 1;
              if (polls > 30) { clearInterval(window.__councilSignInPoll); return; }
              const chk = await callMcpTool('council_cli_login', { check_only: true }).catch(() => null);
              const nextProviders = chk?.result?.structuredContent?.providers;
              if (nextProviders && nextProviders[c.id]?.cliSignedIn) {
                clearInterval(window.__councilSignInPoll);
                state.providers = nextProviders;
                renderAll();
                if (typeof setToast === 'function') setToast(say('✓ ' + c.short + ' is now signed in and ready at the table.', '✓ You are signed in. ' + plainName + ' is ready.'));
              }
            }, 3000);
          } catch (err) {
            if (typeof setToast === 'function') setToast(say('Could not open sign-in window: ' + (err?.message || 'unknown error'), "The sign-in window couldn't be opened. Try again."));
          } finally {
            b.textContent = prevLabel;
          }
        } else {
          if (typeof copyReviewText === 'function') await copyReviewText(c.cmd);
          if (typeof setToast === 'function') setToast(say('Copied "' + c.cmd + '" — run it in your terminal to sign in.', 'Copied. This command, in a terminal window, signs you in.'));
        }
      };
      signInBtns.appendChild(b);
    });
    const anyPlanCli = cliDefs.some((c) => Boolean((state.providers || {})[c.id]?.cliAvailable));
    if (anyPlanCli) {
      const switchAll = document.createElement('button');
      switchAll.type = 'button';
      switchAll.className = 'btn emerald';
      switchAll.style.cssText = 'font-size:11.5px;padding:5px 10px;font-weight:600;';
      switchAll.textContent = say('Use Plans for All Chairs ($0)');
      switchAll.title = say('Switch every eligible chair on the table to its local CLI subscription plan');
      switchAll.onclick = () => {
        const cliMap = { claude: 'claude-cli', codex: 'codex-cli', gemini: 'gemini-cli' };
        let changed = 0;
        state.seats.forEach((s) => {
          const p = String(s.provider || '').toLowerCase();
          if (cliMap[p] && (state.providers || {})[p]?.cliAvailable && s.model !== cliMap[p] && !(onPlan(s) && s.model?.startsWith(cliMap[p] + ':'))) {
            s.model = cliMap[p];
            changed += 1;
          }
        });
        state.seatsDirty = false;
        if (typeof callMcpTool === 'function') {
          callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum }).catch(() => {});
        }
        renderAll();
        if (typeof setToast === 'function') {
          setToast(changed > 0 ? say('Switched ' + changed + ' chair(s) to Plan ($0) and activated roster.', 'Done. Everyone who can now uses the plans you already pay for.') : 'All eligible chairs are already on Plan ($0).');
        }
      };
      signInBtns.appendChild(switchAll);
    }
  }

  const chips = document.getElementById('boundaryChips');
  chips.innerHTML = '';
  state.boundaries.forEach((b, i) => {
    const c = document.createElement('span');
    c.className = 'chip';
    const txt = document.createElement('span');
    txt.textContent = b;
    const x = document.createElement('button');
    x.textContent = '×';
    x.onclick = () => { state.boundaries.splice(i, 1); renderAll(); };
    c.append(txt, x);
    chips.appendChild(c);
  });

  const askBtn = document.getElementById('copyPrompt');
  if (askBtn) {
    const busy = state.activity && state.activity !== 'idle' && !state.chatAsk;
    const forIdeas = state.askMode === 'ideas';
    const hasInput = hasQuestion() || (state.scope === 'repo' && state.attachDiff && !forIdeas) || (typeof chatQuestion === 'function' && Boolean(chatQuestion()));
    askBtn.disabled = busy || Boolean(state.chatAsk) || !hasInput || Boolean(state.paused);
    if (!busy) {
      document.getElementById('askBtnText').textContent = forIdeas ? 'Get ideas' : state.parentRunId ? (state.onlyFor && whoIsAsked().length === 1 ? 'Ask ' + memberName({ seat: state.onlyFor.who }) : 'Send follow-up') : 'Ask Council';
    }
  }

  syncPrompt();
}

function buildInvokeCommand() {
  const goal = state.objective.trim();
  const meta = [];
  if (state.scope === 'general') meta.push('scope: general');
  if (state.attachDiff) meta.push('diff: head');
  if (state.boundaries.length) meta.push('constraints: ' + state.boundaries.join('; '));
  const suffix = meta.length ? ' [' + meta.join(' · ') + ']' : '';
  return goal ? '/council ' + goal + suffix : '/council';
}

function syncPrompt() {
  const el = document.getElementById('nextPrompt');
  const seatSummary = state.seats
    .map((s) => s.model + ' [' + (s.roleLens || 'neutral') + ', ' + (s.reasoningEffort || 'medium') + ']')
    .join(', ');
  const scopeLine = state.scope === 'general' ? 'General Workspace' : (state.repoPath || state.repoName || 'Current Repo');
  if (el) {
    el.value =
      'Scope: ' + scopeLine +
      '\\nQuestion: ' + (state.objective || '(enter question)') +
      '\\nSeats (' + state.seats.length + ', quorum ' + state.quorum + '+): ' + seatSummary +
      '\\nConstraints: ' + (state.boundaries.join('; ') || 'none');
  }
  const invokeEl = document.getElementById('invokeCommand');
  if (invokeEl) invokeEl.textContent = buildInvokeCommand();
}

function openModelsConfigurator(focusProvider = '', opts = {}) {
  const panel = document.getElementById('advancedPanel');
  const providerKey = typeof focusProvider === 'string' ? focusProvider.toLowerCase() : '';
  const forceOpen = Boolean(opts && opts.forceOpen);
  if (!forceOpen) {
    if (!providerKey && panel && state.view === 'start' && !state.proseMode && !state.paused && panel.open) {
      panel.open = false;
      document.getElementById('modeBadge')?.setAttribute('aria-expanded', 'false');
      syncPulseGridVisibility();
      return;
    }
  }
  if (state.paused) toggleCouncilPaused(false);
  state.proseMode = false;
  state.view = 'start';
  toggleRail(false);
  renderAll();
  if (panel) {
    panel.open = true;
    document.getElementById('modeBadge')?.setAttribute('aria-expanded', 'true');
    syncPulseGridVisibility();
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (providerKey) {
      const idx = (state.seats || []).findIndex((s) => String(s.provider || '').toLowerCase() === providerKey);
      const seatCards = document.querySelectorAll('#seatList .seat-card:not(.vacant-slot)');
      if (idx >= 0 && seatCards[idx]) {
        seatCards[idx].querySelector('select')?.focus({ preventScroll: true });
      }
    }
  }
}
document.getElementById('closeModelsBtn')?.addEventListener('click', () => {
  const panel = document.getElementById('advancedPanel');
  if (panel) panel.open = false;
  document.getElementById('modeBadge')?.setAttribute('aria-expanded', 'false');
  syncPulseGridVisibility();
});
document.getElementById('applySeatsBtn')?.addEventListener('click', async () => {
  const panel = document.getElementById('advancedPanel');
  if (panel) panel.open = false;
  const badge = document.getElementById('modeBadge');
  if (badge) {
    badge.setAttribute('aria-expanded', 'false');
    badge.classList.remove('just-activated');
    void badge.offsetWidth;
    badge.classList.add('just-activated');
  }
  syncPulseGridVisibility();
  renderAll();
  if (mcpHostReady) {
    await callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum });
  }
  setToast(say('Council roster saved & active: ' + formatActiveRosterSummary() + '.', 'Saved. At the table: ' + formatActiveRosterSummary() + '.'));
});
document.getElementById('advancedPanel')?.addEventListener('toggle', syncPulseGridVisibility);

// --- Event Listeners ---
document.getElementById('railToggleBtn').onclick = pressRailButton;
document.body.classList.add('rail-closed'); // the table comes first; the button says when something waits there
window.addEventListener('resize', syncRailButton);
syncRailButton();
document.getElementById('railBackdrop').onclick = () => toggleRail(false);
document.getElementById('railNewBtn').onclick = () => {
  state.askMode = 'review';
  state.proseMode = false;
  state.parentRunId = '';
  state.parentRunTitle = '';
  state.activeGoalId = '';
  state.chamberReady = false;
  state.tablePlayback = false;
  state.attachedImages = [];
  state.vibeSteering = '';
  if (typeof renderContextAttachments === 'function') renderContextAttachments();
  state.view = 'start';
  state.chat = null;
  const typed = state.objective.trim();
  const unsent = typed && typed !== String(state.review?.question || '').trim() ? state.objective : '';
  Object.assign(state, { objective: '', attachDiff: false, workAlong: null });
  document.getElementById('northStar').value = '';
  toggleRail(false);
  renderAll();
  document.getElementById('northStar').focus();
  if (unsent) setToast('What you had typed is cleared.', ['Put it back', () => { state.objective = document.getElementById('northStar').value = unsent; renderAll(); }]);
};
document.getElementById('openReadyReviewBtn').onclick = () => {
  state.chamberReady = false;
  state.unreadReview = false;
  state.view = 'review';
  renderAll();
};
document.getElementById('dismissChamberBtn').onclick = () => {
  state.chamberReady = false;
  renderAll();
};
document.getElementById('toggleDetailsBtn').onclick = () => {
  state.showFullDetails = !state.showFullDetails;
  renderReviewView();
};
function previousRecommendation() {
  if (!standaloneCfg || !state.parentRunId || state.parentRunId !== state.review?.runId) return '';
  const did = state.review.work?.summary;
  const outcome = did ? '\\n\\nWhat happened when it was done: ' + [did.changed, did.proof, did.decide].join(' ') : '';
  return String(state.review.doFirst || '').slice(0, 1600) + outcome;
}
function beginFollowUp(withCode=false) {
  if (!state.review?.runId) return;
  const field = document.getElementById('northStar');
  if (state.parentRunId !== state.review.runId) {
    if (state.objective && state.objective.trim() !== state.review.question?.trim()) state.parkedDraft = state.objective;
    state.objective = '';
    state.attachDiff = false;
    state.workAlong = null;
    state.diffManifest = null;
  }
  state.parentRunId = state.review.runId;
  state.onlyFor = null;
  state.tellLead = '';
  state.parentRunTitle = String(state.review.question || state.review.doFirst || state.review.runId).slice(0, 48);
  state.chamberReady = false;
  state.askMode = 'review';
  state.view = 'start';
  if (withCode && !state.objective) state.objective = say('Check the previous recommendation against the selected code. What should I do next?');
  field.value = state.objective;
  field.scrollTop = 0;
  renderAll();
  field.focus();
  if (withCode && standaloneCfg && state.scope === 'repo') document.getElementById('copyPrompt').click();
}
document.getElementById('reviewCodeBtn').onclick = () => beginFollowUp(true);
document.getElementById('followUpFromReviewBtn').onclick = () => beginFollowUp();
document.getElementById('clearFollowUpBtn').onclick = () => {
  state.activeGoalId = '';
  state.parentRunId = '';
  state.parentRunTitle = '';
  if (!state.objective && state.parkedDraft) {
    state.objective = state.parkedDraft;
    state.parkedDraft = '';
    document.getElementById('northStar').value = state.objective;
  }
  renderAll();
};
document.getElementById('railModelsBtn').onclick = () => openModelsConfigurator();
document.getElementById('modeBadge').onclick = () => openModelsConfigurator();
document.getElementById('reviewerMetaBtn').onclick = () => openModelsConfigurator();
document.getElementById('themeBtn').onclick = toggleTheme;
document.getElementById('railThemeBtn').onclick = toggleTheme;
document.getElementById('prefsBtn').onclick = (e) => {
  e.stopPropagation();
  document.getElementById('prefsMenu').classList.toggle('hidden');
};
/** Only one panel is open at a time: everything the click was not in closes. */
function closeOpenPanels(clicked) {
  const outside = (where) => !clicked?.closest?.(where);
  if (outside('.prefs-wrap')) document.getElementById('prefsMenu')?.classList.add('hidden');
  if (outside('.ctx-wrap')) document.getElementById('contextMenu')?.classList.add('hidden');
  if (outside('#activityDrawer, #activityBtn')) {
    document.getElementById('activityDrawer')?.classList.add('hidden');
    document.getElementById('activityBtn')?.setAttribute('aria-expanded', 'false');
  }
  if (state.healthExpanded && outside('#memberPulseGrid, #healthTogglePill')) {
    state.healthExpanded = false;
    syncPulseGridVisibility();
  }
}
// This runs before the button's own click, so a button that keeps its click to itself still closes the other panels.
document.addEventListener('click', (e) => {
  const t = e.target;
  // 1. Universal backdrop click-outside dismiss for EVERY <dialog> modal in the app
  if (t && t.tagName === 'DIALOG' && t.open) {
    const r = t.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      t.close();
      return;
    }
  }
  // 2. Settings, messages, the add-files menu and the health view
  closeOpenPanels(t);
  // 3. Models & Seats panel (when open and no modal dialog is active)
  const advPanel = document.getElementById('advancedPanel');
  if (advPanel && advPanel.open && !document.querySelector('dialog[open]') && !t?.closest?.('#advancedPanel, #railModelsBtn, #modeBadge, #reviewerMetaBtn, .table-chair, .pulse-card')) {
    advPanel.open = false;
    if (typeof syncPulseGridVisibility === 'function') syncPulseGridVisibility();
  }
  // 4. Shortcuts overlay
  const scModal = document.getElementById('shortcutsModal');
  if (scModal && !scModal.classList.contains('hidden') && t === scModal) {
    scModal.classList.add('hidden');
  }
}, true);

document.querySelectorAll('#navTabs .nav-tab').forEach((btn) => {
  btn.onclick = () => {
    state.proseMode = false;
    state.view = btn.dataset.view;
    if (state.view === 'review') state.unreadReview = false;
    if (state.view === 'direct') state.unreadDirect = false;
    if (state.view === 'ship') state.unreadShip = false;
    renderAll();
  };
});

document.getElementById('continueLastBtn').onclick = async () => {
  const last = state.lastActiveSession;
  if (!last) return;
  const revision = folderRevision;
  if (standaloneCfg && folderKey(last.workspacePath) !== currentFolder()) return selectFolder(last.workspacePath);
  const res = await callMcpTool('council_resume', {
    scope: last.scope === 'general' ? 'general' : 'repo',
    repo_path: last.scope === 'general' ? undefined : last.workspacePath,
    task_id: last.taskId,
    paused: false,
  });
  if (revision !== folderRevision) return;
  state.scope = last.scope === 'general' ? 'general' : 'repo';
  if (last.workspacePath && last.workspacePath !== '__general__') state.repoPath = last.workspacePath;
  state.objective = last.objective || state.objective;
  document.getElementById('northStar').value = state.objective;
  state.dismissedResume = true;
  setToast(res.ok ? 'Resumed session.' : 'Loaded locally.');
  renderAll();
};

document.getElementById('dismissLastBtn').onclick = () => { state.dismissedResume = true; renderAll(); };
document.getElementById('addFolderBtn')?.addEventListener('click', () => browseFolder());
document.getElementById('scopeRepoBtn').onclick = () => { if (standaloneCfg && lastRepo) return selectFolder(lastRepo); if (standaloneCfg?.browse && !state.knownWorkspaces?.length) return browseFolder(); state.scope = 'repo'; renderAll(); };
document.getElementById('scopeGeneralBtn').onclick = () => { if (standaloneCfg) return selectFolder('__general__'); state.scope = 'general'; state.attachDiff = false; renderAll(); };
document.getElementById('attachDiffBtn').onclick = (e) => {
  e.stopPropagation();
  document.getElementById('contextMenu')?.classList.toggle('hidden');
};

async function toggleCodeChangesContext() {
  document.getElementById('contextMenu')?.classList.add('hidden');
  const revision = folderRevision;
  state.attachDiff = !state.attachDiff;
  state.diffManifest = null;
  renderAll();
  if (state.attachDiff && state.scope === 'repo' && mcpHostReady) {
    const res = await callMcpTool('council_preview', {
      repo_path: state.repoPath || undefined,
      diff_mode: 'head',
      question: state.objective.trim() || 'Preview current code changes',
    });
    if (res.ok && res.result?.structuredContent) {
      if (revision !== folderRevision || !state.attachDiff) return;
      state.diffManifest = res.result.structuredContent;
      renderAll();
    }
  }
}
document.getElementById('ctxCodeChangesBtn')?.addEventListener('click', toggleCodeChangesContext);
document.getElementById('ctxFilesBtn')?.addEventListener('click', () => {
  document.getElementById('contextMenu')?.classList.add('hidden');
  state.pickFiles = true;
  renderAll();
  if (state.objective.trim().length >= 3) return document.getElementById('copyPrompt').click();
  setToast('You pick the files once your question is there, before anything is sent.');
  document.getElementById('northStar').focus();
});
document.getElementById('ctxAddScreenshotBtn')?.addEventListener('click', () => {
  document.getElementById('contextMenu')?.classList.add('hidden');
  document.getElementById('imageFileInput')?.click();
});

function getClientImageCompatibility() {
  const unsupported = [];
  const supported = [];
  (state.seats || []).forEach((s) => {
    const p = String(s.provider || '').toLowerCase();
    const ok = p === 'claude' || p === 'gemini' || p === 'codex' || p === 'openrouter';
    const lbl = s.label || (p ? p[0].toUpperCase() + p.slice(1) : 'Seat');
    if (ok) supported.push({ seat: s, label: lbl });
    else unsupported.push({ seat: s, label: lbl, reason: say('No screenshot support') });
  });
  return { allSupported: unsupported.length === 0, supported, unsupported };
}

function renderContextAttachments() {
  const bar = document.getElementById('contextChipsBar');
  const compatEl = document.getElementById('imageCompatNotice');
  if (!bar) return;
  bar.innerHTML = '';
  const imgs = Array.isArray(state.attachedImages) ? state.attachedImages : [];
  const hasCode = state.scope === 'repo' && Boolean(state.attachDiff);
  if (!hasCode && imgs.length === 0) {
    bar.classList.add('hidden');
    if (compatEl) compatEl.classList.add('hidden');
    return;
  }
  if (hasCode) {
    const chip = document.createElement('span');
    chip.className = 'ctx-chip';
    const m = state.diffManifest;
    const summary = m
      ? say('Current code changes (' + (m.diffHunks || 0) + ' hunks, ' + (m.excludedFiles?.length || 0) + ' excluded, ' + (m.secretCount || 0) + ' secrets)', 'My latest changes')
      : say('Current code changes (since last commit)');
    const txt = document.createElement('span');
    txt.textContent = summary;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.setAttribute('aria-label', say('Remove current code changes'));
    rm.textContent = '×';
    rm.onclick = () => {
      state.attachDiff = false;
      state.diffManifest = null;
      renderAll();
    };
    chip.append(txt, rm);
    bar.appendChild(chip);
  }
  imgs.forEach((img, idx) => {
    const chip = document.createElement('span');
    chip.className = 'ctx-chip';
    const thumb = document.createElement('img');
    thumb.src = 'data:' + img.mimeType + ';base64,' + img.dataBase64;
    thumb.alt = img.name || say('Screenshot', 'Picture');
    const txt = document.createElement('span');
    txt.textContent = img.name || (say('Screenshot ', 'Picture ') + (idx + 1));
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove ' + (img.name || say('screenshot', 'picture')));
    rm.textContent = '×';
    rm.onclick = () => {
      state.attachedImages.splice(idx, 1);
      renderAll();
    };
    chip.append(thumb, txt, rm);
    bar.appendChild(chip);
  });
  bar.classList.remove('hidden');

  if (compatEl) {
    if (imgs.length === 0) {
      compatEl.classList.add('hidden');
    } else {
      const compat = getClientImageCompatibility();
      compatEl.innerHTML = '';
      compatEl.classList.toggle('warn', !compat.allSupported);
      const msg = document.createElement('span');
      if (compat.allSupported) {
        msg.textContent = say('Screenshots will be sent to: ', 'Who will see your picture: ') + compat.supported.map((s) => s.label).join(', ');
        compatEl.appendChild(msg);
      } else {
        msg.textContent = say('Cannot send screenshots to: ' + compat.unsupported.map((s) => s.label + ' (' + s.reason + ')').join('; ') + '.', compat.unsupported.map((s) => s.label).join(' and ') + " can't see pictures.");
        compatEl.appendChild(msg);
        if (compat.supported.length >= 2) {
          const fixBtn = document.createElement('button');
          fixBtn.type = 'button';
          fixBtn.className = 'btn';
          fixBtn.style.cssText = 'padding:3px 8px;font-size:11px;';
          fixBtn.textContent = say('Use vision-capable reviewers only');
          fixBtn.onclick = () => {
            state.seats = compat.supported.map((s) => s.seat);
            renderAll();
          };
          compatEl.appendChild(fixBtn);
        }
      }
      compatEl.classList.remove('hidden');
    }
  }
}

function addImageFiles(fileList) {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  const files = Array.from(fileList || []);
  if (!state.attachedImages) state.attachedImages = [];
  files.forEach((file) => {
    if (!allowed.includes(file.type)) {
      setToast(say('Unsupported image type: ' + (file.type || file.name), "Council can't use this kind of picture. Try a PNG or a JPEG."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast(say(file.name + ' exceeds the 5 MB screenshot limit.', file.name + ' is too big. Pictures can be up to 5 MB.'));
      return;
    }
    if (state.attachedImages.length >= 4) {
      setToast('At most 4 screenshots can be attached per review.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const b64 = result.split(',')[1] || '';
      if (!b64) return;
      state.attachedImages.push({ name: file.name || 'pasted-screenshot.png', mimeType: file.type, dataBase64: b64, sizeBytes: file.size });
      renderAll();
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById('imageFileInput')?.addEventListener('change', (e) => {
  addImageFiles(e.target.files);
  e.target.value = '';
});
document.getElementById('northStar')?.addEventListener('paste', (e) => {
  const items = Array.from(e.clipboardData?.items || []);
  const imgFiles = items.filter((it) => it.kind === 'file' && it.type.startsWith('image/')).map((it) => it.getAsFile()).filter(Boolean);
  if (imgFiles.length > 0) {
    e.preventDefault();
    addImageFiles(imgFiles);
  }
});
const composerDropEl = document.getElementById('composerCard');
composerDropEl?.addEventListener('dragover', (e) => {
  if (Array.from(e.dataTransfer?.types || []).includes('Files')) {
    e.preventDefault();
    composerDropEl.classList.add('drag-over');
  }
});
composerDropEl?.addEventListener('dragleave', () => composerDropEl.classList.remove('drag-over'));
composerDropEl?.addEventListener('drop', (e) => {
  composerDropEl.classList.remove('drag-over');
  const imgFiles = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
  if (imgFiles.length > 0) {
    e.preventDefault();
    addImageFiles(imgFiles);
  }
});
document.getElementById('depthSelect').onchange = (e) => applyDepthTier(e.target.value);
document.getElementById('variancePresetBtn').onclick = () => applyDepthTier('variance');

document.getElementById('repoSelect').onchange = (e) => {
  const customInput = document.getElementById('customRepoInput');
  if (e.target.value === '__custom__' && standaloneCfg?.browse) {
    customInput.style.display = 'none';
    renderRepoSelector(); // the list goes on showing the project that is open
    return browseFolder();
  }
  if (['__custom__', '__typed__'].includes(e.target.value)) {
    customInput.style.display = 'block';
    customInput.focus();
  } else {
    customInput.style.display = 'none';
    if (standaloneCfg) return selectFolder(e.target.value);
    state.repoPath = e.target.value;
    const found = (state.knownWorkspaces || []).find((w) => w.path === e.target.value);
    if (found) state.repoName = found.name;
    renderAll();
  }
};

document.getElementById('customRepoInput').onchange = (e) => {
  if (!e.target.value.trim()) return;
  if (standaloneCfg) return selectFolder(e.target.value.trim());
  state.repoPath = e.target.value.trim();
  state.repoName = state.repoPath.split(/[\\\\/]/).filter(Boolean).pop() || 'Repo';
  renderAll();
};

document.getElementById('addSeatBtn').onclick = () => {
  if (state.seats.length >= 7) return;
  const connected = Array.isArray(state.connectedProviders) && state.connectedProviders.length > 0
    ? state.connectedProviders
    : [...new Set(state.seats.map((s) => s.provider))];
  const nextProvider = connected[state.seats.length % connected.length] || 'claude';
  const catalogMatch = state.catalog.find((c) => c.provider === nextProvider) || state.catalog.find(c=>c.provider==='claude');
  const lensOrder = ['security', 'red_team', 'architect', 'minimalist', 'neutral'];
  const nextLens = lensOrder[state.seats.length % lensOrder.length];
  state.seats.push({
    id: nextProvider + '-' + nextLens + '-' + (state.seats.length + 1),
    provider: catalogMatch.provider,
    model: catalogMatch.value,
    reasoningEffort: 'medium',
    roleLens: nextLens,
    temperature: state.temperature ?? 0.2,
  });
  state.lastAddedSeatIdx = state.seats.length - 1;
  renderAll();
  setTimeout(() => {
    const panel = document.getElementById('advancedPanel');
    if (panel) panel.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    const cards = document.querySelectorAll('#seatList .seat-card:not(.vacant-slot)');
    const target = cards[state.lastAddedSeatIdx];
    if (target) {
      target.classList.add('just-added');
      target.querySelector('select')?.focus({ preventScroll: true });
      setTimeout(() => target.classList.remove('just-added'), 3200);
    }
  }, 40);
};

document.getElementById('quorumSelect').onchange = (e) => { state.quorum = Number(e.target.value) || 2; renderAll(); };

document.getElementById('northStar').oninput = (e) => {
  state.objective = e.target.value;
  const askBtn = document.getElementById('copyPrompt');
  if (askBtn && (!state.activity || state.activity === 'idle')) {
    askBtn.disabled = Boolean(state.paused) || !(hasQuestion() || (state.scope === 'repo' && state.attachDiff && state.askMode !== 'ideas'));
  }
  state.ideaProblem = '';
  if (!state.objective.trim()) state.workAlong = null;
  syncPrompt();
  renderAskCost();
  renderWorkStart();
  if (typeof renderAskPair === 'function') renderAskPair();
};

async function toggleCouncilPaused(nextPaused) {
  state.paused = nextPaused;
  renderAll();
  const res = await callMcpTool('council_set_prefs', {
    paused: nextPaused,
    scope: state.scope,
    repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
  });
  setToast(res.ok ? (nextPaused ? 'Council is Off.' : 'Council is On.') : 'Toggled locally.');
}

document.getElementById('togglePause').onclick = () => toggleCouncilPaused(!state.paused);
document.getElementById('wakeCouncilBtn').onclick = () => toggleCouncilPaused(false);

async function restartCouncilPanel() {
  state.paused = false;
  state.proseMode = false;
  state.chamberReady = false;
  state.parentRunId = '';
  state.parentRunTitle = '';
  state.activeGoalId = '';
  state.attachDiff = false;
  state.workAlong = null;
  state.diffManifest = null;
  state.objective = '';
  state.view = 'start';
  const box = document.getElementById('northStar');
  if (box) box.value = '';
  renderAll();
  if (mcpHostReady) {
    await callMcpTool('council_set_prefs', { paused: false });
    const res = await callMcpTool('council_live_state', {
      since_rev: 0,
      repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
    });
    if (res.ok && res.result?.structuredContent && !res.result.structuredContent.unchanged) {
      applyStructuredPayload(res.result.structuredContent);
    }
  }
  setToast('Council restarted & synced.');
  document.getElementById('northStar')?.focus();
}
document.getElementById('restartCouncilBtn').onclick = () => {
  document.getElementById('prefsMenu')?.classList.add('hidden');
  restartCouncilPanel();
};

async function setDetailLevel(level) {
  state.detailLevel = level;
  if (typeof rememberView === 'function') rememberView();
  renderAll();
  const res = await callMcpTool('council_set_prefs', { detail_level: level });
  setToast(res.ok ? (level === 'plain' ? 'Guided view' : 'Developer view') : 'Updated locally.');
}
document.getElementById('tonePlainBtn').onclick = () => setDetailLevel('plain');
document.getElementById('toneTechBtn').onclick = () => setDetailLevel('technical');

async function setLayoutMode(mode) {
  const next = ['inline', 'sidebar', 'fullscreen'].includes(mode) ? mode : 'inline';
  state.layoutMode = next;
  renderAll();
  document.getElementById('prefsMenu')?.classList.add('hidden');
  await callMcpTool('council_set_prefs', { layout_mode: next }).catch(() => {});
  if (next === 'sidebar') {
    if (!standaloneCfg && mcpHostReady) {
      await callMcpTool('council_open_panel', { repo_path: state.scope === 'repo' ? state.repoPath : '' }).catch(() => {});
      setToast('Layout: Sidebar — opened in side pane.');
    } else {
      setToast('Layout: Sidebar saved (use + → Council in your IDE side pane).');
    }
  } else if (next === 'fullscreen') {
    if (standaloneCfg && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setToast('Layout: Full-screen.');
    } else {
      setToast('Layout: Full-screen saved — click Council in the left rail (or open standalone app from any IDE).');
    }
  } else {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    setToast('Layout: Inline — /council stays right in your chat.');
  }
}
document.getElementById('layoutInlineBtn')?.addEventListener('click', () => setLayoutMode('inline'));
document.getElementById('layoutSidebarBtn')?.addEventListener('click', () => setLayoutMode('sidebar'));
document.getElementById('layoutFullscreenBtn')?.addEventListener('click', () => setLayoutMode('fullscreen'));
document.getElementById('toggleCompanionComposerBtn')?.addEventListener('click', () => {
  const card = document.getElementById('composerCard');
  if (!card) return;
  const collapsed = card.classList.toggle('companion-collapsed');
  const btn = document.getElementById('toggleCompanionComposerBtn');
  if (btn) btn.textContent = collapsed ? say('Quick ask') : say('Hide ask');
  if (!collapsed) document.getElementById('northStar')?.focus();
});

document.getElementById('tempSelect').onchange = (e) => {
  const t = Number(e.target.value);
  if (Number.isFinite(t)) {
    state.temperature = t;
    state.seats = state.seats.map((s) => ({ ...s, temperature: t }));
    renderAll();
  }
};

document.getElementById('addBoundaryBtn').onclick = () => {
  const inp = document.getElementById('newBoundary');
  if (!inp.value.trim()) return;
  state.boundaries.push(inp.value.trim());
  inp.value = '';
  renderAll();
};

document.getElementById('copyInvokeBtn').onclick = () => {
  const cmd = buildInvokeCommand();
  navigator.clipboard?.writeText(cmd);
  setToast('Copied: ' + cmd.slice(0, 36));
};

${reviewTarget.toString()}
${checkReviewContext.toString()}
/** The next step on an alert about an answer: open it, from wherever the person is by then. */
function toAnswer(review) {
  const home = state.scope === 'general' ? '__general__' : state.repoPath;
  return review?.runId ? ['Open review', () => openLate({ runId: review.runId, folder: folderKey(home), repoPath: home, review })] : true;
}
function openHealth() {
  state.healthExpanded = true;
  renderAll();
}
function presentAnswer(payload, submitted, parent) {
  const open = state.view === 'start' && !state.proseMode && state.objective === submitted && state.parentRunId === parent;
  if (open && payload.review) {
    // The next question is still about the step that was saved in the chat, or the idea this one was asked for
    state.activeGoalId = state.chat ? goalOfChat(state.chat.id) : state.activeGoalId && openGoals().some((g) => g.id === state.activeGoalId) ? state.activeGoalId : '';
    state.parentRunId = '';
    state.parentRunTitle = '';
    state.objective = state.parkedDraft || '';
    state.parkedDraft = '';
    document.getElementById('northStar').value = state.objective;
    state.attachDiff = false;
    state.workAlong = null;
    state.diffManifest = null;
    state.showFullDetails = false;
    state.chamberReady = false;
    state.lateReview = null;
    state.liveProgress = null;
    state.activity = 'idle';
    const useTablePlay = !state.calmMode && typeof startTablePlayback === 'function';
    state.objective = '';
    const nsClear = document.getElementById('northStar');
    if (nsClear) nsClear.value = '';
    document.getElementById('clearDraftBtn')?.classList?.add('hidden');
    applyStructuredPayload({...payload, view: useTablePlay ? 'start' : 'review', activity:'idle'}, {autoSwitchView:true});
    if (!useTablePlay) {
      const answer = document.getElementById('reviewDoFirst');
      answer.focus({preventScroll:true});
      document.getElementById('viewReview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setToast(parent ? 'Follow-up answered.' : 'Review complete.', document.hidden && toAnswer(payload.review));
    } else {
      state.tablePlayback = true;
      state.playbackStep = 0;
      state.view = 'start';
      renderAll();
      if (typeof window !== 'undefined') window.scrollTo?.({ top: 0, behavior: 'smooth' });
      startTablePlayback();
      setToast(parent ? 'Follow-up answered — playing out around the table.' : 'Review complete — playing out around the table.', document.hidden && toAnswer(payload.review));
    }
  } else {
    if (payload.review) {
      state.lateReview = {
        runId: payload.review.runId || '',
        folder: typeof currentFolder === 'function' ? currentFolder() : '',
        repoName: state.repoName || 'Workspace',
        review: payload.review,
      };
    }
    if (state.view !== 'start' || state.parentRunId !== parent) {
      if (payload.recentRuns) state.recentRuns = payload.recentRuns;
      renderAll();
      setToast('Review finished. Click Open review to read it.', toAnswer(payload.review));
      return;
    }
    state.chamberReady = true;
    applyStructuredPayload(payload, {autoSwitchView:false});
    setToast(say('Answer ready.', 'Your answer is ready.'), toAnswer(payload.review));
  }
}
/** A review that came in while another project was open. It waits there, with a notice here. */
function arrivedLate(payload, job) {
  const target = job.folder === currentFolder() ? state : folderViews.get(job.folder);
  if (target && target.view === 'start' && target.parentRunId === job.parent && target.objective === job.submitted) {
    Object.assign(target, {review:payload.review,unreadReview:true,activity:'idle',chamberReady:true});
  }
  if (payload.review) {
    const originWs = (state.knownWorkspaces || []).find((w) => folderKey(w.path) === job.folder);
    state.lateReview = {
      runId: payload.review.runId || '',
      folder: job.folder,
      repoPath: job.folder === '__general__' ? '__general__' : (originWs?.path || job.folder),
      repoName: job.folder === '__general__' ? 'General' : (originWs?.name || job.folder),
      review: payload.review,
    };
    const late = state.lateReview;
    setToast(say('Review finished for ' + late.repoName + '.', 'Your answer is ready' + (late.repoName === 'General' ? '.' : ' for ' + late.repoName + '.')), ['Open review', () => openLate(late)]);
  }
  if (payload.recentRuns) state.recentRuns = payload.recentRuns;
  renderAll();
}

/**
 * Every long request goes through here. It gets a ticket that outlives the page, so after a reload the page shows the
 * work again and collects the same answer, instead of looking idle and being asked (and paid for) twice.
 */
const JOBS = {
  review: {
    word: 'Reviewing',
    begin() { Object.assign(state, { askMode: 'review', activityMessage: say('Council is reviewing...') }); },
    done(res, job, here) {
      const payload = res.ok && res.result?.structuredContent;
      if (!payload) return setToast(res.error || 'Review failed or timed out — check provider status.', ['See members', openHealth]);
      if (!here) return arrivedLate(payload, job);
      state.vibeSteering = '';
      state.attachedImages = [];
      if (typeof renderContextAttachments === 'function') renderContextAttachments();
      presentAnswer(payload, job.submitted, job.parent);
      if (payload.review?.notLinked) setToast(payload.review.notLinked);
    },
  },
  ideas: {
    word: 'Thinking',
    begin(job) {
      Object.assign(state, { askMode: 'ideas', activityMessage: 'Coming up with ideas…', ideaChairs: job.chairs, ideaProblem: '', chamberReady: false, tablePlayback: false });
    },
    done: (res, job, here) => showIdeas(res, job, here),
  },
  lead: {
    word: 'Thinking',
    begin(job) { Object.assign(state, { askMode: 'review', activityMessage: job.members[0].name + ' is answering…', chatAsk: job.question, chamberReady: false, tablePlayback: false }); },
    done: (res, job, here) => showLeadReply(res, job, here),
  },
  help: {
    word: 'Answering',
    begin(job) { Object.assign(state, { askMode: 'review', activityMessage: job.members[0].name + ' is answering…', chamberReady: false, tablePlayback: false }); },
    done: (res, job, here) => showLeadAnswer(res, job, here),
  },
  step: {
    word: 'Reviewing',
    begin(job) { Object.assign(state, { askMode: 'review', activityMessage: job.message, chamberReady: false }); },
    done: (res, job, here) => showStep(res, job, here),
  },
  round2: {
    word: 'Reviewing',
    begin() { Object.assign(state, { askMode: 'review', activityMessage: "Members are looking at each other's points..." }); },
    done(res, job, here) {
      const payload = res.ok && res.result?.structuredContent;
      if (!payload) return setToast(res.error || 'The second round did not work.', ['See members', openHealth]);
      if (!here) return arrivedLate(payload, job);
      state.vibeSteering = '';
      state.attachedImages = [];
      if (typeof renderContextAttachments === 'function') renderContextAttachments();
      applyStructuredPayload(payload, { autoSwitchView: true });
      setToast(payload.review?.notLinked || 'Second round done. The first answers are kept.', document.hidden && toAnswer(payload.review));
    },
  },
  again: {
    begin(job) { askingSeat = job.runId + '|' + job.seatKey; },
    done: (res, job) => showAskedAgain(res, job),
  },
};
const waiting = new Map(); // ticket → job
const jobIsHere = (job) => !folderLoading && job.folder === currentFolder();

function showJob(job) {
  const kind = JOBS[job.kind];
  if (!kind || !jobIsHere(job)) return;
  // Until the first progress comes in, show who was asked. Rev 0 asks for the progress so far, not only what changes next.
  if (kind.word) Object.assign(state, { activity: 'reviewing', liveProgress: job.asked ? { phase: 'reviewing', seats: job.asked } : null, ...(standaloneCfg ? { liveRev: 0 } : {}) });
  state.asking = job.members || null;
  kind.begin(job);
  renderAll();
  countUp(job);
}
function countUp(job) {
  const word = JOBS[job.kind]?.word;
  if (!word || !jobIsHere(job)) return;
  const secs = Math.max(0, Math.round((Date.now() - job.since) / 1000));
  document.getElementById(job.kind === 'lead' ? 'askLeadText' : 'askBtnText').textContent = word + ' · ' + secs + 's';
  const el = document.getElementById('chamberElapsed');
  if (el) el.textContent = secs + (secs === 1 ? ' second' : ' seconds') + say(' elapsed', ' so far');
}
function doJob(job, name, args) {
  const ticket = Date.now().toString(36) + Math.random().toString(36).slice(2);
  Object.assign(job, { folder: currentFolder(), since: Date.now() });
  if (args.seats && !job.members) job.asked = args.seats.map((s, i) => ({ seatKey: s.id || 's' + i, provider: s.provider,
    label: s.label || s.provider[0].toUpperCase() + s.provider.slice(1), status: 'reviewing', durationMs: 0 }));
  waiting.set(ticket, job);
  return followJob(ticket, job, callMcpTool(name, args, ticket));
}
async function followJob(ticket, job, answer) {
  showJob(job);
  persistTabState();
  const tick = setInterval(() => countUp(job), 1000);
  let res = await answer;
  // The line dropped (a laptop went to sleep, say) while Council may still be working on it
  for (let i = 0; standaloneCfg && res.lost && i < 5; i++) {
    await new Promise((next) => setTimeout(next, 1500));
    res = await callMcpTool('council_collect', {}, ticket);
  }
  clearInterval(tick);
  waiting.delete(ticket);
  const here = jobIsHere(job);
  if (here && JOBS[job.kind].word) Object.assign(state, { activity: 'idle', activityMessage: '', liveProgress: null, asking: null });
  JOBS[job.kind].done(res, job, here);
  renderAll();
  if (typeof refreshLeft === 'function') refreshLeft();
  refreshWork();
  refreshPlans(true);
}

let checkingContext = false;
document.getElementById('copyPrompt').onclick = async () => {
  const askBtn = document.getElementById('copyPrompt');
  if (folderLoading || checkingContext || askBtn.disabled || state.paused) return;
  if (!state.objective.trim() && !state.attachDiff && typeof chatQuestion === 'function' && chatQuestion()) fillFromChat();
  const how = howToFor();
  if (how) return how === 'lead' ? askTheLead(state.objective.trim()) : showHowTo(how, { asked: state.objective.trim() });
  if (state.askMode === 'ideas') return getIdeas();
  const invokeCmd = buildInvokeCommand();
  const q = state.objective.trim() || (state.attachDiff ? say('Review my current git diff for bugs, risks, and improvements.') : '');
  if (q.length < 3) {
    setToast('Type a question or attach git diff first.');
    return;
  }
  if (mcpHostReady) {
    let context = {};
    if (standaloneCfg && state.scope === 'repo') {
      const before = () => JSON.stringify([folderRevision, state.scope, state.repoPath, state.objective, state.parentRunId, state.seats, state.attachDiff]);
      const original = before();
      checkingContext = true;
      document.getElementById('askBtnText').textContent = 'Checking…';
      try {
        context = await checkReviewContext(q);
      } finally {
        checkingContext = false;
      }
      state.pickFiles = false;
      if (!context || state.paused) return renderAll();
      if (before() !== original) return setToast('Context changed. Check your draft and try again.');
    }
    await doJob({ kind: 'review', submitted: state.objective, parent: state.parentRunId }, 'council_ask', {
      question: q,
      repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
      session_id: sessionForFolder(),
      parent_run_id: state.parentRunId || undefined,
      goal_id: state.activeGoalId || undefined,
      ...(standaloneCfg ? {context_summary:askContext(), chat_id:state.chat?.id} : {}),
      diff_mode: state.scope === 'repo' && state.attachDiff ? 'head' : 'none',
      images: Array.isArray(state.attachedImages) && state.attachedImages.length > 0 ? state.attachedImages : undefined,
      ...(standaloneCfg ? { scope: state.scope, ...context } : {}),
      seats: whoIsAsked(),
      temperature: state.temperature,
      quorum: whoIsAsked().length > 1 ? state.quorum : undefined,
    });
    return;
  }
  if (mcpHostReady && hostCapabilities && hostCapabilities.message) {
    const pushed = await sendHostMessage(invokeCmd);
    if (pushed.ok) {
      setToast('Sent to chat.');
      return;
    }
  }
  navigator.clipboard?.writeText(invokeCmd);
  setToast('Copied /council command.');
};

function syncPulseGridVisibility() {
  const grid = document.getElementById('memberPulseGrid');
  const panel = document.getElementById('advancedPanel');
  if (!grid) return;
  const provs = state.providers || {};
  const byProv = state.usage?.today?.byProvider || {};
  const softCapUsd = Number(state.usage?.softDailyCapUsd || 5);
  let alertCount = 0;
  let warnCount = 0;
  let signInNeededCount = 0;
  (state.seats || []).forEach((seat) => {
    const id = String(seat.provider || '').toLowerCase();
    const info = provs[id] || {};
    const u = byProv[id] || {};
    const isPlan = onPlan(seat);
    const needsSignIn = isPlan && info.cliAvailable && info.cliSignedIn === false;
    const spendPct = !isPlan && softCapUsd > 0 ? Math.round(((u.costUsd || 0) / softCapUsd) * 100) : 0;
    const rl = u.rateLimit && typeof u.rateLimit.pctRemaining === 'number' ? u.rateLimit.pctRemaining : null;
    const pq = planLeft(seat);
    const money = creditLeft(seat);
    const hasCliWarn = Boolean(info.sessionWarning || pq?.lowWarning || money?.low);
    if (needsSignIn) { alertCount += 1; signInNeededCount += 1; }
    else if (info.cooldownUntil || pq?.backAtIso || info.ready === false || money?.low === 3) alertCount += 1;
    else if (hasCliWarn || (rl !== null && rl <= 25) || spendPct >= 75) warnCount += 1;
  });
  const hasAttention = alertCount > 0 || warnCount > 0;
  const pill = document.getElementById('healthTogglePill');
  const pillLbl = document.getElementById('healthPillLabel');
  if (pill && pillLbl) {
    pill.classList.toggle('alert', alertCount > 0);
    pill.classList.toggle('warn', alertCount === 0 && warnCount > 0);
    const issueN = alertCount + warnCount;
    const open = typeof standaloneCfg !== 'undefined' && standaloneCfg && state.healthExpanded;
    pill.classList.toggle('open', Boolean(open));
    pillLbl.textContent = open ? '‹ Back to table' : issueN > 0 ? String(issueN) : '';
    const unknown = !issueN && (!state.seats.length || state.seats.some(s => typeof provs[String(s.provider).toLowerCase()]?.ready !== 'boolean'));
    pill.classList.toggle('unknown', unknown);
    if (standaloneCfg && !open) {
      const status = signInNeededCount === issueN && issueN ? 'Sign in needed'
        : alertCount ? issueN + (issueN === 1 ? ' needs attention' : ' need attention')
        : warnCount ? issueN + (issueN === 1 ? ' warning' : ' warnings')
        : unknown ? 'Unconfirmed' : 'All ready';
      pillLbl.textContent = 'Health · ' + status;
    }
    nameIcon(pill, !open && unknown ? 'Health · Unconfirmed' : open
      ? '‹ Back to table'
      : signInNeededCount > 0
      ? say('Health · ' + signInNeededCount + ' need sign-in', signInNeededCount + (signInNeededCount === 1 ? ' needs' : ' need') + ' you to sign in')
      : issueN > 0
        ? say('Health · ' + issueN + ' needs attention', issueN + (issueN === 1 ? ' needs' : ' need') + ' a look')
        : (state.healthExpanded ? say('Health · Hide') : say('Health · All ready')));
  }
  const shouldShow = !(panel && panel.open) && Boolean(state.healthExpanded);
  grid.classList.toggle('hidden', !shouldShow);
  if (pill) pill.setAttribute('aria-expanded', shouldShow ? 'true' : 'false');
}

function replaceUnavailableSeat(providerId) {
  const seats = Array.isArray(state.seats) ? state.seats : [];
  const idx = seats.findIndex((s) => String(s.provider || '').toLowerCase() === providerId);
  if (idx < 0) return false;
  const provs = state.providers || {};
  const readyAlt = Object.entries(provs).find(([k, info]) => k !== providerId && info && info.ready && !info.cooldownUntil)?.[0];
  if (!readyAlt) {
    setToast('No other ready reviewer available to swap in.');
    return false;
  }
  const match = (state.catalog || []).find((c) => c.provider === readyAlt) || { provider: readyAlt, value: provs[readyAlt]?.model || readyAlt };
  seats[idx] = {
    ...seats[idx],
    id: readyAlt + '-swap-' + (idx + 1),
    provider: match.provider,
    model: match.value,
  };
  const oldName = providerId[0].toUpperCase() + providerId.slice(1);
  const newName = readyAlt[0].toUpperCase() + readyAlt.slice(1);
  if (mcpHostReady) {
    callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum });
  }
  setToast(say('Replaced ' + oldName + ' seat with ' + newName + '.', newName + ' has taken the place of ' + oldName + '.'));
  renderAll();
  return true;
}

let prevTableSeatSigs = [];
let prevTableEfforts = [];
let mascotUidSeq = 1;
function buildMascotSvg(provider, effort = 'medium', mood = 'calm', seatIndex = 0, roleLens = '') {
  if (typeof buildOrbSvg === 'function' && document.body.classList.contains('one-screen')) return buildOrbSvg(provider, effort, mood, roleLens, seatIndex === 0 && roleLens !== '');
  const id = String(provider || '').toLowerCase();
  const lvl = String(effort || 'medium').toLowerCase();
  const m = String(mood || 'calm').toLowerCase();
  const isBuff = lvl === 'high';
  const isSlim = lvl === 'low';
  const uid = 'mc' + (mascotUidSeq++);

  // Model outfit palette (each character wears the assigned model's logo & colors as clothes)
  const palette = id.includes('claude')
    ? { hi: '#fbbf24', mid: '#d97706', lo: '#92400e', suit: '#b45309', emblem: 'claude' }
    : id.includes('codex') || id.includes('openai')
      ? { hi: '#34d399', mid: '#10b981', lo: '#065f46', suit: '#047857', emblem: 'codex' }
      : id.includes('gemini')
        ? { hi: '#c4b5fd', mid: '#8b5cf6', lo: '#4c1d95', suit: '#6d28d9', emblem: 'gemini' }
        : id.includes('deepseek')
          ? { hi: '#7dd3fc', mid: '#0ea5e9', lo: '#075985', suit: '#0369a1', emblem: 'deepseek' }
          : id.includes('grok')
            ? { hi: '#f3f4f6', mid: '#9ca3af', lo: '#374151', suit: '#4b5563', emblem: 'grok' }
            : id.includes('qwen')
              ? { hi: '#f9a8d4', mid: '#ec4899', lo: '#831843', suit: '#be185d', emblem: 'qwen' }
              : { hi: '#fde68a', mid: '#f59e0b', lo: '#78350f', suit: '#b45309', emblem: 'other' };

  // 7 distinct sculpted character silhouettes (one per chair 0..6) wearing the model's outfit!
  const charTone = [
    { skinHi: '#fef3c7', skinMid: '#f5c78e', skinLo: '#c08448' }, // Seat 1
    { skinHi: '#d1fae5', skinMid: '#6ee7b7', skinLo: '#059669' }, // Seat 2
    { skinHi: '#ede9fe', skinMid: '#c4b5fd', skinLo: '#7c3aed' }, // Seat 3
    { skinHi: '#e0f2fe', skinMid: '#7dd3fc', skinLo: '#0284c7' }, // Seat 4
    { skinHi: '#fce7f3', skinMid: '#f9a8d4', skinLo: '#db2777' }, // Seat 5
    { skinHi: '#f3f4f6', skinMid: '#d1d5db', skinLo: '#6b7280' }, // Seat 6
    { skinHi: '#ffedd5', skinMid: '#fdba74', skinLo: '#ea580c' }, // Seat 7
  ][Math.abs(Number(seatIndex) || 0) % 7];

  const defs = '<defs>'
    + '<radialGradient id="' + uid + 'h" cx="35%" cy="28%" r="72%">'
    + '<stop offset="0%" stop-color="' + palette.hi + '"/>'
    + '<stop offset="58%" stop-color="' + palette.mid + '"/>'
    + '<stop offset="100%" stop-color="' + palette.lo + '"/>'
    + '</radialGradient>'
    + '<radialGradient id="' + uid + 'b" cx="35%" cy="25%" r="75%">'
    + '<stop offset="0%" stop-color="' + charTone.skinHi + '"/>'
    + '<stop offset="55%" stop-color="' + charTone.skinMid + '"/>'
    + '<stop offset="100%" stop-color="' + charTone.skinLo + '"/>'
    + '</radialGradient>'
    + '<linearGradient id="' + uid + 's" x1="0%" y1="0%" x2="100%" y2="100%">'
    + '<stop offset="0%" stop-color="' + palette.hi + '"/>'
    + '<stop offset="50%" stop-color="' + palette.suit + '"/>'
    + '<stop offset="100%" stop-color="' + palette.lo + '"/>'
    + '</linearGradient>'
    + '</defs>';

  // 7 distinct sculpted character head shapes (matching the matte-ceramic concept sheet!)
  const idx = Math.abs(Number(seatIndex) || 0) % 7;
  let headShape = '';
  if (idx === 0 || palette.emblem === 'claude' && idx === 0) {
    // Sculpted sunburst-crown head
    headShape = '<path d="M24 5 L27.5 10.5 L34 8.5 L33.5 15 L39.5 18 L35 23 L38 29 L31.5 29.5 L29.5 35 L24 31.5 L18.5 35 L16.5 29.5 L10 29 L13 23 L8.5 18 L14.5 15 L14 8.5 L20.5 10.5 Z" fill="url(#' + uid + 'h)"/>';
  } else if (idx === 1) {
    // Sculpted bevelled hexagon head
    headShape = '<path d="M24 7 L36 13.5 Q37.5 14.5 37.5 16.5 L37.5 26.5 Q37.5 28.5 36 29.5 L24 35.5 L12 29.5 Q10.5 28.5 10.5 26.5 L10.5 16.5 Q10.5 14.5 12 13.5 Z" fill="url(#' + uid + 'h)"/>';
  } else if (idx === 2) {
    // Sculpted iridescent four-point star head
    headShape = '<path d="M24 5 Q28 16 39 20 Q28 24 24 36 Q20 24 9 20 Q20 16 24 5 Z" fill="url(#' + uid + 'h)"/>';
  } else if (idx === 3) {
    // Sculpted rounded cube-visor head
    headShape = '<rect x="11" y="8" width="26" height="25" rx="9" fill="url(#' + uid + 'h)"/>';
  } else if (idx === 4) {
    // Sculpted soft dome-bot head with ear nubs
    headShape = '<circle cx="11" cy="20" r="3.5" fill="url(#' + uid + 'h)"/><circle cx="37" cy="20" r="3.5" fill="url(#' + uid + 'h)"/><ellipse cx="24" cy="20" rx="13" ry="12.5" fill="url(#' + uid + 'h)"/>';
  } else if (idx === 5) {
    // Sculpted faceted diamond-crest head
    headShape = '<polygon points="24,6 37,16 33,32 15,32 11,16" fill="url(#' + uid + 'h)"/>';
  } else {
    // Sculpted smooth capsule-crown head
    headShape = '<rect x="12" y="7" width="24" height="26" rx="12" fill="url(#' + uid + 'h)"/>';
  }

  // Glossy eyes with crisp white catchlights + expressive moods
  let face = '';
  let moodFX = '';
  if (m === 'excited') {
    face = '<path class="m-eye" d="M16.8 20 Q19.2 16.8 21.6 20" fill="none" stroke="#141518" stroke-width="2.1" stroke-linecap="round"/>'
      + '<path class="m-eye" d="M26.4 20 Q28.8 16.8 31.2 20" fill="none" stroke="#141518" stroke-width="2.1" stroke-linecap="round"/>'
      + '<path d="M20.5 23.8 Q24 27.8 27.5 23.8 Z" fill="#141518"/>';
    moodFX = '<g fill="#fbbf24"><path d="M8 7 L9 10 L12 11 L9 12 L8 15 L7 12 L4 11 L7 10 Z"/><path d="M40 6 L40.8 8.5 L43 9.2 L40.8 10 L40 12.5 L39.2 10 L37 9.2 L39.2 8.5 Z"/></g>';
  } else if (m === 'irritated') {
    face = '<ellipse class="m-eye" cx="19.2" cy="20.5" rx="2.7" ry="3.1" fill="#fff"/><circle cx="19.5" cy="20.8" r="1.7" fill="#141518"/><circle cx="18.9" cy="19.9" r=".65" fill="#fff"/>'
      + '<ellipse class="m-eye" cx="28.8" cy="20.5" rx="2.7" ry="3.1" fill="#fff"/><circle cx="28.5" cy="20.8" r="1.7" fill="#141518"/><circle cx="27.9" cy="19.9" r=".65" fill="#fff"/>'
      + '<line x1="15.8" y1="16.2" x2="22" y2="18.4" stroke="#141518" stroke-width="2" stroke-linecap="round"/>'
      + '<line x1="32.2" y1="16.2" x2="26" y2="18.4" stroke="#141518" stroke-width="2" stroke-linecap="round"/>'
      + '<path d="M21 26.2 Q24 23.8 27 26.2" fill="none" stroke="#141518" stroke-width="1.8" stroke-linecap="round"/>';
    moodFX = '<path d="M38 9 Q41 6 43 9 Q45 10 43 13 Q41 14 39 12" fill="none" stroke="#f43f5e" stroke-width="1.6" stroke-linecap="round"/>';
  } else if (m === 'skeptical') {
    face = '<ellipse class="m-eye" cx="19.2" cy="20.2" rx="2.7" ry="3.1" fill="#fff"/><circle cx="20.1" cy="20.2" r="1.7" fill="#141518"/><circle cx="19.4" cy="19.3" r=".65" fill="#fff"/>'
      + '<ellipse class="m-eye" cx="28.8" cy="20.2" rx="2.7" ry="2.5" fill="#fff"/><circle cx="29.6" cy="20.2" r="1.6" fill="#141518"/><circle cx="29" cy="19.5" r=".6" fill="#fff"/>'
      + '<line x1="16" y1="16.6" x2="22" y2="16.6" stroke="#141518" stroke-width="1.6" stroke-linecap="round"/>'
      + '<path d="M26 16 Q29 14.2 32 16.4" fill="none" stroke="#141518" stroke-width="1.7" stroke-linecap="round"/>'
      + '<path d="M21.5 25.5 Q24.5 24.4 27 25.2" fill="none" stroke="#141518" stroke-width="1.6" stroke-linecap="round"/>';
  } else if (m === 'focused') {
    face = '<ellipse class="m-eye" cx="19.2" cy="20.2" rx="2.7" ry="3" fill="#fff"/><circle cx="19.2" cy="20.4" r="1.7" fill="#141518"/><circle cx="18.6" cy="19.5" r=".65" fill="#fff"/>'
      + '<ellipse class="m-eye" cx="28.8" cy="20.2" rx="2.7" ry="3" fill="#fff"/><circle cx="28.8" cy="20.4" r="1.7" fill="#141518"/><circle cx="28.2" cy="19.5" r=".65" fill="#fff"/>'
      + '<line x1="16.2" y1="16.4" x2="21.6" y2="17.2" stroke="#141518" stroke-width="1.6" stroke-linecap="round"/>'
      + '<line x1="31.8" y1="16.4" x2="26.4" y2="17.2" stroke="#141518" stroke-width="1.6" stroke-linecap="round"/>'
      + '<line x1="21.5" y1="25.2" x2="26.5" y2="25.2" stroke="#141518" stroke-width="1.6" stroke-linecap="round"/>';
  } else {
    face = '<ellipse class="m-eye" cx="19.2" cy="20" rx="2.8" ry="3.3" fill="#fff"/><circle cx="19.2" cy="20.2" r="1.8" fill="#141518"/><circle cx="18.5" cy="19.2" r=".75" fill="#fff"/>'
      + '<ellipse class="m-eye" cx="28.8" cy="20" rx="2.8" ry="3.3" fill="#fff"/><circle cx="28.8" cy="20.2" r="1.8" fill="#141518"/><circle cx="28.1" cy="19.2" r=".75" fill="#fff"/>'
      + '<path d="M21 24.8 Q24 27 27 24.8" fill="none" stroke="#141518" stroke-width="1.7" stroke-linecap="round"/>';
  }

  // Model logo worn on the character's chest outfit!
  let chestLogo = '';
  if (palette.emblem === 'claude') {
    chestLogo = '<g stroke="#fef3c7" stroke-width="1.15" stroke-linecap="round"><line x1="24" y1="36.5" x2="24" y2="42.5"/><line x1="21" y1="39.5" x2="27" y2="39.5"/><line x1="21.8" y1="37.3" x2="26.2" y2="41.7"/><line x1="26.2" y1="37.3" x2="21.8" y2="41.7"/></g>';
  } else if (palette.emblem === 'codex') {
    chestLogo = '<polygon points="24,36.2 27,37.8 27,41.2 24,42.8 21,41.2 21,37.8" fill="none" stroke="#ecfdf5" stroke-width="1.2"/>';
  } else if (palette.emblem === 'gemini') {
    chestLogo = '<path d="M24 36 Q25 39 27.5 39.5 Q25 40 24 43 Q23 40 20.5 39.5 Q23 39 24 36 Z" fill="#f5f3ff"/>';
  } else {
    chestLogo = '<circle cx="24" cy="39.5" r="2.6" fill="none" stroke="#fff" stroke-width="1.2"/>';
  }

  // Sculpted rounded body + capsule limbs wearing the model outfit (scales slim / balanced / BUFF!)
  const bodyW = isBuff ? 22 : isSlim ? 13 : 16;
  const bodyX = 24 - bodyW / 2;
  const torso = '<rect x="' + bodyX + '" y="33" width="' + bodyW + '" height="13.5" rx="' + (isBuff ? 6.5 : 6) + '" fill="url(#' + uid + 's)"/>';
  const armStroke = isBuff ? '5.2' : isSlim ? '2.8' : '3.8';
  const arms = isBuff
    ? '<path class="m-arm-l" d="M13 36 Q7 35 6.5 29 Q6.5 27 9.5 27.5" stroke="url(#' + uid + 'h)" stroke-width="' + armStroke + '" stroke-linecap="round" fill="none"/>'
      + '<path class="m-arm-r" d="M35 36 Q41 35 41.5 29 Q41.5 27 38.5 27.5" stroke="url(#' + uid + 'h)" stroke-width="' + armStroke + '" stroke-linecap="round" fill="none"/>'
    : '<path class="m-arm-l" d="M' + (bodyX + 1) + ' 36.5 Q' + (bodyX - 4) + ' 39 ' + (bodyX - 5) + ' 43.5" stroke="url(#' + uid + 'h)" stroke-width="' + armStroke + '" stroke-linecap="round" fill="none"/>'
      + '<path class="m-arm-r" d="M' + (bodyX + bodyW - 1) + ' 36.5 Q' + (bodyX + bodyW + 4) + ' 39 ' + (bodyX + bodyW + 5) + ' 43.5" stroke="url(#' + uid + 'h)" stroke-width="' + armStroke + '" stroke-linecap="round" fill="none"/>';
  const legStroke = isBuff ? '4.6' : isSlim ? '3.1' : '3.8';
  const legs = '<path class="m-leg-l" d="M20 45 L19 51.5 L16.5 52" stroke="url(#' + uid + 'h)" stroke-width="' + legStroke + '" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    + '<path class="m-leg-r" d="M28 45 L29 51.5 L31.5 52" stroke="url(#' + uid + 'h)" stroke-width="' + legStroke + '" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';

  const halo = isBuff
    ? '<ellipse cx="24" cy="3.2" rx="9" ry="2.2" fill="none" stroke="#fde68a" stroke-width="1.6" opacity=".88"/>'
    : '';
  const laptopProp = (palette.emblem === 'codex')
    ? '<g class="m-laptop"><rect x="29" y="37" width="13" height="7.5" rx="1.5" fill="#1e293b" stroke="' + palette.hi + '" stroke-width="1.1"/><circle cx="35.5" cy="40.7" r="1.2" fill="' + palette.hi + '"/></g>'
    : '';

  return '<svg class="chair-mascot" viewBox="0 0 48 55" aria-hidden="true">'
    + defs
    + '<ellipse cx="24" cy="53" rx="12" ry="2" fill="rgba(0,0,0,.38)"/>'
    + halo
    + legs
    + arms
    + torso
    + chestLogo
    + headShape
    + face
    + moodFX
    + laptopProp
    + '</svg>';
}

let draggedChairIndex = null;
function swapTableChairs(fromIdx, toIdx) {
  if (!Array.isArray(state.seats)) return;
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= state.seats.length || toIdx >= state.seats.length) return;
  const copy = state.seats.slice();
  const moved = copy[fromIdx];
  copy[fromIdx] = copy[toIdx];
  copy[toIdx] = moved;
  const positions = chairNumbers(state.seats);
  state.seats = copy.map((seat,i)=>({...seat,chair:positions[i]}));
  state.seatsDirty = false;
  if (typeof callMcpTool === 'function') {
    callMcpTool('council_set_prefs', { preferred_seats: state.seats, preferred_quorum: state.quorum }).catch(() => {});
  }
  if (typeof renderAll === 'function') renderAll();
  if (typeof setToast === 'function') {
    const s0 = state.seats[0];
    const s0Info = s0 && typeof formatChairLabels === 'function' ? formatChairLabels(s0) : null;
    const chairName = s0Info ? (s0Info.providerLabel + ' · ' + s0Info.modelLabel) : (s0?.label || s0?.provider || 'Seat 1');
    setToast(toIdx === 0 || fromIdx === 0
      ? say('Seat 1 Orchestrator is now ' + chairName + '.', (s0Info?.providerLabel || 'This member') + ' is the lead now.')
      : say('Swapped chairs ' + (fromIdx + 1) + ' and ' + (toIdx + 1) + '.', 'They changed places.'));
  }
}

// Chair numbers are stable even when the compact reviewer array has gaps.
function chairNumbers(seats) {
  const free = [1,2,3,4,5,6,7];
  const occupied = seats.map((s, i) => {
    const number = i === 0 ? 1 : s.chair;
    return free.includes(number) ? free.splice(free.indexOf(number), 1)[0] : null;
  });
  return occupied.map(n => n || free.shift()).concat(free);
}

/** whenReady is for someone who still needs an AI: once it can answer, the window closes and the table is set again. */
function chooseChair(index, openAt, whenReady) {
  const current = state.seats[index];
  const numbers = chairNumbers(state.seats);
  const number = numbers[index];
  const before = JSON.stringify([state.repoPath, state.scope, state.seats]);
  const dialog = document.createElement('dialog');
  dialog.className = 'member-picker';
  dialog.setAttribute('aria-labelledby','memberTitle');
  document.body.appendChild(dialog);
  dialog.onclose = () => dialog.remove();
  const line = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    dialog.appendChild(el);
    return el;
  };
  function start(title) {
    dialog.replaceChildren();
    line('small',whenReady ? say('COUNCIL   /   PROVIDERS', 'YOUR TABLE') : say('COUNCIL   /   CHAIR ' + number, index === 0 ? 'THE LEAD' : 'PLACE ' + number + ' AT THE TABLE'));
    line('h2',title).id = 'memberTitle';
  }
  function commit(provider, model) {
    dialog.close();
    if (before !== JSON.stringify([state.repoPath, state.scope, state.seats]) || state.activity !== 'idle') {
      setToast('The table changed. Please choose the chair again.');
      return;
    }
    const seats = state.seats.map((s,i) => ({...s,chair:numbers[i]}));
    if (!provider) {
      seats.splice(index,1);
    } else {
      const seat = {id: 'chair-' + number, chair:number, provider, model,
        roleLens:current?.roleLens || 'neutral', reasoningEffort:current?.reasoningEffort || 'medium',
        temperature:current?.temperature ?? state.temperature ?? 0.2};
      if (current) seats[index] = seat;
      else seats.push(seat);
    }
    state.seats = seats;
    state.seatsDirty = false;
    renderAll();
    document.querySelector('.table-chair[data-chair="' + number + '"]')?.focus({preventScroll:true});
    callMcpTool('council_set_prefs',{seats,quorum:state.quorum}).then(res=>{
      if(!res.ok) setToast('Table updated for this session. Could not save preferences.');
    }).catch(()=>setToast('Could not save table preferences.'));
  }
  /** One group of things to pick: what it has in common is said once, above it. */
  function group(box, title, note, items, pick) {
    if (!items.length) return null;
    const g = document.createElement('section');
    const h = document.createElement('h3');
    h.textContent = title;
    g.appendChild(h);
    if (note) {
      const p = document.createElement('p');
      p.textContent = note;
      g.appendChild(p);
    }
    for (const item of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="pick-name"><span></span></span>';
      b.querySelector('.pick-name > span').textContent = (item.on ? '✓ ' : '') + item.name;
      if (item.tag) {
        const tag = document.createElement('span');
        tag.className = 'chair-pay ' + (item.tag === 'Plan' ? 'plan' : 'api');
        tag.textContent = item.tag;
        b.firstChild.appendChild(tag);
      }
      const words = [item.note, isGuided() || !item.value ? '' : item.value].filter(Boolean).join(' · ');
      if (words) {
        const s = document.createElement('small');
        s.textContent = words;
        b.appendChild(s);
      }
      if (item.on) b.setAttribute('aria-current', 'true');
      if (item.id) b.dataset.provider = item.id;
      b.onclick = () => pick(item);
      g.appendChild(b);
    }
    box.appendChild(g);
    return g;
  }
  /** The next step, when something has to happen before a model can be picked. */
  function nextStep(words, steps, main = 0) {
    const box = document.createElement('div');
    box.className = 'pick-next';
    const p = document.createElement('p');
    p.textContent = words;
    box.appendChild(p);
    steps.filter(Boolean).forEach(([label, go], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (i === main) b.className = 'main';
      b.textContent = label;
      b.onclick = go;
      box.appendChild(b);
    });
    dialog.appendChild(box);
  }
  const picks = () => {
    const box = document.createElement('div');
    box.className = 'picks';
    dialog.appendChild(box);
    return box;
  };
  function foot(...steps) {
    const box = document.createElement('div');
    box.className = 'pick-foot';
    steps.filter(Boolean).forEach(([label, go]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = go;
      box.appendChild(b);
    });
    dialog.appendChild(box);
  }
  function done() {
    (dialog.querySelector('[aria-current], .pick-next .main, section button, input') || dialog.querySelector('button'))?.focus();
    if (typeof layoutScreen === 'function') layoutScreen();
  }
  const isOn = (key, item) => current?.provider === key && [item.value, item.also].filter(Boolean).includes(current.model || key + '-cli');
  async function checkAgain(key, label) {
    const res = await callMcpTool('council_plan_usage', { after_answer: true });
    if (res.result?.structuredContent?.providers) state.providers = res.result.structuredContent.providers;
    if (whenReady && dialog.isConnected) {
      const info = state.providers;
      if (key ? info[key]?.cliSignedIn : ['claude', 'codex', 'gemini', 'openrouter'].some((id) => info[id]?.apiAvailable || (id === 'openrouter' && info[id]?.ready))) {
        dialog.close();
        return whenReady();
      }
      setToast(key ? label + ' is not signed in yet.' : 'No key found yet.');
    }
    renderAll();
    if (dialog.isConnected) (key ? models(key, label) : keys());
  }
  async function signIn(key, label) {
    const res = await callMcpTool('council_cli_login', { provider: key });
    const login = res.result?.structuredContent;
    if (!login?.launched) return setUp(key, label);
    models(key, label, 'signing');
    for (let i = 0; i < 40 && dialog.isConnected; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const seen = (await callMcpTool('council_cli_login', { check_only: true })).result?.structuredContent?.providers;
      if (seen?.[key]?.cliSignedIn) {
        state.providers = seen;
        setToast('You are signed in. ' + label + ' is ready.');
        return checkAgain(key, label);
      }
    }
  }
  async function setUp(key, label) {
    await copyReviewText('npm install -g ' + { claude: '@anthropic-ai/claude-code', codex: '@openai/codex', gemini: '@google/gemini-cli' }[key]);
    setToast(say('Copied the install command for ' + label + '.', 'Copied. This command, in a terminal window, sets up ' + label + '.'));
  }
  /** Where a key goes. Council reads it from a file, so nobody has to paste one into a page. */
  function keys() {
    start('Use a key');
    const copy = (name) => async () => { await copyReviewText(name + '=your-key-here'); setToast('Copied. This line goes into the file .env in the folder .council, with your own key in it.'); };
    nextStep(say('Set a key in ~/.council/.env, one per line, then check again. Calls are billed per use.', 'Council reads your key from the file .env, in the folder .council of your user folder. These copy the line for each kind of key. You pay per question.'), [
      ['OpenRouter', copy('OPENROUTER_API_KEY')], ['Claude', copy('ANTHROPIC_API_KEY')], ['ChatGPT', copy('OPENAI_API_KEY')], ['Gemini', copy('GEMINI_API_KEY')],
      ['Check again', () => checkAgain('', '')]], 4);
    foot(['Cancel', () => dialog.close()]);
    done();
  }
  function models(key, label, page) {
    start(label);
    const info = state.providers?.[key] || {};
    const has = memberChoices(key, info, state.catalog, questionPrice);
    const mark = (items) => items.map((item) => ({ ...item, on: isOn(key, item) }));
    const choose = (item) => commit(key, item.value);
    const back = whenReady ? ['Cancel', () => dialog.close()] : [say('← All connections'), menu];
    const other = [say('Pick another provider', 'Choose another AI'), menu];
    const again = ['Check again', () => checkAgain(key, label)];
    const own = ['claude', 'codex', 'gemini'].includes(key);
    const money = state.providers?.openrouter?.balance;

    if (page === 'signing') {
      nextStep('Finish signing in to ' + label + ' in the window that opened. This screen moves on by itself.', [again]);
      foot(back);
      return done();
    }
    if (own && info.limitNote) {
      nextStep(info.limitNote + '.', [other, current?.provider === key && ['Keep ' + label + ' and wait', () => dialog.close()]]);
      foot(back);
      return done();
    }
    if (own && !info.cliAvailable && !info.apiAvailable) {
      nextStep(say('The ' + label + ' CLI is not installed.', 'Council works with the ' + label + ' app on this computer, and it is not here yet.'), [['Copy the setup command', () => setUp(key, label)], again]);
      foot(back);
      return done();
    }
    if (key === 'openrouter' && !info.ready) {
      nextStep(say('Set OPENROUTER_API_KEY in ~/.council/.env, then check again.', 'OpenRouter sells models from many makers, and you pay per question. Council reads your key from the file .env, in the folder .council of your user folder.'), [
        ['1. Get a key ↗', () => window.open('https://openrouter.ai/settings/keys', '_blank', 'noopener')],
        ['2. Copy the line', async () => { await copyReviewText('OPENROUTER_API_KEY=your-key-here'); setToast('Copied. This line goes into the file .env in the folder .council, with your own key in it.'); }],
        ['3. ' + again[0], again[1]]]);
      foot(back);
      return done();
    }
    if (key === 'cursor' && !info.cliAvailable) {
      nextStep(say('Install Cursor Agent, sign in with cursor-agent login, then restart Council. The Cursor editor alone does not provide a reviewer.'), isGuided() ? [other, again] : [
        ['Copy the sign-in command', async () => { await copyReviewText('cursor-agent login'); setToast('Copied. This command, in a terminal window, signs you in.'); }], again]);
      foot(back);
      return done();
    }
    if (key === 'custom' && !info.ready) {
      nextStep(say('Set COUNCIL_CUSTOM_BASE_URL on the server to an OpenAI-compatible API base such as http://localhost:11434/v1. Use HTTPS for remote services. Set COUNCIL_CUSTOM_API_KEY if required, then restart Council.'), [other]);
      foot(back);
      return done();
    }

    if (own && info.cliAvailable && !info.cliSignedIn) {
      nextStep('Sign in, and the ' + label + ' plan you already pay for covers its models.', [['Sign in to ' + label + ' ↗', () => signIn(key, label)]]);
      if (whenReady) {
        foot(back);
        return done();
      }
      has.covered = [];
      has.more = [];
    }
    if (key === 'openrouter' && info.balance) {
      const left = '$' + info.balance.left.toFixed(2);
      const add = ['Add credits ↗', () => window.open('https://openrouter.ai/settings/credits', '_blank', 'noopener')];
      if (info.balance.low) nextStep((info.balance.low === 3 ? 'Nothing is' : 'Only ' + left + ' is') + ' left on OpenRouter.', [add, planReady(current) && ['Use my plan instead', () => commit(planReady(current), planReady(current) + '-cli')], again]);
      else line('p', left + ' left on OpenRouter' + (info.balance.seenLabel ? ' (as of ' + info.balance.seenLabel + ')' : '') + '. Council tells you when it runs low.').className = 'pick-left';
    }

    const box = picks();
    const plan = has.plan + (key === 'cursor' ? 'your Cursor account' : ' plan');
    const covers = say('Included in ' + (key === 'cursor' ? plan : 'your ' + plan) + ' ($0)', 'Covered by ' + (key === 'cursor' ? plan : 'your ' + plan));
    if (page === 'more') {
      const pays = (item) => whoPays(item.value, key, info) === 'plan';
      group(box, covers, 'No extra charge', mark(has.more.filter(pays)).map((item) => ({ ...item, note: '' })), choose);
      group(box, 'Costs extra', '', mark(has.more.filter((item) => !pays(item))), choose);
      typed(key, label);
      foot(['← Back to ' + label, () => models(key, label)]);
      return done();
    }
    group(box, covers, key === 'cursor' ? 'Counts toward what Cursor lets you use' : 'No extra charge', mark(has.covered), choose);
    const extra = group(box, key === 'openrouter' ? 'Pay per question' : key === 'custom' ? 'Your own model' : 'Costs extra',
      key === 'openrouter' ? 'The newest from well-known makers' : key === 'custom' ? 'Your question goes to ' + info.transport : info.keyFrom === 'OpenRouter' && money ? '$' + money.left.toFixed(2) + ' left on OpenRouter' : '', mark(has.extra), choose);
    if (key === 'openrouter' && standaloneCfg) search(extra);
    else if (['openrouter', 'custom', 'cursor'].includes(key)) typed(key, label);
    foot(back, has.more.length > 0 && [say('More models & custom ID', 'More models'), () => models(key, label, 'more')]);
    done();
  }
  /** Any other model, by its exact name. */
  function typed(key, label) {
    const box = document.createElement('div');
    box.className = 'pick-typed';
    const input = document.createElement('input');
    input.placeholder = say('Custom model ID', 'Or the exact name of another model');
    input.setAttribute('aria-label', label + say(' model ID',': name of the model'));
    input.maxLength = 160;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = say('Use custom model ID');
    b.onclick = () => {
      const value = input.value.trim();
      if (!/^[a-z0-9][a-z0-9._:/-]{0,159}$/i.test(value)) {
        input.setCustomValidity(say('Enter a valid model ID.'));
        input.reportValidity();
        return;
      }
      const plain = !/[:/]/.test(value);
      commit(key, key === 'cursor' ? 'cursor:' + value : plain && state.providers?.[key]?.cliAvailable ? key + '-cli:' + value : value);
    };
    input.oninput = () => input.setCustomValidity('');
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } };
    box.append(input, b);
    dialog.appendChild(box);
  }
  /** Finds a model among everything OpenRouter sells. What is found takes the place of the suggestions. */
  async function search(suggested) {
    const input = line('input', '');
    input.type = 'search';
    input.placeholder = 'Search all models by name or maker';
    input.setAttribute('aria-label', 'Search all OpenRouter models');
    const res = await callMcpTool('council_models');
    const all = res.result?.structuredContent?.models || [];
    if (!input.isConnected) return;
    if (all.length) input.placeholder = 'Search all ' + all.length + ' models by name or maker';
    input.oninput = () => {
      const want = input.value.toLowerCase().split(' ').filter(Boolean);
      const found = want.length ? all.filter((m) => want.every((w) => (m.maker + ' ' + m.name + ' ' + m.id).toLowerCase().includes(w))).sort((a, b) => b.created - a.created) : [];
      found.slice(0, 6).forEach(knowPrice);
      const box = document.createElement('div');
      const g = want.length ? group(box, found.length ? 'Found ' + found.length : 'Nothing found', found.length > 6 ? 'These are the newest. Type more to narrow it down.' : '', found.length
        ? found.slice(0, 6).map((m) => ({ value: m.id, name: m.name, tag: 'API', note: [m.maker, questionPrice(m.id)].filter(Boolean).join(' · '), on: isOn('openrouter', { value: m.id }), model: m }))
        : [{ name: 'Clear the search', note: 'Try the name of a maker, like Google or Meta', clear: true }],
        (item) => {
          if (item.clear) { input.value = ''; input.oninput(); return input.focus(); }
          state.catalog.push({ group: 'OpenRouter', provider: 'openrouter', value: item.value, label: item.name, weight: 2 });
          commit('openrouter', item.value);
        }) : suggested;
      dialog.querySelector('.picks').replaceChildren(g);
      if (typeof layoutScreen === 'function') layoutScreen();
    };
  }
  const names = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', cursor: 'Cursor', openrouter: 'OpenRouter', custom: say('Custom or local model') };
  function menu() {
    start(current?'Change member':'Add a member');
    const groups = { plan: [], key: [], none: [] };
    for (const [id, name] of Object.entries(names)) {
      const info = state.providers?.[id] || {};
      const onApp = Boolean(info.cliAvailable && (info.cliSignedIn || id === 'cursor'));
      const kind = onApp || info.cliAvailable ? 'plan' : info.ready || info.apiAvailable ? 'key' : 'none';
      const note = info.limitNote
        || (kind === 'none' ? { cursor: 'Uses your Cursor account', openrouter: 'Models from many makers, pay per question', custom: 'One you run yourself' }[id] || 'Uses your ' + name + ' plan'
          : !onApp && kind === 'plan' ? 'Needs you to sign in'
          : id === 'cursor' ? say('Agent installed · Check sign-in')
          : id === 'openrouter' ? (info.balance ? '$' + info.balance.left.toFixed(2) + ' left' : 'Models from many makers')
          : id === 'custom' ? info.transport
          : kind === 'key' ? 'With your ' + info.keyFrom + ' key'
          : [info.planName, info.planQuota ? planLeftWords(info.planQuota) : ''].filter(Boolean).join(' · ') || 'Signed in');
      groups[kind].push({ id, name, note, on: current?.provider === id, tag: kind === 'plan' ? 'Plan' : kind === 'key' ? 'API' : '' });
    }
    const box = picks();
    const open = (item) => models(item.id, item.name);
    group(box, say('Your plans ($0 extra)', 'Covered by plans you have'), 'No extra charge for most of their models', groups.plan, open);
    const side = document.createElement('div');
    group(side, 'Pay per question', '', groups.key, open);
    group(side, 'Not set up yet', '', groups.none, open);
    if (side.childElementCount) box.appendChild(side);
    foot(['Cancel', () => dialog.close()],
      current && [say('Edit role and reasoning'), () => {
        dialog.close();
        openModelsConfigurator(current.provider,{forceOpen:true});
        document.querySelectorAll('#seatList .seat-card:not(.vacant-slot)')[index]?.scrollIntoView({block:'nearest'});
      }],
      current && index>0 && state.seats.length>2 && [say('Remove member'), () => commit(null)]);
    done();
  }
  dialog.showModal();
  if (openAt === 'key') keys();
  else if (openAt) models(openAt, names[openAt]);
  else menu();
}

/** Everything one place at the table can be given, in the groups the lists show: covered by a plan, or extra. */
function listChoices(seat) {
  const names = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', cursor: 'Cursor', openrouter: 'OpenRouter', custom: say('Custom or local model') };
  return Object.keys(names).flatMap((p) => {
    const info = state.providers?.[p] || {};
    const has = memberChoices(p, info, state.catalog, questionPrice);
    const named = (items, tag) => items.map((item) => ({ ...item, name: names[p] + ' · ' + item.name + (tag && item.tag ? ' (' + (item.tag === 'Credits' ? 'paid credits' : 'pay per question') + ')' : '') }));
    const signedOut = info.cliAvailable && info.cliSignedIn === false && p !== 'cursor';
    const ready = info.ready || info.cooldownUntil;
    const older = has.more.filter((item) => [item.value, item.also].includes(seat.model));
    return !ready && !info.cliAvailable ? [] : [
      { title: names[p] + ': ' + (info.limitNote ? 'at its limit for now' : signedOut ? 'sign in first' : say('included in your plan', 'covered by your plan')), items: named([...has.covered, ...older]) },
      { title: names[p] + ': costs extra', items: named(has.extra, true) },
    ].filter((g) => g.items.length);
  });
}

/** "claude-opus-5-6" as people say it: Opus 5.6. */
function niceModel(name) {
  if (!/-/.test(name) && !/^(opus|sonnet|haiku|fable)$/i.test(name)) return name;
  return name.replace(/^claude-/i, '').replace(/[[].*$|-20[0-9]{6}$|-[01][0-9][0-3][0-9]$|-latest$/g, '').replace(/([0-9])-(?=[0-9])/g, '$1.')
    .split('-').map((w) => (/^(gpt|glm)$/i.test(w) ? w.toUpperCase() : /^deepseek$/i.test(w) ? 'DeepSeek' : w[0].toUpperCase() + w.slice(1))).join(' ').replace(/^GPT /, 'GPT-');
}
function formatChairLabels(seat) {
  const id = String(seat?.provider || 'seat').toLowerCase();
  const picked = String(seat?.model || '').trim();
  const usual = (!picked || picked === id + '-cli') && onPlan(seat) ? state.providers?.[id]?.usualModel : '';
  const rawModel = usual ? id + '-cli:' + usual : picked;
  const provMap = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', cursor: 'Cursor', openrouter: 'OpenRouter', custom: say('Custom'), ollama: 'Local' };
  const providerLabel = provMap[id] || (id ? id[0].toUpperCase() + id.slice(1) : 'Seat');
  const catalogMatch = (state.catalog || []).find((c) => c.value === rawModel);
  const told = (state.providers?.[id]?.planModels || []).find((m) => [id + '-cli:' + m.id, id + '-cli:' + m.also, m.id].includes(rawModel));

  let modelLabel = '';
  if (told) {
    modelLabel = told.name;
  } else if (catalogMatch) {
    const lbl = String(catalogMatch.label || '');
    const parts = lbl.split('·').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && /Plan$/i.test(parts[0])) {
      modelLabel = parts.slice(1).join(' · ')
        .replace(/ [(](?:Flagship|Balanced|Fast|Latest alias)[)]$/i, '')
        .trim();
    } else if (id === 'cursor' && rawModel === 'cursor:auto') {
      modelLabel = say('Auto (Default)');
    } else {
      modelLabel = lbl
        .replace(/ [(][^)]*[)]$/, '')
        .replace(/^Claude /, '')
        .trim();
    }
  } else if (rawModel) {
    modelLabel = rawModel
      .replace(/^(?:claude|codex|gemini)-cli:?/i, '')
      .replace(/^(?:cursor|ollama):/i, '')
      .split('/').pop()
      .trim();
    modelLabel = modelLabel ? niceModel(modelLabel) : say('Auto (Default)');
  } else {
    modelLabel = say('Default');
  }
  const automatic = !picked || picked === id + '-cli' || picked === 'cursor:auto';
  if (automatic && !usual) modelLabel = 'Auto · model unconfirmed';
  else if (isGuided()) modelLabel = modelLabel.replace(/ [(][^)]*[)]$/, '');
  else if (/^Gemini .*[(]/.test(modelLabel) && !/Default/.test(modelLabel)) modelLabel = modelLabel.slice(7); // with its thinking level it is too long for a card, and the card says Gemini above it
  return {
    providerLabel,
    modelSource: usual ? (state.providers?.[id]?.usualModelSource || 'Plan selection') : '',
    modelId: told?.id || usual || picked,
    modelLabel: modelLabel || 'Model unconfirmed',
    fullLabel: providerLabel + ' · ' + (modelLabel || say('Default')),
  };
}

let tableWho = 'null';
/** The step waits for their yes, and that button is with the full answer. */
function yesIsNext(r) {
  return Boolean(standaloneCfg && r?.decisionBrief?.nextAction?.buttonLabel && !extractReviewDeliverable(r));
}
function renderCouncilTable() {
  const stage = document.getElementById('councilTableStage');
  if (!stage) return;
  const provs = state.providers || {};
  const activeSeats = Array.isArray(state.seats) ? state.seats : [];
  const numbers = chairNumbers(activeSeats);
  const bench = document.getElementById('vacantChairs');
  const places = activeSeats.length + (typeof freePlaces === 'function' ? freePlaces() : 0);
  // On a page with room, everyone sits around one table; otherwise each member has a card
  const orbs = typeof orbsFit === 'function' && orbsFit();
  document.getElementById('viewStart').classList.toggle('orbs', orbs);
  const rim = orbs && stage.querySelector('.table-center-surface');
  stage.dataset.count = String(places);
  if (bench) bench.hidden = activeSeats.length >= 7;
  const isLive = state.activity === 'reviewing' || state.activity === 'synthesizing';
  const liveSeats = Array.isArray(state.liveProgress?.seats) ? state.liveProgress.seats : [];
  const nextSigs = activeSeats.map((s) => String(s.provider || '') + ':' + String(s.model || ''));
  // The others fade out where they are, so nothing moves while someone types
  const only = typeof onlyThese === 'function' ? onlyThese() : null;
  tableWho = JSON.stringify(only);
  stage.classList.toggle('few', Boolean(only) && only.length < activeSeats.length);
  stage.classList.toggle('without-lead', Boolean(only) && !only.some((m) => m.chair === 0));
  const hadPrev = prevTableSeatSigs.length > 0;
  stage.classList.toggle('live', isLive);

  const subEl = document.getElementById('councilTableSub');
  if (subEl) {
    subEl.textContent = isLive
      ? (only?.length || activeSeats.length) + say(' deliberating…', ' thinking…')
      : '';
  }

  // Render Saved Teams pills (Everyday, Red team, Bug hunt, + custom saved tables)
  const teamsBar = document.getElementById('tableTeamsBar');
  if (teamsBar) {
    teamsBar.innerHTML = '';
    const teams = Array.isArray(state.teams) ? state.teams : [];
    teams.forEach((team) => {
      const tp = document.createElement('button');
      tp.type = 'button';
      tp.className = 'team-pill' + (state.activeTeamId === team.id ? ' active' : '');
      tp.textContent = say(team.name);
      tp.title = say(team.line || team.name);
      tp.onclick = () => {
        state.activeTeamId = team.id;
        const titleEl = document.getElementById('councilTableTitle');
        if (titleEl) titleEl.textContent = team.id === 'everyday' ? 'The Council Table' : say(team.name);
        if (Array.isArray(team.seats) && team.seats.length >= 2) {
          const curModelsByProv = {};
          (state.seats || []).forEach((s) => {
            if (!curModelsByProv[s.provider]) curModelsByProv[s.provider] = s.model;
          });
          state.seats = team.seats.map((ts, idx) => ({
            id: ts.provider + '-' + (ts.roleLens || 'neutral') + '-' + (idx + 1),
            provider: ts.provider,
            model: curModelsByProv[ts.provider] || ts.model || (state.catalog.find((c) => c.provider === ts.provider)?.value || 'claude-cli'),
            reasoningEffort: ts.reasoningEffort || 'medium',
            roleLens: ts.roleLens || 'neutral',
            temperature: state.temperature ?? 0.2,
          }));
        } else if (team.id === 'everyday') {
          state.seats = (state.seats || []).map((s) => ({ ...s, roleLens: 'neutral' }));
        }
        state.seatsDirty = false;
        if (typeof callMcpTool === 'function') {
          callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum }).catch(() => {});
        }
        renderAll();
        if (typeof setToast === 'function') setToast(say('Seated team: ' + team.name + (team.line ? ' — ' + team.line : ''), say(team.name) + (team.line ? '. ' + say(team.line) + '.' : ': these members are at the table now.')));
      };
      teamsBar.appendChild(tp);
    });
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'team-save-btn';
    saveBtn.textContent = say('+ Save table');
    saveBtn.title = say('Save your current chair lineup, roles, and thinking levels as a reusable team');
    saveBtn.onclick = async () => {
      const rawName = window.prompt ? window.prompt(say('Name this Council Table (max 26 chars):'), '') : '';
      const name = String(rawName || '').trim();
      if (!name) return;
      if (typeof callMcpTool === 'function') {
        const res = await callMcpTool('council_teams', { op: 'save', name, seats: state.seats });
        if (res?.ok && res.result?.structuredContent?.teams) {
          state.teams = res.result.structuredContent.teams;
          state.activeTeamId = res.result.structuredContent.team?.id || state.activeTeamId;
          const titleEl = document.getElementById('councilTableTitle');
          if (titleEl) titleEl.textContent = name;
          renderAll();
          if (typeof setToast === 'function') setToast(say('Saved table "' + name + '".', 'Saved the group "' + name + '".'));
        } else if (typeof setToast === 'function') {
          setToast(say(res?.error || 'Could not save table.', PLAIN_WORDS['Could not save table.']));
        }
      }
    };
    teamsBar.appendChild(saveBtn);
  }

  // Toggle center surface between Input Bar and Live Table Playback Card
  const playCard = document.getElementById('tablePlaybackCard');
  const compCard = document.getElementById('composerCard');
  const inPlayback = Boolean(state.tablePlayback && state.review && state.view === 'start');
  if (playCard && compCard) {
    playCard.classList.toggle('hidden', !inPlayback);
    compCard.classList.toggle('hidden', inPlayback);
    if (inPlayback) {
      const r = state.review;
      const cert = r.decisionBrief?.certainty || { pct: 75, band: 'medium', label: 'Consensus' };
      const cp = document.getElementById('playbackCertPill');
      if (cp) {
        cp.className = 'certainty-pill ' + (cert.band || 'medium');
        cp.textContent = say(cert.pct + '% Certainty · ' + cert.label, howSure(cert));
      }
      const actEl = document.getElementById('playbackActionText');
      const delivInTable = typeof extractReviewDeliverable === 'function' ? extractReviewDeliverable(r) : '';
      const fullAction = String(delivInTable || r.doFirst || say('Inspect the table voices around you.')).trim();
      if (actEl) {
        actEl.textContent = fullAction;
        actEl.classList.remove('expanded');
      }
      const expBtn = document.getElementById('playbackExpandBtn');
      if (expBtn) {
        const isLong = fullAction.length > 180;
        expBtn.classList.toggle('hidden', !isLong);
        expBtn.textContent = say('Read full output (' + fullAction.split(/\s+/).length + ' words)', 'Read all of it');
      }
      const whyStrip = document.getElementById('playbackWhyStrip');
      if (whyStrip) {
        const missing = Array.isArray(cert.whyMissing) ? cert.whyMissing : [];
        const showWarn = Boolean(cert.singleVoice || missing.length > 0);
        whyStrip.classList.toggle('hidden', !showWarn);
        if (showWarn) {
          const names = missing.map((m) => m.seat + ' (' + m.reason + ')').join(' · ');
          const quiet = missing.map((m) => memberName(m)).join(' and ');
          whyStrip.textContent = cert.singleVoice
            ? say('Only 1 seat answered — not consensus. ' + (names ? 'Silent: ' + names : 'Open Text brief to see why.'), 'Only one member answered, so there was nothing to compare.' + (quiet ? ' ' + quiet + ' did not answer.' : ''))
            : say('Some seats did not answer: ' + names, quiet + ' did not answer.');
        }
      }
      const sendPlayBtn = document.getElementById('playbackSendBtn');
      if (sendPlayBtn) {
        const canSend = !standaloneCfg && mcpHostReady && hostCapabilities && hostCapabilities.message;
        sendPlayBtn.textContent = yesIsNext(r) ? 'Continue →' : delivInTable
          ? (canSend ? say('Send consensus prompt →') : say('Use prompt in table →'))
          : (canSend ? say('Send next step to chat →') : say('Use in table →'));
      }
      const rawSeats = Array.isArray(r.rawSeats) ? r.rawSeats : [];
      const curSeat = rawSeats.length > 0 ? rawSeats[(state.playbackStep || 0) % rawSeats.length] : null;
      const vn = document.getElementById('playbackVoiceNote');
      const askSeatBtn = document.getElementById('playbackAskSeatBtn');
      if (curSeat && vn) {
        const who = curSeat.provider || curSeat.id || 'Expert';
        const line = curSeat.parsed?.conclusion || curSeat.parsed?.summary || (Array.isArray(curSeat.parsed?.key_points) ? curSeat.parsed.key_points[0] : '') || say('Shared its perspective on this review.');
        vn.textContent = who + ': “' + line + '”';
        if (askSeatBtn) {
          askSeatBtn.textContent = say('Ask ' + who + ' 1-on-1', 'Ask only ' + memberName({ seat: who }));
          askSeatBtn.dataset.speaker = who;
          askSeatBtn.dataset.line = line;
        }
      } else if (vn) {
        vn.textContent = say('Click any seated expert around the table to hear their take.');
      }
    }
  }

  for (let i = 0; i < 7; i++) {
    const slot = document.getElementById('tableChairSlot' + i);
    if (!slot) continue;
    slot.innerHTML = '';
    const number = numbers[i];
    // The Lead sits next to what it says
    const parent = rim ? rim : i >= places ? bench : (i === 0 && document.querySelector('.lead-side')) || stage;
    if (parent && slot.parentElement !== parent) parent[i === 0 ? 'prepend' : 'appendChild'](slot);
    const angle = (-Math.PI / 2) + ((i * 2 * Math.PI) / 7);
    const works = only ? only.find((m) => m.chair === i) : null;
    const seat = works ? { ...activeSeats[i], model: works.model } : activeSeats[i] || null;
    slot.classList.toggle('resting', Boolean(only) && !works);
    const btn = document.createElement('button');
    btn.type = 'button';

    if (seat) {
      const id = String(seat.provider || 'seat').toLowerCase();
      const tone = typeof seatToneClass === 'function' ? seatToneClass(id) : '';
      const info = provs[id] || {};
      const castAt = isLive && only ? only.indexOf(works) : i;
      const liveMatch = liveSeats[castAt] || null;
      const pq = planLeft(seat);
      const inCooldown = Boolean(info.cooldownUntil || pq?.backAtIso || liveMatch?.status === 'cooldown');
      const isDone = liveMatch?.status === 'complete';
      const isSpeaking = isLive && castAt >= 0 && !isDone && !inCooldown;
      const chairLabels = formatChairLabels(seat);
      const shortName = chairLabels.fullLabel;

      const effort = String(seat.reasoningEffort || (state.tier === 'heavy' ? 'high' : state.tier === 'light' ? 'low' : 'medium')).toLowerCase();
      const isNewArrival = !hadPrev || prevTableSeatSigs[i] !== nextSigs[i];
      const flexedUp = !isNewArrival && prevTableEfforts[i] && prevTableEfforts[i] !== effort && effort === 'high';
      const walkDx = Math.round(Math.cos(angle) * 34);
      const walkDy = Math.round(Math.sin(angle) * 28);
      btn.style.setProperty('--walk-dx', walkDx + 'px');
      btn.style.setProperty('--walk-dy', walkDy + 'px');
      btn.style.setProperty('--blink-delay', ((i * 1.3) % 4.5).toFixed(1) + 's');
      btn.style.setProperty('--idle-delay', ((i * 0.9) % 3.6).toFixed(1) + 's');
      const personality = id.includes('claude') ? 'personality-claude' : id.includes('codex') ? 'personality-codex' : id.includes('gemini') ? 'personality-gemini' : 'personality-other';
      const hasDrift = Array.isArray(state.driftAlerts) && state.driftAlerts.length > 0;
      const hasConflicts = Array.isArray(state.review?.conflicts) && state.review.conflicts.length > 0;
      const strongConsensus = state.review?.decisionBrief?.certainty?.band === 'high';
      const vibe = state.userVibe || '';
      const isPlanSeat = onPlan(seat);
      const onCredits = paidBy(seat) === 'credits';
      const money = creditLeft(seat);
      const needsSignIn = (isPlanSeat || onCredits) && info.cliAvailable && info.cliSignedIn === false;
      const seatMood = inCooldown || liveMatch?.status === 'failed' || hasDrift || vibe === 'frustrated' || needsSignIn
        ? 'irritated'
        : isSpeaking || vibe === 'confused'
          ? 'focused'
          : isDone || vibe === 'stoked' || strongConsensus
            ? 'excited'
            : hasConflicts || seat.roleLens === 'red_team' || seat.roleLens === 'security'
              ? 'skeptical'
              : 'calm';
      btn.className = 'table-chair occupied ' + personality + ' mood-' + seatMood
        + (i === 0 ? ' orchestrator-chair' : '')
        + (tone ? ' tone-' + tone : '')
        + ' effort-' + effort
        + (needsSignIn ? ' needs-signin' : '')
        + (isNewArrival ? ' arriving' : ' seated-idle')
        + (flexedUp ? ' buff-flex' : '')
        + (isSpeaking ? ' speaking' : '')
        + (isDone ? ' finished' : '')
        + (inCooldown ? ' cooldown' : '');
      const effortNote = effort === 'high' ? 'Deep thinking (buff)' : effort === 'low' ? 'Fast thinking' : 'Balanced thinking';
      btn.title = say((i === 0 ? 'Seat 1 (Session Orchestrator): ' : 'Seat ' + number + ': ') + shortName + ' · ' + effortNote + ' — click to configure or drag to another chair', (i === 0 ? 'The lead: ' : '') + chairLabels.providerLabel + '. Change who sits here');
      btn.draggable = true;
      btn.ondragstart = (e) => {
        draggedChairIndex = i;
        btn.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(i));
        }
      };
      btn.ondragend = () => {
        draggedChairIndex = null;
        btn.classList.remove('dragging');
        stage.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
      };
      btn.ondragover = (e) => {
        if (draggedChairIndex !== null && draggedChairIndex !== i) {
          e.preventDefault();
          btn.classList.add('drag-over');
        }
      };
      btn.ondragleave = () => btn.classList.remove('drag-over');
      btn.ondrop = (e) => {
        e.preventDefault();
        btn.classList.remove('drag-over');
        const from = draggedChairIndex !== null ? draggedChairIndex : Number(e.dataTransfer?.getData('text/plain'));
        draggedChairIndex = null;
        if (Number.isInteger(from) && from !== i) swapTableChairs(from, i);
      };
      btn.onclick = () => chooseChair(i);

      if (i === 0) {
        const isHostSeat = Boolean(seat.isHostIde || (state.hostIde?.provider && seat.provider === state.hostIde.provider));
        const crown = document.createElement('span');
        crown.className = 'chair-crown';
        crown.textContent = say('★ Orchestrator');
        crown.title = isHostSeat ? say('Host IDE · Orchestrator', 'Talks it through with you') : '';
        btn.appendChild(crown);
      }

      const mascotWrap = document.createElement('span');
      mascotWrap.className = 'chair-face';
      mascotWrap.innerHTML = buildMascotSvg(id, effort, seatMood, i, seat.roleLens || 'neutral') + (typeof orbLife === 'function' && document.body.classList.contains('one-screen') ? orbLife(id, effort, i === 0, number) : '');

      const nameEl = document.createElement('span');
      nameEl.className = 'chair-name';
      nameEl.innerHTML = '<span></span><span class="chair-pay"></span>';
      nameEl.firstChild.textContent = chairLabels.providerLabel;
      const paidByPlan = isPlanSeat || id === 'cursor';
      nameEl.lastChild.classList.add(paidByPlan ? 'plan' : 'api');
      if (onCredits) nameEl.lastChild.classList.add('credits');
      if (chairLabels.providerLabel.length > 8) nameEl.className += ' long';
      nameEl.lastChild.textContent = paidByPlan ? 'Plan' : onCredits ? 'Credits' : 'API';
      nameEl.lastChild.title = onCredits ? 'Your plan does not cover this model. Claude charges paid usage credits for it' : paidByPlan ? say('Included in your subscription plan ($0 extra API cost)', 'Covered by the plan you already pay for') : say('Pay-per-question API key', 'You pay a little for each question');
      nameEl.title = chairLabels.fullLabel + (seat.model ? say(' (' + seat.model + ')', '') : '');

      const modelEl = document.createElement('span');
      modelEl.className = 'chair-model';
      modelEl.textContent = (chairLabels.modelSource ? chairLabels.modelSource + ' · ' : '') + chairLabels.modelLabel;
      if (chairLabels.modelLabel.length > 16) modelEl.className += ' long';
      modelEl.title = [modelEl.textContent,chairLabels.modelId].filter(Boolean).join(' · ');

      const stEl = document.createElement('span');
      stEl.className = 'chair-status';
      const hasUsageWarn = Boolean(info.sessionWarning || pq?.lowWarning || money?.low);
      const lensTag = ({
        red_team: say('Red team', 'Checks risks'),
        root_cause: say('Bug hunt', 'Hunts bugs'),
        polish: say('Polish', 'Polishes UX'),
        distill: say('Distill', 'Cuts clutter'),
        security: say('Security', 'Checks security'),
        architect: say('Architect', 'Big picture'),
        minimalist: say('Simple', 'Keeps it simple'),
      })[seat.roleLens] || '';
      stEl.textContent = needsSignIn
        ? 'Not signed in'
        : inCooldown
          ? say('At limit')
          : isDone
            ? say('Finished')
            : isSpeaking
              ? say('Speaking…')
              : hasUsageWarn
                ? money?.low ? '⚠ $' + money.left.toFixed(2) + ' left' : (pq?.lowWarning ? '⚠ ' + pq.minPct + '% left' : say('⚠ Usage warning'))
                : lensTag
                  ? lensTag
                  : effort === 'high'
                    ? say('Seat ' + number + ' · Deep', 'Thinks hard')
                    : effort === 'low'
                      ? say('Seat ' + number + ' · Fast', 'Thinks quickly')
                      : say('Seat ' + number + ' · Filled', 'Ready');
      stEl.classList.toggle('as-usual', stEl.textContent === say('Seat ' + number + ' · Filled', 'Ready'));

      // The tag by the name says who pays. This line only adds what to do about it, or what API means.
      const billEl = document.createElement('span');
      billEl.className = 'chair-billing ' + (needsSignIn ? 'signin' : 'api');
      billEl.textContent = needsSignIn ? say('Sign in needed ↗') : paidByPlan ? '' : say('', onCredits ? 'Uses paid credits' : 'Pay per question');
      if (needsSignIn) billEl.title = say('Click this chair to sign into your plan before asking');

      const bubbleEl = document.createElement('span');
      bubbleEl.className = 'chair-bubble';
      bubbleEl.dataset.chairIdx = String(i);

      const fuelWrap = document.createElement('span');
      fuelWrap.className = 'chair-fuel';
      fuelWrap.title = pq ? planLeftWords(pq, true) : '';
      const limitRow = (name, left) => {
        if (!Number.isFinite(left) || left < 0 || left > 100) return;
        const row = document.createElement('span');
        row.className = 'fuel-row ' + fuelTone(left);
        row.innerHTML = '<span class="fuel-top"><span></span><b><span></span><span class="fuel-word"> left</span></b></span><span class="chair-fuel-bar"><span class="chair-fuel-fill"></span></span>';
        row.querySelector('.fuel-top > span').textContent = name;
        row.setAttribute('aria-label', name + ' · ' + left + '% left');
        row.setAttribute('role','img');
        row.querySelector('b > span').textContent = left + '%';
        row.querySelector('.chair-fuel-fill').style.width = left ? 'max(3px,' + left + '%)' : '0';
        fuelWrap.appendChild(row);
      };
      const fuelNote = (words, tone) => {
        const lbl = document.createElement('span');
        lbl.className = 'chair-fuel-lbl' + (tone ? ' ' + tone : '');
        lbl.textContent = words;
        fuelWrap.appendChild(lbl);
      };
      const uToday = (state.usage?.today?.byProvider || {})[id] || { calls: 0, costUsd: 0, rateLimit: null };
      const sw = info.sessionWarning || null;
      const rl = uToday.rateLimit && typeof uToday.rateLimit.pctRemaining === 'number' ? uToday.rateLimit : null;
      if (inCooldown) {
        const back = info.cooldownUntil || pq?.backLabel;
        fuelNote(back ? say('Reset ' + back, 'Back ' + atTime(back)) : say('At limit'), 'low');
      } else if (pq) {
        if (pq.fiveHourPct !== null) limitRow('5h', pq.fiveHourPct);
        if (pq.weeklyPct !== null) limitRow('Week', pq.weeklyPct);
        if (pq.seenLabel) fuelNote('as of ' + pq.seenLabel);
      } else if (sw) {
        fuelNote(say(sw.resetLabel ? '⚠ Limit · ' + sw.resetLabel : '⚠ Session warning', '⚠ Near its limit'), 'warn');
      } else if (isPlanSeat && !needsSignIn) {
        fuelNote(id === 'claude'
          ? say('Usage after first run', 'Usage after next reply')
          : (uToday.calls || 0) > 0
            ? say('Session: ' + uToday.calls + (uToday.calls === 1 ? ' run' : ' runs'), 'Used ' + uToday.calls + '× today')
            : say('Quota unavailable', 'Usage unavailable'));
      } else if (!needsSignIn) {
        if (rl) limitRow(say('Quota', 'Now'), rl.pctRemaining);
        const spent = 'Today: $' + Number(uToday.costUsd || 0).toFixed(2);
        fuelNote(money ? '$' + money.left.toFixed(2) + ' left' : spent, money?.low > 1 ? 'low' : money?.low ? 'warn' : '');
        if (money) fuelWrap.title = '$' + money.left.toFixed(2) + ' left on OpenRouter' + (money.seenLabel ? ' (as of ' + money.seenLabel + ')' : '') + '. ' + spent;
      }

      const bill = billEl.textContent ? [billEl] : [];
      const fuel = fuelWrap.childElementCount ? [fuelWrap] : [];
      if (orbs) btn.append(bubbleEl, mascotWrap, orbWords([...btn.querySelectorAll('.chair-crown'), nameEl, modelEl, stEl, ...(i ? bill : [])], [...(i ? [] : bill), ...fuel]));
      else btn.append(bubbleEl, mascotWrap, nameEl, modelEl, stEl, ...bill, ...fuel);
      if (state.tablePlayback && state.review) {
        const provLow = id.toLowerCase();
        const participated = (state.review.rawSeats || []).some((rs) => String(rs.provider || rs.id || '').toLowerCase().includes(provLow));
        const failed = !participated || (state.review.failures || []).some((f) => String(f.provider || f.seatLabel || '').toLowerCase().includes(provLow));
        const uncompared = state.review.decisionBrief?.comparison === 'not_compared';
        const named = (list) => list.some((who) => String(who || '').toLowerCase().includes(provLow));
        const against = state.review.decisionBrief?.againstStep;
        const differs = participated && !uncompared && (state.review.conflicts || []).some((c) => named((c.positions || []).map((p) => p.reviewer)));
        const objected = against ? participated && named(against) : differs;
        const stanceEl = document.createElement('span');
        stanceEl.className = 'chair-stance ' + (failed ? 'silent' : objected ? 'objects' : 'agrees');
        stanceEl.textContent = failed ? say('⚠ Silent') : objected ? say('⚡ Objects') : uncompared ? '✓ Answered' : differs ? '✓ Agrees on this step' : '✓ Agrees';
        (btn.querySelector('.orb-who') || btn).appendChild(stanceEl);
      }
    } else if (i < places) {
      btn.className = 'table-chair occupied free-place';
      btn.tabIndex = -1;
      btn.setAttribute('aria-hidden', 'true');
      btn.innerHTML = (i ? '' : '<span class="chair-crown">' + say('★ Orchestrator') + '</span>') + '<span class="chair-face"></span><span class="chair-name">' + say('Open seat', 'Free place') + '</span>';
      if (orbs) btn.append(orbWords([...btn.querySelectorAll('.chair-crown,.chair-name')], []));
      if (orbs && !i) btn.classList.add('orchestrator-chair');
    } else {
      btn.className = 'table-chair vacant';
      btn.title = 'Add a member to Chair ' + number;
      btn.setAttribute('aria-label', btn.title);
      btn.onclick = () => chooseChair(i);
      if (orbs) btn.innerHTML = '<span class="add">＋</span><span class="orb-words">' + say('Add member', 'Add a member') + '</span>';
      else btn.innerHTML = '<span class="add">＋</span><span><b>' + say('Chair ' + number + ' · Vacant', 'Empty place') + '</b><br>' + say('Add member', 'Add a member') + '</span>';
    }
    if (i === 0) {
      const note = document.createElement('div');
      note.className = 'orchestrator-note';
      const hostName = state.hostIde?.name && state.hostIde.name !== 'Host IDE' ? state.hostIde.name : 'your IDE';
      note.textContent = say('Default orchestrator: ' + hostName + ' model — drag any chair here or click to change', 'Talks it through with you');
      slot.appendChild(note);
    }
    btn.dataset.chair = String(number);
    btn.disabled = isLive;
    slot.appendChild(btn);
  }
  if (typeof dressTable === 'function') dressTable(orbs, numbers, places);
  prevTableSeatSigs = nextSigs;
  prevTableEfforts = activeSeats.map((s) => String(s.reasoningEffort || (state.tier === 'heavy' ? 'high' : state.tier === 'light' ? 'low' : 'medium')).toLowerCase());
}

// Zero-cost living table banter & user-typing reactivity
let tableTypingTimer = null;
let tableBanterIdx = 0;
/** Finds a side of the card where its speech bubble covers nothing. With no such side it stays away. */
function placeBubble(bubble) {
  const view = document.getElementById('viewStart');
  const own = bubble.parentElement;
  const card = own.getBoundingClientRect();
  const across = view.parentElement.getBoundingClientRect();
  const down = view.getBoundingClientRect();
  const taken = [...view.children, ...view.querySelectorAll('.table-center-surface, .table-chair')]
    .filter((el) => el !== own && el.id !== 'councilTableWrap')
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.height);
  for (const widest of [206, 150]) {
    bubble.style.maxWidth = widest + 'px';
    const wide = bubble.offsetWidth;
    const high = bubble.offsetHeight;
    if (!wide) return false;
    const centered = (card.left + card.right - wide) / 2;
    const inside = Math.max(across.left + 8, Math.min(centered, across.right - 8 - wide));
    const level = (card.top + card.bottom - high) / 2;
    const sides = { right: [card.right + 12, level], left: [card.left - 12 - wide, level], above: [inside, card.top - 12 - high], below: [inside, card.bottom + 12] };
    for (const side of Object.keys(sides)) {
      const [x, y] = sides[side];
      if (x < across.left || x + wide > across.right || y < down.top || y + high > down.bottom) continue;
      if (taken.some((r) => x < r.right + 4 && x + wide > r.left - 4 && y < r.bottom + 4 && y + high > r.top - 4)) continue;
      bubble.dataset.side = side;
      bubble.style.setProperty('--slide', (side === 'above' || side === 'below' ? Math.round(inside - centered) : 0) + 'px');
      return true;
    }
  }
  return false;
}
function clearTableBubbles() {
  document.querySelectorAll('#councilTableStage .chair-bubble.visible').forEach((el) => el.classList.remove('visible'));
}
function tickTableBanter() {
  const stage = document.getElementById('councilTableStage');
  const ns = document.getElementById('northStar');
  const isIdleStart = !stage?.closest('.orbs') && state.view === 'start' && !state.paused && !state.calmMode && state.activity === 'idle' && !document.hidden;
  const userDrafting = Boolean(ns && (document.activeElement === ns || String(ns.value || '').trim().length > 0));
  if (!stage || !isIdleStart || userDrafting || !Array.isArray(state.seats) || state.seats.length < 2) {
    clearTableBubbles();
    return;
  }
  const repo = state.scope === 'general' ? 'your next idea' : (state.repoName || say('this repo', 'your project'));
  const clues = [];
  if (state.userVibe === 'stoked') {
    clues.push(say('Fired up! Ready to push the next iteration on ' + repo + ' even further.', 'Glad you liked it! What shall we look at next?'));
  } else if (state.userVibe === 'frustrated') {
    clues.push(say('We hear you — we need to do better. We will dig deeper on the next pass.', 'Sorry that one missed. We will look harder next time.'));
  } else if (state.userVibe === 'confused') {
    clues.push(say('We will break the next answer down step by step in plain English.', 'We will explain the next one step by step.'));
  }
  if (state.review?.doFirst) {
    const step = String(state.review.doFirst).slice(0, 56) + (String(state.review.doFirst).length > 56 ? '…' : '');
    clues.push('Next step from our last review: "' + step + '"');
  }
  if (Array.isArray(state.review?.conflicts) && state.review.conflicts.length > 0 && state.review.decisionBrief?.comparison !== 'not_compared') {
    const topic = String(state.review.conflicts[0]?.topic || 'an open point').slice(0, 36);
    if (!behindStep(state.review)) clues.push(say('We still disagree on "' + topic + '" — want a second round?', "We don't agree about " + '"' + topic + '". Want us to talk it over?'));
  }
  if (Array.isArray(state.driftAlerts) && state.driftAlerts.length > 0) {
    clues.push(say('Notice: scope or branch drifted in ' + repo + ' — worth checking first.', 'Something changed in ' + repo + ' since last time. Take a look before you go on.'));
  }
  if (state.nextAction && state.nextAction.summary && !state.review?.doFirst) {
    const na = String(state.nextAction.summary).slice(0, 54) + (String(state.nextAction.summary).length > 54 ? '…' : '');
    clues.push(say('Trajectory clue: ' + na, 'You could do this next: ' + na));
  }
  const latestRun = Array.isArray(state.recentRuns) && state.recentRuns[0] ? state.recentRuns[0] : null;
  if (latestRun && latestRun.title) {
    const shortTitle = String(latestRun.title).slice(0, 38) + (String(latestRun.title).length > 38 ? '…' : '');
    clues.push(say('Want to build on "' + shortTitle + '"?', 'Want to go on with "' + shortTitle + '"?'));
  }
  if (state.scope === 'repo' && !state.attachDiff) {
    clues.push(say('Click + Add context to share your current git changes in ' + repo + '.', 'We can look at your files and pictures too.'));
  }
  const provs = state.providers || {};
  const unsignedCli = ['claude', 'gemini', 'codex'].find((p) => provs[p]?.cliAvailable && !provs[p]?.cliSignedIn);
  if (unsignedCli) {
    const pName = unsignedCli[0].toUpperCase() + unsignedCli.slice(1);
    clues.push(say('Sign in to ' + pName + ' in Models & Seats to run that chair at $0.', 'With a ' + pName + ' plan, ' + pName + ' answers cost nothing extra.'));
  }
  if (clues.length < 3) {
    clues.push(say('Try Craft prompt to sharpen a rough idea before asking the table.', '"Help me ask" turns a rough thought into a clear question.'));
    clues.push(say('Switch a chair to Deep thinking when a decision is high-stakes.', '"Think hard" gives us more time for a big decision.'));
    clues.push(say('Drag any of us to Seat 1 to choose who orchestrates.', 'Any of us can make room for another AI.'));
  }

  clearTableBubbles();
  const chairIdx = tableBanterIdx % state.seats.length;
  const speakingSeat = state.seats[chairIdx] || null;
  const speakingId = speakingSeat ? String(speakingSeat.provider || '').toLowerCase() : '';
  const speakingInfo = speakingId ? (provs[speakingId] || {}) : {};
  const speakingPlan = speakingSeat ? planLeft(speakingSeat) : null;
  const speakingUsage = speakingId ? ((state.usage?.today?.byProvider || {})[speakingId] || {}) : {};
  let spokenLine = '';
  if (speakingInfo.sessionWarning) {
    const rs = speakingInfo.sessionWarning.resetLabel ? ' (resets ' + speakingInfo.sessionWarning.resetLabel + ')' : '';
    spokenLine = say('Heads up — my CLI flagged a usage warning' + rs + '.', 'I am close to my usage limit, so save me for the big questions.');
  } else if (speakingInfo.cooldownUntil) {
    spokenLine = say('I am cooling down until ' + speakingInfo.cooldownUntil + ' — click my chair to swap me if needed.', 'I have reached my limit, back ' + (/^[0-9]/.test(speakingInfo.cooldownUntil) ? 'at ' : '') + speakingInfo.cooldownUntil + '. Someone else can take my place.');
  } else if (speakingPlan?.lowWarning) {
    spokenLine = say('Fuel low! ' + speakingPlan.lowWarning + ' — save me for the big calls.', 'I am close to my usage limit, so save me for the big questions.');
  } else if (tableBanterIdx % 2 === 1 && speakingPlan) {
    spokenLine = say('Fuel check: ' + planLeftWords(speakingPlan) + ' — ready whenever you are.', 'I have ' + planLeftWords(speakingPlan) + '.');
  } else if (tableBanterIdx % 2 === 1 && (speakingUsage.calls || 0) > 0) {
    const n = speakingUsage.calls;
    spokenLine = say('Done ' + n + (n === 1 ? ' run' : ' runs') + ' with you today — still fresh on your plan.', 'You have asked me ' + n + (n === 1 ? ' time' : ' times') + ' today. Ready for the next one.');
  } else {
    spokenLine = clues[tableBanterIdx % clues.length];
  }
  const bubble = stage.querySelector('.chair-bubble[data-chair-idx="' + chairIdx + '"]');
  if (bubble) {
    bubble.textContent = spokenLine;
    bubble.classList.toggle('visible', placeBubble(bubble));
    setTimeout(() => bubble.classList.remove('visible'), 4600);
  }
  tableBanterIdx += 1;
}
if (typeof window !== 'undefined' && !window.__COUNCIL_BANTER_STARTED__) {
  window.__COUNCIL_BANTER_STARTED__ = true;
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  } catch {}
  const cueBtn = document.getElementById('scrollMoreCue');
  const updateScrollCue = () => {
    if (!cueBtn) return;
    const scroller = document.scrollingElement || document.documentElement;
    const remaining = (scroller.scrollHeight || 0) - (window.innerHeight || 0) - (window.scrollY || 0);
    cueBtn.classList.toggle('hidden', state.view !== 'start' || remaining < 48);
  };
  if (cueBtn) {
    cueBtn.addEventListener('click', () => {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.65), behavior: 'smooth' });
    });
    window.addEventListener('scroll', updateScrollCue, { passive: true });
    window.addEventListener('resize', updateScrollCue, { passive: true });
    setTimeout(updateScrollCue, 150);
    setInterval(updateScrollCue, 1200);
  }
  setInterval(tickTableBanter, 6800);
  setTimeout(tickTableBanter, 2600);
  const nsEl = document.getElementById('northStar');
  const clearDraftBtn = document.getElementById('clearDraftBtn');
  const syncClearDraftBtn = () => {
    if (!clearDraftBtn || !nsEl) return;
    clearDraftBtn.classList.toggle('hidden', !String(nsEl.value || '').trim());
  };
  syncClearDraftBtn();
  if (clearDraftBtn && nsEl) {
    clearDraftBtn.addEventListener('click', () => {
      state.objective = '';
      nsEl.value = '';
      syncClearDraftBtn();
      if (typeof saveDraft === 'function') saveDraft();
      renderAll();
      nsEl.focus();
    });
  }
  if (nsEl) {
    nsEl.addEventListener('input', () => {
      syncClearDraftBtn();
      clearTableBubbles();
      const txt = String(nsEl.value || '').toLowerCase();
      if (/\b(awesome|stoked|love|nailed|amazing|sick|hell yeah)\b/.test(txt)) {
        if (state.userVibe !== 'stoked') { state.userVibe = 'stoked'; renderCouncilTable(); }
      } else if (/\b(frustrated|crap|broken|still wrong|missed|doesnt work|doesn't work|ugh|wtf|bad)\b/.test(txt)) {
        if (state.userVibe !== 'frustrated') { state.userVibe = 'frustrated'; renderCouncilTable(); }
      }
      const st = document.getElementById('councilTableStage');
      if (st) {
        st.classList.add('user-typing');
        clearTimeout(tableTypingTimer);
        tableTypingTimer = setTimeout(() => st.classList.remove('user-typing'), 1200);
      }
    });
  }
  const healthPillBtn = document.getElementById('healthTogglePill');
  if (healthPillBtn) {
    healthPillBtn.addEventListener('click', () => {
      state.healthExpanded = !state.healthExpanded;
      syncPulseGridVisibility();
    });
  }
  let playbackTimer = null;
  function stripDevJargon(text) {
    const raw = String(text || '').trim();
    if (state.detailLevel === 'technical') return raw;
    return raw
      .replace(new RegExp('\\\\[[^\\\\]]*\\\\.(?:mjs|js|ts|tsx|py|json|md)[^\\\\]]*\\\\]\\\\s*', 'gi'), '')
      .replace(/Found at \\S+/gi, '')
      .replace(new RegExp('\\\\b(?:src|test)/[\\\\w./-]+(?::\\\\d+)?\\\\b', 'g'), 'your code')
      .replace(/\\s{2,}/g, ' ')
      .trim();
  }
  function stopTablePlaybackTimer() {
    if (playbackTimer) { clearInterval(playbackTimer); playbackTimer = null; }
  }
  const showPlaybackBubble = () => {
    if (!state.tablePlayback || !state.review) return;
    const raw = Array.isArray(state.review.rawSeats) ? state.review.rawSeats : [];
    const stage = document.getElementById('councilTableStage');
    if (!stage || raw.length === 0) return;
    const step = (state.playbackStep || 0) % raw.length;
    const cur = raw[step];
    const rawLine = cur?.parsed?.conclusion || cur?.parsed?.summary || (Array.isArray(cur?.parsed?.key_points) ? cur.parsed.key_points[0] : '') || 'Ready to move forward.';
    const cleanLine = stripDevJargon(rawLine);
    const shortLine = cleanLine.slice(0, 108) + (cleanLine.length > 108 ? '…' : '');
    clearTableBubbles();
    stage.querySelectorAll('.table-chair.playback-active').forEach((el) => el.classList.remove('playback-active'));
    const provLow = String(cur?.provider || cur?.id || '').toLowerCase();
    let idx = (state.seats || []).findIndex((s) => provLow.includes(String(s.provider || '').toLowerCase()));
    if (idx < 0) idx = step % Math.max(1, (state.seats || []).length);
    const bubble = stage.querySelector('.chair-bubble[data-chair-idx="' + idx + '"]');
    if (bubble) {
      bubble.textContent = shortLine;
      bubble.classList.toggle('visible', placeBubble(bubble));
      bubble.parentElement?.classList.add('playback-active');
    }
    const vn = document.getElementById('playbackVoiceNote');
    const askSeatBtn = document.getElementById('playbackAskSeatBtn');
    const who = cur?.provider || cur?.id || 'Expert';
    if (vn) vn.textContent = who + ': “' + cleanLine + '”';
    if (askSeatBtn) {
      askSeatBtn.textContent = say('Ask ' + who + ' 1-on-1', 'Ask only ' + memberName({ seat: who }));
      askSeatBtn.dataset.speaker = who;
      askSeatBtn.dataset.line = cleanLine;
    }
    if (typeof lightRim === 'function') lightRim();
  };
  function startTablePlayback() {
    stopTablePlaybackTimer();
    const raw = Array.isArray(state.review?.rawSeats) ? state.review.rawSeats : [];
    if (!state.tablePlayback || raw.length === 0) return;
    setTimeout(showPlaybackBubble, 90);
    if (raw.length > 1 && !state.calmMode) {
      let ticks = 0;
      playbackTimer = setInterval(() => {
        if (!state.tablePlayback || state.view !== 'start' || state.calmMode) {
          stopTablePlaybackTimer();
          return;
        }
        ticks += 1;
        state.playbackStep = (state.playbackStep || 0) + 1;
        showPlaybackBubble();
        if (ticks >= raw.length - 1) stopTablePlaybackTimer();
      }, 3400);
    }
  }
  document.getElementById('playReviewAtTableBtn')?.addEventListener('click', () => {
    if (!state.review) return;
    state.tablePlayback = true;
    state.playbackStep = 0;
    state.askMode = 'review';
    state.view = 'start';
    renderAll();
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
    startTablePlayback();
  });
  document.getElementById('playbackNextBtn')?.addEventListener('click', () => {
    stopTablePlaybackTimer();
    state.playbackStep = (state.playbackStep || 0) + 1;
    showPlaybackBubble();
  });
  document.getElementById('playbackToBriefBtn')?.addEventListener('click', () => {
    stopTablePlaybackTimer();
    state.tablePlayback = false;
    clearTableBubbles();
    state.view = 'review';
    renderAll();
  });
  document.getElementById('playbackCloseBtn')?.addEventListener('click', () => {
    stopTablePlaybackTimer();
    state.tablePlayback = false;
    clearTableBubbles();
    renderAll();
  });
  document.getElementById('playbackExpandBtn')?.addEventListener('click', (e) => {
    const actEl = document.getElementById('playbackActionText');
    if (!actEl) return;
    const nowExp = actEl.classList.toggle('expanded');
    e.currentTarget.textContent = nowExp ? 'Show less' : say('Read full output');
  });
  function loadNextActionIntoTable(text, title) {
    const clean = String(text || '').trim();
    if (!clean) return;
    stopTablePlaybackTimer();
    state.tablePlayback = false;
    clearTableBubbles();
    state.parentRunId = state.review?.runId || '';
    state.parentRunTitle = title || state.review?.title || 'Next step';
    state.objective = clean;
    state.askMode = 'review';
    state.view = 'start';
    renderAll();
    const f = document.getElementById('northStar');
    if (f) { f.value = clean; f.focus(); f.setSelectionRange?.(clean.length, clean.length); }
    if (typeof setToast === 'function') setToast('Loaded next step into the Table — hit Send or edit first.');
  }
  document.getElementById('playbackCopyBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const deliv = typeof extractReviewDeliverable === 'function' ? extractReviewDeliverable(state.review) : '';
    const txt = String(deliv || state.review?.doFirst || '').trim();
    if (!txt) return;
    if (typeof copyReviewText === 'function') await copyReviewText(txt);
    if (typeof flashCopiedBtn === 'function') flashCopiedBtn(btn, '✓ Copied!');
  });
  document.getElementById('playbackSendBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (yesIsNext(state.review)) return document.getElementById('playbackToBriefBtn').click();
    const deliv = typeof extractReviewDeliverable === 'function' ? extractReviewDeliverable(state.review) : '';
    const actionText = String(deliv || state.review?.doFirst || '').trim();
    if (standaloneCfg && actionText) {
      loadNextActionIntoTable(actionText, deliv ? 'Consensus prompt' : 'Next step');
      return;
    }
    document.getElementById('sendNextActionBtn')?.click();
    if (typeof flashCopiedBtn === 'function') flashCopiedBtn(btn, '✓ Sent!');
  });
  document.getElementById('playbackFollowUpBtn')?.addEventListener('click', () => {
    state.tablePlayback = false;
    clearTableBubbles();
    document.getElementById('followUpFromReviewBtn')?.click();
  });
  document.getElementById('playbackAskSeatBtn')?.addEventListener('click', (e) => {
    const who = e.currentTarget?.dataset?.speaker || 'this expert';
    const prevLine = e.currentTarget?.dataset?.line || '';
    state.tablePlayback = false;
    clearTableBubbles();
    askOnly(who, prevLine);
  });
  const calmBtn = document.getElementById('calmModeToggleBtn');
  const syncCalmModeUi = () => {
    const isCalm = Boolean(state.calmMode);
    document.body.classList.toggle('calm-mode', isCalm);
    if (calmBtn) nameIcon(calmBtn, isCalm ? say('Table silenced · Wake') : say('Silence table'));
    if (isCalm) clearTableBubbles();
  };
  syncCalmModeUi();
  fixedWords.push(syncCalmModeUi); // set only when it changes, so it needs the new words too
  if (calmBtn) {
    calmBtn.addEventListener('click', () => {
      state.calmMode = !state.calmMode;
      syncCalmModeUi();
      if (typeof callMcpTool === 'function') {
        callMcpTool('council_set_prefs', { calm_mode: Boolean(state.calmMode) }).catch(() => {});
      }
      if (typeof setToast === 'function') {
        setToast(state.calmMode ? 'Table silenced — animations and bubbles turned off.' : 'Table awake — living council active.');
      }
    });
  }
  document.querySelectorAll('#reviewVibeRow .vibe-btn').forEach((vBtn) => {
    vBtn.addEventListener('click', () => {
      const vibe = vBtn.dataset.vibe || '';
      state.userVibe = state.userVibe === vibe ? '' : vibe;
      const replies = {
        stoked: 'Fired up! Next pass will build directly on this momentum.',
        confused: 'Got it — we will explain more clearly, step by step, on the next pass.',
        frustrated: 'Heard loud and clear — we need to do better. Next pass will challenge assumptions and dig deeper.',
      };
      const steering = {
        stoked: 'User is stoked with the previous direction — build forward decisively on the next iteration.',
        confused: 'User wants clearer explanation — explain simply, step by step, with concrete examples and zero jargon.',
        frustrated: 'User was frustrated with the previous output — do NOT repeat generic advice. Challenge assumptions, inspect exact details, and give a sharper fix.',
      };
      state.vibeSteering = steering[state.userVibe] || '';
      document.querySelectorAll('#reviewVibeRow .vibe-btn').forEach((b) => b.classList.toggle('active', b.dataset.vibe === state.userVibe));
      const repEl = document.getElementById('reviewVibeReply');
      if (repEl) repEl.textContent = say(replies[state.userVibe] || '', { stoked: 'Glad you liked it! The next answer will build on this one.', confused: 'Got it. The next answer will be simpler, step by step.', frustrated: 'Sorry that one missed. The next answer will look harder at the details.' }[state.userVibe] || '');
      if (typeof renderReviewView === 'function') renderReviewView();
      if (typeof renderCouncilTable === 'function') renderCouncilTable();
    });
  });
}

function renderMemberPulseGrid() {
  if (typeof renderCouncilTable === 'function') renderCouncilTable();
  const grid = document.getElementById('memberPulseGrid');
  if (!grid) return;
  syncPulseGridVisibility();
  const provs = state.providers || {};
  const byProv = state.usage?.today?.byProvider || {};
  const softCapUsd = Number(state.usage?.softDailyCapUsd || 5);
  const activeSeats = Array.isArray(state.seats) && state.seats.length > 0 ? state.seats : [];
  grid.innerHTML = '';

  activeSeats.forEach((seat, idx) => {
    const id = String(seat.provider || 'seat').toLowerCase();
    const info = provs[id] || {};
    const u = byProv[id] || { calls: 0, totalTokens: 0, costUsd: 0, billing: id === 'codex' ? 'subscription' : 'api', rateLimit: null };
    const chair = formatChairLabels(seat);
    const displayName = chair.providerLabel + ' · ' + (chair.modelSource ? chair.modelSource + ' · ' : '') + chair.modelLabel;
    const pq = planLeft(seat);
    const inCooldown = Boolean(info.cooldownUntil || pq?.backAtIso);
    const isUnavailable = inCooldown || info.ready === false;
    const rl = u.rateLimit && typeof u.rateLimit.pctRemaining === 'number' ? u.rateLimit : null;
    const isPlanSeat = onPlan(seat);
    const isApi = !isPlanSeat && (['claude', 'codex', 'gemini'].includes(id) || u.billing !== 'subscription');
    const money = creditLeft(seat);
    const spendPct = isApi && softCapUsd > 0 ? Math.min(100, Math.round(((u.costUsd || 0) / softCapUsd) * 100)) : null;

    let cardClass = 'pulse-card';
    let stateLabel = typeof info.ready !== 'boolean' ? 'Unconfirmed' : info.ready ? 'Ready' : say('Not configured', info.cliAvailable && info.cliSignedIn === false ? 'Needs you to sign in' : 'Not set up');
    const sw = info.sessionWarning || null;
    if (inCooldown) {
      cardClass += ' cooldown';
      stateLabel = 'At its limit';
    } else if (isPlanSeat && info.cliAvailable && info.cliSignedIn === false) {
      cardClass += ' cooldown';
      stateLabel = 'Sign in needed';
    } else if (sw) {
      cardClass += ' warn';
      stateLabel = say('Usage warning');
    } else if (pq && pq.lowWarning) {
      cardClass += ' warn';
      stateLabel = pq.minPct + '% left';
    } else if (money?.low) {
      cardClass += money.low === 3 ? ' cooldown' : ' warn';
      stateLabel = money.left ? '$' + money.left.toFixed(2) + ' left' : 'Nothing left';
    } else if (rl && rl.pctRemaining <= 25) {
      cardClass += ' warn';
      stateLabel = rl.pctRemaining + '% left';
    } else if (spendPct !== null && spendPct >= 75) {
      cardClass += ' warn';
      stateLabel = say('Near soft cap');
    } else if (info.justReturned) {
      stateLabel = say('Returned');
    }

    const card = document.createElement('div');
    card.className = cardClass;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.title = say('Click to configure Seat ' + (idx + 1) + ' (' + displayName + ')', 'Change ' + displayName);
    const openForSeat = () => {
      openModelsConfigurator(id, { forceOpen: true });
      const seatCards = document.querySelectorAll('#seatList .seat-card:not(.vacant-slot)');
      if (seatCards[idx]) {
        seatCards[idx].classList.add('just-added');
        seatCards[idx].querySelector('select')?.focus({ preventScroll: true });
        setTimeout(() => seatCards[idx]?.classList.remove('just-added'), 1800);
      }
    };
    card.onclick = openForSeat;
    card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openForSeat(); } };

    const head = document.createElement('div');
    head.className = 'pulse-head';
    const left = document.createElement('span');
    left.textContent = displayName;
    left.title = chair.modelId || displayName;
    const seatTag = document.createElement('span');
    seatTag.className = 'pulse-seat-count';
    seatTag.textContent = idx === 0 ? '★ Lead' : 'Seat ' + chairNumbers(activeSeats)[idx];
    if (seatTag.textContent) left.appendChild(seatTag);
    const sEl = document.createElement('span');
    sEl.className = 'pulse-state';
    sEl.textContent = stateLabel;
    head.append(left, sEl);
    card.appendChild(head);

    const metric = document.createElement('div');
    metric.className = 'pulse-metric';
    const sub = document.createElement('div');
    sub.className = 'pulse-sub';
    const usedToday = u.calls ? 'Used ' + u.calls + (u.calls === 1 ? ' time' : ' times') + ' today' : 'Not used yet today';
    const tokLabel = (u.totalTokens || 0) >= 1000 ? ((u.totalTokens / 1000).toFixed(1) + 'k tok') : ((u.totalTokens || 0) + ' tok');

    if (inCooldown) {
      const track = document.createElement('div');
      track.className = 'pulse-track';
      const fill = document.createElement('div');
      fill.className = 'pulse-fill';
      fill.style.width = '100%';
      track.appendChild(fill);
      card.appendChild(track);
      metric.textContent = info.limitNote || 'Paused until ' + (info.cooldownUntil || pq.backLabel);
      sub.textContent = say((u.calls || 0) + ' calls today · ' + tokLabel, usedToday);
    } else if (sw) {
      const track = document.createElement('div');
      track.className = 'pulse-track';
      const fill = document.createElement('div');
      fill.className = 'pulse-fill';
      fill.style.width = '88%';
      track.appendChild(fill);
      card.appendChild(track);
      metric.textContent = say(sw.message, 'Close to its usage limit');
      sub.textContent = say((sw.resetLabel ? 'Resets ' + sw.resetLabel + ' · ' : '') + 'Reported by local CLI', sw.resetLabel ? 'Starts fresh ' + sw.resetLabel : usedToday);
    } else if (pq) {
      const track = document.createElement('div');
      track.className = 'pulse-track';
      const fill = document.createElement('div');
      fill.className = 'pulse-fill';
      fill.style.width = pq.minPct + '%';
      track.appendChild(fill);
      card.appendChild(track);
      metric.textContent = planLeftWords(pq);
      const resets = [];
      if (pq.fiveHourResetLabel) resets.push(say('5h resets ' + pq.fiveHourResetLabel, 'Starts fresh ' + pq.fiveHourResetLabel));
      if (pq.weeklyResetLabel) resets.push(say('Weekly resets ' + pq.weeklyResetLabel, 'new week ' + pq.weeklyResetLabel));
      sub.textContent = resets.length ? resets.join(' · ') : usedToday;
    } else if (rl) {
      const track = document.createElement('div');
      track.className = 'pulse-track';
      const fill = document.createElement('div');
      fill.className = 'pulse-fill';
      fill.style.width = rl.pctRemaining + '%';
      track.appendChild(fill);
      card.appendChild(track);
      metric.textContent = say(rl.pctRemaining + '% ' + (rl.unit || 'quota') + ' left (provider header)', rl.pctRemaining + '% left for now');
      sub.textContent = say((u.calls || 0) + ' calls · ' + tokLabel + (rl.reset ? ' · resets ' + rl.reset : ''), usedToday);
    } else if (isApi) {
      const track = document.createElement('div');
      track.className = 'pulse-track';
      const fill = document.createElement('div');
      fill.className = 'pulse-fill';
      fill.style.width = Math.max(u.costUsd > 0 ? 4 : 0, spendPct || 0) + '%';
      track.appendChild(fill);
      if (!money) card.appendChild(track);
      if (money) {
        metric.textContent = '$' + money.left.toFixed(2) + ' left on OpenRouter' + (money.seenLabel ? ' (as of ' + money.seenLabel + ')' : '');
        sub.textContent = '$' + Number(u.costUsd || 0).toFixed(2) + ' spent today';
      } else metric.textContent = say('$' + Number(u.costUsd || 0).toFixed(2) + ' / $' + softCapUsd.toFixed(2) + ' soft cap', '$' + Number(u.costUsd || 0).toFixed(2) + ' spent today');
      if (!money) sub.textContent = say((u.calls || 0) + ' calls · ' + tokLabel + ' · Provider does not report % quota', usedToday);
    } else {
      metric.textContent = say((u.calls || 0) + ' calls today · ' + tokLabel, usedToday);
      sub.textContent = say('Subscription plan · Provider does not report % quota');
    }

    card.append(metric, sub);
    if (money?.low) {
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'pulse-swap-btn';
      add.textContent = 'Add credits ↗';
      add.onclick = (e) => {
        e.stopPropagation();
        window.open('https://openrouter.ai/settings/credits', '_blank', 'noopener');
      };
      card.appendChild(add);
    }
    if (isUnavailable) {
      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'pulse-swap-btn';
      swapBtn.textContent = say('Replace seat');
      swapBtn.onclick = (e) => {
        e.stopPropagation();
        replaceUnavailableSeat(id);
      };
      card.appendChild(swapBtn);
    }
    grid.appendChild(card);
  });
}

function renderTrackingStatusStrip() {
  const strip = document.getElementById('trackingStatusStrip');
  if (!strip) return;
  const hasTask = Boolean(state.taskId || state.workstreamId);
  const hasAmbiguity = Boolean(state.ambiguousOwnership);
  if (!hasTask && !hasAmbiguity) {
    strip.classList.add('hidden');
    strip.innerHTML = '';
    return;
  }
  strip.innerHTML = '';
  const addItem = (label, value) => {
    const s = document.createElement('span');
    const b = document.createElement('strong');
    b.textContent = label + ': ';
    s.append(b, document.createTextNode(value));
    strip.appendChild(s);
  };
  if (hasAmbiguity && !hasTask) {
    addItem(say('Tracking'), say('Multiple sessions active — unassigned until you pick or start a task'));
  } else {
    const obj = state.savedObjective || state.objective || say('Tracked task');
    addItem(say('Task'), obj.length > 48 ? obj.slice(0, 47) + '…' : obj);
    addItem(say('Workspace'), state.scope === 'general' ? say('General') : say(state.repoName || 'Repository'));
    const bs = state.branchStatus;
    if (bs && bs.worktreeCreated && bs.verified && bs.branchName) {
      addItem(say('Worktree', 'Where'), say(bs.branchName + ' (' + (bs.worktreePath || 'verified') + ')', 'a separate folder'));
    } else if (bs && bs.created && bs.verified && bs.branchName) {
      addItem(say('Branch', 'Where'), say(bs.branchName + ' (verified)', 'a separate version'));
    } else if (state.scope === 'repo' && state.branch && state.branch !== 'no-git') {
      if (!isGuided()) addItem('Branch', state.branch + ' (task-only, no new branch)');
    } else if (!isGuided()) {
      addItem('Git', 'Task-only (no branch)');
    }
  }
  strip.classList.remove('hidden');
}

function openTrackWorkDialog(objective) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'context-check';
    const isGitRepo = state.scope === 'repo' && state.branch && state.branch !== 'no-git' && state.branch !== 'general';
    const childRepos = Array.isArray(state.childRepos) ? state.childRepos : [];
    let selectedMode = 'task';
    let selectedRepo = state.repoPath || '';

    const h = document.createElement('h3');
    h.style.margin = '0 0 8px';
    h.textContent = say('Track this work');
    const intro = document.createElement('p');
    intro.className = 'sub';
    intro.style.margin = '0 0 12px';
    intro.textContent = say('Choose what Council should change before anything runs:');

    const form = document.createElement('div');
    form.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:12px;';

    if (!isGitRepo && childRepos.length > 0) {
      const pickerWrap = document.createElement('div');
      pickerWrap.style.cssText = 'padding:8px 10px;border-radius:8px;background:var(--side);border:1px solid var(--line);';
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:12px;font-weight:600;margin-bottom:6px;';
      lbl.textContent = say('This folder contains multiple repositories. Pick one or track task-only:');
      const sel = document.createElement('select');
      sel.style.width = '100%';
      const optNone = document.createElement('option');
      optNone.value = '';
      optNone.textContent = say('Keep parent folder (task-only tracking)');
      sel.appendChild(optNone);
      childRepos.forEach((cr) => {
        const opt = document.createElement('option');
        opt.value = cr.path;
        opt.textContent = cr.name;
        sel.appendChild(opt);
      });
      sel.onchange = () => {
        selectedRepo = sel.value || state.repoPath || '';
        const canGit = Boolean(sel.value);
        branchRadio.disabled = !canGit;
        worktreeRadio.disabled = !canGit;
        if (!canGit && selectedMode !== 'task') {
          selectedMode = 'task';
          taskRadio.checked = true;
        }
      };
      pickerWrap.append(lbl, sel);
      form.appendChild(pickerWrap);
    }

    const addOption = (modeVal, title, desc, disabled = false) => {
      const lbl = document.createElement('label');
      lbl.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-radius:8px;border:1px solid var(--line);cursor:' + (disabled ? 'not-allowed' : 'pointer') + ';opacity:' + (disabled ? '.55' : '1') + ';';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'trackMode';
      radio.value = modeVal;
      radio.checked = modeVal === selectedMode;
      radio.disabled = disabled;
      radio.onchange = () => { if (radio.checked) selectedMode = modeVal; };
      const body = document.createElement('div');
      const strong = document.createElement('div');
      strong.style.cssText = 'font-weight:600;font-size:12.5px;';
      strong.textContent = title;
      const small = document.createElement('div');
      small.className = 'sub';
      small.style.fontSize = '11.5px';
      small.textContent = desc;
      body.append(strong, small);
      lbl.append(radio, body);
      form.appendChild(lbl);
      return radio;
    };

    const taskRadio = addOption('task', say('Save task only'), say('Saves your objective and progress locally. Makes zero Git changes.'));
    const branchRadio = addOption('branch', say('Create branch'), say('Saves your objective and switches this repository to a new isolated branch.'), !isGitRepo);
    const worktreeRadio = addOption('worktree', say('Create isolated worktree'), say('Saves your objective and creates a separate folder with its own branch, leaving your current checkout untouched.'), !isGitRepo);

    const footer = document.createElement('footer');
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn ghost';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.onclick = () => { dialog.close(); resolve(null); };
    const okBtn = document.createElement('button');
    okBtn.className = 'btn primary';
    okBtn.textContent = say('Start tracking');
    okBtn.onclick = () => {
      dialog.close();
      resolve({ trackingMode: selectedMode, repoPath: selectedRepo });
    };
    footer.append(cancelBtn, okBtn);
    dialog.append(h, intro, form, footer);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  });
}

document.getElementById('ctxGoalBtn').onclick = () => {
  document.getElementById('contextMenu').classList.add('hidden');
  document.getElementById('trackSessionBtn').click();
};
document.getElementById('trackSessionBtn').onclick = async () => {
  if (folderLoading) return;
  const q = state.objective.trim();
  if (q.length < 3) {
    setToast('Enter an objective first before tracking work.');
    document.getElementById('northStar')?.focus();
    return;
  }
  if (!mcpHostReady) {
    setToast('Tracking requires an active Council connection.');
    return;
  }
  const choice = await openTrackWorkDialog(q);
  if (!choice) return;
  const targetRepo = state.scope === 'general' ? undefined : (choice.repoPath || state.repoPath || undefined);
  const res = await callMcpTool('council_start', {
    objective: q,
    scope: state.scope,
    repo_path: targetRepo,
    session_id: sessionForFolder(choice.repoPath || ''),
    seats: state.seats,
    quorum: state.quorum,
    constraints: state.boundaries,
    preset: state.tier === 'variance' ? 'balanced' : state.tier,
    tracking_mode: choice.trackingMode,
    auto_branch: choice.trackingMode === 'branch',
  });
  if (!res.ok) {
    setToast(res.error || 'Could not start tracking.');
    return;
  }
  const sc = res.result?.structuredContent || {};
  Object.assign(state, {
    taskId: sc.taskId || null,
    workstreamId: sc.workstreamId || null,
    trackingMode: sc.trackingMode || choice.trackingMode,
    worktreePath: sc.worktreePath || null,
    branchStatus: sc.branchStatus || null,
    branch: sc.branch || state.branch,
    savedObjective: q,
    ambiguousOwnership: false,
  });
  const bs = sc.branchStatus;
  if (bs && bs.worktreeCreated && bs.verified && bs.branchName) {
    setToast(say('Task saved with verified worktree on ' + bs.branchName + '.', 'Goal saved. There is a separate folder for the work.'));
  } else if (bs && bs.created && bs.verified && bs.branchName) {
    setToast(say('Task saved on verified branch ' + bs.branchName + '.', 'Goal saved. You are now on a separate version of your project.'));
  } else if (bs && bs.requested && !bs.verified) {
    setToast(say('Task saved without branch: ' + (bs.reason || 'branch could not be verified.'), "Goal saved, but the separate version couldn't be made. Your project was not touched."));
  } else {
    setToast('Task saved (no Git changes).');
  }
  renderAll();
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
  setToast('Copied CLI command.');
};

document.getElementById('toggleProseBtn').onclick = () => { state.proseMode = !state.proseMode; renderViewSwitch(); };
document.getElementById('copyProseBtn').onclick = () => {
  navigator.clipboard?.writeText(document.getElementById('proseBody').textContent || '');
  setToast('Copied Markdown.');
};
document.getElementById('directBackBtn').onclick = () => { state.view = state.review ? 'review' : 'start'; renderAll(); };
document.getElementById('copyDirectBtn').onclick = () => {
  navigator.clipboard?.writeText(document.getElementById('directBody').value || '');
  setToast('Copied directive.');
};
document.getElementById('backToStartBtn').onclick = () => { state.view = 'start'; renderAll(); };
document.getElementById('shipBackBtn').onclick = () => { state.view = 'start'; renderAll(); };
function flashCopiedBtn(btn, label) {
  if (!btn) return;
  const orig = btn.dataset.origLabel || btn.textContent;
  btn.dataset.origLabel = orig;
  btn.textContent = label || '✓ Copied!';
  btn.classList.add('copied-flash');
  clearTimeout(btn.__copiedTimer);
  btn.__copiedTimer = setTimeout(() => {
    btn.classList.remove('copied-flash');
    if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
  }, 2200);
}
async function copyReviewText(text) {
  const feedback = document.getElementById('clipboardFeedback');
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = say('Copied to clipboard. Paste into your coding chat.');
  } catch {
    feedback.textContent = say('Clipboard unavailable. Copy the selected text manually.');
    const dialog = document.createElement('dialog');
    dialog.className = 'context-check';
    const label = document.createElement('p');
    label.textContent = say('Select and copy this text into your coding chat.');
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.style.cssText = 'width:100%;height:180px';
    const close = document.createElement('button');
    close.className = 'btn';
    close.textContent = 'Close';
    close.onclick = () => dialog.close();
    dialog.append(label,box,close);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    box.select();
  }
}
document.getElementById('copyReviewBtn').onclick = () => copyReviewText(state.review?.doFirst || '');
const sendNextActionBtn = document.getElementById('sendNextActionBtn');
if (sendNextActionBtn) {
  sendNextActionBtn.onclick = async () => {
    const r = state.review;
    if (!r) return;
    const actionText = String(r.doFirst || '').trim();
    if (!actionText) return;
    const cert = r.decisionBrief?.certainty;
    const prefix = cert && cert.singleVoice
      ? 'Proceed carefully with this single-voice Council suggestion (' + cert.pct + '% certainty): '
      : 'Execute this recommended Council next action: ';
    const msg = prefix + actionText;
    if (!standaloneCfg && mcpHostReady) {
      const pushed = await sendHostMessage(msg);
      if (pushed.ok) {
        setToast('Sent recommended next step to chat.');
        return;
      }
    }
    if (standaloneCfg) {
      const deliv = typeof extractReviewDeliverable === 'function' ? extractReviewDeliverable(r) : '';
      const nextText = String(deliv || actionText).trim();
      state.tablePlayback = false;
      state.parentRunId = r.runId || '';
      state.parentRunTitle = deliv ? 'Consensus prompt' : 'Next step';
      state.objective = nextText;
      state.askMode = 'review';
      state.view = 'start';
      renderAll();
      const f = document.getElementById('northStar');
      if (f) { f.value = nextText; f.focus(); f.setSelectionRange?.(nextText.length, nextText.length); }
      setToast('Loaded next step into the Table — hit Send or edit first.');
      return;
    }
    await copyReviewText(msg);
  };
}
document.getElementById('sendSelectedBtn').onclick = async () => {
  const r = state.review;
  if (!r) return;
  const catches = Array.isArray(r.onlyOne) ? r.onlyOne : [];
  const selected = [...document.querySelectorAll('#reviewCatches input[type=checkbox]:checked')]
    .map((cb) => catches[Number(cb.dataset.idx)])
    .filter(Boolean);
  const lines = [
    'Please address these selected findings from Council review (' + (r.runId || 'latest') + '):',
    ...(selected.length
      ? selected.map((c) => '- ' + (c.reviewer ? '[' + c.reviewer + '] ' : '') + (c.point || ''))
      : ['- Do first: ' + (r.doFirst || 'Review the latest Council findings.')]),
  ];
  const msg = lines.join('\\n');
  if (!standaloneCfg && mcpHostReady && hostCapabilities && hostCapabilities.message) {
    const pushed = await sendHostMessage(msg);
    if (pushed.ok) {
      setToast('Sent 1 prompt (' + (selected.length || 1) + ' items) to chat.');
      return;
    }
  }
  await copyReviewText(msg);
};

document.getElementById('fixSelectedBtn').onclick = async () => {
  if (state.review?.runId) {
    const revision = folderRevision;
    state.activity = 'directing';
    state.activityMessage = say('Authoring directive...');
    renderViewSwitch();
    const res = await callMcpTool('council_direct', {
      run_id: state.review.runId,
      repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
      constraints: state.boundaries,
    });
    if (revision !== folderRevision) return;
    state.activity = 'idle';
    if (res.ok && res.result?.structuredContent) {
      applyStructuredPayload(res.result.structuredContent, { autoSwitchView: true });
      setToast('Directive ready.');
      return;
    }
    renderViewSwitch();
  }
  navigator.clipboard?.writeText('Generate directive for run ' + (state.review?.runId || ''));
  setToast('Copied directive command.');
};

document.getElementById('mergeNowBtn').onclick = async () => {
  const res = await callMcpTool('council_merge', {
    repo_path: state.repoPath || undefined,
    approved_by_developer: true,
  });
  setToast(res.ok ? 'Verified branch merged.' : 'Run council_merge in chat.');
};

function toggleShortcutsModal(force) {
  const modal = document.getElementById('shortcutsModal');
  if (!modal) return;
  const open = typeof force === 'boolean' ? force : modal.classList.contains('hidden');
  modal.classList.toggle('hidden', !open);
}
document.getElementById('shortcutsBtn')?.addEventListener('click', () => toggleShortcutsModal());
document.getElementById('closeShortcutsBtn')?.addEventListener('click', () => toggleShortcutsModal(false));
document.getElementById('shortcutsModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'shortcutsModal') toggleShortcutsModal(false);
});

function renderPromptLibrary() {
  const list = Array.isArray(state.prompts) ? state.prompts : [];
  const cnt = document.getElementById('railPromptCount');
  if (cnt) cnt.textContent = String(list.length);
  const favBtn = document.getElementById('promptFavFilterBtn');
  if (favBtn) favBtn.classList.toggle('primary', Boolean(state.promptFavOnly));
  const wrap = document.getElementById('promptLibraryList');
  if (!wrap) return;
  wrap.innerHTML = '';
  const q = String(state.promptFilter || '').trim().toLowerCase();
  const filtered = list.filter((p) => {
    if (state.promptFavOnly && !p.favorite) return false;
    if (!q) return true;
    return [p.title, p.body, ...(p.tags || [])].join(' ').toLowerCase().includes(q);
  });
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'sub';
    empty.style.padding = '12px 4px';
    empty.textContent = list.length === 0
      ? say('No saved prompts yet. Click "+ Save Prompt" to bring in your own, or "Craft with Council" to build one.')
      : say('No prompts match that filter.');
    wrap.appendChild(empty);
    return;
  }
  filtered.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'prompt-card';
    const head = document.createElement('div');
    head.className = 'prompt-card-head';
    const titleWrap = document.createElement('div');
    titleWrap.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
    const strong = document.createElement('strong');
    strong.textContent = p.title || 'Untitled prompt';
    const ver = document.createElement('span');
    ver.className = 'prompt-tag';
    ver.textContent = 'v' + (p.version || 1);
    titleWrap.append(strong, ...(isGuided() ? [] : [ver]));
    if (p.mode && p.mode !== 'custom') {
      const mTag = document.createElement('span');
      mTag.className = 'prompt-tag';
      mTag.textContent = p.mode === 'vary' ? say('Vary wildly') : say('Converged');
      titleWrap.appendChild(mTag);
    }
    const fav = document.createElement('button');
    fav.type = 'button';
    fav.className = 'btn ghost';
    fav.style.cssText = 'padding:2px 6px;font-size:14px;';
    fav.setAttribute('aria-label', p.favorite ? say('Unfavorite prompt', 'Remove from favorites') : say('Favorite prompt', 'Mark as a favorite'));
    fav.textContent = p.favorite ? '★' : '☆';
    fav.onclick = async () => {
      const res = await callMcpTool('council_prompts', { op: 'favorite', id: p.id });
      if (res.ok && res.result?.structuredContent?.prompts) {
        state.prompts = res.result.structuredContent.prompts;
        renderPromptLibrary();
      }
    };
    head.append(titleWrap, fav);

    const body = document.createElement('div');
    body.className = 'prompt-card-body';
    body.textContent = p.body || '';

    const actions = document.createElement('div');
    actions.className = 'prompt-card-actions';
    const useBtn = document.createElement('button');
    useBtn.type = 'button';
    useBtn.className = 'btn primary';
    useBtn.style.cssText = 'padding:4px 10px;font-size:12px;';
    useBtn.textContent = say('Use in composer');
    useBtn.onclick = async () => {
      state.objective = p.body || '';
      state.askMode = 'review';
      state.proseMode = false;
      state.view = 'start';
      const field = document.getElementById('northStar');
      if (field) { field.value = state.objective; field.focus(); }
      renderAll();
      setToast(say('Loaded prompt "' + p.title + '" into composer.', 'It is in the question box, ready to change or ask.'));
      if (mcpHostReady) {
        const res = await callMcpTool('council_prompts', { op: 'use', id: p.id });
        if (res.ok && res.result?.structuredContent?.prompts) state.prompts = res.result.structuredContent.prompts;
      }
    };
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn ghost';
    delBtn.style.cssText = 'padding:4px 8px;font-size:12px;';
    delBtn.textContent = 'Delete';
    delBtn.onclick = async () => {
      const res = await callMcpTool('council_prompts', { op: 'delete', id: p.id });
      if (res.ok && res.result?.structuredContent?.prompts) {
        state.prompts = res.result.structuredContent.prompts;
        renderPromptLibrary();
        setToast(say('Removed prompt "' + p.title + '".', 'Deleted "' + p.title + '".'));
      }
    };
    actions.append(useBtn, delBtn);
    (p.tags || []).forEach((tg) => {
      const chip = document.createElement('span');
      chip.className = 'prompt-tag';
      chip.textContent = '#' + tg;
      actions.appendChild(chip);
    });

    card.append(head, body, actions);
    wrap.appendChild(card);
  });
}

function openCraftPromptDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check';
  let style = 'converge';
  const h = document.createElement('h3');
  h.style.margin = '0 0 6px';
  h.textContent = say('Craft a Prompt with Council');
  const intro = document.createElement('p');
  intro.className = 'sub';
  intro.style.margin = '0 0 10px';
  intro.textContent = say('Describe what you want in plain words. Council supplies the expert vocabulary you might not know yet.');

  const ta = document.createElement('textarea');
  ta.rows = 3;
  ta.style.cssText = 'width:100%;margin-bottom:10px;';
  ta.placeholder = say('e.g., Make my app feel calm, alive, and unmistakably high-craft without clutter…');
  ta.value = state.objective || '';

  const modes = document.createElement('div');
  modes.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:12px;';
  const addMode = (val, label, desc) => {
    const lbl = document.createElement('label');
    lbl.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-radius:8px;border:1px solid var(--line);cursor:pointer;';
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'craftStyle';
    r.value = val;
    r.checked = val === style;
    r.onchange = () => { if (r.checked) style = val; };
    const b = document.createElement('div');
    const st = document.createElement('div');
    st.style.cssText = 'font-weight:600;font-size:12.5px;';
    st.textContent = label;
    const sm = document.createElement('div');
    sm.className = 'sub';
    sm.style.fontSize = '11.5px';
    sm.textContent = desc;
    b.append(st, sm);
    lbl.append(r, b);
    modes.appendChild(lbl);
  };
  addMode('converge', say('Converge on one sharp prompt'), say('Multiple minds independently upgrade your vocabulary and combine into one ready-to-use prompt.'));
  addMode('vary', say('Vary wildly (distinct creative worlds)'), say('Each mind diverges into a bold, different direction (higher creativity) so you can compare worlds and pick your favorite.'));

  const footer = document.createElement('footer');
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn ghost';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => dialog.close();
  const loadBtn = document.createElement('button');
  loadBtn.className = 'btn primary';
  loadBtn.textContent = say('Prepare in composer');
  loadBtn.onclick = async () => {
    const rough = ta.value.trim();
    if (rough.length < 3) {
      setToast('Describe what you want the prompt to do first.');
      ta.focus();
      return;
    }
    let craftedQuestion = rough;
    if (mcpHostReady) {
      const res = await callMcpTool('council_prompts', { op: 'craft_brief', rough_intent: rough, style });
      if (res.ok && res.result?.structuredContent?.question) {
        craftedQuestion = res.result.structuredContent.question;
      }
    }
    if (style === 'vary') {
      state.temperature = 0.9;
      state.seats = (state.seats || []).map((s) => ({ ...s, temperature: 0.9 }));
    }
    state.objective = craftedQuestion;
    state.askMode = 'review';
    state.proseMode = false;
    state.view = 'start';
    const field = document.getElementById('northStar');
    if (field) { field.value = craftedQuestion; field.focus(); }
    dialog.close();
    renderAll();
    setToast(style === 'vary' ? 'Prepared divergent prompt-craft brief (temp 0.9). Click Ask Council when ready.' : 'Prepared convergent prompt-craft brief. Click Ask Council when ready.');
  };
  footer.append(cancelBtn, loadBtn);
  dialog.append(h, intro, ta, modes, footer);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  ta.focus();
}

document.getElementById('railPromptsBtn')?.addEventListener('click', () => {
  toggleRail(false);
  state.proseMode = false;
  state.view = 'prompts';
  renderAll();
});
document.getElementById('promptsBackBtn')?.addEventListener('click', () => {
  state.view = 'start';
  renderAll();
});
document.getElementById('craftPromptBtn')?.addEventListener('click', openCraftPromptDialog);
document.getElementById('openCraftFromLibBtn')?.addEventListener('click', openCraftPromptDialog);
document.getElementById('newPromptToggleBtn')?.addEventListener('click', () => {
  document.getElementById('newPromptForm')?.classList.toggle('hidden');
  document.getElementById('promptTitleInput')?.focus();
});
document.getElementById('cancelSavePromptBtn')?.addEventListener('click', () => {
  document.getElementById('newPromptForm')?.classList.add('hidden');
});
document.getElementById('submitSavePromptBtn')?.addEventListener('click', async () => {
  const title = document.getElementById('promptTitleInput')?.value?.trim() || '';
  const body = document.getElementById('promptBodyInput')?.value?.trim() || '';
  const tags = document.getElementById('promptTagsInput')?.value?.trim() || '';
  if (!body) { setToast('Paste or write a prompt before saving.'); return; }
  const res = await callMcpTool('council_prompts', { op: 'save', title, body, tags, mode: 'custom' });
  if (res.ok && res.result?.structuredContent?.prompts) {
    state.prompts = res.result.structuredContent.prompts;
    document.getElementById('promptTitleInput').value = '';
    document.getElementById('promptBodyInput').value = '';
    document.getElementById('promptTagsInput').value = '';
    document.getElementById('newPromptForm')?.classList.add('hidden');
    renderPromptLibrary();
    setToast('Saved prompt to your library.');
  } else {
    setToast(res.error || 'Could not save prompt.');
  }
});
document.getElementById('promptSearchInput')?.addEventListener('input', (e) => {
  state.promptFilter = String(e.target.value || '');
  renderPromptLibrary();
});
document.getElementById('promptFavFilterBtn')?.addEventListener('click', () => {
  state.promptFavOnly = !state.promptFavOnly;
  renderPromptLibrary();
});
document.getElementById('saveReviewPromptBtn')?.addEventListener('click', async () => {
  const r = state.review;
  if (!r) return;
  const body = r.doFirst || r.question || '';
  const title = (r.question || 'Saved from review').split('\\n')[0].slice(0, 56);
  const res = await callMcpTool('council_prompts', {
    op: 'save',
    title,
    body,
    tags: ['from-review'],
    mode: /VARY WILDLY/i.test(r.question || '') ? 'vary' : /CONVERGE ON ONE EXPERT PROMPT/i.test(r.question || '') ? 'converge' : 'custom',
    sourceRunId: r.runId || '',
  });
  if (res.ok && res.result?.structuredContent?.prompts) {
    state.prompts = res.result.structuredContent.prompts;
    renderPromptLibrary();
    setToast('Saved to Prompt Library.');
  } else {
    setToast(res.error || 'Could not save to library.');
  }
});

// ---- Questions about using Council: the guide answers for free, or the Lead answers alone ----
let everyone = ''; // the question someone wants the whole table to answer anyway
const leadAnswers = new Map();
const leadMember = () => leadFor({ seats: state.seats, providers: state.providers, catalog: state.catalog, pricing: state.pricing });

/** What a question about Council needs: a topic in the guide, 'lead' when only a member can answer it, or '' for the table. */
function howToFor(question = state.objective) {
  const q = String(question || '').trim();
  if (!standaloneCfg || !q || q === everyone || state.parentRunId || state.workAlong || (state.chat && !/\\bcouncil\\b/i.test(q))) return '';
  const attached = state.attachDiff || state.pickFiles || Boolean(state.attachedImages?.length);
  const topic = findHowTo(q, { attached, project: state.scope === 'repo' && Boolean(state.work) });
  if (state.askMode === 'ideas') return topic === 'ideas' ? '' : topic;
  return topic || (!attached && !state.chat && aboutCouncil(q) && leadMember() ? 'lead' : '');
}

/** Who works on this, when that is not everyone at the table: [{ chair, model }]. */
function onlyThese() {
  if (!standaloneCfg || state.view !== 'start' || state.tablePlayback) return null;
  if (state.activity && state.activity !== 'idle') return state.asking || null;
  if (howToFor()) return [leadMember()].filter(Boolean);
  if (state.askMode !== 'ideas') return null;
  const { cast } = castForIdeas(state.objective.trim());
  return cast.length ? cast : null;
}

/** Adds a line with the names of buttons in bold, each as it is on the screen in this view. */
function addWords(parent, tag, text) {
  const el = document.createElement(tag);
  text.split(/([{][^{}]+[}])/).forEach((part) => el.append(part[0] === '{'
    ? Object.assign(document.createElement('strong'), { textContent: howWords(part, isGuided()) }) : part));
  parent.append(el);
  return el;
}

/** "What do I do here?" depends on what is on the screen. */
function whatNow() {
  const work = state.work ? state.work.edited.length + state.work.fresh.length : 0;
  if (!leadMember()) return { say: ['Council needs at least one AI that can answer. One you already have is enough.'], go: ['Choose members', 'members'] };
  if (state.view === 'review' && state.review) return { say: ['This is your answer, with the next step at the top.', 'You can say yes to it, ask a follow-up, or ask something new.'], go: ['Ask a follow-up', () => beginFollowUp()] };
  if (state.unreadReview && state.review) return { say: ['Your last answer is ready, and you have not opened it yet.'], go: ['Open the answer', () => toAnswer(state.review)[1]()] };
  const first = typeof waitingFirst === 'function' && waitingFirst(Object.keys(WORK_WORDS));
  if (first) return { say: [first[0] + ': ' + first[1]], go: first[2][0] };
  if (state.scope === 'repo' && work) return { say: ['You have ' + work + (work === 1 ? ' changed file' : ' changed files') + ' in this project. Council can check ' + (work === 1 ? 'it' : 'them') + ' and tell you what to fix first.', 'Any other question works too.'], go: [work === 1 ? 'Review it' : 'Review them', reviewChanges] };
  if (state.scope === 'repo' && !state.work && state.readable > 0) return { say: ['Council can read ' + state.readable + (state.readable === 1 ? ' file' : ' files') + ' in this folder. Ask something about them, or anything else.', 'You see the names before anything is sent.'], go: ['Ask about these files', () => startWith(STARTERS[0].text)] };
  return null;
}

function clearQuestion() {
  state.objective = '';
  state.workAlong = null;
  document.getElementById('northStar').value = '';
  renderAll();
}
const HOW_GO = {
  tour: () => startTour(),
  ask: () => { state.view = 'start'; renderAll(); document.getElementById('northStar').focus(); },
  new: () => document.getElementById('railNewBtn').click(),
  folder: () => {
    if (standaloneCfg.browse) return browseFolder();
    const list = document.getElementById('repoSelect');
    list.focus();
    try { list.showPicker(); } catch { /* the focused list opens with the keyboard */ }
  },
  files: () => { setAskMode('review'); document.getElementById('contextMenu').classList.remove('hidden'); },
  members: () => openModelsConfigurator('', { forceOpen: true }),
  health: () => openHealth(),
  privacy: () => openGuideDialog('safety'),
  ide: () => openGuideDialog('ide'),
  connect: () => openConnect(),
  past: () => { if (isWide() ? document.body.classList.contains('rail-closed') : true) (isWide() ? pressRailButton : () => toggleRail(true))(); document.getElementById('railSearchInput').focus(); },
  ideas: () => { state.view = 'start'; setAskMode('ideas'); },
  colors: () => document.getElementById('railThemeBtn').click(),
  settings: () => { document.getElementById('prefsMenu').classList.remove('hidden'); document.getElementById('togglePause').focus(); },
  view: () => setDetailLevel(isGuided() ? 'technical' : 'plain'),
  needed: () => openNeeded(),
};

/** Shows one answer about Council, always with the button that takes someone there. */
function showHowTo(id, { asked = '', lead = null } = {}) {
  const topic = HOW_TO.find((t) => t.id === id);
  const now = id === 'start' && !lead ? whatNow() : null;
  const [label, go] = now?.go || topic?.go || ['More questions', () => openGuideDialog('questions')];
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check how-to';
  dialog.setAttribute('aria-labelledby', 'howToHeading');
  dialog.onclose = () => dialog.remove();
  const heading = addWords(dialog, 'h2', lead ? asked : topic.ask);
  heading.id = 'howToHeading';
  const body = dialog.appendChild(document.createElement('div'));
  (lead ? [lead.answer] : now?.say || topic.say).forEach((text) => addWords(body, 'p', text));
  addWords(dialog, 'small', lead ? 'Only ' + lead.by + " answered this, from Council's own guide." : "From Council's own guide. No AI was used, so this is free.");
  const footer = dialog.appendChild(document.createElement('footer'));
  const button = (text, look, fn) => {
    const b = footer.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'btn ' + look, textContent: text }));
    b.onclick = () => { dialog.close(); fn(); };
    return b;
  };
  if (asked) button('Ask everyone instead', 'ghost', askEveryone);
  else button('‹ All questions', 'ghost', () => openGuideDialog('questions'));
  button('Close', '', () => { if (asked) clearQuestion(); });
  // After this click is over, or the panel it opens would close again with it
  const main = button(label, 'primary', () => { if (asked) clearQuestion(); setTimeout(typeof go === 'function' ? go : HOW_GO[go], 0); });
  document.body.append(dialog);
  dialog.showModal();
  if (typeof fitDialogs === 'function') fitDialogs();
  main.focus();
}
function askEveryone() {
  everyone = state.objective.trim();
  renderAll();
  document.getElementById('copyPrompt').click();
}

/** Puts a question about Council to the Lead alone. The same question is only paid for once. */
function askTheLead(question) {
  const known = leadAnswers.get(question);
  if (known) return showHowTo(known.topic, { asked: question, lead: known });
  return doJob({ kind: 'help', question, members: [leadMember()].map(({ chair, model, name }) => ({ chair, model, name })) }, 'council_help', { question, seats: state.seats, guided: isGuided(), ...ideaFolder() });
}
function showLeadAnswer(res, job, here) {
  const lead = res.ok && res.result?.structuredContent?.answer && res.result.structuredContent;
  if (!lead) return setToast(res.error || 'The Lead could not answer just now.', ['See common questions', () => openGuideDialog('questions')]);
  leadAnswers.set(job.question, lead);
  const show = () => showHowTo(lead.topic, { asked: job.question, lead });
  if (here && state.view === 'start' && !document.querySelector('dialog[open]')) show();
  else setToast('Your answer about Council is ready.', ['Read it', show]);
}
document.getElementById('howList')?.append(...HOW_TO.map((topic) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: topic.ask });
  b.onclick = () => { closeGuideDialog(); showHowTo(topic.id); };
  return b;
}));

// ---- The desktop app: a pill until someone downloads it. Settings keeps it at hand until it is installed ----
let appTaken = false;
try { appTaken = localStorage.getItem('council_app') === 'downloaded'; } catch {}
function renderAppOffer() {
  const link = standaloneCfg?.app || '';
  const pill = document.getElementById('appPill');
  const row = document.getElementById('appRow');
  pill.classList.toggle('hidden', !link || appTaken);
  row.classList.toggle('hidden', !link || !appTaken);
  [pill, row.lastElementChild].forEach((a) => {
    a.href = link;
    a.onclick = () => {
      appTaken = true;
      try { localStorage.setItem('council_app', 'downloaded'); } catch {}
      setTimeout(renderAppOffer, 0);
      setToast('Council is downloading. Open the file to install it.');
    };
  });
}
renderAppOffer();

// ---- The tour: three short steps on the real screen. Nothing is sent, and what someone was writing comes back ----
const tourTaken = () => { try { return localStorage.getItem('council_tour') === 'done'; } catch { return true; } };
function rememberTour() { try { localStorage.setItem('council_tour', 'done'); } catch {} }
function startTour() {
  if (document.querySelector('dialog.tour')) return;
  if (state.paused) return setToast('Council is turned off. The tour needs it on.', ['Turn on', () => toggleCouncilPaused(false)]);
  if (state.activity && state.activity !== 'idle') return setToast('Council is busy with your question. Take the tour when it is done.');
  rememberTour();
  const before = { objective: state.objective, askMode: state.askMode, workAlong: state.workAlong, parentRunId: state.parentRunId, parentRunTitle: state.parentRunTitle, tablePlayback: state.tablePlayback };
  const field = document.getElementById('northStar');
  const write = (back) => {
    Object.assign(state, back);
    field.value = state.objective;
    renderAll();
    if (typeof layoutScreen === 'function') layoutScreen();
  };
  const example = exampleQuestion();
  const steps = [
    { at: '#councilTableStage', title: 'Your table', say: [() => (isGuided() ? 'The one marked {★ Lead} is who you talk things through with. It takes a position, points out weak spots, and leaves you with one next step.' : 'Each card is an AI. They all answer on their own, so they cannot copy each other.'), '{Plan} means a plan you already pay for, and you see how much of it is left. {API} and {Credits} cost a little for each question.'] },
    { at: '#askPair', title: 'Two ways to ask', say: ['{Ask your Lead|Ask Orchestrator} is a quick chat with one member. {Ask Council} asks everyone at once, for what is expensive or hard to undo.', () => 'What it costs is on the page before you ask. For this example: "' + document.getElementById('estMeta').textContent + '".', 'The tour itself sends nothing.'] },
    { title: 'What you get back', example: true, say: ['Say yes to the next step, ask a follow-up, or move on. Nothing in your files changes until you say yes, and what you leave open is kept for you on the left.'] },
  ];
  toggleRail(false);
  state.view = 'start';
  write({ objective: example, askMode: 'review', workAlong: false, parentRunId: '', parentRunTitle: '', tablePlayback: false });
  const dialog = document.createElement('dialog');
  dialog.className = 'tour';
  dialog.setAttribute('aria-labelledby', 'tourTitle');
  dialog.innerHTML = '<div class="tour-spot"></div><div class="tour-card"><div class="tour-head"><small></small><button type="button" class="btn ghost tour-exit">Exit tour ×</button></div><h2 id="tourTitle"></h2><div class="tour-say" aria-live="polite"></div><footer></footer></div>';
  const [spot, card] = dialog.children;
  const exitTour = () => dialog.close();
  card.querySelector('.tour-exit').onclick = exitTour;
  dialog.addEventListener('click', e => { if (e.target === dialog) exitTour(); });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exitTour(); }
  });
  let at = 0;
  let keep = false;
  const place = () => {
    const target = steps[at].at && document.querySelector(steps[at].at);
    const r = target?.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = card;
    const inside = (v, size, all) => Math.max(8, Math.min(v, all - size - 8));
    // With no room next to it, the corner where the card covers the least of the table
    const covered = ([cx, cy]) => [...document.querySelectorAll('#composerCard, #councilTableStage .table-chair.occupied')].map((el) => el.getBoundingClientRect())
      .reduce((sum, b) => sum + Math.max(0, Math.min(b.right, cx + w) - Math.max(b.left, cx)) * Math.max(0, Math.min(b.bottom, cy + h) - Math.max(b.top, cy)), 0);
    const corner = () => [[innerWidth - w - 8, innerHeight - h - 8], [8, innerHeight - h - 8], [innerWidth - w - 8, 8], [8, 8]].sort((a, b) => covered(a) - covered(b))[0].map((v) => Math.max(8, v));
    dialog.classList.toggle('no-spot', !r?.width);
    if (!r?.width) Object.assign(spot.style, { left: '50%', top: '50%', width: 0, height: 0 });
    if (!r?.width) return Object.assign(card.style, { left: inside((innerWidth - w) / 2, w, innerWidth) + 'px', top: inside((innerHeight - h) / 2, h, innerHeight) + 'px' });
    Object.assign(spot.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    const x = inside(r.left + (r.width - w) / 2, w, innerWidth);
    const y = inside(r.top + (r.height - h) / 2, h, innerHeight);
    const [left, top] = r.bottom + 18 + h < innerHeight - 8 ? [x, r.bottom + 18] : r.top - 18 - h > 8 ? [x, r.top - 18 - h]
      : r.right + 18 + w < innerWidth - 8 ? [r.right + 18, y] : r.left - 18 - w > 8 ? [r.left - 18 - w, y] : corner();
    Object.assign(card.style, { left: left + 'px', top: top + 'px' });
  };
  const show = (n) => {
    at = n;
    const step = steps[n];
    card.querySelector('small').textContent = (n + 1) + ' of ' + steps.length;
    card.querySelector('h2').textContent = step.title;
    const words = card.querySelector('.tour-say');
    words.replaceChildren();
    words.scrollTop = 0;
    if (step.example) exampleAnswer(words);
    step.say.forEach((text) => addWords(words, 'p', typeof text === 'function' ? text() : text));
    const footer = card.querySelector('footer');
    const button = (text, look, fn) => {
      const b = footer.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'btn ' + look, textContent: text }));
      b.onclick = fn;
      return b;
    };
    footer.replaceChildren();
    const last = n === steps.length - 1;
    if (last) button('Keep the example', '', () => { keep = true; dialog.close(); });
    if (n) button('Back', '', () => show(n - 1));
    button(last ? (before.objective ? 'Return to draft' : 'Write my own') : 'Next', 'primary', () => (last ? dialog.close() : show(n + 1))).focus();
    place();
  };
  window.addEventListener('resize', place);
  dialog.onclose = () => {
    window.removeEventListener('resize', place);
    dialog.remove();
    write(keep ? { objective: example } : before);
    field.focus();
  };
  document.body.append(dialog);
  dialog.showModal();
  show(0);
}
/** A made-up answer, marked as one, so people see what they get before they spend anything. */
function exampleAnswer(box) {
  const card = box.appendChild(Object.assign(document.createElement('div'), { className: 'tour-example' }));
  const line = (name, words) => { const p = card.appendChild(document.createElement('p')); p.append(Object.assign(document.createElement('b'), { textContent: name }), words); };
  card.append(Object.assign(document.createElement('span'), { textContent: 'Example' }));
  line(say('Do first', 'What to do'), say('Save a copy before every change, and test that you can restore it.', 'Sell at a weekend market for a month before you rent a place.'));
  line('They agree', say('Losing saved work is the biggest risk.', 'Rent is the biggest risk, so start small.'));
  line("They don't agree", say('Whether to back up on every change or once a day.', 'How much money to keep aside: three months of costs, or six.'));
}

${LEAD_JS}
${ORBS_TABLE_JS}
const CHAT_MESSAGE = ${JSON.stringify(CHAT_MESSAGE)};
${CONNECT_JS}
// ---- Ideas: say what you want ideas for, see a few side by side, save the one you like ----
const ideaFolder = () => ({ scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined), session_id: sessionForFolder() });
const castForIdeas = (want, more) => ideaCast({
  want, seats: state.seats, providers: state.providers, catalog: state.catalog, pricing: state.pricing,
  justAsked: more ? state.ideaBoard?.rounds[0].asked : [],
});

/** Says who will be asked, why, and what it costs, while the person is still typing. */
function renderIdeaCast(costEl) {
  const line = document.getElementById('ideaCastLine');
  const want = state.objective.trim();
  const { cast, why } = castForIdeas(want);
  const stuck = !cast.length;
  const forReview = isGuided() && !stuck && !state.ideaProblem && soundsLikeReview(want);
  line.firstElementChild.textContent = state.ideaProblem || (forReview ? 'This sounds like something to check. In a review, members look at it and you get one clear answer. Ideas only gives you suggestions.'
    : stuck || want.length >= 3 ? why : 'Council picks who to ask, and keeps the cost down.');
  line.classList.toggle('problem', Boolean(state.ideaProblem || stuck));
  const button = line.lastElementChild;
  button.textContent = forReview ? 'Ask for a review instead' : 'Choose who is at the table';
  button.onclick = forReview ? () => setAskMode('review') : () => openModelsConfigurator('', { forceOpen: true });
  button.classList.toggle('hidden', !forReview && !stuck && !state.ideaProblem);
  costEl.style.color = 'var(--muted)';
  const cost = cast.some((m) => ['custom', 'cursor', 'openrouter'].includes(m.provider)) ? say('usage or API charges may apply')
    : estimateAskCost({ seats: cast, packetTokens: Math.ceil(want.length / 4), pricing: state.pricing }).label;
  costEl.textContent = 'Only what you type is sent' + (cast.length ? ' · ' + cost : '');
}

function setAskMode(mode) {
  if (state.activity && state.activity !== 'idle') return;
  state.askMode = mode;
  state.tablePlayback = false;
  state.ideaProblem = '';
  if (mode === 'ideas' && !state.ideaBoard) loadIdeaBoard();
  renderAll();
  document.getElementById('northStar').focus();
}

async function loadIdeaBoard() {
  const revision = folderRevision;
  const res = await callMcpTool('council_ideas', { op: 'list', ...ideaFolder() });
  const inbox = res.result?.structuredContent?.inbox;
  if (!inbox || revision !== folderRevision) return;
  state.ideaBoard = inbox.board || null;
  state.ideasList = inbox.ideas || [];
  if (!tabRestoring) renderAll();
}

function getIdeas(more = false) {
  if (state.paused || folderLoading || (state.activity && state.activity !== 'idle')) return;
  const want = more ? state.ideaBoard.want : state.objective.trim();
  const { cast } = castForIdeas(want, more);
  const job = { kind: 'ideas', more, chairs: cast.map((m) => m.chair), members: cast.map(({ chair, model, name }) => ({ chair, model, name })), cameFrom: state.view };
  state.view = 'start';
  return doJob(job, 'council_ideas', { op: 'ask', want, more, seats: state.seats, ...ideaFolder() });
}
function seeIdeas() {
  state.view = 'ideas';
  renderAll();
}
function showIdeas(res, { more, cameFrom, folder }, here) {
  const out = res.result?.structuredContent || {};
  if (!here) {
    const there = folderViews.get(folder);
    if (there && out.inbox) there.ideaBoard = out.inbox.board;
    if (out.inbox) setToast('Your ideas are ready. They are in the Ideas tab of the project you asked from.', ['See ideas', async () => { await selectFolder(folder); seeIdeas(); }]);
    return;
  }
  if (out.inbox) {
    state.ideaBoard = out.inbox.board;
    state.ideasList = out.inbox.ideas;
    if (state.view === 'start') state.view = 'ideas';
    else setToast('Your ideas are ready in the Ideas tab.', ['See ideas', seeIdeas]);
  } else {
    if (out.providers) state.providers = out.providers;
    state.ideaProblem = out.missed?.length
      ? out.missed.map((m) => m.name + ' did not answer: ' + MISSED_BECAUSE[m.fix]).join(' ') + ' Try again, or choose someone else.'
      : res.error || 'That did not work. Try again.';
    if (more && state.view === 'start') { state.view = cameFrom; setToast(state.ideaProblem, ['See members', openHealth]); }
  }
}

/** Puts a question in the box, ready to send. Nothing is sent until the person presses Ask Council. */
function askAbout(question) {
  Object.assign(state, { askMode: 'review', view: 'start', tablePlayback: false, proseMode: false, objective: question, parentRunId: '', parentRunTitle: '', attachDiff: false, workAlong: null, diffManifest: null });
  const field = document.getElementById('northStar');
  field.value = question;
  renderAll();
  field.focus();
}

/** The step after picking an idea: keep it, and have Council help with the first step. */
async function goWithIdea(idea) {
  const want = state.ideaBoard.want;
  const kept = (state.ideasList || []).some((i) => i.id === idea.id) || await saveIdea(idea);
  askAbout('I want to go with this idea: ' + idea.title + '\\n' + idea.idea + '\\n\\nIt is for: ' + want + '\\n\\nWhat should I do first, and what should I look out for?');
  setToast((kept ? 'Idea saved. ' : '') + 'Your next question is in the box, ready to change or ask.');
}

async function saveIdea(idea) {
  const res = await callMcpTool('council_ideas', {
    op: 'capture', id: idea.id, title: idea.title, sourcePassage: 'Ideas for: ' + state.ideaBoard.want,
    rationale: [idea.idea, idea.why && 'Why it could work: ' + idea.why, idea.firstStep && 'First step: ' + idea.firstStep].filter(Boolean).join('\\n'),
    ...ideaFolder(),
  });
  const inbox = res.result?.structuredContent?.inbox;
  if (!inbox) { setToast(res.error || 'Could not save it. Try again.'); return false; }
  state.ideasList = inbox.ideas;
  setToast('Saved to your ideas list.');
  renderAll();
  return true;
}

let ideasShown = '';
function renderIdeas() {
  const view = document.getElementById('viewStart');
  const on = state.askMode === 'ideas';
  if (!standaloneCfg || !view) return;
  view.classList.toggle('ideas-mode', on);
  view.querySelector('.intro h1').textContent = on ? 'What do you want ideas for?' : say('What should we review?');
  const field = document.getElementById('northStar');
  field.placeholder = typeof boxHint === 'function' ? boxHint() : say('Write on the Council Table — ask a question, compare approaches, or describe a decision…');
  document.querySelectorAll('[data-ask-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.askMode === state.askMode));
    b.disabled = Boolean(state.activity && state.activity !== 'idle');
  });
  document.getElementById('ideaCastLine').classList.toggle('hidden', !on || Boolean(state.activity && state.activity !== 'idle'));

  const board = state.ideaBoard;
  const saved = new Set((state.ideasList || []).map((i) => i.id));
  const guided = isGuided();
  const showing = JSON.stringify([board, [...saved], guided]);
  if (!board || showing === ideasShown) return;
  ideasShown = showing;
  document.getElementById('ideasFor').textContent = '“' + board.want + '”';
  document.getElementById('ideasFor').title = board.want;
  const next = document.getElementById('ideasNext');
  const forReview = soundsLikeReview(board.want);
  next.classList.toggle('hidden', !guided);
  next.firstElementChild.textContent = forReview ? 'You asked for something to be checked. A review does that: members look at it and give you one clear answer.'
    : 'Council can help with the first step of the one you like best.';
  next.lastElementChild.classList.toggle('hidden', !forReview);
  document.getElementById('ideasMissed').textContent = board.rounds[0].missed.map((m) => m.name + ' did not answer: ' + MISSED_BECAUSE[m.fix]).join(' ');
  const el = (tag, text, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const pages = document.getElementById('ideaPages');
  const focused = document.activeElement?.closest?.('.idea-card')?.dataset.id;
  pages.replaceChildren(...board.rounds.map((round) => {
    const row = el('div', '', 'idea-row');
    row.append(...round.ideas.map((idea) => {
      const kept = saved.has(idea.id);
      const card = el('article', '', 'idea-card' + (kept ? ' saved' : ''));
      card.dataset.id = idea.id;
      const by = el('div', '', 'by');
      by.append(el('b', idea.tag), el('span', idea.by));
      card.append(by, el('h3', idea.title), el('p', idea.idea));
      [['Why it could work', idea.why], ['First step', idea.firstStep]].forEach(([label, text]) => {
        if (!text) return;
        const p = el('p', '');
        p.append(el('small', label), text);
        card.append(p);
      });
      const pick = el('div', '', 'pick');
      const keep = el('button', kept ? 'Saved ✓' : say('Save this idea', 'Save for later'), 'btn' + (kept ? '' : say(' primary', ' ghost')));
      keep.type = 'button';
      keep.setAttribute('aria-disabled', String(kept));
      keep.onclick = async () => { if (saved.has(idea.id)) return; keep.disabled = true; await saveIdea(idea); keep.disabled = false; };
      if (guided) {
        const go = el('button', 'Go with this one →', 'btn primary');
        go.type = 'button';
        go.onclick = async () => { go.disabled = true; await goWithIdea(idea); go.disabled = false; };
        pick.append(go);
      }
      pick.append(keep);
      card.append(pick);
      return card;
    }));
    return row;
  }));
  if (focused) pages.querySelector('[data-id="' + focused + '"] .btn')?.focus();
}

if (standaloneCfg) {
  document.getElementById('askModes').classList.remove('hidden');
  document.querySelectorAll('[data-ask-mode]').forEach((b) => { b.onclick = () => setAskMode(b.dataset.askMode); });
  document.querySelector('#ideasNext .btn').onclick = () => askAbout(state.ideaBoard.want);
  document.getElementById('moreIdeasBtn').onclick = () => getIdeas(true);
  document.getElementById('savedIdeasBtn').onclick = () => {
    state.shiplistTab = 'ideas';
    state.view = 'shiplist';
    renderAll();
    loadShiplistAndIdeas();
  };
}

async function loadShiplistAndIdeas() {
  if (!mcpHostReady) return;
  const repoArgs = { scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined) };
  const [sRes, iRes] = await Promise.all([
    callMcpTool('council_shiplist', { op: 'list', ...repoArgs }),
    callMcpTool('council_ideas', { op: 'list', ...repoArgs }),
  ]);
  if (sRes.ok && sRes.result?.structuredContent?.shiplist) {
    state.shiplistItems = sRes.result.structuredContent.shiplist.items || [];
  }
  if (iRes.ok && iRes.result?.structuredContent?.inbox) {
    state.ideasList = iRes.result.structuredContent.inbox.ideas || [];
  }
  renderShiplistView();
}

function renderShiplistView() {
  const wrap = document.getElementById('shiplistContent');
  if (!wrap) return;
  const isIdeas = state.shiplistTab === 'ideas';
  document.getElementById('tabShiplistBtn')?.classList.toggle('active', !isIdeas);
  document.getElementById('tabIdeasBtn')?.classList.toggle('active', isIdeas);
  const addBtn = document.getElementById('addShiplistToggleBtn');
  if (addBtn) addBtn.textContent = isIdeas ? say('+ Capture idea') : say('+ Add objective');

  const wwwEl = document.getElementById('whereWereWeCard');
  if (wwwEl) {
    const w = state.whereWereWeSummary;
    wwwEl.classList.toggle('hidden', !w);
    if (w) {
      wwwEl.innerHTML = '';
      const k = document.createElement('div');
      k.className = 'kicker';
      k.textContent = say('Where were we? (' + (w.branch || 'workspace') + ')', 'Where were we?');
      const obj = document.createElement('div');
      obj.style.cssText = 'font-weight:600;margin-bottom:6px;';
      obj.textContent = w.objective || say('No active objective yet');
      const next = document.createElement('div');
      next.className = 'sub';
      next.textContent = say('Next action: ', 'What to do next: ') + say(w.nextAction || 'Pick an objective') + (w.changesSinceLeaving?.length ? say(' · Changes: ', ' · What changed: ') + w.changesSinceLeaving.join('; ') : '');
      wwwEl.append(k, obj, next);
    }
  }

  wrap.innerHTML = '';
  const repoArgs = { scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined) };
  if (!isIdeas) {
    const items = Array.isArray(state.shiplistItems) ? state.shiplistItems : [];
    if (items.length === 0) {
      const e = document.createElement('div');
      e.className = 'sub';
      e.textContent = say('No shiplist objectives saved for this workspace yet. Click "+ Add objective" to start one.');
      wrap.appendChild(e);
      return;
    }
    items.forEach((it) => {
      const card = document.createElement('div');
      card.className = 'prompt-card';
      const head = document.createElement('div');
      head.className = 'prompt-card-head';
      const st = document.createElement('strong');
      st.textContent = it.title;
      const stageTag = document.createElement('span');
      stageTag.className = 'prompt-tag';
      stageTag.textContent = say(String(it.stage || 'observed').toUpperCase(), { observed: 'Noticed', proposed: 'To do', authorized: 'Approved', performed: 'Done, not checked', verified: 'Done and checked' }[String(it.stage || 'observed').toLowerCase()] || String(it.stage).replace(/_/g, ' '));
      head.append(st, stageTag);
      const body = document.createElement('div');
      body.className = 'prompt-card-body';
      body.textContent = it.originalIntent + (it.evidence?.length ? say(' — Evidence: ', ' How we know: ') + it.evidence.join('; ') : '');
      card.append(head, body);
      wrap.appendChild(card);
    });
  } else {
    const ideas = Array.isArray(state.ideasList) ? state.ideasList : [];
    if (ideas.length === 0) {
      const e = document.createElement('div');
      e.className = 'sub';
      e.textContent = say('Ideas Inbox is empty. Capture tangents here without losing focus on your main objective.');
      wrap.appendChild(e);
      return;
    }
    ideas.forEach((idea) => {
      const card = document.createElement('div');
      card.className = 'prompt-card';
      const head = document.createElement('div');
      head.className = 'prompt-card-head';
      const st = document.createElement('strong');
      st.textContent = idea.title;
      const statusTag = document.createElement('span');
      statusTag.className = 'prompt-tag';
      statusTag.textContent = say(idea.status || 'open', { open: 'New', explored: 'Looking into it', promoted: 'Now a goal', combined: 'Joined with another', deferred: 'Later', dismissed: 'Put aside' }[idea.status || 'open'] || idea.status);
      head.append(st, statusTag);
      const body = document.createElement('div');
      body.className = 'prompt-card-body';
      body.textContent = idea.rationale || idea.sourcePassage || '';
      const acts = document.createElement('div');
      acts.className = 'prompt-card-actions';
      ['explore', 'promote', 'defer', 'dismiss', 'restore'].forEach((act) => {
        if (act === 'restore' && idea.status === 'open') return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ghost';
        b.style.cssText = 'padding:3px 8px;font-size:11.5px;';
        b.textContent = say(act[0].toUpperCase() + act.slice(1), { explore: 'Look into it', promote: 'Make it a goal', defer: 'Later', dismiss: 'Not for me', restore: 'Bring back' }[act]);
        b.onclick = async () => {
          const res = await callMcpTool('council_ideas', { op: 'update', ideaId: idea.id, action: act, ...repoArgs });
          if (res.ok && res.result?.structuredContent?.inbox) {
            state.ideasList = res.result.structuredContent.inbox.ideas || [];
            renderShiplistView();
            setToast(say('Idea marked "' + act + '".', { explore: 'Marked as something to look into.', promote: 'It is one of your goals now.', defer: 'Kept for later.', dismiss: 'Put aside. You can bring it back.', restore: 'It is back on your list.' }[act]));
          }
        };
        acts.appendChild(b);
      });
      card.append(head, body, acts);
      wrap.appendChild(card);
    });
  }
}

document.getElementById('railShiplistBtn')?.addEventListener('click', () => {
  toggleRail(false);
  state.proseMode = false;
  state.view = 'shiplist';
  renderAll();
  loadShiplistAndIdeas();
});
document.getElementById('shiplistBackBtn')?.addEventListener('click', () => { state.view = 'start'; renderAll(); });
document.getElementById('tabShiplistBtn')?.addEventListener('click', () => { state.shiplistTab = 'shiplist'; renderShiplistView(); });
document.getElementById('tabIdeasBtn')?.addEventListener('click', () => { state.shiplistTab = 'ideas'; renderShiplistView(); });
document.getElementById('addShiplistToggleBtn')?.addEventListener('click', () => {
  document.getElementById('addShiplistForm')?.classList.toggle('hidden');
  document.getElementById('shipItemTitleInput')?.focus();
});
document.getElementById('cancelShipItemBtn')?.addEventListener('click', () => {
  document.getElementById('addShiplistForm')?.classList.add('hidden');
});
document.getElementById('submitShipItemBtn')?.addEventListener('click', async () => {
  const title = document.getElementById('shipItemTitleInput')?.value?.trim() || '';
  const detail = document.getElementById('shipItemDetailInput')?.value?.trim() || '';
  if (!title) { setToast('Enter a title first.'); return; }
  const repoArgs = { scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined) };
  if (state.shiplistTab === 'ideas') {
    const res = await callMcpTool('council_ideas', { op: 'capture', title, rationale: detail, ...repoArgs });
    if (res.ok && res.result?.structuredContent?.inbox) {
      state.ideasList = res.result.structuredContent.inbox.ideas || [];
      setToast('Captured idea quietly in Inbox.');
    }
  } else {
    const res = await callMcpTool('council_shiplist', { op: 'upsert', title, originalIntent: detail || title, stage: 'proposed', ...repoArgs });
    if (res.ok && res.result?.structuredContent?.shiplist) {
      state.shiplistItems = res.result.structuredContent.shiplist.items || [];
      setToast('Saved objective to Shiplist.');
    }
  }
  document.getElementById('shipItemTitleInput').value = '';
  document.getElementById('shipItemDetailInput').value = '';
  document.getElementById('addShiplistForm')?.classList.add('hidden');
  renderShiplistView();
});
document.getElementById('whereWereWeBtn')?.addEventListener('click', async () => {
  const repoArgs = { scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined), session_id: sessionForFolder() };
  const res = await callMcpTool('council_where_were_we', repoArgs);
  if (res.ok && res.result?.structuredContent) {
    state.whereWereWeSummary = res.result.structuredContent;
    renderShiplistView();
    setToast('Restored workspace summary.');
  }
});

document.getElementById('mobAskBtn')?.addEventListener('click', () => {
  state.proseMode = false;
  state.view = 'start';
  renderAll();
});
document.getElementById('mobReviewBtn')?.addEventListener('click', () => {
  if (!state.review) { setToast('No review open yet.'); return; }
  state.proseMode = false;
  state.view = 'review';
  state.unreadReview = false;
  renderAll();
});
document.getElementById('mobIdeaBtn')?.addEventListener('click', () => {
  state.proseMode = false;
  state.view = 'shiplist';
  state.shiplistTab = 'ideas';
  renderAll();
  loadShiplistAndIdeas();
  document.getElementById('addShiplistForm')?.classList.remove('hidden');
  document.getElementById('shipItemTitleInput')?.focus();
});

document.getElementById('reconveneBtn')?.addEventListener('click', async () => {
  if (!state.review?.runId || !mcpHostReady) return;
  const prevRes = await callMcpTool('council_reconvene', { op: 'preview', run_id: state.review.runId });
  if (!prevRes.ok || !prevRes.result?.structuredContent) {
    setToast(prevRes.error || 'Could not prepare the second round.');
    return;
  }
  const p = prevRes.result.structuredContent;
  if (!p.eligible) {
    setToast(p.reason || 'A second round is not possible here.');
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check';
  const h = document.createElement('h3');
  h.style.margin = '0 0 8px';
  h.textContent = 'Ask for a second round?';
  const meta = document.createElement('p');
  meta.className = 'sub';
  const goesTo = p.recipients || [];
  meta.textContent = say('Sent to: ' + goesTo.map((x) => x.provider + (x.model ? ' (' + x.model + ')' : '')).join(', ') + ' · Estimated cost: ' + sayCost(p.estimate),
    'Goes to ' + goesTo.map((x) => memberName({ seat: x.provider })).join(' and ') + '. ' + 'Cost: ' + sayCost(p.estimate) + '.');
  const disc = document.createElement('p');
  disc.style.cssText = 'font-size:12px;padding:8px 10px;border-radius:8px;background:var(--side);border:1px solid var(--line);';
  disc.textContent = "Members see each other's points, without names, and keep or change their answer. Agreeing now counts for less than it did the first time, because they have seen each other's points. The exact text they get is below.";
  const pre = document.createElement('pre');
  pre.style.cssText = 'margin:0 0 12px;padding:10px;border-radius:8px;background:var(--side);border:1px solid var(--line);font-size:11.5px;white-space:pre-wrap;max-height:180px;overflow:auto;';
  pre.textContent = [p.anonymizedBrief, 'EACH MEMBER IS ALSO TOLD WHICH POSITION WAS ITS OWN:', ...(p.reminders || []).map((r) => '- ' + r.name + ' was ' + r.label + (r.said ? ': "' + r.said + '"' : ''))].filter(Boolean).join('\\n');
  const footer = document.createElement('footer');
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn ghost';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => dialog.close();
  const runBtn = document.createElement('button');
  runBtn.className = 'btn primary';
  runBtn.textContent = 'Approve & ask them again';
  runBtn.onclick = () => {
    dialog.close();
    return doJob({ kind: 'round2' }, 'council_reconvene', { op: 'run', run_id: state.review.runId, approved: true });
  };
  footer.append(cancelBtn, runBtn);
  dialog.append(h, meta, disc, pre, footer);
  pageArea(pre);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
});

document.getElementById('starReviewBtn')?.addEventListener('click', async () => {
  if (!state.review?.runId) return;
  const res = await callMcpTool('council_journal', { op: 'star', run_id: state.review.runId });
  if (res.ok && res.result?.structuredContent?.meta) {
    state.journalMeta = res.result.structuredContent.meta;
    renderAll();
    setToast(res.result.structuredContent.starred ? 'Starred review in Journal.' : 'Removed star.');
  }
});

document.getElementById('exportReviewBtn')?.addEventListener('click', () => {
  if (!state.review?.runId) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check';
  let format = 'markdown';
  let detail = state.detailLevel === 'technical' ? 'detailed' : 'short';
  const h = document.createElement('h3');
  h.style.margin = '0 0 8px';
  h.textContent = say('Export Review');
  const fmtSel = document.createElement('select');
  fmtSel.style.cssText = 'width:100%;margin-bottom:8px;';
  [['markdown', say('Markdown (.md)')], ['html', say('HTML / Printable PDF (.html)')], ['json', say('JSON (.json)')]].forEach(([v, l]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = l; fmtSel.appendChild(o);
  });
  fmtSel.onchange = () => { format = fmtSel.value; };
  const detSel = document.createElement('select');
  detSel.style.cssText = 'width:100%;margin-bottom:12px;';
  [['short', say('Short (Guided brief)')], ['detailed', say('Detailed (Developer evidence)')]].forEach(([v, l]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = l; if (v === detail) o.selected = true; detSel.appendChild(o);
  });
  detSel.onchange = () => { detail = detSel.value; };
  const footer = document.createElement('footer');
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn ghost';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => dialog.close();
  const printBtn = document.createElement('button');
  printBtn.className = 'btn';
  printBtn.textContent = say('Print / PDF');
  printBtn.onclick = () => { dialog.close(); window.print(); };
  const dlBtn = document.createElement('button');
  dlBtn.className = 'btn primary';
  dlBtn.textContent = say('Download');
  dlBtn.onclick = async () => {
    const res = await callMcpTool('council_journal', { op: 'export', run_id: state.review.runId, format, detail });
    if (res.ok && res.result?.structuredContent) {
      const exp = res.result.structuredContent;
      const blob = new Blob([exp.content], { type: exp.mimeType || 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = exp.filename || 'council-export.md';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      setToast(say('Exported ' + exp.filename + (exp.redactedSecretCount ? ' (redacted ' + exp.redactedSecretCount + ' secret)' : '') + '.', 'Saved as ' + exp.filename + '.' + (exp.redactedSecretCount ? ' Passwords and keys were taken out.' : '')));
    } else {
      setToast(say(res.error || 'Could not export review.', PLAIN_WORDS['Could not export review.']));
    }
    dialog.close();
  };
  footer.append(cancelBtn, printBtn, dlBtn);
  dialog.append(h, fmtSel, detSel, footer);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
});

let railSearchTimer = null;
let railSearchSeq = 0;
document.getElementById('railSearchInput')?.addEventListener('input', (e) => {
  const val = String(e.target.value || '');
  state.searchQuery = val.trim();
  clearTimeout(railSearchTimer);
  if (!state.searchQuery) {
    state.searchMatches = null;
    state.activeSearchMatch = null;
    renderRailAndRecent();
    renderReviewMatchCallout(state.review);
    return;
  }
  const seq = ++railSearchSeq;
  railSearchTimer = setTimeout(async () => {
    if (mcpHostReady) {
      const res = await callMcpTool('council_search_runs', { query: state.searchQuery, limit: 20 });
      if (seq !== railSearchSeq) return;
      if (res.ok && res.result?.structuredContent) {
        state.vibeSteering = '';
        state.attachedImages = [];
        if (typeof renderContextAttachments === 'function') renderContextAttachments();
        state.searchMatches = res.result.structuredContent.matches || [];
        renderRailAndRecent();
        return;
      }
    }
    const ql = state.searchQuery.toLowerCase();
    state.searchMatches = (state.recentRuns || [])
      .filter((r) => [r.title, r.question, r.doFirst, r.repoName].join(' ').toLowerCase().includes(ql))
      .map((r) => ({ ...r, snippets: [{ section: 'Summary', text: r.doFirst || r.question || r.title }] }));
    renderRailAndRecent();
  }, 140);
});

// Keyboard shortcuts (obey exact same disabled/paused guards as buttons!)
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    toggleRail(true);
    const inp = document.getElementById('railSearchInput');
    if (inp) { inp.focus(); inp.select(); }
    return;
  }
  if (e.key === 'Escape') {
    toggleRail(false);
    toggleShortcutsModal(false);
    closeOpenPanels(null);
    const panel = document.getElementById('advancedPanel');
    if (panel && panel.open) {
      panel.open = false;
      document.getElementById('modeBadge')?.setAttribute('aria-expanded', 'false');
      syncPulseGridVisibility();
    }
  }
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') {
    e.preventDefault();
    toggleShortcutsModal();
  }
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    state.askMode = 'review';
    state.proseMode = false;
    state.parentRunId = '';
    state.parentRunTitle = '';
    state.activeGoalId = '';
    state.chamberReady = false;
    state.chat = null;
    state.view = 'start';
    renderAll();
    document.getElementById('northStar').focus();
  }
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'p') {
    e.preventDefault();
    toggleCouncilPaused(!state.paused);
  }
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'r') {
    e.preventDefault();
    restartCouncilPanel();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && state.view === 'start' && !state.paused) {
    const askBtn = document.getElementById('copyPrompt');
    if (askBtn && !askBtn.disabled) {
      e.preventDefault();
      askBtn.click();
    }
  }
});

function applyStructuredPayload(payload, { autoSwitchView = false } = {}) {
  if (!payload || typeof payload !== 'object' || payload.unchanged) return;
  const prevRunId = state.review?.runId || '';
  const prevDirBody = state.directive?.directive_body || '';
  const prevVerCount = (state.verification?.requirements || []).length;

  if (typeof payload.liveRev === 'number') state.liveRev = payload.liveRev;
  if (payload.activity !== undefined) state.activity = payload.activity;
  if (payload.activityMessage !== undefined) state.activityMessage = payload.activityMessage;
  if (payload.liveProgress !== undefined) state.liveProgress = payload.liveProgress;
  if (payload.scope) state.scope = payload.scope;
  if (payload.repoPath !== undefined) state.repoPath = payload.repoPath;
  if (payload.repoName) state.repoName = payload.repoName;
  if (payload.branch) state.branch = payload.branch;
  if (payload.taskId !== undefined) state.taskId = payload.taskId;
  if (payload.workstreamId !== undefined) state.workstreamId = payload.workstreamId;
  if (payload.trackingMode !== undefined) state.trackingMode = payload.trackingMode;
  if (payload.worktreePath !== undefined) state.worktreePath = payload.worktreePath;
  if (payload.branchStatus !== undefined) state.branchStatus = payload.branchStatus;
  if (Array.isArray(payload.childRepos)) state.childRepos = payload.childRepos;
  if (typeof payload.ambiguousOwnership === 'boolean') state.ambiguousOwnership = payload.ambiguousOwnership;
  if (Array.isArray(payload.knownWorkspaces)) state.knownWorkspaces = payload.knownWorkspaces;
  if (Array.isArray(payload.recentRuns)) state.recentRuns = payload.recentRuns;
  if (payload.left) state.left = payload.left;
  if (payload.chat) state.chat = payload.chat;
  if (payload.providers && Object.keys(payload.providers).length) state.providers = payload.providers;
  if (payload.usage) state.usage = payload.usage;
  if (payload.usageOneLiner) {
    state.usageOneLiner = payload.usageOneLiner;
    wordSpending();
  }
  if (typeof payload.objective === 'string' && payload.objective) state.savedObjective = payload.objective;
  if (typeof payload.paused === 'boolean') state.paused = payload.paused;
  if (payload.detailLevel === 'plain' || payload.detailLevel === 'technical') state.detailLevel = payload.detailLevel;
  if (payload.layoutMode === 'inline' || payload.layoutMode === 'sidebar' || payload.layoutMode === 'fullscreen') state.layoutMode = payload.layoutMode;
  if (payload.hostIde) state.hostIde = payload.hostIde;
  if (Array.isArray(payload.seats) && payload.seats.length > 0) state.seats = payload.seats;
  if (typeof payload.quorum === 'number') state.quorum = payload.quorum;
  if (Array.isArray(payload.boundaries)) state.boundaries = payload.boundaries;
  if (Array.isArray(payload.driftAlerts)) state.driftAlerts = payload.driftAlerts;

  if (payload.review) {
    const isNewReview = payload.review.runId && payload.review.runId !== prevRunId;
    state.review = payload.review;
    if (isNewReview && state.view !== 'review') state.unreadReview = true;
  }
  if (payload.directive) {
    const isNewDir = payload.directive.directive_body && payload.directive.directive_body !== prevDirBody;
    state.directive = payload.directive;
    if (isNewDir && state.view !== 'direct') state.unreadDirect = true;
  }
  if (payload.verification) {
    const isNewVer = (payload.verification.requirements || []).length !== prevVerCount;
    state.verification = payload.verification;
    if (isNewVer && state.view !== 'ship') state.unreadShip = true;
  }
  if (typeof payload.proseMarkdown === 'string') state.proseMarkdown = payload.proseMarkdown;
  if (payload.lastActiveSession !== undefined) state.lastActiveSession = payload.lastActiveSession;

  if (autoSwitchView && payload.view) {
    state.view = payload.view;
    if (state.view === 'review') state.unreadReview = false;
    if (state.view === 'direct') state.unreadDirect = false;
    if (state.view === 'ship') state.unreadShip = false;
  }
  renderAll();
}

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.id && pendingRpc.has(msg.id)) {
    const cb = pendingRpc.get(msg.id);
    pendingRpc.delete(msg.id);
    cb({ ok: !msg.error, result: msg.result, error: msg.error });
    return;
  }
  if (msg.method === 'ui/notifications/tool-input') {
    mcpHostReady = true;
    const args = msg.params?.arguments || {};
    if (args.question || args.diff_mode || args.run_id) {
      state.activity = 'reviewing';
      state.activityMessage = say('Council is reviewing…');
      renderAll();
    }
    return;
  }
  if (msg.method === 'ui/notifications/tool-result') {
    mcpHostReady = true;
    const payload = msg.params?.structuredContent || msg.params;
    applyStructuredPayload(payload, { autoSwitchView: true });
    if (state.surface === 'companion' && state.review && !state.calmMode) {
      state.tablePlayback = true;
      state.playbackStep = 0;
      state.view = 'start';
      renderAll();
    }
    return;
  }
  const payload = msg.structuredContent;
  applyStructuredPayload(payload);
});

// Adaptive real-time live sync loop (600ms while reviewing so rings settle live; 2s when idle)
let pollInFlight = false;
async function pollLiveLoop() {
  if (mcpHostReady && !pollInFlight && !document.hidden && (!standaloneCfg || ['reviewing','synthesizing'].includes(state.activity))) {
    const revision = folderRevision;
    pollInFlight = true;
    try {
      const res = await callMcpTool('council_live_state', {
        since_rev: state.liveRev,
        ...(standaloneCfg ? {progress_only:true,session_id:sessionForFolder()} : {}),
        repo_path: state.scope === 'general' ? undefined : state.repoPath || undefined,
      });
      if (res.ok && res.result?.structuredContent && !res.result.structuredContent.unchanged) {
        const next = res.result.structuredContent;
        if (!standaloneCfg) applyStructuredPayload(next);
        else if (revision === folderRevision && ['reviewing','synthesizing'].includes(state.activity)
          && ['reviewing','synthesizing'].includes(next.activity)) applyStructuredPayload(next);
      }
    } finally {
      pollInFlight = false;
    }
  }
  const active = state.activity === 'reviewing' || state.activity === 'synthesizing';
  setTimeout(pollLiveLoop, active ? 600 : 2000);
}
setTimeout(pollLiveLoop, 1500);

function renderLateReviewNotice() {
  const bar = document.getElementById('lateReviewNotice');
  if (!bar) return;
  const late = state.lateReview;
  const hide = !late || !late.runId || (state.view === 'review' && state.review?.runId === late.runId);
  bar.classList.toggle('hidden', hide);
  if (hide) return;
  const txt = document.getElementById('lateReviewText');
  if (txt) {
    txt.textContent = say('Review finished' + (late.repoName ? ' for ' + late.repoName : '') + '.', 'Your answer is ready' + (late.repoName && late.repoName !== 'General' ? ' for ' + late.repoName : '') + '.');
  }
}

document.getElementById('openLateReviewBtn')?.addEventListener('click', () => state.lateReview && openLate(state.lateReview));
function openLate(late) {
  if (state.lateReview?.runId === late.runId) state.lateReview = null;
  if (standaloneCfg && late.folder && late.folder !== currentFolder()) {
    selectFolder(late.repoPath || late.folder, late.runId);
    return;
  }
  if (late.review) {
    state.review = late.review;
    state.unreadReview = false;
    state.chamberReady = false;
    state.proseMode = false;
    state.view = 'review';
    renderAll();
  } else if (late.runId) {
    openHistoricalRun(late.runId);
  }
}

document.getElementById('dismissLateReviewBtn')?.addEventListener('click', () => {
  state.lateReview = null;
  renderLateReviewNotice();
});

let tabRestoring = Boolean(standaloneCfg);
// A page on its way out drops its open requests. That must not look like an answer.
let leavingPage = false;
window.addEventListener('pagehide', () => { persistTabState(); leavingPage = true; });
window.addEventListener('pageshow', () => { leavingPage = false; });
function persistTabState() {
  if (!standaloneCfg || folderLoading || tabRestoring || leavingPage) return;
  const persistableViews = ['start', 'review', 'ideas', 'direct', 'ship', 'prompts', 'shiplist', 'needed', 'idea'];
  try {
    sessionStorage.setItem('council-tab-state', JSON.stringify({
      scope: state.scope,
      repoPath: state.scope === 'general' ? '' : state.repoPath,
      folder: currentFolder(),
      runId: state.review?.runId || '',
      view: persistableViews.includes(state.view) ? state.view : 'start',
      directive: state.view === 'direct' && state.directive ? state.directive : null,
      objective: state.objective || '',
      parentRunId: state.parentRunId || '',
      parentRunTitle: state.parentRunTitle || '',
      activeGoalId: state.activeGoalId || '',
      ideaOpen: state.view === 'idea' ? state.ideaOpen : '',
      askMode: state.askMode,
      chatId: state.chat?.id || '',
      waiting: [...waiting],
    }));
  } catch {}
}

async function restoreTabState() {
  try {
    if (!standaloneCfg || !mcpHostReady) return;
    let saved = null;
    try {
      const raw = sessionStorage.getItem('council-tab-state');
      if (raw) saved = JSON.parse(raw);
    } catch {}
    if (!saved || typeof saved !== 'object') return;
    for (const [ticket, job] of Array.isArray(saved.waiting) ? saved.waiting : []) if (JOBS[job?.kind]) waiting.set(ticket, job);
    const targetScope = saved.scope === 'general' ? 'general' : 'repo';
    const targetRepo = targetScope === 'general' ? '__general__' : (saved.repoPath || '');
    if (!targetRepo) return;
    const targetFolder = folderKey(targetRepo);
    // What you were doing shows at once. The rest follows when Council has looked at the project.
    const mine = { objective: String(saved.objective || ''), askMode: saved.askMode === 'ideas' ? 'ideas' : 'review' };
    const already = targetFolder === currentFolder();
    if (already) {
      Object.assign(state, mine);
      const box = document.getElementById('northStar');
      if (box) box.value = state.objective;
      renderAll();
      for (const job of waiting.values()) showJob(job);
    }
    const res = await callMcpTool('council_workspace_view', {
      scope: targetScope,
      repo_path: targetScope === 'general' ? undefined : targetRepo,
      run_id: saved.runId || undefined,
      session_id: sessionForFolder(targetFolder),
    });
    if (!res.ok || !res.result?.structuredContent) return;
    const data = res.result.structuredContent;
    if (already) Object.assign(mine, { objective: state.objective, askMode: state.askMode }); // typed or chosen since
    Object.assign(state, data, mine);
    state.parentRunId = saved.parentRunId || '';
    state.parentRunTitle = saved.parentRunTitle || '';
    state.activeGoalId = saved.activeGoalId || '';
    state.ideaOpen = saved.ideaOpen || '';
    if (state.askMode === 'ideas' || saved.view === 'ideas') await loadIdeaBoard();
    if (saved.chatId && !state.chat) await openChat(saved.chatId, true);
    if (saved.view === 'direct' && (data.directive || saved.directive)) {
      state.directive = data.directive || saved.directive;
      state.view = 'direct';
    } else if (saved.view === 'review' && data.review) {
      state.view = 'review';
    } else if (saved.view === 'ship' && data.verification) {
      state.view = 'ship';
    } else if (saved.view === 'prompts' || saved.view === 'shiplist' || saved.view === 'needed' || (saved.view === 'idea' && state.ideaOpen) || (saved.view === 'ideas' && state.ideaBoard)) {
      state.view = saved.view;
    } else {
      state.view = 'start';
    }
    const field = document.getElementById('northStar');
    if (field) field.value = state.objective;
  } finally {
    tabRestoring = false;
    renderAll();
    refreshWork();
    for (const [ticket, job] of [...waiting]) followJob(ticket, job, callMcpTool('council_collect', {}, ticket));
  }
}

function truncateWordsUi(text, max) {
  const s = String(text || '').replace(/\\s+/g, ' ').trim();
  if (!s || s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  const clean = (lastSpace > Math.floor(max * 0.5) ? cut.slice(0, lastSpace) : cut).replace(/[,;:\\-–—]+$/, '').trim();
  return clean + '…';
}

function getWorkspaceChronicleRuns() {
  const all = Array.isArray(state.recentRuns) ? state.recentRuns : [];
  const curWs = state.scope === 'general' ? '__general__' : folderKey(state.repoPath || '');
  const matched = all.filter((r) => {
    const rWs = r.workspacePath === '__general__' ? '__general__' : folderKey(r.workspacePath || '');
    return curWs ? rWs === curWs : true;
  });
  return (matched.length ? matched : all).slice(0, 4);
}

function renderSessionBrief() {
  const bar = document.getElementById('sessionBriefBar');
  const countEl = document.getElementById('sessionBriefCount');
  const runs = getWorkspaceChronicleRuns();
  const latest = runs[0] || null;
  if (countEl) countEl.textContent = String((state.recentRuns || []).length); // as many as the list under it shows
  if (bar) bar.classList.toggle('hidden', state.surface === 'companion');

  const metaEl = document.getElementById('sessionBriefMeta');
  if (metaEl) {
    const wsLabel = state.scope === 'general' ? say('General') : (state.repoName || say('this workspace', 'this project'));
    metaEl.textContent = runs.length
      ? say(runs.length + (runs.length === 1 ? ' milestone in ' : ' milestones in ') + wsLabel, runs.length + (runs.length === 1 ? ' question' : ' questions') + (state.scope === 'general' ? '' : ' in ' + wsLabel))
      : say('No reviews yet in ' + wsLabel, 'Nothing here yet');
  }

  const listEl = document.getElementById('sessionChronicleList');
  if (listEl) {
    listEl.innerHTML = '';
    if (!runs.length) {
      const empty = document.createElement('div');
      empty.className = 'sub';
      empty.textContent = say('Run your first review and your session chronology will appear here.');
      listEl.appendChild(empty);
    } else {
      const chrono = [...runs].reverse();
      chrono.forEach((item, idx) => {
        const isLatest = idx === chrono.length - 1;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'session-chronicle-item' + (isLatest ? ' latest' : '');
        const dot = document.createElement('span');
        dot.className = 'session-chronicle-dot';
        const txt = document.createElement('span');
        const headline = String(item.doFirst || item.summary || item.question || say('Saved review', 'A question you asked')).trim();
        const shortLine = truncateWordsUi(headline, 140);
        txt.textContent = (isLatest ? 'Latest: ' : '') + shortLine;
        btn.append(dot, txt);
        btn.onclick = () => {
          closeSessionBriefDialog();
          openHistoricalRun(item.runId);
        };
        listEl.appendChild(btn);
      });
    }
  }

  const recEl = document.getElementById('sessionBriefRec');
  if (recEl) {
    recEl.innerHTML = '';
    const strong = document.createElement('strong');
    strong.textContent = latest ? 'Where you left off: ' : 'Ready to start: ';
    const nextHint = latest
      ? String(latest.doFirst || latest.question || say('Open the latest review to continue.')).trim()
      : say('Ask a question on the Council Table to begin tracking milestones.');
    recEl.append(strong, document.createTextNode(truncateWordsUi(nextHint, 220)));
  }
}

function openSessionBriefDialog() {
  renderSessionBrief();
  const dlg = document.getElementById('sessionBriefCard');
  if (!dlg) return;
  if (typeof closeRail === 'function') closeRail();
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeSessionBriefDialog() {
  const dlg = document.getElementById('sessionBriefCard');
  if (!dlg) return;
  if (typeof dlg.close === 'function' && dlg.open) dlg.close();
  else dlg.removeAttribute('open');
}

document.getElementById('sessionBriefBar')?.addEventListener('click', openSessionBriefDialog);
document.getElementById('closeSessionBriefBtn')?.addEventListener('click', closeSessionBriefDialog);
document.getElementById('sessionBriefCard')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeSessionBriefDialog();
});

document.getElementById('sessionContinueBtn')?.addEventListener('click', () => {
  const latest = getWorkspaceChronicleRuns()[0];
  closeSessionBriefDialog();
  if (latest?.runId) openHistoricalRun(latest.runId);
});

document.getElementById('sessionAuditBtn')?.addEventListener('click', () => {
  const runs = getWorkspaceChronicleRuns();
  closeSessionBriefDialog();
  if (!runs.length) return;
  const chrono = [...runs].reverse().map((r, i) => (i + 1) + '. ' + String(r.doFirst || r.question || r.runId).slice(0, 160)).join('\\n');
  const prompt = say('Review our session chronology below as an independent Chief of Staff. Summarize what is actually completed, flag any loose ends or drift, and recommend the single highest-value next move:', 'Here is what I have done so far. What is really finished, what did I leave open, and what is the one best thing to do next?') + '\\n\\n' + chrono;
  state.tablePlayback = false;
  state.askMode = 'review';
  state.view = 'start';
  state.objective = prompt;
  const ns = document.getElementById('northStar');
  if (ns) { ns.value = prompt; ns.focus(); }
  if (typeof syncPrompt === 'function') syncPrompt();
  if (typeof renderAskCost === 'function') renderAskCost();
  renderAll();
});

document.getElementById('sessionWrapUpBtn')?.addEventListener('click', () => {
  closeSessionBriefDialog();
  state.activeGoalId = '';
  state.parentRunId = '';
  state.parentRunTitle = '';
  state.objective = '';
  state.tablePlayback = false;
  state.askMode = 'review';
  state.view = 'start';
  const ns = document.getElementById('northStar');
  if (ns) { ns.value = ''; ns.focus(); }
  if (typeof syncPrompt === 'function') syncPrompt();
  renderAll();
  setToast('Previous work stays saved in Session Chronicle — ready for a fresh topic.');
});

function renderFirstRunBanner() {
  const banner = document.getElementById('firstRunBanner');
  if (!banner) return;
  let dismissed = false;
  try { dismissed = localStorage.getItem('council_guide_dismissed') === '1'; } catch {}
  const hasHistory = Array.isArray(state.recentRuns) && state.recentRuns.length > 0;
  const shouldShow =
    !dismissed &&
    !hasHistory &&
    !standaloneCfg &&
    state.surface !== 'companion' &&
    state.view === 'start' &&
    !state.tablePlayback &&
    !state.review &&
    state.activity === 'idle';
  banner.classList.toggle('hidden', !shouldShow);
}

/** For people who are not here about code. Each one starts the question, so nobody faces an empty box. */
const STARTERS = [
  { label: 'Ask about these files', text: 'Look at the files in this folder and tell me ', files: true },
  { label: 'Get unstuck', text: 'One AI keeps getting stuck on this:\\n\\n' },
  { label: 'Help me decide', text: 'Help me decide: should I ' },
  { label: 'Check something', text: 'I want this checked:\\n\\n' },
];
function hasQuestion() {
  const q = state.objective.trim();
  return q.length >= 3 && !STARTERS.some((s) => s.text.trim() === q);
}
function startWith(text, along = null) {
  Object.assign(state, { objective: text, workAlong: along });
  const field = document.getElementById('northStar');
  field.value = text;
  renderAll();
  field.focus();
  field.setSelectionRange(text.length, text.length);
  if (along) document.getElementById('copyPrompt').click();
}

/** Reads what changed in this project, on this computer. */
let workAsked = 0;
async function refreshWork() {
  if (!standaloneCfg || folderLoading) return;
  const asked = ++workAsked;
  const folder = currentFolder();
  const res = state.scope === 'repo' && state.repoPath ? await callMcpTool('council_preview', { repo_path: state.repoPath, work_only: true }) : {};
  if (asked !== workAsked || folder !== currentFolder()) return;
  const work = res.result?.structuredContent?.work || null;
  const { readable, files } = res.result?.structuredContent || {};
  if (JSON.stringify([work, readable, files]) === JSON.stringify([state.work, state.readable, state.files])) return;
  Object.assign(state, { work, readable, files });
  renderWorkStart();
  renderAskCost();
  if (typeof fitStart === 'function') fitStart();
}
window.addEventListener('focus', () => { if (state.view === 'start') refreshWork(); refreshLeft(); });

/**
 * Keeps what is left of each plan up to date: when the page opens or comes back into view, every minute while it is
 * on screen, and right after an answer. Says so once when a member at the table gets low.
 */
let plansAsked = 0;
async function refreshPlans(afterAnswer = false) {
  if (!standaloneCfg || document.hidden) return;
  const asked = ++plansAsked;
  const res = await callMcpTool('council_plan_usage', { after_answer: afterAnswer });
  const providers = res.result?.structuredContent?.providers;
  if (!providers || asked !== plansAsked || JSON.stringify(providers) === JSON.stringify(state.providers)) return;
  // Redrawing would drop a card that is being moved or a list that is open; the next minute brings it
  if (draggedChairIndex !== null || document.querySelector('dialog[open]') || document.activeElement?.tagName === 'SELECT') return;
  const before = Object.fromEntries(runningLow().map((m) => [m.id, m.step]));
  const knewBefore = Object.fromEntries((state.seats || []).flatMap((s) => [[String(s.provider || '').toLowerCase(), Boolean(planLeft(s))], ...(creditLeft(s) ? [['money', true]] : [])]));
  state.providers = providers;
  const now = runningLow().filter((m) => knewBefore[m.id] && m.step > (before[m.id] || 0));
  if (now.length) setToast(now.map((m) => m.words + (m.id === 'money' ? '. Add credits, or use your plan instead' : '')).join(' · '), now[0].id === 'money'
    ? (planReady() ? ['Use my plan instead', useMyPlan] : ['Choose another AI', () => chooseChair(state.seats.findIndex(creditLeft))])
    : ['Choose another AI', () => chooseChair(Math.max(0, state.seats.findIndex((s) => String(s.provider).toLowerCase() === now[0].id)))]);
  renderAll();
}
if (standaloneCfg) {
  window.planTimer = setInterval(() => refreshPlans(), 60000);
  document.addEventListener('visibilitychange', () => refreshPlans());
  setTimeout(() => refreshPlans(), 300);
}

/** The names of a few files, without their folders. */
function fewNames(files) {
  const names = files.map((f) => f.split('/').pop());
  return names.slice(0, 3).join(', ') + (names.length > 3 ? ' and ' + (names.length - 3) + ' more' : '');
}

let workView = '';
function renderWorkStart() {
  const box = document.getElementById('workStart');
  const line = document.getElementById('startLine');
  if (!box || !line || !standaloneCfg) return;
  if (state.view !== workView) {
    workView = state.view;
    if (workView === 'start' && !tabRestoring) refreshWork(); // work may have been kept or undone since
  }
  const w = state.scope === 'repo' ? state.work : null;
  const known = state.scope !== 'repo' || state.work !== undefined;
  const on = known && state.askMode !== 'ideas' && !state.attachDiff && !state.paused && !state.tablePlayback && (!state.activity || state.activity === 'idle');
  const typed = Boolean(state.objective.trim());
  const table = on && typeof tableSays === 'function' && tableSays();
  // The box above the table is for setting the table. Once someone types it steps aside, and what they type in stays where it is
  const stays = on && typed && !box.classList.contains('hidden');
  box.classList.toggle('hidden', !table && !stays);
  box.classList.toggle('quiet', !table);
  if (table) showStart(box, ...table);
  line.classList.toggle('hidden', !on);
  const now = on && !table && startLine(w, typed);
  line.classList.toggle('quiet', !now);
  if (now) showLine(line, ...now, w?.edited.length);
  // Keep file-sharing choices visible when they affect a pending question.
  if (line.closest?.('#viewStart.orbs')) {
    const menu = document.getElementById('contextMenu');
    const disclosure = (typed || state.parentRunId) && now && now[2].length;
    if (disclosure && line.parentElement === menu) document.getElementById('northStar').after(line);
    else if (!disclosure && line.parentElement !== menu) menu.prepend(line);
  }
}
/**
 * The one line in the question box: words, more words for whoever points at them, and buttons. Only about now, never about earlier
 * work: people come back for something else, and what is still open waits under "Your work".
 */
function startLine(w, typed) {
  const files = w ? [...w.edited, ...w.fresh] : [];
  const n = files.length;
  const work = n > 0 || Boolean(w?.commits);
  const commits = (k) => k + (k === 1 ? ' commit' : ' commits');
  const wholeCheck = [say('Analyze codebase', 'Check my project'), () => checkProject('quick'), 'You see the files and the price first'];
  const how = howToFor();
  if (how) {
    const lead = how === 'lead' && leadMember();
    return [lead ? 'Only ' + lead.name + ' answers this' : 'Council can tell you that right away', lead ? 'It is about Council, so one member is enough' : "It is free, from Council's own guide",
      [['Ask everyone instead', askEveryone], ['See the answer', () => document.getElementById('copyPrompt').click()]].slice(0, lead ? 1 : 2)];
  }
  if (typed || state.parentRunId) {
    // What the two buttons do, for someone who has both
    if (!work) return typeof leadNow === 'function' && isGuided() && leadNow() ? ['Your Lead: one quick answer. Council: every view, one next step.', '', []] : null;
    const along = state.workAlong ?? aboutMyCode(state.objective);
    const mode = typeof along === 'string' ? along : workFor(state.objective, w);
    const back = Number(mode.split('~')[1]);
    const mine = back ? (back === 1 ? say('last commit', 'last saved version') : say('last ' + commits(back), 'last ' + back + ' saved versions'))
      : mode === 'branch' ? say('work on ' + (w?.branch || 'this branch'), 'finished work') : n === 1 ? 'changed file' : n + ' changed files';
    const many = back > 1 || (!back && mode !== 'branch' && n !== 1);
    const send = (yes) => () => { state.workAlong = yes; renderWorkStart(); renderAskCost(); };
    return along ? ['Your ' + mine + (many ? ' go' : ' goes') + ' along with this question', 'You see the names before anything is sent', [['Leave out', send(false)]]]
      : ['Is this about your ' + mine + '?', 'Members only see what you send them', [['Send along', send(true)]]];
  }
  if (n) {
    const buttons = [[n === 1 ? 'Review it' : 'Review them', reviewChanges]];
    if (w.commits) buttons.push([say('Review the whole branch', 'Check all my work'), reviewBranch]);
    if (state.files > 0) buttons.push(wholeCheck);
    return ['You have ' + n + (n === 1 ? ' changed file' : ' changed files'), fewNames(files) + (w.branch ? say(' · on ' + w.branch, '') : ''), buttons];
  }
  if (w?.commits) return [say(commits(w.commits) + ' on ' + (w.branch || 'this branch') + (w.commits === 1 ? ' is' : ' are') + ' not in ' + w.base + ' yet', 'You have finished work that is not in the main project yet'),
    w.branchFiles + (w.branchFiles === 1 ? ' changed file' : ' changed files'), [[say('Review this branch', 'Check it'), reviewBranch], ...(state.files > 0 ? [wholeCheck] : [])]];
  const tour = !tourTaken() && !state.recentRuns?.length ? ['Show me around', startTour] : null;
  if (state.scope === 'repo' && !w && state.readable === 0) return ['No text or code here for Council to read', 'It reads text and code files, not Word or PDF', standaloneCfg.browse ? [['Pick another folder', browseFolder]] : []];
  let buttons = STARTERS.filter((s) => !s.files || state.readable > 0).map((s) => [s.label, () => startWith(s.text)]);
  if (state.scope === 'repo' && (state.files > 0 || (w && state.readable > 0))) buttons.unshift(wholeCheck);
  if (w?.back) buttons.unshift([say('Review my last commit', 'Check my last change'), () => startWith(say('Review my last commit. What is wrong, and what should I fix first?', 'Check the last change I saved. What is wrong, and what should I fix first?'), 'HEAD~1')]);
  if (tour) buttons = [...buttons.slice(0, 2), tour];
  return ['', '', buttons.slice(0, 3)];
}
let workShown = '';
function showStart(box, words, small, buttons) {
  const showing = JSON.stringify([words, small, buttons.map((b) => b[0])]);
  if (showing === workShown) return;
  workShown = showing;
  box.querySelector('strong').textContent = words;
  box.querySelector('span').textContent = small;
  box.querySelector('.work-do').replaceChildren(...buttons.map(([label, go, look = '']) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn ' + look, textContent: label });
    b.onclick = go;
    return b;
  }));
}
let lineShown = '';
function showLine(line, words, more, buttons, edited) {
  const showing = JSON.stringify([words, more, buttons.map((b) => b[0]), edited]);
  if (showing === lineShown) return;
  lineShown = showing;
  Object.assign(line.querySelector('span'), { textContent: words, title: more });
  line.querySelector('.start-do').replaceChildren(...buttons.map(([label, go, title = '']) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, title });
    b.onclick = go;
    return b;
  }));
}
/** Whole words and whole buttons: what does not fit on the line steps back, the last one first. */
function fitLine() {
  const line = document.getElementById('startLine');
  if (!line?.offsetWidth || line.parentElement?.id === 'contextMenu') return;
  const words = line.querySelector('span');
  const buttons = [...line.querySelectorAll('button')];
  buttons.forEach((b) => { b.style.display = ''; });
  const tight = () => line.scrollWidth > line.clientWidth + 1 || words.scrollWidth > words.clientWidth + 1;
  for (const b of buttons.slice(1).reverse()) if (tight()) b.style.display = 'none';
}
function reviewChanges() {
  startWith(say('Review my changes. What is wrong, and what should I fix first?', 'Check my latest changes. What is wrong, and what should I fix first?'), state.work?.edited.length ? 'head' : true);
}
function reviewBranch() {
  startWith(say('Review this branch. Is it safe to merge, and what should I fix first?', 'Check all the work I have not added to the main project yet. Is it ready, and what should I fix first?'), 'branch');
}
const readOf = (m) => filesRead({ read: m.filesRead, total: m.filesTotal, inPart: m.filesInPart });
/** A check of the project: first who looks for what, in which files, and the price. Nothing is sent until that was seen. */
async function checkProject(depth = 'quick') {
  if (!standaloneCfg || state.paused || folderLoading || checkingContext || !isIdle()) return;
  const folder = currentFolder();
  const args = { repo_path: state.repoPath, depth, seats: state.seats, session_id: sessionForFolder() };
  checkingContext = true;
  let res;
  try {
    res = await callMcpTool('council_sweep', { ...args, op: 'preview' });
  } finally {
    checkingContext = false;
  }
  const plan = res.result?.structuredContent;
  if (folder !== currentFolder()) return;
  if (!plan) return setToast(res.error || 'Council could not read this project.');
  plan.depth = depth;
  const go = await showProjectCheck(plan);
  if (!go) return;
  if (go !== true) return checkProject(go); // another kind of check, with its own files and price
  return doJob({ kind: 'review', submitted: state.objective, parent: state.parentRunId }, 'council_sweep', { ...args, preview_key: plan.previewKey });
}
function showProjectCheck(plan) {
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check project-check';
  dialog.setAttribute('aria-labelledby', 'projectCheckHeading');
  const add = (tag, text, parent = dialog) => { const node = Object.assign(document.createElement(tag), { textContent: text }); parent.append(node); return node; };
  let go = false;
  const kinds = add('div', '');
  kinds.className = 'segmented check-kinds';
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', 'Kind of check');
  [['quick', say('Quick sweep', 'Quick check')], ['deep', say('Deep sweep (3×3)', 'Deeper check')], ['distill', say('Distill codebase', 'Find clutter')]].forEach(([depth, text]) => {
    const b = Object.assign(add('button', text, kinds), { type: 'button', className: 'seg-btn' + (plan.depth === depth ? ' active' : '') });
    b.setAttribute('aria-pressed', String(plan.depth === depth));
    b.onclick = () => { if (plan.depth === depth) return; go = depth; dialog.close(); };
  });
  add('h2', 'What members will see').id = 'projectCheckHeading';
  const lower = (j) => say(j.label, j.plain.toLowerCase());
  const who = add('ul', '');
  who.className = 'check-who';
  plan.members.forEach((m) => {
    const row = add('li', '', who);
    add('strong', formatChairLabels({ provider: m.provider, model: m.model || undefined }).fullLabel, row);
    add('span', say(m.jobs.map(lower).join(', '), 'looks for ' + m.jobs.map(lower).join(', ').replace(/, ([^,]*)$/, ' and $1')), row);
  });
  if (plan.rounds > 1) add('p', 'Everyone looks ' + plan.rounds + ' times, once for each of these.');
  const files = add('div', '');
  files.setAttribute('role', 'status');
  add('strong', 'They read ' + plan.readWords, files);
  add('p', plan.files.join(' · '), files);
  pageArea(files);
  if (plan.hidden) add('p', say(plan.hidden + (plan.hidden === 1 ? ' possible secret' : ' possible secrets') + ' found in these files, redacted before sending.', 'These files seem to hold ' + (plan.hidden === 1 ? 'a password or secret key' : plan.hidden + ' passwords or secret keys') + '. Council hides that, so members do not see it.')).className = 'check-hidden';
  const asked = askedSeats().filter((s) => plan.members.some((m) => m.provider === String(s.provider).toLowerCase()));
  add('small', 'Cost if you send it: ' + askCostLabel(plan.estimatedTokens, Array.from({ length: plan.rounds }, () => asked).flat()));
  add('small', say('Local preview · ~' + plan.estimatedTokens.toLocaleString() + ' tokens each · Nothing sent', 'Nothing has been sent yet.'));
  const footer = add('footer', '');
  const button = (text, look, fn) => { const b = add('button', text, footer); b.type = 'button'; b.className = look; b.onclick = fn; };
  button('Not now', 'btn', () => dialog.close());
  button('Start the check', 'btn primary', () => { go = true; dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  kinds.querySelector('.active').focus(); // never on the button that sends
  return new Promise((done) => { dialog.onclose = () => { dialog.remove(); done(go); }; });
}

function selectGuideTab(tabName) {
  const target = tabName || 'quickstart';
  document.querySelectorAll('#guideDialog [data-guide-tab]').forEach((btn) => {
    const active = btn.dataset.guideTab === target;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('#guideDialog [data-guide-pane]').forEach((pane) => {
    pane.classList.toggle('hidden', pane.dataset.guidePane !== target);
  });
}

function openGuideDialog(tabName = 'quickstart') {
  const dlg = document.getElementById('guideDialog');
  if (!dlg) return;
  selectGuideTab(tabName);
  if (typeof closeRail === 'function') closeRail();
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeGuideDialog() {
  const dlg = document.getElementById('guideDialog');
  if (!dlg) return;
  if (typeof dlg.close === 'function' && dlg.open) dlg.close();
  else dlg.removeAttribute('open');
}

const exampleQuestion = () => say('What are the 3 biggest risks of launching a local-first developer tool without automated state backups, and what is the simplest safeguard to ship first?', 'I want to open a small café. What are the 3 biggest risks, and what should I do first?');
function tryGuideExample() {
  try { localStorage.setItem('council_guide_dismissed', '1'); } catch {}
  closeGuideDialog();
  const sample = exampleQuestion();
  state.tablePlayback = false;
  state.askMode = 'review';
  state.workAlong = null;
  state.view = 'start';
  state.objective = sample;
  const ns = document.getElementById('northStar');
  if (ns) {
    ns.value = sample;
    ns.focus();
  }
  if (typeof syncPrompt === 'function') syncPrompt();
  if (typeof renderAskCost === 'function') renderAskCost();
  renderAll();
}

document.getElementById('guideBtn')?.addEventListener('click', () => openGuideDialog('quickstart'));
document.getElementById('railGuideBtn')?.addEventListener('click', () => openGuideDialog('quickstart'));
document.getElementById('firstRunGuideBtn')?.addEventListener('click', () => openGuideDialog('quickstart'));
document.getElementById('firstRunExampleBtn')?.addEventListener('click', tryGuideExample);
document.getElementById('guideTryExampleBtn')?.addEventListener('click', tryGuideExample);
document.getElementById('guideTourBtn')?.classList.toggle('hidden', !standaloneCfg);
document.getElementById('guideTourBtn')?.addEventListener('click', () => { closeGuideDialog(); startTour(); });
document.getElementById('dismissFirstRunBtn')?.addEventListener('click', () => {
  try { localStorage.setItem('council_guide_dismissed', '1'); } catch {}
  renderFirstRunBanner();
});
document.getElementById('closeGuideBtn')?.addEventListener('click', closeGuideDialog);
document.getElementById('guideDoneBtn')?.addEventListener('click', closeGuideDialog);
document.getElementById('guideDialog')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeGuideDialog();
});
document.querySelectorAll('#guideDialog [data-guide-tab]').forEach((btn) => {
  btn.addEventListener('click', () => selectGuideTab(btn.dataset.guideTab));
});
document.querySelectorAll('#guideDialog .guide-copy-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const cmd = btn.dataset.copyCmd || '';
    if (!cmd) return;
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(cmd);
        ok = true;
      }
    } catch {}
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = cmd;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    const prev = btn.textContent;
    btn.textContent = ok ? 'Copied' : 'Copy failed';
    setTimeout(() => { btn.textContent = prev; }, 1400);
  });
});

function mergeDiscoveredCatalog(items) {
  if (!Array.isArray(items) || !items.length) return 0;
  if (!Array.isArray(state.catalog)) state.catalog = [];
  const seen = new Set(state.catalog.map((c) => c.value));
  let added = 0;
  items.forEach((item) => {
    if (item && item.value && !seen.has(item.value)) {
      seen.add(item.value);
      state.catalog.push(item);
      added++;
    }
  });
  return added;
}

if (state.modelIntel?.discoveredCatalog?.length) {
  mergeDiscoveredCatalog(state.modelIntel.discoveredCatalog);
}

document.getElementById('refreshModelsBtn')?.addEventListener('click', async (e) => {
  e.stopPropagation();
  const btn = e.currentTarget;
  const statusEl = document.getElementById('seatApplyStatus');
  if (btn) { btn.disabled = true; btn.textContent = say('↻ Syncing…'); }
  try {
    const res = await callMcpTool('council_refresh_models', {
      scope: state.scope,
      repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined),
    });
    const mi = res?.result?.structuredContent?.modelIntel;
    if (mi && mi.ok) {
      state.modelIntel = mi;
      const added = mergeDiscoveredCatalog(mi.discoveredCatalog);
      const msg = mi.totalDiscovered > 0
        ? say('Models synced · ' + mi.totalDiscovered + ' live' + (added ? ' (+' + added + ' new)' : ''), added ? 'Found ' + added + (added === 1 ? ' new model.' : ' new models.') : 'You already have the newest list.')
        : say('Models synced · using Plan CLI & built-in catalog');
      if (statusEl) statusEl.textContent = msg;
      setToast(msg);
      renderAll();
    } else {
      const msg = say(mi?.reason || 'Model sync unavailable', PLAIN_WORDS['Model sync unavailable']);
      if (statusEl) statusEl.textContent = msg;
      setToast(msg);
    }
  } catch (err) {
    const msg = say('Model sync failed: ' + (err?.message || 'network error'), PLAIN_WORDS['Model sync unavailable']);
    if (statusEl) statusEl.textContent = msg;
    setToast(msg);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = say('↻ Refresh models'); }
  }
});

function formatDurationShort(ms) {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1000) return Math.round(n) + 'ms';
  const sec = n / 1000;
  return sec >= 60
    ? Math.floor(sec / 60) + 'm ' + Math.round(sec % 60) + 's'
    : sec.toFixed(1) + 's';
}

function renderReviewTelemetry(r) {
  const el = document.getElementById('reviewTelemetryStrip');
  if (!el) return;
  el.innerHTML = '';
  const seats = Array.isArray(r?.rawSeats) ? r.rawSeats : [];
  const wallMs = Number(r?.totalDurationMs || 0);
  const seqMs = seats.reduce((sum, s) => sum + Number(s?.durationMs || 0), 0);
  const responded = Number(r?.respondedCount || seats.length || 0);
  if (responded === 0 && wallMs <= 0) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');

  const addPill = (text, cls = '') => {
    const sp = document.createElement('span');
    sp.className = 'telemetry-pill' + (cls ? ' ' + cls : '');
    sp.textContent = text;
    el.appendChild(sp);
  };

  if (wallMs > 0) {
    addPill('⏱ ' + formatDurationShort(wallMs));
  }
  const modelNames = seats
    .map((s) => {
      const m = String(s?.model || s?.provider || '').replace(/^(?:claude|codex|gemini)-cli:?/i, '').split('/').pop().trim();
      return m || s?.provider || '';
    })
    .filter(Boolean);
  const uniqueLenses = [...new Set(seats.map((s) => s?.roleLens).filter((l) => l && l !== 'neutral'))];
  const arrangement = uniqueLenses.length > 0
    ? responded + ' parallel (' + uniqueLenses.join(', ') + ')'
    : responded + (responded === 1 ? ' model' : ' models in parallel');
  addPill(arrangement);

  const depthLabels = { light: 'Fast', balanced: 'Balanced', heavy: 'Deep', variance: '3× Blind Variance' };
  const depthLbl = depthLabels[state.tier] || (r?.mode === 'deep' ? 'Deep' : 'Balanced');
  addPill('Thinking: ' + depthLbl);

  const longestMs = Math.max(0, ...seats.map((s) => Number(s?.durationMs || 0))); // comparing takes as long either way
  if (responded >= 2 && longestMs > 0 && seqMs > longestMs + 1000) {
    const savedMs = seqMs - longestMs;
    addPill('⚡ Saved ~' + formatDurationShort(savedMs) + ' vs sequential (' + formatDurationShort(seqMs) + ' combined)', 'savings');
  }

  if (modelNames.length > 0) {
    const modelsEl = document.createElement('span');
    modelsEl.textContent = modelNames.join(' · ');
    el.appendChild(modelsEl);
  }
}

function resolveGuidedNextAction(r) {
  if (r?.decisionBrief?.nextAction) return r.decisionBrief.nextAction;
  const responded = Number(r?.respondedCount || (r?.rawSeats || []).length || 0);
  const doFirst = String(r?.doFirst || '').trim();
  const missing = Array.isArray(r?.decisionBrief?.uncertain) ? r.decisionBrief.uncertain : [];
  const summaryOnly = Boolean(r?.evidenceProvenance?.summaryOnly || r?.decisionBrief?.summaryOnly);
  const asksSource = /\\b(?:attach|collect|provide|include|read|inspect|missing|without)\\b.{0,50}\\b(?:diff|source|files?|code|commit|implementation)\\b/i.test(doFirst)
    || (summaryOnly && missing.length > 0);
  if (responded === 0) {
    return {
      type: 'human_decision',
      executable: false,
      headline: 'Nobody could answer this time.',
      why: 'Council asked everyone at the table, but no answer came back.',
      blocker: 'Every member ran out of time, reached a limit, or needs you to sign in.',
      shortestPath: 'Open "Choose members" to sign in or pick someone else, then ask again.',
      steps: [],
      safetyNote: 'Nothing happens until someone can answer.',
      buttonLabel: 'Choose members',
    };
  }
  if (asksSource) {
    if (state.scope === 'general') {
      return {
        type: 'human_decision',
        executable: false,
        headline: doFirst || 'Pick the project this is about, so members can see the files.',
        why: 'Members need to see your files to be sure, and this question is not linked to a project.',
        blocker: 'No project is picked for this question.',
        shortestPath: 'Your projects are at the top left.',
        steps: [],
        safetyNote: 'Nothing in your project is changed.',
        buttonLabel: 'Pick a project first',
      };
    }
    return {
      type: 'collect_and_reconvene',
      executable: true,
      headline: doFirst || 'Let the members see your files, so they can be sure.',
      why: 'None of the members has seen your files yet, so this is not checked.',
      steps: [
        'Show the members the files that matter, and your latest changes.',
        'First, Council checks them for passwords and secret keys.',
        'Then everyone answers your question again.',
      ],
      safetyNote: 'Nothing in your project is changed.',
      buttonLabel: 'Show them the files →',
    };
  }
  return {
    type: 'create_directive',
    executable: true,
    headline: doFirst || 'Turn this answer into clear instructions.',
    why: summaryOnly
      ? 'Members answered from what you typed. They have not seen any files.'
      : 'Members looked at what you sent. This is the step they recommend.',
    steps: [
      'Council turns this answer into clear instructions you can paste into any AI app.',
      'It tells you which kind of AI is good enough, so you do not pay for more than you need.',
      'You read them first, and change anything you like.',
    ],
    safetyNote: 'Nothing is changed or sent. The instructions are yours to use.',
    buttonLabel: 'Approve & write the instructions →',
  };
}

/** What the answers add up to, in a few words and without a percentage. */
function howSure(cert, r = state.review) {
  if (r?.fromLead) return say('From a chat with the Orchestrator', 'From your chat with your Lead');
  if (cert?.label === 'No response' || (r && !r.respondedCount && !(r.rawSeats || []).length)) return 'Nobody could answer';
  if (cert?.singleVoice) return 'Only one member answered';
  if (r?.decisionBrief?.comparison === 'not_compared') return 'Answers not compared';
  if (!(r?.conflicts || []).length) return 'Council has an answer';
  return behindStep(r) ? 'They agree on this step' : "They don't all agree";
}
/** Everyone is behind the step, whatever else they differ on. Answers from before this was asked say nothing about it. */
function behindStep(r) { return r?.decisionBrief?.againstStep?.length === 0; }

function renderGuidedGovernance(r, isDev, cert) {
  const viewEl = document.getElementById('viewReview');
  const planBox = document.getElementById('guidedPlanBox');
  const authRow = document.getElementById('guidedAuthRow');
  const authBtn = document.getElementById('authorizeProceedBtn');
  const adviceHead = document.getElementById('adviceHead');
  const pillEl = document.getElementById('certaintyPill');
  const reasonEl = document.getElementById('certaintyReason');
  if (!viewEl || !planBox || !authRow || !authBtn) return;

  viewEl.classList.toggle('guided-governance', !isDev);
  document.getElementById('watchBlackboardBtn')?.classList.toggle('hidden', isDev || !r?.blackboard?.plain);

  const action = resolveGuidedNextAction(r);
  if (isDev) {
    if (adviceHead) adviceHead.textContent = 'Recommended next action';
  } else {
    if (pillEl) pillEl.textContent = howSure(cert, r);
    if (reasonEl && action.why) {
      reasonEl.textContent = action.why;
    }
  }

  planBox.innerHTML = '';
  planBox.classList.toggle('hidden', Boolean(r.work));
  if (r.work && (!r.work.canRetry || r.work.next)) {
    authBtn.classList.add('hidden');
  } else if (!action.executable) {
    planBox.classList.remove('hidden');
    const blk = document.createElement('div');
    blk.className = 'guided-blocker-box';
    const strong = document.createElement('strong');
    strong.textContent = 'One thing first';
    const p1 = document.createElement('div');
    p1.textContent = action.blocker || "Council can't do this step for you yet.";
    blk.append(strong, p1);
    if (action.shortestPath) {
      const p2 = document.createElement('div');
      p2.style.cssText = 'margin-top:6px;color:var(--muted);';
      p2.textContent = action.shortestPath;
      blk.appendChild(p2);
    }
    planBox.appendChild(blk);
    authBtn.classList.add('hidden');
  } else {
    const head = document.createElement('div');
    head.className = 'guided-plan-head';
    head.textContent = action.type === 'your_step' ? 'When it is done' : isDev ? 'What happens when you approve (separate copy)' : 'What happens when you say yes';
    if (action.worker) {
      const who = document.createElement('div');
      who.className = 'work-line';
      const label = document.createElement('strong');
      label.textContent = 'Who will do it';
      who.append(label, action.worker.name + '. ' + action.worker.reason);
      planBox.appendChild(who);
    }
    planBox.appendChild(head);

    const ul = document.createElement('ul');
    ul.className = 'guided-plan-steps';
    (action.steps || []).forEach((s) => {
      const li = document.createElement('li');
      li.textContent = s;
      ul.appendChild(li);
    });
    planBox.appendChild(ul);

    if (action.safetyNote) {
      const safe = document.createElement('div');
      safe.className = 'guided-plan-safety';
      safe.textContent = action.safetyNote;
      planBox.appendChild(safe);
    }
    authBtn.classList.remove('hidden');
    const isBusy = !state.paused && state.activity && state.activity !== 'idle';
    authBtn.disabled = Boolean(isBusy);
    authBtn.classList.toggle('is-busy', Boolean(isBusy));
    authBtn.textContent = isBusy
      ? (say(state.activityMessage) || 'Working…')
      : r.work
        ? 'Try again →'
        : (action.buttonLabel || 'Go ahead →');
  }
  authRow.classList.remove('hidden');
}

/** The approved work: still going, stopped, or the three-line summary. Everything technical stays under Details. */
function renderWork(r) {
  const box = document.getElementById('workBox');
  if (!box) return;
  const w = r && r.work;
  box.innerHTML = '';
  box.classList.toggle('hidden', !w);
  if (!w) return;
  const add = (parent, tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    parent.appendChild(node);
    return node;
  };
  const line = (label, text) => {
    const row = add(box, 'div', '', 'work-line');
    add(row, 'strong', label);
    add(row, 'span', text);
  };
  if (w.status === 'working') {
    line(w.worker + ' is doing the work', 'This can take several minutes. You can keep using Council.');
    watchWork(r.runId);
    return;
  }
  if (w.status === 'failed') {
    line("The work didn't finish", w.problem);
  } else {
    line('What changed for you', w.summary.changed);
    line('How we know it works', w.summary.proof);
    line('What you need to decide', w.summary.decide);
    if (w.next && w.nextWorker) line('Who will do it', w.nextWorker.name + '. ' + w.nextWorker.reason);
  }
  const copies = (w.copies || []).length;
  const deadEnd = w.status === 'done' && !w.canRetry && !w.next && !copies;
  if (standaloneCfg && !w.kept && (copies || w.next || deadEnd)) {
    const row = add(box, 'div', '', 'guided-auth-row');
    const button = (text, cls, onClick) => {
      const b = add(row, 'button', text, 'btn ' + cls);
      b.type = 'button';
      b.onclick = onClick;
      return b;
    };
    const choices = () => {
      row.innerHTML = '';
      if (w.next) button('Go ahead →', 'primary', () => goAhead(r, row));
      else if (deadEnd) button('Ask a follow-up', 'primary', () => beginFollowUp());
      else if (w.status === 'done' && !w.canRetry) button('Keep it', 'primary', () => finishWork(r, 'keep', row));
      if (copies && w.status === 'done' && w.details?.changedFiles?.length) button('See what changed', '', () => openChanges(r));
      return copies && button('Discard', 'ghost', () => {
        row.innerHTML = '';
        add(row, 'span', "Remove this work for good? Your project stays as it is.", 'work-line');
        button('Yes, discard it', 'primary', () => finishWork(r, 'discard', row));
        button('Go back', 'ghost', () => choices().focus()).focus();
      });
    };
    choices();
    if (r.workProblem) add(box, 'div', r.workProblem, 'work-line work-problem');
  } else if (standaloneCfg && w.kept && leadNow()) {
    const next = add(add(box, 'div', '', 'guided-auth-row'), 'button', say('Ask the Orchestrator what is next', 'Ask your Lead what comes next'), 'btn primary');
    next.type = 'button';
    next.onclick = () => whatIsNext(r);
    const kept = keptThing();
    if (kept) box.appendChild(kept);
  }
  const d = w.details || {};
  const facts = [
    'Done by: ' + w.worker,
    d.branch && say('Branch: ', 'Separate version: ') + d.branch,
    d.commit && say('Commit: ', 'Saved as: ') + d.commit,
    d.folder && 'Folder: ' + d.folder,
    d.changedFiles && d.changedFiles.length && 'Files: ' + d.changedFiles.join(', '),
    d.leftOut && say('Not included: changes in your own folder that you had not committed yet.', 'Not included: your newest changes, because they were not saved as a version yet.'),
    d.reason,
  ].filter(Boolean);
  const more = add(box, 'details');
  add(more, 'summary', 'Details');
  facts.forEach((f) => add(more, 'div', f));
  if (d.testOutput) add(more, 'pre', d.testOutput);
}

/** The approved step was a check, and it found something to fix. One click starts the fix. */
async function goAhead(r, row) {
  row.textContent = 'Starting…';
  await approveWork(r, resolveGuidedNextAction(r));
  renderAll();
}

/** Keep it or Discard. If it can't be done, the reason stays on the card next to the buttons. */
async function finishWork(r, choice, row) {
  row.textContent = choice === 'keep' ? 'Adding it to your project…' : 'Removing it…';
  const args = { run_id: r.runId, session_id: sessionForFolder(currentFolder()) };
  const res = await callMcpTool('council_finish_work', { ...args, choice, visit: thisVisit() });
  const now = res.ok ? res : await callMcpTool('council_work_status', args);
  if (now.ok) r.work = now.result?.structuredContent?.work || null;
  if (res.result?.structuredContent?.left) state.left = res.result.structuredContent.left; // what this solved is off the list at once
  if (res.ok && choice === 'keep') state.activeGoalId = ''; // that idea is built now
  r.workProblem = res.ok ? '' : res.error || "That didn't work. Your project was not changed.";
  setToast(!res.ok
    ? r.workProblem
    : choice === 'keep'
      ? 'Kept. The work is in your project now.'
      : 'Discarded. Your project is as it was.');
  if (state.review?.runId === r.runId) Object.assign(state.review, { work: r.work, workProblem: r.workProblem });
  if (res.result?.structuredContent?.notLinked) setToast((choice === 'keep' ? 'Kept. ' : 'Discarded. ') + res.result.structuredContent.notLinked);
  renderAll();
  if (typeof refreshLeft === 'function') refreshLeft();
}

const watchedWork = new Set();
function watchWork(runId) {
  if (!standaloneCfg || watchedWork.has(runId)) return;
  watchedWork.add(runId);
  const check = async () => {
    const res = await callMcpTool('council_work_status', { run_id: runId });
    const w = res.ok && res.result?.structuredContent?.work;
    if (!w || w.status === 'working') return setTimeout(check, 3000);
    watchedWork.delete(runId);
    setToast(w.status === 'done' ? 'The work you approved is ready to look at.' : "The work you approved didn't finish.", ['See the work', () => openHistoricalRun(runId)]);
    if (state.review?.runId === runId) {
      state.review.work = w;
      renderAll();
    }
    if (typeof refreshLeft === 'function') refreshLeft();
  };
  setTimeout(check, 3000);
}

/** Inside a chat app the chat's own agent does the work, so the step goes there with the same rules and ending. */
function workMessage(r, action) {
  return [
    'I approved this step from Council. Please do it now, and nothing more:',
    action.headline,
    '',
    'Recommended for the job: ' + action.worker.name + '. ' + action.worker.reason + ' Use a helper with that model if you can.',
    'Work on a separate branch and keep the rules already set for this project. Do not merge, push or publish.',
    'Notes from the reviewers: council_inspect(run_id: "' + r.runId + '")',
    '',
    'When you are done, run the tests of this project, then reply with only these three lines in everyday words, at most 25 words each:',
    'What changed for you:',
    'How we know it works: (what you actually ran and what happened, or "Not proven" and why)',
    'What you need to decide:',
  ].join('\\n');
}

async function approveWork(r, action) {
  if (!standaloneCfg) {
    const sent = hostCapabilities && hostCapabilities.message ? await sendHostMessage(workMessage(r, action)) : { ok: false };
    if (!sent.ok) await copyReviewText(workMessage(r, action));
    setToast(sent.ok ? 'Approved. The work is now in your chat.' : 'Approved. Copied, so you can paste it into your chat.');
    return;
  }
  const res = await callMcpTool('council_authorize_next_action', {
    run_id: r.runId,
    action_type: action.type,
    worker_id: (r.work?.next ? r.work.nextWorker : action.worker)?.id,
    go_on: Boolean(r.work?.next),
    scope: state.scope,
    repo_path: state.repoPath || undefined,
    session_id: sessionForFolder(currentFolder()),
  });
  const data = res.result?.structuredContent || {};
  if (data.work) {
    r.work = data.work;
    r.workProblem = '';
    if (data.notLinked) setToast(data.notLinked);
  } else {
    if (data.nextAction && r.decisionBrief) r.decisionBrief.nextAction = data.nextAction;
    if (data.nextWorker && r.work) r.work.nextWorker = data.nextWorker;
    r.workProblem = data.blocker || res.error || "The work couldn't be started.";
    setToast(r.workProblem, ['Open review', () => openHistoricalRun(r.runId)]);
  }
  if (typeof refreshLeft === 'function') refreshLeft();
}

document.getElementById('authorizeProceedBtn')?.addEventListener('click', async () => {
  const r = state.review;
  if (!r || !r.runId) return;
  const action = resolveGuidedNextAction(r);
  if (!action.executable) {
    setToast(action.blocker || 'Resolve the prerequisite first.');
    return;
  }
  const btn = document.getElementById('authorizeProceedBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Running…'; }
  if (action.type === 'your_step') return tellWhatHappened(r);
  if (action.type === 'do_work') {
    await approveWork(r, action);
    return renderAll();
  }
  try {
    await takeStep({
      run_id: r.runId,
      action_type: action.type,
      scope: state.scope,
      repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined),
      session_id: sessionForFolder(currentFolder()),
      seats: state.seats,
      quorum: state.quorum,
      shown: r.decisionBrief?.nextAction?.steps?.[0],
    }, action.type === 'collect_and_reconvene'
      ? say('Showing the members the files they asked for…')
      : action.type === 'reconvene'
        ? say('Reconvening reviewers on Round-1 disagreements…')
        : say('Preparing authorized directive…'));
  } catch (err) {
    state.view = 'review';
    setToast(say('Action failed: ' + (err?.message || 'unexpected error'), "That step couldn't be done. Try again."));
    renderAll();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = action.buttonLabel || 'Go ahead →'; }
  }
});
/** They did the step themselves. What they saw goes to the Lead, who knows the answer it came from. */
function tellWhatHappened(r) {
  beginFollowUp();
  state.tellLead = r.runId;
  state.objective = 'I did this step. What I saw: ';
  const field = document.getElementById('northStar');
  field.value = state.objective;
  renderAll();
  field.focus();
  field.setSelectionRange?.(field.value.length, field.value.length);
}
function askThemAgain(r) {
  return takeStep({
    run_id: r.runId, action_type: 'reconvene', scope: state.scope, repo_path: state.scope === 'general' ? undefined : (state.repoPath || undefined),
    session_id: sessionForFolder(currentFolder()), seats: state.seats, quorum: state.quorum,
  }, say('Reconvening reviewers on Round-1 disagreements…'));
}
function takeStep(args, message) {
  if (args.action_type === 'collect_and_reconvene' || args.action_type === 'reconvene') {
    state.tablePlayback = false;
    state.view = 'start';
  }
  return doJob({ kind: 'step', message, args }, 'council_authorize_next_action', args);
}
function showStep(res, { message, args, folder }, here) {
  const data = res.result?.structuredContent || {};
  if (!here) {
    if (res.ok && !data.blocked) return arrivedLate(data, { folder });
    return setToast(res.error || data.blocker || 'Could not execute authorized action.');
  }
  if (!res.ok || data.blocked) {
    state.view = 'review';
    if (data.nextAction && state.review?.runId === args.run_id && state.review.decisionBrief) state.review.decisionBrief.nextAction = data.nextAction;
    renderAll();
    if (!args.allow_redact && /BLOCKED BY SECRET GATE/i.test(String(res.error || ''))) {
      const okRedact = window.confirm
        ? window.confirm(say(res.error + '\\n\\nRedact detected secrets and proceed with the authorized review?', 'These files seem to hold a password or a secret key. Hide it, and show the members the rest?'))
        : false;
      if (okRedact) { takeStep({ ...args, allow_redact: true }, message); return; }
      return setToast('Cancelled — secrets were not sent.');
    }
    return setToast(res.error || data.blocker || 'Could not execute authorized action.');
  }
  const prevSeats = Array.isArray(state.seats) ? state.seats : [];
  Object.assign(state, data);
  if (!Array.isArray(state.seats) || state.seats.length === 0) {
    state.seats = prevSeats;
  }
  if (data.directive && args.action_type === 'create_directive') {
    state.view = 'direct';
  } else if (data.review) {
    state.view = 'review';
    state.tablePlayback = false;
  }
  setToast(args.action_type === 'collect_and_reconvene'
    ? 'The members have read your files and answered again.'
    : args.action_type === 'create_directive'
      ? say('Directive prepared for your approval.')
      : say('Authorized action completed.'));
}

/** What stands between a member and an answer. Each has one fix, on a button beside it. */
const MISSED_BECAUSE = {
  ask: 'something went wrong on its side.',
  signin: 'it needs you to sign in.',
  credit: 'its account is out of credit.',
  swap: 'it has reached its usage limit.',
  whole: 'the project has changed since.',
};
const missesSince = new Map(); // what a fix led to, until the review itself is up to date
let askingSeat = '';
const missKey = (r, m) => r.runId + '|' + m.seatKey;
const missNow = (r, m) => ({ ...m, ...missesSince.get(missKey(r, m)) });
function memberName(m) { return String(m.seat || 'A member').replace(/^[a-z]/, (c) => c.toUpperCase()); }
/** Someone ready to answer in place of a member who can't, preferably a model not heard from yet. */
function standIn(r, m) {
  const heard = (r.rawSeats || []).map((s) => String(s.id || '').split('-')[0]);
  const ready = [['claude', 'Claude'], ['codex', 'Codex'], ['gemini', 'Gemini']]
    .filter(([id]) => id !== m.provider && state.providers?.[id]?.ready && !state.providers[id].cooldownUntil);
  return ready.find(([id]) => !heard.includes(id)) || ready[0] || null;
}
function fixButton(r, m) {
  if (!standaloneCfg || !m.fix || !m.seatKey || (r.work && !r.work.canRetry)) return null;
  const who = memberName(m);
  const other = m.fix === 'swap' ? standIn(r, m) : null;
  const does = {
    ask: 'ask ' + who + ' again',
    signin: 'sign in to ' + who,
    credit: 'add ' + who + ' credit',
    swap: other ? 'use ' + other[1] + ' instead' : 'pick someone else',
    whole: 'ask everyone again',
  }[m.fix];
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn fix-btn';
  b.disabled = Boolean(askingSeat);
  b.textContent = askingSeat === missKey(r, m) ? 'Asking…' : 'Fix this: ' + does;
  if (m.fix === 'ask' || other) b.title = 'Sends the same question to ' + (other ? other[1] : who) + ' only, then compares all the answers again.';
  b.onclick = () => fixMiss(r, m, other);
  return b;
}
async function fixMiss(r, m, other) {
  const askNext = () => { missesSince.set(missKey(r, m), { fix: 'ask' }); renderReviewView(); };
  if (m.fix === 'credit' && m.actionUrl) {
    window.open(m.actionUrl, '_blank', 'noopener');
    return askNext();
  }
  if (m.fix === 'signin') {
    const res = await callMcpTool('council_cli_login', { provider: m.provider });
    const login = res.result?.structuredContent;
    if (!login?.launched) {
      openModelsConfigurator(m.provider, { forceOpen: true });
      return setToast(login?.message || res.error || 'Connect ' + memberName(m) + ' here first.');
    }
    setToast('Finish signing in there, then ask ' + memberName(m) + ' again here.');
    return askNext();
  }
  if (m.fix === 'whole') {
    const box = document.getElementById('northStar');
    state.askMode = 'review';
    state.view = 'start';
    box.value = r.question || '';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    return renderAll();
  }
  if (m.fix === 'swap' && !other) return openModelsConfigurator(m.provider, { forceOpen: true });

  return doJob({ kind: 'again', runId: r.runId, seatKey: m.seatKey, name: other ? other[1] : memberName(m) }, 'council_ask_again', {
    run_id: r.runId, seat_key: m.seatKey, use_instead: other ? other[0] : m.useInstead || '', session_id: sessionForFolder(currentFolder()),
  });
}
function showAskedAgain(res, { runId, seatKey, name }) {
  askingSeat = '';
  const out = res.result?.structuredContent || {};
  const key = runId + '|' + seatKey;
  if (!res.ok) {
    setToast(res.error || 'That did not work. Your review has not changed.');
  } else if (out.changed) {
    missesSince.set(key, { fix: 'whole' });
    setToast('The project has changed since this review, so everyone needs to see it again.', ['Open review', () => openHistoricalRun(runId)]);
  } else if (out.miss) {
    missesSince.set(key, out.miss);
    setToast(name + ' still could not answer.', ['See members', openHealth]);
  } else if (out.notCompared) {
    state.recentRuns = out.recentRuns;
    setToast(name + ' answered, but the answers could not be compared. This review is unchanged; the new one is in your list.', ['Open review', () => openHistoricalRun(runId)]);
  } else {
    const here = state.view === 'review' && state.review?.runId === runId;
    if (here) applyStructuredPayload(out);
    setToast(name + ' has answered' + (here ? ', and the answers have been compared again.' : '. The updated review is in your list.'), !here || document.hidden);
  }
}

/** The parts of a review, each on its own screen. A part with nothing in it gets no tab. */
const REVIEW_PAGES = [
  ['decision', 'Decision', () => true],
  ['prompt', 'Ready-to-use prompt', () => !document.getElementById('deliverableBox').classList.contains('hidden')],
  ['views', 'What each one said', () => someoneMissing() || ['sidesPanel', 'briefAgainst', 'briefTopRisks'].some((id) => document.getElementById(id).textContent.trim())],
  ['findings', 'All findings', (r) => [r.onlyOne, r.conflicts, r.agree].some((list) => (list || []).length)],
  ['raw', 'Full answers', (r) => (r.rawSeats || []).length],
  ['about', 'About this review', (r, isDev) => isDev],
];
const someoneMissing = () => !document.getElementById('certaintyWhyBox').classList.contains('hidden');
let reviewPage = 'decision';
let reviewPageRun = '';
function openReviewPage(id) {
  reviewPage = id;
  renderReviewView();
}
function renderReviewPages(r, isDev) {
  const view = document.getElementById('viewReview');
  const bar = document.getElementById('reviewPages');
  if (!standaloneCfg || !view || !bar) return;
  if (reviewPageRun !== r.runId) {
    reviewPageRun = r.runId;
    reviewPage = 'decision';
  }
  const pages = REVIEW_PAGES.filter(([, , has]) => has(r, isDev));
  if (!pages.some(([id]) => id === reviewPage)) reviewPage = 'decision';
  view.dataset.page = reviewPage;
  document.getElementById('reviewFullDetails').classList.remove('hidden');
  document.getElementById('guidedSecondaryDetails').open = true;
  document.getElementById('rawSeatsPanel').open = true;
  const missedEl = document.getElementById('missedMembers');
  missedEl.replaceChildren(...(r.decisionBrief?.certainty?.whyMissing || []).filter((m) => m.seatKey).map((first) => {
    const m = missNow(r, first);
    const line = document.createElement('div');
    const why = document.createElement('button');
    why.type = 'button';
    why.className = 'btn ghost missed-why';
    why.textContent = memberName(m) + ' did not answer: ' + MISSED_BECAUSE[m.fix];
    why.title = 'See more';
    why.onclick = () => openReviewPage('views');
    line.append(why);
    const fix = fixButton(r, m);
    if (fix) line.append(fix);
    return line;
  }));
  const hadFocus = bar.contains(document.activeElement);
  bar.replaceChildren(...pages.map(([id, words]) => {
    const label = say(words, { decision: 'What to do', findings: 'Everything they noticed' }[id]);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = label;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(id === reviewPage));
    b.onclick = () => openReviewPage(id);
    return b;
  }));
  if (hadFocus) bar.querySelector('[aria-selected="true"]')?.focus();
}

/** Every area that can hold more than its space. Each shows whole pages and a "Page 1 of 3" bar, never a scrollbar. */
const pagedAreas = [];
function pageArea(el, resetKey = () => '') {
  if (!standaloneCfg || !el) return;
  el.classList.add('paged');
  const bar = document.createElement('div');
  bar.className = 'pager hidden';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Pages');
  const label = document.createElement('span');
  label.setAttribute('aria-live', 'polite');
  const area = { el, bar, page: 0, pages: 1, key: null, resetKey };
  const button = (text, name, by) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = text;
    b.setAttribute('aria-label', name);
    b.onclick = (e) => { e.stopPropagation(); turnPage(area, by); };
    return b;
  };
  area.back = button('‹ Back', 'Previous page', -1);
  area.next = button('Next ›', 'Next page', 1);
  area.label = label;
  bar.append(area.back, label, area.next);
  el.after(bar);
  let turnedAt = 0;
  el.addEventListener('wheel', (e) => {
    if (area.pages < 2 || Math.abs(e.deltaY) < 8 || Date.now() - turnedAt < 350) return;
    turnedAt = Date.now();
    turnPage(area, Math.sign(e.deltaY));
  }, { passive: true });
  // Tabbing to something on another page makes the browser move there; settle on that whole page
  el.addEventListener('scroll', () => {
    const at = Math.round(el.scrollLeft / pageStep(el));
    if (Math.abs(el.scrollLeft - at * pageStep(el)) > 2 || at !== area.page) turnPage(area, at - area.page);
  });
  pagedAreas.push(area);
}
function pageStep(el) {
  const css = getComputedStyle(el);
  return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) + (parseFloat(css.columnGap) || 0);
}
function turnPage(area, by) {
  area.page = Math.max(0, Math.min(area.pages - 1, area.page + by));
  area.el.scrollLeft = area.page * pageStep(area.el);
  area.label.textContent = 'Page ' + (area.page + 1) + ' of ' + area.pages;
  area.back.disabled = area.page === 0;
  area.next.disabled = area.page === area.pages - 1;
}
function countPages(area) {
  const { el, bar } = area;
  const key = area.resetKey();
  const turned = key !== area.key;
  if (turned) { area.key = key; area.page = 0; }
  bar.classList.add('hidden');
  const count = () => Math.max(1, Math.round((el.scrollWidth - el.clientWidth) / pageStep(el)) + 1);
  area.pages = el.clientWidth ? count() : 1;
  if (area.pages > 1) {
    bar.classList.remove('hidden'); // takes a little room itself, so count again
    area.pages = count();
  }
  if (turned && area.startAt) area.page = area.startAt(area);
  turnPage(area, 0);
}

/** Trims the Ask screen one step at a time until it fits: tagline and empty chairs first, chair details next. */
function fitStart() {
  const view = document.getElementById('viewStart');
  if (!view || view.classList.contains('hidden')) return;
  const steps = ['fit-1', 'fit-2', 'fit-3', 'fit-4', 'fit-5', 'fit-6'];
  view.classList.remove(...steps);
  if (typeof orbsChanged === 'function' && orbsChanged(view)) renderCouncilTable();
  const room = () => {
    const shown = [...view.children].filter((c) => c.offsetHeight && getComputedStyle(c).position !== 'absolute');
    const used = shown.reduce((sum, c) => {
      const css = getComputedStyle(c);
      return sum + c.getBoundingClientRect().height + parseFloat(css.marginTop) + parseFloat(css.marginBottom);
    }, 0);
    return view.clientHeight - 8 - used;
  };
  const over = () => room() < 0;
  if (view.classList.contains('orbs')) {
    if (fitOrbs(view, room)) return placeOrbs();
    renderCouncilTable(); // no room for it after all, so the cards
  }
  for (const step of steps) {
    if (!over()) return;
    if (step !== 'fit-6') view.classList.remove(...steps); // the last one comes on top of the one before it
    view.classList.add(step);
  }
}
/** Shows as many workspaces as leave room for recent reviews; the rest are one click away in the list at the top. */
function fitRail() {
  const list = document.getElementById('railWorkspaces');
  const history = document.getElementById('railHistory');
  if (!list || !history) return;
  const rail = history.closest('aside');
  rail.classList.remove('snug-1', 'snug-2');
  // Kept, not made again on every look: a click on a button that is replaced halfway goes nowhere
  const more = list.querySelector('.rail-more') || document.createElement('button');
  more.style.display = 'none';
  const rows = [...list.children].filter((row) => row !== more);
  rows.forEach((row) => { row.hidden = false; row.style.display = ''; });
  const spare = rows.filter((row) => !row.classList.contains('active')).slice(1).reverse();
  let hidden = 0;
  more.type = 'button';
  more.className = 'rail-btn rail-more';
  more.style.color = 'var(--muted)';
  more.onclick = () => {
    const pick = document.getElementById('repoSelect');
    pick?.focus();
    try { pick?.showPicker(); } catch { /* the focused list opens with the keyboard */ }
  };
  for (const row of spare) {
    if (history.clientHeight >= 195) break; // the page buttons take about 25 of it
    if (!hidden && !more.isConnected) list.appendChild(more);
    more.style.display = '';
    row.style.display = 'none';
    more.textContent = ++hidden + ' more…';
  }
  for (const step of ['snug-1', 'snug-2']) if (history.clientHeight < 115) rail.classList.add(step);
}
function fitDialogs() {
  const steps = ['tight-1', 'tight-2', 'tight-3'];
  document.querySelectorAll('dialog[open]:not(.guide-dialog)').forEach((d) => {
    d.classList.remove(...steps);
    for (const step of steps) {
      if (d.scrollHeight <= d.clientHeight + 1) return;
      d.classList.remove(...steps);
      d.classList.add(step);
    }
  });
}

/** Ideas stay side by side while a whole one fits the screen, tightened a little if need be. If not, they stack. */
function fitIdeas() {
  const pages = document.getElementById('ideaPages');
  if (!pages?.clientWidth) return;
  pages.classList.remove('snug', 'stacked');
  const rows = [...pages.querySelectorAll('.idea-row')];
  pages.nextElementSibling.classList.toggle('hidden', rows.length < 2); // the page buttons take room too
  const split = () => rows.some((row) => row.getClientRects().length > 1);
  pages.classList.toggle('snug', split());
  if (pages.clientWidth < 620 || split()) pages.classList.replace('snug', 'stacked') || pages.classList.add('stacked');
}
function layoutScreen() {
  fitStart();
  fitLine();
  fitIdeas();
  fitRail();
  pagedAreas.splice(0, Infinity, ...pagedAreas.filter((a) => a.el.isConnected));
  pagedAreas.forEach(countPages);
  fitDialogs();
}
if (standaloneCfg) {
  document.body.classList.add('one-screen');
  const modeRow = Object.assign(document.createElement('div'), { className: 'mode-row' });
  document.querySelector('.intro').after(modeRow);
  const headerBrand = Object.assign(document.createElement('div'), { className: 'header-brand' });
  headerBrand.append(document.querySelector('.rail-brand'), document.querySelector('.motto'));
  document.querySelector('header.topbar .top-left').after(headerBrand);
  modeRow.append(document.getElementById('askModes'));
  setUpLead();
  let savedStyle = '';
  try { savedStyle = localStorage.getItem('council_style') || ''; } catch {}
  pickStyle('dark');
  pickStyle(/^[a-z]+$/.test(savedStyle) ? savedStyle : 'dark');
  document.querySelectorAll('.style-pick').forEach((b) => { b.onclick = () => pickStyle(b.dataset.styleId, true); });
  // Move the actual controls, so shortcuts, live labels and handlers stay in sync.
  const toolsMenu = document.getElementById('contextMenu');
  const plus = document.getElementById('attachDiffBtn');
  const reviewDepth = document.getElementById('depthSelect');
  const depthTrigger = document.createElement('div');
  depthTrigger.className = 'depth-trigger';
  const shortcuts = ['startLine','craftPromptBtn','clearDraftBtn'].map(id => {
    const control = document.getElementById(id);
    const anchor = document.createComment(id);
    control.before(anchor);
    return {control,anchor};
  });
  const tableView = document.getElementById('viewStart');
  let compactTools;
  function placeComposerTools() {
    const onTable = tableView.classList.contains('orbs');
    if (compactTools === onTable) return;
    compactTools = onTable;
    toolsMenu.classList.add('hidden');
    if (onTable) {
      shortcuts[0].control.querySelectorAll('button').forEach(b => b.style.display = '');
      toolsMenu.prepend(shortcuts[0].control,shortcuts[1].control);
      toolsMenu.append(shortcuts[2].control);
      renderWorkStart();
      reviewDepth.before(depthTrigger);
      depthTrigger.append(reviewDepth);
    } else if (depthTrigger.parentNode) {
      for (const {control,anchor} of shortcuts) anchor.after(control);
      depthTrigger.replaceWith(reviewDepth);
    }
  }
  new MutationObserver(placeComposerTools).observe(tableView,{attributes:true,attributeFilter:['class']});
  placeComposerTools();
  // The same view switch returns to the header outside the wide table.
  const viewSwitch = document.getElementById('tonePlainBtn').parentElement;
  const viewHome = document.createComment('View mode');
  viewSwitch.before(viewHome);
  function dockViewSwitch() {
    const dock = tableView.matches('.orbs:not(.snug,.hidden,.chatting)') &&
      !document.body.matches('.no-table,.picking') && modeRow.closest('.table-center-surface');
    if (dock && viewSwitch.parentElement !== dock) dock.append(viewSwitch);
    if (!dock && viewSwitch.parentElement !== viewHome.parentElement) viewHome.after(viewSwitch);
  }
  const dockObserver = new MutationObserver(dockViewSwitch);
  for (const target of [tableView,document.body]) dockObserver.observe(target,{attributes:true,attributeFilter:['class']});
  dockViewSwitch();
  plus.title = 'Add files, prompt help and more';
  plus.setAttribute('aria-label',plus.title);
  plus.setAttribute('aria-controls','contextMenu');
  const showExpanded = () => plus.setAttribute('aria-expanded',String(!toolsMenu.classList.contains('hidden')));
  new MutationObserver(showExpanded).observe(toolsMenu,{attributes:true,attributeFilter:['class']});
  showExpanded();
  toolsMenu.addEventListener('click',e => {
    if (e.target.closest('button')) toolsMenu.classList.add('hidden');
  });
  plus.parentElement.addEventListener('keydown',e => {
    if (toolsMenu.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      toolsMenu.classList.add('hidden');
      plus.focus();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const choices = [...toolsMenu.querySelectorAll('button:enabled')].filter(b => b.offsetWidth);
      if (!choices.length) return;
      e.preventDefault();
      const i = choices.indexOf(document.activeElement);
      choices[(i + (e.key === 'ArrowDown' ? 1 : i === -1 ? 0 : -1) + choices.length) % choices.length].focus();
    }
  });
  plus.parentElement.addEventListener('focusout',e => {
    if (e.relatedTarget && !plus.parentElement.contains(e.relatedTarget)) toolsMenu.classList.add('hidden');
  });
  ${orbitScript()}
  document.getElementById('railThemeLabel').textContent = 'Colors';
  document.querySelector('#railThemeBtn svg').innerHTML = '<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.1-1.2 1.4-2.3-.8-1.3 0-2.7 1.5-2.7H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01"/>';
  document.getElementById('railThemeBtn').onclick = (e) => {
    e.stopPropagation();
    toggleRail(false);
    document.getElementById('prefsMenu').classList.remove('hidden');
    document.querySelector('.style-pick[aria-pressed="true"]').focus();
  };
  document.querySelector('#viewReview .sticky-review-bar').appendChild(document.getElementById('reviewTools')).style.marginLeft = 'auto';
  const byId = (id) => document.getElementById(id);
  byId('closeModelsBtn').textContent = '‹ Back to table';
  // The decision and its button come first. Who did not answer, and how long it took, go with what each one said.
  byId('guidedSecondarySummary').after(byId('certaintyWhyBox'));
  byId('guidedSecondaryDetails').append(byId('reviewTelemetryStrip'));
  const missed = document.createElement('div');
  missed.id = 'missedMembers';
  byId('certaintyReason').after(missed);
  // Once the work is on, it is what someone came to see: the page it is on comes up, not the one above it
  const workNow = () => { const w = state.review?.work; return w ? [w.status, w.kept, w.next, state.review.workProblem].join() : ''; };
  pageArea(document.querySelector('#viewReview > .stage'), () => [state.review?.runId, reviewPage, state.activeRawSeatIdx, workNow()].join());
  pagedAreas.at(-1).startAt = (area) => pageWith(area, byId('workBox'));
  pageArea(byId('railHistory'), () => state.searchQuery || '');
  pageArea(byId('activityLogList'));
  document.querySelectorAll('.guide-body').forEach((el) => pageArea(el, () => [document.querySelector('.guide-tab.active')?.dataset.guideTab, state.review?.runId].join()));
  pageArea(document.querySelector('.dev-insp-body'), () => devInspectorTab + (state.review?.runId || ''));
  pageArea(byId('ideaPages'), () => state.ideaBoard?.rounds[0].at);
  ['modelsPages', 'proseBody', 'directConstraints', 'shipReqs', 'promptLibraryList', 'whereWereWeCard', 'shiplistContent'].forEach((id) => pageArea(byId(id)));

  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      layoutScreen();
      changes.takeRecords(); // our own changes need no second look
    });
  };
  const changes = new MutationObserver(later);
  changes.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  window.addEventListener('resize', later);
  document.fonts?.ready?.then(later);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
    const top = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('main.workspace');
    const area = pagedAreas.find((a) => a.pages > 1 && top.contains(a.el) && a.el.clientWidth);
    if (!area) return;
    e.preventDefault();
    turnPage(area, e.key === 'PageDown' ? 1 : -1);
  });
  later();
}

document.getElementById('inspectReasoningBtn')?.addEventListener('click', () => {
  if (standaloneCfg) return openReviewPage('views');
  const sec = document.getElementById('guidedSecondaryDetails');
  const full = document.getElementById('reviewFullDetails');
  if (sec) sec.open = true;
  if (full) full.classList.remove('hidden');
  sec?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
});

document.getElementById('challengeDecisionBtn')?.addEventListener('click', () => {
  if (typeof beginFollowUp === 'function') beginFollowUp();
});

let devInspectorTab = 'seats';
let devInspectorDismissed = (() => {
  try {
    const saved = localStorage.getItem('council_dev_inspector');
    return saved === 'open' ? false : saved === 'closed' ? true : null;
  } catch { return null; }
})();

function selectDevInspectorTab(tab) {
  devInspectorTab = tab || 'seats';
  document.querySelectorAll('#devInspectorPane [data-insp-tab]').forEach((b) => {
    const active = b.dataset.inspTab === devInspectorTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('#devInspectorPane [data-insp-pane]').forEach((p) => {
    p.classList.toggle('hidden', p.dataset.inspPane !== devInspectorTab);
  });
}

function renderDevInspector() {
  const pane = document.getElementById('devInspectorPane');
  const toggleBtn = document.getElementById('devInspectorToggleBtn');
  if (!pane) return;
  const isDev = state.detailLevel === 'technical' && state.surface !== 'companion';
  if (toggleBtn) toggleBtn.classList.toggle('hidden', !isDev);
  // Stay closed by default when empty, on non-review views, or on smaller windows; once clicked, user choice sticks
  const defaultClosed = !state.review || !['review', 'direct'].includes(state.view) || window.matchMedia?.('(max-width:1179px)').matches;
  const shouldOpen = isDev && !(devInspectorDismissed ?? defaultClosed);
  pane.classList.toggle('hidden', !shouldOpen);
  document.body?.classList.toggle('dev-inspector-open', shouldOpen);
  if (typeof wordInspectorButton === 'function') wordInspectorButton(shouldOpen);
  if (!shouldOpen) return;

  const r = state.review || null;
  const badge = document.getElementById('devInspRunBadge');
  if (badge) badge.textContent = r?.runId ? r.runId : (state.repoName || 'Ready');

  // 1. Seats pane
  const seatsEl = document.getElementById('devInspSeatsPane');
  if (seatsEl) {
    seatsEl.innerHTML = '';
    const raw = Array.isArray(r?.rawSeats) ? r.rawSeats : [];
    if (!raw.length && standaloneCfg && state.seats?.length) {
      drawSeatSetup(seatsEl);
    } else if (!raw.length) {
      const empty = document.createElement('div');
      empty.className = 'dev-insp-card sub';
      empty.textContent = 'Run a review on the Council Table to inspect individual model answers, timings, and dissent side-by-side here.';
      seatsEl.appendChild(empty);
    } else {
      raw.forEach((s) => {
        const card = document.createElement('div');
        card.className = 'dev-insp-card';
        const head = document.createElement('div');
        head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;';
        const who = document.createElement('strong');
        who.textContent = s.provider || s.id || 'Reviewer';
        const meta = document.createElement('span');
        meta.className = 'sub';
        meta.style.fontSize = '11px';
        meta.textContent = [
          s.model || '',
          s.roleLens && s.roleLens !== 'neutral' ? s.roleLens : '',
          s.durationMs ? formatDurationShort(s.durationMs) : '',
        ].filter(Boolean).join(' · ');
        head.append(who, meta);
        card.appendChild(head);
        const parsed = s.parsed || {};
        if (typeof parsed === 'string') {
          const body = document.createElement('div');
          body.className = 'dev-insp-answer';
          body.style.cssText = 'margin-top:6px;white-space:pre-wrap;line-height:1.45;';
          body.textContent = parsed;
          card.appendChild(body);
        } else {
          const body = document.createElement('div');
          body.className = 'dev-insp-answer';
          body.style.cssText = 'margin-top:6px;display:flex;flex-direction:column;gap:6px;line-height:1.45;';
          const summary = parsed.conclusion || parsed.summary || parsed.verdict || parsed.answer || '';
          if (summary) {
            const p = document.createElement('div');
            p.style.fontWeight = '600';
            p.textContent = String(summary);
            body.appendChild(p);
          }
          const findings = Array.isArray(parsed.findings) ? parsed.findings : [];
          if (findings.length) {
            const ul = document.createElement('ul');
            ul.style.cssText = 'margin:0;padding-left:16px;display:flex;flex-direction:column;gap:4px;';
            findings.forEach((f) => {
              const li = document.createElement('li');
              const sev = typeof f === 'object' && f?.severity ? '[' + String(f.severity).toUpperCase() + '] ' : '';
              const loc = typeof f === 'object' && f?.file ? ' (' + f.file + (f.line ? ':' + f.line : '') + ')' : '';
              const txt = typeof f === 'string' ? f : (f.title || f.issue || f.claim || f.detail || JSON.stringify(f));
              li.textContent = sev + txt + loc;
              ul.appendChild(li);
            });
            body.appendChild(ul);
          }
          const risks = Array.isArray(parsed.objections) ? parsed.objections : Array.isArray(parsed.risks) ? parsed.risks : [];
          if (risks.length) {
            const rDiv = document.createElement('div');
            rDiv.className = 'sub';
            rDiv.textContent = 'Watch-outs: ' + risks.map((x) => (typeof x === 'string' ? x : (x.point || x.reason || JSON.stringify(x)))).join(' · ');
            body.appendChild(rDiv);
          }
          if (!body.childNodes.length) {
            const fallback = document.createElement('div');
            fallback.className = 'sub';
            fallback.textContent = s.raw ? String(s.raw).slice(0, 400) : 'Structured response (open Raw JSON below).';
            body.appendChild(fallback);
          }
          card.appendChild(body);
          const rawDetails = document.createElement('details');
          rawDetails.className = 'dev-insp-raw';
          rawDetails.style.marginTop = '6px';
          const rawSum = document.createElement('summary');
          rawSum.className = 'sub';
          rawSum.style.cursor = 'pointer';
          rawSum.textContent = 'Raw JSON';
          const pre = document.createElement('pre');
          pre.className = 'dev-insp-pre';
          pre.textContent = JSON.stringify(parsed, null, 2);
          rawDetails.append(rawSum, pre);
          card.appendChild(rawDetails);
        }
        seatsEl.appendChild(card);
      });
    }
  }

  // 2. Files & Diff pane
  const filesEl = document.getElementById('devInspFilesPane');
  if (filesEl) {
    filesEl.innerHTML = '';
    const ctxCard = document.createElement('div');
    ctxCard.className = 'dev-insp-card';
    const wsLine = document.createElement('div');
    const wsStrong = document.createElement('strong');
    wsStrong.textContent = state.scope === 'general' ? 'General Workspace' : (state.repoName || 'Repository');
    const brSpan = document.createElement('span');
    brSpan.className = 'sub';
    brSpan.style.marginLeft = '6px';
    brSpan.textContent = state.branch ? '(' + state.branch + ')' : '';
    wsLine.append(wsStrong, brSpan);
    const provLine = document.createElement('div');
    provLine.className = 'sub';
    provLine.style.marginTop = '4px';
    provLine.textContent = r?.decisionBrief?.provenanceBadge || r?.evidenceProvenance?.note || 'No code attached to current view.';
    ctxCard.append(wsLine, provLine);
    filesEl.appendChild(ctxCard);

    const sentList = Array.isArray(r?.sentCode) ? r.sentCode : null;
    const diffEntry = sentList ? sentList.find((x) => x && x.kind === 'diff' && x.text) : null;
    if (diffEntry) {
      const dDet = document.createElement('details');
      dDet.className = 'dev-insp-card';
      dDet.open = true;
      const dSum = document.createElement('summary');
      dSum.style.cursor = 'pointer';
      dSum.textContent = 'Diff read by members' + (r?.manifest?.diffHunks ? ' (' + r.manifest.diffHunks + ' hunks)' : '');
      const dPre = document.createElement('pre');
      dPre.className = 'dev-insp-pre';
      dPre.textContent = diffEntry.text;
      dDet.append(dSum, dPre);
      filesEl.appendChild(dDet);
    } else if (r?.manifest?.diffHunks > 0) {
      const noDiff = document.createElement('div');
      noDiff.className = 'dev-insp-card sub';
      noDiff.textContent = 'Diff (' + r.manifest.diffHunks + ' hunks) — not kept for this run.';
      filesEl.appendChild(noDiff);
    }

    const files = Array.isArray(r?.manifest?.includedFiles)
      ? r.manifest.includedFiles
      : Array.isArray(r?.manifest?.files) ? r.manifest.files : [];
    if (files.length) {
      files.forEach((f) => {
        const label = typeof f === 'string' ? f : (f.path || f.name || 'file');
        const basePath = label.replace(/:\d+-\d+$/, '');
        const kept = sentList ? sentList.find((x) => x && x.kind === 'file' && (x.file === label || x.file === basePath)) : null;
        if (kept && kept.text) {
          const det = document.createElement('details');
          det.className = 'dev-insp-file';
          det.style.display = 'block';
          const sum = document.createElement('summary');
          sum.style.cursor = 'pointer';
          sum.textContent = label;
          const pre = document.createElement('pre');
          pre.className = 'dev-insp-pre';
          pre.style.marginTop = '6px';
          pre.textContent = kept.text;
          det.append(sum, pre);
          filesEl.appendChild(det);
        } else {
          const row = document.createElement('div');
          row.className = 'dev-insp-file';
          const p = document.createElement('span');
          p.textContent = label;
          const note = document.createElement('span');
          note.className = 'sub';
          note.textContent = 'Not kept for this run';
          row.append(p, note);
          filesEl.appendChild(row);
        }
      });
    } else if (!diffEntry) {
      const noFiles = document.createElement('div');
      noFiles.className = 'sub';
      noFiles.style.padding = '4px 2px';
      noFiles.textContent = 'No individual source files attached in this run.';
      if (r || !standaloneCfg || state.scope !== 'repo') filesEl.appendChild(noFiles);
      else filesEl.appendChild(sideNext(state.attachDiff ? 'Working changes go with your question' + (state.diffManifest?.estimatedTokens ? ' (~' + state.diffManifest.estimatedTokens + ' tokens)' : '') : 'Uncommitted changes since HEAD', state.attachDiff ? 'Leave out' : 'Attach diff', toggleCodeChangesContext));
    }
  }

  // 2b. Blackboard pane
  const bbEl = document.getElementById('devInspBlackboardPane');
  if (bbEl && typeof renderBlackboardInto === 'function') renderBlackboardInto(bbEl, r?.blackboard || null);

  // 3. Directive pane
  const dirEl = document.getElementById('devInspDirectivePane');
  if (dirEl) {
    dirEl.innerHTML = '';
    const d = state.directive;
    if (!d) {
      const card = document.createElement('div');
      card.className = 'dev-insp-card';
      const p = document.createElement('div');
      p.className = 'sub';
      p.textContent = r?.runId
        ? 'No directive generated for this review yet.'
        : 'Complete a review to prepare an executable directive here.';
      card.appendChild(p);
      if (r?.runId) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn primary';
        btn.style.cssText = 'margin-top:8px;font-size:12px;';
        btn.textContent = 'Generate Directive';
        btn.onclick = () => document.getElementById('fixSelectedBtn')?.click();
        card.appendChild(btn);
      }
      dirEl.appendChild(card);
    } else {
      const card = document.createElement('div');
      card.className = 'dev-insp-card';
      const rec = d.execution_recommendation;
      if (rec?.label) {
        const b = document.createElement('div');
        b.style.cssText = 'margin-bottom:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
        const pill = document.createElement('span');
        pill.className = 'exec-rec-badge ' + (rec.tier || 'balanced');
        pill.textContent = rec.label;
        const m = document.createElement('span');
        m.style.fontWeight = '600';
        m.textContent = Array.isArray(rec.models) ? rec.models.join(' · ') : '';
        b.append(pill, m);
        card.appendChild(b);
      }
      const pre = document.createElement('pre');
      pre.className = 'dev-insp-pre';
      pre.textContent = d.directive_body || '';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn primary';
      copyBtn.style.cssText = 'margin-top:8px;font-size:12px;';
      copyBtn.textContent = 'Copy Directive';
      copyBtn.onclick = () => document.getElementById('copyDirectBtn')?.click();
      card.append(pre, copyBtn);
      dirEl.appendChild(card);
    }
  }

  // 4. Chronicle pane
  const chrEl = document.getElementById('devInspChroniclePane');
  if (chrEl) {
    chrEl.innerHTML = '';
    const runs = getWorkspaceChronicleRuns();
    if (!runs.length) {
      const empty = document.createElement('div');
      empty.className = 'dev-insp-card sub';
      empty.textContent = 'No completed reviews in this workspace yet.';
      chrEl.appendChild(empty);
    } else {
      runs.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'session-chronicle-item';
        const dot = document.createElement('span');
        dot.className = 'session-chronicle-dot';
        const wrap = document.createElement('span');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;';
        const title = document.createElement('span');
        title.textContent = truncateWordsUi(item.doFirst || item.question || item.runId, 110);
        const sub = document.createElement('span');
        sub.className = 'sub';
        sub.style.cssText = 'font-size:10.5px;font-family:ui-monospace,monospace;';
        sub.textContent = item.runId + ' · ' + (item.respondedCount || 0) + '/' + (item.totalSeats || 0);
        wrap.append(title, sub);
        btn.append(dot, wrap);
        btn.onclick = () => openHistoricalRun(item.runId);
        chrEl.appendChild(btn);
      });
    }
  }
}

document.getElementById('devInspectorToggleBtn')?.addEventListener('click', () => {
  devInspectorDismissed = document.body.classList.contains('dev-inspector-open');
  try { localStorage.setItem('council_dev_inspector', devInspectorDismissed ? 'closed' : 'open'); } catch {}
  renderDevInspector();
});
document.getElementById('closeDevInspectorBtn')?.addEventListener('click', () => {
  devInspectorDismissed = true;
  try { localStorage.setItem('council_dev_inspector', 'closed'); } catch {}
  renderDevInspector();
});
document.querySelectorAll('#devInspectorPane [data-insp-tab]').forEach((btn) => {
  btn.addEventListener('click', () => selectDevInspectorTab(btn.dataset.inspTab));
});

function renderBlackboardInto(container, bb) {
  if (!container) return;
  container.innerHTML = '';
  if (!bb) {
    const empty = document.createElement('div');
    empty.className = 'dev-insp-card sub';
    empty.textContent = 'No Table Blackboard for this run yet. Ask for a second round to see reviewers keep or revise their positions on a compact shared blackboard.';
    container.appendChild(empty);
    return;
  }

  if (bb.tokenStats && bb.tokenStats.blackboardTokens > 0) {
    const statBar = document.createElement('div');
    statBar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;';
    const t1 = document.createElement('span');
    t1.className = 'telemetry-pill';
    t1.textContent = 'Blackboard: ~' + bb.tokenStats.blackboardTokens + ' tok';
    statBar.appendChild(t1);
    if (bb.tokenStats.savedPct > 0) {
      const t2 = document.createElement('span');
      t2.className = 'telemetry-pill savings';
      t2.textContent = '⚡ ' + bb.tokenStats.savedPct + '% smaller than full re-send';
      statBar.appendChild(t2);
    }
    container.appendChild(statBar);
  }

  if (Array.isArray(bb.settled) && bb.settled.length) {
    const sec = document.createElement('div');
    sec.className = 'bb-section';
    const h = document.createElement('h4');
    h.textContent = '✓ Locked / Settled Facts';
    sec.appendChild(h);
    bb.settled.forEach((s) => {
      const d = document.createElement('div');
      d.textContent = '• ' + s;
      sec.appendChild(d);
    });
    container.appendChild(sec);
  }

  if (Array.isArray(bb.clashes) && bb.clashes.length) {
    const sec = document.createElement('div');
    sec.className = 'bb-section';
    const h = document.createElement('h4');
    h.textContent = '⚡ Open Clashes';
    sec.appendChild(h);
    bb.clashes.forEach((c) => {
      const item = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = c.topic || 'Disagreement';
      item.appendChild(strong);
      if (Array.isArray(c.positions) && c.positions.length) {
        c.positions.forEach((p) => {
          const pl = document.createElement('div');
          pl.className = 'sub';
          pl.textContent = (p.reviewer || 'Reviewer') + ': ' + (p.stance || '');
          item.appendChild(pl);
        });
      }
      sec.appendChild(item);
    });
    container.appendChild(sec);
  }

  if (Array.isArray(bb.evidenceSlices) && bb.evidenceSlices.length) {
    const sec = document.createElement('div');
    sec.className = 'bb-section';
    const h = document.createElement('h4');
    h.textContent = 'Disputed Code Slices';
    sec.appendChild(h);
    bb.evidenceSlices.forEach((s) => {
      const lbl = document.createElement('div');
      lbl.className = 'sub';
      lbl.style.fontFamily = 'ui-monospace,monospace';
      lbl.textContent = s.file + ':' + s.startLine + '-' + s.endLine;
      const pre = document.createElement('pre');
      pre.className = 'dev-insp-pre';
      pre.textContent = s.snippet || '';
      sec.append(lbl, pre);
    });
    container.appendChild(sec);
  }

  if (Array.isArray(bb.deltas) && bb.deltas.length) {
    const sec = document.createElement('div');
    sec.className = 'bb-section';
    const h = document.createElement('h4');
    h.textContent = 'Table Deltas (Round 2)';
    sec.appendChild(h);
    bb.deltas.forEach((d) => {
      const card = document.createElement('div');
      card.className = 'bb-delta';
      const head = document.createElement('div');
      head.className = 'bb-delta-head';
      const who = document.createElement('strong');
      who.textContent = d.reviewer || 'Reviewer';
      const stance = document.createElement('span');
      const st = String(d.stance || 'WEIGHED IN').toUpperCase();
      stance.className = 'bb-stance ' + (st === 'REVISED' ? 'revised' : st === 'KEPT' ? 'kept' : 'other');
      stance.textContent = st;
      head.append(who, stance);
      const body = document.createElement('div');
      body.className = 'sub';
      body.textContent = d.summary || '';
      card.append(head, body);
      sec.appendChild(card);
    });
    container.appendChild(sec);
  }
}

/** The second round in plain words, for the Guided view. Developer has everything in the Inspector's Blackboard tab. */
function renderPlainBlackboardInto(container, plain) {
  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'bb-plain';
  const add = (parent, tag, text, className = '') => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const { minds, agreed, open, compared, missed } = plain;
  const count = minds.filter((m) => m.change === 'changed').length;
  const unclear = minds.some((m) => m.change === 'unclear');
  add(root, 'h3', count ? count + ' of ' + minds.length + ' changed their mind'
    : unclear ? 'Not everyone said if they changed their mind' : 'Nobody changed their mind');
  const said = { changed: ' changed its mind.', kept: ' kept its answer.', unclear: ' answered again.' };
  minds.forEach((m) => {
    const card = add(root, 'div', '', 'bb-mind ' + m.change);
    add(card, 'strong', m.reviewer + said[m.change]);
    card.append(' ' + m.why);
  });
  if (missed.length) add(root, 'p', missed.join(' and ') + ' did not answer this time.', 'sub');
  const list = (title, items, none) => {
    if (!items.length && !none) return;
    add(root, 'h4', title);
    if (!items.length) return add(root, 'div', none);
    const ul = add(root, 'ul', '');
    items.forEach((item) => add(ul, 'li', item));
  };
  if (!compared) add(root, 'p', 'Council could not compare the new answers, so the lists below are from the first round.', 'sub');
  list('What they agree on', agreed);
  list('Still open', open, compared ? 'Nothing that needs settling.' : '');
  container.appendChild(root);
}

function openBlackboardDialog() {
  const dlg = document.getElementById('blackboardDialog');
  const body = document.getElementById('blackboardDialogBody');
  const bb = state.review?.blackboard;
  if (!bb?.plain) return;
  renderPlainBlackboardInto(body, bb.plain);
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeBlackboardDialog() {
  const dlg = document.getElementById('blackboardDialog');
  if (!dlg) return;
  if (typeof dlg.close === 'function' && dlg.open) dlg.close();
  else dlg.removeAttribute('open');
}

document.getElementById('watchBlackboardBtn')?.addEventListener('click', openBlackboardDialog);
document.getElementById('closeBlackboardBtn')?.addEventListener('click', closeBlackboardDialog);
document.getElementById('doneBlackboardBtn')?.addEventListener('click', closeBlackboardDialog);
document.getElementById('blackboardDialog')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeBlackboardDialog();
});

renderAll();
restoreTabState();
</script>
</body>
</html>`;
}

export function renderMcpAppHtml(defaultState = {}, defaultProviders = {}, knownWorkspaces = []) {
  return renderInteractiveFlightCard({ ...defaultState, surface: 'companion' }, defaultProviders, knownWorkspaces);
}

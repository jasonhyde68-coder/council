import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { pipeline } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { MODEL_CATALOG, renderInteractiveFlightCard } from './card-ui.mjs';
import { buildContextPacket, filterGitDiff, formatPreviewManifest, filesForCouncil, filesForLead, findBase, findWork, isExcludedPath, listProjectFiles, loadCouncilIgnore, otherFiles, readNamed, scanSecrets, suggestFiles } from './context.mjs';
import {
  buildVarianceSeats,
  checkImageCompatibility,
  checkProviderStatus as readProviderStatus,
  describeAskCost,
  fanOutBlind, reviewWithoutProject,
  findLocalClaudeExe,
  findLocalCodexExe,
  lookForCodexApp,
  findLocalAgyExe,
  forgetAccount,
  resolveSecretKey,
  appToSignIn,
  noteSignedIn,
  askPlansWhatIsLeft,
  validateImages,
} from './providers.mjs';
import {
  evaluateEvidenceVerification,
  generateDirective,
  listRecentRuns,
  loadSavedRun,
  prepareNextAction,
  renderDecisionBrief,
  saveFix,
  saveLeadStep,
  searchSavedRuns,
  synthesizeAndSave,
} from './synthesizer.mjs';
import { computeNextAction } from './orchestrator.mjs';
import { appToOffer } from './desktop-app.mjs';
import { SPACE_PICTURES } from './space-look.mjs';
import { afterOpening, OPENING_FAILED, openingHtml } from './opening.mjs';
import { lookUpChanges } from './sessions.mjs';
import { appsHere, connectAndTry, tryApps } from './setup.mjs';
import { outsideDoor } from './outside.mjs';
import { askAgain, isGeneral as isGeneralRun, rememberAsk } from './ask-again.mjs';
import { askForIdeas, ideaCast } from './ideas.mjs';
import { addToTrail, dropTrail } from './trail.mjs';
import { dropNote, keepNote, notesScript, pageNotes } from './page-notes.mjs';
import { addToStep, alonePoints, approveStep, tweakStep, findsForPage, lookUpFinds, whoLooks, withAdded } from './finds.mjs';
import { lookAtWork } from './second-look.mjs';
import { fileChange, workTree } from './work-tree.mjs';
import { attachWork, canCopy, checkerFor, WORK_LIMIT_MIN, checkPoints, commitChanges, copyNow, copyToOpen, discardWork, keepWork, showWork, someoneWorks, startApprovedWork, readWork, testWork, workChanges, workerFor, workerReady } from './do-work.mjs';
import { askAnswered, nameAsk, startAsk } from './asks.mjs';
import { changeNotes, putAway, putBack } from './sessions.mjs';
import { splitPoint } from './still-needed.mjs';

/** So many things at most in one "Fix these", and in one check of what is still open. */
const MOST_AT_ONCE = 8;
const MOST_CHECKED = 30;
import {
  exportRunJournal,
  loadJournalMeta,
  markDone,
  toggleRunPin,
  toggleRunStar,
} from './journal.mjs';
import { findBrowser, htmlToPdf } from './pdf.mjs';
import { folderFacts } from './folder-facts.mjs';
import { findEditors, openInEditor } from './open-editor.mjs';
import { executeReconvene, prepareReconvenePreview } from './reconvene.mjs';
import { sessionOf, sessionPage } from './save-session.mjs';
import {
  buildPromptCraftQuestion,
  deletePrompt,
  listPrompts,
  recordPromptUse,
  savePrompt,
  togglePromptFavorite,
} from './prompts.mjs';
import { deleteTeam, listTeams, saveTeam } from './teams.mjs';
import {
  detectTaskTopic,
  loadModelIntel,
  loadVerifyStats,
  recordVerificationOutcome,
  refreshModelIntel,
} from './model-intel.mjs';
import {
  captureIdea,
  linkIdeaArtifact,
  loadIdeasInbox,
  loadShiplist,
  recordIdeaCheckIn,
  saveIdeaRound,
  searchWorkspaceMemory,
  updateIdeaStatus,
  upsertShiplistItem,
  whereWereWe,
} from './shiplist.mjs';
import { currentPricing, formatUsageOneLiner, getUsageSummary } from './usage.mjs';
import { findDropped } from './find-folder.mjs';
import { canPickFolder, pickFolder } from './pick-folder.mjs';
import { appIcon } from './flow-page.mjs';
import { filesNow } from './newest.mjs';
import { askLead, leadFor, leadSeat } from './how-to.mjs';
import { addToChat, changeYou, dropWant, letRead, loadChats, loadWants, loadYou, markTurn, rememberRead, saidBefore, talkToLead, WANTS_HEAD } from './lead-chat.mjs';
import { leftToDo } from './left-to-do.mjs';
import { whatWent } from './journey.mjs';
import { heldStep } from './put-together.mjs';
import { keyDesk } from './key-file.mjs';
import { serviceDesk } from './own-service.mjs';
import { checkRounds, prepareProjectCheck, runProjectCheck, whoChecks } from './project-check.mjs';
import { aboutMyFiles, filesRead } from './your-work.mjs';
import { openBrowserUrl } from './open-table.mjs';
import { askWhoIsSignedIn, signInDesk } from './sign-in.mjs';
import { chosenLens, deleteLens, forCouncil, lensesToPick, saveLens } from './lenses.mjs';
import { getOpenRouterModels, openRouterPrices } from './plan-models.mjs';
import {
  addTrustedWorkspace,
  appendTaskDecision,
  captureRepoSnapshot,
  detectChildGitRepos,
  detectHostIde,
  enforceProviderCeiling,
  getCouncilHome,
  getLastActiveSession,
  isOverbroadRoot,
  listKnownWorkspaces,
  loadDeveloperMemory,
  loadTrustedWorkspaces,
  mergeVerifiedTask,
  resolveAskPreflight,
  resolveAuthorizedWorkspace,
  resumeWorkspaceTask,
  saveDeveloperMemory,
  findTable,
  hostLeads,
  saveTaskVerification,
  sessionIsOld,
  whoMayAnswer,
  setCouncilPaused,
  startWorkspaceTask,
} from './workspace.mjs';

/** How long the opening screen waits for what is left of each plan. */
const PLANS_FIRST_MS = 4000;

const FILES = filesNow(); // what this Council was started from

/** What someone sees who came by another address: why, and the way to the right one. Holds nothing of theirs. */
const renderWrongAddressHtml = (port) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Council</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#003740;color:#eef7f8;font:16px/1.5 system-ui,sans-serif}main{max-width:430px;padding:24px;text-align:center}h1{margin:0 0 10px;font-size:23px}p{margin:0 0 20px}a{display:inline-block;padding:10px 20px;border-radius:10px;background:#fe6700;color:#00262c;font-weight:700;text-decoration:none}</style></head>
<body><main><h1>Council is at another address</h1><p>It only opens at this computer's own address. That keeps other websites away from your questions and files.</p><a href="http://127.0.0.1:${port}/">Open Council</a></main></body></html>`;

/**
 * Starts the standalone local Council web app (loopback 127.0.0.1 only,
 * CSRF-protected via per-launch session token, sharing ~/.council/ with all IDEs).
 */
export function startStandaloneWebApp({
  port = 4173,
  allowedWorkspaces = null,
  councilHome = getCouncilHome(),
  openBrowser = false,
  remoteAuth = false,
  offerApp = appToOffer,
  appsHome, // where the other AI apps keep their settings; this person's own folder unless a test says otherwise
  chooseFolder = canPickFolder() ? pickFolder : null, // tests stand in for the person here
  outside = {}, // where the door for chats such as ChatGPT stands, and who answers there; tests bring their own
  makeRoom = null, // ends this Council, so that a newer one can take its place. Only the app that a shortcut opens has it
  changed = () => filesNow() !== FILES, // whether Council was updated since this one started
  standIns = null, // tests put made-up members, a made-up worker, made-up sign-ins and made-up plans here: { callers, providers, doWork, signIn, whatIsLeft, makePdf }. No request can reach it.
} = {}) {
  const callers = standIns?.callers || null;
  const keyring = standIns ? standIns.keys || null : keyDesk({ using: (env) => resolveSecretKey([env]) });
  const service = standIns ? standIns.service || null : serviceDesk({ changed: () => forgetAccount('custom') });
  const door = outsideDoor({ councilHome, ...outside });
  const checkProviderStatus = () => standIns?.providers || readProviderStatus();
  const whatIsLeft = async (how) => (standIns ? standIns.whatIsLeft?.() : askPlansWhatIsLeft(how));
  const signIns = signInDesk(standIns ? standIns.signIn || { find: () => null } : {
    find: appToSignIn,
    signedIn: (id, yes, { sameAccount }) => {
      noteSignedIn(id, yes);
      if (!sameAccount) forgetAccount(id);
    },
  });
  const whoIsIn = async (ids) => { if (!standIns) await askWhoIsSignedIn({ find: appToSignIn, signedIn: noteSignedIn, ids }).catch(() => {}); };
  const editors = standIns ? standIns.editors || [] : findEditors();
  const canWork = standIns?.doWork ? { ready: () => true } : {};
  const atThisComputer = (req) => /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host || '');
  // The folder window opens on this computer, so only a page on this computer offers it. A Council that was started for
  // certain folders keeps to those.
  const canBrowse = (req) => Boolean(chooseFolder) && !allowedWorkspaces?.length && !process.env.COUNCIL_ALLOWED_WORKSPACES && atThisComputer(req);
  const sessionToken = crypto.randomBytes(16).toString('hex');
  const initialPairingCode = remoteAuth
    ? `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    : null;
  let activePairingCode = initialPairingCode;
  const pairedDevices = new Set();
  let failedPairAttempts = 0;
  let pairBlockedUntil = 0;

  async function readBoundedBody(req, maxBytes) {
    let total = 0;
    const chunks = [];
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        const err = new Error('Request payload too large.');
        err.statusCode = 413;
        throw err;
      }
      chunks.push(buf);
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  function parseCookies(header = '') {
    const out = {};
    String(header || '').split(';').forEach((part) => {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const key = part.slice(0, idx).trim();
        const rawVal = part.slice(idx + 1).trim();
        try {
          out[key] = decodeURIComponent(rawVal);
        } catch {
          out[key] = rawVal;
        }
      }
    });
    return out;
  }

  function isDevicePaired(req) {
    if (!remoteAuth) return true;
    const cookies = parseCookies(req.headers?.cookie || '');
    return Boolean(cookies.council_device && pairedDevices.has(cookies.council_device));
  }

  function renderPairScreenHtml() {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#003740" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="icon" type="image/svg+xml" href="/icon.svg" />
<title>Pair Device — Council</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#003740;color:#f1f9fb;font-family:system-ui,-apple-system,sans-serif;padding:20px;}
  .card{width:min(380px,100%);background:#004857;border:1px solid #16616e;border-radius:16px;padding:24px;text-align:center;}
  h1{font-size:20px;margin:12px 0 6px;}
  p{font-size:13px;color:#a3d0d9;margin:0 0 16px;line-height:1.5;}
  input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #16616e;background:#002934;color:#fff;font-size:16px;text-align:center;letter-spacing:.14em;text-transform:uppercase;margin-bottom:12px;}
  button{width:100%;padding:11px;border-radius:10px;border:0;background:#fe6700;color:#002934;font-weight:650;font-size:14px;cursor:pointer;}
  #err{color:#ffa3ae;font-size:12.5px;margin-top:10px;min-height:18px;}
</style>
</head>
<body>
<div class="card">
  <img src="/icon.svg" width="52" height="52" alt="Council" />
  <h1>Pair this device</h1>
  <p>Enter the one-time pairing code shown in your Council terminal to unlock remote access.</p>
  <form id="pairForm">
    <input id="codeInput" type="text" placeholder="XXXX-XXXX" autocomplete="one-time-code" required />
    <button type="submit">Pair Device</button>
  </form>
  <div id="err" role="alert"></div>
</div>
<script>
document.getElementById('pairForm').onsubmit = async (e) => {
  e.preventDefault();
  const code = document.getElementById('codeInput').value.trim();
  const res = await fetch('/api/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
  const data = await res.json();
  if (res.ok && data.ok) { location.reload(); }
  else { document.getElementById('err').textContent = data.error || 'Invalid pairing code.'; }
};
</script>
</body>
</html>`;
  }
  // Bind confirmation to the exact local packet and repository shown in the preview.
  /** What the members may read here without asking again: names each of them got before, and what was kept back from all of them. */
  const EVERYONE = 'council';
  const letMembersRead = (repo, providers) => {
    const { none, back } = letRead(repo, councilHome, EVERYONE);
    return { none, back, all: (names) => providers.length > 0 && providers.every((p) => letRead(repo, councilHome, p).all(names)) };
  };
  const previewKey = packet => crypto.createHash('sha256')
    .update(JSON.stringify([packet.manifest.repoPath, packet.text, ...(packet.lens ? [packet.lens] : [])])).digest('hex');
  const hasChanges = (repo) => {
    try {
      return Boolean(execFileSync('git', ['status', '--porcelain', '--untracked-files=no', '--', '.'],
        { cwd: repo, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim());
    } catch { return false; }
  };
  const onDisk = (repo, file) => fs.existsSync(path.join(repo, file.replace(/:\d+-\d+$/, '')));
  /** When members ask to see code, finds the files and names them on the step, so the yes covers exactly what is sent. */
  const nameSources = (action, repo) => {
    if (action?.type !== 'collect_and_reconvene' || action.payload.commitSha || !repo || repo === '__general__') return action;
    const { files, missingContext, originalQuestion } = action.payload;
    const real = files.filter((f) => onDisk(repo, f));
    // Cut to what fits, so a file they said yes to is never left out later for being too long
    const named = real.some((f) => /:\d+-\d+$/.test(f)) ? [] : readNamed(repo, real, [originalQuestion, action.headline].join('\n'));
    action.payload.files = named.length ? named : real.length ? real : suggestFiles(repo, [originalQuestion, action.headline, ...missingContext].join('\n'));
    // Finished work is not in the latest changes any more, so show what this branch adds instead
    if (action.payload.diffMode === 'head' && !hasChanges(repo) && findBase(repo)?.commits) action.payload.diffMode = 'branch';
    const latest = action.payload.diffMode === 'head';
    if (action.payload.files.length) {
      action.steps[0] = `Show the members these files: ${action.payload.files.join(', ')}${!latest ? ', and your work on this branch' : hasChanges(repo) ? ', and your latest changes' : ''}.`;
    }
    return action;
  };
  const sameFolder = (a,b) => Boolean(a && b) && (a === '__general__' || b === '__general__'
    ? a === b : path.relative(a,b) === '');
  const liveUiState = {
    rev: 1,
    owner: null,
    workspacePath: null,
    view: 'start',
    activity: 'idle',
    activityMessage: '',
    liveProgress: null,
    review: null,
    directive: null,
    verification: null,
    proseMarkdown: '',
    updatedAt: new Date().toISOString(),
  };

  const publishLive = (patch = {}) => {
    Object.assign(liveUiState, patch, {
      rev: liveUiState.rev + 1,
      updatedAt: new Date().toISOString(),
    });
  };

  /** The questions members are at right now, so the person who asked can stop one. */
  const stops = new Map();

  const resolveRepo = (repoPath) => {
    const explicit = Array.isArray(allowedWorkspaces) && allowedWorkspaces.length ? allowedWorkspaces : null;
    const repo = resolveAuthorizedWorkspace(repoPath || '', explicit, { councilHome });
    if (repo !== '__general__') opened.add(repo);
    return repo;
  };
  /** Checks of what is still open that are going on now, or how the last one went wrong, by project. */
  const checks = new Map();
  /** Whether an AI can work here, for showing a name. It is looked at again when "Fix it" is pressed. */
  const able = new Map();
  const whatIsWaiting = (repo, toLookUp) => {
    const left = leftToDo({ repo, councilHome, toLookUp, mine: (folder) => sameFolder(folder || '__general__', repo) });
    // Who would take each one is known before anyone presses "Fix it": an AI that already saw the answer it came from
    const ready = (provider) => {
      const known = able.get(provider);
      if (known && Date.now() - known.at < 20_000) return known.is;
      const is = (canWork.ready || workerReady)(provider);
      able.set(provider, { is, at: Date.now() });
      return is;
    };
    const points = repo === '__general__' ? [] : left.needed.flatMap((s) => (s.runId ? s.points : [])).filter((p) => p.kind === 'agreed' || p.kind === 'warned' || p.canStart);
    // A next step that waits for a yes can be solved by now too, so it can be looked up like the rest
    const steps = repo === '__general__' ? [] : left.waiting.filter((w) => w.state === 'yes' && w.runId);
    if ((points.length || steps.length) && (left.sessions.some((s) => s.commits.length) || canCopy(repo))) {
      const seen = new Map(left.allowed);
      for (const w of steps) {
        const worker = workerFor({ allowedProviders: seen.get(w.runId) || [], synthesis: {} }, w.step, ready);
        if (worker) w.worker = { id: worker.id, name: worker.name, provider: worker.provider, second: worker.second };
      }
      for (const p of points) {
        const worker = workerFor({ allowedProviders: seen.get(p.key.split('#')[0]) || [], synthesis: {} }, p.what, ready);
        if (worker) p.worker = { id: worker.id, name: worker.name, provider: worker.provider, second: worker.second };
      }
    }
    if (left.bring) left.bring.worker = points.find((p) => p.key === left.bring.key)?.worker;
    const { allowed, ...rest } = left;
    return { ...rest, checking: checks.get(repo) || null, you: loadYou(councilHome).notes };
  };
  /** One thing found in a saved answer, as it was said there. The page only names it. */
  const foundPoint = (key, repo) => {
    const [, runId, kind, i] = String(key).match(/^([\w.-]+)#(agreed|warned|look)(\d+)$/) || [];
    const run = runId && loadSavedRun(runId);
    if (!run || !sameFolder(run.workspacePath || '__general__', repo)) throw new Error('That belongs to another project.');
    if (kind === 'look') {
      const look = readWork(runId)?.look, seen = look?.found?.[Number(i)];
      if (!seen) throw new Error('That is not in this answer any more.');
      return { key, kind: 'warned', what: seen.what, where: seen.where || '', by: look.name, runId, question: run.question || '', allowed: run.allowedProviders || [] };
    }
    const item = run.synthesis?.[kind === 'agreed' ? 'agree' : 'only_one']?.[Number(i)];
    if (!item?.point) throw new Error('That is not in this answer any more.');
    const { where, what } = splitPoint(item.point);
    return { key, kind, what, where: item.codeCheck?.where || where, by: (item.reviewers || []).join(', ') || item.reviewer || '', runId, question: run.question || '', allowed: run.allowedProviders || [] };
  };
  /**
   * Adds what just happened to the ideas it belongs to: the one someone came from, and the ones that already hold the
   * answer it follows from. `change` says what is new for one idea. What went wrong comes back in words for the page,
   * because by now the answer or the work is there, and that must not be lost over a note about it.
   */
  const addToIdeas = (repo, { goalId = '', after = '' }, change) => {
    const scope = repo === '__general__' ? 'general' : 'repo';
    try {
      const goals = loadShiplist(repo, councilHome, scope).items;
      if (goalId && !goals.some((g) => g.id === goalId)) return 'The idea this belongs to is not in this project any more.';
      for (const g of goals.filter((it) => it.id === goalId || (after && it.runIds?.includes(after)))) {
        const patch = change(g);
        if (patch) linkIdeaArtifact({ ...patch, repoPath: repo, scope, goalId: g.id, councilHome });
      }
      return '';
    } catch (err) {
      return `This could not be added to your idea: ${err?.message || err}`;
    }
  };
  /** What the page needs next to an answer: the work so far, who could do the step, and what is known about what one member saw. */
  const attachAll = (review, run) => {
    attachWork(review, withAdded(run), canWork);
    if (run.judgeModel && run.judgeModel !== 'deterministic') review.comparedBy = String(run.judgeModel).split(' ')[0].toLowerCase();
    review.finds = findsForPage(run, { ...canWork, canRead: Boolean(run.workspacePath) && run.workspacePath !== '__general__' && canCopy(run.workspacePath) });
    if (review.finds.added.length || review.finds.tweak) {
      review.doFirst = review.finds.step;
      if (review.decisionBrief?.nextAction?.headline === run.synthesis?.do_first) review.decisionBrief.nextAction.headline = review.finds.step;
    }
    if (review.finds.tweak) review.agreedStep = run.synthesis?.do_first || '';
    const alone = new Set(alonePoints(run).map((p) => p.i));
    if (run.lens) review.lens = { id: run.lens.id, name: run.lens.name, form: run.lens.form || '' };
    if (review.onlyOne) review.onlyOne = review.onlyOne.map((o, i) => (alone.has(i) ? o : { ...o, putBack: true }));
    return review;
  };
  /** Hands an approved step to its worker under the rules of this project, and notes it on the idea it belongs to. */
  const startWork = ({ run, repo, worker, args, goOn = false, repair = false }) => {
    const state = resumeWorkspaceTask({ repoPath: repo, sessionId: args.session_id || '', workstreamId: args.workstream_id || '', readOnly: true, councilHome });
    const preflight = resolveAskPreflight({ state, requestedModels: [worker.provider], ...myMembers() });
    if (preflight.blocked) throw new Error(preflight.reason);
    // Somebody this project may not be shown to does not look at it either. The work is then done without a second look
    const second = checkerFor(run, worker, canWork.ready);
    const may = second && !resolveAskPreflight({ state, requestedModels: [second.provider], ...myMembers() }).blocked;
    const { work } = startApprovedWork({
      run,
      repoPath: repo,
      worker,
      constraints: state.effectiveConstraints || [],
      wants: loadWants(repo, councilHome).map((w) => w.what),
      protectedPaths: state.task?.protectedPaths || [],
      goOn,
      repair,
      look: may ? { by: second, at: lookAtWork } : null,
      ...(standIns?.doWork ? { doWork: standIns.doWork } : {}),
      onDone: (w) => {
        if (!state.task?.taskId) return;
        appendTaskDecision(repo, state.task.taskId, {
          type: 'work',
          runId: run.runId,
          branch: w.details?.branch || '',
          summary: w.summary ? `${w.worker}: ${w.summary.changed} ${w.summary.proof}` : w.problem,
        }, councilHome);
      },
    });
    const notLinked = work.status !== 'working' ? ''
      : addToIdeas(repo, { goalId: args.goal_id, after: run.runId }, () => ({ ...(args.goal_id ? { runId: run.runId } : {}), stage: 'authorized' }));
    return { work, notLinked };
  };
  /** The chat as its page needs it: with who would do the last step, so that is known before saying yes. */
  const chatForPage = (chat) => {
    const last = chat?.turns.at(-1);
    if (!last?.canDo || last.workRunId) return chat || null;
    const worker = workerFor({ allowedProviders: last.canDo, synthesis: {} }, last.next, canWork.ready);
    return worker ? { ...chat, turns: [...chat.turns.slice(0, -1), { ...last, worker }] } : chat;
  };
  /** One stretch of someone using Council, as their page names it. */
  const visitOf = (args) => String(args.visit || '').slice(0, 40);
  /** An answer challenges an idea once. A later question about it does not undo that it was approved or built. */
  const answered = (runId, doFirst) => (g) => ({ runId, nextAction: doFirst || '', ...(g.stage === 'observed' ? { stage: 'proposed' } : {}) });
  /** Every project Council remembers, plus the ones opened since it started, which may be new here. */
  const opened = new Set();
  const listProjects = () => {
    const list = listKnownWorkspaces(councilHome);
    for (const repo of opened) {
      if (fs.existsSync(repo) && !list.some((w) => sameFolder(w.path, repo))) list.push({ name: path.basename(repo), path: repo });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  };

  const buildStructured = (state, providers, extra = {}) => {
    const devMem = loadDeveloperMemory(councilHome);
    const isGeneral =
      state.task?.scope === 'general' ||
      state.snapshot?.repoPath === '__general__' ||
      state.snapshot?.branch === 'general';
    const targetRepo = isGeneral ? '__general__' : state.snapshot?.repoPath || '';
    const liveMatchesWorkspace =
      Boolean(liveUiState.workspacePath) && sameFolder(liveUiState.workspacePath, targetRepo);
    const liveMatchesSession =
      !extra.sessionId || !liveUiState.owner || liveUiState.owner === extra.sessionId;
    const canShareLive = liveMatchesWorkspace && liveMatchesSession;
    return {
      liveRev: liveUiState.rev,
      view: extra.view || (canShareLive ? liveUiState.view : 'start') || 'start',
      activity: canShareLive ? liveUiState.activity : 'idle',
      activityMessage: canShareLive ? liveUiState.activityMessage : '',
      liveProgress: canShareLive ? liveUiState.liveProgress : null,
      taskId: state.task?.taskId || null,
      workstreamId: state.task?.workstreamId || state.task?.taskId || null,
      trackingMode: state.task?.trackingMode || null,
      worktreePath: state.task?.worktreePath || null,
      branchStatus: state.task?.branchStatus || null,
      childRepos: !isGeneral && state.snapshot?.branch === 'no-git' ? detectChildGitRepos(targetRepo) : [],
      ambiguousOwnership: Boolean(state.ambiguousOwnership),
      scope: isGeneral ? 'general' : state.task?.scope || 'repo',
      repoPath: isGeneral ? '' : state.snapshot?.repoPath || '',
      repoName: state.snapshot?.repoName || 'General Workspace',
      branch: state.snapshot?.branch || 'general',
      modelIntel: loadModelIntel(councilHome),
      knownWorkspaces: listProjects(),
      resumedFromGlobal: Boolean(state.resumedFromGlobal),
      paused: Boolean(state.paused || state.task?.paused || devMem.paused),
      detailLevel: devMem.detailLevel || 'plain',
      layoutMode: devMem.layoutMode || 'inline',
      hostIde: detectHostIde(null),
      objective: state.task?.objective || '',
      tier: state.task?.preset || state.task?.strengthRecommendation?.tier || 'balanced',
      seats: [], // the page has its members, and an earlier session does not change them
      sessionOld: sessionIsOld(state),
      quorum: state.task?.quorum || 2,
      boundaries: state.effectiveConstraints || [],
      providers,
      usage: getUsageSummary(councilHome),
      usageOneLiner: formatUsageOneLiner(getUsageSummary(councilHome)),
      prompts: listPrompts({ councilHome }),
      journalMeta: loadJournalMeta(councilHome),
      recentRuns: listRecentRuns({ limit: 15 }),
      review: extra.review !== undefined ? extra.review : canShareLive ? liveUiState.review : null,
      directive: extra.directive !== undefined ? extra.directive : canShareLive ? liveUiState.directive : null,
      verification: extra.verification !== undefined ? extra.verification : canShareLive ? liveUiState.verification : null,
      proseMarkdown: extra.proseMarkdown !== undefined ? extra.proseMarkdown : canShareLive ? liveUiState.proseMarkdown : '',
      driftAlerts: state.driftAlerts || [],
      nextAction: state.nextAction || computeNextAction(state),
    };
  };

  /** The lens somebody chose. One they removed since then still counts for the talk or answer it was chosen for. */
  function selectedLens(args, repo, previous = null) {
    const parent = args.parent_run_id ? loadSavedRun(args.parent_run_id) : null;
    const before = [parent?.lens && sameFolder(repo, parent.workspacePath) && parent.lens, previous];
    return chosenLens({ said: Object.hasOwn(args, 'lens_id'), id: args.lens_id, before, home: councilHome });
  }
  const myMembers = () => { const { preferredSeats, preferredSeatsAt } = loadDeveloperMemory(councilHome); return { preferredSeats, preferredSeatsAt }; };
  async function dispatchTool(name, args = {}) {
    if (name === 'council_lenses') {
      const { op = 'list', id, version, name: title, text } = args;
      if (op === 'save') return { structuredContent: { lens: saveLens({ id, version, name: title, text }, councilHome) } };
      if (op === 'delete') deleteLens(id, version, councilHome);
      else if (op !== 'list') throw new Error('Unknown lens action.');
      return { structuredContent: { lenses: lensesToPick(councilHome) } };
    }
    if (name === 'council_workspace_view') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const scope = repo === '__general__' ? 'general' : 'repo';
      if (args.attach) saveDeveloperMemory({ lastFolder: repo }, councilHome); // where Council opens next time
      const local = resumeWorkspaceTask({
        repoPath: repo,
        scope,
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        readOnly: true,
        fallbackToLastActive: false,
        allowedWorkspaces,
        councilHome,
      });
      let targetRunId = args.run_id || '';
      if (!targetRunId) {
        const repoRuns = listRecentRuns({ limit: Infinity }).filter((r) => sameFolder(r.workspacePath, repo));
        if (args.session_id) {
          targetRunId = repoRuns.find((r) => r.sessionId === args.session_id)?.runId || '';
        } else {
          targetRunId = repoRuns[0]?.runId || '';
        }
      }
      const review = targetRunId
        ? (await dispatchTool('council_open_run', { run_id: targetRunId, folder: repo })).structuredContent.review
        : null;
      return {
        structuredContent: {
          scope,
          repoPath: scope === 'general' ? '' : repo,
          repoName: local.snapshot.repoName,
          branch: local.snapshot.branch,
          childRepos: scope === 'repo' && local.snapshot.branch === 'no-git' ? detectChildGitRepos(repo) : [],
          taskId: local.task?.taskId || null,
          workstreamId: local.task?.workstreamId || local.task?.taskId || null,
          trackingMode: local.task?.trackingMode || null,
          worktreePath: local.task?.worktreePath || null,
          branchStatus: local.task?.branchStatus || null,
          ambiguousOwnership: Boolean(local.ambiguousOwnership),
          driftAlerts: local.driftAlerts || [],
          boundaries: local.effectiveConstraints || [],
          review,
          left: whatIsWaiting(repo),
          savedObjective: sessionIsOld(local) ? '' : local.task?.objective || '',
          sessionOld: sessionIsOld(local),
          lastActiveSession: local.task
            ? { scope, workspacePath: repo, taskId: local.task.taskId, objective: local.task.objective }
            : null,
        },
      };
    }
    if (name === 'council_stop') {
      const going = stops.get(args.session_id);
      going?.abort();
      return { structuredContent: { stopped: Boolean(going) } };
    }
    if (name === 'council_live_state') {
      if (args.progress_only) {
        if (!args.session_id || args.session_id !== liveUiState.owner || args.since_rev === liveUiState.rev)
          return {structuredContent:{unchanged:true}};
        const {rev, activity, liveProgress} = liveUiState;
        return {structuredContent:{liveRev:rev, activity, liveProgress}};
      }
      if (typeof args.since_rev === 'number' && args.since_rev === liveUiState.rev) {
        return { structuredContent: { unchanged: true, liveRev: liveUiState.rev } };
      }
      const providers = checkProviderStatus();
      let state;
      try {
        const repo = resolveRepo(args.repo_path);
        state = resumeWorkspaceTask({
          repoPath: repo,
          scope: repo === '__general__' ? 'general' : 'repo',
          sessionId: args.session_id || '',
          workstreamId: args.workstream_id || '',
          fallbackToLastActive: false,
          readOnly: true,
          allowedWorkspaces,
          councilHome,
        });
      } catch {
        const devMem = loadDeveloperMemory(councilHome);
        state = {
          paused: devMem.paused,
          detailLevel: devMem.detailLevel,
          snapshot: { repoName: 'General Workspace', branch: 'general', headSha: 'none', diffHash: 'general', snapshotComplete: true },
          effectiveConstraints: [],
        };
      }
      return { structuredContent: { unchanged: false, ...buildStructured(state, providers, { sessionId: args.session_id || '' }) } };
    }

    if (name === 'council_open_run') {
      const run = loadSavedRun(args.run_id);
      if (run.workspacePath && run.workspacePath !== '__general__') {
        resolveRepo(run.workspacePath);
      }
      if (args.folder && !sameFolder(args.folder,run.workspacePath)) throw new Error('Review belongs to a different workspace.');
      const totalSeats = (run.results?.length || 0) + (run.failures?.length || 0);
      const reviewPayload = {
        runId: run.runId,
        parentRunId: run.parentRunId || null,
        fromLead: run.from === 'lead' || undefined,
        foundIn: run.foundIn || undefined,
        chatId: run.chatId || undefined,
        createdAt: run.createdAt || '',
        workspacePath: run.workspacePath || '',
        workstreamId: run.workstreamId || run.taskId || null,
        allowedProviders: run.allowedProviders || [],
        manifest: run.manifest || null,
        sentCode: Array.isArray(run.sentCode) ? run.sentCode : null,
        totalDurationMs: run.totalDurationMs || 0,
        question: run.question || '',
        respondedCount: run.results?.length || 0,
        totalSeats,
        failures: run.failures || [],
        evidenceProvenance: run.evidenceProvenance || null,
        decisionBrief: renderDecisionBrief(run, 'founder'),
        blackboard: run.blackboard || null,
        influencedRound: run.influencedRound || null,
        integrityNotes: run.integrityNotes || [],
        doFirst: run.synthesis?.do_first || '',
        deliverable: run.synthesis?.deliverable || '',
        onlyOne: run.synthesis?.only_one || [],
        conflicts: run.synthesis?.conflicts || [],
        agree: run.synthesis?.agree || [],
        rawSeats: (run.results || []).map((r) => ({
          id: r.seatKey || r.id,
          provider: r.seatLabel || r.provider,
          model: r.model,
          answeredBy: r.answeredBy,
          service: r.service,
          roleLens: r.roleLens || 'neutral',
          temperature: r.temperature,
          durationMs: r.durationMs || 0,
          parsed: r.parsed || {},
        })),
      };
      attachAll(reviewPayload, run);
      nameSources(reviewPayload.decisionBrief?.nextAction, run.workspacePath);
      if (!args.folder) {
        publishLive({
          owner: args.session_id || null,
          workspacePath: run.workspacePath || '__general__',
          view: 'review',
          activity: 'idle',
          activityMessage: '',
          review: reviewPayload,
        });
      }
      return { structuredContent: { liveRev: liveUiState.rev, view: 'review', review: reviewPayload } };
    }

    if (name === 'council_preview') {
      const repo = resolveRepo(args.repo_path);
      if (repo === '__general__') {
        return { structuredContent: { isGeneral: true, diffHunks: 0, includedFiles: [], excludedFiles: [], estimatedTokens: 0, secretCount: 0 } };
      }
      if (args.work_only) {
        const work = await findWork(repo);
        // Without Git there are no changes to show, so the page says how much there is to read instead.
        const named = listProjectFiles(repo), files = named.length;
        return { structuredContent: { work, files, ...(work ? {} : { readable: files }), ...(args.names ? { names: named.slice(0, 5000) } : {}) } };
      }
      const work = args.suggest ? await findWork(repo) : null;
      const about = [args.question, String(args.context_summary || '').split(WANTS_HEAD)[0]].filter(Boolean).join('\n');
      const alongWork = args.diff_mode && args.diff_mode !== 'none';
      const allowed = args.for_lead ? letRead(repo, councilHome, String(args.for_lead)) : args.for_members ? letMembersRead(repo, [args.for_members].flat().map(String)) : null;
      // For the Lead: what it needs to know this project. For the members: the same files after a chat, and always what the project says about itself.
      const forAll = args.suggest && !args.for_lead ? filesForCouncil(repo, about, { without: allowed?.back, had: args.chat_files?.map(String), notesRoom: alongWork ? 1500 : 3500 }) : null;
      let suggested = !args.suggest ? null : forAll ? forAll.files : filesForLead(repo, about, { without: allowed.back, ...(alongWork ? { maxTokens: 3500 } : {}) });
      // "What is in this folder?" shares no word with any file, so the first few are offered
      if (suggested && !suggested.length && !work && aboutMyFiles(args.question)) suggested = suggestFiles(repo, listProjectFiles(repo).slice(0, 4).join('\n'));
      const packet = buildContextPacket({
        lens: selectedLens(args, repo),
        question: args.question || 'Preview context',
        contextSummary: args.context_summary || '',
        repoPath: repo,
        diffMode: args.diff_mode || 'head',
        files: suggested || args.files || [],
        mode: 'quick',
        allowRedact: false,
      });
      const inDiff = [...packet.text.slice(('# QUESTION\n' + packet.safeQuestion).length).split('\n# FILE: ')[0].matchAll(/^diff --git .+? b\/(.+)$/gm)].map((m) => m[1]);
      return {
        structuredContent: {
          ...(suggested ? { work, suggested, projectFiles: listProjectFiles(repo).slice(0, 2000) } : {}),
          ...(forAll ? { about: suggested === forAll.files ? forAll.about : suggested.length, notes: forAll.notes } : {}),
          // Whether every name was shown before to the same AI's owner, and whether they keep this project to themselves
          ...(allowed ? { seen: allowed.all([...packet.manifest.includedFiles, ...inDiff]), alone: allowed.none, others: otherFiles(repo, packet.manifest.includedFiles).length } : {}),
          ...(args.check_context ? {
            previewKey: previewKey(packet),
            diffFiles: inDiff,
          } : {}),
          diffMode: packet.manifest.diffMode,
          diffHunks: packet.manifest.diffHunks,
          includedFiles: packet.manifest.includedFiles,
          excludedFiles: packet.manifest.excludedFiles,
          droppedFiles: packet.manifest.droppedFiles,
          estimatedTokens: packet.manifest.estimatedTokens,
          leftOut: packet.manifest.diffLeftOut,
          truncated: packet.manifest.truncated,
          secretCount: packet.secretFindings.reduce((sum, f) => sum + f.count, 0),
          secretFindings: packet.secretFindings,
        },
      };
    }

    if (name === 'council_cli_login') {
      const id = String(args.provider || '').toLowerCase();
      const now = args.step === 'look' ? await signIns.look(id, args.rev, args.attempt)
        : args.step === 'code' ? signIns.code(id, args.code, args.attempt)
        : args.step === 'cancel' ? await signIns.cancel(id, args.attempt)
        : await signIns.start(id, { another: args.another === true, check: args.step === 'check', attempt: args.attempt });
      return { structuredContent: { ...now, ...(now.state === 'waiting' ? {} : { providers: checkProviderStatus() }) } };
    }

    if (name === 'council_page_notes') {
      if (!loadDeveloperMemory(councilHome).pageNotes) throw new Error('Notes on the page are off.');
      return { structuredContent: { notes: args.save ? keepNote(args.save, councilHome) : args.remove ? dropNote(String(args.remove), councilHome) : pageNotes(councilHome) } };
    }

    if (name === 'council_trail') {
      if (args.op === 'on' || args.op === 'off') saveDeveloperMemory({ trail: args.op === 'on' }, councilHome);
      else if (args.op === 'drop') dropTrail({ councilHome });
      else if (loadDeveloperMemory(councilHome).trail) addToTrail(args.events, { councilHome });
      return { structuredContent: { trail: loadDeveloperMemory(councilHome).trail } };
    }

    if (name === 'council_set_prefs') {
      if (args.detail_level === 'plain' || args.detail_level === 'technical') {
        saveDeveloperMemory({ detailLevel: args.detail_level }, councilHome);
      }
      if (['inline', 'sidebar', 'fullscreen'].includes(args.layout_mode)) {
        saveDeveloperMemory({ layoutMode: args.layout_mode }, councilHome);
      }
      if (typeof args.calm_mode === 'boolean') {
        saveDeveloperMemory({ calmMode: args.calm_mode }, councilHome);
      }
      const incomingSeats = Array.isArray(args.seats) ? args.seats : Array.isArray(args.preferred_seats) ? args.preferred_seats : null;
      const incomingQuorum = Number(args.quorum || args.preferred_quorum) || undefined;
      if (incomingSeats && incomingSeats.length >= 2 && incomingSeats.length <= 7) {
        saveDeveloperMemory({ preferredSeats: incomingSeats, preferredQuorum: incomingQuorum }, councilHome);
      }
      let state = null;
      if (typeof args.paused === 'boolean') {
        let repo = '__general__';
        if (args.scope !== 'general') {
          try {
            repo = resolveRepo(args.repo_path);
          } catch {
            repo = '__general__';
          }
        }
        state = setCouncilPaused({
          repoPath: repo,
          paused: args.paused,
          scope: repo === '__general__' ? 'general' : 'repo',
          councilHome,
        });
      }
      publishLive({});
      const devMem = loadDeveloperMemory(councilHome);
      return {
        structuredContent: {
          liveRev: liveUiState.rev,
          detailLevel: devMem.detailLevel,
          layoutMode: devMem.layoutMode,
          paused: state ? Boolean(state.paused) : devMem.paused,
          seats: Array.isArray(devMem.preferredSeats) ? devMem.preferredSeats : undefined,
        },
      };
    }

    if (name === 'council_resume') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const effectiveScope = repo === '__general__' ? 'general' : args.scope || 'repo';
      const state =
        typeof args.paused === 'boolean'
          ? setCouncilPaused({ repoPath: repo, paused: args.paused, taskId: args.task_id || '', scope: effectiveScope, councilHome })
          : resumeWorkspaceTask({
              repoPath: repo,
              scope: effectiveScope,
              taskId: args.task_id || '',
              workstreamId: args.workstream_id || '',
              sessionId: args.session_id || '',
              fallbackToLastActive: args.fallback_to_last_active !== false,
              allowedWorkspaces,
              councilHome,
            });
      const changedWs = !sameFolder(liveUiState.workspacePath, repo);
      publishLive({
        owner: args.session_id || null,
        workspacePath: repo,
        activity: 'idle',
        activityMessage: '',
        ...(changedWs ? { view: 'start', review: null, directive: null, verification: null, proseMarkdown: '' } : {}),
      });
      return { structuredContent: buildStructured(state, checkProviderStatus(), { sessionId: args.session_id || '' }) };
    }

    if (name === 'council_start') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const effectiveScope = repo === '__general__' ? 'general' : args.scope || 'repo';
      saveDeveloperMemory({ paused: false }, councilHome);
      const state = startWorkspaceTask({
        repoPath: repo,
        scope: effectiveScope,
        sessionId: args.session_id || '',
        objective: args.objective,
        taskConstraints: args.constraints || [],
        providers: args.seats?.length ? [...new Set(args.seats.map((s) => s.provider))] : args.models,
        providersChosen: Boolean(args.models?.length && !args.seats?.length), // who sits here now is no limit on who may join
        seats: args.seats || null,
        quorum: args.quorum ?? null,
        autoBranch: Boolean(args.auto_branch),
        trackingMode: args.tracking_mode || (args.auto_branch ? 'branch' : 'task'),
        preset: args.preset || '',
        councilHome,
      });
      publishLive({
        owner: args.session_id || null,
        workspacePath: repo,
        view: 'start',
        activity: 'idle',
        activityMessage: '',
        review: null,
        directive: null,
        verification: null,
        proseMarkdown: '',
      });
      return { structuredContent: buildStructured(state, checkProviderStatus(), { sessionId: args.session_id || '', view: 'start' }) };
    }

    if (name === 'council_ask') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const isGeneral = repo === '__general__';
      const state = resumeWorkspaceTask({
        repoPath: repo,
        scope: isGeneral ? 'general' : 'repo',
        workstreamId: args.workstream_id || '',
        sessionId: args.session_id || '',
        readOnly: true,
        councilHome,
      });
      let requestedSeats = args.seats || null;
      if (!requestedSeats && args.variance?.model) {
        requestedSeats = buildVarianceSeats({
          provider: args.variance.provider || '',
          model: args.variance.model,
          runs: args.variance.runs,
          temperature: args.variance.temperature,
          roleLens: args.variance.role_lens,
          reasoningEffort: args.variance.reasoning_effort,
        });
      }
      if (typeof args.temperature === 'number' && Array.isArray(requestedSeats)) {
        requestedSeats = requestedSeats.map((s) => ({ ...s, temperature: s.temperature ?? args.temperature }));
      }
      const validImages = validateImages(args.images || []);
      const providers = checkProviderStatus();
      const preflight = resolveAskPreflight({
        state,
        requestedModels: args.models,
        requestedSeats,
        providers,
        ...myMembers(),
      });
      if (preflight.blocked) throw new Error(preflight.reason);

      const { selectedModels, activeSeats: resolvedSeats, totalSeats } = preflight;
      const activeSeats = typeof args.temperature === 'number' && Array.isArray(resolvedSeats)
        ? resolvedSeats.map((s) => ({ ...s, temperature: s.temperature ?? args.temperature }))
        : resolvedSeats;
      if (validImages.length > 0) {
        const imgCompat = checkImageCompatibility(activeSeats, providers);
        if (!imgCompat.allSupported) {
          throw new Error(
            `Screenshots cannot be sent to all selected reviewers (${imgCompat.warnings.join(' ')}). Remove the screenshot or switch to vision-capable reviewers before sending.`
          );
        }
      }
      if (args.parent_run_id && args.context_summary) {
        const parent = loadSavedRun(args.parent_run_id);
        if (!sameFolder(repo, parent.workspacePath) || !parent.allowedProviders?.length) {
          throw new Error('Open the original workspace or start a new question.');
        }
        enforceProviderCeiling(selectedModels, parent.allowedProviders);
      }
      const packet = buildContextPacket({
        lens: selectedLens(args, repo),
        question: args.question,
        contextSummary: args.context_summary || '',
        repoPath: isGeneral ? process.cwd() : repo,
        diffMode: isGeneral ? 'none' : args.diff_mode || 'none',
        files: isGeneral ? [] : args.files || [],
        mode: args.mode || 'quick',
        allowRedact: Boolean(args.allow_redact),
      });
      forCouncil(packet.lens);
      if (args.preview) { // only a look: nobody is asked, and nothing counts as seen
        const cost = describeAskCost({ seats: activeSeats, selectedModels, providers, packetTokens: packet.manifest.estimatedTokens });
        return { content: [{ type: 'text', text: formatPreviewManifest(packet.manifest, selectedModels, cost) }], structuredContent: { preview: true, manifest: packet.manifest, cost } };
      }
      if (args.preview_key && args.preview_key !== previewKey(packet)) {
        throw new Error('Review context changed. Check the preview again before sending.');
      }
      if (!isGeneral && !packet.blocked && Array.isArray(args.kept_back)) {
        // Someone just saw these names. Each member who gets them has seen them now, and what was unticked stays back.
        const names = packet.manifest.includedFiles;
        if (names.length) for (const provider of new Set(selectedModels)) rememberRead({ repo, councilHome, provider, names });
        if (names.length || args.kept_back.length) rememberRead({ repo, councilHome, provider: EVERYONE, names, keptBack: args.kept_back.map(String) });
      }
      if (packet.blocked) {
        const found = packet.secretFindings.map((s) => `${s.type} (${s.count})`).join(', ');
        throw new Error(`BLOCKED BY SECRET GATE: Detected ${found}.`);
      }

      if (validImages.length > 0) {
        packet.manifest.images = validImages.map((img) => ({ name: img.name, mimeType: img.mimeType, sizeBytes: img.sizeBytes }));
      }
      const leadStep = heldStep(args.lead_step);
      if (leadStep) packet.manifest.heldBack = true;
      publishLive({ owner: args.session_id || null, workspacePath: repo, activity: 'reviewing', activityMessage: `Consulting ${totalSeats} blind seats...` });
      let fan;
      let saved;
      const stop = new AbortController();
      if (args.session_id) stops.set(args.session_id, stop);
      const ask = startAsk({ repo, councilHome, question: args.question, parentRunId: args.parent_run_id || '', chatId: args.chat_id || '', goalId: args.goal_id || '', cameFrom: args.came_from });
      try {
        fan = await fanOutBlind(
          packet.text,
          selectedModels,
          args.mode || 'quick',
          callers,
          activeSeats,
          args.quorum ?? null,
          (prog) => publishLive({ owner: args.session_id || null, workspacePath: repo, activity: 'reviewing', liveProgress: { ...prog, sent: whatWent(packet.manifest) } }),
          validImages, isGeneral ? reviewWithoutProject : null, null, packet.lens, stop.signal
        ).finally(() => { if (stops.get(args.session_id) === stop) stops.delete(args.session_id); });
        if (fan.results.length === 0) {
          throw new Error(`All Council models failed: ${fan.failures.map((f) => `${f.id}: ${f.error}`).join('; ')}`);
        }
        publishLive({
          owner: args.session_id || null, workspacePath: repo, activity: 'synthesizing',
          activityMessage: 'Converging findings into one direction...',
          liveProgress: liveUiState.liveProgress ? { ...liveUiState.liveProgress, phase: 'synthesizing' } : { phase: 'synthesizing', seats: [] },
        });
        saved = await synthesizeAndSave({
          onCompare: (compare) => publishLive({ owner: args.session_id || null, workspacePath: repo, activity: 'synthesizing', liveProgress: { ...liveUiState.liveProgress, phase: 'synthesizing', compare } }),
          lens: packet.lens,
          sentCode: packet.sentCode,
          safeQuestion: packet.safeQuestion,
          manifest: packet.manifest,
          results: fan.results,
          failures: fan.failures,
          totalDurationMs: fan.totalDurationMs,
          allowedProviders: selectedModels,
          workspacePath: repo,
          taskId: state.task?.taskId || '',
          workstreamId: args.workstream_id || state.task?.taskId || '',
          sessionId: args.session_id || '',
          parentRunId: args.parent_run_id || '',
          customCallers: callers,
          leadStep,
          asked: rememberAsk(packet, { contextSummary: args.context_summary, diffMode: isGeneral ? 'none' : args.diff_mode, files: isGeneral ? [] : args.files, mode: args.mode }),
          detailLevel: 'plain', // the same words for everyone; what a developer wants besides them is under Details
        });
        ask.answered(`r:${saved.runId}`);
      } catch (err) {
        ask.failed();
        publishLive({ owner: args.session_id || null, workspacePath: repo, activity: 'idle', activityMessage: '', liveProgress: null });
        throw err;
      }
      if (state.task?.taskId) {
        appendTaskDecision(
          repo,
          state.task.taskId,
          {
            type: 'review',
            runId: saved.runId,
            summary: `Council review (${fan.results.length}/${totalSeats}): ${saved.synthesis.do_first || packet.safeQuestion.slice(0, 80)}`,
          },
          councilHome
        );
      }
      const notLinked = addToIdeas(repo, { goalId: args.goal_id, after: args.parent_run_id }, answered(saved.runId, saved.synthesis?.do_first));
      const reviewPayload = {
        runId: saved.runId,
        parentRunId: args.parent_run_id || null,
        createdAt: new Date().toISOString(),
        workspacePath: repo,
        workstreamId: args.workstream_id || state.task?.taskId || null,
        allowedProviders: selectedModels,
        manifest: packet.manifest || null,
        sentCode: Array.isArray(packet.sentCode) && packet.sentCode.length ? packet.sentCode : null,
        totalDurationMs: saved.totalDurationMs,
        question: packet.safeQuestion,
        respondedCount: fan.results.length,
        totalSeats,
        failures: fan.failures || [],
        notLinked,
        evidenceProvenance: saved.evidenceProvenance,
        decisionBrief: saved.decisionBrief,
        integrityNotes: saved.integrityNotes || [],
        doFirst: saved.synthesis?.do_first || '',
        deliverable: saved.synthesis?.deliverable || '',
        onlyOne: saved.synthesis?.only_one || [],
        conflicts: saved.synthesis?.conflicts || [],
        agree: saved.synthesis?.agree || [],
        rawSeats: fan.results.map((r) => ({
          id: r.seatKey || r.id,
          provider: r.seatLabel || r.provider,
          model: r.model,
          answeredBy: r.answeredBy,
          service: r.service,
          roleLens: r.roleLens || 'neutral',
          temperature: r.temperature,
          durationMs: r.durationMs || 0,
          parsed: r.parsed || {},
        })),
      };
      attachAll(reviewPayload, loadSavedRun(saved.runId));
      nameSources(reviewPayload.decisionBrief?.nextAction, repo);
      // The Lead knows what the Council said when the question came out of a chat
      const chat = args.chat_id && loadChats(repo, councilHome).some((c) => c.id === args.chat_id)
        ? addToChat({ repo, councilHome, chatId: args.chat_id, turn: { runId: saved.runId, ask: packet.safeQuestion, step: reviewPayload.doFirst } }) : undefined;
      publishLive({
        owner: args.session_id || null,
        workspacePath: repo,
        view: 'review',
        activity: 'idle',
        activityMessage: '',
        liveProgress: null,
        review: reviewPayload,
        proseMarkdown: saved.card,
      });
      return {
        structuredContent: {
          ...buildStructured(state, checkProviderStatus(), {
            sessionId: args.session_id || '',
            view: 'review',
            review: reviewPayload,
            proseMarkdown: saved.card,
          }),
          chat,
          left: whatIsWaiting(repo),
        },
      };
    }

    if (name === 'council_key') {
      if (!keyring) throw new Error('This Council is for trying things out and keeps no keys.');
      const key = args.op === 'remove' ? keyring.remove(String(args.kind || '')) : await keyring.save(args.key, String(args.kind || ''));
      return { structuredContent: { key, providers: checkProviderStatus() } };
    }

    if (name === 'council_service') {
      if (!service) throw new Error('This Council is for trying things out and keeps no addresses.');
      const out = args.op === 'save' ? await service.save(args.address, args.key) : args.op === 'remove' ? service.remove() : await service.models();
      return { structuredContent: { service: out, providers: checkProviderStatus() } };
    }

    if (name === 'council_refresh_models') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const state = resumeWorkspaceTask({
        repoPath: repo,
        scope: repo === '__general__' ? 'general' : 'repo',
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        councilHome,
      });
      const result = await refreshModelIntel({
        councilHome,
        offline: Boolean(args.offline),
        preset: state.task?.preset || '',
      });
      return { structuredContent: { modelIntel: result } };
    }

    if (name === 'council_browse_folder') {
      // Takes no address on purpose: only a folder a person picked in the window is added. A dropped one is looked for, so the window opens there.
      const picked = await chooseFolder(args.near ? await findDropped(args.near, { known: listProjects().map((w) => w.path), home: appsHome }) : '');
      if (!picked) return { structuredContent: { cancelled: true } };
      if (isOverbroadRoot(picked)) throw new Error('That is a whole drive or a whole user folder. Pick a folder inside it.');
      const repo = addTrustedWorkspace(picked, councilHome);
      opened.add(repo);
      return { structuredContent: { path: repo, knownWorkspaces: listProjects() } };
    }

    if (name === 'council_connect_apps') {
      // Changes the settings of other apps, so only a press in Council's own window gets here, never a model.
      return { structuredContent: await connectAndTry({ home: appsHome }) };
    }

    if (name === 'council_try_apps') return { structuredContent: { apps: await tryApps({ home: appsHome }) } };

    // Lets a chat outside ask questions, so this too only happens after a press in Council's own window
    if (name === 'council_door') return { structuredContent: await ({ open: door.open, close: door.close }[args.do] || door.look)() };

    if (name === 'council_models') {
      return { structuredContent: { models: getOpenRouterModels() } };
    }

    if (name === 'council_my_table') {
      // Asks the apps on this computer what they cover, never a model. Only its own page can call this.
      await Promise.all([whatIsLeft({ afterAnswer: true }).catch(() => {}), whoIsIn()]);
      const providers = checkProviderStatus();
      const table = findTable(providers, { useKeys: args.use_keys === true, hostProvider: ['claude', 'codex', 'gemini'].includes(args.host) ? args.host : null });
      if (table.state === 'set') saveDeveloperMemory({ preferredSeats: table.seats, preferredQuorum: undefined }, councilHome);
      return { structuredContent: { ...table, providers, pricing: openRouterPrices(table.seats.map((s) => s.model)) } };
    }

    if (name === 'council_plan_usage') {
      await whatIsLeft({ afterAnswer: args.after_answer === true });
      return { structuredContent: { providers: checkProviderStatus() } };
    }

    if (name === 'council_work_status') {
      const run = loadSavedRun(args.run_id);
      if (run.workspacePath && run.workspacePath !== '__general__') resolveRepo(run.workspacePath);
      const work = showWork(run, canWork);
      return { structuredContent: { work, folder: run.workspacePath || '', ...(args.look ? { now: await copyNow(work), limit: WORK_LIMIT_MIN } : {}) } };
    }

    if (name === 'council_tree') {
      const run = loadSavedRun(args.run_id);
      if (!run.workspacePath || run.workspacePath === '__general__') throw new Error('This was not asked about a folder.');
      const repoPath = resolveRepo(run.workspacePath);
      return { structuredContent: args.file ? { change: await fileChange({ run, repoPath, file: String(args.file) }) } : await workTree({ run, repoPath, ready: canWork.ready }) };
    }

    if (name === 'council_finds') {
      const run = loadSavedRun(args.run_id);
      const repo = run.workspacePath && run.workspacePath !== '__general__' ? resolveRepo(run.workspacePath) : '';
      if (args.op === 'look') {
        if (!repo || !canCopy(repo)) throw new Error('Council can only look this up in a project that uses Git.');
        const worker = whoLooks(run, canWork.ready);
        if (!worker) throw new Error('Nobody who saw this answer can read your project right now.');
        const state = resumeWorkspaceTask({ repoPath: repo, sessionId: args.session_id || '', readOnly: true, councilHome });
        const preflight = resolveAskPreflight({ state, requestedModels: [worker.provider], ...myMembers() });
        if (preflight.blocked) throw new Error(preflight.reason);
        lookUpFinds({ run, repoPath: repo, worker, ...(standIns?.doWork ? { doWork: standIns.doWork } : {}) });
      } else if (['add', 'remove', 'tweak', 'approve'].includes(args.op)) {
        const work = readWork(run.runId);
        if (work) throw new Error('The work on this step has started already.');
        if (args.op === 'tweak') tweakStep({ run, text: args.text });
        else if (args.op === 'approve') approveStep({ run, approved: args.approved !== false });
        else addToStep({ run, i: args.point, add: args.op === 'add' });
      }
      const now = attachAll({ runId: run.runId, decisionBrief: { nextAction: prepareNextAction(run) } }, run);
      return { structuredContent: { finds: now.finds, worker: now.decisionBrief.nextAction.worker || null, agreedStep: now.agreedStep || '' } };
    }

    if (name === 'council_ask_again') {
      const run = loadSavedRun(args.run_id);
      const general = isGeneralRun(run);
      const repo = general ? '__general__' : resolveRepo(run.workspacePath);
      const state = resumeWorkspaceTask({
        repoPath: repo,
        scope: general ? 'general' : 'repo',
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        readOnly: true,
        councilHome,
      });
      const join = args.join?.provider ? { provider: String(args.join.provider).toLowerCase(), model: args.join.model || undefined, roleLens: args.join.roleLens || undefined, reasoningEffort: args.join.reasoningEffort || undefined } : null;
      const missed = join || (run.failures || []).find((f) => (f.seatKey || f.id) === args.seat_key);
      if (!missed) throw new Error('That member has already answered.');
      const provider = join ? join.provider : String(args.use_instead || missed.id);
      const preflight = resolveAskPreflight({ state, requestedSeats: [join || { provider }], providers: checkProviderStatus(), ...myMembers() });
      if (preflight.blocked) throw new Error(preflight.reason);
      if (join && !preflight.activeSeats?.length) throw new Error('This project is set to be read by other AIs only, so this member cannot be asked.');
      const live = { owner: args.session_id || null, workspacePath: repo };
      publishLive({ ...live, activity: 'reviewing', activityMessage: `Asking ${provider[0].toUpperCase()}${provider.slice(1)}...` });
      let out;
      try {
        out = await askAgain({
          run,
          seatKey: args.seat_key,
          join,
          useInstead: args.use_instead || '',
          repoPath: general ? process.cwd() : repo,
          callers,
          detailLevel: 'plain', // the same words for everyone; what a developer wants besides them is under Details
        });
      } finally {
        publishLive({ ...live, activity: 'idle', activityMessage: '', liveProgress: null });
      }
      if (!out.saved) return { structuredContent: out };
      if (out.notCompared) {
        const { recentRuns } = buildStructured(state, checkProviderStatus(), { sessionId: args.session_id || '' });
        return { structuredContent: { notCompared: true, recentRuns } };
      }
      const opened = await dispatchTool('council_open_run', { run_id: out.saved.runId, session_id: args.session_id || '' });
      return {
        structuredContent: buildStructured(state, checkProviderStatus(), {
          sessionId: args.session_id || '',
          view: 'review',
          review: opened.structuredContent.review,
          proseMarkdown: out.saved.card,
        }),
      };
    }

    if (name === 'council_folder_facts') {
      return { structuredContent: await folderFacts({ repoPath: resolveRepo(args.repo_path) }) };
    }

    if (name === 'council_open_copy') {
      // Takes no folder and no program on purpose: only a finished copy Council made, in an editor that was found here.
      const editor = editors.find((e) => e.id === args.editor);
      if (!editor) throw new Error('That editor was not found on this computer.');
      const run = loadSavedRun(args.run_id);
      await (standIns ? standIns.openEditor : openInEditor)(editor, copyToOpen({ runId: run.runId, repoPath: resolveRepo(run.workspacePath) }));
      return { structuredContent: { opened: editor.name } };
    }

    if (name === 'council_commit') {
      return { structuredContent: commitChanges({ repoPath: resolveRepo(args.repo_path), hash: args.hash }) };
    }

    if (name === 'council_work_changes') {
      const run = loadSavedRun(args.run_id);
      return { structuredContent: { files: workChanges({ runId: run.runId, repoPath: resolveRepo(run.workspacePath) }) } };
    }

    if (name === 'council_finish_work') {
      const finish = { keep: keepWork, discard: discardWork }[args.choice];
      if (!finish && args.choice !== 'test') throw new Error('Choose keep or discard.');
      const run = loadSavedRun(args.run_id);
      const repo = resolveRepo(run.workspacePath);
      if (!finish) return { structuredContent: { work: testWork({ runId: run.runId, repoPath: repo }).work } };
      const state = resumeWorkspaceTask({
        repoPath: repo,
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        readOnly: true,
        councilHome,
      });
      const work = await finish({ runId: run.runId, repoPath: repo, constraints: state.effectiveConstraints || [] });
      if (state.task?.taskId) {
        appendTaskDecision(repo, state.task.taskId, {
          type: 'work',
          runId: run.runId,
          summary: work ? `Kept: ${work.summary.changed}` : 'Discarded the approved work.',
        }, councilHome);
      }
      const notLinked = addToIdeas(repo, { after: run.runId }, (g) => {
        if (args.choice === 'keep') {
          return work && {
            stage: 'performed',
            note: work.summary?.changed || '',
            work: { runId: run.runId, branch: work.details?.branch || '', commit: work.details?.commit || '', keptAt: new Date().toISOString(), visit: visitOf(args) },
          };
        }
        return g.stage === 'authorized' ? { stage: 'proposed', note: 'The work was discarded' } : null;
      });
      return { structuredContent: { work, notLinked, left: whatIsWaiting(repo) } };
    }

    if (name === 'council_authorize_next_action') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const effectiveScope = repo === '__general__' ? 'general' : args.scope || 'repo';
      const runId = String(args.run_id || '').trim();
      const savedRun = loadSavedRun(runId);
      if (!savedRun) throw new Error(`Saved review not found: ${runId}`);

      const action = nameSources(prepareNextAction(savedRun, { scope: effectiveScope }), repo);
      // They agree on the step and still differ on something else: asking them about that is there too
      if (action.askAgain && args.action_type === 'reconvene') action.type = 'reconvene';
      if (action.type === 'your_step') throw new Error('None of your members can do this one for you.');
      if (!action.executable) {
        return {
          structuredContent: {
            blocked: true,
            blocker: action.blocker || "Council can't do this step for you.",
            shortestPath: action.shortestPath || '',
            nextAction: action,
          },
        };
      }

      if (action.type === 'do_work') {
        const run = withAdded(loadSavedRun(runId, { workspacePath: repo }));
        const earlier = readWork(runId);
        const next = args.go_on === true ? earlier?.next : '';
        const worker = workerFor(run, next || earlier?.step, canWork.ready);
        if (!worker || worker.id !== args.worker_id) {
          const { decisionBrief } = attachWork({ runId, decisionBrief: { nextAction: action } }, run, canWork);
          return {
            structuredContent: {
              blocked: true,
              blocker: worker
                ? `${worker.name} is the one who can do this now. Approve again if that's fine.`
                : decisionBrief.nextAction.blocker,
              nextAction: decisionBrief.nextAction,
              nextWorker: next ? worker : undefined,
            },
          };
        }
        return { structuredContent: startWork({ run, repo, worker, args, goOn: Boolean(next), repair: args.repair === true }) };
      }

      if (action.type === 'create_directive') {
        return dispatchTool('council_direct', {
          run_id: runId,
          repo_path: effectiveScope === 'general' ? undefined : repo,
          scope: effectiveScope,
          session_id: args.session_id || '',
          workstream_id: args.workstream_id || '',
          allow_redact: Boolean(args.allow_redact),
        });
      }

      if (action.type === 'reconvene') {
        return dispatchTool('council_reconvene', {
          op: 'run',
          run_id: runId,
          repo_path: effectiveScope === 'general' ? undefined : repo,
          scope: effectiveScope,
          session_id: args.session_id || '',
          workstream_id: args.workstream_id || '',
          approved: true, // the click on this button is the approval
        });
      }

      if (action.type === 'verify') {
        return dispatchTool('council_verify', {
          repo_path: repo,
          session_id: args.session_id || '',
          workstream_id: args.workstream_id || '',
        });
      }

      if (action.type === 'collect_and_reconvene') {
        if (args.shown && args.shown !== action.steps[0]) {
          return { structuredContent: { blocked: true, blocker: 'Your project has changed, so there is a new list of what members will see. Approve again if it is fine.', nextAction: action } };
        }
        if (effectiveScope === 'general' || !repo || repo === '__general__') {
          throw new Error('Cannot collect source evidence in General workspace. Switch to a Repo workspace first.');
        }
        publishLive({
          owner: args.session_id || null,
          workspacePath: repo,
          activity: 'reviewing',
          activityMessage: action.payload?.commitSha
            ? `Collecting diff & source files for commit ${action.payload.commitSha}…`
            : 'Collecting source evidence & scanning secrets…',
        });
        const ignoreRules = loadCouncilIgnore(repo);
        const collectedFiles = new Set();
        let commitDiffBlock = '';
        const sha = action.payload?.commitSha || '';

        if (sha && /^[0-9a-f]{7,40}$/i.test(sha)) {
          try {
            const changedOut = execFileSync('git', ['show', '--relative', '--name-only', '--pretty=format:', sha], {
              cwd: repo,
              encoding: 'utf8',
              timeout: 5000,
              stdio: ['ignore', 'pipe', 'pipe'],
            });
            for (const f of changedOut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
              if (!isExcludedPath(f, ignoreRules) && fs.existsSync(path.join(repo, f))) {
                collectedFiles.add(f);
              }
            }
            const rawDiff = execFileSync('git', ['show', '--relative', '--no-color', '--format=medium', sha], {
              cwd: repo,
              encoding: 'utf8',
              timeout: 5000,
              maxBuffer: 2 * 1024 * 1024,
              stdio: ['ignore', 'pipe', 'pipe'],
            });
            const { filtered: filteredDiff } = filterGitDiff(rawDiff, ignoreRules);
            if (filteredDiff.trim()) {
              commitDiffBlock = `COMMIT ${sha} DIFF:\n${filteredDiff.slice(0, 24000)}`;
            }
          } catch {
            // Commit not in this repo or git unavailable; fall back to referenced files + working diff
          }
        }

        for (const f of action.payload?.files || []) {
          if (!isExcludedPath(f.replace(/:\d+-\d+$/, ''), ignoreRules) && onDisk(repo, f)) {
            collectedFiles.add(f);
          }
        }

        // If still no files collected, gather latest commit's changed files as fallback
        if (collectedFiles.size === 0) {
          try {
            const headOut = execFileSync('git', ['show', '--relative', '--name-only', '--pretty=format:', 'HEAD'], {
              cwd: repo,
              encoding: 'utf8',
              timeout: 5000,
              stdio: ['ignore', 'pipe', 'pipe'],
            });
            for (const f of headOut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
              if (!isExcludedPath(f, ignoreRules) && fs.existsSync(path.join(repo, f))) {
                collectedFiles.add(f);
              }
            }
          } catch {}
        }

        const filesList = [...collectedFiles].slice(0, 8);
        const carryForward = [
          `Authorized evidence-collection reconvene from prior review ${runId}.`,
          action.payload?.missingContext?.length
            ? `Previously missing evidence now attached: ${action.payload.missingContext.join('; ')}`
            : '',
          commitDiffBlock,
        ].filter(Boolean).join('\n\n');

        return dispatchTool('council_ask', {
          repo_path: repo,
          scope: 'repo',
          session_id: args.session_id || '',
          workstream_id: args.workstream_id || '',
          parent_run_id: runId,
          question: action.payload?.originalQuestion || savedRun.question || 'Complete the review with the attached source evidence.',
          files: filesList,
          diff_mode: commitDiffBlock ? 'unstaged' : action.payload?.diffMode || 'head',
          context_summary: carryForward,
          seats: Array.isArray(args.seats) && args.seats.length ? args.seats : undefined,
          models: Array.isArray(args.models) && args.models.length ? args.models : undefined,
          quorum: args.quorum,
          mode: args.mode || savedRun.mode || 'quick',
          allow_redact: Boolean(args.allow_redact),
          preview_key: undefined,
          authorized_next_action: true,
        });
      }

      throw new Error(`Unsupported next action type: ${action.type}`);
    }

    if (name === 'council_direct') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const state = resumeWorkspaceTask({
        repoPath: repo,
        scope: repo === '__general__' ? 'general' : 'repo',
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        councilHome,
      });
      const mergedConstraints = [...new Set([...state.effectiveConstraints, ...(args.constraints || [])])];
      const failedVerifyCount = Number(state.verification?.summary?.failed || 0) + Number(state.verification?.summary?.demonstratedRegressions || 0);
      const out = await generateDirective({
        runId: args.run_id,
        step: withAdded(loadSavedRun(args.run_id)).synthesis?.do_first || '',
        workspacePath: repo,
        taskId: state.task?.taskId || '',
        taskProviderCeiling: whoMayAnswer(state.task, myMembers().preferredSeats),
        protectedPaths: state.task?.protectedPaths || [],
        failedVerifyCount,
        readyProviders: checkProviderStatus(),
        verifyStats: loadVerifyStats(councilHome),
        constraints: mergedConstraints,
        targetExecutor: args.target_executor || '',
        allowRedact: Boolean(args.allow_redact),
        customCallers: callers,
      });
      if (state.task?.taskId) {
        const disposition = out.directive.authorization_withheld ? 'withheld' : 'awaiting_approval';
        appendTaskDecision(repo, state.task.taskId, {
          type: 'directive',
          runId: args.run_id,
          directiveId: `dir-${args.run_id}`,
          directiveDisposition: disposition,
          authorizationWithheld: out.directive.authorization_withheld,
          targetExecutor: args.target_executor || out.directive.recommended_executor,
          summary: `Generated ${out.directive.directive_type.toUpperCase()} directive (${disposition}).`,
        }, councilHome);
      }
      publishLive({ owner: args.session_id || null, workspacePath: repo, view: 'direct', activity: 'idle', activityMessage: '', directive: out.directive, proseMarkdown: out.markdown });
      return {
        structuredContent: buildStructured(state, checkProviderStatus(), {
          sessionId: args.session_id || '',
          view: 'direct',
          directive: out.directive,
          proseMarkdown: out.markdown,
        }),
      };
    }

    if (name === 'council_verify') {
      const repo = resolveRepo(args.repo_path);
      const state = resumeWorkspaceTask({
        repoPath: repo,
        sessionId: args.session_id || '',
        workstreamId: args.workstream_id || '',
        councilHome,
      });
      if (!state.task) throw new Error('No active task in this workspace.');
      const verifying = resolveAskPreflight({ state: { ...state, paused: false, driftAlerts: [], task: { ...state.task, paused: false } }, requestedModels: args.models, providers: checkProviderStatus(), ...myMembers() });
      const selectedModels = verifying.selectedModels || [];
      const preSnapshot = captureRepoSnapshot(repo);
      const reqText = state.task.acceptanceCriteria?.length
        ? state.task.acceptanceCriteria.map((r) => `${r.id}: ${r.text}`).join('\n')
        : `REQ-01: ${state.task.objective}`;
      const packet = buildContextPacket({
        question: `VERIFICATION AUDIT:\nOBJECTIVE: ${state.task.objective}\nREQUIREMENTS:\n${reqText}`,
        repoPath: repo,
        diffMode: args.diff_mode || 'head',
        files: args.files || [],
        mode: 'deep',
        allowRedact: Boolean(args.allow_redact),
      });
      if (packet.secretFindings?.length > 0 && !args.allow_redact) {
        throw new Error(
          `Secret check blocked verification: ${packet.secretFindings.length} potential secret(s) detected. Redact or remove them before sending to providers.`
        );
      }
      const fan = await fanOutBlind(packet.text, selectedModels, 'deep', callers, verifying.activeSeats);
      const evaluated = await evaluateEvidenceVerification({
        objective: state.task.objective,
        acceptanceCriteria: state.task.acceptanceCriteria,
        constraints: state.effectiveConstraints,
        results: fan.results,
        allowedProviders: selectedModels,
        customCallers: callers,
      });
      saveTaskVerification(repo, state.task.taskId, { runId: `verify-${Date.now()}`, ...evaluated.report }, councilHome, preSnapshot);
      try {
        const verPassed =
          Number(evaluated.report?.summary?.failed || 0) === 0 &&
          Number(evaluated.report?.summary?.demonstratedRegressions || 0) === 0;
        const topic = detectTaskTopic(state.task?.objective || '');
        const executorProv = String(state.task?.seats?.[0]?.provider || selectedModels?.[0] || '').toLowerCase();
        if (executorProv) {
          recordVerificationOutcome({ provider: executorProv, topicId: topic.id, passed: verPassed, councilHome });
        }
      } catch {}
      publishLive({ owner: args.session_id || null, workspacePath: repo, view: 'ship', activity: 'idle', activityMessage: '', verification: evaluated.report, proseMarkdown: evaluated.markdown });
      return {
        structuredContent: buildStructured(state, checkProviderStatus(), {
          view: 'ship',
          verification: evaluated.report,
          proseMarkdown: evaluated.markdown,
        }),
      };
    }

    if (name === 'council_reconvene') {
      const op = args.op || 'preview';
      if (args.run_id) {
        const targetRun = loadSavedRun(args.run_id);
        if (targetRun.workspacePath && targetRun.workspacePath !== '__general__') {
          resolveRepo(targetRun.workspacePath);
        }
      }
      if (op === 'preview') {
        return { structuredContent: prepareReconvenePreview({ runId: args.run_id }) };
      }
      if (op === 'run') {
        const stop = new AbortController(), owner = args.session_id || null, live = (more) => publishLive({ owner, workspacePath: loadSavedRun(args.run_id).workspacePath || '__general__', ...more });
        if (owner) stops.set(owner, stop);
        const out = await executeReconvene({
          runId: args.run_id,
          approved: args.approved === true,
          customCallers: callers,
          detailLevel: 'plain', // the same words for everyone; what a developer wants besides them is under Details
          stop: stop.signal,
          onProgress: (prog) => live({ activity: 'reviewing', liveProgress: prog }),
          onCompare: (compare) => { stops.delete(owner); live({ activity: 'synthesizing', liveProgress: { ...liveUiState.liveProgress, phase: 'synthesizing', compare } }); },
        }).finally(() => { if (stops.get(owner) === stop) stops.delete(owner); live({ activity: 'idle', liveProgress: null }); });
        const totalSeats = (out.results?.length || 0) + (out.failures?.length || 0);
        const second = loadSavedRun(out.runId);
        const notLinked = addToIdeas(second.workspacePath || '__general__', { goalId: args.goal_id, after: args.run_id }, answered(out.runId, out.synthesis?.do_first));
        const reviewPayload = {
          runId: out.runId,
          parentRunId: out.blindOriginalsRunId || args.run_id,
          influencedRound: 2,
          independentConsensus: false,
          question: second.question,
          notLinked,
          respondedCount: out.results?.length || 0,
          totalSeats,
          failures: out.failures || [],
          evidenceProvenance: out.evidenceProvenance,
          decisionBrief: out.decisionBrief,
          blackboard: out.blackboard || null,
          integrityNotes: [
            ...(out.integrityNotes || []),
            'Round-2 Reconvene (influenced deliberation — not independent blind consensus).',
          ],
          doFirst: out.synthesis?.do_first || '',
          deliverable: out.synthesis?.deliverable || '',
          onlyOne: out.synthesis?.only_one || [],
          conflicts: out.synthesis?.conflicts || [],
          agree: out.synthesis?.agree || [],
          rawSeats: (out.results || []).map((r) => ({
            id: r.seatKey || r.id,
            provider: r.seatLabel || r.provider,
            model: r.model,
            answeredBy: r.answeredBy,
            service: r.service,
            roleLens: r.roleLens || 'neutral',
            durationMs: r.durationMs || 0,
            parsed: r.parsed || {},
          })),
        };
        attachAll(reviewPayload, second);
        return {
          structuredContent: {
            view: 'review',
            review: reviewPayload,
            proseMarkdown: out.card || '',
            recentRuns: listRecentRuns({ limit: 15 }),
          },
        };
      }
      throw new Error(`Unsupported reconvene op "${op}".`);
    }

    if (name === 'council_journal') {
      const op = args.op || 'meta';
      if (args.run_id && (op === 'star' || op === 'pin' || op === 'export')) {
        const targetRun = loadSavedRun(args.run_id);
        if (targetRun.workspacePath && targetRun.workspacePath !== '__general__') {
          resolveRepo(targetRun.workspacePath);
        }
      }
      if (op === 'star') {
        return { structuredContent: toggleRunStar({ runId: args.run_id, councilHome }) };
      }
      if (op === 'pin') {
        return { structuredContent: toggleRunPin({ runId: args.run_id, councilHome }) };
      }
      if (op === 'export') {
        return {
          structuredContent: exportRunJournal({
            runId: args.run_id,
            format: args.format || 'markdown',
            detail: args.detail || 'short',
            allowRedact: args.allow_redact !== false,
          }),
        };
      }
      return { structuredContent: { meta: loadJournalMeta(councilHome) } };
    }

    if (name === 'council_save_session') {
      const from = args.run_id ? loadSavedRun(args.run_id).workspacePath || '__general__' : args.scope === 'general' ? '__general__' : args.repo_path;
      const repo = from === '__general__' ? from : resolveRepo(from);
      const session = sessionOf({ repo, runId: args.run_id, chatId: args.chat_id, councilHome });
      if (!session.said.length) throw new Error('There is nothing in this session to save yet.');
      const { html, text, hidden, filename } = sessionPage(session);
      if (args.as === 'name') return { structuredContent: { filename: filename.replace(/\.pdf$/, ''), pdf: Boolean(standIns ? standIns.makePdf : findBrowser()) } };
      if (args.as === 'html' || args.as === 'txt') return { structuredContent: { filename: filename.replace(/pdf$/, args.as), hidden, ...(args.as === 'txt' ? { text } : { html }) } };
      const pdf = await (standIns ? standIns.makePdf?.(html) : htmlToPdf(html));
      return { structuredContent: { filename, hidden, ...(pdf ? { pdf: Buffer.from(pdf).toString('base64') } : { html }) } };
    }

    if (name === 'council_teams') {
      const op = args.op || 'list';
      if (op === 'save') {
        const team = saveTeam({
          id: args.id || '',
          name: args.name,
          line: args.line || '',
          seats: args.seats,
        }, councilHome);
        return { structuredContent: { team, teams: listTeams(councilHome) } };
      }
      if (op === 'delete') {
        const res = deleteTeam(args.id, councilHome);
        return { structuredContent: { ...res, teams: listTeams(councilHome) } };
      }
      return { structuredContent: { teams: listTeams(councilHome) } };
    }

    if (name === 'council_prompts') {
      const op = args.op || 'list';
      if (op === 'save') {
        const prompt = savePrompt({ ...args, councilHome });
        return { structuredContent: { prompt, prompts: listPrompts({ councilHome }) } };
      }
      if (op === 'favorite') {
        const prompt = togglePromptFavorite({ id: args.id, councilHome });
        return { structuredContent: { prompt, prompts: listPrompts({ councilHome }) } };
      }
      if (op === 'delete') {
        const res = deletePrompt({ id: args.id, councilHome });
        return { structuredContent: { ...res, prompts: listPrompts({ councilHome }) } };
      }
      if (op === 'use') {
        const prompt = recordPromptUse({ id: args.id, councilHome });
        return { structuredContent: { prompt, prompts: listPrompts({ councilHome }) } };
      }
      if (op === 'craft_brief') {
        const question = buildPromptCraftQuestion({ roughIntent: args.rough_intent, style: args.style || 'converge' });
        return { structuredContent: { question, style: args.style || 'converge' } };
      }
      return {
        structuredContent: {
          prompts: listPrompts({ query: args.query || '', favoritesOnly: Boolean(args.favorites_only), councilHome }),
        },
      };
    }

    if (name === 'council_shiplist') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const scope = repo === '__general__' ? 'general' : 'repo';
      if (args.op === 'upsert') {
        if (args.chat_id && !loadChats(repo, councilHome).some((c) => c.id === args.chat_id)) throw new Error('That chat is not in this project.');
        let item = upsertShiplistItem({ ...args, repoPath: repo, scope, councilHome });
        if (args.chat_id) item = linkIdeaArtifact({ repoPath: repo, scope, goalId: item.id, chatId: args.chat_id, councilHome });
        return { structuredContent: { item, shiplist: loadShiplist(repo, councilHome, scope), left: whatIsWaiting(repo) } };
      }
      if (args.op === 'link') {
        // Approved, built and confirmed are written down when they happen, never because a request says so
        if (['authorized', 'performed', 'verified'].includes(args.stage)) throw new Error(`An idea is only marked "${args.stage}" when that really happened.`);
        const item = linkIdeaArtifact({
          repoPath: repo,
          scope,
          goalId: args.goal_id || args.id,
          chatId: args.chat_id || '',
          runId: args.run_id || '',
          ideaId: args.idea_id || '',
          revision: args.revision || '',
          stage: args.stage,
          note: args.note || '',
          nextAction: args.next_action || '',
          councilHome,
        });
        return { structuredContent: { item, shiplist: loadShiplist(repo, councilHome, scope), left: whatIsWaiting(repo) } };
      }
      if (args.op === 'check_in') {
        const item = recordIdeaCheckIn({
          repoPath: repo,
          scope,
          goalId: args.goal_id || args.id,
          answer: args.answer || '',
          note: args.note || '',
          dismissed: Boolean(args.dismissed),
          askedIn: args.asked ? visitOf(args) || 'some visit' : '',
          councilHome,
        });
        return { structuredContent: { item, shiplist: loadShiplist(repo, councilHome, scope), left: whatIsWaiting(repo) } };
      }
      if (args.op === 'get' && (args.goal_id || args.id)) {
        const list = loadShiplist(repo, councilHome, scope);
        const item = list.items.find((g) => g.id === (args.goal_id || args.id)) || null;
        return { structuredContent: { item, shiplist: list } };
      }
      return { structuredContent: { shiplist: loadShiplist(repo, councilHome, scope) } };
    }

    if (name === 'council_help') {
      // A question about using Council: one member answers it from Council's own guide
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const state = resumeWorkspaceTask({ repoPath: repo, scope: repo === '__general__' ? 'general' : 'repo', sessionId: args.session_id || '', readOnly: true, councilHome });
      const providers = checkProviderStatus();
      const preflight = resolveAskPreflight({ state, requestedSeats: args.seats, providers, ...myMembers() });
      if (preflight.blocked) throw new Error(preflight.reason);
      const seats = preflight.activeSeats || preflight.selectedModels.map((provider) => ({ provider }));
      const member = leadFor({ seats, providers, catalog: MODEL_CATALOG, pricing: { ...openRouterPrices(seats.map((s) => s.model)), ...currentPricing() } });
      if (!member) throw new Error('None of your members can answer right now.');
      return { structuredContent: await askLead({ question: args.question, member, callers }) };
    }

    if (name === 'council_left') {
      // What still waits for someone in one project, marking one of them as dealt with, or having it fixed
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      // One thing was brought up in this visit, and it got its answer
      const noteVisit = () => { if (args.brought && visitOf(args)) changeNotes(repo, councilHome, (n) => { n.answeredIn = visitOf(args); }); };
      if (args.op === 'done' && args.goal_id) {
        const scope = repo === '__general__' ? 'general' : 'repo';
        const goal = loadShiplist(repo, councilHome, scope).items.find((g) => g.id === args.goal_id);
        if (goal) upsertShiplistItem({ id: goal.id, stage: 'performed', blockers: goal.blockers, repoPath: repo, scope, councilHome });
      } else if ((args.op === 'done' || args.op === 'undo') && args.run_id) {
        const run = loadSavedRun(args.run_id);
        if (!sameFolder(run.workspacePath || '__general__', repo)) throw new Error('That question belongs to another project.');
        markDone({ key: args.run_id, done: args.op === 'done', councilHome });
      } else if (args.op === 'undo' && args.point) {
        markDone({ key: String(args.point).slice(0, 400), done: false, councilHome });
        putBack({ repo, councilHome, key: String(args.point).slice(0, 400) });
      } else if ((args.op === 'done' || args.op === 'later') && args.point) {
        const point = whatIsWaiting(repo).needed.flatMap((s) => s.points).find((p) => p.key === args.point);
        if (!point) throw new Error('That is not on the list any more.');
        if (args.op === 'done') {
          putAway({ repo, councilHome, points: [point], why: args.why === 'dropped' ? 'dropped' : 'done' });
          markDone({ key: point.key.slice(0, 400), councilHome });
        } else {
          changeNotes(repo, councilHome, (n) => { n.later[point.key] = { times: (Number(n.later[point.key]?.times) || 0) + 1, at: new Date().toISOString() }; });
        }
      } else if (args.op === 'fix') {
        // One press is the yes to it. What to fix comes from the saved answers, never from the page.
        const keys = [...new Set([args.points].flat().filter(Boolean).map(String))];
        if (!keys.length || keys.length > MOST_AT_ONCE) throw new Error(`Pick one to ${MOST_AT_ONCE} things to fix at once.`);
        if (repo === '__general__' || !canCopy(repo)) throw new Error('Council can only do this in a project that uses Git.');
        const going = whatIsWaiting(repo).needed.flatMap((s) => s.points).find((p) => keys.includes(p.key) && p.fixing);
        if (going) return { structuredContent: { runId: going.fixing.runId, left: whatIsWaiting(repo) } };
        const points = keys.map((key) => foundPoint(key, repo));
        const allowedProviders = points.map((p) => p.allowed).reduce((all, some) => all.filter((x) => some.includes(x)));
        const worker = workerFor({ allowedProviders, synthesis: {} }, points.map((p) => p.what).join(' '), canWork.ready);
        if (!worker || worker.id !== args.worker_id) {
          return { structuredContent: { worker, blocker: worker ? `${worker.name} is the one who can do this now. Press it again if that is fine.` : 'Nobody who saw this answer can do the work right now.', left: whatIsWaiting(repo) } };
        }
        const { run, undo } = saveFix({ points, workspacePath: repo, allowedProviders });
        let started;
        try { started = startWork({ run, repo, worker, args }); } catch (err) { undo(); throw err; }
        noteVisit();
        return { structuredContent: { ...started, runId: run.runId, worker, left: whatIsWaiting(repo) } };
      } else if (args.op === 'check') {
        const now = whatIsWaiting(repo);
        const steps = now.waiting.filter((w) => w.state === 'yes' && w.worker).map((w) => ({ key: w.runId, kind: 'step', what: w.step, worker: w.worker }));
        const points = [...now.needed.flatMap((s) => s.points), ...steps].filter((p) => p.worker && !p.fixing);
        const worker = points[0]?.worker;
        if (!worker) throw new Error('There is nothing here a member can check in the code right now.');
        if (checks.get(repo)?.busy) return { structuredContent: { left: now } };
        // One member does it, so only what that AI was allowed to see goes along
        const mine = points.filter((p) => p.worker.provider === worker.provider).slice(0, MOST_CHECKED);
        const who = workerFor({ allowedProviders: [worker.provider], synthesis: {} }, 'check', canWork.ready) || worker;
        const state = resumeWorkspaceTask({ repoPath: repo, sessionId: args.session_id || '', readOnly: true, councilHome });
        const preflight = resolveAskPreflight({ state, requestedModels: [who.provider], ...myMembers() });
        if (preflight.blocked) throw new Error(preflight.reason);
        checks.set(repo, { busy: true, by: who.name, n: mine.length, at: new Date().toISOString() });
        checkPoints({ repoPath: repo, points: mine, worker: who, ...(standIns?.doWork ? { doWork: standIns.doWork } : {}) }).then((said) => {
          const at = new Date().toISOString();
          changeNotes(repo, councilHome, (n) => {
            for (const s of said) {
              const p = mine.find((x) => x.key === s.key);
              if (s.now === 'solved') n.closed[s.key] = { why: 'checked', by: who.name, at, kind: p.kind, what: p.what, note: s.note };
              else n.seen[s.key] = { by: who.name, at, note: s.note, ...(s.now === 'unclear' ? { unclear: true } : {}) };
            }
          });
          checks.set(repo, { by: who.name, n: mine.length, at, solved: said.filter((s) => s.now === 'solved').length, open: said.filter((s) => s.now === 'open').length });
        }).catch((err) => checks.set(repo, { by: who.name, at: new Date().toISOString(), problem: String(err?.message || err) }));
      } else if (args.op === 'name' && args.ask) {
        nameAsk({ repo, councilHome, key: String(args.ask).slice(0, 80), name: args.name });
      } else if (args.op === 'forget' && args.ask) {
        askAnswered({ repo, councilHome, id: String(args.ask) });
      } else if (args.op === 'forget' && args.want) {
        dropWant({ repo, councilHome, what: String(args.want) });
      } else if (args.op === 'forget' && args.note) {
        changeYou({ councilHome, remove: String(args.note) });
      }
      noteVisit();
      return { structuredContent: { left: whatIsWaiting(repo) } };
    }

    if (name === 'council_lead') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const isGeneral = repo === '__general__';
      const chat = args.chat_id ? loadChats(repo, councilHome).find((c) => c.id === args.chat_id) : null;
      if (args.op === 'open') return { structuredContent: { chat: chatForPage(chat) } };
      if (args.op === 'do') {
        // One press on the step the Lead left is the yes to it. The step comes from the saved chat, never from the page.
        const turn = chat?.turns.find((t) => t.at === args.at);
        if (isGeneral || !turn?.canDo) throw new Error('This step cannot be started from here any more. Ask your Lead for it again.');
        if (turn.workRunId) return { structuredContent: { chat: chatForPage(chat), left: whatIsWaiting(repo) } };
        const worker = workerFor({ allowedProviders: turn.canDo, synthesis: {} }, turn.next, canWork.ready);
        if (!worker || worker.id !== args.worker_id) {
          return { structuredContent: { chat: chatForPage(chat), blocker: worker ? `${worker.name} is the one who can do this now. Say yes again if that is fine.` : 'Nobody can do this work on this computer right now.' } };
        }
        const { run, undo } = saveLeadStep({ turn, said: saidBefore(chat, turn), chatId: chat.id, workspacePath: repo, allowedProviders: turn.canDo });
        let started;
        try { started = startWork({ run, repo, worker, args }); } catch (err) { undo(); throw err; }
        const now = markTurn({ repo, councilHome, chatId: chat.id, at: turn.at, patch: { workRunId: run.runId } });
        return { structuredContent: { chat: chatForPage(now), ...started, runId: run.runId, left: whatIsWaiting(repo) } };
      }

      const state = resumeWorkspaceTask({ repoPath: repo, scope: isGeneral ? 'general' : 'repo', sessionId: args.session_id || '', readOnly: true, councilHome });
      const providers = checkProviderStatus();
      const preflight = resolveAskPreflight({ state, requestedSeats: args.seats, providers, ...myMembers() });
      if (preflight.blocked) throw new Error(preflight.reason);
      const seats = preflight.activeSeats || preflight.selectedModels.map((provider) => ({ provider }));
      const seat = leadSeat({ seats, providers, catalog: MODEL_CATALOG, pricing: { ...openRouterPrices(seats.map((s) => s.model)), ...currentPricing() } });
      if (!seat) throw new Error('None of your members can answer right now.');
      const images = validateImages(args.images || []);
      if (images.length && !checkImageCompatibility([seat], providers).allSupported) throw new Error(`${seat.name} cannot look at pictures. Take the picture out, or ask the whole Council.`);
      if (args.parent_run_id) {
        const parent = loadSavedRun(args.parent_run_id);
        if (!sameFolder(repo, parent.workspacePath)) throw new Error('Open the original workspace or start a new question.');
        if (parent.allowedProviders?.length) enforceProviderCeiling([seat.provider], parent.allowedProviders);
      }

      // Files stay with the chat once their names were seen. New names have to be seen first.
      const fresh = args.diff_mode || args.files;
      const context = isGeneral ? null : fresh ? { diffMode: args.diff_mode || 'none', files: args.files || [] } : chat?.context ? { ...chat.context } : null;
      // The files it asked for in its last answer: their names were on the button that was pressed
      const asked = !fresh && args.read_asked ? chat?.turns.filter((t) => !t.runId).at(-1) : null;
      if (asked?.read?.length && context) {
        const more = readNamed(repo, asked.read, [asked.ask, asked.answer].join('\n'));
        const isMore = (f) => more.some((m) => m.replace(/:\d+-\d+$/, '') === f.replace(/:\d+-\d+$/, ''));
        // The new ones first, so they are not the ones left out when it gets full
        Object.assign(context, { files: [...more, ...context.files.filter((f) => !isMore(f))], names: [...(context.names || []), ...more] });
      }
      const namesIn = (packet) => [...new Set([...packet.manifest.includedFiles, ...[...packet.text.matchAll(/^diff --git .+? b\/(.+)$/gm)].map((m) => m[1])])];
      let look = false;
      const check = (packet) => {
        if (!context) return;
        const names = namesIn(packet);
        look = !fresh && names.some((n) => !context.names.includes(n));
        if (look) throw new Error('look');
        // One that did not fit this time was shown all the same
        context.names = [...new Set([...names, ...context.files, ...(fresh ? [] : context.names)])];
        context.read = names;
        context.missed = packet.manifest.droppedFiles.map((f) => f.replace(/ \(~[^)]*\)$/, ''));
        context.tokens = Math.ceil(packet.sentCode.reduce((sum, c) => sum + c.text.length, 0) / 4);
        if (fresh || asked) rememberRead({ repo, councilHome, provider: seat.provider, names: context.names, keptBack: (args.kept_back || []).map(String) });
      };
      // What is waiting here, as long as this AI was one of those who saw it
      const saw = (id) => {
        try {
          const { allowedProviders: allowed } = loadSavedRun(id);
          return !allowed?.length || allowed.includes(seat.provider);
        } catch {
          return false;
        }
      };
      const now = whatIsWaiting(repo);
      // Unfinished points go along too, from sessions this same AI already took part in
      const chats = loadChats(repo, councilHome);
      const heard = (s) => (s.runId ? saw(s.runId) : s.chatId ? s.chatId !== chat?.id && chats.find((c) => c.id === s.chatId)?.turns.every((t) => t.runId || t.provider === seat.provider) : true);
      const RAISED = { said: 'Their own idea, never picked up: ', idea: 'An idea they saved: ', step: 'A next step never taken: ', agreed: 'Several members warned, not dealt with as far as Council knows: ' };
      const left = now.needed.filter(heard).flatMap((s) => s.points.map((p) => (RAISED[p.kind] || 'One member warned, not dealt with as far as Council knows: ') + p.what.slice(0, 220))).slice(0, args.whole ? 40 : 10);
      const waiting = now.waiting.filter((w) => w.goalId || saw(w.runId)).slice(0, 6);
      const standing = waiting
        .map((w) => ({ goal: 'A goal they set: ', keep: 'Work is finished and waits for them to keep it or not: ', working: 'Being worked on now: ', stuck: 'Work that did not finish: ', fix: 'Left to fix: ' }[w.state] || 'Not acted on yet, from a Council answer: ') + String(w.step).slice(0, 300)).concat(left, now.earlier.filter((e) => e.state === 'kept' && e.step && saw(e.runId)).slice(0, 5).map((e) => 'Done, and in their project now: ' + String(e.step).slice(0, 300)));
      const dropped = Object.keys(loadJournalMeta(councilHome).done).filter((k) => chat && k.startsWith(`${chat.id}#`)).map((k) => k.slice(chat.id.length + 1)).slice(-12);
      const live = (patch) => publishLive({ owner: args.session_id || null, workspacePath: repo, ...patch });
      live({ activity: 'reviewing', activityMessage: `${seat.name} is answering...` });
      const goalCtx = (() => {
        if (!args.goal_id) return '';
        const g = loadShiplist(repo, councilHome, isGeneral ? 'general' : 'repo').items.find((it) => it.id === args.goal_id);
        if (!g) return '';
        const parts = [`Original idea: ${g.originalIntent || g.title}`];
        if (g.revisions?.length) parts.push(`Latest wording: ${g.revisions.at(-1).text}`);
        if (g.checkIn?.note) parts.push(`After trying it: ${g.checkIn.note}`);
        const visibleRuns = (g.runIds || []).filter(saw);
        if (visibleRuns.length) parts.push(`Linked Council runs you participated in: ${visibleRuns.join(', ')}`);
        return parts.join('\n');
      })();
      const aboutText = [args.context_summary || '', goalCtx].filter(Boolean).join('\n\n');
      const ask = startAsk({ repo, councilHome, question: args.question, parentRunId: args.parent_run_id || '', chatId: chat?.id || '', goalId: args.goal_id || '', cameFrom: args.came_from, lead: true });
      try {
        const { turn, open, wants, you, waits } = await talkToLead({
          lens: selectedLens(args, repo, chat?.turns.at(-1)?.lens),
          question: args.question, seat, turns: chat?.turns.filter((t) => !t.runId || saw(t.runId)), open: chat?.open, wants: now.wants, you: now.you, dropped, standing, about: aboutText, images, narrow: args.narrow === true, check,
          repoPath: isGeneral ? process.cwd() : repo, diffMode: context?.diffMode || 'none', files: context?.files || [], others: context?.files.length ? otherFiles(repo, [...context.files, ...letRead(repo, councilHome, seat.provider).back, ...(args.kept_back || [])]) : [], guided: args.guided !== false, callers,
          onProgress: (liveProgress) => live({ activity: 'reviewing', liveProgress }),
        });
        changeYou({ councilHome, ...you });
        // A step about work that is there already opens that work. It is never done a second time
        const there = waiting[waits - 1];
        if (there?.runId && ['keep', 'working', 'stuck', 'fix'].includes(there.state)) { turn.waits = there.runId; delete turn.canDo; }
        // Who may do it is settled now: the AIs at the table when it was said
        if (turn.canDo) turn.canDo = !isGeneral && canCopy(repo) ? [...new Set(seats.map((s) => s.provider))] : undefined;
        const savedChat = addToChat({ repo, councilHome, chatId: args.chat_id, turn, context, open, wants, aboutRun: args.parent_run_id });
        const notLinked = addToIdeas(repo, { goalId: args.goal_id }, () => ({ chatId: savedChat.id }));
        ask.answered(`c:${savedChat.id}`);
        return { structuredContent: { chat: chatForPage(savedChat), notLinked, left: whatIsWaiting(repo), providers: checkProviderStatus() } };
      } catch (err) {
        if (look) { ask.answered(); return { structuredContent: { look: true } }; } // sent again in a moment, with their yes to the files
        ask.failed();
        throw err;
      } finally {
        live({ activity: 'idle', activityMessage: '', liveProgress: null });
      }
    }

    if (name === 'council_sweep') {
      // A check of the project as it is. First what would be sent and to whom, and only then, with that same list, the check.
      const repo = resolveRepo(args.repo_path);
      const state = resumeWorkspaceTask({ repoPath: repo, scope: 'repo', sessionId: args.session_id || '', readOnly: true, councilHome });
      const preflight = resolveAskPreflight({ state, requestedSeats: args.seats, providers: checkProviderStatus(), ...myMembers() });
      if (preflight.blocked) throw new Error(preflight.reason);
      const { packet, kind, ...plan } = prepareProjectCheck({ repoPath: repo, depth: args.depth });
      const rounds = checkRounds(preflight.activeSeats || preflight.selectedModels.map((provider) => ({ provider })), kind);
      const members = whoChecks(rounds);
      const seen = crypto.createHash('sha256').update(JSON.stringify([previewKey(packet), kind, members])).digest('hex');
      if (args.op === 'preview') {
        return { structuredContent: { ...plan, readWords: filesRead(plan), rounds: rounds.length, members, estimatedTokens: packet.manifest.estimatedTokens, previewKey: seen } };
      }
      if (args.preview_key !== seen) throw new Error('Your project or your members changed since you saw the list, so nothing was sent. Have another look and start again.');
      const live = (patch) => publishLive({ owner: args.session_id || null, workspacePath: repo, ...patch });
      try {
        const fan = await runProjectCheck({
          packet, rounds, kind, callers, selectedModels: preflight.selectedModels,
          onRound: (round, i, many) => live({ activity: 'reviewing', activityMessage: many > 1 ? `Checking your project (${i + 1} of ${many}: ${round.job.plain.toLowerCase()})...` : 'Checking your project...' }),
          onProgress: (liveProgress) => live({ activity: 'reviewing', liveProgress }),
        });
        live({ activity: 'synthesizing', activityMessage: 'Converging findings into one direction...' });
        const saved = await synthesizeAndSave({
          sentCode: packet.sentCode,
          safeQuestion: packet.safeQuestion,
          manifest: packet.manifest,
          results: fan.results,
          failures: fan.failures,
          totalDurationMs: fan.totalDurationMs,
          allowedProviders: preflight.selectedModels,
          workspacePath: repo,
          taskId: state.task?.taskId || '',
          workstreamId: args.workstream_id || state.task?.taskId || '',
          sessionId: args.session_id || '',
          detailLevel: 'plain', // the same words for everyone; what a developer wants besides them is under Details
          customCallers: callers,
        });
        const reviewPayload = {
          runId: saved.runId,
          createdAt: new Date().toISOString(),
          workspacePath: repo,
          workstreamId: args.workstream_id || state.task?.taskId || null,
          allowedProviders: preflight.selectedModels,
          manifest: packet.manifest,
          sentCode: packet.sentCode.length ? packet.sentCode : null,
          totalDurationMs: fan.totalDurationMs,
          question: packet.safeQuestion,
          respondedCount: fan.results.length,
          totalSeats: fan.results.length + fan.failures.length,
          failures: fan.failures,
          evidenceProvenance: saved.evidenceProvenance,
          decisionBrief: saved.decisionBrief,
          integrityNotes: saved.integrityNotes || [],
          doFirst: saved.synthesis?.do_first || '',
          deliverable: saved.synthesis?.deliverable || '',
          onlyOne: saved.synthesis?.only_one || [],
          conflicts: saved.synthesis?.conflicts || [],
          agree: saved.synthesis?.agree || [],
          rawSeats: fan.results.map((r) => ({ id: r.seatKey || r.id, provider: r.seatLabel || r.provider, model: r.model, answeredBy: r.answeredBy, service: r.service, roleLens: r.roleLens || 'neutral', temperature: r.temperature, durationMs: r.durationMs || 0, parsed: r.parsed || {} })),
        };
        attachAll(reviewPayload, loadSavedRun(saved.runId));
        nameSources(reviewPayload.decisionBrief?.nextAction, repo);
        return { structuredContent: { review: reviewPayload } };
      } finally {
        live({ activity: 'idle', activityMessage: '', liveProgress: null });
      }
    }

    if (name === 'council_read_file') {
      const repo = resolveRepo(args.repo_path);
      const rawFile = String(args.file || '').trim().replace(/:\d+(?:-\d+)?$/, '');
      if (!rawFile || path.isAbsolute(rawFile)) throw new Error('File path must be inside the trusted project folder.');
      const ignoreRules = loadCouncilIgnore(repo);
      const candidate = path.resolve(repo, rawFile);
      const lexRel = path.relative(repo, candidate);
      if (lexRel.startsWith('..') || path.isAbsolute(lexRel) || isExcludedPath(lexRel, ignoreRules)) {
        throw new Error('Council cannot open files outside the project or files treated as secret.');
      }
      if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
        throw new Error('File not found in project.');
      }
      const realFile = fs.realpathSync(candidate);
      const realRel = path.relative(repo, realFile).replaceAll('\\', '/');
      if (realRel.startsWith('..') || path.isAbsolute(realRel) || isExcludedPath(realRel, ignoreRules)) {
        throw new Error('Council cannot open files outside the project or files treated as secret.');
      }
      const allLines = fs.readFileSync(realFile, 'utf8').split(/\r?\n/);
      const targetLine = Math.max(1, Number(args.line) || 1);
      const start = Math.max(1, targetLine - 20);
      const end = Math.min(allLines.length, start + 79);
      const snippet = allLines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`).join('\n');
      return {
        structuredContent: {
          ok: true,
          file: realRel,
          line: targetLine,
          startLine: start,
          text: scanSecrets(snippet, true).text,
        },
      };
    }

    if (name === 'council_ideas') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const scope = repo === '__general__' ? 'general' : 'repo';
      if (args.op === 'capture') {
        const idea = captureIdea({ ...args, repoPath: repo, scope, councilHome });
        return { structuredContent: { idea, inbox: loadIdeasInbox(repo, councilHome, scope) } };
      }
      if (args.op === 'update') {
        const idea = updateIdeaStatus({ ...args, repoPath: repo, scope, councilHome });
        return { structuredContent: { idea, inbox: loadIdeasInbox(repo, councilHome, scope) } };
      }
      if (args.op === 'ask') {
        const state = resumeWorkspaceTask({ repoPath: repo, scope, sessionId: args.session_id || '', readOnly: true, councilHome });
        const providers = checkProviderStatus();
        const preflight = resolveAskPreflight({ state, requestedSeats: args.seats, providers, ...myMembers() });
        if (preflight.blocked) throw new Error(preflight.reason);
        const board = loadIdeasInbox(repo, councilHome, scope).board;
        const more = Boolean(args.more) && board?.want === args.want;
        const seats = preflight.activeSeats || preflight.selectedModels.map((provider) => ({ provider }));
        const { cast, why } = ideaCast({
          want: args.want, providers, catalog: MODEL_CATALOG, justAsked: more ? board.rounds[0].asked : [], seats,
          pricing: { ...openRouterPrices(seats.map((s) => s.model)), ...currentPricing() },
        });
        if (!cast.length) throw new Error(why);
        const live = (patch) => publishLive({ owner: args.session_id || null, workspacePath: repo, ...patch });
        live({ activity: 'reviewing', activityMessage: 'Coming up with ideas...' });
        try {
          const { want, round } = await askForIdeas({
            want: args.want, cast, callers, seen: more ? board.rounds.flatMap((r) => r.ideas.map((i) => i.title)) : [],
            onProgress: (liveProgress) => live({ activity: 'reviewing', liveProgress }),
          });
          if (!round.ideas.length) return { structuredContent: { missed: round.missed, providers: checkProviderStatus() } };
          return { structuredContent: { inbox: saveIdeaRound({ repoPath: repo, scope, want, round, councilHome }) } };
        } finally {
          live({ activity: 'idle', activityMessage: '', liveProgress: null });
        }
      }
      return { structuredContent: { inbox: loadIdeasInbox(repo, councilHome, scope) } };
    }

    if (name === 'council_where_were_we') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const scope = repo === '__general__' ? 'general' : 'repo';
      return {
        structuredContent: whereWereWe({
          repoPath: repo,
          scope,
          sessionId: args.session_id || '',
          workstreamId: args.workstream_id || '',
          councilHome,
        }),
      };
    }

    if (name === 'council_search_runs') {
      const trusted = Array.isArray(allowedWorkspaces) && allowedWorkspaces.length
        ? allowedWorkspaces
        : loadTrustedWorkspaces(councilHome);
      const matches = searchSavedRuns({
        query: args.query || '',
        limit: Math.min(40, Math.max(1, Number(args.limit) || 20)),
        workspaceFilter: (wsPath) => {
          if (!wsPath || wsPath === '__general__') return true;
          if (!trusted || trusted.length === 0) return false;
          return trusted.some((root) => sameFolder(root, wsPath) || path.resolve(wsPath).toLowerCase().startsWith(path.resolve(root).toLowerCase() + path.sep));
        },
      });
      return { structuredContent: { query: String(args.query || ''), matches } };
    }

    if (name === 'council_search') {
      const repo = args.scope === 'general' ? '__general__' : resolveRepo(args.repo_path);
      const scope = repo === '__general__' ? 'general' : 'repo';
      return {
        structuredContent: {
          query: args.query || '',
          matches: searchWorkspaceMemory({ repoPath: repo, scope, query: args.query || '', councilHome }),
        },
      };
    }

    if (name === 'council_merge') {
      const repo = resolveRepo(args.repo_path);
      const res = mergeVerifiedTask({
        repoPath: repo,
        taskId: args.task_id || '',
        approvedByDeveloper: args.approved_by_developer === true,
        deleteBranch: args.delete_branch === true,
        councilHome,
      });
      return { structuredContent: { merged: true, ...res } };
    }

    throw new Error(`Unsupported tool "${name}".`);
  }

  // A long request brings a ticket. Its answer waits here, so a page that was reloaded can still collect it.
  const tickets = new Map();
  let inHand = 0;
  const nothingInHand = () => !inHand && !someoneWorks() && !signIns.busy() && ![...checks.values()].some((c) => c.busy);
  const answerCall = async ({ name, arguments: args, ticket }) => {
    if (name === 'council_collect') {
      return tickets.get(ticket) || { ok: false, error: 'Council was closed before this was finished, so there is no answer. Your question is still here.' };
    }
    inHand += 1;
    const answer = dispatchTool(name, args || {}).then((result) => ({ ok: true, result }), (err) => ({ ok: false, error: err?.message || String(err) })).finally(() => { inHand -= 1; });
    if (ticket) {
      tickets.set(ticket, answer);
      if (tickets.size > 20) tickets.delete(tickets.keys().next().value);
    }
    return answer;
  };

  const offer = (req) => (atThisComputer(req) ? offerApp() : null);
  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    // A website can point its own name at this computer and then read what Council answers. Its requests carry that name,
    // so only this computer's own address gets an answer. With remoteAuth other names are expected, and pairing guards them.
    if (!remoteAuth && !atThisComputer(req)) {
      const page = req.method === 'GET' && urlPath === '/';
      res.writeHead(403, { 'content-type': page ? 'text/html; charset=utf-8' : 'application/json', 'cache-control': 'no-store' });
      res.end(page ? renderWrongAddressHtml(server.address().port) : JSON.stringify({ ok: false, error: "Council only answers at this computer's own address." }));
      return;
    }

    if (req.method === 'GET' && urlPath === '/manifest.webmanifest') {
      const manifest = {
        name: 'Council — Multi-Model Decision Companion',
        short_name: 'Council',
        description: 'One invocation. Multiple minds. One direction.',
        start_url: '/',
        display: 'standalone',
        background_color: '#101317',
        theme_color: '#101317',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      };
      res.writeHead(200, { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(manifest, null, 2));
      return;
    }

    if (req.method === 'GET' && SPACE_PICTURES.includes(urlPath)) {
      res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'public, max-age=86400' });
      res.end(await fs.promises.readFile(new URL('./pictures' + urlPath, import.meta.url)));
      return;
    }

    if (req.method === 'GET' && urlPath === '/icon.svg') {
      const iconSvg = appIcon();
      res.writeHead(200, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' });
      res.end(iconSvg);
      return;
    }

    // Asked by whoever opens Council on this computer. A website cannot send that header here without being asked first, and
    // nobody answers it. Nothing is ever stopped for it: with work in hand this Council stays.
    if (req.method === 'POST' && urlPath === '/api/newest') {
      const may = Boolean(makeRoom) && !remoteAuth && req.headers['x-council-opening'] === '1';
      const leaving = may && changed() && nothingInHand();
      res.writeHead(may ? 200 : 403, { 'content-type': 'application/json', 'cache-control': 'no-store', connection: 'close' });
      res.end(JSON.stringify({ leaving }), () => {
        if (!leaving || !nothingInHand()) return;
        server.close(() => makeRoom());
        server.closeAllConnections();
      });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/pair') {
      if (!remoteAuth) {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, paired: true }));
        return;
      }
      if (Date.now() < pairBlockedUntil) {
        res.writeHead(429, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Too many failed pairing attempts. Try again in a minute.' }));
        return;
      }
      let body = '';
      try {
        body = await readBoundedBody(req, 4096);
      } catch (err) {
        res.writeHead(err.statusCode || 413, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || 'Payload too large.' }));
        return;
      }
      let supplied = '';
      try { supplied = String(JSON.parse(body || '{}').code || '').trim().toUpperCase(); } catch {}
      if (!activePairingCode) {
        res.writeHead(403, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Pairing code already used or expired. Restart Council to generate a new one.' }));
        return;
      }
      const expectedBuf = Buffer.from(String(activePairingCode), 'utf8');
      const suppliedBuf = Buffer.from(supplied, 'utf8');
      const valid = expectedBuf.length === suppliedBuf.length && crypto.timingSafeEqual(expectedBuf, suppliedBuf);
      if (!valid) {
        failedPairAttempts += 1;
        if (failedPairAttempts >= 5) {
          pairBlockedUntil = Date.now() + 60_000;
          failedPairAttempts = 0;
        }
        res.writeHead(403, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Invalid pairing code.' }));
        return;
      }
      failedPairAttempts = 0;
      activePairingCode = null;
      const deviceToken = crypto.randomBytes(24).toString('hex');
      pairedDevices.add(deviceToken);
      res.writeHead(200, {
        'content-type': 'application/json',
        'set-cookie': `council_device=${deviceToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`,
      });
      res.end(JSON.stringify({ ok: true, paired: true }));
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/unpair') {
      const cookies = parseCookies(req.headers?.cookie || '');
      if (cookies.council_device) pairedDevices.delete(cookies.council_device);
      res.writeHead(200, {
        'content-type': 'application/json',
        'set-cookie': 'council_device=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
      });
      res.end(JSON.stringify({ ok: true, unpaired: true }));
      return;
    }

    if (req.method === 'GET' && urlPath === '/') {
      if (!isDevicePaired(req)) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        res.end(renderPairScreenHtml());
        return;
      }
      // The opening screen goes out first. Looking up where the project stands keeps this process busy for a second or two.
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      await new Promise((sent) => res.write(openingHtml(), sent));
      await new Promise((next) => setTimeout(next, 30)); // room to hand over the sky it asks for
      try {
        const codexFound = lookForCodexApp(); // goes on while the project is looked up
        // Nobody starts with yesterday's numbers. An app that takes too long does not hold up the page: its number follows.
        const plansKnown = Promise.race([
          Promise.all([codexFound.then(() => whatIsLeft({ background: true })).catch(() => {}), whoIsIn(['gemini', 'grok'])]),
          new Promise((next) => setTimeout(next, PLANS_FIRST_MS).unref()),
        ]);
        const devMem = loadDeveloperMemory(councilHome);
        // Opened from an AI app with /council, that one leads. What the person chose stays saved as it is.
        const lead = (req.url.match(/[?&]lead=(claude|codex|gemini)\b/) || [])[1] || '';
        const host = detectHostIde(lead ? { name: { claude: 'Claude Code', codex: 'Codex', gemini: 'Antigravity' }[lead] } : null);
        let state = {
          paused: devMem.paused,
          detailLevel: devMem.detailLevel,
          layoutMode: devMem.layoutMode || 'inline',
          snapshot: { repoName: 'General Workspace', branch: 'general', dirtyFiles: [] },
          effectiveConstraints: [],
        };
        let inProject = false;
        try {
          // Where someone left off. Gone, or no longer allowed: then where Council was started
          let last = devMem.lastFolder;
          try { if (last && last !== '__general__') resolveRepo(last); } catch { last = ''; }
          const repo = last === '__general__' ? last : resolveRepo(last);
          inProject = repo !== '__general__';
          state = resumeWorkspaceTask({
            repoPath: repo,
            scope: repo === '__general__' ? 'general' : 'repo',
            fallbackToLastActive: !last,
            readOnly: true,
            allowedWorkspaces,
            councilHome,
          });
        } catch {
          // default general state
        }
        const work = inProject && state.snapshot?.repoPath ? await findWork(state.snapshot.repoPath) : undefined;
        await codexFound;
        await plansKnown;
        const providers = checkProviderStatus();
        const recentRuns = listRecentRuns({ limit: 15 });
        const here = inProject && state.snapshot?.repoPath ? state.snapshot.repoPath : '__general__';
        // What Git was not asked before is asked all at once. One by one it took seconds the first time.
        const toLookUp = [];
        let left = whatIsWaiting(here, toLookUp);
        if (toLookUp.length) {
          await lookUpChanges(toLookUp);
          left = whatIsWaiting(here);
        }
        const rawHtml = renderInteractiveFlightCard(
          {
            ...state,
            work,
            task: null,
            scope: inProject ? 'repo' : 'general',
            driftAlerts: [],
            layoutMode: devMem.layoutMode || 'inline',
            hostIde: host,
            calmMode: Boolean(devMem.calmMode),
            trail: Boolean(devMem.trail),
            preferredSeats: Array.isArray(devMem.preferredSeats) && devMem.preferredSeats.length >= 2 ? hostLeads(devMem.preferredSeats, lead) : undefined,
            preferredQuorum: typeof devMem.preferredQuorum === 'number' ? devMem.preferredQuorum : undefined,
            liveRev: liveUiState.rev,
            view: 'start', activity: 'idle',
            lastActiveSession: getLastActiveSession(councilHome),
            usage: getUsageSummary(councilHome),
            prompts: listPrompts({ councilHome }),
            teams: listTeams(councilHome),
            journalMeta: loadJournalMeta(councilHome),
            recentRuns,
            left,
            // Someone who picked members or asked something before is not new
            tableSet: Boolean(devMem.preferredSeats || recentRuns.length || left?.earlier?.length),
          },
          providers,
          listProjects()
        );
        const opens = (req.url.match(/[?&]run=([\w-]{1,60})(?=&|$)/) || [])[1] || '';
        const bootstrap = `<script>window.__COUNCIL_STANDALONE__ = { token: ${JSON.stringify(sessionToken)}, opens: ${JSON.stringify(opens)}, browse: ${canBrowse(req)}, editors: ${JSON.stringify(atThisComputer(req) ? editors.map(({ id, name }) => ({ id, name })) : [])}, apps: ${JSON.stringify(atThisComputer(req) ? appsHere({ home: appsHome }) : null)}, app: ${JSON.stringify(offer(req)?.link || '')}, door: ${JSON.stringify(door.offered && atThisComputer(req) ? door.view() : null)} };</script>`;
        const html = rawHtml.replace('<script>', `${bootstrap}\n<script>`);
        res.end(afterOpening(devMem.pageNotes && atThisComputer(req) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, () => notesScript(Boolean(standIns)) + '</body>') : html));
      } catch (err) {
        console.error('Council could not make its page:', err);
        res.end(OPENING_FAILED);
      }
      return;
    }

    if (req.method === 'GET' && urlPath === '/download/app') {
      const file = isDevicePaired(req) && !/^(?:cross|same)-site$/.test(req.headers['sec-fetch-site'] || '') && offer(req)?.file;
      if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('There is no app to download here.');
        return;
      }
      res.writeHead(200, {
        'content-type': 'application/octet-stream',
        'content-length': fs.statSync(file).size,
        'content-disposition': `attachment; filename="${path.basename(file).replace(/[^\w .()-]/g, '_')}"`,
        'cache-control': 'no-store',
      });
      pipeline(fs.createReadStream(file), res, () => {});
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/tool') {
      if (!isDevicePaired(req)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Device not paired. Pair this device first.' }));
        return;
      }
      const token = req.headers['x-council-token'];
      if (token !== sessionToken) {
        res.writeHead(403, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Forbidden: invalid session token.' }));
        return;
      }
      let body = '';
      try {
        body = await readBoundedBody(req, 10 * 1024 * 1024);
      } catch (err) {
        res.writeHead(err.statusCode || 413, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || 'Payload too large.' }));
        return;
      }
      try {
        const call = JSON.parse(body || '{}');
        if (call.name === 'council_lenses' && ['save', 'delete'].includes(call.arguments?.op) && !atThisComputer(req)) throw new Error('A lens can only be written or removed on the computer Council runs on.');
        if (call.name === 'council_browse_folder' && !canBrowse(req)) throw new Error('The folder window only opens on the computer Council runs on.');
        if (['council_connect_apps', 'council_try_apps', 'council_door'].includes(call.name) && !atThisComputer(req)) throw new Error('Apps can only be connected from the computer Council runs on.');
        if (call.name === 'council_cli_login' && !atThisComputer(req)) throw new Error('You can only sign in on the computer Council runs on.');
        if (call.name === 'council_page_notes' && !atThisComputer(req)) throw new Error('Notes can only be left on the computer Council runs on.');
        if (call.name === 'council_key' && !atThisComputer(req)) throw new Error('A key can only be added on the computer Council runs on.');
        if (call.name === 'council_service' && !atThisComputer(req)) throw new Error('A service can only be connected on the computer Council runs on.');
        if (call.name === 'council_open_copy' && !atThisComputer(req)) throw new Error('An editor only opens on the computer Council runs on.');
        const answer = await answerCall(call);
        res.writeHead(answer.ok ? 200 : 400, { 'content-type': 'application/json' });
        res.end(JSON.stringify(answer));
      } catch (err) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err?.message || String(err) }));
      }
      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  });

  server.on('close', () => { door.stop(); signIns.close(); });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      const url = `http://127.0.0.1:${actualPort}`;
      door.resume();
      lookForCodexApp().then(() => whatIsLeft({ background: true })).catch(() => {});
      if (openBrowser) openBrowserUrl(url);
      resolve({ server, url, port: actualPort, sessionToken, pairingCode: initialPairingCode });
    });
  });
}

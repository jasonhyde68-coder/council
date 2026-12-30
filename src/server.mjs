#!/usr/bin/env node
import path from 'node:path';
import { startAsk } from './asks.mjs';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { RootsListChangedNotificationSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { buildContextPacket, formatPreviewManifest } from './context.mjs';
import { DESIGN_GUIDE } from './design-taste.mjs';
import { chosenLens, forCouncil, lensesToPick } from './lenses.mjs';
import { buildVarianceSeats, checkProviderStatus, describeAskCost, fanOutBlind, reviewWithoutProject, ROLE_LENS_PROMPTS } from './providers.mjs';
import { rememberAsk } from './ask-again.mjs';
import { chatGuide } from './how-to.mjs';
import { openTable } from './open-table.mjs';
import { deleteTeam, findTeam, JOB_NAMES, describeTeams, listTeams, saveTeam, seatTeam, withTeam } from './teams.mjs';
import {
  evaluateEvidenceVerification,
  forTheChat,
  generateDirective,
  listRecentRuns,
  loadSavedRun,
  renderDecisionBrief,
  synthesizeAndSave,
} from './synthesizer.mjs';
import { whoAnswered } from './own-service.mjs';
import {
  computeNextAction,
  submitCompletionHandoff,
} from './orchestrator.mjs';
import {
  appendTaskDecision,
  chosenMembers,
  captureRepoSnapshot,
  detectHostIde,
  hostLeads,
  getCouncilHome,
  getLastActiveSession,
  getProgressiveSummary,
  listKnownWorkspaces,
  loadDeveloperMemory,
  mergeVerifiedTask,
  renderSessionBanner,
  resolveAskPreflight,
  resolveAuthorizedWorkspace,
  resumeWorkspaceTask,
  saveDeveloperMemory,
  saveTaskVerification,
  sessionIsOld,
  whoMayAnswer,
  setCouncilPaused,
  startWorkspaceTask,
} from './workspace.mjs';
import { formatUsageOneLiner, getUsageSummary } from './usage.mjs';
import { leftToDo } from './left-to-do.mjs';
import { whatWent } from './journey.mjs';
import { heldStep } from './put-together.mjs';
import { markDone } from './journal.mjs';
import { putAway, putBack } from './sessions.mjs';
import { askedFrom, keepPlace, newPanel, placeOf } from './panel-place.mjs';
import { weight } from './still-needed.mjs';
import { detectTaskTopic, loadVerifyStats, recordVerificationOutcome } from './model-intel.mjs';
import { renderMcpAppHtml } from './card-ui.mjs';

// Parse optional startup --workspace <dir> allowlist flags
const startupAllowedWorkspaces = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--workspace' && process.argv[i + 1]) {
    startupAllowedWorkspaces.push(process.argv[++i]);
  }
}

// Host-provided MCP workspace roots (refreshed on connect and notifications/roots/list_changed)
let mcpClientRoots = [];
let mcpHostIde = detectHostIde(null);

function uriToLocalPath(uri) {
  try {
    if (typeof uri === 'string' && uri.startsWith('file://')) {
      return fileURLToPath(uri);
    }
  } catch {
    // ignore malformed file URI
  }
  return '';
}

function authorizedRepo(repoPath) {
  const explicitAllow = startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null;
  return resolveAuthorizedWorkspace(repoPath || '', explicitAllow, {
    mcpRoots: mcpClientRoots,
  });
}

// Live state for the always-on Council sidebar tab (polled by council_live_state, 0ms, zero LLM cost)
const liveUiState = {
  rev: 1,
  view: 'start',
  activity: 'idle',
  activityMessage: '',
  liveProgress: null,
  review: null,
  directive: null,
  verification: null,
  proseMarkdown: '',
  chatNow: null, // what the chat beside the sidebar is about, as its AI put it
  updatedAt: new Date().toISOString(),
};

function publishLiveUi(patch = {}) {
  Object.assign(liveUiState, patch, {
    rev: liveUiState.rev + 1,
    updatedAt: new Date().toISOString(),
  });
}

/** Someone who picked no members and asked nothing yet. */
const firstVisit = () => !loadDeveloperMemory().preferredSeats && !listRecentRuns({ limit: 1 }).length;

/** A follow-up keeps the lens of the answer it goes on from, within the same project. */
function lensBefore(runId, repo) {
  if (!runId) return null;
  const place = (p) => (p === '__general__' ? p : path.resolve(String(p || '')).toLowerCase());
  try {
    const run = loadSavedRun(runId);
    return place(run.workspacePath) === place(repo) ? run.lens : null;
  } catch {
    return null; // an answer that is gone has no lens to keep
  }
}
/** What the page shows of a lens: its name, not its text. */
const lensOnPage = (lens) => (lens ? { id: lens.id, name: lens.name, form: lens.form || '' } : null);

const COUNCIL_APP_URI = 'ui://council/app.html';
// The same page under its own name for opening Council: only this one says it belongs beside the chat, so a card another tool draws stays where it is
const COUNCIL_BESIDE_URI = 'ui://council/beside.html';
// Chat-invoked tools render INLINE in the conversation (no aux_pane auto-hijack)
const AUX_PANE_META = {
  ui: { resourceUri: COUNCIL_APP_URI },
};
// Single optional sidebar & side-pane entrypoint on council_open_panel (never auto-triggered by normal chat tools)
const GLOBAL_AND_AUX_PANE_META = {
  ui: { resourceUri: COUNCIL_BESIDE_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'Council', hideFloatingComposer: true },
      { type: 'global', title: 'Council' },
    ],
  },
};

function normWsKey(p) {
  return String(p || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function filterRunsForWorkspace(runs, repoPath, isGeneral) {
  if (!Array.isArray(runs)) return [];
  const target = isGeneral ? '__general__' : normWsKey(repoPath);
  if (!target) return runs;
  const scoped = runs.filter((r) => {
    const rw = normWsKey(r.workspacePath || '');
    if (target === '__general__') return !rw || rw === '__general__';
    return rw === target;
  });
  return scoped;
}
const PROVIDER_ENUM = z.enum(['claude', 'codex', 'gemini', 'openrouter', 'cursor', 'custom', 'deepseek', 'grok', 'qwen']);
const ROLE_LENS_ENUM = z.enum(Object.keys(ROLE_LENS_PROMPTS));
const SEAT_SCHEMA = z.object({
  chair: z.number().int().min(1).max(7).optional(),
  id: z.string().min(1),
  label: z.string().optional(),
  provider: z.string().min(1),
  model: z.string().min(1),
  reasoningEffort: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  roleLens: ROLE_LENS_ENUM.optional().default('neutral'),
  temperature: z.number().min(0).max(1.5).optional(),
});
/** Kept loose, but still said to be an object: Gemini refuses every tool when one list does not say what is in it. */
const ANY_SEAT = z.object({}).passthrough();

function buildAppStructuredContent(state, providers, extra = {}) {
  const devMem = loadDeveloperMemory();
  const isGeneral = state.task?.scope === 'general' || state.snapshot?.repoPath === '__general__' || state.snapshot?.branch === 'general';
  return {
    liveRev: liveUiState.rev,
    view: extra.view || liveUiState.view || 'start',
    activity: liveUiState.activity,
    activityMessage: liveUiState.activityMessage,
    liveProgress: liveUiState.liveProgress,
    chatNow: liveUiState.chatNow,
    taskId: state.task?.taskId || null,
    workstreamId: state.task?.workstreamId || state.task?.taskId || null,
    branchStatus: state.task?.branchStatus || null,
    scope: isGeneral ? 'general' : state.task?.scope || 'repo',
    repoPath: isGeneral ? '' : state.snapshot?.repoPath || '',
    repoName: state.snapshot?.repoName || 'General Workspace',
    branch: state.snapshot?.branch || 'general',
    knownWorkspaces: listKnownWorkspaces(undefined, { extraRoots: mcpClientRoots }),
    resumedFromGlobal: Boolean(state.resumedFromGlobal),
    paused: Boolean(state.paused || state.task?.paused || devMem.paused),
    detailLevel: devMem.detailLevel || 'plain',
    layoutMode: devMem.layoutMode || 'inline',
    hostIde: mcpHostIde,
    objective: state.task?.objective || '',
    tier: state.task?.preset || state.task?.strengthRecommendation?.tier || 'balanced',
    seats: extra.seats || [], // empty: the sidebar keeps the members it has
    sessionOld: sessionIsOld(state),
    firstVisit: firstVisit(),
    quorum: state.task?.quorum || 2,
    boundaries: state.effectiveConstraints || [],
    providers,
    usage: getUsageSummary(),
    usageOneLiner: formatUsageOneLiner(getUsageSummary()),
    teams: listTeams(),
    recentRuns: filterRunsForWorkspace(listRecentRuns({ limit: 40 }), isGeneral ? '__general__' : state.snapshot?.repoPath, isGeneral).slice(0, 15),
    review: extra.review !== undefined ? extra.review : liveUiState.review,
    directive: extra.directive !== undefined ? extra.directive : liveUiState.directive,
    verification: extra.verification !== undefined ? extra.verification : liveUiState.verification,
    proseMarkdown: extra.proseMarkdown !== undefined ? extra.proseMarkdown : liveUiState.proseMarkdown,
    revision: {
      branch: state.snapshot.branch,
      headSha: state.snapshot.headSha,
      diffHash: state.snapshot.diffHash,
      snapshotComplete: state.snapshot.snapshotComplete !== false,
    },
    driftAlerts: state.driftAlerts || [],
    latestHandoff: state.latestHandoff
      ? {
          handoffId: state.latestHandoff.handoffId,
          submittedBy: state.latestHandoff.submittedBy,
          directiveId: state.latestHandoff.directiveId || null,
          evidenceOrigin: state.latestHandoff.rawEvidence?.evidenceOrigin || 'agent_supplied',
          changedFiles: state.latestHandoff.rawEvidence?.changedFiles || [],
          revision: state.latestHandoff.rawEvidence?.revision || null,
          testCommand: state.latestHandoff.rawEvidence?.testCommand || '',
          testExitCode: state.latestHandoff.rawEvidence?.testExitCode ?? null,
          implementationSummary: state.latestHandoff.agentClaims?.implementationSummary || '',
          evidenceRef: state.latestHandoff._path || null,
        }
      : null,
    staleReasons: state.staleReasons || [],
    nextAction: state.nextAction || computeNextAction(state),
  };
}

const REMOTE_READONLY_ALLOWLIST = new Set([
  'council_ask',
  'council_status',
  'council_inspect',
  'council_preview',
  'council_open_run',
]);

export function createCouncilMcpServer({ allowedWorkspaces = null, readOnlyRemote = false, remoteDefaultGeneral = false } = {}) {
  const explicitWorkspaces = Array.isArray(allowedWorkspaces) && allowedWorkspaces.length
    ? allowedWorkspaces
    : null;
  const effectiveAllowedWorkspaces = explicitWorkspaces || startupAllowedWorkspaces;
  const authorizedRepo = (repoPath) => {
    if (remoteDefaultGeneral && !explicitWorkspaces) {
      if (repoPath && repoPath !== '__general__') {
        throw new Error('Remote gateway has no local workspace authorized. Restart `council remote --workspace <dir>` to allow local folder access.');
      }
      return '__general__';
    }
    const explicitAllow = effectiveAllowedWorkspaces.length ? effectiveAllowedWorkspaces : null;
    return resolveAuthorizedWorkspace(repoPath || '', explicitAllow, {
      mcpRoots: mcpClientRoots,
    });
  };

  const server = new McpServer({
    name: 'council',
    version: '0.8.0',
  }, readOnlyRemote ? {} : {
    instructions: 'Council keeps what is still open in each project: warnings, next steps and ideas from earlier sessions. When work in this chat takes care of one of them, or the user drops it, tell Council with council_open_points, so it stops offering it. That asks no AI and costs nothing. Do not read the list out unless the user asks for it.',
  });

  if (readOnlyRemote) {
    const origRegisterTool = server.registerTool.bind(server);
    const origTool = server.tool.bind(server);
    server.registerTool = (name, ...rest) => {
      if (!REMOTE_READONLY_ALLOWLIST.has(name)) return undefined;
      return origRegisterTool(name, ...rest);
    };
    server.tool = (name, ...rest) => {
      if (!REMOTE_READONLY_ALLOWLIST.has(name)) return undefined;
      return origTool(name, ...rest);
    };
  }

async function refreshMcpRoots() {
  try {
    const res = await server.server.listRoots();
    const roots = (res?.roots || []).map((r) => uriToLocalPath(r.uri)).filter(Boolean);
    mcpClientRoots = roots;
    publishLiveUi({});
  } catch {
    // Host does not advertise roots capability; fall back to trustedWorkspaces / cwd
  }
}

server.server.oninitialized = () => {
  try {
    mcpHostIde = detectHostIde(server.server.getClientVersion?.() || null);
  } catch {
    mcpHostIde = detectHostIde(null);
  }
  refreshMcpRoots();
};
try {
  server.server.setNotificationHandler(RootsListChangedNotificationSchema, async () => {
    await refreshMcpRoots();
  });
} catch {
  // Older SDK or host without roots notifications
}

/* MCP App UI Resource (renders live always-on Council Sidebar Panel inside Antigravity) */
for (const [name, uri] of [['council-flight-card', COUNCIL_APP_URI], ['council-beside-the-chat', COUNCIL_BESIDE_URI]]) server.registerResource(
  name,
  uri,
  {
    title: 'Council',
    description: 'Council in the chat or beside it: up to 7 members, a line from each into one next step, and who agrees with it.',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: { prefersBorder: false },
      'com.google.antigravity/ui': { scrollable: false },
    },
  },
  async () => {
    const providers = checkProviderStatus();
    const devMem = loadDeveloperMemory();
    let state = {
      paused: devMem.paused,
      detailLevel: devMem.detailLevel,
      layoutMode: devMem.layoutMode || 'inline',
      snapshot: { repoName: 'General Workspace', branch: 'general', dirtyFiles: [] },
      effectiveConstraints: [],
    };
    try {
      const repo = authorizedRepo('');
      state = resumeWorkspaceTask({
        repoPath: repo,
        scope: repo === '__general__' ? 'general' : 'repo',
        fallbackToLastActive: true,
        readOnly: true,
        allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
      });
    } catch {
      // Fall back to clean default state
    }
    return {
      contents: [
        {
          uri,
          mimeType: 'text/html;profile=mcp-app',
          // Claude opens it in its side pane by itself when the page says so here. Asking afterwards is refused without a press.
          ...(uri === COUNCIL_BESIDE_URI && hasSidePane() ? { _meta: { ui: { prefersBorder: false, preferredDisplayMode: 'fullscreen' } } } : {}),
          text: renderMcpAppHtml(
            {
              ...state,
              task: null,
              driftAlerts: [],
              layoutMode: devMem.layoutMode || 'inline',
              hostIde: mcpHostIde,
              calmMode: Boolean(devMem.calmMode),
              preferredSeats: Array.isArray(devMem.preferredSeats) && devMem.preferredSeats.length >= 2 ? hostLeads(devMem.preferredSeats, mcpHostIde?.provider) : undefined,
              preferredQuorum: typeof devMem.preferredQuorum === 'number' ? devMem.preferredQuorum : undefined,
              liveRev: liveUiState.rev,
              view: liveUiState.view,
              activity: liveUiState.activity,
              activityMessage: liveUiState.activityMessage,
              review: liveUiState.review,
              directive: liveUiState.directive,
              verification: liveUiState.verification,
              proseMarkdown: liveUiState.proseMarkdown,
              lastActiveSession: getLastActiveSession(),
              usage: getUsageSummary(),
              teams: listTeams(),
              recentRuns: filterRunsForWorkspace(
                listRecentRuns({ limit: 40 }),
                state.snapshot?.repoPath === '__general__' ? '__general__' : state.snapshot?.repoPath,
                state.snapshot?.repoPath === '__general__' || state.snapshot?.branch === 'general'
              ).slice(0, 15),
            },
            providers,
            listKnownWorkspaces(undefined, { extraRoots: mcpClientRoots })
          ),
        },
      ],
    };
  }
);

/** Who sits down when nothing else was said: the members someone chose, or else the ones who can answer. */
/** The members chosen in Council, and when. They answer in every chat. */
function myMembers() {
  const { preferredSeats, preferredSeatsAt } = loadDeveloperMemory();
  return { preferredSeats, preferredSeatsAt };
}
/** The same, ready to show. */
function chosenSeats({ preferredSeats, preferredSeatsAt } = {}, providers, state = null) {
  const seats = chosenMembers({ state, preferredSeats, preferredSeatsAt, providers, hostProvider: mcpHostIde?.provider || null }) || [];
  return seats.map((s, i) => ({ id: `seat-${i + 1}`, roleLens: 'neutral', reasoningEffort: 'medium', ...s }));
}

/** What is known about a project for the panel, also when it is none or may not be opened. */
function panelState(repo_path) {
  try {
    const repo = authorizedRepo(repo_path);
    return resumeWorkspaceTask({
      repoPath: repo,
      scope: repo === '__general__' ? 'general' : 'repo',
      fallbackToLastActive: false,
      readOnly: true,
      allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
    });
  } catch {
    const devMem = loadDeveloperMemory();
    return {
      paused: devMem.paused,
      detailLevel: devMem.detailLevel,
      snapshot: { repoName: 'General Workspace', branch: 'general', headSha: 'none', diffHash: 'general', snapshotComplete: true },
      effectiveConstraints: [],
    };
  }
}

/* 0a. App-only live state polling tool (invisible to model, 0ms, zero LLM cost) */
server.registerTool(
  'council_live_state',
  {
    description: 'App-only live state sync for the always-on Council sidebar panel.',
    inputSchema: {
      since_rev: z.number().int().optional(),
      repo_path: z.string().optional(),
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ since_rev, repo_path } = {}) => {
    if (typeof since_rev === 'number' && since_rev === liveUiState.rev) {
      return {
        content: [{ type: 'text', text: 'unchanged' }],
        structuredContent: { unchanged: true, liveRev: liveUiState.rev },
      };
    }
    const providers = checkProviderStatus(), state = panelState(repo_path);
    const structured = buildAppStructuredContent(state, providers);
    // A panel where nobody could answer yet asks again and again (since -1): these are the members who can now
    const seats = since_rev === -1 ? chosenSeats(loadDeveloperMemory(), providers, state) : null;
    return {
      content: [{ type: 'text', text: 'synced' }],
      structuredContent: { unchanged: false, ...structured, ...(seats ? { seats } : {}) },
    };
  }
);

/* App-only: a chat that was left and opened again draws its panel anew. This is where it was. */
server.registerTool(
  'council_panel_place',
  {
    description: 'App-only: keeps where a Council panel was, and gives it back when its chat is opened again.',
    inputSchema: {
      panel_id: z.string().regex(/^panel-[\w-]{8,60}$/),
      repo_path: z.string().optional(),
      keep: z.object({
        run_id: z.string().max(200).optional().default(''),
        typed: z.string().max(100000).optional().default(''),
        follow_up: z.boolean().optional().default(false),
        lens: z.object({ id: z.string().max(100), name: z.string().max(200), form: z.string().max(40).optional().default('') }).nullable().optional().default(null),
      }).optional(),
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ panel_id, repo_path, keep }) => {
    if (keep) {
      keepPlace(panel_id, { runId: keep.run_id, typed: keep.typed, followUp: keep.follow_up, lens: keep.lens });
      return { content: [{ type: 'text', text: 'kept' }], structuredContent: { kept: true } };
    }
    const place = placeOf(panel_id);
    let review = null;
    try {
      if (place.runId) review = savedReview(place.runId);
    } catch { /* an answer that is gone, or in a folder that may not be opened now: the panel starts fresh */ }
    const providers = checkProviderStatus(), state = panelState(repo_path);
    return {
      content: [{ type: 'text', text: 'synced' }],
      structuredContent: { ...buildAppStructuredContent(state, providers, { view: 'start', review, seats: chosenSeats(loadDeveloperMemory(), providers, state) }), place },
    };
  }
);

/* App-only: the lenses someone can pick in the panel. Writing or removing one stays in Council's own window. */
server.registerTool(
  'council_lenses',
  { description: 'App-only list of lenses for the Council panel.', inputSchema: {}, _meta: { ui: { visibility: ['app'] } } },
  async () => {
    const lenses = lensesToPick();
    return { content: [{ type: 'text', text: `${lenses.length} lenses` }], structuredContent: { lenses } };
  }
);

/* 0b. App-only user preference tool (Plain English / Technical, Layout, On / Off) */
server.registerTool(
  'council_set_prefs',
  {
    description: 'App-only preference saver for Plain English/Technical mode, Layout (inline/sidebar/fullscreen), and global On/Off toggle.',
    inputSchema: {
      detail_level: z.enum(['plain', 'technical']).optional(),
      layout_mode: z.enum(['inline', 'sidebar', 'fullscreen']).optional(),
      preferred_seats: z.array(ANY_SEAT).min(2).max(7).optional(),
      preferred_quorum: z.number().int().min(2).max(7).optional(),
      seats: z.array(ANY_SEAT).min(2).max(7).optional(),
      quorum: z.number().int().min(2).max(7).optional(),
      paused: z.boolean().optional(),
      repo_path: z.string().optional(),
      scope: z.enum(['repo', 'general']).optional(),
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ detail_level, layout_mode, preferred_seats, preferred_quorum, seats, quorum, paused, repo_path, scope } = {}) => {
    if (detail_level) {
      saveDeveloperMemory({ detailLevel: detail_level });
    }
    if (layout_mode) {
      saveDeveloperMemory({ layoutMode: layout_mode });
    }
    const incomingSeats = Array.isArray(seats) ? seats : Array.isArray(preferred_seats) ? preferred_seats : null;
    const incomingQuorum = Number(quorum || preferred_quorum) || undefined;
    if (incomingSeats && incomingSeats.length >= 2 && incomingSeats.length <= 7) {
      saveDeveloperMemory({ preferredSeats: incomingSeats, preferredQuorum: incomingQuorum });
    }
    let state = null;
    if (typeof paused === 'boolean') {
      const isGeneral = scope === 'general';
      let repo = '__general__';
      if (!isGeneral) {
        try {
          repo = authorizedRepo(repo_path);
        } catch {
          repo = '__general__';
        }
      }
      state = setCouncilPaused({
        repoPath: repo,
        paused,
        scope: repo === '__general__' ? 'general' : 'repo',
      });
    }
    publishLiveUi({});
    const devMem = loadDeveloperMemory();
    return {
      content: [{ type: 'text', text: `Updated Council preferences (detailLevel=${devMem.detailLevel}, layoutMode=${devMem.layoutMode}, paused=${devMem.paused}).` }],
      structuredContent: {
        liveRev: liveUiState.rev,
        detailLevel: devMem.detailLevel,
        layoutMode: devMem.layoutMode,
        paused: state ? Boolean(state.paused) : devMem.paused,
      },
    };
  }
);

/** A saved answer the way the page takes it. */
function savedReview(run_id) {
  const run = loadSavedRun(run_id);
  if (run.workspacePath && run.workspacePath !== '__general__') {
    authorizedRepo(run.workspacePath);
  }
  return {
    runId: run.runId,
    parentRunId: run.parentRunId || null,
    question: run.question || '',
    lens: lensOnPage(run.lens),
    respondedCount: run.results?.length || 0,
    totalSeats: (run.results?.length || 0) + (run.failures?.length || 0),
    failures: run.failures || [],
    evidenceProvenance: run.evidenceProvenance || null,
    decisionBrief: renderDecisionBrief(run, 'founder'),
    integrityNotes: run.integrityNotes || [],
    doFirst: run.synthesis?.do_first || '',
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
}

/* 0c. App-only historical review loader (opens any saved run in the Review view) */
server.registerTool(
  'council_open_run',
  {
    description: 'App-only tool to open a previously saved Council review from Review History.',
    inputSchema: {
      run_id: z.string().min(6),
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ run_id }) => {
    const reviewPayload = savedReview(run_id);
    publishLiveUi({
      view: 'review',
      activity: 'idle',
      activityMessage: '',
      review: reviewPayload,
    });
    return {
      content: [{ type: 'text', text: `Loaded review ${reviewPayload.runId}` }],
      structuredContent: {
        liveRev: liveUiState.rev,
        view: 'review',
        review: reviewPayload,
      },
    };
  }
);

/* 0d. App-only 0ms Share Manifest preview (for Add Diff before sending) */
server.registerTool(
  'council_preview',
  {
    description: 'App-only 0ms dry-run preview showing exact files, diff hunks, exclusions, tokens, and secret findings before sending.',
    inputSchema: {
      repo_path: z.string().optional(),
      diff_mode: z.string().optional().default('head'),
      files: z.array(z.string()).optional().default([]),
      question: z.string().optional().default('Preview context'),
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ repo_path, diff_mode, files, question } = {}) => {
    const repo = authorizedRepo(repo_path);
    if (repo === '__general__') {
      return {
        content: [{ type: 'text', text: 'General workspace — no repository diff.' }],
        structuredContent: { isGeneral: true, diffHunks: 0, includedFiles: [], excludedFiles: [], estimatedTokens: 0, secretCount: 0 },
      };
    }
    const packet = buildContextPacket({
      question: question || 'Preview context',
      repoPath: repo,
      diffMode: diff_mode || 'head',
      files: files || [],
      mode: 'quick',
      allowRedact: false,
    });
    return {
      content: [{ type: 'text', text: formatPreviewManifest(packet.manifest, ['preview']) }],
      structuredContent: {
        repoName: packet.manifest.repoPath,
        diffMode: packet.manifest.diffMode,
        diffHunks: packet.manifest.diffHunks,
        includedFiles: packet.manifest.includedFiles,
        excludedFiles: packet.manifest.excludedFiles,
        droppedFiles: packet.manifest.droppedFiles,
        estimatedTokens: packet.manifest.estimatedTokens,
        truncated: packet.manifest.truncated,
        secretCount: packet.secretFindings.reduce((sum, f) => sum + f.count, 0),
        secretFindings: packet.secretFindings,
      },
    };
  }
);

/* 1. council_start */
server.registerTool(
  'council_start',
  {
    description:
      'Start a new isolated Council task in an authorized workspace. Establishes objective, acceptance criteria, task constraints, repository persistent boundaries, 2-7 dynamic seats, quorum, and operating mode without modifying tracked repo files.',
    inputSchema: {
      objective: z.string().min(3).describe('The session North Star / objective to preserve across hosts.'),
      scope: z
        .enum(['repo', 'general'])
        .optional()
        .default('repo')
        .describe('Use "repo" for a codebase task, or "general" for non-repo strategy/brainstorming/writing.'),
      preset: z
        .string()
        .optional()
        .describe('Optional roster/cost tier preset (e.g., "light", "balanced", "heavy", "local").'),
      repo_path: z.string().optional().describe('Target repository path (omit when scope is "general").'),
      session_id: z.string().optional().describe('Optional client session ID to bind this workstream without clobbering other concurrent sessions.'),
      acceptance_criteria: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Measurable requirements (assigned stable IDs REQ-01, REQ-02, ...).'),
      constraints: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Task-specific temporary constraints (e.g., "Read only.", "Do not deploy.").'),
      repo_constraints: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Persistent repository-level boundaries inherited by future tasks in this repo.'),
      allowed_paths: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Optional relative paths/directories allowed for edits; edits outside trigger drift alerts.'),
      protected_paths: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Optional relative paths/directories that must never be modified during this task.'),
      models: z
        .array(PROVIDER_ENUM)
        .optional()
        .describe('Only when the user wants no other AIs than these to see this work. Left out, the members chosen in Council answer.'),
      seats: z
        .array(SEAT_SCHEMA)
        .min(2)
        .max(7)
        .optional()
        .describe('Optional custom 2-7 seat roster with per-seat model, reasoningEffort, and roleLens.'),
      quorum: z
        .number()
        .int()
        .min(2)
        .max(7)
        .optional()
        .describe('Minimum number of seats required to form quorum (2-7).'),
      auto_branch: z
        .boolean()
        .optional()
        .default(false)
        .describe('When true in a Git repo, automatically creates and checks out an isolated council/<slug> task branch so main stays untouched until verified merge.'),
      tracking_mode: z
        .enum(['task', 'branch', 'worktree'])
        .optional()
        .describe('Explicit tracking mode: save task only, create a branch, or create an isolated worktree.'),
      mode: z.enum(['on_demand', 'guided', 'continuous']).optional().default('guided'),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: AUX_PANE_META,
  },
  async (args) => {
    const isGeneral = args.scope === 'general';
    const repo = isGeneral ? '__general__' : authorizedRepo(args.repo_path);
    const effectiveScope = repo === '__general__' ? 'general' : args.scope || 'repo';
    saveDeveloperMemory({ paused: false });
    const state = startWorkspaceTask({
      repoPath: repo,
      scope: effectiveScope,
      sessionId: args.session_id || '',
      objective: args.objective,
      acceptanceCriteria: args.acceptance_criteria,
      taskConstraints: args.constraints,
      repoConstraints: args.repo_constraints,
      allowedPaths: args.allowed_paths,
      protectedPaths: args.protected_paths,
      providers: args.seats?.length ? [...new Set(args.seats.map((s) => s.provider))] : args.models || ['claude', 'codex', 'gemini'],
      providersChosen: Boolean(args.models?.length),
      seats: args.seats || null,
      quorum: args.quorum ?? null,
      autoBranch: Boolean(args.auto_branch),
      trackingMode: args.tracking_mode || (args.auto_branch ? 'branch' : 'task'),
      preset: args.preset || '',
      mode: args.mode,
      allowRedact: Boolean(args.allow_redact),
    });
    const providers = checkProviderStatus();
    publishLiveUi({ view: 'start', activity: 'idle', activityMessage: '' });
    return {
      content: [{ type: 'text', text: renderSessionBanner(state, providers) }],
      structuredContent: buildAppStructuredContent(state, providers, { view: 'start' }),
    };
  }
);

/* 2. council_resume */
server.registerTool(
  'council_resume',
  {
    description:
      'Resume the active task (or recover the last active Living Handoff across any host), or toggle Council On/Off even when no task is active.',
    inputSchema: {
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
      workstream_id: z.string().optional().describe('Optional explicit workstream/task ID to attach this review to.'),
      session_id: z.string().optional().describe('Optional client session ID for isolated per-session routing.'),
      parent_run_id: z.string().optional().describe('Optional parent run_id when asking a follow-up on an existing review.'),
      scope: z.enum(['repo', 'general']).optional().default('repo'),
      task_id: z.string().optional().describe('Optional historical taskId to switch back to.'),
      fallback_to_last_active: z
        .boolean()
        .optional()
        .default(true)
        .describe('If no task exists in this folder, seamlessly recover ~/.council/last-active.json.'),
      paused: z
        .boolean()
        .optional()
        .describe('Set true to pause Council into Solo Mode (/council off), or false to resume Council Mode (/council on). Works even without an active task.'),
    },
    _meta: AUX_PANE_META,
  },
  async ({ repo_path, workstream_id, session_id, scope, task_id, fallback_to_last_active, paused }) => {
    const isGeneral = scope === 'general';
    const repo = isGeneral ? '__general__' : authorizedRepo(repo_path);
    const effectiveScope = repo === '__general__' ? 'general' : scope || 'repo';
    const state =
      typeof paused === 'boolean'
        ? setCouncilPaused({ repoPath: repo, paused, taskId: task_id || '', scope: effectiveScope })
        : resumeWorkspaceTask({
            repoPath: repo,
            scope: effectiveScope,
            taskId: task_id || '',
            workstreamId: workstream_id || '',
            sessionId: session_id || '',
            fallbackToLastActive: Boolean(fallback_to_last_active),
            allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
          });
    const providers = checkProviderStatus();
    publishLiveUi({ activity: 'idle', activityMessage: '' });
    const banner = renderSessionBanner(state, providers);
    const structured = buildAppStructuredContent(state, providers);
    return {
      content: [
        {
          type: 'text',
          text: `${banner}\n\n\`\`\`json\n${JSON.stringify(structured, null, 2)}\n\`\`\``,
        },
      ],
      structuredContent: structured,
    };
  }
);

/* 2b. council_handoff */
server.tool(
  'council_handoff',
  'Submit a structured completion handoff for the active task so another coding host can pick up and independently verify the actual changes without copying conversations.',
  {
    repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
    task_id: z.string().optional().describe('Optional explicit taskId (rejected if it does not match).'),
    directive_id: z.string().optional().describe('Optional originating directive ID.'),
    submitted_by: z.string().min(1).describe('Name of the submitting agent or developer (e.g., "Gemini", "Claude", "Codex").'),
    scope: z.string().optional().default('').describe('Brief scope of what was attempted.'),
    changed_files: z.array(z.string()).optional().default([]).describe('Relative paths of files modified or created.'),
    test_command: z.string().optional().default('').describe('Command run to test changes (if any).'),
    test_exit_code: z.number().nullable().optional().default(null).describe('Exit code of the test command.'),
    raw_test_output: z.string().optional().default('').describe('Raw test output snippet (scanned for secrets).'),
    evidence_origin: z
      .enum(['agent_supplied', 'independently_reproduced'])
      .optional()
      .default('agent_supplied')
      .describe('Distinguishes agent-supplied output from independently reproduced results.'),
    implementation_summary: z.string().min(1).describe('Concise summary of what the agent claims it changed.'),
    unresolved_issues: z.array(z.string()).optional().default([]),
    recommended_next_action: z.string().optional().default(''),
    allow_redact: z.boolean().optional().default(false),
  },
  async (args) => {
    const repo = authorizedRepo(args.repo_path);
    const active = resumeWorkspaceTask({ repoPath: repo });
    if (args.task_id && active.task && active.task.taskId !== args.task_id) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Task isolation blocked: handoff task_id "${args.task_id}" does not match active task "${active.task.taskId}".`,
          },
        ],
      };
    }

    const record = submitCompletionHandoff({
      repoPath: repo,
      taskId: args.task_id || active.task?.taskId || '',
      directiveId: args.directive_id || '',
      submittedBy: args.submitted_by,
      scope: args.scope,
      changedFiles: args.changed_files,
      testCommand: args.test_command,
      testExitCode: args.test_exit_code ?? null,
      rawTestOutput: args.raw_test_output,
      evidenceOrigin: args.evidence_origin,
      implementationSummary: args.implementation_summary,
      unresolvedIssues: args.unresolved_issues,
      recommendedNextAction: args.recommended_next_action,
      allowRedact: Boolean(args.allow_redact),
    });

    const updated = resumeWorkspaceTask({ repoPath: repo, taskId: record.taskId });
    return {
      content: [
        {
          type: 'text',
          text: `### Council Handoff Recorded — \`${record.handoffId}\`\n- **Task:** \`${record.taskId}\`\n- **Submitted by:** ${record.submittedBy}\n- **Evidence origin:** \`${record.rawEvidence.evidenceOrigin}\`\n- **Revision:** \`${record.rawEvidence.revision.branch}\` @ \`${record.rawEvidence.revision.headSha}\` (\`${record.rawEvidence.revision.diffHash}\`)\n- **Next:** ${updated.nextAction.label}`,
        },
      ],
    };
  }
);

/* 3. council_status */
server.registerTool(
  'council_status',
  {
    description:
      'Report Council provider readiness, active workspace task state, preserved boundaries, and verification staleness.',
    inputSchema: {
      repo_path: z.string().optional().describe('Optional workspace path within authorized boundary.'),
    },
    _meta: AUX_PANE_META,
  },
  async ({ repo_path } = {}) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({
      repoPath: repo,
      scope: repo === '__general__' ? 'general' : 'repo',
      fallbackToLastActive: true,
      readOnly: true,
      allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
    });
    const providers = checkProviderStatus();
    return {
      content: [{ type: 'text', text: renderSessionBanner(state, providers) }],
      structuredContent: buildAppStructuredContent(state, providers),
    };
  }
);

/* 3a. council_open_panel (optional sidebar / full-page entrypoint) */
server.registerTool(
  'council_open_panel',
  {
    description:
      'Show Council in this app, while the chat goes on. Call it when the user asks for the sidebar, or when council_open_table says this app can show it.',
    inputSchema: {
      repo_path: z.string().optional().describe('Optional workspace path within authorized boundary.'),
      working_on: z.string().trim().max(160).optional().describe('What the user is working on in this chat, in one short everyday line, so Council opens where they are. Leave it out when nothing is going on yet. Never a secret. It only shows there: no member gets it.'),
      decided: z.string().trim().max(200).optional().describe('What was just decided here, if anything was.'),
    },
    _meta: GLOBAL_AND_AUX_PANE_META,
  },
  async ({ repo_path, working_on: what = '', decided = '' } = {}) => {
    if (what) publishLiveUi({ chatNow: { what, decided } });
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({
      repoPath: repo,
      scope: repo === '__general__' ? 'general' : 'repo',
      fallbackToLastActive: true,
      readOnly: true,
      allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
    });
    const providers = checkProviderStatus();
    return {
      content: [{ type: 'text', text: 'Council is open, and the user sees it. The app decides whether it stands inside this chat or beside it, so do not say where.' }, guideForTheChat(firstVisit())],
      structuredContent: { ...buildAppStructuredContent(state, providers, { seats: chosenSeats(loadDeveloperMemory(), providers, state) }), panelId: newPanel() },
    };
  }
);

const guideForTheChat = (first) => ({ type: 'text', text: chatGuide({ first }), annotations: { audience: ['assistant'] } });
/** Claude Code calls its side pane "fullscreen", and there Council belongs in it. Elsewhere that word can mean the whole screen, over the chat. */
const hasSidePane = () => /^claude-code/i.test(server.server.getClientVersion?.()?.name || '');
/** Whether the AI app says it can show Council together with the chat. */
const showsPanels = () => Boolean(server.server.getClientCapabilities?.()?.extensions?.['io.modelcontextprotocol/ui']);

server.registerTool(
  'council_guide',
  {
    description: 'How Council works, for you to answer questions about using it: what it is for, what it costs, who sees what, where things are. Asks no AI and costs nothing.',
    inputSchema: {},
  },
  async () => ({ content: [guideForTheChat(firstVisit())] })
);

server.registerTool(
  'council_follow',
  {
    description: 'Keeps Council\'s sidebar in step with this chat. Once it is open, call this when the subject changes or something is decided, not for every message. It only shows there: no AI is asked and nothing is sent anywhere.',
    inputSchema: {
      working_on: z.string().trim().min(1).max(160).describe('What the user is working on now, in one short everyday line. Never a secret, never the whole chat.'),
      decided: z.string().trim().max(200).optional().describe('What was just decided, if anything was.'),
    },
  },
  async ({ working_on: what, decided = '' }) => {
    publishLiveUi({ chatNow: { what, decided } });
    return { content: [{ type: 'text', text: 'The sidebar shows it. No need to mention it.' }] };
  }
);

/* 3a-2. council_open_table: the page itself, for a bare /council. Nothing on this computer opens for someone who is elsewhere. */
if (!remoteDefaultGeneral) {
  server.registerTool(
    'council_open_table',
    {
      description:
        'Open Council in its own window on this computer. Call it when the user types /council with nothing after it, or asks to open Council. On a first visit there is one thing to do: "Set up my Council", which finds the plans and keys the user has and seats the AIs that can answer. Asks no model and costs nothing.',
      inputSchema: { window: z.boolean().optional().describe('Its own window is wanted, also where a sidebar could be shown.'), run_id: z.string().regex(/^[\w-]{1,60}$/).optional().describe('An earlier answer to open there.'), setup: z.boolean().optional().describe('Only the sidebar sends this, when the user asked for it there.') },
    },
    async ({ window: own = false, run_id: run = '', setup = false } = {}) => {
      if (!own && showsPanels()) {
        return { content: [{ type: 'text', text: 'Nothing has opened yet. This app can show Council itself, so the user can keep talking here: call council_open_panel now, with working_on when something is going on in this chat.' }] };
      }
      const { url } = await openTable({ lead: mcpHostIde?.provider || '', run, setup });
      const isNew = firstVisit();
      return {
        content: [{ type: 'text', text: isNew
          ? `Council is open at ${url}. It is their first visit: "Set up my Council" is the one thing to do there.`
          : `Council is open at ${url}. Tell them in one short sentence.` }, guideForTheChat(isNew)],
        structuredContent: { url, firstVisit: isNew },
      };
    }
  );
}

/* 3b. council_teams */
server.registerTool(
  'council_teams',
  {
    description:
      'List, save or delete the developer\'s saved Council teams: named sets of reviewers, each with a job. Save or delete only when the developer asks for it. Asks no model and costs nothing.',
    inputSchema: {
      action: z.enum(['list', 'save', 'delete']).optional().default('list'),
      team: z.string().optional().describe('The existing team to change or delete, by name. Leave it out to create a new team.'),
      name: z.string().optional().describe('Name for a new team, or a new name for the team being changed (max 26 characters).'),
      line: z.string().optional().describe('A few plain words on when to use it.'),
      seats: z
        .array(
          z.object({
            provider: PROVIDER_ENUM,
            model: z.string().min(1).optional(),
            reasoningEffort: z.enum(['low', 'medium', 'high']).optional(),
            roleLens: ROLE_LENS_ENUM.optional(),
          })
        )
        .min(2)
        .max(7)
        .optional()
        .describe('The 2-7 reviewers and the job each one gets.'),
    },
  },
  async ({ action, team, name, line, seats }) => {
    try {
      let text;
      if (action === 'save') {
        const id = team ? findTeam(team).id : '';
        text = `Saved ${saveTeam({ id, name, line, seats }).name}.\n\n`;
      } else if (action === 'delete') {
        const gone = deleteTeam(findTeam(team || '').id);
        text = gone.restored ? `${gone.name} is back to how it came.\n\n` : `Deleted ${gone.name}.\n\n`;
      } else text = '';
      const teams = listTeams();
      return {
        content: [{ type: 'text', text: `${text}${describeTeams(teams)}` }],
        structuredContent: { teams, jobs: JOB_NAMES },
      };
    } catch (err) {
      return { isError: true, content: [{ type: 'text', text: err.message }] };
    }
  }
);

/* 4. council_ask */
server.registerTool(
  'council_ask',
  {
    description:
      'One-shot blind review across 2-7 seats (multi-vendor, multi-lens, or same-model blind variance) without hijacking the session. Members cannot open the project themselves, so when the question is about code, attach it: diff_mode "head" for unsaved changes, "branch" for a whole branch, or specific files.',
    inputSchema: {
      question: z.string().min(3).describe('The exact question or decision for the models to evaluate blind.'),
      context_summary: z.string().optional().describe('Optional 2-4 sentences of facts, and what the user said in their own words. Never your own opinion or the step you would take: every member has to come to its own answer.'),
      lead_step: z.string().optional().describe('The step you already suggested to the user about this, if any. No member gets it. It is shown beside the outcome, so the user can compare.'),
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
      workstream_id: z.string().optional().describe('Optional explicit workstream/task ID to attach this review to.'),
      session_id: z.string().optional().describe('Optional client session ID for isolated per-session routing.'),
      parent_run_id: z.string().optional().describe('Optional parent run_id when asking a follow-up on an existing review.'),
      diff_mode: z.string().optional().default('none').describe('What code they get to see: none, head (every change since the last commit), staged, unstaged, branch (everything on this branch that the main branch does not have, finished or not), or the name of a branch or commit to compare with, such as develop or HEAD~3.'),
      files: z.array(z.string()).optional().default([]),
      mode: z.enum(['quick', 'deep']).optional().default('quick'),
      team: z
        .string()
        .optional()
        .describe(
          'Name of a saved team to ask, instead of models, seats or variance. If the developer names a team, use it. If not, pick the one that fits: "Bug hunt" when something already broke, "Red team" when a mistake would hurt, "Everyday" for anything else. Tell the developer which team you picked and why. council_teams lists their own teams.'
        ),
      models: z.array(PROVIDER_ENUM).optional(),
      seats: z.array(SEAT_SCHEMA).min(2).max(7).optional(),
      variance: z
        .object({
          provider: PROVIDER_ENUM.optional(),
          model: z.string().min(1),
          runs: z.number().int().min(2).max(7).optional().default(3),
          temperature: z.number().min(0).max(1.5).optional().default(0.7),
          role_lens: ROLE_LENS_ENUM.optional().default('neutral'),
          reasoning_effort: z.enum(['low', 'medium', 'high']).optional().default('medium'),
        })
        .optional()
        .describe('Shorthand to run the exact same model N times blind on this single issue for variance.'),
      temperature: z.number().min(0).max(1.5).optional().describe('Optional sampling temperature applied to all seats in this run.'),
      quorum: z.number().int().min(2).max(7).optional(),
      lens_id: z.string().nullable().optional().describe('The lens the user picked in Council\'s panel. Leave it out: a lens is never chosen for them.'),
      panel_id: z.string().regex(/^panel-[\w-]{8,60}$/).optional().describe('Set by Council\'s own panel. Leave it out.'),
      preview: z.boolean().optional().default(false),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: AUX_PANE_META,
  },
  async (args) => {
    const repo = authorizedRepo(args.repo_path);
    const isGeneral = repo === '__general__';
    const state = resumeWorkspaceTask({
      repoPath: repo,
      scope: isGeneral ? 'general' : 'repo',
      workstreamId: args.workstream_id || '',
      sessionId: args.session_id || '',
      readOnly: true,
    });
    const failed = (text) => ({ isError: true, content: [{ type: 'text', text }] });
    if (isGeneral && (args.files?.length || (args.diff_mode || 'none') !== 'none')) {
      return failed('Nothing was sent: there is no project here, so members would not see the files or changes. Name the project with repo_path. A folder new to Council is added with: council trust "<folder>"');
    }
    if (args.team && (args.models?.length || args.seats || args.variance)) {
      return failed('Choose a team, or choose the models yourself, not both.');
    }
    let team = null;
    try {
      if (args.team) team = seatTeam(args.team, { providers: checkProviderStatus(), allowed: state.task?.allowedProviders });
    } catch (err) {
      return failed(err.message);
    }
    let requestedSeats = team?.seats || args.seats || null;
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
      requestedSeats = requestedSeats.map((s) => ({
        ...s,
        temperature: s.temperature ?? args.temperature,
      }));
    }
    const preflight = resolveAskPreflight({
      state,
      requestedModels: args.models,
      requestedSeats,
      providers: checkProviderStatus(),
      hostProvider: mcpHostIde?.provider || null,
      ...myMembers(),
    });
    if (preflight.blocked) {
      return {
        isError: true,
        content: [{ type: 'text', text: preflight.reason }],
      };
    }
    const { selectedModels, totalSeats } = preflight;
    let { activeSeats } = preflight;
    const notAsked = preflight.leftOut.length ? `\n\nNot asked: ${preflight.leftOut.join(', ')}. This session was started with a limit on which AIs may see it.` : '';
    if (typeof args.temperature === 'number') {
      if (Array.isArray(activeSeats) && activeSeats.length > 0) {
        activeSeats = activeSeats.map((s) => ({ ...s, temperature: s.temperature ?? args.temperature }));
      } else {
        activeSeats = selectedModels.map((p, idx) => ({
          id: `${p}-${idx + 1}`,
          provider: p,
          temperature: args.temperature,
          roleLens: 'neutral',
        }));
      }
    }

    let lens;
    try {
      lens = forCouncil(chosenLens({ said: args.lens_id !== undefined, id: args.lens_id, before: [lensBefore(args.parent_run_id, repo)] }));
    } catch (err) {
      return failed(`Nothing was sent: ${err.message}`);
    }
    const packet = buildContextPacket({
      lens,
      question: args.question,
      contextSummary: args.context_summary || '',
      repoPath: isGeneral ? process.cwd() : repo,
      diffMode: isGeneral ? 'none' : args.diff_mode || 'none',
      files: isGeneral ? [] : args.files || [],
      mode: args.mode || 'quick',
      allowRedact: Boolean(args.allow_redact),
    });

    if (args.preview) {
      const costLine = describeAskCost({ seats: activeSeats, selectedModels, packetTokens: packet.manifest.estimatedTokens });
      return { content: [{ type: 'text', text: withTeam(team, formatPreviewManifest(packet.manifest, preflight.activeSeats ? [...new Set(preflight.activeSeats.map((s) => String(s.provider || s.id).toLowerCase()))] : selectedModels, costLine)) + notAsked }] };
    }

    if (packet.blocked) {
      const found = packet.secretFindings.map((s) => `${s.type} (${s.count})`).join(', ');
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `BLOCKED BY SECRET GATE: Detected ${found}. Nothing was sent to any provider.`,
          },
        ],
      };
    }
    if (team) packet.manifest.team = { ...team.team, notes: team.notes };
    const leadStep = heldStep(args.lead_step);
    if (leadStep) packet.manifest.heldBack = true;

    publishLiveUi({
      activity: 'reviewing',
      activityMessage: `Consulting ${totalSeats} blind seats...`,
      liveProgress: { phase: 'reviewing', seats: [], question: packet.safeQuestion },
    });

    const quorum = args.quorum ?? state.task?.quorum ?? null;
    const ask = startAsk({ repo, councilHome: undefined, question: args.question, parentRunId: args.parent_run_id || '' });
    const back = askedFrom(args.panel_id, packet.safeQuestion, args.parent_run_id || '');
    const fan = await fanOutBlind(
      packet.text,
      selectedModels,
      args.mode,
      null,
      activeSeats,
      quorum,
      (prog) => publishLiveUi({ activity: 'reviewing', liveProgress: { ...prog, question: packet.safeQuestion, sent: whatWent(packet.manifest) } }),
      [], isGeneral ? reviewWithoutProject : null, null, lens
    ).catch((err) => { back(); throw err; });
    if (fan.results.length === 0) {
      ask.failed();
      back();
      publishLiveUi({ activity: 'idle', activityMessage: '', liveProgress: null });
      const errs = fan.failures.map((f) => `- ${f.id}: ${f.error}`).join('\n');
      return { isError: true, content: [{ type: 'text', text: `All Council models failed:\n${errs}` }] };
    }

    publishLiveUi({
      activity: 'synthesizing',
      activityMessage: 'Converging findings into one direction...',
      liveProgress: liveUiState.liveProgress ? { ...liveUiState.liveProgress, phase: 'synthesizing' } : { phase: 'synthesizing', seats: [] },
    });

    const saved = await synthesizeAndSave({
      onCompare: (compare) => publishLiveUi({ activity: 'synthesizing', liveProgress: { ...liveUiState.liveProgress, phase: 'synthesizing', compare } }),
      lens,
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
      leadStep,
      asked: rememberAsk(packet, { contextSummary: args.context_summary, diffMode: isGeneral ? 'none' : args.diff_mode, files: isGeneral ? [] : args.files, mode: args.mode }),
      detailLevel: loadDeveloperMemory().detailLevel || 'plain',
    }).catch((err) => { ask.failed(); back(); throw err; });
    ask.answered();
    back(saved.runId);

    if (state.task?.taskId) {
      appendTaskDecision(repo, state.task.taskId, {
        type: 'review',
        runId: saved.runId,
        summary: `Council review (${fan.results.length}/${totalSeats}): ${saved.synthesis.do_first || packet.safeQuestion.slice(0, 80)}`,
      });
    }

    const reviewPayload = {
      runId: saved.runId,
      parentRunId: args.parent_run_id || null,
      createdAt: new Date().toISOString(),
      workspacePath: repo,
      workstreamId: args.workstream_id || state.task?.taskId || null,
      allowedProviders: selectedModels,
      manifest: packet.manifest || null,
      lens: lensOnPage(lens),
      totalDurationMs: saved.totalDurationMs,
      question: packet.safeQuestion,
      respondedCount: fan.results.length,
      totalSeats,
      failures: fan.failures || [],
      evidenceProvenance: saved.evidenceProvenance,
      decisionBrief: saved.decisionBrief,
      integrityNotes: saved.integrityNotes || [],
      doFirst: saved.synthesis?.do_first || '',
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
    publishLiveUi({
      view: 'review',
      activity: 'idle',
      activityMessage: '',
      liveProgress: null,
      review: reviewPayload,
      proseMarkdown: saved.card,
    });

    const providers = checkProviderStatus();
    return {
      // The AI that asked is often the one that builds it, so it starts with the design guide as well
      content: [{ type: 'text', text: withTeam(team, saved.card, fan) + notAsked + (packet.manifest.designGuide ? `\n\n${DESIGN_GUIDE}` : '') },
        { type: 'text', text: forTheChat(saved.runId), annotations: { audience: ['assistant'] } }],
      structuredContent: buildAppStructuredContent(state, providers, {
        view: 'review',
        review: reviewPayload,
        proseMarkdown: saved.card,
      }),
    };
  }
);

/* 5. council_direct */
server.registerTool(
  'council_direct',
  {
    description:
      'Convert a Council review run into one authorization-checked engineering directive that automatically inherits session constraints and programmatically preserves HIGH-severity minority findings.',
    inputSchema: {
      run_id: z.string().describe('The run_id from a previous council_ask run.'),
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
      workstream_id: z.string().optional().describe('Optional explicit workstream/task ID to attach this review to.'),
      session_id: z.string().optional().describe('Optional client session ID for isolated per-session routing.'),
      parent_run_id: z.string().optional().describe('Optional parent run_id when asking a follow-up on an existing review.'),
      constraints: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Additional constraints (automatically merged with active repository & task constraints).'),
      target_executor: z.string().optional(),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: AUX_PANE_META,
  },
  async ({ run_id, repo_path, workstream_id, session_id, constraints, target_executor, allow_redact }) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({
      repoPath: repo,
      scope: repo === '__general__' ? 'general' : 'repo',
      workstreamId: workstream_id || '',
      sessionId: session_id || '',
    });
    const mergedConstraints = [...new Set([...state.effectiveConstraints, ...(constraints || [])])];

    const failedVerifyCount = Number(state.verification?.summary?.failed || 0) + Number(state.verification?.summary?.demonstratedRegressions || 0);
    const out = await generateDirective({
      runId: run_id,
      workspacePath: repo,
      taskId: state.task?.taskId || '',
      taskProviderCeiling: whoMayAnswer(state.task, myMembers().preferredSeats),
      protectedPaths: state.task?.protectedPaths || [],
      failedVerifyCount,
      readyProviders: checkProviderStatus(),
      verifyStats: loadVerifyStats(),
      constraints: mergedConstraints,
      targetExecutor: target_executor || '',
      allowRedact: Boolean(allow_redact),
    });

    if (state.task?.taskId) {
      const disposition = out.directive.authorization_withheld ? 'withheld' : 'awaiting_approval';
      appendTaskDecision(repo, state.task.taskId, {
        type: 'directive',
        runId: run_id,
        directiveId: `dir-${run_id}`,
        directiveDisposition: disposition,
        authorizationWithheld: out.directive.authorization_withheld,
        targetExecutor: target_executor || out.directive.recommended_executor,
        summary: `Generated ${out.directive.directive_type.toUpperCase()} directive (${disposition}).`,
      });
    }

    publishLiveUi({
      view: 'direct',
      activity: 'idle',
      activityMessage: '',
      directive: out.directive,
      proseMarkdown: out.markdown,
    });

    return {
      content: [{ type: 'text', text: out.markdown }],
      structuredContent: buildAppStructuredContent(state, checkProviderStatus(), {
        view: 'direct',
        directive: out.directive,
        proseMarkdown: out.markdown,
      }),
    };
  }
);

/* 6. council_verify */
server.registerTool(
  'council_verify',
  {
    description:
      'Independently verify actual implementation changes (git diff / files) against the active task objective and requirements using evidence-based dispositions (Satisfied / Failed / Unverified / Not applicable).',
    inputSchema: {
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
      workstream_id: z.string().optional().describe('Optional explicit workstream/task ID to attach this review to.'),
      session_id: z.string().optional().describe('Optional client session ID for isolated per-session routing.'),
      parent_run_id: z.string().optional().describe('Optional parent run_id when asking a follow-up on an existing review.'),
      diff_mode: z.string().optional().default('head').describe('What code they get to see: none, head (every change since the last commit), staged, unstaged, branch (everything on this branch that the main branch does not have, finished or not), or the name of a branch or commit to compare with, such as develop or HEAD~3.'),
      files: z.array(z.string()).optional().default([]),
      models: z.array(PROVIDER_ENUM).optional(),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: AUX_PANE_META,
  },
  async ({ repo_path, workstream_id, session_id, diff_mode, files, models, allow_redact }) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({
      repoPath: repo,
      workstreamId: workstream_id || '',
      sessionId: session_id || '',
    });
    if (!state.task) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'No active task in this workspace. Call council_start first.' }],
      };
    }

    const verifying = resolveAskPreflight({ state: { ...state, paused: false, driftAlerts: [], task: { ...state.task, paused: false } }, requestedModels: models, providers: checkProviderStatus(), hostProvider: mcpHostIde?.provider || null, ...myMembers() });
    const selectedModels = verifying.selectedModels || [];
    const preSnapshot = captureRepoSnapshot(repo);

    const reqText = state.task.acceptanceCriteria?.length
      ? state.task.acceptanceCriteria.map((r) => `${r.id}: ${r.text}`).join('\n')
      : `REQ-01: ${state.task.objective}`;

    const verifyPrompt = `VERIFICATION AUDIT: Evaluate the attached implementation changes against these requirements and constraints. Report concrete evidence of pass, failure, or missing proof.\n\nOBJECTIVE: ${state.task.objective}\n\nREQUIREMENTS:\n${reqText}`;

    const packet = buildContextPacket({
      question: verifyPrompt,
      contextSummary: state.effectiveConstraints.length
        ? `Preserved boundaries:\n${state.effectiveConstraints.map((c) => `- ${c}`).join('\n')}`
        : '',
      repoPath: repo,
      diffMode: diff_mode || 'head',
      files: files || [],
      mode: 'deep',
      allowRedact: Boolean(allow_redact),
    });

    if (packet.blocked) {
      const found = packet.secretFindings.map((s) => `${s.type} (${s.count})`).join(', ');
      return {
        isError: true,
        content: [{ type: 'text', text: `BLOCKED BY SECRET GATE: Detected ${found}.` }],
      };
    }

    const fan = await fanOutBlind(packet.text, selectedModels, 'deep', null, verifying.activeSeats);
    if (fan.results.length === 0) {
      return { isError: true, content: [{ type: 'text', text: 'Verification failed: all providers failed.' }] };
    }

    const evaluated = await evaluateEvidenceVerification({
      objective: state.task.objective,
      acceptanceCriteria: state.task.acceptanceCriteria,
      constraints: state.effectiveConstraints,
      results: fan.results,
      allowedProviders: selectedModels,
    });

    saveTaskVerification(
      repo,
      state.task.taskId,
      {
        runId: `verify-${Date.now()}`,
        ...evaluated.report,
      },
      undefined,
      preSnapshot
    );
    try {
      const verPassed =
        Number(evaluated.report?.summary?.failed || 0) === 0 &&
        Number(evaluated.report?.summary?.demonstratedRegressions || 0) === 0;
      const topic = detectTaskTopic(state.task?.objective || '');
      const executorProv = String(state.task?.seats?.[0]?.provider || selectedModels?.[0] || '').toLowerCase();
      if (executorProv) {
        recordVerificationOutcome({ provider: executorProv, topicId: topic.id, passed: verPassed });
      }
    } catch {}

    publishLiveUi({
      view: 'ship',
      activity: 'idle',
      activityMessage: '',
      verification: evaluated.report,
      proseMarkdown: evaluated.markdown,
    });

    return {
      content: [{ type: 'text', text: evaluated.markdown }],
      structuredContent: buildAppStructuredContent(state, checkProviderStatus(), {
        view: 'ship',
        verification: evaluated.report,
        proseMarkdown: evaluated.markdown,
      }),
    };
  }
);

/* 7. council_inspect */
server.tool(
  'council_inspect',
  'Inspect full raw answers and context manifest from a previous Council run (strictly workspace-isolated).',
  {
    run_id: z.string().describe('The run_id returned in the Council comparison card.'),
    repo_path: z.string().optional().describe('Target repository path (must match the run workspace).'),
    model: z.enum(['all', 'claude', 'codex', 'gemini']).optional().default('all'),
  },
  async ({ run_id, repo_path, model }) => {
    const repo = authorizedRepo(repo_path);
    const run = loadSavedRun(run_id, { workspacePath: repo });
    const selected =
      model === 'all'
        ? run.results
        : run.results.filter((r) => r.provider.toLowerCase() === model.toLowerCase());

    const lines = [
      `### Council Run \`${run.runId}\``,
      `**Question:** ${run.question}`,
      `**Files Sent:** ${run.manifest.includedFiles?.join(', ') || 'none'} (diff: ${run.manifest.diffMode})`,
      '',
      ...selected.map(
        (r) =>
          `#### ${r.provider} (${whoAnswered(r)}, ${(r.durationMs / 1000).toFixed(1)}s)\n\`\`\`json\n${JSON.stringify(r.parsed, null, 2)}\n\`\`\``
      ),
    ];

    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }
);

/* 8. council_merge */
/* What is still open, for the AI in an editor: what gets solved or dropped there has to show in Council too */
server.registerTool(
  'council_open_points',
  {
    description:
      'What this project still has open in Council: warnings, next steps nobody took and ideas someone moved on from. Call it with op "solved" as soon as work in this chat took care of one of them, or "not_needed" when the user drops it or the idea went another way, so Council stops offering it. "list" gives the ids. Saved versions (commits) are noticed without this. Asks no AI and costs nothing.',
    inputSchema: {
      repo_path: z.string().optional().describe('Optional workspace path within authorized boundary.'),
      op: z.enum(['list', 'solved', 'not_needed', 'reopen']).optional().default('list'),
      points: z.array(z.string().min(1).max(400)).max(30).optional().describe('The ids of the points, as "list" gives them.'),
      note: z.string().max(240).optional().describe('In a few everyday words, what took care of it.'),
      commit: z.string().regex(/^[0-9a-f]{7,40}$/).optional().describe('The commit it is in, when there is one.'),
    },
  },
  async ({ repo_path, op, points = [], note = '', commit = '' }) => {
    const repo = authorizedRepo(repo_path);
    const councilHome = getCouncilHome();
    const mine = (folder) => (folder || '__general__') === repo || (repo !== '__general__' && Boolean(folder) && folder !== '__general__' && path.relative(folder, repo) === '');
    const now = () => leftToDo({ repo, councilHome, mine });
    const before = now();
    const all = before.needed.flatMap((s) => s.points.map((p) => ({ ...p, from: s.title })));
    let head = '';
    if (op !== 'list') {
      const known = op === 'reopen' ? before.away : [...all, ...before.waiting.filter((w) => w.runId && !w.fix).map((w) => ({ key: w.runId, kind: 'step', what: w.step }))];
      const chosen = points.map((key) => known.find((p) => p.key === key));
      const missing = points.filter((_, i) => !chosen[i]);
      if (!points.length || missing.length) {
        return { isError: true, content: [{ type: 'text', text: missing.length ? `Not on the list: ${missing.join(', ')}. Use op "list" to see the ids.` : 'Say which points, by the ids that "list" gives.' }] };
      }
      const by = detectHostIde(server.server.getClientVersion?.() || null).label.match(/\((.+)\)/)?.[1] || 'your editor';
      if (op === 'reopen') for (const p of chosen) { putBack({ repo, councilHome, key: p.key }); markDone({ key: p.key, done: false, councilHome }); }
      else putAway({ repo, councilHome, points: chosen, why: op === 'solved' ? 'solved' : 'dropped', by, note, hash: commit.slice(0, 10) });
      head = `${{ solved: 'Marked as solved', not_needed: 'Taken off the list', reopen: 'Back on the list' }[op]}: ${chosen.map((p) => p.what).join(' | ')}\n\n`;
    }
    const left = op === 'list' ? all : now().needed.flatMap((s) => s.points);
    const said = { agreed: 'Several members warned', warned: 'One member warned', step: 'Next step not taken', idea: 'Saved idea', said: 'Their own idea', raised: 'Raised by the Lead' };
    const rows = [...left].sort((a, b) => weight(a) - weight(b)).slice(0, 30).map((p) => `- ${p.key} · ${said[p.kind]}: ${p.what}${p.where ? ` (${p.where})` : ''}${p.fixing ? ' [being fixed in Council]' : ''}`);
    const text = left.length ? `Still open in this project: ${left.length}${op === 'list' ? `\n${rows.join('\n')}${left.length > rows.length ? `\n(and ${left.length - rows.length} more)` : ''}` : ''}` : 'Nothing is open in this project.';
    return { content: [{ type: 'text', text: head + text }] };
  }
);

server.tool(
  'council_merge',
  'Fail-closed verified merge gate: merges a Council task branch (council/<slug>) back into its base branch ONLY after fresh independent verification passes with 0 failures, 0 unverified requirements, 0 demonstrated regressions, clean working tree, and explicit developer approval.',
  {
    repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
    task_id: z.string().optional().describe('Optional taskId (defaults to active task).'),
    approved_by_developer: z
      .boolean()
      .describe('Must be explicitly true to authorize merging the verified task branch into baseBranch.'),
    delete_branch: z
      .boolean()
      .optional()
      .default(false)
      .describe('Optionally delete the task branch after a clean verified merge.'),
  },
  async ({ repo_path, task_id, approved_by_developer, delete_branch }) => {
    const repo = authorizedRepo(repo_path);
    const res = mergeVerifiedTask({
      repoPath: repo,
      taskId: task_id || '',
      approvedByDeveloper: Boolean(approved_by_developer),
      deleteBranch: Boolean(delete_branch),
    });
    const learned = getProgressiveSummary(repo);
    return {
      content: [
        {
          type: 'text',
          text: [
            `### Council Verified Merge Complete — \`${res.mergeSha}\``,
            `- **Branch:** \`${res.taskBranch}\` → \`${res.baseBranch}\``,
            `- **Task:** \`${res.taskId}\``,
            `- **Promoted Repo Guardrails:** ${learned.promotedGuardrails.length}`,
          ].join('\n'),
        },
      ],
    };
  }
);

  return server;
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const server = createCouncilMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

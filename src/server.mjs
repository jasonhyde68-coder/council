#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { buildContextPacket, formatPreviewManifest } from './context.mjs';
import { checkProviderStatus, fanOutBlind } from './providers.mjs';
import {
  evaluateEvidenceVerification,
  generateDirective,
  loadSavedRun,
  synthesizeAndSave,
} from './synthesizer.mjs';
import {
  computeNextAction,
  submitCompletionHandoff,
} from './orchestrator.mjs';
import {
  appendTaskDecision,
  captureRepoSnapshot,
  enforceProviderCeiling,
  getLastActiveSession,
  getProgressiveSummary,
  listKnownWorkspaces,
  mergeVerifiedTask,
  renderSessionBanner,
  resolveAuthorizedWorkspace,
  resumeWorkspaceTask,
  saveTaskVerification,
  setTaskPaused,
  startWorkspaceTask,
} from './workspace.mjs';
import { getUsageSummary } from './usage.mjs';
import { renderMcpAppHtml } from './card-ui.mjs';

// Parse optional startup --workspace <dir> allowlist flags
const startupAllowedWorkspaces = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--workspace' && process.argv[i + 1]) {
    startupAllowedWorkspaces.push(process.argv[++i]);
  }
}

function authorizedRepo(repoPath) {
  return resolveAuthorizedWorkspace(
    repoPath || '',
    startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null
  );
}

const COUNCIL_APP_URI = 'ui://council/app.html';
const PROVIDER_ENUM = z.enum(['claude', 'codex', 'gemini', 'openrouter', 'deepseek', 'grok', 'qwen']);
const SEAT_SCHEMA = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  provider: z.string().min(1),
  model: z.string().min(1),
  reasoningEffort: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  roleLens: z.enum(['neutral', 'architect', 'red_team', 'minimalist', 'security']).optional().default('neutral'),
});

function buildAppStructuredContent(state, providers) {
  return {
    taskId: state.task?.taskId || null,
    scope: state.task?.scope || 'repo',
    repoPath: state.task?.scope === 'general' ? '' : state.snapshot?.repoPath || '',
    repoName: state.snapshot?.repoName || 'General Workspace',
    branch: state.snapshot?.branch || 'general',
    knownWorkspaces: listKnownWorkspaces(),
    resumedFromGlobal: Boolean(state.resumedFromGlobal),
    paused: Boolean(state.task?.paused),
    objective: state.task?.objective || '',
    tier: state.task?.preset || state.task?.strengthRecommendation?.tier || 'balanced',
    seats: state.task?.seats || [],
    quorum: state.task?.quorum || 2,
    boundaries: state.effectiveConstraints || [],
    providers,
    usage: getUsageSummary(),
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

const server = new McpServer({
  name: 'council',
  version: '0.7.3',
});

/* MCP App UI Resource (renders live editable Council Flight Card inside Antigravity) */
server.registerResource(
  'council-flight-card',
  COUNCIL_APP_URI,
  {
    title: 'Council Interactive Flight Card',
    description: 'Editable Council session card with [Repo | General] switcher, Repo Selector, 2-7 dynamic seats, Quorum, and Role Lenses.',
    mimeType: 'text/html;profile=mcp-app',
  },
  async () => {
    const providers = checkProviderStatus();
    let state = { snapshot: { repoName: 'General Workspace', branch: 'general', dirtyFiles: [] }, effectiveConstraints: [] };
    try {
      const repo = authorizedRepo('');
      state = resumeWorkspaceTask({
        repoPath: repo,
        fallbackToLastActive: true,
        allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
      });
    } catch {
      // Fall back to clean default state
    }
    return {
      contents: [
        {
          uri: COUNCIL_APP_URI,
          mimeType: 'text/html;profile=mcp-app',
          text: renderMcpAppHtml(
            { ...state, lastActiveSession: getLastActiveSession(), usage: getUsageSummary() },
            providers,
            listKnownWorkspaces()
          ),
        },
      ],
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
        .default(['claude', 'codex', 'gemini']),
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
      mode: z.enum(['on_demand', 'guided', 'continuous']).optional().default('guided'),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: { ui: { resourceUri: COUNCIL_APP_URI } },
  },
  async (args) => {
    const isGeneral = args.scope === 'general';
    const repo = isGeneral ? '__general__' : authorizedRepo(args.repo_path);
    const state = startWorkspaceTask({
      repoPath: repo,
      scope: args.scope || 'repo',
      objective: args.objective,
      acceptanceCriteria: args.acceptance_criteria,
      taskConstraints: args.constraints,
      repoConstraints: args.repo_constraints,
      allowedPaths: args.allowed_paths,
      protectedPaths: args.protected_paths,
      providers: args.seats?.length ? [...new Set(args.seats.map((s) => s.provider))] : args.models,
      seats: args.seats || null,
      quorum: args.quorum ?? null,
      autoBranch: Boolean(args.auto_branch),
      preset: args.preset || '',
      mode: args.mode,
      allowRedact: Boolean(args.allow_redact),
    });
    const providers = checkProviderStatus();
    return {
      content: [{ type: 'text', text: renderSessionBanner(state, providers) }],
      structuredContent: buildAppStructuredContent(state, providers),
    };
  }
);

/* 2. council_resume */
server.registerTool(
  'council_resume',
  {
    description:
      'Resume the active task (or recover the last active Living Handoff across any host), returning concise Flight Card, latest handoff, drift alerts, and structured nextAction.',
    inputSchema: {
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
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
        .describe('Set true to pause Council into Solo Mode (/council off), or false to resume Council Mode.'),
    },
    _meta: { ui: { resourceUri: COUNCIL_APP_URI } },
  },
  async ({ repo_path, scope, task_id, fallback_to_last_active, paused }) => {
    const isGeneral = scope === 'general';
    const repo = isGeneral ? '__general__' : authorizedRepo(repo_path);
    const state =
      typeof paused === 'boolean'
        ? setTaskPaused({ repoPath: repo, paused, taskId: task_id || '' })
        : resumeWorkspaceTask({
            repoPath: repo,
            scope: scope || 'repo',
            taskId: task_id || '',
            fallbackToLastActive: Boolean(fallback_to_last_active),
            allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
          });
    const providers = checkProviderStatus();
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
    _meta: {
      ui: { resourceUri: COUNCIL_APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'aux_pane', title: 'Council' }],
      },
    },
  },
  async ({ repo_path } = {}) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({
      repoPath: repo,
      fallbackToLastActive: true,
      allowedWorkspaces: startupAllowedWorkspaces.length ? startupAllowedWorkspaces : null,
    });
    const providers = checkProviderStatus();
    return {
      content: [{ type: 'text', text: renderSessionBanner(state, providers) }],
      structuredContent: buildAppStructuredContent(state, providers),
    };
  }
);

/* 4. council_ask */
server.registerTool(
  'council_ask',
  {
    description:
      'Ask 2-7 blind Council seats (Claude, Codex, Gemini, OpenRouter DeepSeek/Grok/Qwen, or multi-seat lenses) the exact same question in parallel, optionally attaching git diff or specific files, and return one compact actionable comparison card.',
    inputSchema: {
      question: z.string().min(3).describe('The exact question or decision for the models to evaluate blind.'),
      context_summary: z.string().optional().describe('Optional 2-4 sentence summary of active context.'),
      repo_path: z.string().optional().describe('Target repository path (must be within authorized workspace boundary).'),
      diff_mode: z.enum(['none', 'unstaged', 'staged', 'head']).optional().default('none'),
      files: z.array(z.string()).optional().default([]),
      mode: z.enum(['quick', 'deep']).optional().default('quick'),
      models: z.array(PROVIDER_ENUM).optional(),
      seats: z.array(SEAT_SCHEMA).min(2).max(7).optional(),
      quorum: z.number().int().min(2).max(7).optional(),
      preview: z.boolean().optional().default(false),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: { ui: { resourceUri: COUNCIL_APP_URI } },
  },
  async (args) => {
    const repo = authorizedRepo(args.repo_path);
    const state = resumeWorkspaceTask({ repoPath: repo });
    const requestedProviders = args.seats?.length
      ? [...new Set(args.seats.map((s) => s.provider))]
      : args.models;
    const selectedModels = enforceProviderCeiling(
      requestedProviders,
      state.task?.allowedProviders
    );

    const packet = buildContextPacket({
      question: args.question,
      contextSummary: args.context_summary || '',
      repoPath: repo,
      diffMode: args.diff_mode || 'none',
      files: args.files || [],
      mode: args.mode || 'quick',
      allowRedact: Boolean(args.allow_redact),
    });

    if (args.preview) {
      return { content: [{ type: 'text', text: formatPreviewManifest(packet.manifest, selectedModels) }] };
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

    const activeSeats = args.seats || state.task?.seats || null;
    const quorum = args.quorum ?? state.task?.quorum ?? null;
    const fan = await fanOutBlind(packet.text, selectedModels, args.mode, null, activeSeats, quorum);
    if (fan.results.length === 0) {
      const errs = fan.failures.map((f) => `- ${f.id}: ${f.error}`).join('\n');
      return { isError: true, content: [{ type: 'text', text: `All Council models failed:\n${errs}` }] };
    }

    const saved = await synthesizeAndSave({
      safeQuestion: packet.safeQuestion,
      manifest: packet.manifest,
      results: fan.results,
      failures: fan.failures,
      totalDurationMs: fan.totalDurationMs,
      allowedProviders: selectedModels,
      workspacePath: repo,
      taskId: state.task?.taskId || '',
    });

    if (state.task?.taskId) {
      appendTaskDecision(repo, state.task.taskId, {
        type: 'review',
        runId: saved.runId,
        summary: `Council review (${fan.results.length}/${selectedModels.length}): ${saved.synthesis.do_first || packet.safeQuestion.slice(0, 80)}`,
      });
    }

    return {
      content: [{ type: 'text', text: saved.card }],
      structuredContent: {
        view: 'review',
        scope: state.task?.scope || 'repo',
        repoPath: repo,
        repoName: state.snapshot?.repoName || 'Repo',
        branch: state.snapshot?.branch || 'main',
        boundaries: state.effectiveConstraints || [],
        proseMarkdown: saved.card,
        review: {
          runId: saved.runId,
          respondedCount: fan.results.length,
          totalSeats: (activeSeats || selectedModels).length,
          doFirst: saved.synthesis?.do_first || '',
          onlyOne: saved.synthesis?.only_one || [],
          conflicts: saved.synthesis?.conflicts || [],
          agree: saved.synthesis?.agree || [],
          rawSeats: fan.results.map((r) => ({
            id: r.id,
            provider: r.provider,
            model: r.model,
            roleLens: r.roleLens || 'neutral',
            durationMs: r.durationMs || 0,
            parsed: r.parsed || {},
          })),
        },
      },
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
      constraints: z
        .array(z.string())
        .optional()
        .default([])
        .describe('Additional constraints (automatically merged with active repository & task constraints).'),
      target_executor: z.string().optional(),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: { ui: { resourceUri: COUNCIL_APP_URI } },
  },
  async ({ run_id, repo_path, constraints, target_executor, allow_redact }) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({ repoPath: repo });
    const mergedConstraints = [...new Set([...state.effectiveConstraints, ...(constraints || [])])];

    const out = await generateDirective({
      runId: run_id,
      workspacePath: repo,
      taskId: state.task?.taskId || '',
      taskProviderCeiling: state.task?.allowedProviders || null,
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

    return {
      content: [{ type: 'text', text: out.markdown }],
      structuredContent: {
        view: 'direct',
        scope: state.task?.scope || 'repo',
        repoPath: repo,
        repoName: state.snapshot?.repoName || 'Repo',
        branch: state.snapshot?.branch || 'main',
        directive: out.directive,
        proseMarkdown: out.markdown,
      },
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
      diff_mode: z.enum(['unstaged', 'staged', 'head', 'none']).optional().default('head'),
      files: z.array(z.string()).optional().default([]),
      models: z.array(PROVIDER_ENUM).optional(),
      allow_redact: z.boolean().optional().default(false),
    },
    _meta: { ui: { resourceUri: COUNCIL_APP_URI } },
  },
  async ({ repo_path, diff_mode, files, models, allow_redact }) => {
    const repo = authorizedRepo(repo_path);
    const state = resumeWorkspaceTask({ repoPath: repo });
    if (!state.task) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'No active task in this workspace. Call council_start first.' }],
      };
    }

    const selectedModels = enforceProviderCeiling(
      models,
      state.task.allowedProviders
    );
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

    const fan = await fanOutBlind(packet.text, selectedModels, 'deep', null, state.task?.seats || null);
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

    return {
      content: [{ type: 'text', text: evaluated.markdown }],
      structuredContent: {
        view: 'ship',
        scope: state.task?.scope || 'repo',
        repoPath: repo,
        repoName: state.snapshot?.repoName || 'Repo',
        branch: state.snapshot?.branch || 'main',
        proseMarkdown: evaluated.markdown,
        verification: evaluated.report,
      },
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
          `#### ${r.provider} (${r.model}, ${(r.durationMs / 1000).toFixed(1)}s)\n\`\`\`json\n${JSON.stringify(r.parsed, null, 2)}\n\`\`\``
      ),
    ];

    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }
);

/* 8. council_merge */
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

const transport = new StdioServerTransport();
await server.connect(transport);

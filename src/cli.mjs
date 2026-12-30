#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { renderInteractiveFlightCard } from './card-ui.mjs';
import { startStandaloneWebApp } from './web-app.mjs';
import { buildContextPacket, findWork, formatPreviewManifest } from './context.mjs';
import { checkProviderStatus, describeAskCost, fanOutBlind, reviewWithoutProject } from './providers.mjs';
import { runInit } from './setup.mjs';
import { describeTeams, listTeams, seatTeam, suggestTeam, withTeam } from './teams.mjs';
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
  addTrustedWorkspace,
  appendTaskDecision,
  captureRepoSnapshot,
  loadDeveloperMemory,
  loadTrustedWorkspaces,
  mergeVerifiedTask,
  renderSessionBanner,
  resolveAskPreflight,
  resolveAuthorizedWorkspace,
  resumeWorkspaceTask,
  saveTaskVerification,
  setCouncilPaused,
  setTaskPaused,
  startWorkspaceTask,
  whoMayAnswer,
} from './workspace.mjs';
import { aboutMyCode, workFor } from './your-work.mjs';

const [cmd, ...args] = process.argv.slice(2);
/** The members chosen in Council, and when. They answer from a terminal too. */
const myMembers = () => { const { preferredSeats, preferredSeatsAt } = loadDeveloperMemory(); return { preferredSeats, preferredSeatsAt }; };

if (!cmd || cmd === 'help' || cmd === '--help') {
  console.log(`Council CLI (Claude + Codex + Gemini universal continuity & review)

Usage:
  node src/cli.mjs init
  node src/cli.mjs ui [--port 4173] [--no-open]
  node src/cli.mjs trust [path]
  node src/cli.mjs notes [on|off]
  node src/cli.mjs status [--repo path]
  node src/cli.mjs start "<objective>" [--repo path] [--branch] [--req "..."] [--constraint "..."] [--repo-constraint "..."] [--allow-path path] [--protect-path path] [--preset auto|light|balanced|heavy|local] [--models claude,codex,gemini] [--mode on_demand|guided|continuous]
  node src/cli.mjs resume [--repo path] [--task <task_id>] [--json]
  node src/cli.mjs merge [--repo path] [--approve] [--delete-branch]
  node src/cli.mjs card [--repo path] [--out file.html]
  node src/cli.mjs off [--repo path]
  node src/cli.mjs on [--repo path]
  node src/cli.mjs handoff --by <agent> --summary "<summary>" [--repo path] [--task <id>] [--directive <id>] [--scope "..."] [--file path] [--test-cmd "..."] [--test-exit 0] [--test-out "..."] [--origin agent_supplied|independently_reproduced] [--redact]
  node src/cli.mjs ask "<question>" [--diff head|staged|unstaged|branch|<branch or commit>] [--file path[:start-end]] [--team "Red team" | --models claude,codex,gemini] [--repo path] [--mode quick|deep] [--preview] [--redact]
  node src/cli.mjs teams ["<what you need>"]
  node src/cli.mjs direct <run_id> [--repo path] [--executor Claude|Codex|Gemini] [--constraint "..."] [--redact]
  node src/cli.mjs verify [--repo path] [--diff head|staged|unstaged|branch|<branch or commit>] [--file path] [--models claude,codex,gemini] [--redact]
  node src/cli.mjs inspect <run_id> [--repo path]

What --diff shows the members: head = every change since the last commit, branch = everything on this branch that the
main branch does not have, or name a branch or commit to compare with (develop, HEAD~3).`);
  process.exit(0);
}

function getFlag(list, flag, fallback = '') {
  const idx = list.indexOf(flag);
  return idx !== -1 && list[idx + 1] ? list[idx + 1] : fallback;
}

/** What will be sent, or one clear line saying why it cannot be put together. */
function packOrStop(options) {
  try {
    return buildContextPacket(options);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

function getAllFlags(list, flag) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i] === flag && list[i + 1]) out.push(list[++i]);
  }
  return out;
}

if (cmd === 'init') {
  await runInit();
  process.exit(0);
}

if (cmd === 'ui') {
  const port = Number(getFlag(args, '--port', '4173')) || 4173;
  const openBrowser = !args.includes('--no-open');
  const remoteAuth = args.includes('--remote-auth');
  const { url, pairingCode } = await startStandaloneWebApp({ port, openBrowser, remoteAuth, makeRoom: () => process.exit(0) });
  console.log(`\nCouncil Standalone App running at ${url}`);
  if (remoteAuth && pairingCode) {
    console.log(`Remote pairing enabled · One-time device pairing code: ${pairingCode}`);
  }
  console.log('Loopback-only (127.0.0.1) · Shares ~/.council/ with Antigravity, Claude Code, Cursor & Codex.');
  console.log('Press Ctrl+C to stop.\n');
  await new Promise(() => {});
}

if (cmd === 'notes') {
  const { saveDeveloperMemory } = await import('./workspace.mjs'), { pageNotes } = await import('./page-notes.mjs');
  if (['on', 'off'].includes(args[0])) saveDeveloperMemory({ pageNotes: args[0] === 'on' });
  else for (const n of pageNotes()) console.log(`${n.at.slice(0, 16)}  ${n.screen}: ${n.what}\n  ${n.note}\n`);
  console.log(`Notes on the page are ${loadDeveloperMemory().pageNotes ? 'on. Council shows "Leave a note" the next time its page opens' : 'off'}.`);
  process.exit(0);
}

if (cmd === 'remote') {
  const port = Number(getFlag(args, '--port', '4174')) || 4174;
  const allowWrites = args.includes('--allow-writes');
  const token = getFlag(args, '--token', '');
  const wsFlag = getFlag(args, '--workspace', '');
  const { startRemoteMcpGateway } = await import('./remote-mcp.mjs'); // a big piece that only this needs
  const gw = await startRemoteMcpGateway({
    port,
    allowWrites,
    token,
    allowedWorkspaces: wsFlag ? [wsFlag] : null,
  });
  console.log(`\nCouncil Remote MCP Gateway running at ${gw.url}`);
  console.log(`Mode: ${gw.mode} (${allowWrites ? 'branch/merge tools enabled' : 'safe read/review tools only; pass --allow-writes to enable mutations'})`);
  console.log(`Bearer Token: ${gw.token}`);
  console.log('\nExpose over HTTPS for ChatGPT Web / Claude.ai Web:');
  console.log(`  Cloudflare Tunnel: cloudflared tunnel --url http://127.0.0.1:${gw.port}`);
  console.log(`  Tailscale Funnel:  tailscale funnel ${gw.port}`);
  console.log('\nThen add a Custom MCP Connector in ChatGPT Web or Claude.ai Web:');
  console.log('  URL:    https://<your-tunnel-host>/mcp');
  console.log('  Header: Authorization: Bearer <token above>');
  console.log('\nPress Ctrl+C to stop.\n');
  await new Promise(() => {});
}

if (cmd === 'trust') {
  const target = args[0] || process.cwd();
  const trusted = addTrustedWorkspace(target);
  console.log(`Trusted workspace added: ${trusted}`);
  console.log(`All trusted workspaces:\n${loadTrustedWorkspaces().map((w) => `  - ${w}`).join('\n')}`);
  process.exit(0);
}

const requestedRepo = getFlag(args, '--repo', '');
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
let authorizedRepo = '';
try {
  authorizedRepo = resolveAuthorizedWorkspace(requestedRepo);
} catch (err) {
  stop(err.message);
}
const noProject = authorizedRepo === '__general__';
const needsProject =
  ['merge', 'verify'].includes(cmd) ||
  (cmd === 'ask' && (args.includes('--file') || getFlag(args, '--diff', 'none') !== 'none')) ||
  (cmd === 'start' && (args.includes('--branch') || args.includes('--worktree') || ['branch', 'worktree'].includes(getFlag(args, '--tracking-mode'))));
if (noProject && needsProject) {
  stop('This needs a project, and there is none here: Council does not read a whole user folder or drive. Run it inside the project folder, or add the folder with: council trust "<folder>"');
}

if (cmd === 'status') {
  const state = resumeWorkspaceTask({ repoPath: authorizedRepo, readOnly: true });
  console.log(renderSessionBanner(state, checkProviderStatus()));
  process.exit(0);
}

function parseModelsFlag(list) {
  const raw = getFlag(list, '--models', '');
  if (!raw) return null;
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

if (cmd === 'card') {
  const state = resumeWorkspaceTask({
    repoPath: authorizedRepo,
    fallbackToLastActive: true,
  });
  const html = renderInteractiveFlightCard(state, checkProviderStatus());
  const outPath = getFlag(args, '--out', path.join(noProject ? process.cwd() : authorizedRepo, 'council-card.html'));
  fs.writeFileSync(outPath, html);
  console.log(`Interactive Council Flight Card written to: ${outPath}`);
  process.exit(0);
}

if (cmd === 'merge') {
  const res = mergeVerifiedTask({
    repoPath: authorizedRepo,
    taskId: getFlag(args, '--task', ''),
    approvedByDeveloper: args.includes('--approve'),
    deleteBranch: args.includes('--delete-branch'),
  });
  console.log(`Merged ${res.taskBranch} -> ${res.baseBranch} (${res.mergeSha})`);
  process.exit(0);
}

if (cmd === 'start') {
  const objectiveParts = [];
  for (let i = 0; i < args.length; i++) {
    if (['--repo', '--req', '--constraint', '--repo-constraint', '--allow-path', '--protect-path', '--preset', '--mode', '--models', '--tracking-mode', '--session-id'].includes(args[i])) {
      i++;
    } else if (!['--redact', '--branch', '--worktree', '--json'].includes(args[i])) {
      objectiveParts.push(args[i]);
    }
  }
  const state = startWorkspaceTask({
    repoPath: authorizedRepo,
    objective: objectiveParts.join(' ').trim(),
    acceptanceCriteria: getAllFlags(args, '--req'),
    taskConstraints: getAllFlags(args, '--constraint'),
    repoConstraints: getAllFlags(args, '--repo-constraint'),
    allowedPaths: getAllFlags(args, '--allow-path'),
    protectedPaths: getAllFlags(args, '--protect-path'),
    preset: getFlag(args, '--preset', 'auto'),
    providers: parseModelsFlag(args) || null,
    autoBranch: args.includes('--branch'),
    trackingMode: getFlag(args, '--tracking-mode', args.includes('--worktree') ? 'worktree' : (args.includes('--branch') ? 'branch' : 'task')),
    sessionId: getFlag(args, '--session-id', ''),
    mode: getFlag(args, '--mode', 'guided'),
    allowRedact: args.includes('--redact'),
  });
  if (args.includes('--json')) {
    console.log(JSON.stringify({
      taskId: state.task?.taskId || null,
      workstreamId: state.task?.workstreamId || state.task?.taskId || null,
      trackingMode: state.task?.trackingMode || 'task',
      branchStatus: state.task?.branchStatus || null,
      worktreePath: state.task?.worktreePath || null,
    }, null, 2));
  } else {
    console.log(renderSessionBanner(state, checkProviderStatus()));
  }
  process.exit(0);
}

if (cmd === 'off' || cmd === 'pause') {
  const state = setCouncilPaused({
    repoPath: authorizedRepo,
    paused: true,
    taskId: getFlag(args, '--task', ''),
    scope: authorizedRepo === '__general__' ? 'general' : 'repo',
  });
  console.log(renderSessionBanner(state, checkProviderStatus()));
  process.exit(0);
}

if (cmd === 'on') {
  const state = setCouncilPaused({
    repoPath: authorizedRepo,
    paused: false,
    taskId: getFlag(args, '--task', ''),
    scope: authorizedRepo === '__general__' ? 'general' : 'repo',
  });
  console.log(renderSessionBanner(state, checkProviderStatus()));
  process.exit(0);
}

if (cmd === 'resume') {
  const state = resumeWorkspaceTask({
    repoPath: authorizedRepo,
    taskId: getFlag(args, '--task', ''),
    workstreamId: getFlag(args, '--workstream-id', ''),
    sessionId: getFlag(args, '--session-id', ''),
  });
  const providers = checkProviderStatus();
  if (args.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          taskId: state.task?.taskId || null,
          workstreamId: state.task?.workstreamId || state.task?.taskId || null,
          trackingMode: state.task?.trackingMode || null,
          branchStatus: state.task?.branchStatus || null,
          ambiguousOwnership: Boolean(state.ambiguousOwnership),
          paused: Boolean(state.task?.paused),
          effectiveConstraints: state.effectiveConstraints || [],
          allowedProviders: state.task?.allowedProviders || null,
          providers,
          revision: state.snapshot,
          driftAlerts: state.driftAlerts || [],
          latestHandoff: state.latestHandoff,
          staleReasons: state.staleReasons,
          nextAction: state.nextAction || computeNextAction(state),
        },
        null,
        2
      )
    );
  } else {
    console.log(renderSessionBanner(state, providers));
  }
  process.exit(0);
}

if (cmd === 'handoff') {
  const active = resumeWorkspaceTask({
    repoPath: authorizedRepo,
    workstreamId: getFlag(args, '--workstream-id', ''),
    sessionId: getFlag(args, '--session-id', ''),
  });
  const explicitTask = getFlag(args, '--task', '');
  const resolvedTaskId = explicitTask || active.task?.taskId || '';
  if (!resolvedTaskId) {
    console.error('Cannot submit handoff: no active task in this workspace (run `start` first or pass `--task <id>`).');
    process.exit(1);
  }
  if (explicitTask && active.task && active.task.taskId !== explicitTask) {
    console.error(`Task isolation blocked: handoff task "${explicitTask}" does not match active task "${active.task.taskId}".`);
    process.exit(1);
  }
  const evidenceOrigin = getFlag(args, '--origin', 'agent_supplied');
  if (!['agent_supplied', 'independently_reproduced'].includes(evidenceOrigin)) {
    console.error(`Invalid --origin "${evidenceOrigin}". Must be "agent_supplied" or "independently_reproduced".`);
    process.exit(1);
  }
  const exitRaw = getFlag(args, '--test-exit', '');
  let testExitCode = null;
  if (exitRaw !== '') {
    const parsedExit = Number(exitRaw);
    if (!Number.isInteger(parsedExit)) {
      console.error(`Invalid --test-exit "${exitRaw}". Must be an integer exit code.`);
      process.exit(1);
    }
    testExitCode = parsedExit;
  }
  const record = submitCompletionHandoff({
    repoPath: authorizedRepo,
    taskId: resolvedTaskId,
    directiveId: getFlag(args, '--directive', ''),
    submittedBy: getFlag(args, '--by', 'agent'),
    scope: getFlag(args, '--scope', ''),
    changedFiles: getAllFlags(args, '--file'),
    testCommand: getFlag(args, '--test-cmd', ''),
    testExitCode,
    rawTestOutput: getFlag(args, '--test-out', ''),
    evidenceOrigin,
    implementationSummary: getFlag(args, '--summary', ''),
    unresolvedIssues: getAllFlags(args, '--issue'),
    recommendedNextAction: getFlag(args, '--next', ''),
    allowRedact: args.includes('--redact'),
  });
  console.log(`Handoff recorded: ${record.handoffId} (task ${record.taskId}, origin ${record.rawEvidence.evidenceOrigin})`);
  process.exit(0);
}

if (cmd === 'inspect') {
  const run = loadSavedRun(args[0] || '', { workspacePath: authorizedRepo });
  console.log(JSON.stringify(run, null, 2));
  process.exit(0);
}

if (cmd === 'direct') {
  const runId = args[0] || '';
  const state = resumeWorkspaceTask({ repoPath: authorizedRepo });
  const merged = [...new Set([...state.effectiveConstraints, ...getAllFlags(args, '--constraint')])];
  const out = await generateDirective({
    runId,
    workspacePath: authorizedRepo,
    taskId: state.task?.taskId || '',
    taskProviderCeiling: whoMayAnswer(state.task, loadDeveloperMemory().preferredSeats),
    constraints: merged,
    targetExecutor: getFlag(args, '--executor', ''),
    allowRedact: args.includes('--redact'),
  });
  if (state.task?.taskId) {
    appendTaskDecision(authorizedRepo, state.task.taskId, {
      type: 'directive',
      runId,
      summary: `Generated ${out.directive.directive_type.toUpperCase()} directive.`,
    });
  }
  console.log(out.markdown);
  process.exit(0);
}

if (cmd === 'verify') {
  const state = resumeWorkspaceTask({ repoPath: authorizedRepo });
  if (!state.task) {
    console.error('No active task. Run `start` first.');
    process.exit(1);
  }
  const verifying = resolveAskPreflight({ state: { ...state, paused: false, driftAlerts: [], task: { ...state.task, paused: false } }, requestedModels: parseModelsFlag(args), providers: checkProviderStatus(), ...myMembers() });
  const selectedModels = verifying.selectedModels || [];
  const preSnapshot = captureRepoSnapshot(authorizedRepo);
  const packet = packOrStop({
    question: `VERIFICATION AUDIT: Evaluate changes against objective: ${state.task.objective}`,
    contextSummary: state.effectiveConstraints.join('\n'),
    repoPath: authorizedRepo,
    diffMode: getFlag(args, '--diff', 'head'),
    files: getAllFlags(args, '--file'),
    mode: 'deep',
    allowRedact: args.includes('--redact'),
  });
  if (packet.blocked) {
    console.error('BLOCKED BY SECRET GATE:', packet.secretFindings);
    process.exit(2);
  }
  const fan = await fanOutBlind(packet.text, selectedModels, 'deep', null, verifying.activeSeats);
  if (fan.results.length === 0) {
    console.error('Verification failed: all providers returned errors.', fan.failures);
    process.exit(1);
  }
  const evaluated = await evaluateEvidenceVerification({
    objective: state.task.objective,
    acceptanceCriteria: state.task.acceptanceCriteria,
    constraints: state.effectiveConstraints,
    results: fan.results,
    allowedProviders: selectedModels,
  });
  saveTaskVerification(
    authorizedRepo,
    state.task.taskId,
    {
      runId: `verify-${Date.now()}`,
      ...evaluated.report,
    },
    undefined,
    preSnapshot
  );
  console.log(evaluated.markdown);
  process.exit(0);
}

if (cmd === 'teams') {
  const need = args.filter((a, i) => a !== '--repo' && args[i - 1] !== '--repo').join(' ').trim();
  try {
    if (need) {
      const pick = suggestTeam(need);
      console.log(`${pick.team.name}, because ${pick.why}.`);
    } else console.log(describeTeams(listTeams()));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  process.exit(0);
}

if (cmd === 'ask') {
  const questionParts = [];
  for (let i = 0; i < args.length; i++) {
    if (['--diff', '--file', '--repo', '--mode', '--models', '--team'].includes(args[i])) i++;
    else if (!['--preview', '--redact'].includes(args[i])) questionParts.push(args[i]);
  }
  const question = questionParts.join(' ').trim();
  if (!question) {
    console.error('Missing question.');
    process.exit(1);
  }
  const state = resumeWorkspaceTask({ repoPath: authorizedRepo, readOnly: true });
  const providers = checkProviderStatus();
  let team = null;
  if (args.includes('--team')) {
    try {
      if (args.includes('--models')) throw new Error('Choose a team, or choose the models yourself, not both.');
      team = seatTeam(getFlag(args, '--team', ''), { providers, allowed: state.task?.allowedProviders });
    } catch (err) {
      console.error(err.message);
      process.exit(1);
    }
  }
  const preflight = resolveAskPreflight({
    state,
    requestedModels: parseModelsFlag(args),
    requestedSeats: team?.seats || null,
    providers,
    ...myMembers(),
  });
  if (preflight.blocked) {
    console.error(preflight.reason);
    process.exit(1);
  }
  const { selectedModels, activeSeats, totalSeats } = preflight;
  const mode = getFlag(args, '--mode', 'quick');
  const files = getAllFlags(args, '--file');

  const packet = packOrStop({
    question,
    repoPath: authorizedRepo,
    diffMode: getFlag(args, '--diff', 'none'),
    files,
    mode,
    allowRedact: args.includes('--redact'),
  });
  if (!args.includes('--diff') && !files.length && aboutMyCode(question)) {
    const fits = workFor(question, await findWork(authorizedRepo));
    if (fits !== 'none') console.error(`Note: this goes out without your code, and members cannot open the project themselves. To show them your changes, add: --diff ${fits}`);
  }

  if (args.includes('--preview')) {
    const costLine = describeAskCost({ seats: activeSeats, selectedModels, packetTokens: packet.manifest.estimatedTokens });
    console.log(withTeam(team, formatPreviewManifest(packet.manifest, selectedModels, costLine)));
    process.exit(0);
  }
  if (packet.blocked) {
    console.error('BLOCKED BY SECRET GATE:', packet.secretFindings);
    process.exit(2);
  }

  if (team) packet.manifest.team = { ...team.team, notes: team.notes };
  const fan = await fanOutBlind(packet.text, selectedModels, mode, null, activeSeats, state.task?.quorum ?? null, null, [], noProject ? reviewWithoutProject : null);
  if (fan.results.length === 0) {
    console.error('All providers failed:', fan.failures);
    process.exit(1);
  }

  const saved = await synthesizeAndSave({
    sentCode: packet.sentCode,
    safeQuestion: packet.safeQuestion,
    manifest: packet.manifest,
    results: fan.results,
    failures: fan.failures,
    totalDurationMs: fan.totalDurationMs,
    allowedProviders: selectedModels,
    workspacePath: authorizedRepo,
    taskId: state.task?.taskId || '',
  });
  if (state.task?.taskId) {
    appendTaskDecision(authorizedRepo, state.task.taskId, {
      type: 'review',
      runId: saved.runId,
      summary: `Council review (${fan.results.length}/${totalSeats}): ${saved.synthesis.do_first || packet.safeQuestion.slice(0, 80)}`,
    });
  }
  console.log(withTeam(team, saved.card, fan));
  process.exit(0);
}

console.error(`Unknown command: ${cmd}`);
process.exit(1);

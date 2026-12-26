import { buildContextPacket, pickKeyFiles } from './context.mjs';
import { fanOutBlind } from './providers.mjs';
import { filesRead } from './your-work.mjs';

const RISKS = { roleLens: 'red_team', label: 'Red team', plain: 'Risks' };
const BUGS = { roleLens: 'root_cause', label: 'Bug hunt', plain: 'Bugs' };
const ROUGH = { roleLens: 'polish', label: 'Polish', plain: 'Rough edges' };
const CLUTTER = { roleLens: 'distill', label: 'Distill', plain: 'Clutter' };

/** The three checks someone can ask for. `quick` splits the jobs over the members, `deep` gives every member every job. */
const CHECKS = {
  quick: { jobs: [RISKS, BUGS, ROUGH], ask: 'Check this project. What could go badly wrong, what is broken, and what is rough or confusing? Then one plan in order, most important first.' },
  deep: { jobs: [RISKS, BUGS, ROUGH], ask: 'Check this project thoroughly. What could go badly wrong, what is broken, and what is rough or confusing? Then one plan in order, most important first.' },
  distill: { jobs: [CLUTTER], ask: 'Find what this project can do without: dead code, duplicates, unused parts and needless layers that can go without changing what it does. Smallest, safest cut first.' },
};

/** What a check would send, put together on this computer. Nothing is sent. */
export function prepareProjectCheck({ repoPath, depth = 'quick' }) {
  const kind = CHECKS[depth] ? depth : 'quick';
  const deep = kind === 'deep';
  const chosen = pickKeyFiles(repoPath, { maxTokens: deep ? 27000 : 15000 });
  if (!chosen.read) throw new Error('There are no files here that Council can read.');
  const packet = buildContextPacket({
    repoPath,
    question: CHECKS[kind].ask,
    contextSummary: `You see ${filesRead(chosen)} of this project. ${chosen.read === chosen.total && !chosen.inPart ? '' : 'Judge only what you see, and never call something missing or unused when it may be in a file you were not shown. Name that file instead.'}`.trim(),
    files: chosen.files,
    diffMode: 'none',
    mode: deep ? 'deep' : 'quick',
    allowRedact: true,
  });
  const read = new Set(packet.manifest.includedFiles.map((f) => f.replace(/:\d+-\d+$/, ''))).size;
  Object.assign(packet.manifest, { filesRead: read, filesTotal: chosen.total, filesInPart: chosen.inPart });
  return { packet, kind, files: packet.manifest.includedFiles, read, total: chosen.total, inPart: chosen.inPart, hidden: packet.secretFindings.reduce((sum, f) => sum + f.count, 0) };
}

/** Who looks for what, round by round. */
export function checkRounds(seats, kind = 'quick') {
  const { jobs } = CHECKS[kind] || CHECKS.quick;
  const named = seats.map((s, i) => ({ ...s, seatId: s.seatId || `${s.id || s.provider}-${i + 1}` }));
  if (kind !== 'deep') return [{ job: jobs.length === 1 ? jobs[0] : null, seats: named.map((s, i) => ({ ...s, roleLens: jobs[i % jobs.length].roleLens })) }];
  return jobs.map((job) => ({ job, seats: named.map((s) => ({ ...s, seatId: `${s.seatId}-${job.roleLens}`, roleLens: job.roleLens })) }));
}

/** The same rounds as the page shows them before anything is sent: each member once, with what it looks for. */
export function whoChecks(rounds) {
  const jobs = [RISKS, BUGS, ROUGH, CLUTTER];
  return rounds[0].seats.map((s, i) => ({
    provider: s.provider, model: s.model || '', jobs: rounds.map((r) => jobs.find((j) => j.roleLens === r.seats[i].roleLens)).map(({ label, plain }) => ({ label, plain })),
  }));
}

/** Runs the rounds one after the other. Every member gets the same files and only its own job. */
export async function runProjectCheck({ packet, rounds, kind = 'quick', selectedModels, callers = null, onRound = () => {}, onProgress = null }) {
  const out = { results: [], failures: [], totalDurationMs: 0 };
  for (const [i, round] of rounds.entries()) {
    onRound(round, i, rounds.length);
    const fan = await fanOutBlind(packet.text, selectedModels, kind === 'deep' ? 'deep' : 'quick', callers, round.seats, null, onProgress);
    // With more than one round a member answers more than once, so its name says which answer this is
    const named = (label) => (rounds.length > 1 ? `${String(label).replace(/ \(\w+\)$/, '')} (${round.job.plain.toLowerCase()})` : label);
    out.results.push(...fan.results.map((r) => ({ ...r, seatLabel: named(r.seatLabel) })));
    out.failures.push(...fan.failures.map((f) => ({ ...f, label: named(f.label) })));
    out.totalDurationMs += fan.totalDurationMs || 0;
  }
  if (!out.results.length) throw new Error(`Nobody could answer this time. ${out.failures.map((f) => `${f.label || f.id}: ${f.error}`).join('; ')}`);
  return out;
}

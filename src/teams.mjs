import fs from 'node:fs';
import path from 'node:path';
import { ROLE_LENS_PROMPTS } from './providers.mjs';
import { DEFAULT_PRESETS, getCouncilHome, writeJsonAtomic } from './workspace.mjs';

/** What each reviewer job is called on screen. */
export const JOB_NAMES = {
  neutral: 'no special job',
  architect: 'think long term',
  red_team: 'attack it',
  minimalist: 'keep it simple',
  security: 'check security',
  root_cause: 'find the cause',
  polish: 'polish & UX',
  distill: 'cut bloat',
};
const EFFORTS = ['low', 'medium', 'high'];
const VENDORS = ['claude', 'codex', 'gemini'];
const PROVIDERS = [...VENDORS, 'openrouter', 'cursor', 'custom', 'deepseek', 'grok', 'qwen'];
const usualSeat = (provider) => DEFAULT_PRESETS.balanced.seats.find((s) => s.provider === provider);
const seat = (provider, roleLens) => ({ ...usualSeat(provider), roleLens });

/** Everyday has no seats of its own: it means "whoever Council would normally ask". */
export const READY_TEAMS = [
  { id: 'everyday', name: 'Everyday', line: 'A plain second opinion', seats: null },
  {
    id: 'red-team',
    name: 'Red team',
    line: 'Everyone tries to break it, for when a mistake would hurt',
    seats: [seat('claude', 'red_team'), seat('codex', 'security'), seat('gemini', 'red_team')],
  },
  {
    id: 'bug-hunt',
    name: 'Bug hunt',
    line: 'Something broke: likely causes, and a quick test for each',
    seats: VENDORS.map((v) => seat(v, 'root_cause')),
  },
  {
    id: 'full-sweep',
    name: 'Full sweep',
    line: 'Red team, Bug hunt, and Polish — then one ordered plan to ship',
    seats: [seat('claude', 'red_team'), seat('codex', 'root_cause'), seat('gemini', 'polish')],
  },
  {
    id: 'distill',
    name: 'Distill',
    line: 'Cut dead code, duplicate helpers, and AI bloat without changing behavior',
    seats: VENDORS.map((v) => seat(v, 'distill')),
  },
];

/** Says what the jobs do to the answer, so a given job never passes for a real opinion. */
function jobNote(seats) {
  const all = (...jobs) => seats.every((s) => jobs.includes(s.roleLens));
  if (all('neutral')) return '';
  if (all('red_team', 'security')) return "Every reviewer was told to look for trouble, so expect problems. This isn't a vote on the idea.";
  if (all('root_cause')) return 'These are likely causes, not proven ones. Run the quickest test before changing anything.';
  return 'Each reviewer was given a job, so some differences come from the job and not from real disagreement.';
}

const slug = (s) => String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join('-') || '';
const title = (p) => p[0].toUpperCase() + p.slice(1);
const teamsFile = (home) => path.join(home, 'teams.json');

/** Saved teams by id. An unreadable file stops us, because saving over it would lose every team in it. */
function readSaved(home) {
  const file = teamsFile(home);
  if (!fs.existsSync(file)) return {};
  let teams;
  try {
    teams = JSON.parse(fs.readFileSync(file, 'utf8')).teams;
  } catch {
    // handled below, together with a file that parses but holds something else
  }
  if (!teams || typeof teams !== 'object' || Array.isArray(teams)) {
    throw new Error(`Your saved teams could not be read, so nothing was changed. The file is ${file}.`);
  }
  return teams;
}

export function listTeams(home = getCouncilHome()) {
  const saved = readSaved(home);
  const ready = READY_TEAMS.map((t) => ({ ...t, ...saved[t.id], ready: true, changed: Boolean(saved[t.id]) }));
  const own = Object.values(saved).filter((t) => !READY_TEAMS.some((r) => r.id === t.id));
  return [...ready, ...own.map((t) => ({ ...t, ready: false, changed: false }))];
}

export function findTeam(name, home = getCouncilHome()) {
  const teams = listTeams(home);
  const key = slug(name);
  const team = teams.find((t) => slug(t.name) === key) || teams.find((t) => t.id === key);
  if (!team) throw new Error(`There is no team called "${name}". Your teams: ${teams.map((t) => t.name).join(', ')}.`);
  return team;
}

function cleanSeats(seats) {
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > 7) throw new Error('A team needs 2 to 7 reviewers.');
  return seats.map((s, i) => {
    const provider = String(s?.provider || '').toLowerCase();
    if (!PROVIDERS.includes(provider)) throw new Error(`Reviewer ${i + 1} needs one of: ${PROVIDERS.join(', ')}.`);
    const model = s.model || usualSeat(provider)?.model;
    if (!model) throw new Error(`Reviewer ${i + 1} (${provider}) needs a model name.`);
    const roleLens = s.roleLens || 'neutral';
    if (!Object.hasOwn(ROLE_LENS_PROMPTS, roleLens)) {
      throw new Error(`Reviewer ${i + 1} has an unknown job "${roleLens}". Jobs: ${Object.keys(ROLE_LENS_PROMPTS).join(', ')}.`);
    }
    const reasoningEffort = s.reasoningEffort || 'medium';
    if (!EFFORTS.includes(reasoningEffort)) throw new Error(`Reviewer ${i + 1} can think ${EFFORTS.join(', ')}.`);
    return { id: provider, provider, model, reasoningEffort, roleLens };
  });
}

/** Creates a team, or changes the one named by id. Anything left out of a change stays as it was. */
export function saveTeam({ id = '', name, line, seats } = {}, home = getCouncilHome()) {
  const saved = readSaved(home);
  const teams = listTeams(home);
  const old = id ? teams.find((t) => t.id === id) : null;
  if (id && !old) throw new Error(`There is no team with the id "${id}".`);

  const nextName = String(name ?? old?.name ?? '').trim();
  const key = slug(nextName);
  if (!key) throw new Error('Give the team a name first.');
  if (nextName.length > 26) throw new Error('Keep the team name to 26 characters.');
  if (teams.some((t) => t.id !== old?.id && (slug(t.name) === key || t.id === key))) {
    throw new Error(`You already have a team called "${nextName}".`);
  }

  const team = {
    id: old?.id || key,
    name: nextName,
    line: String(line ?? old?.line ?? '').trim().slice(0, 80),
    seats: seats === undefined && old ? old.seats : cleanSeats(seats),
  };
  fs.mkdirSync(home, { recursive: true });
  writeJsonAtomic(teamsFile(home), { version: 1, teams: { ...saved, [team.id]: team } });
  return findTeam(team.name, home);
}

/** Removes one of your teams. A ready-made team goes back to how it came. */
export function deleteTeam(id, home = getCouncilHome()) {
  const { [id]: gone, ...rest } = readSaved(home);
  const ready = READY_TEAMS.find((t) => t.id === id);
  if (!gone) {
    throw new Error(ready ? `${ready.name} is ready-made and hasn't been changed.` : `There is no team with the id "${id}".`);
  }
  writeJsonAtomic(teamsFile(home), { version: 1, teams: rest });
  return { name: gone.name, restored: Boolean(ready) };
}

/**
 * Turns a team into the seats to ask right now. If a member can't be asked, its job moves to a
 * model that can, but only when nobody else on the team has that job: paying twice for the same
 * job on the same model adds little.
 */
export function seatTeam(name, { providers, allowed = null, home = getCouncilHome() }) {
  const team = findTeam(name, home);
  const about = { id: team.id, name: team.name };
  if (!team.seats) return { team: about, seats: null, notes: [], summary: `${team.name}: your usual reviewers` };

  const permitted = (p) => !Array.isArray(allowed) || allowed.includes(p);
  const usable = VENDORS.filter((p) => providers?.[p]?.ready && permitted(p));
  const canAsk = (s) => permitted(s.provider) && (VENDORS.includes(s.provider) ? usable.includes(s.provider) : providers?.[s.provider]?.ready !== false);
  const seats = usable.length ? team.seats.filter(canAsk) : team.seats.filter((s) => permitted(s.provider));
  const notes = [jobNote(team.seats)].filter(Boolean);

  for (const missing of usable.length ? team.seats.filter((s) => !canAsk(s)) : []) {
    const why = permitted(missing.provider) ? "can't be asked right now" : "isn't allowed on this task";
    const job = JOB_NAMES[missing.roleLens];
    if (seats.length >= 2 && seats.some((s) => s.roleLens === missing.roleLens)) {
      notes.push(`${title(missing.provider)} ${why}, so this ran without it.`);
      continue;
    }
    const count = (p) => seats.filter((s) => s.provider === p).length;
    const stand = [...usable].sort((a, b) => count(a) - count(b))[0];
    if (!stand) {
      notes.push(`${title(missing.provider)} ${why}.`);
      continue;
    }
    seats.push({ ...usualSeat(stand), reasoningEffort: missing.reasoningEffort, roleLens: missing.roleLens });
    notes.push(`${title(missing.provider)} ${why}, so ${title(stand)} took its job (${job}).`);
  }

  const summary = `${team.name}: ${jobsOf(seats)}`;
  return { team: about, seats, notes, summary };
}

const HINTS = [
  ['bug-hunt', /\b(broke|broken|stopped|crash\w*|errors?|not working|(doesn|don|isn|won).?t (work|load|open)\w*|fail(s|ed|ing)?|bugs?|spinning)\b/i, 'something already broke'],
  ['red-team', /\b(risk\w*|safe|safely|secur\w*|go wrong|payments?|delet\w+|passwords?|private|migrat\w+)\b/i, 'a mistake here would hurt'],
];

/** "Pick for me" without a model: looks for key words, and falls back to Everyday. */
export function suggestTeam(need, home = getCouncilHome()) {
  const hit = HINTS.find(([, words]) => words.test(String(need)));
  const id = hit?.[0] || 'everyday';
  return { team: listTeams(home).find((t) => t.id === id), why: hit?.[2] || 'nothing here needs a specialist' };
}

const jobsOf = (seats) => seats.map((s) => `${title(s.provider)} (${JOB_NAMES[s.roleLens || 'neutral']})`).join(', ');

export const describeTeams = (teams) =>
  teams.map((t) => `- **${t.name}**${t.line ? `: ${t.line}` : ''}. ${t.seats ? jobsOf(t.seats) : 'Your usual reviewers'}.`).join('\n');

/** Puts who was asked, who stayed silent, and what their jobs do to the answer, above a preview or a review. */
export const withTeam = (seated, text, fan = null) => {
  if (!seated) return text;
  const notes = [...seated.notes];
  if (fan?.failures.length) {
    const answered = fan.results.map((r) => r.seatLabel || r.provider).join(' and ');
    notes.unshift(`Only ${fan.results.length} of ${fan.results.length + fan.failures.length} answered (${answered}), so this isn't the whole team's view.`);
  }
  return `**${seated.summary}**\n${notes.map((n) => `${n}\n`).join('')}\n${text}`;
};

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fanOutBlind, ROLE_LENS_PROMPTS } from '../src/providers.mjs';
import { deleteTeam, findTeam, JOB_NAMES, listTeams, READY_TEAMS, saveTeam, seatTeam, suggestTeam } from '../src/teams.mjs';

const tmp = (t, name) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const ready = (...ids) => Object.fromEntries(['claude', 'codex', 'gemini'].map((p) => [p, { ready: ids.includes(p) }]));
const ALL = ready('claude', 'codex', 'gemini');
const jobs = (out) => out.seats.map((s) => `${s.provider}:${s.roleLens}`);
const TWO = [{ provider: 'claude', roleLens: 'minimalist' }, { provider: 'gemini' }];

test('every ready-made team uses jobs that exist and have a plain name', () => {
  assert.deepEqual(Object.keys(JOB_NAMES).sort(), Object.keys(ROLE_LENS_PROMPTS).sort());
  for (const team of READY_TEAMS) for (const s of team.seats || []) assert.ok(JOB_NAMES[s.roleLens], `${team.name} ${s.roleLens}`);
});

test('a team can be made, found by any spelling, renamed, changed and deleted', (t) => {
  const home = tmp(t, 'council-teams-');
  const made = saveTeam({ name: '  Launch check ', line: 'Before a release', seats: TWO }, home);
  assert.equal(made.name, 'Launch check');
  assert.equal(made.seats[0].model, 'anthropic/claude-sonnet-5.6');
  assert.equal(findTeam('LAUNCH-CHECK', home).id, made.id);

  const renamed = saveTeam({ id: made.id, name: 'Go or no-go' }, home);
  assert.equal(renamed.id, made.id);
  assert.equal(renamed.line, 'Before a release');
  assert.deepEqual(renamed.seats, made.seats);
  assert.equal(listTeams(home).length, READY_TEAMS.length + 1);

  assert.deepEqual(deleteTeam(made.id, home), { name: 'Go or no-go', restored: false });
  assert.throws(() => findTeam('Go or no-go', home), /no team called "Go or no-go".*Everyday, Red team, Bug hunt/);
});

test('a changed ready-made team goes back to how it came when deleted', (t) => {
  const home = tmp(t, 'council-teams-');
  assert.throws(() => deleteTeam('red-team', home), /hasn't been changed/);
  saveTeam({ id: 'red-team', name: 'Troublemakers', seats: TWO }, home);
  assert.equal(findTeam('troublemakers', home).changed, true);
  assert.equal(findTeam('red team', home).name, 'Troublemakers', 'the old name still works');
  assert.deepEqual(deleteTeam('red-team', home), { name: 'Troublemakers', restored: true });
  assert.equal(findTeam('Red team', home).seats.length, 3);
});

test('names and members are checked before anything is saved', (t) => {
  const home = tmp(t, 'council-teams-');
  const bad = (team, why) => assert.throws(() => saveTeam({ name: 'Fine', seats: TWO, ...team }, home), why);
  bad({ name: '  ' }, /name first/);
  bad({ name: '!!!' }, /name first/);
  bad({ name: 'x'.repeat(27) }, /26/);
  bad({ name: 'red TEAM' }, /already have/);
  bad({ seats: TWO.slice(1) }, /2 to 7/);
  bad({ seats: undefined }, /2 to 7/);
  bad({ seats: [...TWO, { provider: 'nobody' }] }, /Reviewer 3/);
  bad({ seats: [...TWO, { provider: 'grok' }] }, /model name/);
  bad({ seats: [...TWO, { provider: 'codex', roleLens: 'constructor' }] }, /unknown job/);
  bad({ id: 'missing' }, /no team with the id/);
  assert.deepEqual(fs.readdirSync(home), []);
});

test('a team file that cannot be read is never written over', (t) => {
  const home = tmp(t, 'council-teams-');
  const file = path.join(home, 'teams.json');
  for (const broken of ['{"teams": {"mine"', '[]', '{"teams": []}', 'null']) {
    fs.writeFileSync(file, broken);
    assert.throws(() => saveTeam({ name: 'New', seats: TWO }, home), /could not be read, so nothing was changed/);
    assert.equal(fs.readFileSync(file, 'utf8'), broken);
  }
});

test('Everyday keeps whoever Council would normally ask', (t) => {
  const home = tmp(t, 'council-teams-');
  assert.deepEqual(seatTeam('everyday', { providers: ALL, home }).seats, null);
});

test('a member that cannot be asked hands its job on, but only when the job would be lost', (t) => {
  const home = tmp(t, 'council-teams-');
  assert.deepEqual(jobs(seatTeam('Red team', { providers: ALL, home })), ['claude:red_team', 'codex:security', 'gemini:red_team']);

  const red = seatTeam('Red team', { providers: ready('claude', 'gemini'), home });
  assert.deepEqual(jobs(red), ['claude:red_team', 'gemini:red_team', 'claude:security']);
  assert.ok(red.notes.includes("Codex can't be asked right now, so Claude took its job (check security)."));

  const hunt = seatTeam('Bug hunt', { providers: ready('claude', 'gemini'), home });
  assert.deepEqual(jobs(hunt), ['claude:root_cause', 'gemini:root_cause']);
  assert.ok(hunt.notes.includes("Codex can't be asked right now, so this ran without it."));

  const alone = seatTeam('Bug hunt', { providers: ready('gemini'), home });
  assert.deepEqual(jobs(alone), ['gemini:root_cause', 'gemini:root_cause']);
  assert.equal(alone.seats[1].model, 'gemini-3.8-flash');

  const none = seatTeam('Red team', { providers: ready(), home });
  assert.equal(none.seats.length, 3, 'with nobody ready, the usual error says so');
});

test('a team never reaches a model the task does not allow', (t) => {
  const home = tmp(t, 'council-teams-');
  const out = seatTeam('Red team', { providers: ALL, allowed: ['codex'], home });
  assert.deepEqual([...new Set(out.seats.map((s) => s.provider))], ['codex']);
  assert.ok(out.notes.some((n) => n.includes("Claude isn't allowed on this task")));
  saveTeam({ name: 'Mixed', seats: [{ provider: 'grok', model: 'x-ai/grok-4' }, { provider: 'claude' }] }, home);
  const mixed = seatTeam('Mixed', { providers: ALL, allowed: ['claude'], home });
  assert.deepEqual([...new Set(mixed.seats.map((s) => s.provider))], ['claude']);
});

test('the note says what the jobs do to the answer, also after a ready-made team is changed', (t) => {
  const home = tmp(t, 'council-teams-');
  const note = (name) => seatTeam(name, { providers: ALL, home }).notes[0];
  assert.match(note('Red team'), /isn't a vote/);
  assert.match(note('Bug hunt'), /not proven/);
  saveTeam({ id: 'red-team', seats: TWO }, home);
  assert.match(note('Red team'), /given a job/);
  saveTeam({ id: 'red-team', seats: [{ provider: 'claude' }, { provider: 'codex' }] }, home);
  assert.equal(note('Red team'), undefined);
});

test('each reviewer is really given its job', async (t) => {
  const home = tmp(t, 'council-teams-');
  const { seats } = seatTeam('Bug hunt', { providers: ALL, home });
  const heard = {};
  const caller = (id) => async (_, opts) => {
    heard[id] = opts.systemPrompt;
    return { provider: id, model: 'mock', parsed: { verdict: 'ok' } };
  };
  const out = await fanOutBlind('Why did it break?', ['claude', 'codex', 'gemini'], 'quick', { claude: caller('claude'), codex: caller('codex'), gemini: caller('gemini') }, seats, 3);
  assert.equal(out.results.length, 3);
  for (const id of ['claude', 'codex', 'gemini']) assert.match(heard[id], /ROOT CAUSE/, id);
});

test('a team is suggested from plain words', (t) => {
  const home = tmp(t, 'council-teams-');
  const pick = (need) => suggestTeam(need, home).team.id;
  for (const x of ["Checkout stopped working after last night's update", "the page won't load", 'my app keeps crashing', 'sign-up failed twice']) assert.equal(pick(x), 'bug-hunt', x);
  for (const x of ['Is it safe to delete old accounts?', 'what could go wrong with storing passwords', 'review the payment change']) assert.equal(pick(x), 'red-team', x);
  for (const x of ['What should I call my app?', 'React or Vue?', '']) assert.equal(pick(x), 'everyday', x);
});

test('teams work from Claude and from the command line, without asking any model', async (t) => {
  const home = tmp(t, 'council-teams-home-');
  const repo = fs.realpathSync(tmp(t, 'council-teams-repo-'));
  execFileSync('git', ['init', '-q'], { cwd: repo, windowsHide: true });
  const src = path.resolve(import.meta.dirname, '..', 'src');
  const env = { ...process.env, COUNCIL_HOME: home, COUNCIL_RUNS_DIR: path.join(home, 'runs'), COUNCIL_ALLOWED_WORKSPACES: repo };
  const client = new Client({ name: 'teams-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: 'node', args: [path.join(src, 'server.mjs'), '--workspace', repo], env }));
  const call = async (name, args) => {
    const res = await client.callTool({ name, arguments: args });
    return { error: Boolean(res.isError), text: res.content[0].text };
  };
  const ask = (args) => call('council_ask', { repo_path: repo, question: 'Is this safe?', preview: true, ...args });
  try {
    const made = await call('council_teams', { action: 'save', name: 'Launch check', seats: TWO });
    assert.equal(made.error, false, made.text);
    assert.match(made.text, /Saved Launch check[\s\S]*Claude \(keep it simple\), Gemini \(no special job\)/);
    const renamed = await call('council_teams', { action: 'save', team: 'launch check', name: 'Last look' });
    assert.match(renamed.text, /Saved Last look/);
    assert.doesNotMatch(renamed.text, /Launch check/);

    const red = await ask({ team: 'red team' });
    assert.equal(red.error, false, red.text);
    assert.match(red.text, /^\*\*Red team: .*attack it/);
    assert.match(red.text, /isn't a vote[\s\S]*Nothing Sent/);
    assert.match((await ask({ team: 'Everyday' })).text, /^\*\*Everyday: your usual reviewers/);
    assert.match((await ask({ team: 'Nobody' })).text, /no team called "Nobody"/);
    const both = await ask({ team: 'Red team', models: ['claude'] });
    assert.equal(both.error, true);
    assert.match(both.text, /not both/);
    assert.match((await ask({})).text, /^### Council Context Preview/, 'without a team nothing changes');

    const gone = await call('council_teams', { action: 'delete', team: 'Last look' });
    assert.match(gone.text, /Deleted Last look/);
    assert.equal((await call('council_teams', { action: 'delete', team: 'Red team' })).error, true);
  } finally {
    await client.close();
  }

  const cli = (...args) => spawnSync('node', [path.join(src, 'cli.mjs'), ...args, '--repo', repo], { env, encoding: 'utf8', windowsHide: true });
  assert.match(cli('teams').stdout, /\*\*Everyday\*\*[\s\S]*\*\*Red team\*\*[\s\S]*\*\*Bug hunt\*\*/);
  assert.equal(cli('teams', 'my app keeps crashing').stdout.trim(), 'Bug hunt, because something already broke.');
  const preview = cli('ask', 'Why did it stop?', '--team', 'bug hunt', '--preview');
  assert.match(preview.stdout, /^\*\*Bug hunt: .*find the cause/, preview.stderr);
  assert.match(cli('ask', 'Why?', '--team', 'bug hunt', '--models', 'claude', '--preview').stderr, /not both/);
  assert.match(cli('ask', 'Why?', '--team', 'nobody', '--preview').stderr, /no team called/);
  assert.equal(fs.existsSync(path.join(home, 'runs')), false, 'no review was run');
});

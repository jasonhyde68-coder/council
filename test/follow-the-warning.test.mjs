// Follows every serious warning from the member who named it to each place that passes it on. A new place that shortens the list
// belongs in `places`. Twice a list was cut where the serious ones stand last, and nobody saw it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildWorkPrompt } from '../src/do-work.mjs';
import { prepareReconvenePreview } from '../src/reconvene.mjs';
import { loadSavedRun } from '../src/synthesizer.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const temp = (t) => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-follow-'))); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const SERIOUS = {
  claude: ['Card numbers are written to the log', 'Refunds are paid out twice', 'Anyone can open the admin page', 'Old passwords keep working'],
  codex: ['Backups were never restored', 'Orders vanish during a restart', 'Tax is missing for Norway', 'The mail server accepts strangers'],
  gemini: ['Children can buy alcohol', 'Prices change after payment', 'Deleted customers stay visible', 'The clock is wrong in summer'],
};
const ALL = Object.values(SERIOUS).flat();
const TOPICS = ['Paint or paper', 'Lease or purchase', 'Monday or Friday', 'Bread or cake', 'Radio or posters', 'Cash or cards'];
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i + 1));

/** One question to made-up members. The comparison forgets every serious warning, or does not answer at all. */
async function asked(t, { fails = false } = {}) {
  const repo = temp(t), home = temp(t), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => (was === undefined ? delete process.env.COUNCIL_RUNS_DIR : (process.env.COUNCIL_RUNS_DIR = was)));
  const { call } = await appWith(t, { repo, home, say: {
    review: (id) => ({ bugs_or_risks: SERIOUS[id].map((issue) => ({ severity: 'high', issue, location: '', check: '' })) }),
    compare: (id, text) => {
      if (fails) return new Error('no comparison today');
      const [a, b] = [...new Set([...text.matchAll(/"label":\s*"(Reviewer [A-G])"/g)].map((m) => m[1]))];
      return {
        do_first: 'Show the price in euros.', against_step: [], missing_context: [],
        agree: many(8, (n) => ({ point: `Shared small point ${n}`, reviewers: [a, b] })),
        only_one: many(8, (n) => ({ point: `Single small point ${n}`, reviewer: a, severity: 'medium' })),
        conflicts: TOPICS.map((topic) => ({ topic, settle_check: '', positions: [{ reviewer: a, stance: 'the first' }, { reviewer: b, stance: 'the second' }] })),
      };
    },
  } });
  const { review } = await call('council_ask', { question: 'Which currency?' }), at = { run_id: review.runId }, run = loadSavedRun(review.runId);
  return {
    'the answer in a chat': fs.readFileSync(path.join(process.env.COUNCIL_RUNS_DIR, review.runId, 'card.md'), 'utf8'),
    'the answer on the screen': review,
    'the answer when it is opened again': (await call('council_open_run', at)).review,
    'the second round': prepareReconvenePreview({ runId: review.runId }),
    'whoever does the step': buildWorkPrompt(run),
    'the instructions to take along': (await call('council_direct', at)).directive,
  };
}
const missing = (place, said) => { const text = typeof place === 'string' ? place : JSON.stringify(place); return said.filter((s) => !text.includes(s)); };

test('every serious warning and every disagreement reaches every place that passes them on', async (t) => {
  const places = await asked(t);
  for (const [name, place] of Object.entries(places)) assert.deepEqual(missing(place, [...ALL, ...TOPICS]), [], name);
  const work = places['whoever does the step'];
  assert.ok(ALL.every((s) => work.includes(`${s} (serious)`)), 'the one who does the work can tell which ones are serious');
  assert.ok(!work.includes('Single small point 8'), 'the rest stays short');
});

test('a comparison that fails loses no serious warning either', async (t) => {
  for (const [name, place] of Object.entries(await asked(t, { fails: true }))) assert.deepEqual(missing(place, ALL), [], name);
});

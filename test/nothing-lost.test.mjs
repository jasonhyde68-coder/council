/** What Claude, Codex and Gemini found on 31 December 2026, looking for faults in pieces of Council itself. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseJsonLoose } from '../src/providers.mjs';
import { buildTableBlackboard, secondRoundLines } from '../src/reconvene.mjs';
import { computeActionCertainty } from '../src/synthesizer.mjs';

test('one stray mark between the parts does not lose a whole answer', () => {
  // The way it really came in: a plus from a list of changes, just before a name
  const real = '{\n "bugs_or_risks": [\n  { "location": "Piece 2", "issue": "a" },\n  { + "location": "Piece 1",\n   "issue": "five + one, or a - b" }\n ],\n "confidence": "high"\n}';
  assert.throws(() => JSON.parse(real));
  assert.deepEqual(parseJsonLoose(real), { bugs_or_risks: [{ location: 'Piece 2', issue: 'a' }, { location: 'Piece 1', issue: 'five + one, or a - b' }], confidence: 'high' });
  assert.deepEqual(parseJsonLoose('{\n+ "a": "say "yes", then go",\n+ "b": "c"\n+ }'), { a: 'say "yes", then go', b: 'c' }, 'a plus before every line');
  assert.deepEqual(parseJsonLoose('{"key_points":["a","b",],"n":{"x":1,},}'), { key_points: ['a', 'b'], n: { x: 1 } }, 'a comma too many');
  assert.deepEqual(parseJsonLoose('{"list":[{"a":"1"} {"a":"2"}], "b":"c"}'), { list: [{ a: '1' }, { a: '2' }], b: 'c' }, 'a comma too few');
});

test('nothing is guessed: what could mean something else still counts as unreadable', () => {
  for (const [why, text] of Object.entries({
    'half an answer': '{"bugs_or_risks":[{"issue":"a"},{"iss',
    'half an answer with a mark in it': '{ + "bugs_or_risks":[{"issue":"a"}',
    'a word that stands outside the text': '{"severity": high, "issue":"a"}',
    'a mark at a number': '{"left": ~ 5}',
    'a mark behind a number': '{"left": 5 %}',
    'a minus apart from its number': '{"left": - 5}',
    'a value that is not there': '{"issue": , "b":"c"}',
    'a name without a value': '{"issue" "b"}',
    'a remark': '{"a":"b", // not "c" but\n "d":"e"}',
  })) assert.throws(() => parseJsonLoose(text), undefined, why);
});

test('answers nobody compared are never called a consensus, whatever else is known', () => {
  const run = (n, more = {}) => ({ results: Array.from({ length: n }, (_, i) => ({ seatLabel: `M${i}`, parsed: {} })), failures: [], synthesis: { agree: [], conflicts: [] }, evidenceProvenance: { summaryOnly: false }, ...more });
  for (const n of [2, 3, 7]) {
    for (const summaryOnly of [true, false]) {
      const said = computeActionCertainty(run(n, { judgeModel: 'deterministic', evidenceProvenance: { summaryOnly } }));
      assert.equal(said.label, 'Answers not compared');
      assert.equal(said.band, 'low');
      assert.equal(said.singleVoice, false, 'more than one did answer');
      assert.equal(said.pct, computeActionCertainty(run(1, { evidenceProvenance: { summaryOnly } })).pct, 'the step is then one member\'s own advice');
      assert.match(said.shortReason, /could not be cross-compared/);
    }
  }
  assert.equal(computeActionCertainty(run(3, { judgeModel: 'mock', synthesis: { agree: [{ point: 'a' }], conflicts: [], do_first: 'a', against_step: [], step_from: [{ part: 'a', reviewers: ['M0', 'M1', 'M2'] }] } })).label, 'Strong consensus', 'compared answers stay as they were');
});

test('the second round hears which points are serious, shared ones and those of one member', () => {
  const board = buildTableBlackboard({
    question: 'q',
    synthesis: {
      agree: [{ point: 'Ship on Monday' }, { point: '' }, { point: 'Customers can be charged twice', covers: ['F-01'] }],
      only_one: [{ reviewer: 'x', severity: 'high', point: 'The log is open' }, { reviewer: 'x', severity: 'low', point: 'A typo' }, { reviewer: 'x', id: 'F-02', severity: 'high', putBack: true, point: 'No way back' }],
      conflicts: [],
    },
  }, new Map([['x', 'Reviewer A']]), (t) => t);
  assert.deepEqual(board.settled, ['Ship on Monday', 'Customers can be charged twice'], 'the points themselves stay as they are');
  const { settled, unique, putBack } = secondRoundLines(board);
  assert.deepEqual(settled, ['Ship on Monday', 'Customers can be charged twice (serious)']);
  assert.deepEqual(unique, ['[Reviewer A] The log is open (serious)', '[Reviewer A] A typo']);
  assert.deepEqual(putBack, ['[Reviewer A] No way back'], 'this stands under a heading that says serious already');
  assert.deepEqual(secondRoundLines({ settled: ['a'], uniqueCatches: [], clashes: [] }).settled, ['a'], 'a round from before this was kept');
});

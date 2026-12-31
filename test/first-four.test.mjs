import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { checkQuote, indexSentCode } from '../src/code-check.mjs';
import { buildContextPacket } from '../src/context.mjs';
import { describeLimit, detectQuotaLimit, fanOutBlind, formatResetTime } from '../src/providers.mjs';
import { reconcileVerificationReport, renderDecisionBrief, shuffleWithLabels, synthesizeAndSave } from '../src/synthesizer.mjs';
import { actualRunCost, currentPricing, estimateAskCost, normalizeUsage, priceFor } from '../src/usage.mjs';

const tmp = (t, name) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const PAY = ['export function charge(card, amount) {', '  if (retry) {', '    sendCharge(card, amount);', '  }', '}'].join('\n');
const sources = [{ kind: 'file', file: 'src/pay.mjs', startLine: 40, text: PAY }];

/** Runs a review with canned reviewers and a comparer that sees exactly what the real one would. */
async function review(t, { results, judge, sentCode = sources, files = ['src/pay.mjs'] }) {
  const dir = tmp(t, 'council-first-four-');
  let seen = null;
  const saved = await synthesizeAndSave({
    safeQuestion: 'Is the retry safe?',
    manifest: { repoPath: dir, estimatedTokens: 100, diffMode: 'none', diffHunks: 0, includedFiles: files },
    results,
    failures: [],
    totalDurationMs: 20,
    allowedProviders: ['claude', 'codex', 'gemini'],
    workspacePath: dir,
    runsDir: dir,
    sentCode,
    customCallers: {
      gemini: async (payload) => {
        seen = JSON.parse(payload.split('# ANONYMOUS REVIEWS\n')[1]);
        if (!judge) throw new Error('comparison failed');
        return { provider: 'Gemini', model: 'mock', parsed: judge(seen) };
      },
    },
  });
  return { saved, seen, run: JSON.parse(fs.readFileSync(path.join(dir, saved.runId, 'run.json'), 'utf8')) };
}
const seat = (provider, parsed) => ({ provider, model: 'mock', durationMs: 5, parsed: { verdict: `${provider} says so`, ...parsed } });
const labelOf = (seen, text) => seen.find((s) => JSON.stringify(s.review).includes(text)).label;

test('fix 1: a disagreement carries each model and what it said, and who stayed out of it', async (t) => {
  const { saved } = await review(t, {
    results: [seat('Claude', { verdict: 'It can charge twice' }), seat('Codex', { verdict: 'The key prevents it' }), seat('Gemini', { verdict: 'Fine' })],
    judge: (seen) => ({
      do_first: 'Run the retry test.',
      conflicts: [
        {
          topic: 'Is the retry safe?',
          positions: [
            { reviewer: labelOf(seen, 'charge twice'), stance: 'No, it can charge twice' },
            { reviewer: labelOf(seen, 'prevents it'), stance: 'Yes, the key prevents it' },
          ],
          settle_check: 'Run it twice',
        },
        { topic: 'Only one side', positions: [{ reviewer: labelOf(seen, 'Fine'), stance: 'Hm' }] },
      ],
    }),
  });
  const brief = saved.decisionBrief;
  assert.equal(brief.comparison, 'compared');
  assert.equal(brief.adviceFrom, '');
  assert.equal(brief.disagreements.length, 1, 'one position alone is not a disagreement');
  assert.deepEqual(brief.disagreements[0].sides, [
    { reviewer: 'Claude', stance: 'No, it can charge twice' },
    { reviewer: 'Codex', stance: 'Yes, the key prevents it' },
  ]);
  assert.deepEqual(brief.disagreements[0].silent, ['Gemini']);
  assert.match(saved.card, /What each one said\*\*\n- \*\*Claude\*\*: It can charge twice\n- \*\*Codex\*\*: The key prevents it/);
});

test('fix 1: when the comparison fails, separate answers are never shown as a disagreement', async (t) => {
  const { saved, run } = await review(t, { results: [seat('Claude', {}), seat('Codex', {})], judge: null });
  assert.equal(saved.decisionBrief.comparison, 'not_compared');
  assert.deepEqual(saved.decisionBrief.disagreements, []);
  assert.deepEqual(saved.decisionBrief.answers.map((a) => a.reviewer), ['Claude', 'Codex']);
  assert.match(saved.card, /Not compared/);
  assert.doesNotMatch(saved.card, /CONFLICTS/);
  assert.equal(saved.decisionBrief.adviceFrom, 'Claude', "one model's advice is not passed off as Council's");
  // A review saved before this change is described the same way when it is reopened
  delete run.decisionBrief;
  assert.equal(renderDecisionBrief(run).comparison, 'not_compared');
  assert.equal(renderDecisionBrief({ ...run, results: run.results.slice(0, 1) }).comparison, 'single');
});

test('fix 2: a quote is matched to the real file and line, whatever line number the model claimed', () => {
  const blocks = indexSentCode(sources);
  assert.deepEqual(checkQuote('sendCharge(card,   amount);', blocks, 'src/pay.mjs:7'), {
    status: 'found', where: 'src/pay.mjs:42', removed: undefined, quote: 'sendCharge(card, amount);',
  });
  assert.equal(checkQuote('if (retry) { sendCharge(card, amount);', blocks).where, 'src/pay.mjs:41', 'a quote may span lines');
  assert.equal(checkQuote('refundCharge(card);', blocks).why, 'not_found');
  assert.equal(checkQuote('}', blocks).why, 'no_quote', 'a lone bracket proves nothing');
  assert.equal(checkQuote('', blocks).why, 'no_quote');
  assert.equal(checkQuote('sendCharge(card, amount);', []).why, 'no_code');
});

test('fix 2: repeated lines never get a made-up location, and removed lines say so', () => {
  const twice = indexSentCode([
    { kind: 'file', file: 'a.mjs', text: 'return total;\nconst x = 1;\nreturn total;' },
    { kind: 'file', file: 'b.mjs', text: 'return total;' },
  ]);
  assert.equal(checkQuote('return total;', twice).where, '');
  assert.equal(checkQuote('return total;', twice, 'a.mjs:3').where, 'a.mjs:3');
  const diff = indexSentCode([{
    kind: 'diff',
    text: 'diff --git a/src/a.mjs b/src/a.mjs\n--- a/src/a.mjs\n+++ b/src/a.mjs\n@@ -10,3 +10,3 @@ fn\n const keep = 1;\n-const oldLimit = 5;\n+const newLimit = 9;\n const after = 2;',
  }]);
  assert.equal(checkQuote('+const newLimit = 9;', diff).where, 'src/a.mjs:11');
  assert.equal(checkQuote('const after = 2;', diff).where, 'src/a.mjs:12');
  const gone = checkQuote('const oldLimit = 5;', diff);
  assert.equal(gone.removed, true);
  assert.equal(gone.where, 'src/a.mjs:11');
});

test('fix 2: every finding is marked, a wrong quote is called out, and a borrowed ref earns nothing', async (t) => {
  const { saved, seen } = await review(t, {
    results: [
      seat('Claude', { bugs_or_risks: [{ location: 'src/pay.mjs:3', severity: 'medium', issue: 'Charges again on retry', quote: 'sendCharge(card, amount);' }] }),
      seat('Codex', { bugs_or_risks: [{ location: 'src/pay.mjs', severity: 'low', issue: 'Refund is never awaited', quote: 'refundCharge(card);' }] }),
      seat('Gemini', { bugs_or_risks: [{ location: 'design', severity: 'high', issue: 'No idempotency key is stored anywhere' }] }),
    ],
    judge: (s) => {
      const ref = (text) => s.flatMap((x) => x.review.bugs_or_risks).find((b) => b.issue.includes(text)).ref;
      return {
        do_first: 'Test it.',
        only_one: [
          { reviewer: labelOf(s, 'Charges again'), point: 'A retry bills the card twice', refs: [ref('Charges again')] },
          { reviewer: labelOf(s, 'Refund is never'), point: 'Refund may be lost', refs: [ref('Refund is never')] },
          { reviewer: labelOf(s, 'No idempotency'), point: 'Something else entirely', refs: [ref('Charges again'), 'Z9'] },
        ],
        agree: [{ point: 'Retries need care', reviewers: [labelOf(s, 'Charges again')], refs: [] }],
      };
    },
  });
  const note = (text) => saved.synthesis.only_one.find((o) => o.point.includes(text)).checkNote;
  assert.equal(note('bills the card twice'), 'Found at src/pay.mjs:42');
  assert.match(note('Refund may be lost'), /isn't in the code you sent/);
  assert.equal(note('Something else entirely'), 'Not checked', "another model's quote does not count");
  assert.equal(note('No idempotency key'), 'Not checked', 'the restored high-severity finding is marked too');
  assert.equal(saved.synthesis.agree[0].checkNote, 'Not checked');
  assert.ok(!JSON.stringify(seen).includes('refundCharge'), 'quotes are not sent to the comparing model');
  assert.match(saved.card, /doesn't prove the finding is right/);
  assert.doesNotMatch(saved.decisionBrief.provenanceBadge, /Verified/);
});

test('fix 2: the check runs on the same redacted, trimmed code the models were sent', (t) => {
  const repo = tmp(t, 'council-sent-');
  execFileSync('git', ['init', '-q'], { cwd: repo });
  const key = 'ghp_' + 'a1B2c3D4e5F6'.repeat(3);
  fs.writeFileSync(path.join(repo, 'a.mjs'), `const one = 1;\nconst token = "${key}";\nconst three = 3;\n`);
  const packet = buildContextPacket({ question: 'const secretPlan = 1; ok?', repoPath: repo, files: ['a.mjs:2-3'], allowRedact: true });
  assert.ok(!JSON.stringify(packet.sentCode).includes(key));
  const blocks = indexSentCode(packet.sentCode);
  assert.equal(checkQuote('const three = 3;', blocks).where, 'a.mjs:3');
  assert.equal(checkQuote('const one = 1;', blocks).why, 'not_found', 'lines that were not sent do not count');
  assert.equal(checkQuote('const secretPlan = 1;', blocks).why, 'not_found', 'the question itself is not code');
});

test('fix 3: the estimate uses real prices, counts the comparison, and never invents a price', () => {
  const pricing = currentPricing(new Date('2026-12-24T12:00:00Z'));
  const compareModels = { gemini: 'gemini-4-neon', codex: 'codex-cli', claude: 'anthropic/claude-sonnet-5.6' };
  const seats = [
    { provider: 'claude', model: 'anthropic/claude-sonnet-5.6' },
    { provider: 'codex', model: 'codex-cli' },
    { provider: 'gemini', model: 'gemini-3.8-flash' },
  ];
  const small = estimateAskCost({ seats, pricing, compareModels });
  const big = estimateAskCost({ seats, packetTokens: 12000, pricing, compareModels });
  assert.ok(big.usd > small.usd * 2, 'attaching code must raise the estimate');
  assert.ok(big.usd > 0.22 && big.usd < 0.35, 'a real one this size cost $0.35, with one model thinking far longer than usual');
  assert.match(small.label, /^about \$0\.\d\d · Codex uses your plan$/);
  assert.ok(small.usd > estimateAskCost({ seats, pricing }).usd, 'the comparison step is counted');
  for (const s of seats) for (const packetTokens of [0, 5000]) assert.ok(estimateAskCost({ seats: [s], pricing, packetTokens, chat: true }).usd <= estimateAskCost({ seats, pricing, packetTokens }).usd, 'a chat with one member never looks dearer than asking everyone');
  assert.ok(estimateAskCost({ seats, pricing, compareModels, blocked: ['claude'] }).usd < small.usd, 'a blocked model costs nothing');
  assert.match(estimateAskCost({ seats: [{ provider: 'grok', model: 'x-ai/grok-4' }], pricing }).label, /price not known for x-ai\/grok-4/);
  assert.equal(estimateAskCost({ seats: [seats[1], seats[1]], pricing, compareModels }).label, 'Codex uses your plan, no extra charge');
  assert.equal(priceFor('gemini-3.8-flash', new Date('2027-01-02T12:00:00Z')).input, 1.5, "Google's announced January price");
});

test('fix 3: real charges are read from every provider, thinking included', () => {
  assert.deepEqual(normalizeUsage({ prompt_tokens: 10, completion_tokens: 5, cost: 0.02 }), { promptTokens: 10, completionTokens: 5, costUsd: 0.02 });
  assert.deepEqual(normalizeUsage({ promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 70 }), { promptTokens: 10, completionTokens: 75, costUsd: null });
  assert.equal(normalizeUsage(null), null);
  // Token counts and charge from a real saved review (202612241133-d2eb)
  assert.equal(actualRunCost([{ model: 'anthropic/claude-sonnet-5.6', usage: { prompt_tokens: 19852, completion_tokens: 3218 } }]).usd, 0.07188);
  assert.equal(actualRunCost([{ model: 'codex-cli', usage: null }]), null);
  assert.equal(actualRunCost([{ model: 'x', usage: { cost: 0.02 } }, { model: 'y', usage: null }]).partial, true);
});

test('fix 3: a blocked model says when it is back, and a guess is not dressed up as a fact', async (t) => {
  const now = new Date(2026, 11, 24, 14, 0);
  const at = (text) => detectQuotaLimit(text, now);
  assert.equal(describeLimit(at("You've hit your usage limit. Try again at 3:05 PM."), now), 'Hit its usage limit · back at 3:05 PM');
  assert.equal(describeLimit(at("You've hit your usage limit. Try again at Dec 28th, 2026 3:05 PM."), now), 'Hit its usage limit · back Mon, Dec 28, 3:05 PM');
  assert.equal(describeLimit(at('usage limit reached, try again in 1 day 2 hours 5 minutes'), now), 'Hit its usage limit · back tomorrow 4:05 PM');
  assert.equal(new Date(at('429 Please retry in 32.5s.').resetAtIso) - now, 32500);
  assert.equal(describeLimit(at('HTTP 429 too many requests'), now), 'Hit its usage limit · Council will try again at 2:15 PM');
  assert.equal(formatResetTime(new Date(2026, 11, 24, 9, 0), now), '9:00 AM');

  const prev = process.env.COUNCIL_HOME;
  process.env.COUNCIL_HOME = tmp(t, 'council-limit-');
  t.after(() => { if (prev === undefined) delete process.env.COUNCIL_HOME; else process.env.COUNCIL_HOME = prev; });
  const updates = [];
  const ok = async () => ({ provider: 'Claude', model: 'mock', parsed: { verdict: 'ok' } });
  const callers = { claude: ok, gemini: ok, codex: async () => { throw new Error('usage limit, try again in 2 hours'); } };
  for (let i = 0; i < 2; i++) {
    const fan = await fanOutBlind('p', ['claude', 'codex', 'gemini'], 'quick', callers, null, null, (p) => updates.push(p));
    assert.match(fan.failures[0].note, /^Hit its usage limit · back /);
    assert.match(updates.at(-1).seats.find((s) => s.provider === 'codex').note, /back /, 'the waiting screen gets it too');
  }
});

test('fix 4: the case against is always there, and always something a model really said', async (t) => {
  const results = [seat('Claude', { case_against: 'None' }), seat('Codex', { case_against: 'Nobody has asked for this yet.' })];
  const good = await review(t, { results, judge: (s) => ({ do_first: 'x', case_against: { reviewer: labelOf(s, 'Nobody has asked'), point: 'No user has asked for it.' } }) });
  assert.deepEqual(good.saved.decisionBrief.caseAgainst, { reviewer: 'Codex', point: 'No user has asked for it.' });
  assert.match(good.saved.card, /What could be wrong, says Codex:\*\* No user has asked for it\./);

  const invented = await review(t, { results, judge: (s) => ({ do_first: 'x', case_against: { reviewer: labelOf(s, 'Claude says'), point: 'Made up.' } }) });
  assert.deepEqual(invented.saved.decisionBrief.caseAgainst, { reviewer: 'Codex', point: 'Nobody has asked for this yet.' });

  const dropped = await review(t, { results, judge: () => ({ do_first: 'x' }) });
  assert.equal(dropped.saved.decisionBrief.caseAgainst.reviewer, 'Codex', 'the comparing model cannot drop it');

  const none = await review(t, { results: [seat('Claude', {}), seat('Codex', {})], judge: () => ({ do_first: 'x' }) });
  assert.equal(none.saved.decisionBrief.caseAgainst, null);
  assert.match(none.saved.card, /What could be wrong:\*\* no member named anything/);
});

test('malformed model answers never break a review', async (t) => {
  const { saved } = await review(t, {
    results: [seat('Claude', { bugs_or_risks: ['just text', null, { issue: 'Real one here', quote: 42 }], case_against: ['x'] }), seat('Codex', { bugs_or_risks: 'none' })],
    judge: () => ({ do_first: 'x', case_against: 'words', only_one: [{ reviewer: 'Reviewer A', point: 'p', refs: 'A1' }] }),
  });
  assert.equal(saved.decisionBrief.comparison, 'compared');
  assert.equal(saved.synthesis.only_one[0].checkNote, 'Not checked');
  assert.deepEqual(Object.keys(shuffleWithLabels([seat('Claude', { bugs_or_risks: [{ issue: 'a' }] })]).refs), ['A1']);
});

test('the panel script parses and runs the same cost estimate as the server', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  const src = script.slice(script.indexOf('function estimateAskCost('), script.indexOf('function askCostLabel('));
  const args = { seats: [{ provider: 'claude', model: 'anthropic/claude-sonnet-5.6' }], packetTokens: 900, pricing: currentPricing() };
  assert.equal(runInNewContext(`(${src.trim()})`, {})(args).label, estimateAskCost(args).label);
  assert.ok(html.includes('id="sidesPanel"') && html.includes('id="briefAgainst"'));
});

test('what was sent is described in plain words, and today\'s total refreshes after a review', () => {
  const badge = (manifest) => renderDecisionBrief({ runId: 'r', results: [], synthesis: {}, manifest }).provenanceBadge;
  assert.equal(badge({ includedFiles: ['a.mjs'], diffMode: 'head', diffHunks: 2 }), 'Reviewers were sent 1 file and 2 code changes');
  assert.equal(badge({ includedFiles: [], diffMode: 'head', diffHunks: 1 }), 'Reviewers were sent 1 code change');
  assert.match(renderInteractiveFlightCard(), /if \(payload\.usage\) state\.usage = payload\.usage/, 'the member cards refresh too');
  assert.match(renderInteractiveFlightCard(), /state\.usageOneLiner = payload\.usageOneLiner;[^}]*wordSpending\(\);/);
});

const high = (issue, quote = '') => ({ location: 'src/pay.mjs', severity: 'high', issue, quote });
const refOf = (seen, text) => seen.flatMap((x) => x.review.bugs_or_risks || []).find((b) => b.issue.includes(text)).ref;

test('repeats: a serious finding two models share is listed once, under both names, and leads the watch-outs', async (t) => {
  const { saved } = await review(t, {
    results: [
      seat('Claude', { bugs_or_risks: [high('No idempotency key, so a timeout can cause duplicate charges', 'sendCharge(card, amount);')] }),
      seat('Gemini', { bugs_or_risks: [high('Duplicate charges happen when the gateway has a timeout', 'sendCharge(card, amount);')] }),
    ],
    judge: (s) => ({
      do_first: 'x',
      agree: [
        ...['One', 'Two', 'Three', 'Four'].map((n) => ({ point: `${n} small thing`, reviewers: s.map((r) => r.label) })),
        { point: 'A timeout can lead to duplicate charges', reviewers: s.map((r) => r.label), refs: [refOf(s, 'No idempotency'), refOf(s, 'gateway')] },
      ],
      only_one: [{ reviewer: labelOf(s, 'gateway'), severity: 'low', point: 'Log the error' }],
    }),
  });
  assert.deepEqual(saved.synthesis.only_one.map((o) => o.point), ['Log the error'], 'nothing is put back as a repeat');
  assert.deepEqual(saved.synthesis.agree[4].covers, ['F-01', 'F-02']);
  assert.match(saved.card, /- A timeout can lead to duplicate charges \(.*\) \*\(serious\)\*/, 'shown even though it is fifth');
  const [first] = saved.decisionBrief.topRisks;
  assert.deepEqual([first.point, [...first.reviewers].sort(), first.severity], ['A timeout can lead to duplicate charges', ['Claude', 'Gemini'], 'high']);
});

test('repeats: a serious finding is put back whenever the comparison does not really cover it', async (t) => {
  const issue = 'Card numbers are written to the public log';
  const cases = {
    'points at it but says something else': (s) => ({ agree: [{ point: 'Retries need care', reviewers: s.map((r) => r.label), refs: [refOf(s, 'Card numbers')] }] }),
    'credits only the other model': (s) => ({ only_one: [{ reviewer: labelOf(s, 'Codex says so'), point: 'Card numbers are written to a public log', refs: [refOf(s, 'Card numbers')] }] }),
    'invents the number F-01 for something else': (s) => ({ only_one: [{ id: 'F-01', reviewer: labelOf(s, 'Card numbers'), severity: 'low', point: 'Rename a variable' }] }),
    'leaves it out': () => ({}),
  };
  for (const [name, answer] of Object.entries(cases)) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(issue)] }), seat('Codex', {})], judge: (s) => ({ do_first: 'x', ...answer(s) }) });
    const back = saved.synthesis.only_one.filter((o) => o.reviewer === 'Claude' && o.point.includes(issue));
    assert.equal(back.length, 1, name);
    assert.equal(back[0].id, 'F-01', name);
    assert.ok(saved.decisionBrief.topRisks.some((r) => r.point.includes(issue)), name);
  }
});

// Word for word from a real answer, where "only one member saw" stood above what all three had said
const TIRED = { Claude: 'Too many prompts train people to approve everything, so human control becomes a formality.', Codex: 'Frequent approval requests train people to accept recommendations without thinking.', Gemini: 'Over-prompting causes approval fatigue and turns human oversight into reflexive rubber-stamping.' };
const tired = () => Object.entries(TIRED).map(([name, issue]) => seat(name, { bugs_or_risks: [{ ...high(issue), location: 'prompts', severity: name === 'Codex' ? 'medium' : 'high' }] }));

test('repeats: a member who says the shared point in other words is recognized through what the others said', async (t) => {
  const { saved } = await review(t, { results: tired(), judge: (s) => ({
    do_first: 'x',
    agree: [{ point: 'Asking too often makes people click yes without thinking, so their control stops being real.', reviewers: s.map((r) => r.label), refs: Object.values(TIRED).map((issue) => refOf(s, issue)) }],
  }) });
  assert.deepEqual(saved.synthesis.only_one, []);
  assert.deepEqual([...saved.synthesis.agree[0].covers].sort(), ['F-01', 'F-02']);
  assert.equal(saved.decisionBrief.topRisks.length, 1);
});

test('repeats: a member\'s second serious finding is not taken for the first one', async (t) => {
  const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high('A timeout causes duplicate charges for customers'), high('Duplicate customers are deleted without a backup')] }), seat('Codex', {})], judge: (s) => ({
    do_first: 'x', agree: [{ point: 'A timeout can charge twice, causing trouble', reviewers: s.map((r) => r.label), refs: [refOf(s, 'A timeout'), refOf(s, 'without a backup')] }],
  }) });
  assert.deepEqual(saved.synthesis.agree[0].covers, ['F-01']);
  assert.deepEqual(saved.synthesis.only_one.map((o) => [o.id, o.putBack]), [['F-02', true]]);
});

test('lost warnings: two serious ones that open alike are two, however the comparison names one of them', async (t) => {
  const twice = 'The checkout page in src/checkout.mjs charges the card twice when Pay is pressed again.', log = 'The checkout page in src/checkout.mjs stores the full card number in the log.';
  const one = (s, point, ...of) => ({ reviewer: labelOf(s, 'charges the card'), severity: 'high', point, refs: of.map((text) => refOf(s, text)) });
  const ways = {
    'word for word': (s) => ({ only_one: [one(s, twice, 'charges the card')] }),
    'word for word, pointing at nothing': (s) => ({ only_one: [one(s, twice)] }),
    'pointing at both, saying one': (s) => ({ only_one: [one(s, twice, 'charges the card', 'full card number')] }),
    'pointing at both, in its own words': (s) => ({ only_one: [one(s, 'Pressing Pay again charges the card twice', 'charges the card', 'full card number')] }),
    'as something they agree on': (s) => ({ agree: [{ point: twice, reviewers: s.map((r) => r.label), refs: [refOf(s, 'charges the card')] }] }),
    'as the reason they differ': (s) => ({ only_one: [one(s, twice, 'charges the card')], conflicts: [{ topic: 'The checkout page in src/checkout.mjs', positions: s.map((r) => ({ reviewer: r.label, stance: twice })) }] }),
  };
  for (const [name, answer] of Object.entries(ways)) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(twice), high(log)] }), seat('Codex', {})], judge: (s) => ({ do_first: 'x', ...answer(s) }) });
    assert.deepEqual(saved.synthesis.only_one.filter((o) => o.putBack).map((o) => [o.id, o.reviewer, o.point.includes(log)]), [['F-02', 'Claude', true]], name);
    assert.ok(saved.card.includes(log), name + ', in the text for a chat');
    assert.ok(saved.decisionBrief.topRisks.some((r) => r.point.includes(log)), name + ', on the page');
  }
});

test('lost warnings: a number like F-01 in someone\'s own project hides nothing', async (t) => {
  const issue = 'Backups are never tested, so a restore can fail.';
  for (const said of ['Requirement F-01 (export to PDF) is met.', 'Invoice F-010 was paid.']) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(issue)] }), seat('Codex', {})], judge: (s) => ({ do_first: 'x', agree: [{ point: said, reviewers: s.map((r) => r.label) }] }) });
    assert.deepEqual(saved.synthesis.only_one.map((o) => [o.id, o.point.includes(issue)]), [['F-01', true]], said);
  }
});

test('lost warnings: what is there word for word is not listed twice, short or with other marks', async (t) => {
  for (const [issue, point] of [['No backups', 'No backups.'], ['Card numbers are written to the public log', 'Serious: card numbers are written to the public log!'], ['备份从未测试', '备份从未测试']]) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(issue)] }), seat('Codex', { verdict: 'Codex is fine with it' })], judge: (s) => ({ do_first: 'x', only_one: [{ reviewer: labelOf(s, issue), severity: 'high', point }] }) });
    assert.deepEqual(saved.synthesis.only_one.map((o) => [o.id, o.point]), [['F-01', point]], issue);
  }
});

test('lost warnings: a sign, a number or one small word can be the whole difference', async (t) => {
  const pairs = [
    ['Alert missing for price < 5', 'Alert missing for price > 5'], ['Exports fail when balance is -10 dollars', 'Exports fail when balance is +10 dollars'],
    ['Job fails for code A/B', 'Job fails for code A-B'], ['Sync fails for status == 2', 'Sync fails for status != 2'], ['Price < 5 sends no alert', 'Price > 5 sends no alert'],
    ['Saving fails when the switch is on', 'Saving fails when the switch is off'], ['The export stops after 100 rows of orders', 'The export stops after 100 rows'],
    ['The discount is applied to 5 million orders', 'The discount is applied to 5'], ['Sign in breaks for userId', 'Sign in breaks for userID'], ['Saving fails when the name is null', "Saving fails when the name is ''"],
    ['userId is missing from the invoice', 'userID is missing from the invoice'], ['The export fails when !ready is set', 'The export fails when ready is set'],
    ['Import fails when the value is "yes"', 'Import fails when the value is yes'], ['Export fails for getUser()', 'Export fails for getUsers()'],
    ['Unshared decisions remain invisible', 'Unshared decisions block the full screen of the editor'],
  ];
  for (const [one, other] of pairs) for (const both of [false, true]) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(one), high(other)] }), seat('Codex', {})], judge: (s) => ({
      do_first: 'x', only_one: [{ reviewer: labelOf(s, one), severity: 'high', point: one, refs: s.flatMap((x) => x.review.bugs_or_risks || []).slice(0, both ? 2 : 1).map((b) => b.ref) }] }) });
    assert.deepEqual(saved.synthesis.only_one.map((o) => o.point.replace('[src/pay.mjs] ', '')).sort(), [one, other].sort(), one + (both ? ', pointing at both' : ''));
    const found = [one, other].map((issue, i) => ({ id: 'F-0' + (i + 1), reviewer: 'Claude', issue }));
    assert.equal(reconcileVerificationReport({ requirements: [], independent_concerns: [{ reviewer: 'Claude', severity: 'high', concern: one }] }, [], found).independent_concerns.length, 2, one + ', after the work');
  }
});

test('lost warnings: one told in other words is not listed again only because another one is much like it', async (t) => {
  const told = 'The export includes the private notes of customers', other = 'The export includes the private notes of customers who left', apartFrom = 'The export includes the private notes of employees';
  for (const [second, both] of [[other, false], [other, true], [apartFrom, false], [apartFrom, true]]) {
    const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(told), high(second)] }), seat('Codex', {})], judge: (s) => ({
      do_first: 'x', only_one: [{ reviewer: labelOf(s, told), severity: 'high', point: 'Customers find their private notes in what is exported', refs: s.flatMap((x) => x.review.bugs_or_risks || []).slice(0, both ? 2 : 1).map((b) => b.ref) }] }) });
    assert.deepEqual(saved.synthesis.only_one.filter((o) => o.putBack).map((o) => o.point.replace(/^\[.*?\] /, '')), [second], second + both);
  }
});

test('lost warnings: a sentence that says the opposite does not cover it', async (t) => {
  const issue = 'the export includes private notes';
  const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(issue)] }), seat('Codex', {})], judge: (s) => ({ do_first: 'x', agree: [{ point: 'Nobody could show that the export includes private notes', reviewers: s.map((r) => r.label) }] }) });
  assert.equal(saved.synthesis.only_one.filter((o) => o.putBack).length, 1);
});

test('lost warnings: the check of finished work keeps both as well, and trusts no invented number', () => {
  const start = 'When a user signs out in one tab, ', high = ['the other tab keeps saving to the account.', 'unsent drafts are deleted without asking.'].map((end, i) => ({ id: 'F-0' + (i + 1), reviewer: 'Claude', issue: start + end, location: '' }));
  const said = (...independent_concerns) => reconcileVerificationReport({ requirements: [], independent_concerns }, [], high).independent_concerns;
  assert.deepEqual(said({ reviewer: 'Claude', severity: 'high', concern: high[0].issue }).map((c) => [c.id, c.concern]), high.map((h) => [h.id, h.issue]));
  const kept = said({ id: 'F-01', reviewer: 'Codex', severity: 'low', concern: 'Requirement F-02 needs a better name' });
  assert.deepEqual(kept.filter((c) => c.id).map((c) => [c.id, c.concern]), high.map((h) => [h.id, h.issue]));
  assert.equal(kept.length, 3);
});

test('what Council puts back by itself is never said to be seen by only one', async (t) => {
  const alone = 'Card numbers are written to the public log';
  const { saved, run } = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(alone)] }), seat('Codex', { bugs_or_risks: [high('Refunds can be sent twice')] })], judge: (s) => ({
    do_first: 'x',
    agree: [{ point: 'Private details leak', reviewers: s.map((r) => r.label), refs: [refOf(s, 'Card numbers')] }],
    only_one: [{ reviewer: labelOf(s, 'Refunds'), severity: 'high', point: 'Refunds can be sent twice', refs: [refOf(s, 'Refunds')] }],
  }) });
  const [back, own] = saved.synthesis.only_one;
  assert.ok(back.point.includes(alone) && back.putBack === true, 'it is not lost');
  assert.equal(own.putBack, undefined);
  assert.deepEqual(run.claimLedger.filter((c) => c.severity === 'high').map((c) => c.tag), ['put_back', 'minority_finding']);
  const [, inOwnWords, onlyOne] = saved.card.split(/\*\*Serious, in one member's words\*\*|\*\*Only one member saw this\*\*/);
  assert.match(inOwnWords, /Card numbers/);
  assert.match(onlyOne, /Refunds/);
  assert.doesNotMatch(onlyOne, /Card numbers/);

  const failed = await review(t, { results: [seat('Claude', { bugs_or_risks: [high(alone)] }), seat('Codex', {})] });
  assert.equal(failed.saved.synthesis.only_one[0].putBack, true, 'without a comparison nobody knows who else saw it');
  assert.doesNotMatch(failed.saved.card, /Only one member saw this/);
});

test('more than three serious findings are all shown on the short view', async (t) => {
  const issues = ['Alpha payments vanish', 'Bravo refunds repeat', 'Charlie orders cancel', 'Delta totals drift'];
  const { saved } = await review(t, { results: [seat('Claude', { bugs_or_risks: issues.map((i) => high(i)) }), seat('Codex', {})], judge: () => ({ do_first: 'x' }) });
  assert.equal(saved.decisionBrief.topRisks.length, 4);
  for (const i of issues) assert.equal(saved.card.split(i).length, 2, i + ' is on the card once');
});

test('fix 1: when the models agree, each one\'s answer is still at the top', async (t) => {
  const { saved } = await review(t, { results: [seat('Claude', { verdict: 'Keep it open' }), seat('Gemini', { verdict: 'Keep it open, with an alert' })], judge: () => ({ do_first: 'Check the timeout' }) });
  const els = {};
  const make = () => ({ children: [], className: '', textContent: '', classList: { toggle(c, on) { this[c] = on; } }, appendChild(c) { this.children.push(c); return c; }, set innerHTML(v) { this.children = []; } });
  const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  const src = script.slice(script.indexOf('function renderSides('), script.indexOf('function renderReviewView('));
  const render = runInNewContext(src + ';renderSides', { document: { getElementById: (id) => (els[id] ??= make()), createElement: make }, seatToneClass: () => '', standaloneCfg: null });
  const text = (n) => [n.textContent, ...n.children.map(text)].filter(Boolean).join(' | ');
  render({ decisionBrief: saved.decisionBrief });
  assert.equal(text(els.sidesPanel), 'What each one said | Claude | Keep it open | Gemini | Keep it open, with an alert');
  assert.equal(els.sidesPanel.classList.hidden, false);
});

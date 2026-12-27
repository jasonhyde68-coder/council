import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { appIcon, strandsSvg } from '../src/flow-page.mjs';
import { openingHtml } from '../src/opening.mjs';

const page = renderInteractiveFlightCard();
const between = (from, to) => { const at = page.indexOf(from); assert.ok(at > 0, from); return page.slice(at, page.indexOf(to, at)); };

test('the ring around a member shows the limit of its session, or that the money runs low', () => {
  const ring = (over) => {
    const seat = { left: null, needs: '', money: null, ...over };
    return runInNewContext(between('function flowRing(', 'const RING =') + between('function fuelTone(', '\n}') + '\n}; flowRing({})', {
      leftNow: () => ({ needs: seat.needs }), creditLeft: () => seat.money, planLeft: () => (seat.left === null && !seat.fresh ? null : { sessionOverLabel: seat.fresh }), workLimit: () => (seat.left === null ? null : { left: seat.left }),
    });
  };
  const same = (over, want) => assert.deepEqual(ring(over) && [...ring(over)], want);
  same({ left: 82 }, [82, '']);
  same({ left: 50 }, [50, 'warn']);
  same({ left: 29 }, [29, 'low']);
  same({ left: 60, needs: 'Sign in' }, [0, 'low']);
  same({ fresh: '8:50 PM' }, [100, '']);
  same({ money: { left: 9, low: 0 } }, [100, '']);
  same({ money: { left: 0.4, low: 1 } }, [100, 'warn']);
  same({ money: { left: 0, low: 3 } }, [0, 'low']);
  same({}, null);
});

test('a Gemini plan that is used through Antigravity is called Antigravity, and its models keep their names', () => {
  const own = (label) => runInNewContext(between('function ownName(', 'function formatChairLabels(') + '; ownName', { state: { providers: { gemini: { billingLabel: label } } }, String });
  const anti = own('Plan (Antigravity CLI)'), key = own('API key');
  assert.deepEqual(['Gemini', 'gemini', 'Gemini #2', 'Gemini 4 Neon', 'gemini-4-neon', 'Claude', undefined].map((n) => anti(n)), ['Antigravity', 'Antigravity', 'Antigravity #2', 'Gemini 4 Neon', 'gemini-4-neon', 'Claude', '']);
  assert.equal(key('Gemini'), 'Gemini');
});

test('the opening screen, the header and the icon have the same three strands, and the motto word for word', () => {
  const lines = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, ' '));
  const icon = lines(appIcon());
  assert.equal(new Set(icon).size, 3);
  for (const line of icon) assert.ok(lines(strandsSvg()).includes(line), line);
  assert.ok(openingHtml().includes(strandsSvg()));
  for (const html of [openingHtml(), page]) assert.ok(html.includes('One invocation. Multiple minds. One direction.'));
  assert.match(openingHtml(), /#opening p\{[^}]*font:italic/);
});

test('Details of an answer: files, evidence, exact models, time and cost, and nothing that is not known', () => {
  const lines = runInNewContext(between('function detailLines(', 'function drawDetails(') + '; detailLines', { state: { branch: 'main', repoPath: '/shop' }, ownName: (n) => n, String });
  const full = Object.fromEntries(lines({ runId: 'r1', manifest: { includedFiles: ['a.mjs'], designGuide: true }, conflicts: [{ topic: 'Which currency' }], integrityNotes: ['Read-only'],
    rawSeats: [{ provider: 'Claude', model: 'claude-cli:claude-opus-5-6', durationMs: 1500, parsed: { bugs_or_risks: [{ location: 'a.mjs:3', issue: 'Rounds down', severity: 'high' }] } }] }));
  assert.deepEqual({ ...full.Found[0] }, { where: 'a.mjs:3', what: 'Rounds down · high risk', by: 'Claude' });
  assert.deepEqual([full.Models[0].where, full.Models[0].what, full.Cost[0].what, full['Disagreed on'][0].what], ['claude-cli:claude-opus-5-6', '1.5 s', 'Covered by your plans', 'Which currency']);
  const bare = lines({ rawSeats: [] }).map(([name]) => name);
  assert.deepEqual([...bare], ['Cost', 'Folder']);
});

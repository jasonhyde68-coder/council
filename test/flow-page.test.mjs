import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import fs from 'node:fs';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';
import { FLOW_CSS, FLOW_JS, appIcon, strandsSvg } from '../src/flow-page.mjs';
import { openingHtml } from '../src/opening.mjs';

const page = renderInteractiveFlightCard();
const between = (from, to) => { const at = page.indexOf(from); assert.ok(at > 0, from); return page.slice(at, page.indexOf(to, at)); };

test('the ring around a member shows the limit of its session, or that the money runs low', () => {
  const ring = (over) => {
    const seat = { left: null, needs: '', money: null, ...over };
    return runInNewContext(between('function flowRing(', 'const RING =') + between('function fuelTone(', '\n}') + '\n}; flowRing({})', {
      leftNow: () => ({ needs: seat.needs, signIn: seat.signIn }), creditLeft: () => seat.money, planLeft: () => (seat.left === null && !seat.fresh ? null : { sessionOverLabel: seat.fresh }), workLimit: () => (seat.left === null ? null : { left: seat.left }),
    });
  };
  const same = (over, want) => assert.deepEqual(ring(over) && [...ring(over)], want);
  same({ left: 82 }, [82, '']);
  same({ left: 50 }, [50, 'warn']);
  same({ left: 29 }, [29, 'low']);
  same({ left: 60, needs: 'Sign in' }, [0, 'low']);
  same({ left: 60, needs: 'Sign in', signIn: true }, [100, 'do']);
  same({ fresh: '8:50 PM' }, null); // a new session nobody has looked at is not a full one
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
  assert.ok(openingHtml().includes(strandsSvg(false)) && openingHtml().includes('<span class="light">'), 'its light is drawn apart, so it keeps moving while the page starts');
  for (const html of [openingHtml(), page]) assert.ok(html.includes('One invocation. Multiple minds. One direction.'));
  assert.match(openingHtml(), /#opening p\{[^}]*font:italic/);
});

test('Details of an answer: files, evidence, exact models, time and cost, and nothing that is not known', () => {
  const lines = runInNewContext(between('function detailLines(', 'function drawDetails(') + '; detailLines', { state: { branch: 'main', repoPath: '/shop' }, ownName: (n) => n, String });
  const full = Object.fromEntries(lines({ runId: 'r1', manifest: { includedFiles: ['a.mjs'], designGuide: true }, conflicts: [{ topic: 'Which currency' }], integrityNotes: ['Read-only'],
    rawSeats: [{ provider: 'Claude', model: 'claude-cli:claude-opus-5-6', durationMs: 1500, parsed: { bugs_or_risks: [{ location: 'a.mjs:3', issue: 'Rounds down', severity: 'high' }] } }] }));
  assert.deepEqual({ ...full.Found[0] }, { where: 'a.mjs:3', what: 'Rounds down · high risk', by: 'Claude' });
  assert.deepEqual([full.Models[0].where, full.Models[0].what, full.Cost[0].what, full['Disagreed on'][0].what], ['claude-cli:claude-opus-5-6', '1.5 s', 'Covered by your plans', 'Which currency']);
  const sent = Object.fromEntries(lines({ manifest: { estimatedTokens: 16419 }, rawSeats: [{ model: 'codex-cli' }, { model: 'codex-cli' }] })).Cost;
  assert.deepEqual([...sent].map((c) => c.what), ['Covered by your plans', 'About 16,419 tokens of question and files to each of 2 members'], 'what this question took along, next to a plan that others use too');
  const bare = lines({ rawSeats: [] }).map(([name]) => name);
  assert.deepEqual([...bare], ['Cost', 'Folder']);
});

test('the panel asks its editor for one calm height, and for more only when there is something to read', () => {
  const asks = (over) => runInNewContext(between('function panelHeight(', '/** An answer in the panel') + '; panelHeight()', { innerWidth: 420, state: { view: 'start', details: false }, flow: { mode: 'ask' }, flowEl: () => null, shortNow: () => false, SHORT_PX: 268, document: { querySelector: () => null }, ...over });
  assert.equal(asks({ shortNow: () => true }), 268, 'an editor that shows only the top gets a page that fits there');
  assert.equal(asks({ shortNow: () => true, document: { querySelector: () => ({}) } }), 620, 'an open window or menu still gets its room');
  for (const mode of ['ask', 'work', 'answer']) assert.equal(asks({ flow: { mode } }), 620);
  assert.equal(asks({ flow: { mode: 'answer' }, innerWidth: 900 }), 520);
  for (const reads of [{ flow: { mode: 'behind' } }, { state: { view: 'review' } }, { flow: { mode: 'answer' }, state: { view: 'start', details: true } }, { flowEl: () => ({ open: true }) }]) assert.equal(asks(reads), 760);
  assert.doesNotMatch(between('function panelHeight(', '\n}'), /scrollHeight|innerHeight|clientHeight/, 'its own height would chase itself');
});

test('an answer that was asked for in the chat opens by itself, but never over what someone is doing', () => {
  const after = (over) => {
    const state = { view: 'start', objective: '', review: { runId: 'r2' }, repoName: 'shop', ...over };
    runInNewContext(between('function answerOnLines(', '/** The panel has no left menu') + '; answeredInChat()', { state, flow: { behind: 'r1' }, renderAll() {}, currentFolder: () => '/shop', Object });
    return [Boolean(state.tablePlayback), state.lateReview?.runId || ''];
  };
  assert.deepEqual(after({}), [true, '']);
  assert.deepEqual(after({ objective: 'My own question' }), [false, 'r2']);
  assert.deepEqual(after({ view: 'review' }), [false, 'r2']);
  assert.match(page, /if \(inEditor && ran && isIdle\(\) && !waiting\.size && state\.review && state\.review\.runId !== shown\) answeredInChat\(\)/, 'only an answer the panel saw being made, and not its own');
});

test('the panel has the same screen as the app, without what only the app can do', () => {
  const panel = renderMcpAppHtml();
  assert.ok(panel.includes(strandsSvg()));
  assert.match(panel, /<title>Council<\/title>|<title>Council/);
  assert.match(page, /byHand \? \['Copy', copy, 'primary'\]/, 'an editor that takes no messages still has a next step');
  assert.match(page, /cb\(\{ ok: !msg\.error, result: msg\.result, cause: msg\.error \}\)/, 'an error of the editor is never put on the screen as it is');
  const server = fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8');
  assert.match(server, /"Set up my Council"/);
  assert.doesNotMatch(server, /Establish my table/, 'an AI only names a button that is there');
  assert.ok(page.includes("'Set up my Council'"));
});

test('in an editor where no AI can answer yet, there is one button, and it leads to the window that sets it up', async () => {
  const run = (providers, ok = true) => {
    const state = { providers }, did = [];
    const api = runInNewContext(between('const nobodyYet = ', '/** The panel has no left menu') + '; ({ nobodyYet, panelSetUp, openSetUp })', { state, Object, renderAll() {}, chooseChair: (i) => did.push('member ' + i), callMcpTool: async (name) => { did.push(name); return { ok }; } });
    return { ...api, did };
  };
  const none = { ready: false, cliAvailable: false, apiAvailable: false };
  assert.equal(run({}).nobodyYet(), false, 'not known yet is not the same as nobody');
  assert.equal(run({ claude: none, codex: none }).nobodyYet(), true);
  for (const one of [{ ready: true }, { cliAvailable: true }, { cooldownUntil: '9 PM' }]) assert.equal(run({ claude: none, codex: { ...none, ...one } }).nobodyYet(), false);
  const first = run({ claude: none });
  assert.deepEqual([...first.panelSetUp()[2]].map((b) => b[0]), ['Set up my Council']);
  await first.openSetUp();
  assert.deepEqual(first.did, ['council_open_table']);
  assert.equal(first.panelSetUp()[0], 'Go on in the window that just opened');
  const far = run({ claude: none }, false);
  await far.openSetUp();
  assert.deepEqual(far.did, ['council_open_table', 'member 0'], 'where no window can open, it is done here');
});

test('the icon for a Windows shortcut has every size, and the largest is the icon of the app', () => {
  const file = (name) => fs.readFileSync(new URL('../desktop/assets/' + name, import.meta.url));
  const ico = file('icon.ico'), png = file('icon.png'), count = ico.readUInt16LE(4);
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2)], [0, 1]);
  const all = Array.from({ length: count }, (_, i) => { const at = 6 + 16 * i; return { size: ico[at] || 256, bytes: ico.subarray(ico.readUInt32LE(at + 12), ico.readUInt32LE(at + 12) + ico.readUInt32LE(at + 8)) }; });
  assert.deepEqual(all.map((p) => p.size), [16, 20, 24, 32, 40, 48, 64, 256]);
  for (const { size, bytes } of all.slice(0, -1)) assert.deepEqual([bytes.readUInt32LE(0), bytes.readInt32LE(4), bytes.readInt32LE(8), bytes.length], [40, size, size * 2, 40 + size * size * 4 + Math.ceil(size / 32) * 4 * size]);
  assert.ok(all.at(-1).bytes.equals(png));
});

test('the Lead has the middle strand with any number of members, and the free place never pushes it away', () => {
  const rows = runInNewContext(between('function seatRows(', 'function drawFlowSeats(') + '; seatRows', { Math });
  const seen = (seats, free) => { const { at, rows: n } = rows(seats, free), row = Array(n).fill('-'); at.forEach((r, i) => { assert.equal(row[r - 1], '-'); row[r - 1] = i >= seats ? '+' : String(i); }); return row.join(''); };
  for (let seats = 1; seats <= 7; seats++) for (const free of seats < 7 ? [0, 1] : [0]) { const row = seen(seats, free); assert.equal(row[(row.length - 1) / 2], '0', row); }
  assert.deepEqual([seen(1, 0), seen(1, 1), seen(3, 0), seen(4, 1), seen(4, 0), seen(7, 0)], ['0', '-0+', '102', '3102+', '3102-', '5310246']);
  assert.equal(seen(0, 3), '+++', 'a first visit, before anyone sits there');
  const sides = runInNewContext(between('const freeSides =', 'function drawFlowSeats(') + '; freeSides', {});
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => seen(n, sides(n))), ['+0+', '10+', '+102+', '3102+', '+31024+', '531024+', '5310246'], 'as many left as right');
});

test('the words of one member hang on its own thread, also when it disagrees, and words of several on all of theirs', () => {
  const classes = () => { const on = new Set(); return { on, toggle: (name, yes) => (yes ? on.add(name) : on.delete(name)), contains: (name) => on.has(name) }; };
  const styled = (own) => { const set = { '--own': own }; return { set, setProperty: (name, value) => { set[name] = value; }, getPropertyValue: (name) => set[name] }; };
  const place = (top, bottom) => ({ left: 100, right: 500, top, bottom });
  const box = (top, bottom, by) => ({ isConnected: true, offsetParent: {}, dataset: by === undefined ? {} : { by }, closest: () => null, getBoundingClientRect: () => place(top, bottom) });
  const light = ({ mode = 'behind', reads = -1, pick = -1, said = null }) => {
    const threads = ['red', 'green', 'blue'].map((own) => ({ classList: classes(), style: styled(own) })), svg = { classList: classes(), style: styled(), querySelectorAll: () => threads };
    let hold = '';
    const parts = { flowLines: svg, flowPane: box(50, 350), flowStage: box(0, 400), flow: { classList: classes() }, flowEnd: { getAttribute: (name) => (name === 'cx' ? '90' : '200') }, flowHold: { setAttribute: (_, d) => { hold = d; } } };
    runInNewContext(between('function holdPath(', 'function drawFlow()') + '; lightThread()', {
      Math, Number, lightPath: () => {}, tookPart: () => [], flow: { mode, pick, said }, flowEl: (id) => parts[id],
      document: { querySelectorAll: () => threads.map((_, i) => ({ getAttribute: () => String(i === reads) })) },
    });
    const which = (name) => threads.flatMap((g, i) => (g.classList.on.has(name) ? i : []));
    return { lit: which('lit'), says: which('says'), color: svg.style.set['--says'], hold };
  };
  assert.deepEqual(light({ reads: 2 }), { lit: [2], says: [2], color: 'blue', hold: 'M90 50V350' });
  const row = light({ said: box(300, 340, '0') });
  assert.deepEqual([row.lit, row.says, row.color], [[0], [0], 'red']);
  assert.match(row.hold, /^M90 200C.+ 90 320M90 300V340$/, 'it bends on to a line further down');
  assert.deepEqual([light({ said: box(180, 220, '0,2') }).says, light({ said: box(180, 220, '0,2') }).color], [[0, 2], 'var(--ink)']);
  assert.deepEqual(light({ pick: 1 }).says, [], 'pointing at a member opens no words');
  assert.deepEqual(light({ pick: 1 }).lit, [1]);
  assert.deepEqual(light({}).lit, [], 'words of everyone keep all threads');
});

test('what somebody asked stands above its answer whole, and only a very long one scrolls there', () => {
  const css = FLOW_CSS.slice(FLOW_CSS.indexOf('#flowTop .asked{'), FLOW_CSS.indexOf('#flowTop .asked button{'));
  assert.match(css, /max-height:min\(127px,20dvh\)/);
  assert.doesNotMatch(css, /line-clamp|ellipsis/);
  assert.match(FLOW_JS.slice(FLOW_JS.indexOf('function askedLine('), FLOW_JS.indexOf('const SURE_TONE')), /scrollArea\(line\)/);
});

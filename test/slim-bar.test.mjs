import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { FOLDER_SPOT_JS } from '../src/folder-spot.mjs';
import { LEAD_JS } from '../src/lead-page.mjs';
import { SLIM_BAR_CSS, SLIM_BAR_JS } from '../src/slim-bar.mjs';

const part = (source, from, to) => { const at = source.indexOf(from); assert.ok(at >= 0, from); return source.slice(at, source.indexOf(to, at) + to.length); };

/** Who gets the question, with the smallest page that can hold it. */
function bar({ stored = '', mode = 'ask', everyone = false, tall = true } = {}) {
  const kept = { council_ask_to: stored }, on = new Set(tall ? ['tall'] : []), nodes = {};
  const node = (id) => nodes[id] ||= { id, dataset: {}, said: {}, setAttribute(k, v) { this.said[k] = v; }, classList: { toggle: () => {} }, querySelector: () => node('count'), focus() {}, before() {}, after() {} };
  node('flow').classList = { contains: (c) => on.has(c), toggle: (c, yes) => (yes ? on.add(c) : on.delete(c)) };
  const page = { state: { objective: '', askMode: 'review', chat: null, left: { waiting: [{}, {}] } }, flow: { mode }, standaloneCfg: {}, everyone };
  Object.assign(page, { localStorage: { getItem: (k) => kept[k], setItem: (k, v) => { kept[k] = v; } }, document: { querySelector: () => null }, flowEl: node, isBroughtIn: () => false, leadNow: () => ({ name: 'Claude' }), forTheCouncil: () => page.everyone, inChat: () => page.flow.mode === 'chat', whoIsAsked: () => [1, 2, 3], boxHint: () => 'wide', setAskMode: (m) => { page.state.askMode = m; } });
  page.drawFlow = () => page.drawSlimBar();
  runInNewContext(part(LEAD_JS, 'const workNeeds =', '\n') + part(LEAD_JS, 'const needsWords =', '\n') + SLIM_BAR_JS + ';Object.assign(globalThis,{drawSlimBar,pickAskTo,askTo})', page);
  page.drawSlimBar();
  return { page, node, kept, hint: () => node('northStar').placeholder };
}

test('one bar sends to whoever is picked, and says who that is before anything is sent', () => {
  const b = bar();
  assert.deepEqual([b.page.askTo(), b.hint(), b.node('flow').dataset.to], ['lead', 'Ask Claude…', 'lead'], 'the Lead is where every day starts');
  b.page.pickAskTo('council');
  assert.deepEqual([b.page.askTo(), b.hint(), b.kept.council_ask_to], ['council', 'Ask all 3…', '']);
  assert.deepEqual([b.node('tabLead').said['aria-pressed'], b.node('tabCouncil').said['aria-pressed'], b.node('count').textContent], ['false', 'true', 2]);
  b.page.flow.mode = 'work';
  b.page.drawSlimBar();
  b.page.flow.mode = 'ask';
  b.page.drawSlimBar();
  assert.equal(b.page.askTo(), 'lead', 'the next question starts with the Lead again');
  assert.equal(bar({ stored: 'council' }).page.askTo(), 'lead', 'also for who picked everyone before this changed');
  assert.match(SLIM_BAR_CSS, /\[data-to="lead"\] #copyPrompt,#flow\.slim\[data-to="council"\] #askLeadBtn\{display:none!important\}/);
});

test('a talk starts with the Lead, whoever was asked last, and what is picked in it is not kept', () => {
  const b = bar({ stored: 'council' });
  b.page.flow.mode = 'chat';
  b.page.drawSlimBar();
  assert.deepEqual([b.page.askTo(), b.hint()], ['lead', 'Reply to Claude…']);
  b.page.pickAskTo('council');
  assert.equal(b.page.askTo(), 'council', 'they can still ask everyone from there');
  b.page.flow.mode = 'ask';
  b.page.drawSlimBar();
  assert.equal(b.page.askTo(), 'lead');
});

test('a follow-up for everyone goes to everyone, until someone picks the Lead for it', () => {
  const b = bar({ everyone: true });
  assert.equal(b.page.askTo(), 'council');
  b.page.pickAskTo('lead');
  assert.equal(b.page.askTo(), 'lead');
  b.page.state.parentRunId = 'another';
  assert.equal(b.page.askTo(), 'council');
});

test('a wide window keeps its own box', () => {
  const b = bar({ tall: false });
  assert.deepEqual([b.node('flow').classList.contains('slim'), b.node('flow').dataset.to, b.hint()], [false, '', 'wide']);
});

test('Enter sends on a computer, makes a new line on a phone, and never asks everyone from an empty box', () => {
  const body = part(LEAD_JS, "byId('northStar').addEventListener('keydown', ", '\n  });').replace("byId('northStar').addEventListener('keydown', ", 'press = ').replace(/\);$/, ';');
  const press = (over) => {
    const went = [], page = { state: { objective: 'Prices?', askMode: 'review' }, onGlass: () => false, slimNow: () => true, askTo: () => 'lead', forTheCouncil: () => false, askLead: () => went.push('lead'), byId: (id) => ({ disabled: false, click: () => went.push(id) }), press: null, ...over };
    runInNewContext(body, page);
    page.press({ key: 'Enter', preventDefault: () => went.push('stopped') });
    return went;
  };
  assert.deepEqual(press({}), ['stopped', 'lead']);
  assert.deepEqual(press({ askTo: () => 'council' }), ['stopped', 'copyPrompt']);
  assert.deepEqual(press({ askTo: () => 'council', state: { objective: ' ', askMode: 'review' } }), ['stopped']);
  assert.deepEqual(press({ onGlass: () => true }), []);
});

test('the list at the folder: check it, what waits, another one, and what was saved last', () => {
  const list = (state, git = null, opens = false) => {
    const rows = [], row = (name, more, go) => ({ name, more, go });
    const page = { state: { knownWorkspaces: [], ...state }, folderGit: git, rows, isIdle: () => true, folderOpens: () => opens, currentFolder: () => 'shop', folderKey: (p) => p, canAddFolder: () => true, addFolder() {}, folderAbove: () => '', attachFolder() {}, checkProject: () => rows.push('checked'), folderRow: row, listHead: (words) => ({ name: '# ' + words }), waitingRow: (w) => ({ name: w.step }), landedRow: (v) => ({ name: v.hash }), fileWord: (n) => n + ' files', placeList() {},
      el: (tag, look, words = '') => ({ name: words || look, append() {} }), folderList: { setAttribute() {}, replaceChildren: (...all) => { page.shown = all; } } };
    runInNewContext(part(FOLDER_SPOT_JS, 'function savedRows(g) {', '\n}') + part(FOLDER_SPOT_JS, 'const canCheck = ', '\n}') + ';drawFolderList()', page);
    return page;
  };
  const known = ['shop', 'a', 'b', 'c', 'd', 'e'].map((path) => ({ path, name: path }));
  const full = list({ scope: 'repo', files: 4, knownWorkspaces: known }, { git: true, branch: 'main', hash: '5d3f1b1', waiting: [{ step: 'Prices in euros' }], landed: [{ hash: '5d3f1b1' }] });
  assert.deepEqual(full.shown.map((r) => r.name), ['Check my project', '# Waits for your yes', 'Prices in euros', '# Another folder', 'Choose a folder', 'a', 'b', 'c', 'd', 'All 5 folders', 'No folder', '# Saved versions', 'git-line', '5d3f1b1'], 'this folder is not offered as another one');
  full.shown[0].go();
  assert.deepEqual(full.rows, ['checked']);
  const loading = list({ scope: 'repo' }, null, true);
  assert.deepEqual([loading.shown[0].name, loading.shown[0].more], ['Check my project', 'Once its files have been looked at']);
  loading.shown[0].go();
  assert.deepEqual(loading.rows, [], 'not before Council knows what is in it');
  assert.deepEqual(list({ scope: 'general' }).shown.map((r) => r.name), ['Choose a folder'], 'a part with nothing in it is not there');
});

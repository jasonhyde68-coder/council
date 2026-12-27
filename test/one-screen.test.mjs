import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';

const html = renderInteractiveFlightCard();
const script = html.split('<script>')[1].split('</script>')[0];
const between = (from, to) => script.slice(script.indexOf(from), script.indexOf(to));

test('what is longer than its space scrolls: it opens on the newest part, keeps the place, and shows when there is more', () => {
  const el = { clientHeight: 300, scrollHeight: 900, scrollTop: 0, on: {}, dataset: {}, classList: { add() {} }, addEventListener(what, go) { this.on[what] = go; }, getBoundingClientRect: () => ({ top: 100 }) };
  const at = { key: 'one', start: null };
  const { fitScroll, scrollAreas, scrollArea } = runInNewContext(`${between('const scrollAreas = []', '/** Trims the Ask screen')}; ({ fitScroll, scrollAreas, scrollArea })`, { appLook: true });
  scrollArea(el, () => at.key, () => at.start);
  const look = () => { fitScroll(scrollAreas[0]); return [el.scrollTop, el.dataset.more]; };
  assert.deepEqual(look(), [0, 'below']);
  el.scrollTop = 600;
  el.on.scroll();
  assert.equal(el.dataset.more, 'above', 'nothing is below the end');
  el.scrollTop = 0; // what a browser does to a part that is moved
  assert.equal(look()[0], 600, 'drawing the screen again does not move the text someone reads');
  Object.assign(at, { key: 'two', start: { getClientRects: () => [1], getBoundingClientRect: () => ({ top: 40 }) } });
  assert.deepEqual(look(), [532, 'below'], 'a new answer comes up with its question on top');
  Object.assign(at, { key: 'three', start: null });
  el.scrollHeight = 300;
  assert.deepEqual(look(), [0, undefined]);
});

test('nothing in the window is cut into pages or needs a press to be read on', () => {
  assert.doesNotMatch(script, /Next page|Previous page|'Page ' \+/);
  assert.doesNotMatch(html, /class="pager|\.pager\b|column-fill/);
  assert.match(script, /expBtn\.classList\.toggle\('hidden', !isLong \|\| Boolean\(standaloneCfg\)\)/);
  assert.match(html, /\.one-screen \.scrolls\{overflow:hidden auto!important/);
  assert.match(html, /\.one-screen dialog\{max-height:calc\(100dvh - 24px\);overflow:hidden auto\}/, 'a pop-up that is too tall scrolls too');
});

test('a review only offers the parts it has', () => {
  const parts = (r, isDev, { text = '', missing = false, prompt = false } = {}) => runInNewContext(
    `${between('const REVIEW_PAGES =', 'let reviewPage =')}; REVIEW_PAGES.filter(([, , has]) => has(r, isDev)).map(([id]) => id).join()`,
    { r, isDev, document: { getElementById: (id) => ({ textContent: text, classList: { contains: () => (id === 'certaintyWhyBox' ? !missing : !prompt) } }) } },
  );
  assert.equal(parts({}, false), 'decision,about');
  assert.equal(parts({}, false, { missing: true }), 'decision,views,about', 'who did not answer is never lost');
  assert.equal(parts({ onlyOne: [{}], rawSeats: [{}] }, true, { text: 'x', prompt: true }), 'decision,prompt,views,findings,raw,about');
});

test('the app and the panel in a code editor are one page, and it only shows once it is set up', () => {
  assert.match(script, /if \(appLook\) \{\s+document\.body\.classList\.add\('one-screen'\)/);
  assert.match(script, /const appLook = Boolean\(standaloneCfg\) \|\| inEditor;/);
  assert.match(html, /body\[data-surface="companion"\]:not\(\.one-screen\)>\*\{visibility:hidden\}/, 'nothing old is seen first');
  for (const page of [html, renderMcpAppHtml()]) assert.doesNotMatch(page.match(/<body[^>]*>/)[0], /one-screen/);
  const css = html.split('/* ONE SCREEN')[1].split('</style>')[0].split('@media screen{')[1];
  const loose = css.split('\n').filter((l) => /^[.#a-z]/.test(l) && !/^(body)?\.one-screen/.test(l) && !/^(body)?\[data-surface="companion"\]/.test(l) && !/^(?:#flow|\.flow-|\.ring|\.strand|\.calm-mode #flow)/.test(l));
  for (const id of ['flow', 'flowStage']) assert.ok(renderMcpAppHtml().split('<script>')[0].includes(`id="${id}"`), 'the panel has the same main screen');
  assert.deepEqual(loose, [], 'every rule is tied to this page');
});

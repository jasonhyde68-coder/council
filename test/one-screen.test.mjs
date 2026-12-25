import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';

const html = renderInteractiveFlightCard();
const script = html.split('<script>')[1].split('</script>')[0];
const between = (from, to) => script.slice(script.indexOf(from), script.indexOf(to));

test('pages turn one whole page at a time and stop at both ends', () => {
  const area = { page: 0, pages: 3, el: { clientWidth: 640, scrollLeft: 0 }, label: {}, back: {}, next: {} };
  const turn = (by) => runInNewContext(`${between('function pageStep(', 'function countPages(')}; turnPage(area, by)`, {
    area, by, getComputedStyle: () => ({ paddingLeft: '20px', paddingRight: '20px', columnGap: '40px' }),
  });
  turn(-1);
  assert.deepEqual([area.el.scrollLeft, area.label.textContent, area.back.disabled, area.next.disabled], [0, 'Page 1 of 3', true, false]);
  turn(1);
  assert.equal(area.el.scrollLeft, 640);
  turn(5);
  assert.deepEqual([area.el.scrollLeft, area.label.textContent, area.next.disabled], [1280, 'Page 3 of 3', true]);
});

test('a review only offers the parts it has', () => {
  const parts = (r, isDev, { text = '', missing = false, prompt = false } = {}) => runInNewContext(
    `${between('const REVIEW_PAGES =', 'let reviewPage =')}; REVIEW_PAGES.filter(([, , has]) => has(r, isDev)).map(([id]) => id).join()`,
    { r, isDev, document: { getElementById: (id) => ({ textContent: text, classList: { contains: () => (id === 'certaintyWhyBox' ? !missing : !prompt) } }) } },
  );
  assert.equal(parts({}, false), 'decision');
  assert.equal(parts({}, false, { missing: true }), 'decision,views', 'who did not answer is never lost');
  assert.equal(parts({ onlyOne: [{}], rawSeats: [{}] }, true, { text: 'x', prompt: true }), 'decision,prompt,views,findings,raw,about');
});

test('the one-screen layout is for the app only, never the card inside a chat', () => {
  assert.match(script, /if \(standaloneCfg\) \{\s+document\.body\.classList\.add\('one-screen'\)/);
  for (const page of [html, renderMcpAppHtml()]) assert.doesNotMatch(page.match(/<body[^>]*>/)[0], /one-screen/);
  const css = html.split('/* ONE SCREEN')[1].split('</style>')[0].split('@media screen{')[1];
  const loose = css.split('\n').filter((l) => /^[.#a-z]/.test(l) && !/^(body)?\.one-screen|^\.(rail )?\.?pager|^\.rail \.pager/.test(l));
  assert.deepEqual(loose, [], 'every rule is tied to the app window');
});

import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../../src/card-ui.mjs';
import { PLAIN_WORDS } from '../../src/plain-words.mjs';

const page = renderInteractiveFlightCard();
const between = (from, to) => page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from)));

/** The page's own wording helpers, for tests that run one part of the page by itself. The view follows `state.detailLevel`. */
export function pageWords(state = {}) {
  return runInNewContext([
    between('const isGuided =', 'const fixedWords ='), between('function memberName(', '\n'), between('function howSure(', 'function renderGuidedGovernance('),
    '({ isGuided, say, sayModel, memberName, howSure })',
  ].join('\n'), { state, PLAIN_WORDS });
}

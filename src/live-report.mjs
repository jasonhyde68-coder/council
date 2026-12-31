/**
 * What a member is doing while it answers, from what its own app reports along the way. Nothing in here is a guess: a part of the
 * answer counts as begun once its first words are there, and a thought is one its app passed on.
 *
 * - Only the person sees it. No other member gets it, and it is not kept with the answer.
 * - What the answer comes to (the step and the reasons for it) is never told here. That stands there once a member is really done.
 * - An app that reports nothing leaves its member at "has your question".
 */
import { scanSecrets } from './hold-back.mjs';

/** The parts of an answer in which a member shows how it looks at the question, with the field that holds the words. */
const TOLD = { assumes: 'what', case_against: '', key_points: '', bugs_or_risks: 'issue' };
const PARTS = new Set([...Object.keys(TOLD), 'verdict', 'recommended_action', 'my_case', 'fine_touch', 'missing_context', 'confidence']);

/** Which part of a half-written answer the last word is in, and the words in it so far, one line for each finished piece. */
export function partNow(json) {
  const from = json.indexOf('{'), path = [];
  let part = '', words = [], text = null, escaped = false;
  for (let i = from; from >= 0 && i < json.length; i++) {
    const c = json[i], top = path.at(-1);
    if (text !== null) {
      if (escaped) { text += c === 'n' || c === 't' ? ' ' : c === 'u' ? '' : c; escaped = false; }
      else if (c === '\\') escaped = true;
      else if (c !== '"') text += c;
      else {
        if (top?.key === null) { top.key = text; if (path.length === 1) { part = text; words = []; } }
        else if (isTold(path, part)) words.push(text + '\n');
        text = null;
      }
    } else if (c === '"') text = '';
    else if (c === '{' || c === '[') path.push(c === '{' ? { key: null } : {});
    else if (c === '}' || c === ']') { path.pop(); if (!path.length) break; }
    else if (c === ',' && top && 'key' in top) top.key = null;
  }
  if (text && path.at(-1)?.key !== null && isTold(path, part)) words.push(text);
  return { part: PARTS.has(part) ? part : part && 'other', words: words.join('') };
}
const isTold = (path, part) => part in TOLD && (path.length < 3 ? !TOLD[part] || path.length === 1 : path.at(-1).key === TOLD[part]);

/** Some begin by telling themselves what Council asked of them. That is no thought about the question. */
const OWN_TASK = /blind technical Council|independent senior engineer/i;

/** The last finished sentence or title in it, short and without marks. */
export function lastThought(text) {
  const lines = String(text || '').replace(/[`*_#]+/g, '').match(/[^\n]+?(?:[.!?]+["')\]]*(?=\s)|\n)/g) || [];
  const said = lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => /\p{L}.*\p{L}/u.test(l) && !OWN_TASK.test(l)).at(-1) || '';
  const safe = scanSecrets(said, true).text;
  return safe.length <= 180 ? safe : safe.slice(0, 180).replace(/\s+\S*$/, '') + '\u2026';
}

/**
 * Takes in what an app reports, and passes on what is new, at most once in `every` milliseconds so it can be read.
 * `tell` gets { part, words, way }: `way` holds the last thoughts in the order they came.
 */
export function liveReport(tell, { every = 1500 } = {}) {
  let now = { part: '', words: '' }, answer = '', thought = '', way = [], told = '', at = 0, timer = null, over = false;
  const look = () => {
    if (over) return;
    timer = null;
    const next = now.part === 'answer' ? partNow(answer) : now.part === 'thinking' ? { part: 'thinking', words: thought } : now;
    const words = lastThought(next.words), key = next.part + '\n' + words;
    if (!next.part || key === told) return;
    told = key;
    at = Date.now();
    if (words && way.at(-1) !== words) way = [...way, words].slice(-12);
    tell({ part: next.part, words, way });
  };
  const soon = () => {
    if (over || timer) return;
    const wait = at + every - Date.now();
    if (wait <= 0) return look();
    timer = setTimeout(look, wait);
    timer.unref?.();
  };
  return {
    /** It has begun, looks at a file it was handed, or waits for its company to answer. */
    doing(part) { now = { part, words: '' }; soon(); },
    thinks(text, { fresh = false } = {}) { thought = fresh ? text : thought + text; now = { part: 'thinking' }; soon(); },
    writes(text, { fresh = false } = {}) { answer = fresh ? text : answer + text; now = { part: 'answer' }; soon(); },
    end() { over = true; clearTimeout(timer); },
  };
}

/** Each app says it in its own form. These take one line of it, and anything they do not know is passed over. */
export const READ_LINE = {
  claude(m, report) {
    if (m.parent_tool_use_id) return;
    if (m.type === 'system' && m.subtype === 'api_retry') return report.doing('retrying');
    const e = m.type === 'stream_event' ? m.event : null;
    if (e?.type === 'message_start') { report.writes('', { fresh: true }); report.doing('started'); }
    else if (e?.type === 'content_block_start' && e.content_block?.type === 'thinking') report.thinks('', { fresh: true });
    else if (e?.type === 'content_block_start' && e.content_block?.type === 'tool_use') report.doing('looking');
    else if (e?.delta?.type === 'thinking_delta') report.thinks(e.delta.thinking || '');
    else if (e?.delta?.type === 'text_delta') report.writes(e.delta.text || '');
  },
  codex(m, report) {
    const item = m.item;
    if (m.type === 'turn.started') report.doing('started');
    else if (item?.type === 'reasoning') report.thinks((item.text || '') + '\n', { fresh: true });
    else if (item?.type === 'command_execution') report.doing('looking');
    else if (item?.type === 'agent_message') report.writes(item.text || '', { fresh: true });
  },
  grok(m, report) {
    if (m.type === 'thought') report.thinks(m.data || '');
    else if (m.type === 'text') report.writes(m.data || '');
    else if (m.type === 'tool_call') report.doing('looking');
  },
  antigravity(m, report) {
    const s = m.event === 'step_update' ? m.step_update : null;
    if (s?.step_type === 'tool') report.doing('looking');
    else if (s?.step_type === 'agent_response') {
      if (s.text_delta) report.writes(s.text_delta);
      else if (s.thinking_delta) report.thinks(s.thinking_delta);
      else if (s.state === 'ACTIVE') report.doing('started');
    }
  },
};

/** For whatever starts an app: takes its lines, and never lets a strange one get in the way of the answer. */
export function readsAlong(app, report) {
  return report && ((line) => {
    try { READ_LINE[app](JSON.parse(line), report); } catch { /* not a report */ }
  });
}

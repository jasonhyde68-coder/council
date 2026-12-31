/**
 * How the next step was put together, so a person can check the one who did it.
 *
 * One AI reads all answers without names and writes the next step. It may drop a good idea because only one member had it, or
 * because it is small. It also says itself where each part came from. Nothing here takes its word for that: every line below is
 * held against what the members really wrote.
 */
import { scanSecrets } from './context.mjs';
import { apart, wordStems } from './synthesizer.mjs';

const nameOf = (r) => r?.seatLabel || r?.provider || '';
const plain = (text) => String(text || '').toLowerCase().replace(/\s+/g, ' ').replace(/[\s.,;:!]+$/, '').trim();
/** How much of these words is in the other ones, from 0 to 1. */
function shared(text, stems) {
  const own = [...wordStems(text)];
  return own.length ? own.filter((w) => stems.has(w)).length / own.length : 0;
}
/** Most of the step stands in what a member would do itself. Only good for a yes: the same step can be put in other words. */
export const sameStep = (step, own) => shared(step, wordStems(own)) >= 0.5;
const allWords = (parsed = {}) => [parsed.verdict, parsed.recommended_action, parsed.my_case, parsed.case_against, ...(parsed.key_points || []), ...(parsed.bugs_or_risks || []).flatMap((b) => [b?.location, b?.issue, b?.check])].filter(Boolean).join(' ');

/**
 * The parts of the next step, each with the members it came from. A part counts only when it stands in the step word for word, and a
 * member only when those words are in its own answer too: `by` is found there, `unsure` was named but not found.
 * Null when the comparing model did not say, as in answers from before this was asked.
 */
export function stepParts({ synthesis, results = [] }) {
  if (!Array.isArray(synthesis?.step_from)) return null;
  const step = plain(synthesis.do_first);
  const parts = synthesis.step_from
    .filter((p) => plain(p.part) && step.includes(plain(p.part)))
    .map((p) => {
      const named = results.filter((r) => p.reviewers.includes(nameOf(r)));
      const found = (r) => shared(p.part, wordStems(allWords(r.parsed))) >= 0.34;
      return { part: p.part.trim(), by: named.filter(found).map(nameOf), unsure: named.filter((r) => !found(r)).map(nameOf) };
    });
  if (!parts.length) return null;
  const traced = wordStems(parts.map((p) => p.part).join(' '));
  return { parts, whole: shared(synthesis.do_first, traced) >= 0.8 };
}

/**
 * What a member said that is nowhere in the outcome: not in the step, and not in what is agreed, disputed or seen by one.
 * Worked out from the words themselves. In doubt a point is listed, because a repeat is better than a loss.
 */
export function notUsed({ synthesis = {}, results = [], refs = {} }) {
  const items = [...(synthesis.agree || []), ...(synthesis.only_one || [])];
  const credited = new Set(items.flatMap((i) => i.refs || []).map((ref) => refs[ref]?.risk?.issue).filter(Boolean));
  const kept = [
    synthesis.do_first, synthesis.deliverable, synthesis.case_against?.point, ...items.map((i) => i.point),
    ...(synthesis.conflicts || []).flatMap((c) => [c.topic, ...(c.positions || []).map((p) => p.stance)]),
  ].filter(Boolean);
  // Two points can open alike and still be two. Then only what sets each apart is held against the other
  const tells = (said, text) => {
    const [mine, other] = [apart(text, said, true), apart(said, text, true)];
    return mine?.length && other?.length ? shared(mine.join(' '), wordStems(other.join(' '))) >= 0.5 : shared(text, wordStems(said)) >= 0.5;
  };
  return results.flatMap((r) => {
    const own = [];
    const add = (kind, point) => {
      const text = String(point || '').trim();
      if (!text || credited.has(point) || [...kept, ...own.map((o) => o.point)].some((said) => tells(said, text))) return;
      own.push({ reviewer: nameOf(r), kind, point: text });
    };
    add('step', r.parsed?.recommended_action);
    for (const b of r.parsed?.bugs_or_risks || []) add('risk', b?.issue);
    for (const point of r.parsed?.key_points || []) add('point', point);
    return own;
  });
}

const said = (text) => plain(text).replace(/[^\p{L}\p{N}./_-]+/gu, ' ').trim();
/**
 * What members needed to know and were not given, each with everyone who asked. Taken from their own answers and in their own words,
 * so the one who compares cannot lose a name or a question. Only the same words count as the same question.
 */
export function openQuestions(results = []) {
  const all = new Map();
  for (const r of results || []) {
    const list = r?.parsed?.missing_context;
    for (const item of Array.isArray(list) ? list : []) {
      const what = String(item || '').trim(), key = said(what);
      if (!key || /^(?:none|n\/a|null|nothing|empty)$/.test(key)) continue;
      const known = all.get(key) || { what, by: [] };
      if (!known.by.includes(nameOf(r))) known.by.push(nameOf(r));
      all.set(key, known);
    }
  }
  return [...all.values()].sort((a, b) => b.by.length - a.by.length);
}

/** The step the Lead had before the others were asked. Kept beside the answer, and never part of what members or the comparison get. */
export function heldStep(step) {
  const text = String((typeof step === 'string' ? step : step?.text) || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  return text ? { text: scanSecrets(text, true).text, by: String(step?.by || '').slice(0, 60) } : null;
}

/** Small ideas are not put to a vote: the one who compares never sees them, and everyone's is kept in its own words. */
export const touchesOf = (results = []) => results
  .map((r) => ({ reviewer: nameOf(r), point: String(r.parsed?.fine_touch || '').trim() }))
  .filter((t) => t.point && !/^(?:none|n\/?a|null|nothing|empty)\.?$/i.test(t.point));
/** What the one who compares gets of an answer: no small ideas, and no member's own plea, because the best writer is not always right. */
export function forComparing(parsed) {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const { fine_touch, my_case, ...rest } = parsed;
  return rest;
}

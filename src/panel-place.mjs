/**
 * An AI app draws the panel anew each time its chat is opened again, starting from what stood in it on the first day.
 * So the panel has a number of its own, and this remembers what it last showed.
 *
 * On this computer: which answer, and which question was on its way. Words nobody sent yet stay in memory only.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { getCouncilHome, readJsonSafe, writeJsonAtomic } from './workspace.mjs';

const MOST_KEPT = 60;
const unsent = new Map(); // panel → what stood in the box, and what it was going to be asked with
const going = new Set(); // panels whose question is with the members now
const file = () => path.join(getCouncilHome(), 'panels.json');
const load = () => readJsonSafe(file(), {}) ?? {};

export const newPanel = () => 'panel-' + crypto.randomUUID();

function save(id, place) {
  const rest = Object.entries(load()).filter(([k]) => k !== id).slice(0, MOST_KEPT - 1);
  writeJsonAtomic(file(), Object.fromEntries([[id, { ...place, at: new Date().toISOString() }], ...rest]));
}

/** What the panel shows now. While a question is on its way that says more than anything else could. */
export function keepPlace(id, { runId = '', typed = '', followUp = false, lens = null }) {
  if (going.has(id)) return;
  if (typed || followUp || lens) unsent.set(id, { typed, followUp, lens });
  else unsent.delete(id);
  const was = load()[id] || {};
  if ((was.runId || '') !== runId || (was.unanswered && was.unanswered !== typed)) save(id, { runId });
}

/** Holds the question from the moment it leaves until `done`, with the answer or without one. */
export function askedFrom(id, question, parent = '') {
  if (!id) return () => {};
  going.add(id);
  unsent.delete(id);
  save(id, { asking: question, runId: parent });
  return (runId = '') => {
    if (!going.delete(id)) return;
    save(id, runId ? { runId } : { unanswered: question, runId: parent });
  };
}

/** Where someone was. A question this program knows nothing of was cut off, by the app closing for one. */
export function placeOf(id) {
  const { runId = '', asking = '', unanswered = '' } = load()[id] || {};
  if (going.has(id)) return { going: true, runId: '' };
  const back = unanswered || asking, box = unsent.get(id) || (back ? { typed: back, followUp: Boolean(runId) } : {});
  return { going: false, runId, typed: '', followUp: false, lens: null, ...box, unanswered: Boolean(back) };
}

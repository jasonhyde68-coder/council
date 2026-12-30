import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scanSecrets } from './context.mjs';
import { OUR_LENSES } from './our-lenses.mjs';
import { getCouncilHome, writeJsonAtomic } from './workspace.mjs';

/** A lens is a way of looking at a question. Somebody picks it, it goes along with the question, and the question stays as it was written. */
const file = (home) => join(home, 'lenses.json');

function checked(text, max, what) {
  if (typeof text !== 'string' || !text.trim()) throw new Error(`Your lens needs ${what}.`);
  if (text.length > max) throw new Error(`That is too long. There is room for ${max} letters.`);
  if (scanSecrets(text).findings.length) throw new Error('This looks like it holds a secret, such as a password or key. Take it out and try again.');
  return text;
}

/** Only these fields are kept, so a lens can say how to look and nothing about access, models or cost. */
export function snapshotLens(lens) {
  if (!lens) return null;
  const { id, version, name } = lens;
  if (!Number.isSafeInteger(version) || version < 1) throw new Error('This lens has no version.');
  if (typeof id === 'string' && /^[a-z]+(-[a-z]+)+$/.test(id) && lens.text === undefined) {
    const part = (key) => checked(lens[key], 4000, 'its text');
    return Object.freeze({ id, version, form: String(lens.form || 'review'), name: checked(name, 80, 'a name'), everyone: part('everyone'), members: part('members'), combining: part('combining') });
  }
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('This lens is not known here.');
  return Object.freeze({ id, version, name: checked(name, 80, 'a name'), text: checked(lens.text, 4000, 'a few words on how to look') });
}

/** The lenses somebody wrote. */
export function listLenses(home = getCouncilHome()) {
  let text;
  try {
    text = readFileSync(file(home), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  try {
    return JSON.parse(text).lenses.map(snapshotLens);
  } catch {
    throw new Error('Your own lenses could not be read.');
  }
}

export function findLens(id, home) {
  if (!id) return null;
  const ours = OUR_LENSES.find((l) => l.id === id);
  if (ours) return snapshotLens(ours);
  const lens = listLenses(home).find((l) => l.id === id);
  if (!lens) throw new Error('This lens is gone. Choose another, or ask without one.');
  return lens;
}

/** The lens for one question. Whoever says nothing keeps the one from before, and one removed since then still counts where it was chosen. */
export function chosenLens({ said, id, before = [], home }) {
  const kept = before.filter(Boolean);
  if (!said) return snapshotLens(kept[0]);
  try {
    return findLens(id, home);
  } catch (err) {
    const same = kept.find((l) => l.id === id);
    if (same) return snapshotLens(same);
    throw err;
  }
}

export const lensesToPick = (home) => [...OUR_LENSES, ...listLenses(home).map((l) => ({ ...l, own: true }))];

/** A lens that asks one question at a time has nothing to say to a whole Council. */
export function forCouncil(lens) {
  if (lens?.form === 'lead-chat') throw new Error(`“${lens.name}” asks one question at a time, so it is for a talk with your Lead. Choose another lens, or ask without one.`);
  return lens;
}

export function saveLens({ id, name, text, version }, home = getCouncilHome()) {
  const lenses = listLenses(home);
  const old = id && lenses.find((l) => l.id === id);
  if (id && (!old || version !== old.version)) throw new Error('This lens was changed somewhere else. Open it again.');
  const lens = snapshotLens({ id: id || randomUUID(), name: String(name || '').trim(), text: String(text || '').trim(), version: old ? old.version + 1 : 1 });
  writeJsonAtomic(file(home), { lenses: [...lenses.filter((l) => l.id !== id), lens] });
  return lens;
}

export function deleteLens(id, version, home = getCouncilHome()) {
  const lenses = listLenses(home);
  if (!lenses.some((l) => l.id === id && l.version === version)) throw new Error('This lens was changed somewhere else. Open it again.');
  writeJsonAtomic(file(home), { lenses: lenses.filter((l) => l.id !== id) });
}

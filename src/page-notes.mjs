/**
 * Notes someone leaves right on the page while trying Council out: what they pointed at, and what should be different.
 * Off until it is switched on with "council notes on". The notes stay on this computer, in page-notes.json, and no AI gets them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getCouncilHome, readJsonSafe, writeJsonAtomic } from './workspace.mjs';

const MOST = 500;
const file = (councilHome) => path.join(councilHome, 'page-notes.json');
const text = (v, most) => String(v ?? '').slice(0, most);

export const pageNotes = (councilHome = getCouncilHome()) => {
  const all = readJsonSafe(file(councilHome), []);
  return Array.isArray(all) ? all : [];
};

/** Saves one, or the same one again with other words. Two open windows never lose each other's. */
export function keepNote(note, councilHome = getCouncilHome()) {
  if (!note?.at || !text(note.note, 1).trim()) throw new Error('There is nothing in this note.');
  const kept = { at: text(note.at, 40), note: text(note.note, 4000), screen: text(note.screen, 200), what: text(note.what, 200), path: text(note.path, 600),
    run: text(note.run, 80), size: text(note.size, 20), box: Array.isArray(note.box) ? note.box.slice(0, 4).map(Number) : [] };
  const all = pageNotes(councilHome), at = all.findIndex((n) => n.at === kept.at);
  if (at < 0) all.push(kept);
  else all[at] = kept;
  writeJsonAtomic(file(councilHome), all.slice(-MOST));
  return pageNotes(councilHome);
}

export function dropNote(at, councilHome = getCouncilHome()) {
  writeJsonAtomic(file(councilHome), pageNotes(councilHome).filter((n) => n.at !== at));
  return pageNotes(councilHome);
}

/** A practice copy has made-up members. It says so all the time, or somebody waits for a real answer there. */
export const notesScript = (practice = false) => '<script>' + (practice ? 'window.madeUpMembers=true;' : '') + fs.readFileSync(new URL('./page-notes-button.js', import.meta.url), 'utf8') + '</script>';

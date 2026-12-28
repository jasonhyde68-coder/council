/**
 * Opens the separate copy of a finished step in an editor that is installed on this computer. Only a press on Council's own page
 * gets here, and it names a review and an editor, never a folder or a program.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// All of these take a folder and "--new-window", so what someone has open already stays as it is
const EDITORS = [
  { id: 'vscode', name: 'VS Code', win: ['Microsoft VS Code', 'Code.exe'], mac: 'Visual Studio Code.app/Contents/Resources/app/bin/code', linux: 'code' },
  { id: 'cursor', name: 'Cursor', win: ['cursor', 'Cursor.exe'], mac: 'Cursor.app/Contents/Resources/app/bin/cursor', linux: 'cursor' },
  { id: 'windsurf', name: 'Windsurf', win: ['Windsurf', 'Windsurf.exe'], mac: 'Windsurf.app/Contents/Resources/app/bin/windsurf', linux: 'windsurf' },
];

/** The editors that are really here, by where they install themselves. */
export function findEditors({ env = process.env, platform = process.platform, exists = fs.existsSync } = {}) {
  return EDITORS.flatMap(({ id, name, win, mac, linux }) => {
    const places = platform === 'win32' ? [env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', ...win), env.ProgramFiles && path.join(env.ProgramFiles, ...win)]
      : platform === 'darwin' ? [`/Applications/${mac}`] : [`/usr/bin/${linux}`, `/usr/local/bin/${linux}`, `/snap/bin/${linux}`];
    const exe = places.find((file) => file && exists(file));
    return exe ? [{ id, name, exe }] : [];
  });
}

/** Starts the editor and lets go of it. It fails only when the program could not be started. */
export function openInEditor(editor, folder, { start = spawn } = {}) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (/^(?:COUNCIL_|ELECTRON_RUN_AS_NODE$)/.test(name)) delete env[name]; // Council's own settings, not the person's
  return new Promise((done, fail) => {
    const child = start(editor.exe, ['--new-window', folder], { cwd: path.dirname(folder), env, detached: true, stdio: 'ignore' });
    child.once('error', () => fail(new Error(`${editor.name} could not be started.`)));
    child.once('spawn', () => { child.unref(); done(); });
  });
}

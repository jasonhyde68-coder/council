/**
 * The real app with made-up members and made-up sign-ins, to look at: node test/helpers/sign-in-preview.mjs <empty folder>
 * No real account and no real AI. What the person does on the page: write "ok someone@example.com" or "no" to <id>.does.
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2]);
fs.mkdirSync(dir, { recursive: true });
process.env.COUNCIL_HOME = path.join(dir, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(dir, 'runs');
const { startStandaloneWebApp } = await import('../../src/web-app.mjs');
const { saveDeveloperMemory } = await import('../../src/workspace.mjs');
const { pretendApps } = await import('./pretend-sign-in.mjs');
const { standIns } = await import('./stand-ins.mjs');
const them = pretendApps(dir);
const { options } = standIns();
const { providers } = options;
Object.assign(providers.claude, { ready: false, cliSignedIn: false, planName: '' });
them.signedIn('codex', 'first@example.com');
them.signedIn('gemini', 'first@example.com');
saveDeveloperMemory({ preferredSeats: ['claude', 'codex', 'gemini'].map((id) => ({ id: id + '1', provider: id, model: id + '-cli' })), preferredQuorum: 2 }, process.env.COUNCIL_HOME);
const app = await startStandaloneWebApp({
  port: Number(process.env.PORT) || 4391, councilHome: process.env.COUNCIL_HOME, appsHome: dir, offerApp: () => null, chooseFolder: null,
  standIns: { ...options, signIn: { find: them.find, signedIn: (id, yes) => Object.assign(providers[id], { ready: yes, cliSignedIn: yes, planName: yes ? 'Pro' : '' }) } },
});
console.log(app.url);

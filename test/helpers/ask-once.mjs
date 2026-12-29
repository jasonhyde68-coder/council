import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appWith } from './stand-ins.mjs';

/** The real app in a throwaway folder, with its reviews in a throwaway place too. */
export async function standaloneAsk(t, say) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-ask-'))), before = process.env.COUNCIL_RUNS_DIR;
  const repo = path.join(dir, 'shop'), runsDir = path.join(dir, 'runs');
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, 'plan.txt'), 'bread\n');
  process.env.COUNCIL_RUNS_DIR = runsDir;
  t.after(() => {
    if (before === undefined) delete process.env.COUNCIL_RUNS_DIR; else process.env.COUNCIL_RUNS_DIR = before;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { ...(await appWith(t, { repo, home: path.join(dir, 'home'), say })), repo, runsDir };
}

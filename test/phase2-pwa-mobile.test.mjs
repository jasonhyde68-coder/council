import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('Standalone serves installable PWA manifest, three-ring SVG icon, and mobile Decision Dock', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-pwa-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: path.join(dir, 'home') });
  try {
    const manRes = await fetch(app.url + '/manifest.webmanifest');
    assert.equal(manRes.status, 200);
    const man = await manRes.json();
    assert.equal(man.short_name, 'Council');
    assert.equal(man.display, 'standalone');
    assert.equal(man.icons[0].src, '/icon.svg');

    const iconRes = await fetch(app.url + '/icon.svg');
    assert.equal(iconRes.status, 200);
    const svg = await iconRes.text();
    assert.match(svg, /<svg[^>]+viewBox="0 0 120 120"/);

    const html = renderInteractiveFlightCard();
    const script = html.split('<script>')[1].split('</script>')[0];
    assert.doesNotThrow(() => new Function(script));
    assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest" \/>/);
    assert.match(html, /id="mobileActionDock"/);
    assert.match(html, /id="mobIdeaBtn"/);
  } finally {
    app.server.close();
  }
});

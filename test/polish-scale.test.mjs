import test from 'node:test';
import assert from 'node:assert/strict';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { POLISH_SCALE_CSS } from '../src/polish-scale.mjs';
import { READY_TEAMS } from '../src/teams.mjs';
import { ROLE_LENS_PROMPTS } from '../src/providers.mjs';
import { PLAIN_WORDS } from '../src/plain-words.mjs';

const page = renderInteractiveFlightCard();

test('window title is clean "Council" with no prototype jargon', () => {
  assert.match(page, /<title>Council<\/title>/);
  assert.doesNotMatch(page, /Interactive Flight Card/i);
});

test('unified scale defines at most 6 text sizes (>=12px), 4px spacing steps, 3 radii + pill, 2 shadows, and tabular-nums', () => {
  const sizes = [...POLISH_SCALE_CSS.matchAll(/--t-[a-z]+:\s*(\d+)px/g)].map((m) => Number(m[1]));
  assert.ok(sizes.length > 0 && sizes.length <= 6, `expected <=6 text sizes, got ${sizes.length}`);
  assert.ok(sizes.every((s) => s >= 12), `no text size under 12px: ${sizes.join(',')}`);

  const spaces = [...POLISH_SCALE_CSS.matchAll(/--s-\d+:\s*(\d+)px/g)].map((m) => Number(m[1]));
  assert.ok(spaces.length >= 4 && spaces.every((s) => s % 4 === 0), `spacing must be 4px steps: ${spaces.join(',')}`);

  const radii = [...POLISH_SCALE_CSS.matchAll(/--r-(?:sm|md|lg):\s*(\d+)px/g)];
  assert.equal(radii.length, 3, 'exactly 3 corner roundings');
  assert.match(POLISH_SCALE_CSS, /--r-pill:\s*999px/);

  assert.match(POLISH_SCALE_CSS, /--sh-1:/);
  assert.match(POLISH_SCALE_CSS, /--sh-2:/);
  assert.match(POLISH_SCALE_CSS, /--dur-fast:/);
  assert.match(POLISH_SCALE_CSS, /--dur-mid:/);
  assert.match(POLISH_SCALE_CSS, /--ease:/);
  assert.match(POLISH_SCALE_CSS, /font-variant-numeric:\s*tabular-nums/);
});

test('stillness at rest disables continuous idle animations and respects reduced motion', () => {
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.table-chair\.seated-idle \.chair-mascot[\s\S]*animation:\s*none!important/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.table-chair\.speaking \.chair-mascot/);
  assert.match(POLISH_SCALE_CSS, /prefers-reduced-motion:\s*reduce/);
});

test('front page enforces one strong --blaze button per moment, green Download app pill, single Add a member pill, and no duplicate Pay per question', () => {
  assert.match(POLISH_SCALE_CSS, /\.one-screen #appPill\{background:none;color:var\(--accent\)/, 'green says that something is fine, never what to press');
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.ask-modes \.btn\[aria-pressed="true"\]\{background:var\(--card\)/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.chair-crown\{background:rgb\(var\(--glow\) \/ \.12\)/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.ask-pair \.btn\.primary:disabled\{background:var\(--side\)/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen #viewStart:has\(\.ask-pair \.btn\.primary:not\(:disabled\)\) #workStart \.btn\.primary/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen \.chair-billing:not\(\.signin\)\{display:none\}/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen #vacantChairs \.table-slot:not\(:first-child\)/);
});

test('Answer screen places headline, reason, and yes button before plan details, enables safe path in Developer, and keeps plain-text steering buttons', () => {
  const html = renderInteractiveFlightCard({ detailLevel: 'technical', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  const iHead = html.indexOf('id="reviewDoFirst"');
  const iReason = html.indexOf('id="certaintyReason"');
  const iAuth = html.indexOf('id="authorizeProceedBtn"');
  const iPlan = html.indexOf('id="guidedPlanBox"');
  assert.ok(iHead > 0 && iReason > iHead && iAuth > iReason && iPlan > iAuth, 'headline, reason, and yes button must precede plan details so Page 1 fits on phone too');
  assert.doesNotMatch(html, /if \(isDev\) \{\s*planBox\.classList\.add\('hidden'\)/, 'Developer must not hide the safe approval path');
  assert.doesNotMatch(html, /Fired up<\/button>/);
  assert.doesNotMatch(html, /🔥|🤔|😤/);
  assert.ok(html.includes('>Explain more</button>'), 'keep Explain more steering button');
  assert.ok(html.includes('>Look harder</button>'), 'keep Look harder steering button');
});

test('the raw answers read well, with the raw JSON one step away, and only open from Details', () => {
  const html = renderInteractiveFlightCard({ detailLevel: 'technical', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(!html.includes('council_dev_inspector'), 'it never opens by itself');
  assert.ok(html.includes("localStorage.getItem('council_details')") && html.includes("localStorage.setItem('council_details'"), 'Details stay the way someone left them');
  assert.ok(html.includes("rawSum.textContent = 'Raw JSON'"), 'Raw JSON is tucked one step away behind readable answer');
});

test('Files & Diff reads manifest.includedFiles, shows redacted sentCode or "Not kept for this run", and shows severity only when given', () => {
  const html = renderInteractiveFlightCard({ detailLevel: 'technical', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(html.includes('r?.manifest?.includedFiles'), 'Files & Diff reads manifest.includedFiles');
  assert.ok(html.includes('Not kept for this run'), 'Older runs without saved sentCode say Not kept for this run');
  assert.ok(html.includes('Diff read by members'), 'Files & Diff displays diff actually read by members');
  assert.ok(html.includes('if (c.severity)'), 'Severity is shown only where a member gave one');
  assert.ok(html.includes("callMcpTool('council_read_file'"), 'Findings with file:line can open trusted non-secret files');
});

test('Triangle front page stacks Lead centered over the Lead box above Council Table and offers Move to Council handoff', () => {
  assert.match(POLISH_SCALE_CSS, /\.one-screen #viewStart:not\(\.chatting\) #leadRow\{flex-direction:column;align-items:center/);
  assert.match(POLISH_SCALE_CSS, /\.one-screen #viewStart:not\(\.chatting\) #leadRow \.work-start::before\{left:50%;top:-6px/);
  const html = renderInteractiveFlightCard({ detailLevel: 'plain', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(html.includes('Move to Council ↓'), 'Lead chat offers Move to Council ↓ handoff into the Council box');
  assert.ok(html.includes('function moveToCouncilFromChat('), 'Move to Council helper populates Council box and returns to Triangle');
});

test('Full sweep and Distill teams, Polish/Distill lenses, and Analyze/Distill codebase actions are wired cleanly', () => {
  assert.ok(ROLE_LENS_PROMPTS.polish && ROLE_LENS_PROMPTS.polish.includes('POLISH'));
  assert.ok(ROLE_LENS_PROMPTS.distill && ROLE_LENS_PROMPTS.distill.includes('DISTILL'));
  const sweep = READY_TEAMS.find((t) => t.id === 'full-sweep');
  assert.ok(sweep, 'Full sweep team exists in READY_TEAMS');
  assert.deepEqual(sweep.seats.map((s) => s.roleLens), ['red_team', 'root_cause', 'polish']);
  const distill = READY_TEAMS.find((t) => t.id === 'distill');
  assert.ok(distill, 'Distill team exists in READY_TEAMS');
  assert.deepEqual(distill.seats.map((s) => s.roleLens), ['distill', 'distill', 'distill']);
  assert.equal(PLAIN_WORDS['Full sweep'], 'Check everything');
  assert.equal(PLAIN_WORDS['Distill'], 'Clean up clutter');
  const html = renderInteractiveFlightCard({ detailLevel: 'plain', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(html.includes("folderRow('Check my project'"));
  assert.ok(html.includes('Deep sweep (3×3)'));
  assert.ok(html.includes('Distill codebase'));
  assert.ok(html.includes("'council_sweep'"));
});

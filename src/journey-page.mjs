import { closingBrief, isFinished, journeyOf } from './journey.mjs';

/**
 * The line with the stages of a question: Ask, Answers, Next step, Work, Check, Done. It is the way around an answer, and it is
 * where the threads end: each member's thread runs to the stage that member is at.
 *
 * - It stands between the members and the words. On a narrow page it lies between them, and the threads come down into it.
 * - Pointing at a stage says how it stands and who took part. Pressing it opens what belongs there. Nothing asks "are you sure"
 *   but throwing work away.
 * - Work that did not pass goes back: a thread bends from Check to Work, and the failed check stays where it was.
 * - Not on the home page and not in a talk with the Lead: there is nothing to follow there.
 *
 * Where a question stands is worked out in journey.mjs. String.raw: no backticks or dollar-braces.
 */
export const JOURNEY_HTML = '<nav id="flowPath" aria-label="Where this question stands"></nav>';

const JOURNEY_COLORS = 'done:var(--ink) proved:var(--green) now:var(--accent) you:var(--accent) bad:var(--rose) flag:var(--amber) later:var(--muted)';
const tones = JOURNEY_COLORS.split(' ').map((s) => s.split(':')).map(([k, v]) => `.flow-stage[data-state="${k}"],.flow-mini i[data-state="${k}"]{--at:${v}}`).join('\n');

export const JOURNEY_CSS = String.raw`
#flowPath{display:none}
#flow.has-path #flowPath{position:relative;display:flex}
#flow.has-path:not(.tall) #flowStage{grid-template-columns:23fr 13fr 104px 57fr}
#flow.has-path:not(.tall) #flowPath{flex-direction:column;justify-content:center;align-self:center;gap:0;height:min(100%,400px)}
#flow.has-path:not(.tall) #flowSay{padding-left:22px}
#flow.has-path #flowEnd{opacity:0}
${tones}
.flow-stage{position:relative;display:flex;align-items:center;gap:11px;box-sizing:border-box;flex:1 1 0;min-width:0;min-height:40px;max-height:66px;padding:0;border:0;border-radius:12px;background:none;color:var(--muted);font:inherit;font-size:13.5px;line-height:18px;text-align:left}
.flow-stage[aria-expanded="true"] .stage-word{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}
.flow-tip .flow-facts{margin-top:7px;padding-top:7px;border-top:1px solid var(--line)}
.flow-stage .flow-facts,#flowPane .flow-facts{display:grid;gap:4px}
#flowPane .flow-facts{margin-top:10px}
.flow-facts .flow-fact{display:grid;grid-template-columns:14px 1fr;gap:6px;overflow-wrap:anywhere}
.flow-facts .flow-fact:not(:has(b:not(:empty))){grid-template-columns:1fr}
.flow-facts .flow-fact:not(:has(b:not(:empty))) b{display:none}
.flow-facts b{font-weight:600;color:var(--muted)}
.flow-facts b.warns{color:var(--amber)}
.flow-facts small{font-size:inherit;color:var(--muted)}
#flowPane #pulse{margin-top:12px;color:var(--muted);font-size:13.5px;line-height:20px}
#flowPane #pulse::before{content:'';display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:var(--accent)}
#flowPane #pulse[data-tone="waits"]::before{background:none;box-shadow:inset 0 0 0 1.5px var(--muted)}
#flowPane #pulse[data-tone="quiet"]{color:var(--ink)}
#flowPane #pulse[data-tone="quiet"]::before{background:var(--amber)}
#flowPane .live-says{max-width:66ch;text-wrap:pretty;color:var(--ink)}
.flow-stage:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.flow-stage[aria-current]{color:var(--ink);font-weight:650}
.flow-stage:not([data-state="later"]){color:var(--ink)}
/* The way itself: whole as far as it went, dotted where it has not been */
.flow-stage:not(:first-child)::before{content:'';position:absolute;left:10px;bottom:calc(50% + 13px);height:calc(100% - 26px);border-left:1.5px solid color-mix(in srgb,var(--ink) 42%,transparent)}
.flow-stage[data-state="later"]:not(:first-child)::before{border-left-style:dotted;opacity:.6}
.flow-dot{position:relative;z-index:1;flex:none;display:grid;place-items:center;box-sizing:border-box;width:22px;height:22px;border:1.6px solid var(--at);border-radius:50%;background:var(--paper);color:var(--at);transition:border-color .3s,background-color .3s,color .3s}
.flow-dot::after{content:'';width:8px;height:8px;border-radius:50%;background:currentColor;transition:transform .3s cubic-bezier(.23,1,.32,1)}
.flow-stage[data-state="later"] .flow-dot{border-color:color-mix(in srgb,var(--muted) 60%,transparent)}
.flow-stage[data-state="later"] .flow-dot::after{transform:scale(0)}
/* A sign as well as a color. A checkmark stands only for something that was proven */
.flow-stage:is([data-state="proved"],[data-state="bad"],[data-state="flag"]) .flow-dot{background:var(--at);color:var(--paper)}
.flow-stage:is([data-state="proved"],[data-state="bad"],[data-state="flag"]) .flow-dot::after{content:'✓';width:auto;height:auto;border-radius:0;background:none;font:700 13px/1 sans-serif}
.flow-stage[data-state="bad"] .flow-dot::after{content:'✕'}
.flow-stage[data-state="flag"] .flow-dot::after{content:'!'}
/* Somebody is at it: a light goes round. It waits for the person: it breathes three times and then stands still */
.flow-stage[data-state="now"] .flow-dot::before{content:'';position:absolute;inset:-5px;border:2px solid transparent;border-top-color:var(--at);border-radius:50%;animation:stageTurn 1.3s linear infinite}
@keyframes stageTurn{to{transform:rotate(360deg)}}
.flow-stage[data-state="you"] .flow-dot::before{content:'';position:absolute;inset:-5px;border:1.5px solid var(--at);border-radius:50%;opacity:.45;animation:flowYours 1.6s ease-in-out 3}
.flow-stage.lit .stage-word{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}
/* The step needs work: the rest of the way comes in after it */
.flow-stage.comes{animation:stageComes .36s cubic-bezier(.23,1,.32,1) backwards}
@keyframes stageComes{from{opacity:0}}
#flowPath.points .flow-stage:not(.lit){opacity:.42}
.flow-stage{transition:opacity .24s}
/* What it says when somebody points at it. It never takes the place of anything */
.flow-tip{position:absolute;z-index:6;top:50%;left:calc(100% + 2px);width:max-content;max-width:290px;padding:9px 13px;text-align:left;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:13px;font-weight:400;line-height:18px;white-space:normal;opacity:0;visibility:hidden;transform:translate(-4px,-50%);transition:opacity .16s,transform .16s,visibility 0s .16s;pointer-events:none}
.flow-stage:focus-visible .flow-tip{opacity:1;visibility:visible;transform:translate(0,-50%);transition-delay:0s}
#flowPath.picked .flow-tip{opacity:0!important;visibility:hidden!important} /* it is open now: the sentence would only lie over it */
@media (hover:hover){.flow-stage:hover{color:var(--ink)}.flow-stage:hover .flow-tip{opacity:1;visibility:visible;transform:translate(0,-50%);transition-delay:.12s,.12s,.12s}.flow-stage:not(:disabled):hover .flow-dot{border-color:var(--ink)}}
/* Work that came back from the check */
#flowBack{fill:none;stroke:var(--rose);stroke-width:1.8;stroke-linecap:round;opacity:0;transition:opacity .3s}
#flowBack.on{opacity:.9}
#flowBack.on.past{stroke:var(--muted);opacity:.5}
#flowBack.runs{stroke-dasharray:5 6;animation:stageBack 1.1s linear infinite}
@keyframes stageBack{to{stroke-dashoffset:-22}}
/* Where somebody differs or found something, on that member's own thread */
.flow-thread .knot{display:none;stroke:var(--paper);stroke-width:1.5}
.flow-thread .knot.on{display:block}
/* What belongs to a stage */
#flowPane .stage-list{display:flex;flex-direction:column;margin-top:18px}
#flowPane .stage-list h4{margin:0 0 2px}
#flowPane .stage-row{display:flex;gap:10px;align-items:baseline;padding:8px 0;border-top:1px solid var(--line);font-size:14.5px;line-height:21px}
#flowPane .stage-row>b{flex:none;width:16px;color:var(--at,var(--muted));font-weight:700;text-align:center}
#flowPane .stage-row span{min-width:0}
#flowPane .stage-row small{display:block;color:var(--muted);font-size:12.5px;line-height:18px}
#flowPane .brief-group{margin-top:20px}
#flowPane .brief-group>div:first-child{display:flex;align-items:center;gap:12px;min-height:36px}
#flowPane .brief-group h4{flex:1 1 auto;margin:0;color:var(--ink);font-size:15px;font-weight:650}
#flowPane .brief-group h4 small{margin-left:8px;color:var(--muted);font-size:12.5px;font-weight:500}
#flowPane .brief-group .btn{min-height:34px;padding:5px 14px;border-radius:999px;font-size:13px;font-weight:600}
#flowPane button.stage-row{width:100%;border-width:1px 0 0;border-style:solid;border-color:var(--line);border-radius:0;background:none;color:var(--ink);font:inherit;font-size:14.5px;line-height:21px;text-align:left}
#flowPane button.stage-row:hover{color:var(--accent)}
#flowPane details{margin-top:18px;color:var(--muted);font-size:13px;line-height:20px;overflow-wrap:anywhere}
#flowPane details summary{width:max-content;cursor:pointer}
#flowPane details pre{max-height:220px;margin:8px 0 0;padding:10px;border:1px solid var(--line);border-radius:10px;overflow:auto;font-size:12px;line-height:17px;white-space:pre-wrap}
/* The same line, small, at a question in "Your work" */
.flow-mini.flow-mini.flow-mini{display:flex;width:max-content;align-items:center;gap:0;margin-top:4px;padding:3px 0;line-height:0}
.flow-mini i{position:relative;box-sizing:border-box;width:8px;height:8px;border:1.4px solid var(--at);border-radius:50%;background:var(--at)}
.flow-mini i+i{margin-left:9px}
.flow-mini i+i::before{content:'';position:absolute;top:50%;right:calc(100% + 2.4px);width:6px;border-top:1px solid var(--muted);opacity:.6}
.flow-mini i[data-state="later"]{background:none;opacity:.55}
.flow-mini i[data-state="you"]{background:none;border-width:2px}
.flow-mini i:is([data-state="bad"],[data-state="flag"],[data-state="proved"]){width:12px;height:12px;border:0;color:var(--paper);font:700 9px/12px sans-serif;text-align:center}
.flow-mini i[data-state="bad"]::after{content:'✕'}
.flow-mini i[data-state="flag"]::after{content:'!'}
.flow-mini i[data-state="proved"]::after{content:'✓'}
/* Narrow: the line lies under the members, and their threads come down into it */
#flow.tall.has-path #flowPath{flex:none;flex-direction:row;align-items:flex-start;width:100%;max-width:520px;margin:0 auto}
#flow.tall .flow-stage{flex:1 1 0;flex-direction:column;align-items:center;gap:4px;min-height:44px;max-height:none;font-size:12px;line-height:15px;text-align:center}
#flow.tall .flow-stage:not(:first-child)::before{left:auto;right:calc(50% + 13px);bottom:auto;top:10px;width:calc(100% - 26px);height:0;border-left:0;border-top:1.5px solid color-mix(in srgb,var(--ink) 42%,transparent)}
#flow.tall .flow-stage[data-state="later"]:not(:first-child)::before{border-top-style:dotted}
#flow.tall .flow-tip{top:calc(100% + 4px);left:50%;max-width:min(230px,70vw);transform:translate(-50%,-4px)}
#flow.tall .flow-stage:is(:hover,:focus-visible) .flow-tip{transform:translate(-50%,0)}
#flow.tall .flow-stage:first-child .flow-tip{left:0;transform:none}
#flow.tall .flow-stage:last-child .flow-tip{left:auto;right:0;transform:none}
#flow.tall.has-path #flowGap{height:var(--gap,clamp(24px,6dvh,54px))}
#flow.tall.has-path #flowSay{padding-top:14px}
#flow.tall #flowPane .brief-group>div:first-child{flex-wrap:wrap}
@media (max-width:340px){#flow.tall .flow-stage:not([aria-current]) .stage-word{font-size:0;line-height:0}#flow.tall .flow-stage[aria-current]{flex-grow:1.6}}
@media (prefers-reduced-motion:reduce){.flow-stage.comes,.flow-dot::before,#flowBack.runs{animation:none!important}}
.calm-mode #flow :is(.flow-stage,.flow-dot,#flowBack),.calm-mode #flow .flow-dot::before{animation:none!important}
`;

export const JOURNEY_JS = String.raw`
// ---- The stages of a question ----
${journeyOf.toString()}
${closingBrief.toString()}
const isFinished = ${isFinished.toString()};
const STAGE_WORDS = { ask: 'Ask', answers: 'Answers', next: 'Next step', work: 'Work', check: 'Check', done: 'Done' };
const nextOf = (r) => r?.decisionBrief?.nextAction || {};
/** Where the question that is on the screen stands, or null where there is nothing to follow. */
function journeyNow(mode = flow.mode) {
  if (mode === 'work') {
    const n = state.asking?.length || state.liveProgress?.seats?.length || whoIsAsked().length;
    if (state.askMode === 'ideas' || n < 2) return null;
    return journeyOf({ asking: state.holding ? 'hold' : state.activity === 'synthesizing' || state.liveProgress?.phase === 'synthesizing' ? 'joining' : 'answers' });
  }
  const r = state.review;
  if (!r || (mode !== 'answer' && mode !== 'behind')) return null;
  const b = r.decisionBrief || {}, next = nextOf(r).type;
  if (!r.work && next !== 'do_work' && (r.rawSeats || []).length < 2) return null;
  return journeyOf({ next, differ: b.againstStep ? b.againstStep.length > 0 : (r.conflicts || []).length > 0, work: r.work });
}
/** The stage that is open: the one somebody picked, or else the one where it stands. */
function stageOpen(r = state.review) {
  if (flow.behind === r.runId || readsOf(r)) return 'answers';
  if (flow.stage?.run === r.runId) return flow.stage.id;
  return r.work ? journeyOf({ work: r.work }).at : 'next';
}
function openStage(id, r = state.review) {
  state.saidBy = null;
  flow.sure = '';
  flow.behind = id === 'answers' ? r.runId : '';
  flow.stage = id === 'answers' ? null : { run: r.runId, id };
  renderAll();
}
/** The seat of whoever does the work. Not everybody who can do it sits at this question. */
function seatOfWorker(r, by = r.work?.by || nextOf(r).worker?.provider || '', name = r.work?.worker || nextOf(r).worker?.name || '') {
  const all = seatsOf(r).map((s, i) => [s, i]).filter(([s]) => s.provider === by), first = String(name).replace(/^Claude /, '').split(' ')[0].toLowerCase();
  return (all.find(([s]) => first && String(s.model || '').toLowerCase().includes(first)) || all[0] || [])[1] ?? -1;
}
/** Who took part in a stage, by seat. */
function tookPart(id, r = state.review) {
  if (flow.mode === 'work') return id === 'answers' ? (flow.now || []).map((n, i) => (['free', 'off'].includes(n.state) ? -1 : i)).filter((i) => i >= 0) : [];
  const at = answersAtSeats(r), seats = (names) => names.map((name) => at.findIndex((a) => a?.name === name)).filter((i) => i >= 0);
  if (id === 'answers' || id === 'ask') return at.map((a, i) => (a && !a.failed ? i : -1)).filter((i) => i >= 0);
  if (id === 'next') {
    const parts = seats((r.decisionBrief?.stepParts?.parts || []).flatMap((p) => p.by || []));
    return parts.length ? [...new Set(parts)] : at.map((a, i) => (['agrees', 'partly', 'said'].includes(verdictOf(a, r)?.tone) ? i : -1)).filter((i) => i >= 0);
  }
  if (id === 'check') return r.work?.check?.by ? [seatOfWorker(r, r.work.check.by, r.work.check.worker)].filter((i) => i >= 0) : [];
  return [seatOfWorker(r)].filter((i) => i >= 0);
}
/** The stage a member is at right now. That is where its thread ends. */
function dockOf(i, journey) {
  if (flow.mode === 'work') return journey.at === 'next' ? 'next' : journey.at;
  const r = state.review, w = r.work;
  if (w && i === seatOfWorker(r)) return w.kept ? 'done' : 'work';
  if (w?.check?.by && i === seatOfWorker(r, w.check.by, w.check.worker)) return 'check';
  // Whoever would do something else stays behind at the answers, for everyone to see
  return ['silent', 'against'].includes(verdictOf(answersAtSeats(r)[i], r)?.tone) ? 'answers' : 'next';
}
const failedTries = (w) => (w?.tries || []).filter((t) => t.tests === 'failed' || t.brokeRule);
const PROVED = 'Your project\u2019s own tests pass';
// ---- What Council really knows about a stage. A stage it knows nothing about says so, and nothing here is made up to fill it ----
const AI_NAMES = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', openrouter: 'OpenRouter' };
const aiName = (id) => AI_NAMES[id] || 'One of them';
const tookTime = (ms) => { const s = Math.max(1, Math.round(ms / 1000)); return s < 90 ? s + ' s' : Math.round(s / 60) + ' min'; };
/** While members answer: what goes on in a stage, or what it waits for. */
function liveStage(id, at) {
  const p = state.liveProgress || {}, sent = p.sent, asked = state.asking || [];
  const seats = (p.seats || []).map((s, i) => ({ ...s, name: asked[i]?.name || ownName(s.label || aiName(s.provider)) }));
  if (id === 'ask') {
    if (state.holding) return { says: state.holding.looking ? 'Council looks on this computer for files that fit. Nobody has your question yet.' : 'Nobody has your question yet.', rows: [] };
    return { says: 'The same question went to all of them at the same moment' + (sent ? (sent.count ? ', with ' + fileCount(sent.count) : ', without files') : '') + '.',
      rows: sent ? [...(sent.lens ? [['', 'The lens \u201C' + sent.lens + '\u201D']] : []), ...(sent.held ? [['', 'Your Lead already suggested a step', 'nobody gets it before all have answered']] : []), ...sent.files.map((f) => ['', f]), ...(sent.count > sent.files.length ? [['', 'and ' + (sent.count - sent.files.length) + ' more']] : []), ...(sent.changes ? [['', 'Your latest changes']] : []), ...(sent.hidden ? [['', 'What looked like a password or key was taken out']] : [])] : [] };
  }
  if (id === 'answers') return { says: at === 'later' ? 'Starts when your question is sent. Each member then works on its own.' : 'Each member works on its own. None of them sees what another says.',
    rows: at === 'later' ? [] : seats.map((s) => s.status === 'complete' ? ['\u25CF', s.name, 'answered after ' + tookTime(s.durationMs)] : s.status === 'cooldown' ? ['\u2013', s.name, 'is at its limit'] : s.status === 'failed' ? ['\u2013', s.name, 'did not answer'] : ['\u25CB', s.name, 'is still at it']) };
  const c = p.compare;
  if (at !== 'now') return { says: 'Starts when everyone is done. The answers are then compared without their names, and one step comes out.', rows: [] };
  return { says: c ? aiName(c.by) + ' compares the ' + c.answers + ' answers. It is not told whose they are.' : 'The answers are being put together.',
    rows: c ? [c.warned ? ['!', c.warned + (c.warned === 1 ? ' serious warning' : ' serious warnings') + ' among the answers', 'Council puts back any that get lost'] : ['', 'No serious warning among the answers'], ...(sent?.count || sent?.changes ? [['', 'After this, Council looks up the code they point at']] : [])] : [] };
}
const fileCount = (n) => n + (n === 1 ? ' file' : ' files');
/** Which tests run now, in words. */
const testingNow = (w) => ({ setup: ['Council gets the copy ready for the tests', 'It installs what your project needs, only in the copy.'], tests: ['Your project\u2019s own tests are running', 'They run on the copy, with this change in it.'],
  without: ['The tests failed. Now they run without this change', 'That shows whether the change broke them, or whether they failed before.'] })[w?.testing] || ['Council looks at what changed', 'After that your project\u2019s own tests run on the copy.'];
const ago = (ms) => (ms < 60000 ? '' : Math.floor(ms / 60000) + ' min');
/**
 * The one line somebody can look away from: how long it has been, the last real sign of life, and whether they are needed.
 * Council knows that the program runs and when a file in the copy last changed. More than that it does not claim.
 */
function pulseOf(w, c, now = Date.now()) {
  const age = now - Date.parse(w.startedAt || ''), last = Math.max(0, ...(c ? [...c.files.values()] : [])), still = now - (last || Date.parse(w.startedAt || ''));
  const long = age >= 60000 ? ago(age) + ' so far' : 'Just started';
  if (w.trying) return { tone: 'waits', text: long + ' \u00b7 Waiting for the tests to finish \u00b7 Nothing needed from you' };
  if (still >= 180000) return { tone: 'quiet', text: long + ' \u00b7 No file has changed for ' + ago(still) + '. It is still running' + (c?.limit ? ', and Council stops it after ' + c.limit + ' min' : '') + '.' };
  return { tone: 'live', text: [long, last && (still < 60000 ? 'A file changed just now' : 'Last file changed ' + ago(still) + ' ago'), 'Nothing needed from you'].filter(Boolean).join(' \u00b7 ') };
}
function drawPulse() {
  const line = document.getElementById('pulse'), r = state.review, w = r?.work;
  if (!line || w?.status !== 'working') return;
  const { tone, text } = pulseOf(w, copies.get(r.runId));
  if (line.textContent !== text) line.textContent = text;
  line.dataset.tone = tone;
}
/** The line in which the tests say what failed, in their own words. Nothing when no line says so. */
const faultIn = (output) => { const all = String(output || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(npm|node:|at |> )/.test(l)), hit = all.find((l) => /^([x\u2716\u2715\u2717\u00D7]|not ok|fail)\b|^[\u2716\u2715\u2717\u00D7]|Error:/i.test(l)); return hit ? hit.replace(/^([x\u2716\u2715\u2717\u00D7]|not ok( \d+)?( -)?|fail(ed)?:?)\s+/i, '').slice(0, 140) : ''; };
/** What is kept about a stage once there is an answer, in a few lines. All of it opens with a press. */
function stageRows(id, at, r) {
  const w = r.work, d = w?.details || {}, cut = (t, n = 90) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '\u2026' : t);
  if (id === 'ask') {
    const files = (r.sentCode || []).map((c) => c?.file || c?.path || c?.name).filter(Boolean), went = [...new Set([...files, ...(r.manifest?.includedFiles || [])])];
    return [['', cut(r.question || '')], ['', inWords(everyoneAsked(r).map((a) => ownName(a.name))) + ' got it'], ['', went.length ? went.slice(0, 2).join(', ') + (went.length > 2 ? ' and ' + (went.length - 2) + ' more' : '') + ' went along' : 'No files went along'], ['', r.lens ? 'The lens \u201C' + r.lens.name + '\u201D went along' : '']].filter((x) => x[1]);
  }
  if (id === 'answers') return everyoneAsked(r).slice(0, 7).map((a) => { const v = verdictOf(a, r); return [{ agrees: '\u25CF', partly: '\u25D0', against: '\u2260', silent: '\u2013' }[v?.tone] || '\u25CB', ownName(a.name), (v?.words || 'answered').replace(/^\S+ (?=[A-Z])/, '').toLowerCase()]; });
  if (id === 'next') {
    const alone = (r.onlyOne || []).find((o) => !o.putBack), n = (r.rawSeats || []).length, held = r.decisionBrief?.heldStep, open = r.decisionBrief?.openQuestions || [];
    return [n > 1 && r.comparedBy && ['', aiName(r.comparedBy) + ' compared the ' + n + ' answers', 'without being told whose they were'], (r.conflicts || []).length && ['\u2260', (r.conflicts.length === 1 ? 'One point' : r.conflicts.length + ' points') + ' they see differently'], alone && ['!', 'Only ' + memberName({ seat: alone.reviewer }) + ' saw: ' + cut(cleanPoint(alone.point))],
      open[0] && ['?', inWords(open[0].by.map((name) => memberName({ seat: name }))) + ' still wanted to know: ' + cut(cleanPoint(open[0].what)), open.length > 1 ? 'and ' + (open.length - 1) + ' more' : ''], held && ['', 'Your Lead suggested before: ' + cut(held.text), 'no member was told']].filter(Boolean);
  }
  if (id === 'work' && w) return [...(d.changedFiles || []).slice(0, 3).map((f) => ['', f]), (d.changedFiles || []).length > 3 && ['', 'and ' + (d.changedFiles.length - 3) + ' more'], w.status === 'working' && w.copy?.folder && ['', 'The copy is in ' + w.copy.folder.split(/[\\/]/).slice(-2).join('/')]].filter(Boolean);
  if (id === 'check' && at === 'now') return [['', testingNow(w)[1]]];
  if (id === 'check' && at === 'bad' && w.status !== 'working' && d.tests === 'failed' && faultIn(d.testOutput)) return [['\u2715', faultIn(d.testOutput)], ['', 'Work by ' + w.worker]];
  if (id === 'check' && w) return failedTries(w).slice(-2).map((t) => ['\u2715', t.brokeRule ? 'Changed something you asked to protect' : 'The tests failed', t.worker]);
  if (id === 'done' && w && at !== 'later') return closingBrief(r, pointGone).flatMap((g) => g.items).slice(0, 3).map((i) => [i.needed ? '!' : '', cut(i.text), i.needed ? 'still needed' : '']);
  return [];
}
const rowWords = ([, text, small]) => text + (small ? ' ' + small : '');
function factRows(rows) {
  const list = el('span', 'flow-facts');
  list.append(...rows.map(([sign, text, small]) => { const row = el('span', 'flow-fact'), words = el('span', '', text); if (small) words.append(' ', el('small', '', small)); row.append(el('b', sign === '!' ? 'warns' : '', sign), words); return row; }));
  return list;
}
/** While members answer, what goes on now stands under the question. A press on a stage opens what is known about it. */
function livePane() {
  const pane = flowEl('flowPane'), journey = flow.journey, id = journey && (flow.live || journey.at), at = journey?.stages.find((s) => s.id === id)?.state;
  const fact = !journey || (state.holding && !flow.live) ? null : liveStage(id, at), key = JSON.stringify(['live', fact, flow.live]);
  if (key === flow.shown) return;
  flow.shown = key;
  pane.replaceChildren(...(fact ? [flow.live && el('p', 'find-by', STAGE_WORDS[id]), el('p', 'live-says', fact.says), flow.live && fact.rows.length && factRows(fact.rows)].filter(Boolean) : []));
}
/** One sentence for each stage, for who points at it. */
function stageSays(id, at, r) {
  if (flow.mode === 'work') return liveStage(id, at).says;
  const w = r.work, d = w?.details || {}, who = w?.worker || nextOf(r).worker?.name || 'A member', n = (d.changedFiles || []).length, failed = failedTries(w).length;
  if (id === 'ask') return (sinceWhen(r.createdAt).replace(/ \u00b7 $/, '') || 'Asked earlier today');
  if (id === 'answers') {
    const tones = everyoneAsked(r).map((a) => verdictOf(a, r)?.tone), count = (t) => tones.filter((x) => t.includes(x)).length;
    const no = count(['against']), quiet = count(['silent']);
    return [no ? no + (no === 1 ? ' would do something else' : ' would do something else') : count(['agrees', 'partly']) ? count(['agrees', 'partly']) + ' behind the step' : count(['said']) + ' answered', quiet && quiet + ' did not answer'].filter(Boolean).join(', ');
  }
  if (id === 'next') return w ? 'You said yes to it' : 'Waits for your yes';
  if (id === 'work') return at === 'later' ? 'Starts with your yes. ' + who + ' then does it on a separate copy' : at === 'now' ? who + ' is doing it now' : at === 'bad' ? 'Stopped before it was finished' : at === 'you' ? (w.next ? 'Found one thing to fix' : 'Needs another try') : who + (n ? ' changed ' + fileWord(n) : ' did it');
  if (id === 'check') return at === 'later' ? 'Starts when the work is done. Your project\u2019s own tests then run on the copy' : at === 'now' ? testingNow(w)[0] : at === 'bad' ? (w.check ? w.check.worker + ' found it' : 'Your project\u2019s own tests found it') : at === 'proved' ? PROVED + (failed ? '. They failed before' : '') : at === 'done' ? 'There was nothing to check' : 'Not proven';
  return at === 'later' ? 'What is still open is collected here' : at === 'you' ? 'Keep it or not' : at === 'proved' ? 'In your project, and proven' : w?.kept ? 'In your project, not proven' : 'Nothing had to change';
}
function drawPath(mode) {
  const nav = flowEl('flowPath'), journey = journeyNow(mode), r = state.review, open = !journey ? '' : mode === 'work' ? journey.at : stageOpen(r);
  flow.journey = journey;
  flowEl('flow').classList.toggle('has-path', Boolean(journey));
  if (!journey) { flow.path = ''; return nav.replaceChildren(); }
  if (mode !== 'work') flow.live = '';
  const says = journey.stages.map((s) => stageSays(s.id, s.state, r)), rows = journey.stages.map((s) => (mode === 'work' ? liveStage(s.id, s.state).rows.slice(0, 7) : stageRows(s.id, s.state, r)));
  const key = JSON.stringify([mode === 'work', flow.live, r?.runId, journey, says, rows]);
  if (key !== flow.path) {
    const had = nav.children.length, same = had === journey.stages.length;
    flow.path = key;
    if (!same) nav.replaceChildren(...journey.stages.map((s, n) => {
      const b = el('button', 'flow-stage' + (had === 3 && n > 2 ? ' comes' : ''));
      b.style.animationDelay = Math.max(0, n - 2) * 90 + 'ms';
      b.type = 'button';
      b.dataset.stage = s.id;
      b.append(el('span', 'flow-dot'), el('span', 'stage-word', STAGE_WORDS[s.id]), el('span', 'flow-tip'));
      b.onclick = () => { nav.classList.add('picked'); if (flow.mode === 'work') { flow.live = flow.live === s.id ? '' : s.id; return renderAll(); } openStage(s.id); flowEl('flowPane').scrollTop = 0; };
      return b;
    }));
    [...nav.children].forEach((b, i) => {
      b.dataset.state = journey.stages[i].state; // the same dot changes, so its color can go over
      b.lastChild.replaceChildren(says[i], ...(rows[i].length ? [factRows(rows[i])] : []));
      b.setAttribute('aria-label', STAGE_WORDS[journey.stages[i].id] + ': ' + [says[i], ...rows[i].map(rowWords)].map((t) => t.replace(/\.$/, '')).join('. '));
      if (mode === 'work') b.setAttribute('aria-expanded', String(flow.live === journey.stages[i].id)); else b.removeAttribute('aria-expanded');
    });
  }
  for (const b of nav.children) if (b.dataset.stage === open) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
}
/** Pointing at a stage shows who took part, and pointing at a member shows where it did. */
function lightPath() {
  const nav = flowEl('flowPath'), r = state.review;
  if (!flow.journey) return;
  const lit = flow.near ? [flow.near] : flow.pick >= 0 ? flow.journey.stages.map((s) => s.id).filter((id) => tookPart(id, r).includes(flow.pick)) : [];
  nav.classList.toggle('points', flow.pick >= 0 && lit.length > 0);
  for (const b of nav.children) b.classList.toggle('lit', lit.includes(b.dataset.stage));
}
function setUpPath() {
  const nav = flowEl('flowPath');
  const near = (e) => { const id = e.type === 'pointerleave' || e.type === 'focusout' ? '' : e.target.closest?.('.flow-stage')?.dataset.stage || ''; if (id !== flow.near) { flow.near = id; nav.classList.remove('picked'); lightThread(); } };
  ['pointerover', 'pointerleave', 'focusin', 'focusout'].forEach((when) => nav.addEventListener(when, near));
  // Beside the words is out of them: what is open folds up. A button somewhere else does its own work right away
  document.addEventListener('click', (e) => {
    if (!flow.on || !(flow.mode === 'behind' || flow.live) || !document.contains(e.target) || e.target.closest?.('button,a,input,textarea,select,summary,dialog,[role],#flowSay,header')) return;
    if (String(getSelection?.() || '')) return;
    foldStage();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && flow.on && (flow.mode === 'behind' || flow.live) && !document.querySelector('dialog[open]')) foldStage(); });
}
/** Back to where the question stands. */
function foldStage() {
  if (flow.live) { flow.live = ''; return renderAll(); }
  const r = state.review, home = r.work ? journeyOf({ work: r.work }).at : 'next';
  if (stageOpen(r) === home && !readsOf(r)) return;
  state.saidBy = null;
  Object.assign(flow, { behind: '', stage: null, sure: '' });
  renderAll();
}
/** The way back from a check that failed, on the free side of the line. */
function drawBack(zero) {
  const back = flowEl('flowBack'), journey = flow.journey, w = state.review?.work;
  if (!back) return;
  const on = Boolean(journey && flow.mode !== 'work' && w && (failedTries(w).length || (w.canRetry && w.details?.tests === 'failed')));
  back.classList.toggle('on', on);
  if (!on) return;
  const dot = (id) => boxOf(flowEl('flowPath').querySelector('[data-stage="' + id + '"] .flow-dot')), a = dot('check'), b = dot('work'), solved = w.status === 'done' && !w.canRetry;
  back.classList.toggle('past', solved);
  back.classList.toggle('runs', w.status === 'working');
  const x = (c) => c.x - zero.x, y = (c) => c.y - zero.y;
  back.setAttribute('d', flowEl('flow').classList.contains('tall')
    ? 'M' + (x(a) + a.w / 2) + ' ' + (y(a) - 3) + 'C' + (x(a) + a.w / 2) + ' ' + (y(a) - 17) + ' ' + (x(b) + b.w / 2) + ' ' + (y(b) - 17) + ' ' + (x(b) + b.w / 2) + ' ' + (y(b) - 4)
    : 'M' + (x(a) - 3) + ' ' + (y(a) + a.h / 2) + 'C' + (x(a) - 25) + ' ' + (y(a) + a.h / 2) + ' ' + (x(b) - 25) + ' ' + (y(b) + b.h * .8) + ' ' + (x(b) - 3) + ' ' + (y(b) + b.h * .8));
}

// ---- What belongs to each stage ----
/** A point that was dealt with since. One that somebody is at now is still there, and says so. */
const pointGone = (key) => { const now = standaloneCfg && typeof pointNow === 'function' ? pointNow(key) : null; return Boolean(now && !now.runId); };
const pointBusy = (key) => { const now = key && standaloneCfg && typeof pointNow === 'function' ? pointNow(key) : null; return now?.runId ? now : null; };
const stagePaneKey = (r, id) => [id, flow.sure, r.work, r.workProblem, r.finds, state.details, closingBrief(r, pointGone).map((g) => g.items.map((i) => [i.text, pointBusy(i.key)?.words]))];
function stagePane(pane, r, id) {
  const w = r.work, d = w?.details || {}, journey = flow.journey, at = journey?.stages.find((s) => s.id === id)?.state || 'later';
  const by = (text) => text && pane.append(el('p', 'find-by', text));
  const head = (text) => pane.append(el('h3', 'find-head' + (text.length > 120 ? ' long' : ''), text));
  const says = (text) => text && pane.append(el('p', 'find-what', text));
  const who = w?.worker || nextOf(r).worker?.name || 'A member';
  const pulse = () => { if (!standaloneCfg) return; pane.append(Object.assign(el('p'), { id: 'pulse' })); drawPulse(); };
  if (id === 'ask') {
    by((sinceWhen(r.createdAt).replace(/ \u00b7 $/, '') || 'Asked earlier today') + ' \u00b7 ' + inWords(everyoneAsked(r).map((a) => ownName(a.name))));
    head(r.question || r.doFirst || '');
    const files = (r.sentCode || []).map((c) => c?.file || c?.path || c?.name).filter(Boolean);
    says(files.length ? 'They saw ' + (files.length > 6 ? files.slice(0, 6).join(', ') + ' and ' + (files.length - 6) + ' more' : inWords(files)) + '.' : '');
    return;
  }
  if (id === 'work') {
    if (!w) { by('Not started yet'); head(who + ' does it on a separate copy'); return says('Your own files stay as they are. Council then tries it out, and you decide whether to keep it.'); }
    if (w.status === 'working') { if (w.trying) by('The work is done'); head(w.trying ? who + ' is done, and Council is trying it out' : who + ' is doing it now'); says(w.step); return pulse(); }
    if (w.status === 'failed') { by(who); head('The work stopped before it was finished'); says(w.problem); }
    else if (w.next) { by(who + ' looked'); head(w.next); says(w.summary.proof); }
    else if (w.canRetry) { by(who + ' \u00b7 back from the check'); head('It needs another try'); says(w.summary.proof); if (d.tests === 'failed' && faultIn(d.testOutput)) says('The test that failed: ' + faultIn(d.testOutput)); }
    else { by(who + (w.kept ? '' : ' \u00b7 on a separate copy')); head(w.summary.changed); }
    if (r.workProblem) says(r.workProblem);
    if (!w.kept && editedIn(r.runId)) says(editedWords(editedIn(r.runId)));
    if (d.changedFiles?.length) {
      const list = el('div', 'stage-list');
      list.append(el('h4', '', fileWord(d.changedFiles.length)), ...d.changedFiles.slice(0, 12).map((file) => { const b = el('button', 'stage-row', file); b.type = 'button'; b.onclick = () => openChanges(r, file); b.disabled = Boolean(w.kept); return b; }));
      pane.append(list);
    }
    return workFacts(pane, r);
  }
  if (id === 'check') {
    const failed = at === 'bad' && w.status !== 'done' ? null : w;
    if (at === 'later') { by('Not there yet'); head('Council runs your project\u2019s own tests on the copy'); return says('It never takes the word of whoever did the work for it.'); }
    if (at === 'now') { by('On the separate copy'); head(testingNow(w)[0]); says(testingNow(w)[1]); return pulse(); }
    by(at === 'bad' ? (w.check ? w.check.worker + ' found it' : 'Your project\u2019s own tests found it') : at === 'proved' ? 'Your project\u2019s own tests' : '');
    head(at === 'bad' ? (d.brokeRule ? 'It changed something you asked to protect' : w.check && !failedTries(w).length && d.tests !== 'failed' ? w.check.note.split('\n')[0] || 'Something here has to be fixed' : 'It does not work yet: the tests fail') : at === 'proved' ? 'All tests pass with this change' : at === 'done' ? 'There was nothing to check' : (failed?.summary?.proof || 'Not proven'));
    if (at === 'bad' && w.status === 'working') says(who + ' is at it again. This stays here until a check passes.');
    const tries = (w.tries || []).map((t) => ['bad', (t.brokeRule ? 'Changed something you asked to protect' : t.tests === 'failed' ? 'The tests failed' : 'The work did not finish'), t.worker + (t.at ? ' \u00b7 ' + dayOf(t.at) + ', ' + hourOf(t.at) : ''), t.output || (t.status === 'failed' ? t.problem : '')]);
    if (w.check) tries.unshift(['flag', w.check.note.split('\n')[0] || 'Something had to be fixed', 'Found by ' + (w.check.worker || 'a member'), '']);
    if (tries.length && w.status === 'done' && at !== 'bad') tries.push([at, at === 'proved' ? 'The tests pass' : 'Not proven', who + (w.finishedAt ? ' \u00b7 ' + dayOf(w.finishedAt) + ', ' + hourOf(w.finishedAt) : ''), '']);
    if (tries.length) {
      const list = el('div', 'stage-list');
      list.append(el('h4', '', at === 'bad' ? 'What went wrong before' : 'How it got here'), ...tries.map(([tone, text, small, more]) => {
        const row = el('div', 'stage-row'), words = el('span', '', text);
        row.style.setProperty('--at', { bad: 'var(--rose)', flag: 'var(--amber)', proved: 'var(--green)' }[tone]);
        words.append(el('small', '', small));
        if (more) { const open = el('details'); open.append(el('summary', '', 'What it said'), el('pre', '', more)); words.append(open); }
        row.append(el('b', '', { bad: '\u2715', flag: '!', proved: '\u2713' }[tone]), words);
        return row;
      }));
      pane.append(list);
    }
    if (d.testOutput && w.status === 'done') { const open = el('details'); open.open = state.details || d.testOutput.length < 500; open.append(el('summary', '', 'What the tests said'), el('pre', '', d.testOutput)); pane.append(open); }
    return;
  }
  // Done: what came of it, and what is still there
  if (flow.sure === r.runId) { by('On the separate copy'); head('Discard this work?'); return says('It is removed for good. Your project stays as it is.'); }
  const finished = isFinished(r, pointGone), proved = journey?.stages.find((s) => s.id === 'check')?.state === 'proved';
  if (at === 'later') { by('Not there yet'); head('What is still open is collected here'); }
  else if (w.kept) { by('In your project' + (d.commit ? ' \u00b7 ' + d.commit : '')); head(finished ? 'It is done, and the tests pass' : proved ? 'It is in your project. One thing is still yours' : 'It is in your project, but not proven'); says(w.summary.changed); }
  else if (at === 'you') { by(proved ? PROVED : 'Not proven'); head(proved ? 'It is ready. Keep it?' : 'It is there, but nothing proves it works'); says(w.summary.changed); }
  else { by(who); head(w.summary.changed); says(w.summary.proof); }
  if (r.workProblem) says(r.workProblem);
  briefPane(pane, r, at);
  if (w?.kept && keptThing()) pane.append(keptThing());
}
/** Everything technical about the work, folded up. */
function workFacts(pane, r) {
  const w = r.work, d = w.details || {}, more = el('details');
  more.append(el('summary', '', 'Details'), ...[
    d.branch && say('Branch: ', 'Separate version: ') + d.branch, d.commit && say('Commit: ', 'Saved as: ') + d.commit, d.folder && 'Folder: ' + d.folder,
    d.leftOut && say('Not included: changes in your own folder that you had not committed yet.', 'Not included: your newest changes, because they were not saved as a version yet.'), d.reason,
  ].filter(Boolean).map((text) => el('div', '', text)));
  if (standaloneCfg && !w.kept && w.copies?.length) for (const b of editorButtons(r.runId)) { b.classList.add('btn'); more.append(b); }
  if (more.children.length > 1) pane.append(more);
}
/** What is still open, in the groups somebody can act on. */
function briefPane(pane, r, at) {
  const groups = closingBrief(r, pointGone), waits = Boolean(r.work && !r.work.kept && (r.work.copies || []).length) || r.work?.status === 'working' || !r.work;
  const go = (i) => (pointBusy(i.key) ? openWork({ runId: pointBusy(i.key).runId }) : i.act === 'changes' ? (r.work?.kept ? openStage('check') : openChanges(r)) : i.act === 'again' ? openStage('work') : i.act === 'ask' ? talkAbout(r, i.text) : i.act === 'answers' || !i.key?.includes('#warned') ? openStage('answers') : readSeat(i.by, Number(i.key.split('#warned')[1])));
  for (const g of groups) {
    const box = el('section', 'brief-group'), top = el('div'), title = el('h4', '', g.title), needed = g.items.filter((i) => i.needed).length;
    title.append(el('small', '', needed ? needed + ' still needed' : g.id === 'small' ? 'optional' : r.work ? 'not part of this work' : ''));
    top.append(title);
    const able = g.items.filter((i) => i.act === 'fix' && !pointBusy(i.key)).slice(0, 8), again = g.items.find((i) => i.act === 'again');
    const b = el('button', 'btn', again ? g.button : g.id === 'decide' ? (g.items.length > 1 ? g.button : 'Review decision') : able.length ? (g.id === 'small' && able.length === 1 ? 'Fix this' : g.button) : 'Keep for later');
    b.type = 'button';
    if (g.id === 'decide') b.onclick = () => go(g.items[0]);
    else if (again) b.onclick = () => doNext(r, b);
    else if (able.length) {
      const who = able.map((i) => fixerFor(r, i.key)).find((x) => x?.id === 'opus') || fixerFor(r, able[0].key);
      b.disabled = waits;
      b.title = waits ? 'First the work that is there now' : (who?.name || 'A member') + ' does it on a separate copy. You decide whether to keep it.';
      b.onclick = () => fixPoints(able.map((i) => i.key), who, b);
    } else {
      b.disabled = g.items.every((i) => keptPoints.has(r.runId + '#' + i.text) || pointBusy(i.key));
      if (b.disabled) b.textContent = 'Kept';
      b.onclick = async () => { for (const i of g.items) if (!keptPoints.has(r.runId + '#' + i.text)) await keepPoint(b, i.text); };
    }
    if (standaloneCfg) top.append(b);
    box.append(top, ...g.items.slice(0, 8).map((i) => {
      const row = el('button', 'stage-row'), words = el('span', '', i.text), busy = pointBusy(i.key);
      row.type = 'button';
      row.style.setProperty('--at', i.needed ? 'var(--amber)' : 'var(--muted)');
      const note = [busy ? busy.words : i.by && ownName(i.by), !busy && i.looked === 'yes' ? 'looked up, and true' : ''].filter(Boolean).join(' \u00b7 ');
      if (note) words.append(el('small', '', note));
      row.append(el('b', '', i.needed ? '!' : '\u00b7'), words);
      row.onclick = () => go(i);
      return row;
    }));
    pane.append(box);
  }
  if (groups.some((g) => g.items.some((i) => i.key)) && r.work) pane.append(el('p', 'said-foot', 'What members saw comes from before the work. Nobody has looked at it again since.'));
}
const fixerFor = (r, key) => nowFixes[key] || (key.includes('#warned') ? r.fixers?.warned?.[Number(key.split('#warned')[1])] : r.fixers?.agreed?.[Number(key.split('#agreed')[1])]) || null;
/** Something only the person can say goes to the talk about this answer, with the words already there. */
function talkAbout(r, text) {
  state.tablePlayback = false;
  beginFollowUp();
  const field = flowEl('northStar');
  state.objective = field.value = 'About this: "' + text + '" ';
  renderAll();
  drawFlow();
  field.focus();
  field.setSelectionRange?.(field.value.length, field.value.length);
}
/** The yes to a step, a second try, or a fix that was found. One press, and the work starts where it can be seen. */
async function doNext(r, b) {
  if (b) Object.assign(b, { disabled: true, textContent: 'Starting\u2026' });
  await approveWork(r, resolveGuidedNextAction(r));
  flow.buttons = flow.shown = '';
  if (r.work?.status === 'working') {
    Object.assign(flow, { behind: '', stage: null });
    state.saidBy = null;
    copySeen(r.runId, { work: r.work, folder: state.repoPath, now: null });
    watchWork(r.runId);
  }
  renderAll();
}
/** The buttons of a stage. What to do next is the first one, wherever somebody is. */
function stageButtons(r, id) {
  const w = r.work, done = w?.status === 'done', files = done && w.details?.changedFiles?.length && w.copies?.length;
  const settle = (choice) => async () => { flow.sure = ''; const row = flowEl('flowDo'); await finishWork(r, choice, row); flow.buttons = flow.shown = ''; flow.stage = null; renderAll(); };
  if (flow.sure === r.runId) return [['Yes, discard it', settle('discard'), 'primary'], ['Go back', () => { flow.sure = ''; renderAll(); }]];
  const ask = ['Ask a follow-up', flowDid('playbackFollowUpBtn')];
  if (!standaloneCfg) return [['The next step', () => openStage('next')]];
  if (!w) return [...(nextOf(r).type === 'do_work' && nextOf(r).executable ? [['Do it \u2192', (b) => doNext(r, b), 'primary']] : [['The next step', () => openStage('next'), 'primary']]), ask];
  if (w.status === 'working') return [['Ask something else', flowDid('railNewBtn')]];
  const first = w.kept ? (leadNow() ? ['Ask your Lead what comes next', () => whatIsNext(r), 'primary'] : [...ask, 'primary']) : w.next ? ['Go ahead \u2192', (b) => doNext(r, b), 'primary', w.nextWorker ? w.nextWorker.name + ' does it on a separate copy.' : ''] : w.canRetry ? ['Try again \u2192', (b) => doNext(r, b), 'primary'] : w.copies?.length ? ['Keep it', settle('keep'), 'primary'] : [...ask, 'primary'];
  return [first, files && ['See what changed', () => openChanges(r)], first[0] !== ask[0] && (w.kept || !files) && ask, !w.kept && w.copies?.length && ['Discard', () => { flow.sure = r.runId; flow.stage = { run: r.runId, id: 'done' }; flow.behind = ''; renderAll(); }, 'plain']].filter(Array.isArray);
}
/** The line in small, for a question in a list. A stage with something open is a way right to it. */
function miniPath(item) {
  if (!item.path || item.path.stages.length < 4) return null;
  const line = el('span', 'flow-mini'), ids = Object.keys(STAGE_WORDS), at = item.path.stages;
  line.title = ids.filter((id, i) => at[i] !== 'later').map((id) => STAGE_WORDS[id] + ({ bad: ': went wrong', flag: ': needs a look', you: ': waits for you', now: ': going on now', proved: ': proven' }[at[ids.indexOf(id)]] || '')).join(' \u00b7 ');
  at.forEach((is, i) => {
    const dot = el('i');
    dot.dataset.state = is;
    if (is === 'bad' || is === 'flag') { dot.style.cursor = 'pointer'; dot.onclick = (e) => { e.stopPropagation(); openWork({ ...item, stage: ids[i] }); }; }
    line.append(dot);
  });
  return line;
}
`;

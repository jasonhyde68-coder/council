/**
 * A whole session as one page to keep, print or hand to another AI: the talk with the Lead, every answer of the Council, and
 * what came of it. Page one is enough by itself: where it ended, what was done and what was found. Then everything that was said.
 *
 * It says only what was saved. A point nobody looked up is called that, and a model without an exact name is called that too.
 */
import path from 'node:path';
import { scanSecrets } from './context.mjs';
import { readWork } from './do-work.mjs';
import { alonePoints, readFinds, withAdded } from './finds.mjs';
import { loadChats } from './lead-chat.mjs';
import { splitPoint } from './still-needed.mjs';
import { whoAnswered, whoSaid } from './own-service.mjs';
import { openQuestions } from './put-together.mjs';
import { getDefaultRunsDir, listRecentRuns, loadSavedRun } from './synthesizer.mjs';

/** Every answer and every message that belong together, oldest first, from any one of them. */
export function sessionOf({ repo, runId = '', chatId = '', councilHome, runsDir = getDefaultRunsDir() }) {
  const all = listRecentRuns({ limit: Infinity, runsDir }), known = new Map(all.map((r) => [r.runId, r]));
  const newest = (id) => { for (let next; (next = all.find((r) => r.replaces === id)); ) id = next.runId; return id; };
  const folder = (dir) => (!dir || dir === '__general__' ? '__general__' : path.resolve(dir).toLowerCase());
  const chats = loadChats(repo, councilHome), mine = new Set(), talks = new Set();
  const addTalk = (chat) => {
    if (!chat || talks.has(chat)) return;
    talks.add(chat);
    for (const t of chat.turns) for (const id of [t.runId, t.workRunId]) if (id) addRun(id);
  };
  const addRun = (from) => {
    const id = newest(from), run = known.get(id);
    if (mine.has(id) || !run || folder(run.workspacePath) !== folder(repo)) return;
    mine.add(id);
    if (run.parentRunId) addRun(run.parentRunId);
    addTalk(chats.find((c) => c.turns.some((t) => [t.runId, t.workRunId].some((x) => x && newest(x) === id))));
    for (const r of all) if (r.parentRunId && newest(r.parentRunId) === id) addRun(r.runId);
  };
  if (chatId) addTalk(chats.find((c) => c.id === chatId));
  if (runId) addRun(runId);
  const step = new Map();
  const turns = [...talks].flatMap((c) => c.turns).filter((t) => !t.runId).map((t) => { if (t.workRunId) step.set(newest(t.workRunId), t); return { at: t.at, turn: t }; });
  // A step from the chat is saved as an answer too. It was said in the chat, so only its work is new.
  const runs = [...mine].filter((id) => !step.has(id)).map((id) => {
    const run = loadSavedRun(id, { runsDir }), finds = readFinds(id, { runsDir });
    return { at: run.createdAt, run: { ...withAdded(run, finds), runId: id }, finds, work: readWork(id, { runsDir }) };
  });
  for (const [id, turn] of step) turns.find((t) => t.turn === turn).work = readWork(id, { runsDir });
  return { repo, open: [...talks].flatMap((c) => c.open || []), said: [...turns, ...runs].sort((a, b) => String(a.at).localeCompare(String(b.at))) };
}

const modelOf = (model) => (!model || /^default$/i.test(model) ? 'model unconfirmed' : /^(opus|sonnet|haiku|fable)$/i.test(model) ? `${model}, version unconfirmed` : model);
const nameOf = whoSaid;
const stepOf = (e) => (e.run ? e.run.synthesis?.do_first : e.turn.next) || '';
const HOLDS = { yes: 'It holds', no: 'Not so', idea: 'An idea, nothing to look up', unclear: 'Not certain' };
const workLine = (w) => (!w ? '' : w.kept ? 'Done, and kept in the project.' : w.status === 'working' ? 'Being done when this was saved.'
  : w.status === 'done' ? 'Done in a separate copy, not kept yet.' : 'Started, but it did not finish.');

/** The session as one web page without anything from outside. Every text goes through `t`, which hides keys and passwords first. */
export function sessionPage(session, { now = new Date() } = {}) {
  let hidden = 0;
  const t = (text) => {
    const seen = scanSecrets(String(text ?? ''), true);
    hidden += seen.findings.reduce((sum, f) => sum + f.count, 0);
    return seen.text.replaceAll('<REDACTED_SECRET>', '[hidden]').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  };
  const inline = (text) => t(text).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  /** Headings, lists, tables, code and bold. Everything else stays as it was written. */
  const prose = (text) => String(text || '').split(/```[^\n]*\n?/).map((part, i) => {
    if (i % 2) return `<pre>${t(part.trimEnd())}</pre>`;
    let out = '', lines = [], list = '', table = false;
    const flush = (keep = '') => {
      if (lines.length) out += `<p>${inline(lines.join('\n')).replaceAll('\n', '<br>')}</p>`;
      lines = [];
      if (list && list !== keep) { out += `</${list}>`; list = ''; }
      if (table && keep !== 'table') { out += '</table>'; table = false; }
    };
    for (const l of part.split('\n')) {
      const item = l.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.+)/), head = l.match(/^\s*#{1,6}\s+(.+)/), row = l.match(/^\s*\|(.+)\|\s*$/);
      if (item) {
        const kind = item[1] ? 'ul' : 'ol';
        flush(kind);
        if (!list) { out += item[1] ? '<ul>' : `<ol start="${Number(item[2])}">`; list = kind; }
        out += `<li>${inline(item[3])}</li>`;
      } else if (row) {
        flush('table');
        if (!table) { out += '<table>'; table = true; }
        if (!/^[\s:|-]+$/.test(row[1])) out += `<tr>${row[1].split('|').map((c) => `<td>${inline(c.trim())}</td>`).join('')}</tr>`;
      } else if (head) { flush(); out += `<h4>${inline(head[1])}</h4>`; }
      else if (l.trim()) { if (list || table) flush(); lines.push(l.trim()); }
      else flush();
    }
    flush();
    return out;
  }).join('');
  const day = (at) => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const hour = (at) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const part = (name, html) => (html ? `<h4>${name}</h4>${html}` : '');
  const list = (items) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');
  const doubt = (run) => { const a = run?.synthesis?.case_against; return a?.point ? `<p class="doubt"><b>What could be wrong${a.reviewer ? `, says ${t(a.reviewer)}` : ''}:</b> ${inline(splitPoint(a.point).what || a.point)}</p>` : ''; };
  const workDone = (w) => (w ? `<p class="work"><b>${workLine(w)}</b> ${inline([w.summary?.changed, w.summary?.proof, w.status === 'failed' ? w.problem : ''].filter(Boolean).join(' '))}</p>` : '');
  const checked = (find, by) => (find ? `${HOLDS[find.holds] || HOLDS.unclear}${find.holds === 'idea' ? '' : `, says ${t(by || 'a member')} who looked it up${find.where ? ` (${t(find.where)})` : ''}`}` : 'Nobody has looked it up');

  const { said } = session, last = said.findLast(stepOf), project = session.repo === '__general__' ? '' : path.basename(session.repo);
  const first = said[0]?.run?.question || said[0]?.turn?.ask || 'A session with Council';
  const oneLine = first.replace(/\s+/g, ' ').trim(), title = oneLine.length > 110 ? `${oneLine.slice(0, 108).replace(/\s+\S*$/, '')}…` : oneLine;
  const found = said.filter((e) => e.run).flatMap((e) => alonePoints(e.run).map((p) => ({ ...p, find: e.finds.points[p.i], lookedBy: e.finds.by })));
  const stands = found.filter((p) => p.find?.holds !== 'no').sort((a, b) => (b.find?.holds === 'yes') - (a.find?.holds === 'yes'));
  const who = [...new Set(said.flatMap((e) => (e.run ? (e.run.results || []).map((r) => `${nameOf(r)} (${modelOf(whoAnswered(r))})`) : [`${e.turn.by || 'The Lead'} (${modelOf(e.turn.model)})`])))];
  const done = said.filter((e) => e.work && e !== last);

  const talk = ({ turn, work, at }) => `<section class="me"><header><b>You</b> ${hour(at)}</header>${prose(turn.ask)}</section>
<section><header><b>${t(turn.by || 'The Lead')}</b> ${t(modelOf(turn.model))}</header>${turn.next ? `<div class="step"><small>Next step</small>${prose(turn.next)}</div>` : ''}${prose(turn.answer)}${workDone(work)}</section>`;
  const answer = ({ run, finds, work, at }) => {
    const s = run.synthesis || {}, alone = new Map(alonePoints(run).map((p) => [p.i, p]));
    return `<section class="me"><header><b>You asked ${run.influencedRound === 2 ? 'everyone again, with the points of the others' : 'the Council'}</b> ${hour(at)}</header>${prose(run.question)}</section>
<section><header><b>The Council</b> ${(run.results || []).length} answered${run.failures?.length ? `, ${run.failures.length} could not` : ''}</header>
<div class="step"><small>Next step</small>${prose(s.do_first)}</div>${doubt(run)}${workDone(work)}
${part('What was asked for', prose(s.deliverable))}
${part('What they agree on', list((s.agree || []).map((a) => inline(splitPoint(a.point ?? a).what || a.point || a))))}
${part('Where they disagree', list((s.conflicts || []).map((c) => `<b>${inline(c.topic)}</b>${list((c.positions || []).map((p) => `${t(p.reviewer)}: ${inline(p.stance)}`))}${c.settle_check ? `<p>What would settle it: ${inline(c.settle_check)}</p>` : ''}`)))}
${part('What single members added', list((s.only_one || []).map((o, i) => `<b>${t(o.reviewer)}:</b> ${inline(splitPoint(o.point).what || o.point)}${alone.has(i) ? ` <i>${checked(finds.points[i], finds.by)}${finds.points[i]?.note ? `: ${t(finds.points[i].note)}` : ''}</i>` : ''}`)))}
${part('What they still wanted to know', list(openQuestions(run.results).map((q) => `<b>${t(q.by.join(', '))}:</b> ${inline(q.what)}`)))}
</section>${(run.results || []).map((r) => {
    const p = r.parsed || {};
    return `<section class="member"><header><b>${t(nameOf(r))}</b> ${t(modelOf(whoAnswered(r)))}</header>${prose(p.verdict)}
${part('Its next step', prose(p.recommended_action))}${part('Its case for it', prose(p.my_case))}${part('Its best case for the other side', prose(p.case_against))}
${part('What it found', list((p.bugs_or_risks || []).map((b) => `${inline(b.issue || b)}${b.check ? `<br><small>To check: ${inline(b.check)}</small>` : ''}`)))}</section>`;
  }).join('')}`;
  };

  let today = '';
  const everything = said.map((e) => {
    const d = day(e.at), head = d === today ? '' : `<h3>${d}</h3>`;
    today = d;
    return head + (e.run ? answer(e) : talk(e));
  }).join('\n');
  const body = `<h1>${inline(title)}</h1>
<p class="about">${[project && `Project ${t(project)}`, said[0] && [...new Set([day(said[0].at), day(said.at(-1).at)])].join(' to ')].filter(Boolean).join(' · ')}</p>
${last ? `<div class="end"><small>Where it ended</small>${prose(stepOf(last))}${doubt(last.run)}${workDone(last.work)}</div>` : ''}
${done.length ? `<h2>What was done</h2>${list(done.map((e) => `${inline(stepOf(e))}${workDone(e.work)}`))}` : ''}
${stands.length ? `<h2>What was found</h2>${list(stands.slice(0, 6).map((p) => `${inline(p.what)} <i>${t(p.by)} only. ${checked(p.find, p.lookedBy)}.</i>`))}${found.length > Math.min(6, stands.length) ? `<p class="about">${found.length - Math.min(6, stands.length)} more with the answers below, also what turned out not to be so.</p>` : ''}` : ''}
${session.open.length ? `<h2>Still needed</h2>${list(session.open.map((o) => inline(o.what || o)))}` : ''}
<h2>Who answered</h2><p>${t(who.join(', '))}.${said.some((e) => e.run) ? ' Agreement is not proof: they can share a blind spot.' : ''}</p>
<h2 class="all">Everything that was said</h2>${everything}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${t(title)}</title><style>${CSS}</style></head><body>${body}
<p class="about end-note">Saved from Council on ${day(now)} at ${hour(now)}.${hidden ? ` ${hidden} ${hidden === 1 ? 'thing that looked like a key or password is' : 'things that looked like keys or passwords are'} hidden.` : ''}</p></body></html>`;
  const name = scanSecrets(oneLine, true).text.replace(/<REDACTED_SECRET>/g, '').normalize('NFC').replace(/[^\p{L}\p{N} '-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/\s+\S*$/, (cut) => (oneLine.length > 60 ? '' : cut)).trim();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return { html, text: asText(html), hidden, filename: `Council - ${name || 'session'} - ${date}.pdf` };
}

/** The same page as plain text, to paste or to open anywhere. */
const asText = (html) => html.replace(/^[^]*?<body>/, '').replace(/<li>/g, '\n- ').replace(/<br>/g, '\n').replace(/<\/td><td>/g, ' | ')
  .replace(/<h[12][^>]*>/g, '\n\n\n').replace(/<(h[34]|header|section|div|pre|table)[^>]*>/g, '\n\n').replace(/<(p|tr|ul|ol)[^>]*>|<\/(small|header|h\d|div|section|pre|ul|ol)>/g, '\n').replace(/<[^>]+>/g, '')
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim() + '\n';

const CSS = `@page{size:auto;margin:18mm 17mm 20mm;@bottom-right{content:counter(page) " of " counter(pages);font:9pt "Segoe UI",system-ui,sans-serif;color:#667}}
body{font:10.5pt/1.5 "Segoe UI",system-ui,sans-serif;color:#1b1d22;margin:0;overflow-wrap:anywhere}
h1{font:400 25pt/1.18 Georgia,serif;margin:0 0 6px}h2{font:400 16pt/1.25 Georgia,serif;margin:24px 0 8px}h3{font:400 13pt Georgia,serif;margin:20px 0 10px}h4{font-size:10.5pt;margin:12px 0 3px}
h1,h2,h3,h4,header{break-after:avoid}h2.all{break-before:page;margin-top:0}p{margin:5px 0;orphans:3;widows:3}ul,ol{margin:5px 0;padding-left:20px}li{margin:3px 0}
.about,header,small,i{color:#596070}.about{font-size:9.5pt}i{font-size:9.5pt}header{font-size:9pt;margin-bottom:3px}header b{color:#1b1d22;font-size:10pt}small{font-size:9pt}
.end{margin:20px 0;padding:14px 18px;border:1.2pt solid #c9764f;border-radius:8px;font-size:12.5pt}.end .doubt,.end .work{font-size:10.5pt}.step{margin:6px 0;padding:8px 12px;background:#f4f6f9;border-radius:6px}
section{margin:0 0 14px;padding-left:12px;border-left:2px solid #dfe3ea}section.me{padding:8px 12px;border-color:#c9764f;background:#fbf5f1}section.member{margin-left:20px}
code,pre{font:9pt/1.4 Consolas,Menlo,monospace;background:#f1f3f6;border-radius:4px}code{padding:0 3px}pre{padding:9px 11px;white-space:pre-wrap}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:9pt}td{border:1px solid #d5dae2;padding:4px 7px;vertical-align:top}tr{break-inside:avoid}.end-note{margin-top:28px}`;

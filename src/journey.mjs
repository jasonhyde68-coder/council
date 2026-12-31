/**
 * The way of one question, from what was asked to what is in the project: Ask, Answers, Next step, Work, Check, Done.
 *
 * This says where a question stands. How that looks is in journey-page.mjs, and both the big line on the main screen and the
 * small one in "Your work" go by what is said here, so they can never differ.
 *
 * The two functions below also run in the page, word for word. So they use nothing from outside, and no backticks.
 *
 * How a stage can stand:
 * - done    it is behind them
 * - proved  there is evidence: the project's own tests passed. The only one that gets a checkmark
 * - now     somebody is at it this moment
 * - you     it waits for the person
 * - bad     it went wrong
 * - flag    something here deserves a look, although it goes on
 * - later   not there yet
 */
export const STAGES = ['ask', 'answers', 'next', 'work', 'check', 'done'];

/**
 * @param q.asking   while members answer: 'hold' (it can still be taken back), 'answers', 'joining', or 'ready' (it waits for who is reading)
 * @param q.next     the type of the next step, as the answer has it
 * @param q.differ   whether members still disagree about the step
 * @param q.work     what became of the approved step, or null
 */
/** What went to the members, by name only, for the stage "Ask". Taken from what was really sent. */
export function whatWent(manifest = {}) {
  const names = manifest.includedFiles || [];
  return { files: names.slice(0, 30), count: names.length, changes: Number(manifest.diffHunks) > 0, hidden: Boolean(manifest.redacted), held: Boolean(manifest.heldBack), ...(manifest.lens ? { lens: String(manifest.lens) } : {}) };
}

export function journeyOf({ asking = '', next = '', differ = false, work = null }) {
  const w = work, d = w?.details || {};
  const long = Boolean(w) || next === 'do_work';
  const at = { ask: 'done', answers: differ ? 'flag' : 'done', next: 'you', work: 'later', check: 'later', done: 'later' };
  const say = (here) => ({ at: here, long, stages: (long ? ['ask', 'answers', 'next', 'work', 'check', 'done'] : ['ask', 'answers', 'next']).map((id) => ({ id, state: at[id] })) });
  if (asking) {
    at.ask = asking === 'hold' ? 'you' : 'done';
    at.answers = asking === 'answers' ? 'now' : asking === 'hold' ? 'later' : 'done';
    at.next = asking === 'joining' ? 'now' : asking === 'ready' ? 'you' : 'later';
    return say({ hold: 'ask', answers: 'answers' }[asking] || 'next');
  }
  if (!w) return say('next');
  at.next = 'done';
  const failedBefore = (w.tries || []).some((t) => t.tests === 'failed' || t.brokeRule) || Boolean(w.check);
  if (w.status === 'working') {
    // What went wrong stays in sight while somebody is at it again
    at.work = w.trying ? 'done' : 'now';
    at.check = w.trying ? 'now' : failedBefore ? 'bad' : (w.tries || []).at(-1)?.found ? 'flag' : 'later';
    return say(w.trying ? 'check' : 'work');
  }
  if (w.status === 'failed') {
    at.work = 'bad';
    at.check = failedBefore ? 'bad' : 'later';
    return say('work');
  }
  const changed = Boolean(d.changedFiles?.length);
  const failed = d.tests === 'failed' || d.brokeRule;
  if (w.next) {
    at.work = 'you';
    at.check = failed ? 'bad' : 'flag';
    return say('work');
  }
  if (w.canRetry) {
    at.work = 'you';
    at.check = failed ? 'bad' : 'flag';
    return say('work');
  }
  at.work = 'done';
  // Moved on since the tests ran, or the tests themselves were changed: then a pass says less
  const proved = d.tests === 'passed' && !d.editedTests && !(w.kept && d.testedAsKept === false);
  // A second look is one member's word. It takes the worry away, but it never makes a checkmark
  const look = w.look && !w.look.problem ? w.look : null, found = Boolean(look?.found?.length);
  at.check = !changed ? 'done' : found ? 'flag' : proved ? 'proved' : look && !(w.kept && d.testedAsKept === false) && !d.editedTests ? 'done' : 'flag';
  at.done = w.kept ? (at.check === 'proved' || at.check === 'done' ? at.check : 'flag') : changed || w.copies?.length ? 'you' : 'done';
  return say('done');
}

/**
 * What is still there at the end, in three groups. `needed` is what has to be settled before anyone can call it finished;
 * everything else is an improvement somebody may leave out.
 *
 * @param r       the answer, as the page has it
 * @param gone    whether a point has been dealt with since, by its key
 */
export function closingBrief(r, gone = () => false) {
  const w = r?.work, d = w?.details || {}, small = [], more = [], decide = [];
  const clean = (text) => String(text || '').replace(/^\s*\[[^\]]{1,160}\]\s*/, '').trim();
  if (w?.status === 'failed') more.push({ needed: true, act: 'again', text: w.problem || 'The work stopped before it was finished.' });
  else if (w?.next) more.push({ needed: true, act: 'again', text: w.next, by: w.worker });
  else if (w?.canRetry) more.push({ needed: true, act: 'again', text: w.summary?.proof || 'It does not work yet.' });
  else if (w?.status === 'done' && d.changedFiles?.length) {
    const look = w.look, clean = look && !look.problem && !look.found?.length;
    (look?.found || []).forEach((f, i) => {
      const key = r.runId + '#look' + i;
      if (!gone(key)) more.push({ needed: true, key, act: !w.kept ? 'look' : r.fixers?.look?.[i] ? 'fix' : 'keep', text: f.what, by: look.name, where: f.where || '' });
    });
    const seen = !look ? (d.tests === 'none' ? 'Nobody else looked at it either.' : '') : look.problem ? look.problem : clean && d.tests === 'passed' ? look.name + ' looked at it and found nothing wrong.' : ''; // its eye already says so next to a reason that nothing is proven
    const open = d.tests !== 'passed' ? {
      already_failing: 'Not proven: your tests already failed before this change.',
      timeout: 'Not proven yet: time ran out. That says nothing against the work.',
      setup: 'Not proven: the tests could not be set up.',
      rewired: 'Not proven: this change altered how your tests run.',
      text: 'Only text changed, so no tests ran.',
    }[d.tests] || 'No tests could check this.'
      : d.editedTests ? 'The tests pass, but this change rewrote or removed some of them.'
      : w.kept && d.testedAsKept === false ? 'Your project changed after the tests ran. Run them once more.' : '';
    const words = [open, seen, open && !clean && !look?.found?.length && 'Read it before you keep it.'].filter(Boolean).join(' ');
    if (words && (open || look.problem || !w.kept)) decide.push({ needed: Boolean(open) && (!clean || d.tests === 'passed'), act: 'changes', text: words });
  }
  if (w?.note && w.status === 'done' && !w.next && !w.canRetry) decide.push({ needed: true, act: 'ask', text: w.note, by: w.worker });
  const against = r?.decisionBrief?.againstStep;
  (r?.conflicts || []).forEach((c) => {
    const about = (c.positions || []).filter((p) => p.stance);
    if (about.length > 1) decide.push({ needed: Boolean(against?.length), act: 'answers', text: c.topic || about[0].stance, by: about.map((p) => p.reviewer).join(', ') });
  });
  (r?.agree || []).forEach((a, i) => {
    const key = r.runId + '#agreed' + i;
    if (a.covers?.length && !gone(key)) more.push({ key, act: r.fixers?.agreed?.[i] ? 'fix' : 'keep', text: clean(a.point), by: (a.reviewers || []).join(', ') });
  });
  (r?.onlyOne || []).forEach((o, i) => {
    const key = r.runId + '#warned' + i, seen = r.finds?.points?.[i];
    if (!o.point || seen?.holds === 'no' || (r.finds?.added || []).includes(i) || gone(key)) return;
    const big = String(o.severity).toLowerCase() === 'high', holds = seen?.holds === 'yes';
    (big ? more : small).push({ key, act: r.fixers?.warned?.[i] && (big || holds) ? 'fix' : 'keep', text: clean(o.point), by: o.reviewer || '', looked: seen?.holds || '' });
  });
  (r?.decisionBrief?.touches || []).forEach((t) => small.push({ act: 'keep', text: clean(t.point), by: t.reviewer || '' }));
  const first = (list) => list.sort((a, b) => Number(Boolean(b.needed)) - Number(Boolean(a.needed)));
  return [
    { id: 'small', title: 'Small fixes', button: 'Fix these', items: first(small) },
    { id: 'more', title: 'Needs more work', button: 'Continue working', items: first(more) },
    { id: 'decide', title: 'Only you can decide', button: 'Review decisions', items: first(decide) },
  ].filter((g) => g.items.length).sort((a, b) => Number(b.items.some((i) => i.needed)) - Number(a.items.some((i) => i.needed))); // what is still needed comes first
}

/** Never "done" while something that was required is still open. */
export const isFinished = (r, gone) => {
  const w = r?.work;
  return Boolean(w?.kept || (w?.status === 'done' && !w.copies?.length)) && !closingBrief(r, gone).some((g) => g.items.some((i) => i.needed));
};

/** The same in six letters, for the small line in "Your work". */
export const pathOf = (q) => { const j = journeyOf(q); return { at: j.at, stages: j.stages.map((s) => s.state) }; };

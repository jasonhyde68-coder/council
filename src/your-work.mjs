/** Things people call their code. Any of these means the question is about it. */
export const CODE_WORDS = /\b(?:repo(?:sitory)?|codebase|source files?|code|coding|diffs?|git|branch(?:es)?|commits?|committed|merg(?:e|ed|ing)|rebase|pull request|prs?|worktree|bugs?|buggy|debug\w*|refactor\w*|regressions?|implement\w*|functions?|methods?|endpoints?|api|sql|inject\w*|xss|csrf|auth(?:entication|orization)?|vulnerabilit\w*|security (?:holes?|issues?|risks?|problems?|flaws?)|race conditions?|memory leaks?|null pointers?|stack ?traces?|exceptions?|compil\w+|lint\w*|typescript|javascript|python|(?:unit|offline|integration|failing|broken) tests?|tests? (?:\w+ )?(?:fail\w*|pass\w*|break\w*|cover\w*)|edge cases?|migrations?|deploy\w*|backwards? compatible|lgtm)\b|\.(?:[cm]?[jt]sx?|py|go|rs|rb|php|java|cs|css|html|vue|svelte|sql)\b/i;

/** Whether a question is about what is in the folder, without naming a file. */
export function aboutMyFiles(question = '') {
  return /\b(?:this|the|my|our|these|that) (?:[\w-]+ )?(?:folder|files?|documents?|docs|notes)\b/i.test(question);
}

/** "Is this ready to ship?", "what did I break?": about the work, without naming it. Never "is this contract safe?". */
export function aboutMyCode(question = '', codeWords = CODE_WORDS) {
  const q = String(question).trim().toLowerCase().replace(/[’‘]/g, "'");
  if (codeWords.test(q)) return true;
  // "it" and "this" only count when they stand for the work itself, not for "this contract" or "before I send it"
  const it = "(?:this|that|these|everything|(?<=\\b(?:is|does|did|will|can|could|should|of|with|in|review|check|test|ship|push|release|publish|launch) )it|what (?:i|we)(?:'ve| have)? (?:did|done|changed|built|made|wrote|written)|(?:my|our|the) (?:latest |last |recent |new )?(?:work|changes?|edits?|updates?|fix(?:es)?))";
  const next = "(?:$|[?.!,;:]|(?:and|or|now|yet|please|go live)\\b|before (?:i|we|it) (?:ship|release|publish|launch|push|go|deploy|merge)|for (?:bugs?|mistakes?|problems?|issues?|errors?)|to (?:ship|release|publish|launch|push|go live|hand over))";
  const after = "(?=\\s*(?:" + next + "|(?:safe|ready|right|ok|okay|good|correct|done|finished|broken|working|works?|looks? \\w+)\\s*" + next + "))";
  const look = "\\b(?:review|check|audit|inspect|look (?:over|at|through)|test|ship|release|publish|launch|push|safe|ready|right|correct|wrong|good|ok|okay|finished|done|works?|working|br(?:eak|oke|oken)|miss(?:ed|ing)?|problems?|issues?|mistakes?|errors?|improve|better|risk(?:s|y)?)\\b";
  if (new RegExp('\\b' + it + after).test(q) && new RegExp(look).test(q)) return true;
  return /\b(?:check|review|test|inspect|look (?:at|over)|is|are|does|did)\b.*\b(?:my|the|this|these|our|latest|last|recent)\s+(?:[\w-]+\s+){0,2}changes?\b(?! (?:in|of) (?:weather|career|job|address|name)\b)/.test(q)
    || /\bdid (?:i|we) (?:break|miss|forget|mess up|get wrong)(?: (?:anything|something|here|up))*\s*[?.!]*$/.test(q);
}

/** Which of someone's work goes along with a question: "none", "head", "branch", or how many commits back ("HEAD~3"). */
export function workFor(question = '', work = null) {
  if (!work) return 'none';
  const q = String(question).toLowerCase();
  const few = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, couple: 2, few: 3 };
  const said = q.match(/\b(?:last|latest|past|previous|recent)\s+(?:(\d{1,2}|one|two|three|four|five|couple|few)\s+(?:of\s+)?)?commits?\b/);
  if (said) return work.back ? 'HEAD~' + Math.min(work.back, few[said[1]] || Number(said[1]) || 1) : work.edited.length ? 'head' : 'none';
  const whole = /\b(?:branch|merg(?:e|ed|ing)|pull request|prs?|commits?|committed|ship|release|deploy|publish|launch|go live)\b/.test(q);
  if (work.commits && (whole || !work.edited.length)) return 'branch';
  if (work.edited.length) return 'head';
  return work.back && !work.fresh.length && /\b(?:commit(?:s|ted)?|changed?|changes|merged?|broke|break|ship|release)\b/.test(q) ? 'HEAD~1' : 'none';
}

/**
 * "Did this do what you wanted?" waits for a later visit than the one the work was kept in. Once shown it stays for that
 * visit, and after that it is not asked again. The page runs this same function.
 */
export function checkInDue(item, visit) {
  return item.keptIn !== visit && (!item.askedIn || item.askedIn === visit);
}

/** "Read 12 of 99 files", so a check of some files never passes for a check of all of them. */
export function filesRead({ read = 0, total = 0, inPart = 0 } = {}) {
  const files = (n) => `${n} ${n === 1 ? 'file' : 'files'}`;
  const what = read === total ? `all ${files(total)}` : `${read} of ${files(total)}`;
  return what + (inPart ? `, ${inPart === read ? 'each' : `${inPart} of them`} in part` : '');
}

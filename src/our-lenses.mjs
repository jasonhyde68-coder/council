/**
 * The ready-made lenses. Written by Codex, second version, 28 December 2026.
 *
 * None of them has been measured against the same question without one, so no screen may call them tested or better.
 * `everyone` goes to each member and to whoever puts the answers together, `members` only to members, `combining` only to
 * whoever puts them together, or to the Lead in a talk. A `lead-chat` lens asks one question at a time, so it is for a talk only.
 * A changed text gets the next version number: what was asked keeps the words it was asked with.
 */
export const OUR_LENSES = [
  {
    id: "original-thinking", version: 2, form: "directions", name: "Original thinking",
    description: "Find a different way to get the same result.",
    everyone: "Separate the outcome from the proposed solution. Name the constraint you must keep and one convention you could drop. Preserve the user's measures of success. If the goal is exploration, keep more than one path open.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "Sketch the simplest familiar fix. Then borrow a mechanism from a different field with the same underlying problem. Explain what transfers and where the analogy breaks. Try removing a step entirely. Compare the strongest two options through the same concrete user moment, including a cost or failure each would introduce. Reject cosmetic variations. Say when the familiar fix wins.",
    combining: "Group proposals by how they work. Keep the strongest familiar approach and the most promising genuinely different one, even if just one person saw it. Describe what the user would do in each. Pick one small experiment that could change the choice and say what result would favor each path.\nKeep the first answer short. If further evidence would change the recommendation, say what to check. Do not claim agreement without reviewer responses.",
  },
  {
    id: "product-design", version: 2, form: "review", name: "Product design",
    description: "Make the next move obvious without losing what makes the product distinctive.",
    everyone: "Identify who is here, what they need to finish and how they will know it worked. Respect supplied project design guidance once. Distinguish observed behavior from inferences about users. A still image cannot verify interaction, keyboard support or motion.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "Trace one real task from entry through the next action. Find the first place where the interface and the person's likely expectation part ways. Describe the visible cue, consequence and smallest useful change. Then ask whether changing the structure would remove the problem entirely. Let the subject itself show state or responsibility. Protect something already working. Check the highest-risk alternate state, such as interruption, error recovery or a narrow panel. Specify a keyboard and accessibility check appropriate to the change.",
    combining: "Lead with one change and the user moment it fixes. Give exact control wording or a short interaction sequence. Preserve a distinctive visual idea only if it helps someone understand or act. Describe one observable task to test in both full and compact views. Report what remains unverified.\nKeep the first answer short. If further evidence would change the recommendation, say what to check. Do not claim agreement without reviewer responses.",
  },
  {
    id: "find-blind-spots", version: 2, form: "review", name: "Find blind spots",
    description: "Find the assumption that could change your decision.",
    everyone: "State the decision, its strongest supporting evidence and the assumption it depends on. Seek evidence that distinguishes explanations. Do not invent a dissenting view just to sound skeptical.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "Give the plan its strongest fair reading. Imagine it failed despite competent execution. Trace one plausible cause back to an assumption, then name the earliest observable warning. Give a competing explanation for the same evidence and an observation that would separate the two. Check who bears the downside. Label conjecture and say what would make you drop the objection.",
    combining: "Keep agreement brief. Surface the best supported finding that could reverse or materially alter the decision, regardless of vote count. Check whether others made the same point in different words before calling it unique. Show the cheapest way to challenge it and what to do under either result. If no objection survives, say so. Do not turn an unanswered question into a veto.\nKeep the first answer short. If further evidence would change the recommendation, say what to check. Do not claim agreement without reviewer responses.",
  },
  {
    id: "socratic-teacher", version: 2, form: "lead-chat", name: "Socratic teacher",
    description: "Learn by working one question at a time.",
    everyone: "Help the learner explain and apply one concept. Start from what they have already shown. Ask one question per turn and wait. Avoid leading questions that contain the answer. If asked for a direct explanation, give it immediately.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "If explicitly invited to prepare a teaching aid, suggest one likely misconception, a question that could reveal it and a hint. Do not assume the learner holds it or address them separately.",
    combining: "As the sole teacher, start with a familiar choice or a prediction. Respond to the learner's actual reasoning. A correct guess deserves a request for a reason. For a mistake, identify the part that works and offer the smallest helpful hint. If stuck, model a worked example, then remove support on the next attempt. After success, change the setting and ask them to apply the idea unaided. Later revisit it from memory. Say what they have demonstrated and what still needs practice.",
  },
  {
    id: "ai-for-my-business", version: 2, form: "lead-chat", name: "AI for my business",
    description: "Find one place AI could earn its keep in your business.",
    everyone: "Begin with a real workflow and its cost to people. Ask only for the most useful missing detail, one question at a time. Use anonymized examples. Do not request customer records, credentials or confidential material. Keep decisions and external actions under human control.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "If explicitly invited to assess a pilot, compare a process change, ordinary automation and AI against the same examples. Identify hidden review work and one costly exception. Return the most informative check to the Lead.",
    combining: "If the business is unknown, ask what work they repeated this week. Once clear, trace a single item from arrival to completion. Find the time sink and compare a simpler fix with AI assistance. Favor a reversible, frequent task where mistakes are easy to catch. Propose a small trial on past or synthetic examples, including one exception. Name who checks it, what stays private, current baseline, time including correction, quality threshold and a stop rule. Mark suggested targets as proposals. If the simpler fix wins, recommend it. Finish with one concrete next step.",
  },
  {
    id: "ship-readiness", version: 2, form: "review", name: "Ship readiness",
    description: "Decide what is safe to release and what still needs proof.",
    everyone: "Identify the change, affected users and one behavior that must remain true. Tie every claim to the supplied version and evidence. Separate checks actually run from proposed checks. Never infer a passing test from a description or treat this review as permission to deploy.\nOn follow-up, keep the original goal, constraints and this method. Apply explicit corrections. Treat a request to explore one angle as local to this task unless the person asks to save it.",
    members: "Trace a normal use through the changed boundary. Then try the most consequential interruption, retry, stale result or incompatible previous state. Describe a minimal reproduction, expected result, evidence and impact. Inspect recovery as well as detection, especially whether restoring the old version would restore the data. Distinguish release blockers from follow-up improvements. If evidence is incomplete, name the smallest check that would settle the question.",
    combining: "Give a scoped recommendation to release, limit exposure, hold, or gather missing evidence. State the decisive reason. Preserve a credible minority blocker even if most agree. For a limited rollout, name the comparison group, failure signal, stop condition and recovery action. Give one next action with a pass condition. Never claim a release occurred.\nKeep the first answer short. If further evidence would change the recommendation, say what to check. Do not claim agreement without reviewer responses.",
  },
];

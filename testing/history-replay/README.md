# From STOMEL to Council | Can we spend less time repeating ourselves?

Jason described a recurring cost of building STOMEL. He could hold the finished product in mind across sessions, yet had to keep carrying the goal, constraints and other agents' work into each new conversation. Council grew out of that experience. This pilot asks whether a shared brief helps independent reviewers find a useful next move sooner, while leaving room for a better idea.

Two decisions make the connection concrete. STOMEL needed to preserve old reasoning without making every new collaborator read thousands of lines. Council later faced a similar choice about what to carry into a review. A user's facts can be essential. An earlier recommendation can steer every reviewer toward the same answer. More memory is useful only if we choose what to bring forward.

## Hold for UX sign-off and separate approval for model use

Four retrospective reconstructions from two projects, not original transcripts or a representative sample. This pilot is separate from the [field trial](../../CASE_STUDY.md). Historical fixes are references, not the only valid answers. No real results yet.

## One question, two runs

Start with one model in two fresh sessions. Print the question once with the command below. Send it unchanged both times. One run has no lens. In the other choose the designated built-in lens through Council. Do not append lens instructions. Keep models, versions, settings, files, user words and evidence fixed. Randomize which condition goes first. No previous replies, Lead suggestions, browsing, project memory or repo access. Use No project or a clean disposable workspace. Keep this folder and the answer key unavailable to reviewers.

    node testing/history-replay/brief.mjs 01

| Case | Preselected lens |
| --- | --- |
| 01 | Original thinking |
| 02 | Product design |
| 03 | Ship readiness |
| 04 | Find blind spots |

Record the lens version and model versions. These are four different interventions. Compare within a case. Score the raw member answer separately from the combined recommendation. Hide provider and lens labels from the grader, shuffle outputs and freeze scores before revealing the mapping. Use the four checks in grader.md in order, scoring 1 for supported and 0 for missing. Record supporting words, errors, time, corrections and spend in results.csv. After unblinding, enter plain then lens marks. This example is invented.

    node testing/history-replay/score.mjs 1100 1011

This returns 2/4 versus 3/4, two gains and one loss. One pair measures an observed difference. Repeat with fresh tasks and seeds where available before attributing it to the lens.

## When does another reviewer help?

Add one matched reviewer at a time, keeping earlier blind responses frozen. Collect one plain and one lensed reply from each. Keep a same-model repetition study separate from a mixed-model study. Council currently seats seven total. An eighth requires a separate isolated matched pair. Report it as an external extension, never as an eight-seat Council decision. Do not count the comparer as an independent answer.

Before revealing the conditions, give each distinct, useful, verified finding a stable ID shared across both arms. Merge paraphrases. Require a source, a reproducible check or recorded human validation. Record unsupported claims separately. To study surprises specifically, rerun with only verified findings absent from the predeclared baseline knowledge. Keep the original prompts free of that grading key.

Copy example.json to a private results location per case and repeat. Remove the example flag. Keys are anonymous reviewer slots. Use [] for a completed reply with no verified findings. Never substitute [] for a failed or missing reply. Exclude incomplete pairs and report attrition.

    node testing/history-replay/discovery.mjs testing/history-replay/example.json

Each row estimates how often the next reviewer adds at least one new verified finding, the mean number added, and the mean cumulative total. Change is in percentage points. Row one means any finding at all. The calculation weights every possible preceding subset and next reviewer equally, equivalent to averaging every ordering of this fixed pool. These are conditional rates, not independent trials or predictions for unseen work. Report by case, then average equally across held-out tasks with matched counts. Track added cost per useful discovery and whether the comparison preserved it. A late reviewer may uncover something critical even after several low-yield additions.

Reusing replies measures independent contributions. To test final Council decisions at each supported size, run a separate fresh plain/lens pair at each size with the same roster within each pair. Do not infer decision quality from pooled findings. No automatic model calls are provided.

## Offline checks

    node --test testing/history-replay/replay.test.mjs

The real local route uses scripted stand-ins in disposable workspaces. Tests cover identical request bodies apart from lens selection, actual lens delivery and scoring through eight slots. They do not measure model performance.

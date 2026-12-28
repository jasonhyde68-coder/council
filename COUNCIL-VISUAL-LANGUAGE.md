# What the pictures mean

Council is read before it is read about. Every element below means one thing, and it means that everywhere: with any model, in any
editor, in every style, on any size of screen, for code and for everything else. Models can be swapped. What someone has learned
about working with them stays.

| Element | It means | So it never means |
| --- | --- | --- |
| Rosette | Who it is. One drawing and one color for each AI | How it is doing |
| Thread | That member takes part. It keeps the member's color | Agreement: that is a sign of its own on the thread |
| Where a thread ends | The stage that member is at | |
| Threads that meet | Council has one step to recommend | That everyone was right |
| A thread that stays behind | That member sees it differently | A mistake |
| A thread that comes back | Something is looked at again | |
| Stage | Where in the way this belongs: Ask, Answers, Next step, Work, Check, Done | |
| Movement | Somebody is at it this moment | Decoration |
| Light | This waits for you | |
| Amber with ! | This deserves a look, and it goes on | An error |
| Red with ✕ | This went wrong, right here | Somebody disagreeing with the step gets ✕ at the name as well, but never on a stage |
| Glimmer on a thread (not built yet) | That member saw something worth exploring. It stands still and waits for nobody | That something is wrong |
| Checkmark on a stage | There is evidence: the project's own tests passed | "Agrees", "Answered", "Kept" |
| Brief | What is still there at the end, and who can settle it | |

A color never says it alone. There is always a sign or a word with it.

## Three questions for anything new

1. Which of these meanings does it use?
2. Where in the way does it belong?
3. Can someone understand it and act on it without another explanation?

Something with no answer to the first two needs a very good reason to be there.

## The test

From across the room: can someone see that something went wrong, who found it, and where?

- Who found it is only said when it is true. Most failed checks are found by the project's own tests. Then the check itself is red and
  no member gets the credit. When a member found it, that member's thread ends at Check.
- A check that failed stays where it was while the work goes back, and it is still told after it passed.
- "Done" gets its checkmark only with evidence. Kept without a test that could prove it is amber.

## Where it is in the code

`src/journey.mjs` says how each stage stands. `src/journey-page.mjs` draws the stages, what belongs to each, the brief, and the small
line in "Your work". `src/flow-page.mjs` draws the members and their threads. The big line and the small one use the same rules.

# Council

**Read this first. Every new session starts here,** person or AI, whichever app you work in. It says what Council is, what is settled, and where to go next.

## What Council is

**One invocation. Multiple minds. One direction.**

Council should help people discover what they didn't know to ask, recognize what they would otherwise have missed, and finish what they started.

You ask once. Several AIs answer, and none of them sees what the others say. Council puts the answers together into **one next step**, and shows who agrees, who does not, and what only one of them saw. One press gets that step done in a separate copy of your project, and you decide whether to keep it.

It works with the AI plans or keys someone already has, even with just one. It is for everyone, from a first question to an expert's hardest one, and everyone gets the same screen.

## What Council is not

- Not a list of answers to compare yourself. The weighing is Council's work.
- Not a vote. What one member saw and can back up counts for more than what most of them assume.
- Not only for code, and not only for developers.
- Not a table with chairs. That was an earlier look.

## The words

| Word | What it means here |
| --- | --- |
| Member | One AI in the Council, with its name and exact model. Up to seven, the Lead included |
| Lead | The member someone talks things through with. It organizes and reports. It never decides who was right |
| Next step | The one thing to do now. Every answer ends in it, with a button: approve it, or tweak its words first |
| Consensus decision | What the next step is called when two or more members answered and none of them would do something else first. One member's own idea is not one, even when nobody speaks against it. Never said otherwise, and never as proof that it is right |
| Review | One question put to all members at the same time, apart from each other |
| The Weave | The members on the left, a thread from each, and the point where they meet. It says the same as the written answer: one at a glance, one by reading. If they differ, that is a mistake |
| Second round | Members see each other's points, without names, and keep or change their view. At most one |
| Lens | A way of looking that someone picks to go along with a question. Never chosen for them |
| Plan / credits | Covered by a subscription, or paid for each question |
| Table, orb, badge, chamber, Guided, Developer | Old names. They live on in the code. Do not use them for anything new |

## What decides, when you are not sure

1. **One question in, one next step out.** Anything that adds a choice, a screen or a paragraph has to earn it.
2. **The next step is always a button right there.** Nobody should have to look for what to do.
3. **Blind means blind.** No member sees another's answer before all first answers are in.
4. **What only one member saw is never lost**, however many others agree.
5. **Say only what is true.** The exact model or "unconfirmed", never a guess. No AI poses as Council. Say what was not checked.
6. **Say what speaks against it.** Every answer names its strongest objection and what nobody could check. Agreement is not proof: members can share a blind spot. Nobody here agrees just to please, not a member, not the Lead, and not an agent who works on Council.
7. **Plans and money belong to the person.** Nothing costs extra without them knowing. Real AI in a test only when the owner says so.
8. **Plain words, never talking down.**
9. **Only what is worth looking after goes in.** Passing the tests is not enough, and what is no longer used comes out.
10. **What is good stays.** The settled list in [COUNCIL-LOOK.md](COUNCIL-LOOK.md) is not up for a new opinion.

## Where to go

| You want to | Read | Then look in |
| --- | --- | --- |
| Use Council | [README.md](README.md) | |
| Change anything at all | [AGENTS.md](AGENTS.md), first | |
| Change how something looks | [DESIGN-TASTE.md](DESIGN-TASTE.md), [COUNCIL-LOOK.md](COUNCIL-LOOK.md), then [COUNCIL-VISUAL-LANGUAGE.md](COUNCIL-VISUAL-LANGUAGE.md) | `src/flow-page.mjs` (the main screen), `src/journey-page.mjs` (the stages), `src/live-page.mjs` (while members answer), `src/card-ui.mjs` (the page), `src/styles.mjs` |
| Change what members are told | The rules above, 3 to 6 | `src/providers.mjs`, `src/design-taste.mjs` |
| Change how answers become one step | The rules above, 1, 4 and 6 | `src/synthesizer.mjs`, `src/put-together.mjs`, `src/reconvene.mjs` |
| Change the talk with the Lead | | `src/lead-chat.mjs`, `src/lead-page.mjs` |
| Change how a step gets done or looked at | [SECURITY.md](SECURITY.md) | `src/do-work.mjs`, `src/second-look.mjs` |
| Change the tree of files, or how the check is shown | | `src/work-tree.mjs`, `src/tree-page.mjs`, `src/marks-page.mjs` |
| Change what is left of a plan | | `src/plan-usage.mjs`, `src/plan-row.mjs` |
| Change how Council sits in an editor or AI app | | `src/server.mjs`, `src/setup.mjs`, `src/connect-page.mjs` |
| Change what may be read or sent | [SECURITY.md](SECURITY.md) | `src/context.mjs`, `src/workspace.mjs` |
| Read or change the notes someone leaves on the page | | `council notes`, `src/page-notes.mjs` |
| Change the app and its shortcut | [desktop/README.md](desktop/README.md) | `src/web-app.mjs`, `scripts/open-council.mjs` |
| Know where it is going | [COUNCIL-DIRECTION.md](COUNCIL-DIRECTION.md): what is there, what is missing, what speaks against it | |
| Know why it was built this way | [CASE_STUDY.md](CASE_STUDY.md), and [ORIGIN.md](ORIGIN.md): the prompt it all started with | |

## Not there yet

Never write or show these as if they work today:

- Eight members. It is seven.
- Proof that a ready-made lens makes answers better. They can be used, but none was measured.
- The next question worth asking. In COUNCIL-DIRECTION.md. The fork in the line of stages is there, and shows only a member that would have done something else.
- Installers to download.

## Before an agent starts

Say these four things to the owner first, in a few short lines. It takes a minute, and it shows right away when you read something differently than it was meant:

1. What you understood the request to be.
2. What will be different for the person using Council.
3. Which settled point it touches, or none.
4. How you will know that it works.

A question, or a small fix that is plainly asked for, needs none of this.

## When two pages disagree

What the owner said last comes first, then this page, then COUNCIL-LOOK.md, then the rest. The code shows what is, not always what is meant. Do not pick a side in silence: tell the owner, and correct the page that was wrong.

This page stays at one page. What changes goes in place of what was there. History is in Git, never here.

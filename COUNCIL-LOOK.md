# How Council looks and behaves

Read [DESIGN-TASTE.md](DESIGN-TASTE.md) first. This page adds what is settled for Council. Where the two differ, this page wins.

Council gives a short version of that guide (`src/design-taste.mjs`) to every model by itself when the work is about a design. Change both together.

## Who it is for

People who are new to working with AI, and developers. Both are adults who know what they want. Guided does the weighing and leaves one obvious next step. Developer shows every detail and stays out of the way.

Plain words, never talking down: no hand-holding, no praise, no "press A to get B". The next step is always a button right there.

## It is a council, so it looks like one

Several minds sit around one table. One of them leads the room, each speaks for itself without hearing the others, and it ends in one direction with a record of who said what. Every screen is a moment of that:

| Screen | What it is at the table |
|---|---|
| Start | The question is put on the table |
| Members working | Each one is thinking at its own seat |
| Answer | What the table agreed on, and who does not agree |
| Full answer | The record: what each one said |
| Chat with the Lead | You and the head of the table |
| Models | Choosing who sits where |
| Health | Who can speak now, and how long |

A new screen gets its place in this table first. If it has none, ask whether Council needs it. This is about what people see. The words stay plain: a button says "Ask Council", never "Convene the assembly".

## Settled. Do not change these back

- The motto on the front page, word for word: **One invocation. Multiple minds. One direction.**
- One screen. The window never scrolls. Long text scrolls inside its own box, keeps its place and shows that there is more. Never "page 1 of 2", never "read more".
- A table with depth: seven seats around a rim, free seats included, the Lead at the top in gold with a crown.
- Crisp blue-gray glass in Dark and Light. The rim catches the color of each member.
- The orbs are alive inside. They move faster while a member works, and go dark and still at a limit. This is the one thing that moves at rest. No halo behind them, and nothing that flickers in step around the table.
- Every seat shows the exact model and what is left of its plan as a small gauge: yellow from 50%, red under 30%.
- The left side starts closed. The table opens clean, without earlier work on it.
- The chat opens to the whole window from the tab on its edge, and the same tab brings it back.
- New people start in Dark. After that Council opens in the style they chose.
- Alerts only for what matters. One member at most explains something, and only who works shows it.
- The Lead organizes the room and reports. It never decides who was right, and no screen may suggest that it does.

## The scale to use

It exists already. Use the names, never loose numbers.

| What | Where |
|---|---|
| Text sizes, spacing, corners, shadows | `src/polish-scale.mjs` (`--t-…`, `--s-…`, `--r-…`, `--sh-…`) |
| Colors of every style | `src/styles.mjs` (`--paper`, `--card`, `--ink`, `--muted`, `--line`, `--blaze`, `--accent`, `--green`, `--amber`, `--rose`) |
| Movement | `SPRINGS` in `src/smooth-motion.mjs` (`--menu-ease`, `--touch-ease` …) |
| Glass | `src/floating-desk.mjs` (`--island`, `--lip`, `--gleam`) |

`--blaze` is the main button and nothing else. `--green`, `--amber` and `--rose` are for state only.

## Building in this code

- The page is one long template string in `src/card-ui.mjs`. No backticks and no `${` in page code, comments included. Parts in other files use `String.raw`.
- Styles for the app window start with `.one-screen`. The card inside a chat app keeps its own look.
- Every style must work: Dark, Light, the five space styles and the color pairs. Check at least Dark, Light and one space style.
- Measure at 1536×784, 1280×720 and 375×740.
- Calm mode and "less movement" in the system switch movement off. Test both.
- Start a test copy with `COUNCIL_HOME` and `COUNCIL_RUNS_DIR` set to throwaway folders, so made-up reviews stay out of the real list.
- Look at pictures of the real page, also halfway through a movement. The browser throttles a covered window, so judge smoothness in one that is visible.

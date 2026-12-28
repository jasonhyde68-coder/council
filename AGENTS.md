# For every agent that works on Council

Claude, Codex, Gemini, or whoever comes next: read [COUNCIL.md](COUNCIL.md) first. It says what Council is. This page says how to work on it.

## Work in your own copy

Every agent has its own folder and its own branch. Two agents never change files in the same folder.

- The folder named `council` is the owner's. It follows `main` and the owner opens Council from it. Look around in it, change nothing there.
- No copy yet? Make one next to it, with your own name in both places:

  ```bash
  git fetch origin
  git worktree add ../council-<you> -b <you>/<what-it-is-about> origin/main
  ```

  Then run `npm ci` in the new folder.
- New piece of work: a new branch from `origin/main`, in your own copy.
- Leave the copies, branches and unsaved files of others alone. If you need something from them, ask the owner.
- All copies share one stash. Never use a bare `git stash` or `git stash pop`: you could take someone else's work.
- Commit, push and merge when the owner says so. Work reaches `main` through a pull request with a green check.

## Before you change how something looks

Read [DESIGN-TASTE.md](DESIGN-TASTE.md), then [COUNCIL-LOOK.md](COUNCIL-LOOK.md). What is settled there stays. Anything new answers the three questions in [COUNCIL-VISUAL-LANGUAGE.md](COUNCIL-VISUAL-LANGUAGE.md).

## Before you say it is done

- `npm test` passes.
- Start a test copy of the app with `COUNCIL_HOME` and `COUNCIL_RUNS_DIR` set to throwaway folders. Otherwise made-up reviews land in the owner's real list.
- Use the made-up members in `test/helpers/stand-ins.mjs`. Real AI costs the owner part of a plan, so ask first.
- Say what you did not check.

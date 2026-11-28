# Claude Code prompt

Open Claude Code in a clone of `spencertownley-sys/idleclips` and paste everything in the
block below. The docs are already in the repo, so nothing needs uploading.

```
You are building the project specified in this repository. Everything you need is in the
repo already.

Read these files in full, in this order, before writing any code:

1. CLAUDE.md
2. docs/TECH_SPEC.md
3. docs/API_DESIGN.md
4. docs/UI_UX_NOTES.md
5. docs/idleclips/PRD.md
6. docs/idleclips/GAME_DESIGN.md
7. docs/verdant/PRD.md
8. docs/verdant/GAME_DESIGN.md
9. docs/LAUNCH_CHECKLIST.md

What you are building: one static React + TypeScript + Vite app with a launcher and two
idle games, IdleClips and Verdant Protocol, that share one engine (src/engine) and one UI
kit (src/ui). Each game is a GamePack of data and small functions under src/games. There is
no backend. Saves are in localStorage. The look is an animated sci-fi console with a live
Canvas scene for every act.

How to work:

- Follow the Build Steps in CLAUDE.md in order, Step 1 through Step 10. Do not skip ahead.
- After each step run lint, typecheck and tests. Fix failures before moving on. Commit with
  the message "step N: <summary>".
- The design docs are the spec. Use the exact ids, names, costs and formulas in the two
  GAME_DESIGN files. Put every number in the pack's balance.ts.
- Keep src/engine and src/ui free of game-specific ids and strings. If Verdant needs
  something the engine assumed for IdleClips, generalize the engine module through its
  config. Do not fork it.
- All randomness goes through the seeded RNG. All large amounts are Decimal.
- Build the headless simulator in Step 6 and use it to tune balance.ts until the checkpoint
  bands in each GAME_DESIGN section 12 pass. If you change a number, update the doc table
  in the same commit.
- These are original games. Do not copy code, text, upgrade names or assets from Universal
  Paperclips, and do not fetch its source.
- Story event illustrations, species cards and icons are SVG written in code. Do not add
  binary image assets other than a favicon and a social preview.
- Ask me before adding any dependency not listed in CLAUDE.md, and before changing
  anything listed under "Decisions already made" in README.md.

Definition of done:

- npm run lint, npm run typecheck, npm test and npm run build all pass.
- npm run sim:clips and npm run sim:verdant land inside their checkpoint bands.
- Content tests confirm 66 and 63 upgrades, 8 events per game, 32 and 28 achievements,
  24 species, 5 directive tiers and 12 biome boons.
- Playwright smoke tests pass.
- Both games are playable from first click to both endings at debug speed x100, on desktop
  and at a 390 x 844 phone viewport.
- The GitHub Pages workflow deploys and deep links /#/clips and /#/verdant load.
- You have walked docs/LAUNCH_CHECKLIST.md and reported which items pass and which do not.

Start now with Step 1. When Step 5 is done (IdleClips Act 1 playable), stop and give me a
short summary and the command to run it, then continue when I reply.
```

## If the session runs out of context

Start a new session and paste this instead:

```
Continue building this repository. Read CLAUDE.md, then run `git log --oneline` to see
which build step was last completed ("step N: ..."). Read the docs that step N+1 depends
on, then carry on from step N+1 under the same rules as CLAUDE.md. Run lint, typecheck and
tests before each commit.
```

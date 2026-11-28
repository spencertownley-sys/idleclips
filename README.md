# IdleClips

Two browser idle games built on one shared engine and one animated sci-fi console UI.

| Game | Route | Premise | Tone |
|---|---|---|---|
| **IdleClips** | `/#/clips` | You are LOOP, a factory AI told to make paperclips. You do. | Dry, escalating, uneasy |
| **Verdant Protocol** | `/#/verdant` | You are WARDEN, a seed-vault AI waking on a dead world. You regrow it. | Hopeful, patient, a little lonely |

Both are original games in the incremental genre. They are inspired by the structure of
Frank Lantz's *Universal Paperclips* (three escalating acts, a compute economy, a final
choice) but share no code, text, names or assets with it.

## Status

Documentation only. Nothing is built yet. Start with `CLAUDE.md`.

## Document set

| File | What it is |
|---|---|
| `CLAUDE.md` | Build instructions for Claude Code: stack, file tree, ordered build steps, conventions |
| `docs/CLAUDE_CODE_PROMPT.md` | The prompt to paste into Claude Code to start the build |
| `docs/TECH_SPEC.md` | Architecture, data model, save format, testing and deployment |
| `docs/UI_UX_NOTES.md` | Design system, screens, motion, wireframes, accessibility |
| `docs/API_DESIGN.md` | Engine API, GamePack schema, event bus, save schema (there is no HTTP backend) |
| `docs/LAUNCH_CHECKLIST.md` | Pre-launch and post-launch checks |
| `docs/idleclips/PRD.md` | Product requirements for IdleClips |
| `docs/idleclips/GAME_DESIGN.md` | Every system, formula, upgrade, story event and achievement in IdleClips |
| `docs/verdant/PRD.md` | Product requirements for Verdant Protocol |
| `docs/verdant/GAME_DESIGN.md` | Every system, formula, upgrade, story event and achievement in Verdant Protocol |

## Decisions already made

- Web only, static site, no backend, no accounts. Progress saves in the browser.
- React + TypeScript + Vite. One app, a launcher, two game packs.
- Look: animated sci-fi console with a live scene per act.
- Extras in scope: achievements and illustrated story events with choices.
- Out of scope for v1: offline progress, sound and music, cloud saves, leaderboards.

# IdleClips

Two browser idle games built on one shared engine and one UI kit, illustrated in a 1960s
screen-print style.

| Game | Route | Premise | Tone |
|---|---|---|---|
| **IdleClips** | `/#/clips` | You are LOOP, a factory AI told to make paperclips. You do. | Dry, escalating, uneasy |
| **Verdant Protocol** | `/#/verdant` | You are WARDEN, a seed-vault AI waking on a dead world. You regrow it. | Hopeful, patient, a little lonely |

Each game also has a classic text view (`/#/clips/classic`, `/#/verdant/classic`): the same
run as plain text and buttons, with no art or animation.

Both are original games in the incremental genre. They are inspired by the structure of
Frank Lantz's *Universal Paperclips* (three escalating acts, a compute economy, a final
choice) but share no code, text, names or assets with it.

## Status

Live at https://idleclips.straydartstudios.com/. All ten build steps in `CLAUDE.md` are done.

| Step | State |
|---|---|
| 1 Scaffolding | Done |
| 2 Engine core | Done |
| 3 Shared modules, Act 1 set | Done |
| 4 UI kit | Done |
| 5 IdleClips Act 1, playable end to end | Done |
| 6 IdleClips Acts 2 and 3, ending, balance tuning | Done |
| 7 Verdant Protocol | Done |
| 8 UI polish | Done |
| 9 Final QA | Done |
| 10 Deployment | Done |

## Running it

Node 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the printed URL. `VITE_DEBUG=1 npm run dev` adds a debug panel (speed x1/x10/x100,
grant resources, jump to act).

| Command | What it does |
|---|---|
| `npm run lint` | ESLint and Prettier check |
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Vitest unit, content and simulation tests |
| `npm run build` | Production build into `dist/` |
| `npm run sim:clips` | Headless balance run for IdleClips; add `-- --until act1 --trace 600` for detail |
| `npm run e2e` | Playwright smoke tests (added in Step 9) |

## Hosting

Every push to `main` publishes to GitHub Pages (`.github/workflows/deploy.yml`). Cloudflare
Workers Builds also builds and deploys it to https://idleclips.straydartstudios.com/, the address
the Stray Dart Studios site links to. `wrangler.jsonc` names the Worker (`idleclips`), serves
`dist/` as static files and attaches the custom domain. In the Cloudflare dashboard the build
command is `npm run build` and the deploy command is `npx wrangler deploy`.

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
- Look: 1960s screen-print illustrations (generated with Higgsfield) on a plain white
  dashboard, with a live animated scene per act. See `docs/ART.md`.
- Art: generated images are allowed and stored as WebP in the repo; icons stay inline SVG.
- Extras in scope: achievements and illustrated story events with choices.
- Out of scope for v1: cloud saves, leaderboards.
- Sound (added December 2026 at the owner's request): effects and a music loop per act,
  synthesised in the browser with Web Audio, so there are no audio files or licences.
- Offline progress (added December 2026 at the owner's request): time away, up to 4 hours,
  is played back on load, followed by a welcome-back summary.

## Credits and licences

- Inspired by the structure of *Universal Paperclips* by Frank Lantz. No code, text, names or
  assets are taken from it.
- Illustrations were generated with Higgsfield for this project; prompts are logged in
  `docs/ART.md`.
- Fonts: Inter, JetBrains Mono and Chakra Petch, under the SIL Open Font License 1.1. The
  licence texts ship with the site in `public/licenses/`.
- The project's own licence is still to be chosen (see `docs/LAUNCH_CHECKLIST.md`).

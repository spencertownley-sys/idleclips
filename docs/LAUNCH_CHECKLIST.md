# IdleClips — Launch Checklist

One checklist for the site. Items marked (both) must be checked once per game.

## Pre-Launch: Engineering

### Code Quality

- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass on `main`
- [ ] No game-specific ids or strings in `src/engine` or `src/ui` (grep for `clip`, `sprout`, `u_`, `v_`)
- [ ] Every number in the design docs traces to a key in a `balance.ts` file
- [ ] Content tests pass: 66 and 63 upgrades, 8 events each, 32 and 28 achievements, unique ids, all reachable
- [ ] Determinism test passes: same seed and actions give the same state hash
- [ ] `VITE_DEBUG` is off in the production build and the debug panel is tree-shaken out

### Security

- [ ] No network requests at runtime (check the browser network panel after load)
- [ ] Content Security Policy meta tag present and no violations in the console
- [ ] Save import rejects malformed and oversized input (over 1 MB) without throwing
- [ ] `npm audit` shows no high or critical issues

### Performance

- [ ] Bundle under 250 KB gzipped for the launcher plus one game
- [ ] 60 fps in each act's scene on a desktop with particles set to high (both)
- [ ] 30 fps or better on a mid-range phone with particles set to low (both)
- [ ] Engine step under 1 ms at Act 3 scale (both)
- [ ] CPU near idle when the tab is hidden
- [ ] No memory growth over a 30 minute session at x100 speed

### Saves

- [ ] Autosave fires every 15 s and on tab hide
- [ ] Reload restores the exact state, including mid-battle and mid-tournament (both)
- [ ] Export then import on another browser restores the run (both)
- [ ] A save from each earlier schema version loads through migrations
- [ ] Wiping one game's save leaves the other game's save and all prestige intact

### Monitoring & Observability

- [ ] Error boundary shows a readable screen with "Copy report" and "Reload"
- [ ] A thrown error inside one engine module does not stop the loop

## Pre-Launch: Product

### UX

- [ ] A new player makes a first machine in under 60 s with no instructions (test with 3 people, both)
- [ ] Full playthrough at x100 debug speed reaches both endings (both)
- [ ] Simulation hits every checkpoint band in GAME_DESIGN §12 (both)
- [ ] No stretch longer than 8 minutes with nothing new to buy in the simulation log (both)
- [ ] Every failsafe can be triggered and resolves the stuck state (both)
- [ ] All 5 Directive tiers and all 12 biome boons apply their effects
- [ ] All 16 story events fire once, pause the engine, and apply the chosen effect
- [ ] Every achievement can be earned; hidden ones stay hidden until earned
- [ ] Phone portrait: BigButton reachable by thumb, no horizontal scroll, tab bar never covers a button
- [ ] Reduced motion setting removes particles, shake and long transitions

### Onboarding

- [ ] First 30 seconds show only the scene and the BigButton
- [ ] Each new panel arrives with an animation and a log line
- [ ] The launcher makes it obvious the two games are separate

### Legal & Compliance

- [ ] README credits *Universal Paperclips* by Frank Lantz as the inspiration
- [ ] No text, names, numbers tables or code copied from the original game
- [ ] Font licences (SIL OFL) included
- [ ] LICENSE file chosen and added
- [ ] No analytics, cookies or trackers, so no consent banner is needed

## Pre-Launch: Infrastructure

- [ ] GitHub Pages source set to GitHub Actions
- [ ] Deploy workflow succeeds from a clean clone
- [ ] Site loads at `https://spencertownley-sys.github.io/idleclips/` with correct asset paths
- [ ] Deep links `/#/clips` and `/#/verdant` load directly
- [ ] Favicon, page title, description and a social preview image are set
- [ ] Optional: custom domain `CNAME` and HTTPS enforced

## Launch Day

- [ ] Tag `v1.0.0`
- [ ] Play 10 minutes of each game on the live URL, desktop and phone
- [ ] Confirm a save made before the final deploy still loads
- [ ] Share the link

## Post-Launch (First 2 Weeks)

- [ ] Collect feedback from at least 5 players per game: where they stalled, where they quit
- [ ] Compare reported times with the simulation bands and retune `balance.ts`
- [ ] Fix any save bug before anything else; add a migration test for it
- [ ] Decide on Phase 2 order: offline progress, sound, contracts

## Ongoing

- [ ] Bump the save version and add a migration with every state shape change
- [ ] Keep the design docs and `balance.ts` in step; the docs are the spec
- [ ] Re-run both simulations after every balance change

# IdleClips — Launch Checklist

One checklist for the site. Items marked (both) must be checked once per game.

## Pre-Launch: Engineering

### Code Quality

- [x] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass on `main` (CI on the merge commit)
- [x] No game-specific ids or strings in `src/engine` or `src/ui` (grep for `clip`, `sprout`, `u_`, `v_`) (only the `PackId` type and a test fixture name the packs)
- [x] Every number in the design docs traces to a key in a `balance.ts` file (content tests check every upgrade has a cost row; tuned values recorded in each GAME_DESIGN §12)
- [x] Content tests pass: 66 and 63 upgrades, 8 events each, 32 and 28 achievements, unique ids, all reachable
- [x] Determinism test passes: same seed and actions give the same state hash
- [x] `VITE_DEBUG` is off in the production build and the debug panel is tree-shaken out (debug actions are also refused by the engine without the flag)

### Security

- [x] No network requests at runtime (check the browser network panel after load) (asserted in the Playwright smoke tests)
- [x] Content Security Policy meta tag present and no violations in the console (smoke tests fail on any console error; fonts are never inlined as `data:` URLs, which the CSP would block)
- [x] Save import rejects malformed and oversized input (over 1 MB) without throwing (unit test and smoke test)
- [x] `npm audit` shows no high or critical issues (0 vulnerabilities)

### Performance

- [x] Bundle under 250 KB gzipped for the launcher plus one game (about 184 KB for either game)
- [ ] 60 fps in each act's scene on a desktop with particles set to high (both) (needs a real desktop; not measurable in headless CI)
- [ ] 30 fps or better on a mid-range phone with particles set to low (both) (needs a real phone)
- [x] Engine step under 1 ms at Act 3 scale (both) (0.010 ms IdleClips, 0.015 ms Verdant per 50 ms step)
- [x] CPU near idle when the tab is hidden (engine drops to a 1 s interval and the scene stops drawing; not profiled)
- [ ] No memory growth over a 30 minute session at x100 speed (IdleClips flat at about 16 MB over 6 minutes; Verdant flat at about 17 MB over 14 minutes, after one earlier run stepped up once by about 6 MB as later content loaded; a full 30 minutes not run)

### Saves

- [x] Autosave fires every 15 s and on tab hide
- [ ] Reload restores the exact state, including mid-battle and mid-tournament (both) (mid-game state hash round trip tested for both; mid-battle and mid-tournament not tested separately)
- [x] Export then import on another browser restores the run (both) (Playwright, fresh browser context)
- [x] A save from each earlier schema version loads through migrations (version 0)
- [x] Wiping one game's save leaves the other game's save and all prestige intact

### Monitoring & Observability

- [x] Error boundary shows a readable screen with "Copy report" and "Reload"
- [x] A thrown error inside one engine module does not stop the loop

## Pre-Launch: Product

### UX

- [ ] A new player makes a first machine in under 60 s with no instructions (test with 3 people, both) (needs people; the scripted player takes 0:50 in both games)
- [x] Full playthrough at x100 debug speed reaches both endings (both) (`e2e/endings.spec.ts`, desktop and 390 x 844)
- [x] Simulation hits every checkpoint band in GAME_DESIGN §12 (both) (seeds 1 to 3)
- [x] No stretch longer than 8 minutes with nothing new to buy in the simulation log (both) (longest 4:34 IdleClips, 3:54 Verdant)
- [x] Every failsafe can be triggered and resolves the stuck state (both)
- [x] All 5 Directive tiers and all 12 biome boons apply their effects (each is offered and chosen in a full scripted run; effects read from `balance.ts`)
- [x] All 16 story events fire once, pause the engine, and apply the chosen effect (full scripted run of each game)
- [ ] Every achievement can be earned; hidden ones stay hidden until earned (the idle run earns 21 of 32 and 18 of 28; every flag the rest read has a writer, and the ending ones are tested; not each one earned in play)
- [x] Phone portrait: BigButton reachable by thumb, no horizontal scroll, tab bar never covers a button (375 x 667 and 390 x 844)
- [x] Reduced motion setting removes particles, shake and long transitions

### Onboarding

- [x] First 30 seconds show only the scene and the BigButton
- [x] Each new panel arrives with an animation and a log line
- [x] The launcher makes it obvious the two games are separate

### Legal & Compliance

- [x] README credits *Universal Paperclips* by Frank Lantz as the inspiration
- [x] No text, names, numbers tables or code copied from the original game (the original's source was never fetched)
- [x] Font licences (SIL OFL) included (`public/licenses/`)
- [ ] LICENSE file chosen and added (owner's choice)
- [x] No analytics, cookies or trackers, so no consent banner is needed

## Pre-Launch: Infrastructure

- [x] GitHub Pages source set to GitHub Actions
- [x] Deploy workflow succeeds from a clean clone (CI checks out fresh on every run; the first deploy from `main` succeeded)
- [x] Site loads at `https://spencertownley-sys.github.io/idleclips/` with correct asset paths (no 404s, no console errors, desktop and 390 px)
- [x] Deep links `/#/clips` and `/#/verdant` load directly
- [x] Favicon, page title, description and a social preview image are set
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
- [ ] Decide on Phase 2 order: per-season sound, challenge runs (sound, offline progress and timed
      contracts shipped)

## Ongoing

- [ ] Bump the save version and add a migration with every state shape change
- [ ] Keep the design docs and `balance.ts` in step; the docs are the spec
- [ ] Re-run both simulations after every balance change

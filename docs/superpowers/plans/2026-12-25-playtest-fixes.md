# Playtest Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkboxes.

**Goal:** Make IdleClips finishable in one sitting without getting stuck.
**Architecture:** Optional config on shared engine modules; two new modules (`advisor`, `frenzy`); pack data for IdleClips.
**Spec:** docs/superpowers/specs/2026-12-25-playtest-fixes-design.md

## Global Constraints
- No new dependencies. TypeScript strict, no `any`, named exports. Seeded RNG only.
- `engine/` and `ui/` hold no pack ids. Verdant behaviour changes only in advice bar and holding.
- Content ids and counts (66 upgrades) stay as they are.

## Review Focus
1. A held button that disables or unmounts mid-hold must stop repeating.
2. A save already in Act 3 with a huge Unbent population must recover, not stay lost.
3. A clip rush ignored, paused, or cut off by an act change must end cleanly.
4. A token clicked twice, or after it vanished, pays nothing extra.
5. A save from before this release loads (new system slices are created on demand).

### Task 1: Hold to repeat
Files: `src/ui/hooks.ts`, `RadialDesigner.tsx`, allocate buttons, `MarketDesk.tsx`, classic buttons; test `src/ui/hooks.test.ts`.
Produces: `useHoldRepeat(fn)`; `repeatDelay(n: number): number` (125 ms falling to 33 ms).
- [ ] test `repeatDelay(0) === 125`, `repeatDelay(100) === 33`; implement; stop on window pointerup/blur; apply; commit.

### Task 2: Act 3 safety
Files: `engine/modules/probes.ts`, `clips/world.ts`, `balance.ts`, `upgrades.ts`, `pack.ts`; test `clips/act3.test.ts`.
Produces: probes config `enemyLimit?(s, alive): Decimal`, `purge?: {buyId, currency, cost(s), fraction}`.
- [ ] tests: unbent 1e30 with 1e9 seeders falls to <= limit in one step; `picket` removes 75%; Arms unlocked without `u_arms`; `f_regroup` appears under 1000 seeders after exploring, restores seeders, clears unbent.
- [ ] implement; `u_arms` becomes +2 free Arms levels. Limit: max(200_000, alive x 0.5). Commit.

### Task 3: Advice bar and briefings
Files: `engine/modules/advisor.ts`, `clips/advice.ts`, `verdant/advice.ts`, `ui/components/AdviceBar.tsx`, both views; widget `caption?`; test `advisor.test.ts`, `clips/advice.test.ts`.
Produces: `advisor({tips: TipDef[]})`, snapshot `minigames.advisor: {id,text,tone}|null`; `pack.text['brief.N']`.
- [ ] tests: first matching tip of the act wins; act 3 with survey 0 gives `explore` tip.
- [ ] implement; bar shows tip, else the goal's hint; briefing open until dismissed per act. Commit.

### Task 4: Clip rush
Files: `engine/modules/frenzy.ts`, `clips/engage.ts` or `pack.ts`, `ui/components/ClipRush.tsx`; test `frenzy.test.ts`.
Produces: `frenzy(config)`; click targets `frenzy.start`, `frenzy:<n>`; snapshot `minigames.frenzy`.
- [ ] tests: offered after `firstAfter`; ignored offer expires; catching pays value x unit once; same token again is rejected; ends after `duration`.
- [ ] implement (values 1/5/25/100 at 60/27/11/2%, 12 s, spawn 0.45 s, lifetime 1.8 s). Commit.

### Task 5: Length
Files: `engine/sim/run.ts`, `clips/sim.ts`, `clips/balance.ts`, docs.
Produces: `--distracted` (acts 20 s in every 120 s).
- [ ] measure both players on seeds 1-3; tune until the distracted player finishes within 2 h 15 and the attentive one in 1 h 15 to 1 h 45; update bands and GAME_DESIGN. Commit.

### Task 6: Verify and ship
- [ ] typecheck, lint, unit, build, e2e (plus e2e for advice bar and clip rush), screenshots at desktop and phone, draft PR.

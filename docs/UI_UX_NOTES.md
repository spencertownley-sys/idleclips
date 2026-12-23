# IdleClips — UI/UX Design Notes

Covers the shared console UI and both games. The brief: make it feel like a game. The
original this is inspired by is unstyled text and buttons; here every number that changes
should have something on screen that moves because of it.

## 1. Design Philosophy

1. **The scene is the reward.** The top of the screen is a live picture of what the numbers
   mean. Buying a machine puts a machine in the picture.
2. **A printed page with a live picture.** Plain white panels ruled in ink, monospaced numerals,
   everything on a grid. The player is an AI looking at its own instruments.
3. **Reveal, never dump.** Panels arrive one at a time with an animation and a one-line
   log message. An empty slot is better than a disabled panel.
4. **Every press answers back.** Within 50 ms: a scale pulse on the button, a pop-up
   number, a particle in the scene.
5. **Same bones, two moods.** IdleClips is a 1960s screen-print: navy ink and signal red on white paper, hard
   easing. Verdant is the same print in forest-green ink with leaf green and gold, rounder corners,
   soft easing.
6. **Readable at a glance.** After five minutes away, the player should see in two seconds
   what is affordable. Affordable things glow; nothing else does.

## 2. Design System

### 2.1 Tokens

| Token | IdleClips | Verdant Protocol |
|---|---|---|
| `--bg` | `#FFFFFF` (paper) | `#FFFFFF` (paper) |
| `--panel` | `#FFFFFF` | `#FFFFFF` |
| `--panel-raised` | `#F6F1E6` (cream) | `#F3EFE2` (cream) |
| `--line` | `#1D2B4A` (navy ink) | `#1F3B2D` (forest ink) |
| `--text` | `#1D2B4A` | `#1F3B2D` |
| `--text-dim` | `#56607A` | `#526A5C` |
| `--accent` | `#C23A26` (signal red) | `#2E7A3D` (leaf green) |
| `--accent-2` | `#B07612` (dark mustard) | `#A8740F` (dark gold) |
| `--good` | `#2E7D4F` | `#2F6FA0` (water blue) |
| `--danger` | `#B3261E` | `#A4452C` (rust) |
| `--enemy` | `#6B4C9A` (the Unbent) | `#6F737B` (the Blight) |
| Radius | 6 px | 10 px |
| Easing | `cubic-bezier(0.2, 0, 0, 1)`, 160 ms | `cubic-bezier(0.34, 1.3, 0.64, 1)`, 220 ms |
| Glow | Flat printed offset, `0 3px 0` navy | Flat printed offset, `0 3px 0` forest |
| Headings | Inter 700 | Inter 700 |

Both packs use the paper-and-ink approach. Contrast on white: Verdant text 11:1, dim text
5.7:1, white on leaf green 5.3:1. Illustration style, palette and prompts: `docs/ART.md`.

| Token | Shared value |
|---|---|
| Font (headings) | Per pack (`fontHeading` token); Chakra Petch 600 by default |
| Font (body) | Inter 400/500 |
| Font (numbers) | JetBrains Mono 500, tabular figures |
| Spacing | 4 px base grid; panels padded 16 px; gaps 12 px |
| Component library | Custom kit in `src/ui`, built on Tailwind. No shadcn. |
| Icons | Inline SVG, one set per pack, 20 px, 1.5 px stroke |

Contrast: `--text` on `--panel` is above 12:1 in both themes; `--text-dim` on `--panel` is
above 4.5:1. Accent is never the only signal: affordable buttons also change label weight.

### 2.2 Core components

| Component | Behavior |
|---|---|
| `Panel` | Titled card. Enters by scaling from 0.96 and fading over one easing period, with a scan-line sweep (clips) or a leaf-wipe (verdant). |
| `StatRow` | Icon, label, ticking number, rate per second in dim text. Rate turns `--good` or `--danger` when positive or negative. |
| `NumberTicker` | Interpolates between snapshots in rAF. Short format by default: 1.23 M, 4.56 Qa. Full value on hover or long-press. |
| `BuyButton` | Name, owned count, cost chips. Three states: locked (dim), unaffordable (normal, progress bar under the cost shows percent saved), affordable (glow, bold label). Hold to repeat-buy. |
| `BulkSelector` | x1, x10, x100, max. One per panel, remembered. |
| `BigButton` | The act's primary click target. 96 px tall, full panel width on mobile. Press scales to 0.97; each press spawns a pop-up "+1". |
| `Meter` | Horizontal bar with ticks. Used for cycles, power, hive mood, season. |
| `Dial` | Drag or arrow keys. Used for price (clips) and share/plant (verdant). Shows the two outcomes it trades between. |
| `ResearchMap` | Pannable node graph in lanes. Nodes: hidden, locked (outline, cost shown), available (solid), affordable (glow), owned (filled, check). Edges light up when the source is owned. |
| `ChoiceModal` | 2 to 4 option cards side by side (stacked on mobile). Requires a pick; cannot be dismissed. |
| `StoryCard` | Full-screen: illustration top 55%, title, body, two buttons. Text types on at 40 characters per second; tap skips to full text. |
| `Toast` | Bottom right (top on mobile). Achievement toasts have a trophy icon and last 5 s. |
| `ConsoleStrip` | Last 3 log lines under the top bar; click to expand to 50. |
| `ActTransition` | 2.5 s full-screen wipe with the act title. |

### 2.3 Motion rules

- UI animation uses transform and opacity only.
- Numbers never jump: tickers ease to the new value over 100 ms.
- With reduced motion on: no particles, no screen shake, transitions become 120 ms fades,
  scenes render a still frame that updates once per second.
- Screen shake is reserved for three moments per game: act changes and the ending.

## 3. Screen-by-Screen Descriptions

### Screen: Launcher (`/#/`)

Two large cards side by side (stacked on mobile), each with that game's key art, title, tagline, and either **New game** or **Continue** with play
time, act and prestige count. Footer: Settings, About. No other chrome.

### Screen: Game view (shared layout)

Desktop, 1280 px and wider:

- **Top bar** (56 px): game title, act name, headline resource with a large ticker, season
  ring (verdant only), trophy button with badge, mute, settings, save indicator. On phones the
  classic-view button moves to the More tab, and Verdant drops the unit label to keep the count
  readable.
- **Scene** (left, 58% width, 16:10): the live canvas. A console strip sits under it.
- **Primary column** (right, 42%): BigButton, then a running timed opportunity (a gold-bordered
  banner: title, task, progress bar, seconds left, reward), then the "Next" goal line (the
  next thing to aim for, "have / need" and a thin bar), then panels for the current act in
  unlock order. The classic view shows the same two as text lines with ASCII bars.
- **Lower deck** (full width, tabs): Research, Compute/Mind, Mini-games, Build card.

Tablet, 768 to 1279 px: scene on top at full width, panels in two columns below.

Phone, under 768 px: scene pinned at the top at 34% of the viewport height, BigButton
directly under it, panels in one scrolling column, and a bottom tab bar with four tabs:
Make, Research, Mind, More. The BigButton stays within thumb reach.

### Screen: IdleClips scenes

| Act | Scene |
|---|---|
| 1 | A generated screen-print factory hall (`plate_shop`) with printed machine sprites (`spr_*`) on its floor, animated in code. A spool at left turns, its wire thinning as it is used. Each AutoBender is a motor housing with a swinging arm at a bench (up to 12 drawn, then a "x N" plate). MegaPresses stamp on a back row (up to 4). Clips arc from machines into a bin that heaps up; a click throws one from the foreground. Sold clips fly to a delivery truck, which makes a run every few seconds while selling. Lights dim in rows as trust rises past 50, 75 and 90. |
| 2 | A flat-printed globe drawn over a generated starfield (`plate_planet`), 12 regions. Converted regions turn to silver wire-mesh with a bright edge that sweeps as conversion advances. Foundry sprites (up to 9) stand on the globe and turn with it. A few harvester and spinner drone sprites orbit over a dot swarm whose density tracks drone count. Sun lattice satellites (up to 12) ring the globe. Power shortfall flickers the whole globe. |
| 3 | Over a generated deep-space plate (`plate_dark`): a star map that zooms out in steps as explored share passes 0.0001%, 0.01%, 1%, 10% and 50%. Explored space fills with a fine silver lattice spreading from the centre. A station marks home. Seeder probe sprites (up to 9) fly outward over cream sparks on the frontier; rogue probe sprites (up to 7) turn back from beyond it over violet sparks. Bursts pulse on the frontier during a battle. A battle strip slides up from the bottom when a battle starts. |
| End | Empty black with one blinking cursor. During the Unwinding, the UI's own panels fade one by one. |

### Screen: Verdant scenes

| Act | Scene |
|---|---|
| 1 | A generated vault hall (`plate_vault`): concrete, five hanging lamps, a long window on the right. Grow Racks are drawn on the empty floor in three rows (up to 15), sprouts on their trays taller as the canopy grows; Hydro Towers rise under the lamps. The window takes the season's colour (leaf, gold, rust, ice) and each beacon is a gold light on the far ridge. Germinating throws small green leaves from the floor. |
| 2 | A turning flat-printed globe over a night plate (`plate_thaw`), white with ice. Biome k turns green (seas blue) as the ice melted passes k / 12. Mirror Arrays ring the globe in gold; machines are cream dots. A light shortfall flickers the globe; winter darkens the night side. |
| 3 | Over a deep-space plate (`plate_sowing`): a star map that zooms out in steps as the reached share grows. Living worlds are green stars, some gold; arks are cream sparks on the frontier, Wild Worlds gold, the Blight grey. A front in progress flashes rust. |
| End | A white page, a line of soil and one sprout, swaying. After Let It Grow Wild the last litre of water is shown until the sprout is planted. |

### Screen: Welcome back

When a save is more than a minute old, a "catching up" line with a progress bar shows while
the time away is played back (up to 4 hours, usually a second or two). Then a card titled
"While you were away" lists how long it was, each resource that visibly grew (before → after),
achievements earned, a new act if one began, and, when growth stopped early, a plain note that
something ran out and that automating it keeps progress going. If a story event is waiting,
the card says the game paused for it. One button, Continue. The classic view shows the same
lines as a text box.

### Screen: Classic text view (`/#/clips/classic`, `/#/verdant/classic`)

The same game and the same save as the modern view, as plain text. Either view can be opened at
any time; the launcher card links to it ("Classic text version"), the modern top bar has a TXT
button, and the classic header has a "modern view" button.

- Black text on white in one monospace face, square bordered buttons, no art, scenes, icons or
  animation. Meters are ASCII bars, sliders are native range inputs, toggles are checkboxes.
- Header: the act's headline resource, game and act name (Verdant adds the season as text), and
  buttons for the launcher, modern view, achievements and settings.
- Body: three columns on desktop, one on phones. Column 1 holds the act's click button and the
  Make panels; column 2 the Mind, mini-game and Build panels; column 3 Research as a flat list
  of what can be researched now (failsafes first, then design order) and the last 15 log lines.
- Story events, choices and endings appear as a bordered text box above the columns, without
  illustrations or type-on. The columns dim while the game is paused for them.
- Every widget kind has a text rendering (`src/ui/classic/ClassicWidgets.tsx`), including the
  Market Desk, tournament, resonance, probe design and battle mini-games. Pack widgets supply
  text versions through `GameBundle.classic` (Verdant: the season and the Species Library).
- Settings, achievements, confirmations and toasts reuse the shared sheets with a black and
  white theme.

### Directions ("?" buttons)

Every panel title and the next goal line carry a "?" (44 px target in the game view, a square
button in the classic view). The box opens on hover with a mouse, on tap with a finger and on
keyboard focus; a click or tap keeps it open; Esc, a tap elsewhere or a scroll closes it. It
uses the popover top layer so a panel cannot clip it. A panel's box says what the panel is,
then what to do; the goal's box says how to reach it. The text is in each pack's `help.ts`.

### Screen: Research map

Lanes run left to right by branch (Production, Wire, Sales, Compute, Trust, Planet, Dark for
IdleClips; Growth, Water, Sharing, Mind, Goodwill, Thaw, Sowing for Verdant). The map opens
centred on the most recently available node. Tapping a node opens a side sheet with name,
one-line description, cost chips with have/need, and Buy. A filter chip row: All,
Affordable, Owned.

### Screen: Compute / Mind

Two columns: cores and memory (roots and rings) with + buttons and the unspent trust count;
then the cycles meter and insight ticker. Below: the build card listing Directives or boons
chosen so far.

### Screen: Mini-games

- **Market Desk** (clips only): balance, risk toggle, Deposit and Withdraw, a table of up to
  5 positions with tiny sparklines.
- **Sim Arena / Weather Table**: 2 x 2 payoff grid in the centre, eight strategy tiles
  around it, a Back selector and Run. Results animate as bars racing.
- **Resonance / Sunwell**: concentric rings (or swinging mirrors) and one large Pulse/Catch
  button. A thin gauge shows the current sum from -1 to +1.

### Screen: Probe design (Act 3)

A radial dial with one spoke per stat. Drag a spoke outward to add a point, inward to
remove. Centre shows points used out of available. Below: launch button with cost, and four
counters (alive, lost to hazards, lost to schism or wilding, lost in battle).

### Screen: Achievements

Grid of medallions, earned first. Hidden ones show "???" and a lock. Header shows
"N of M".

### Screen: Settings

Sound effects, music, reduced motion, particles (off, low, high), scene frame rate, number format, confirm big
spends, Export save, Import save, Wipe save (type the game's name to confirm).

### Choice and act pictures

IdleClips puts a picture on each Directive card (beside the text on phones, above it on wider
screens) and on each act-change screen, above the title (`games/clips/pictures.ts`).

### LOOP's portrait

IdleClips shows LOOP's camera eye beside the console log (`games/clips/mascot.ts`): curious in
the shop, busy on the planet and while an opportunity runs, cold in the dark. For a few seconds
it reacts to story choices and Directives, and looks pleased on an achievement. The classic
view and Verdant have no portrait.

### Sound

Everything is synthesised with Web Audio (`src/ui/audio`), starting at the player's first click
or key press and pausing while the tab is hidden. Effects answer the player's own actions
(press, buy, research, choice) and mark achievements, new panels, opportunities, story cards,
battles, act changes and the ending. Automatic production is silent. Each act has its own slow
generative loop (`games/<pack>/score.ts`). The top bar mutes both; M does the same.

## 4. Navigation Structure

```
/#/                Launcher
/#/clips           IdleClips game view
/#/verdant         Verdant Protocol game view
   ├─ tab: Make      (default)
   ├─ tab: Research
   ├─ tab: Mind      (Compute in clips)
   ├─ tab: More      (mini-games, build card, achievements, settings)
   └─ overlays: ChoiceModal, StoryCard, ActTransition, Settings
```

The game keeps running under every overlay except StoryCard and ChoiceModal, which pause
the engine so reading is never punished.

## 5. Key Interaction Patterns

- **First 30 seconds.** Only the scene and the BigButton are on screen. No tutorial text.
  After 5 clicks the first stat row slides in; at the first sale the price card slides in.
- **Affordability.** A slim progress bar under each cost fills as the player saves toward
  it, so waiting has a visible finish line.
- **Hold to buy.** Holding a BuyButton repeats at 8 per second after 300 ms.
- **Big spends.** Anything costing more than 50% of a resource asks once ("Spend 100
  trust?") if the setting is on. Act-ending upgrades always ask.
- **New panel.** Reveal animation, one log line, and a dot on the tab that holds it.
- **Keyboard.** Space presses the BigButton; 1 to 4 switch tabs; R opens Research; Esc
  closes sheets.
- **Stuck states.** Failsafes appear as an amber banner over the primary column.

## 6. Accessibility Notes

- All controls reachable by keyboard with a visible 2 px focus ring in `--accent-2`.
- Canvas scenes have `role="img"` and an `aria-label` that states the act and three key
  numbers, refreshed every 10 s.
- A polite live region announces new panels, achievements and log lines.
- Tickers set `aria-live="off"`; the value is readable on focus.
- Touch targets are at least 44 px.
- Color is never the only signal for state.
- Reduced motion follows the OS setting by default and can be overridden.
- Text scales with browser zoom to 200% without horizontal scrolling on the game view.

## 7. Wireframe Descriptions

### Game view wireframe, desktop

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ IDLECLIPS · Act 1 The Shop        ◆ 1,284,551 clips        🏆3  ⚙  ● saved    │
├───────────────────────────────────────────────┬──────────────────────────────┤
│                                               │ [        BEND A CLIP        ]│
│                                               │                              │
│                 LIVE SCENE                    │ ┌ SALES ───────────────────┐ │
│          (factory floor canvas)               │ │ Stock      4,210   -38/s │ │
│                                               │ │ Price   [-] $0.12 [+]    │ │
│                                               │ │ Demand   67%  ▁▂▃▅▆▅▃    │ │
│                                               │ │ Cash   $1,930   +$4.5/s  │ │
│                                               │ └──────────────────────────┘ │
├───────────────────────────────────────────────┤ ┌ MACHINES ────────────────┐ │
│ > MegaPress Line now available                │ │ AutoBender  x82   $2,480 │ │
│ > Trust increased: 14                         │ │ MegaPress   x3      $612 │ │
│                                               │ └──────────────────────────┘ │
│                                               │ ┌ WIRE ────────────────────┐ │
│                                               │ │ 18,400 m   Spool $23  ⟳  │ │
│                                               │ └──────────────────────────┘ │
├───────────────────────────────────────────────┴──────────────────────────────┤
│ [Research] [Compute] [Mini-games] [Build]                                    │
│  ○──●──●──◎──○     lanes of research nodes, pannable                         │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Game view wireframe, phone

```
┌──────────────────────────┐
│ ◆ 1.28 M clips    🏆 ⚙   │
├──────────────────────────┤
│        LIVE SCENE        │
│        (34% height)      │
├──────────────────────────┤
│ [     BEND A CLIP      ] │
├──────────────────────────┤
│ SALES                    │
│ Price  [-] $0.12 [+]     │
│ Demand 67%   Cash $1,930 │
│ MACHINES                 │
│ AutoBender x82    $2,480 │
│ MegaPress  x3       $612 │
│          (scrolls)       │
├──────────────────────────┤
│  Make  Research Mind More│
└──────────────────────────┘
```

### Verdant share dial wireframe

```
┌ SHARE OR PLANT ──────────────────────────────┐
│  Plant ◀━━━━━━━━━━━●━━━━━━━━▶ Share    62%   │
│  Canopy x1.84 → x1.97 in 5 min               │
│  Supplies +312/min        Season: Autumn 🍂  │
└──────────────────────────────────────────────┘
```

### Story card wireframe

```
┌──────────────────────────────────────────────┐
│                                              │
│           SCREEN-PRINT ILLUSTRATION          │
│                                              │
├──────────────────────────────────────────────┤
│ THE NIGHT SHIFT                              │
│ Text types on here, forty to eighty words.   │
│                                              │
│ [ Say nothing ]      [ Suggest a fund ]      │
└──────────────────────────────────────────────┘
```

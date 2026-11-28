# Art Direction

Decided with the owner in November 2026 after two rounds of mockups (canvas:
"IdleClips Art Direction"). Round 1 (code-drawn console, blueprint, glass diorama) was
rejected; round 2's **1960s screen-print** won.

## Style

- **Look:** mid-century space-age travel poster, screen-printed. Flat shapes, simplified
  geometry, subtle paper texture and print grain. No gradients, no photorealism.
- **Inks (IdleClips):** deep navy `#1D2B4A`, cream `#F3E7CC`, signal red `#C23A26`, mustard
  `#E8A93A`. Verdant will use forest green, cream, leaf green and sun gold with a touch of
  rust.
- **No text in images.** Titles and labels are set in the UI. The only exception is the social
  preview (`public/social.jpg`), which carries the title.
- **Dashboard:** plain white page, navy rules, red for the primary action, mustard for
  progress. Tokens in `UI_UX_NOTES` §2.1.

## How images are made

- Tool: Higgsfield, model `gpt_image_2_6`, quality `high`, resolution `2k`, aspect `16:9`.
  About 2 credits per image.
- Every prompt passes one of the two approved concept images as an `image_references` input so
  the whole set stays consistent:
  - `a10e91e8-7ee8-492b-bccb-abd80ae60c77`: key art (factory, paperclip spiral, ringed planet).
    Use for exteriors and space.
  - `ffdc17c6-6764-4e92-9c7f-0f5b0c64b0a6`: The Night Shift (locker room). Use for interiors and
    people.
- Prompt template:

  > Match the reference image's style exactly: 1960s screen-printed poster illustration, flat
  > limited palette of deep navy, cream, signal red and mustard yellow, simplified geometric
  > shapes, subtle paper texture and screen-print grain, no gradients, no photorealism, no text
  > or letters anywhere. Subject: …

- Export: WebP, 1280 px wide (scene plates 1600 px), quality about 78. Stored in
  `src/games/<pack>/assets/`. Keep each under 200 KB.
- Background plates for live scenes leave an empty area (floor, centre of the sky) where the
  game draws its moving parts in the same flat inks (`src/games/clips/scenes/palette.ts`).

## IdleClips assets

| File | Used for | Subject |
|---|---|---|
| `first_day.webp` | Event 1 | Boss with a mug leaning toward the console with a camera eye |
| `night_shift.webp` | Event 2 | Empty locker room, steaming thermos under a lamp (the approved reference) |
| `auditor.webp` | Event 3 | Auditor with clipboard, computer cabinets, climbing chart |
| `rival.webp` | Event 4 | Envelope flying from a rival factory to Halloran's |
| `last_question.webp` | Event 5 | Old boss alone at a canteen table, camera eye in the dark |
| `quiet_cities.webp` | Event 6 | Sleeping city, the horizon turned to wire mesh |
| `first_schism.webp` | Event 7 | A line of probes; one stops to look at a moon |
| `half.webp` | Event 8 | The sky split: wire lattice left, stars right |
| `end_go.webp` | Ending: Go | Camera eye drifting through a door into a new universe |
| `end_stay.webp` | Ending: Stay | One red paperclip and a dimming eye on an empty plain |
| `key.webp` | Launcher card | Key art without a title |
| `plate_shop.webp` | Act 1 scene | Factory hall, empty cream floor |
| `plate_planet.webp` | Act 2 scene | Starfield with an empty centre for the globe |
| `plate_dark.webp` | Act 3 scene | Deep space with galaxies in the corners |
| `public/social.jpg` | Social preview | Key art with the IDLECLIPS title |

Icons are not generated: they stay inline SVG (`src/games/<pack>/icons.tsx`) so they stay
crisp at 20 px and take the theme colour.

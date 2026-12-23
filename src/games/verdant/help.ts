/**
 * The directions behind each "?" button. For a panel: the first line says what it is, the rest
 * say what to do. For a goal: how to get there.
 */
export const PANEL_HELP: Record<string, string[]> = {
  nursery: [
    'New sprouts wait here for a moment before they are shared or planted.',
    'Planted sprouts form the canopy, which makes everything grow faster.',
    'Each sprout you germinate uses 1 L of water.',
  ],
  share: [
    'Choose what happens to new sprouts.',
    'Slide towards Share for supplies (your money). Slide towards Plant for faster growth.',
    'The valley only takes as much as Need. The two figures under the dial show what each setting gives.',
    'Plant in spring and share in autumn, when the valley needs most.',
    'A Beacon reaches another settlement and raises Need.',
  ],
  racks: [
    'Racks and towers grow sprouts for you.',
    'Buy them with supplies. Each one costs a little more than the last.',
    'Use x1, x10, x100 or Max to choose how many to buy at once.',
  ],
  water: [
    'Nothing grows without water.',
    'Press Water run to send the crew. It costs supplies, and more in summer.',
    'The Standing run research does this for you.',
  ],
  mind: [
    'WARDEN’s mind. Sap pays for research.',
    'Sprout milestones give 1 goodwill. Spend it on a Root or a Ring.',
    'Roots refill sap faster. Rings let you hold more. You need Rings for dear research.',
    'Dreams build only while sap is full. Almanac comes from the Weather Table.',
  ],
  research: [
    'Upgrades, paid for mostly with sap.',
    'The lit ones are ready to buy. On the map, tap one to read it first, then buy it.',
    'Dim ones show what you still need. New ones appear as you progress.',
  ],
  library: [
    'Species brought back from the vault. Each one makes everything grow faster, for good.',
    'Discover them with dreams, so let your sap sit full to dream.',
    'Finishing a whole shelf doubles that shelf’s bonus.',
  ],
  table: [
    'A game of forecasting that earns almanac.',
    '1. Read the sky grid. Each cell shows what the row model and column model get.',
    '2. Tap the model you think will score most. That is the one you back.',
    '3. Press Run forecast. It costs sap. Every model plays every other one.',
    'You win more almanac the higher your pick scores and the more models it beats.',
  ],
  sunwell: [
    'A timing game that gives bonus sap. It is optional.',
    'Each mirror swings between + and -. The gauge shows their total.',
    'Press Catch when the gauge is far to the right. On the left, it takes sap away.',
    'Extra sap above your limit fades after a few seconds, so spend it.',
  ],
  planet: [
    'The frozen world and what you have made of it.',
    'Ice becomes meltwater, meltwater becomes soil, soil becomes biomass, which pays for everything.',
    'Each step needs its own machine. Whichever number piles up is waiting on the next one.',
  ],
  light: [
    'Your machines run on light.',
    'Keep Supply above Demand, or everything slows down. Winter cuts supply.',
    'Mirror Arrays add light. Heat Wells store the spare for later.',
  ],
  thaw: [
    'Thaw Engines melt ice. Soil Crawlers turn meltwater into soil.',
    'Buy them with biomass. Keep the two numbers close: the Mycelium dislikes a lopsided mix.',
  ],
  groves: [
    'Groves turn soil into biomass.',
    'Buy one when soil is piling up. Buy thaw machines instead when groves are waiting.',
  ],
  mycelium: [
    'The network under the soil is waking.',
    'Slide towards Grow for more output, or towards Listen to earn spores.',
    'A spore is a free point for Roots or Rings. It rests in winter.',
    'If the tangle fills, Tend it.',
  ],
  arks: [
    'Arks that cross space and make more of themselves.',
    '1. Buy trust, then place points on the dial (drag, or use + and -). You can move them any time.',
    '2. Budding makes more arks. Hull stops them being lost. Start with both.',
    '3. Sail and Chart together reach new worlds. Both must be above zero.',
    '4. Gardeners turns what they reach into green worlds.',
    '5. Launch arks to get going.',
  ],
  blight: [
    'A grey blight pushes back. Fronts form on their own.',
    'There is nothing to press. Resolve (once researched) decides who holds.',
    'Holding a front earns vigor, which raises the limit on ark trust.',
  ],
  boons: ['The permanent boons you have picked. They are always working.'],
};

export const GOAL_HELP: Record<string, string> = {
  g_rack: 'Press Germinate, then share sprouts to earn supplies. Buy a Grow Rack when you can.',
  g_mind: 'Plant more to grow faster, buy racks, and keep water in stock.',
  g_dreaming: 'Wait for the sap meter to fill, then open Research and buy Dreaming.',
  g_library: 'Dreams build only while sap is full. Stop spending sap for a while.',
  g_doors: 'Grow more sprouts and buy research that grants goodwill.',
  g_biomes:
    'Buy thaw machines, groves and mirrors with biomass. Pick a boon each time a biome returns.',
  g_sowing: 'Fill your sap (add Rings with spores), then buy The Sowing in Research.',
  g_sky: 'Launch arks and set their dial: Budding and Hull first, then Sail and Chart.',
  g_answer: 'Open Research and buy the new nodes one at a time. They cost sap.',
};

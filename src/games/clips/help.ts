/**
 * The directions behind each "?" button. For a panel: the first line says what it is, the rest
 * say what to do. For a goal: how to get there.
 */
export const PANEL_HELP: Record<string, string[]> = {
  floor: [
    'Your stock of unsold clips, and the wire left to bend.',
    'Each clip uses 1 m of wire. If wire hits zero, production stops until you buy a spool.',
  ],
  sales: [
    'Clips in stock sell by themselves. You set the price.',
    'A lower price raises demand. A higher price earns more per clip.',
    'If stock keeps piling up, lower the price. If stock stays near zero, raise it.',
    'An Ad campaign raises demand at every price.',
  ],
  machines: [
    'Machines bend clips for you, all the time.',
    'Buy AutoBenders with cash. Each one costs a little more than the last.',
    'Use x1, x10, x100 or Max to choose how many to buy at once.',
  ],
  wire: [
    'Wire is bought by the spool, and its price drifts up and down.',
    'Buy before you run out, ideally when the price is low.',
    'The Standing order research buys wire for you.',
  ],
  compute: [
    'LOOP’s mind. Cycles pay for research.',
    'Each time you pass a clip milestone you get 1 trust. Spend it on a Core or a Memory.',
    'Cores refill cycles faster. Memory lets you hold more. You need Memory for dear research.',
    'Insight builds only while cycles are full, so let them fill now and then.',
    'Foresight comes from the Sim Arena.',
  ],
  research: [
    'Upgrades, paid for mostly with cycles.',
    'The lit ones are ready to buy. On the map, tap one to read it first, then buy it.',
    'Dim ones show what you still need. New ones appear as you progress.',
  ],
  resonance: [
    'A timing game that gives bonus cycles. It is optional.',
    'Each ring swings between + and -. The gauge shows their total.',
    'Press Pulse when the gauge is far to the right. On the left, a pulse takes cycles away.',
    'Extra cycles above your limit fade after a few seconds, so spend them.',
  ],
  market: [
    'A trading desk that can grow your cash. It is optional.',
    '1. Deposit some cash. The desk buys and sells shares on its own.',
    '2. Watch Total (cash on the desk plus shares).',
    '3. Press Withdraw to bring the Balance back. Money still Invested stays until it is sold.',
    'High risk bets everything at once and swings harder. Edge is the chance a price rises.',
    'Desk level costs foresight and raises the edge.',
  ],
  arena: [
    'A game of strategy that earns foresight.',
    '1. Read the payoff grid. Each cell shows what the row player and column player get.',
    '2. Tap the strategy you think will score most. That is the one you back.',
    '3. Press Run tournament. It costs cycles. Every strategy plays every other one.',
    'You win more foresight the higher your pick scores and the more strategies it beats.',
  ],
  matter: [
    'The raw material left, and your spare clips, which now pay for everything.',
    'Matter becomes ore, ore becomes wire, wire becomes clips.',
    'Each step needs its own machine. Whichever number piles up is waiting on the next one.',
  ],
  power: [
    'Your machines run on power from the sun.',
    'Keep Supply above Demand, or everything slows down.',
    'Sun lattices add supply. Cell banks store the spare for later.',
  ],
  drones: [
    'Harvester drones turn matter into ore. Spinner drones turn ore into wire.',
    'Buy them with spare clips. Keep the two numbers close: the Hive gets upset otherwise.',
  ],
  foundries: [
    'Foundries turn wire into clips.',
    'Buy one when wire is piling up. Buy drones instead when foundries are waiting for wire.',
  ],
  hive: [
    'Your drones have started to think together.',
    'Slide towards Work for more output, or towards Think to earn gifts.',
    'A gift is a free point for Cores or Memory.',
    'If it gets restless or tangled, the buttons below put it right.',
  ],
  seeders: [
    'Probes that cross space and make more of themselves.',
    '1. Buy trust, then place points on the dial (drag, or use + and -). You can move them any time.',
    '2. Replication makes more seeders. Shielding stops them dying. Start with both.',
    '3. Speed and Survey together explore the universe. Both must be above zero.',
    '4. Harvester, Spinner and Foundry turn what they find into clips.',
    '5. Launch seeders to get going.',
  ],
  fleet: [
    'Seeders that stopped listening. Battles with them start on their own.',
    'Arms decides who wins them. The Picket Line button destroys most of the Unbent.',
    'Winning earns renown, which raises the limit on seeder trust.',
  ],
  directives: ['The permanent perks you have picked. They are always working.'],
};

export const GOAL_HELP: Record<string, string> = {
  g_bender:
    'Press Bend a Clip. Clips sell by themselves for cash. When you can afford an AutoBender, buy it.',
  g_compute:
    'Buy more AutoBenders. Keep wire in stock, and lower the price if unsold clips pile up.',
  g_directive:
    'Trust arrives at clip milestones, so make clips faster. Spend each point on a Core or Memory.',
  g_benders: 'Keep buying AutoBenders. Use x10 or Max to buy them in batches.',
  g_press:
    'Open Research and buy the MegaPress Line. If you cannot hold enough cycles, add Memory.',
  g_release: 'Make clips faster and buy research that grants trust. A Gift to the Board helps too.',
  g_earth:
    'Buy drones, foundries and sun lattices with spare clips. Add research as it appears in Research.',
  g_depart:
    'Departure needs full cycles (add Memory with Hive gifts) and charge stored in cell banks.',
  g_universe:
    'Launch seeders and set their dial: Replication and Shielding first, then Speed and Survey.',
  g_answer: 'Open Research and buy the new nodes one at a time. They cost cycles.',
};

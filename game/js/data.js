// Vesper Reach — the fiction: world names, flavours, yields, derelict tales,
// wormhole lore and pilot ranks. All names are invented for this game; no
// real-world place, franchise or character is used.

export const SECTOR_NAME = 'Vesper Reach';
export const SHIP_NAME = 'Kestrel-9';
export const DATA_GOAL = 100;
export const SHIFT_SECONDS = 360; // six minutes a shift
export const WORLD_COUNT = 7;

/** The seven chartable worlds. Each carries its own look, yield and story. */
export const WORLDS = [
  {
    name: 'Thessaly', kind: 'Ice world', color: '#bfe3f2', dark: '#5d8ba3',
    radius: 52, data: 14, yieldType: 'data', yieldRate: 2.2, yieldLabel: 'ice cores',
    blurb: 'Glaciers hide a frozen ocean. The scanner finds old impact craters — and something metallic under the ice.',
  },
  {
    name: 'Varkesh', kind: 'Dust desert', color: '#e8b25e', dark: '#8a5f24',
    radius: 58, data: 12, yieldType: 'fuel', yieldRate: 2.6, yieldLabel: 'helium-3',
    blurb: 'Dunes the colour of rust. The upper winds carry helium-3 the skiff can drink straight from the sky.',
  },
  {
    name: 'Mire', kind: 'Ocean world', color: '#4fa8d8', dark: '#1d5a80',
    radius: 62, data: 16, yieldType: 'data', yieldRate: 2.4, yieldLabel: 'plankton blooms',
    blurb: 'One ocean, no land. Bioluminescent blooms pulse under the clouds in patterns that almost look like writing.',
  },
  {
    name: 'Kargath', kind: 'Volcanic world', color: '#e05e3a', dark: '#7e2a16',
    radius: 48, data: 15, yieldType: 'fuel', yieldRate: 3.0, yieldLabel: 'magma gas',
    blurb: 'Lava rivers braid the night side. The heat is a hazard — and a refinery, if you fly low enough.',
  },
  {
    name: 'Sable', kind: 'Ruin world', color: '#b9a8e8', dark: '#5f4f94',
    radius: 46, data: 18, yieldType: 'artifact', yieldRate: 1.0, yieldLabel: 'relics',
    blurb: 'Dead cities under dead sky. Someone built here, long before the beacons, and left their machines behind.',
  },
  {
    name: 'Pell', kind: 'Gas giant', color: '#d8e08a', dark: '#7a7d3c',
    radius: 78, data: 13, yieldType: 'fuel', yieldRate: 3.4, yieldLabel: 'hydrogen',
    blurb: 'Bands of amber cloud wider than continents. Scoop the upper atmosphere and the tanks fill themselves.',
  },
  {
    name: 'Nix', kind: 'Crystal world', color: '#8ae0d0', dark: '#2f7d6e',
    radius: 44, data: 12, yieldType: 'artifact', yieldRate: 1.0, yieldLabel: 'shards',
    blurb: 'The whole crust is one crystal, singing at a frequency the scanner can almost hum along to.',
  },
];

/** Derelict salvage: each wreck tells one story and pays out once. */
export const DERELICTS = [
  { name: 'Wreck of the Meridian', gift: 'fuel', amount: 35,
    tale: 'Her tanks are intact. You siphon 35 fuel and log her crew as lost, not forgotten.' },
  { name: 'Wreck of the Long Winter', gift: 'hull', amount: 40,
    tale: 'Spare plating, still in its cradle. Your hull knits itself back together (+40).' },
  { name: 'Wreck of the Cartographer', gift: 'data', amount: 18,
    tale: 'Her charts are half-burned but the star fixes survive. +18 survey data, and a name for the log.' },
];

/** Wormhole flavour shown when the pilot rides it. */
export const WORMHOLE_LINES = [
  'The wormhole folds the Reach like paper. You come out somewhere else entirely.',
  'Stars smear into thread. When the sky steadies, an uncharted world hangs dead ahead.',
  'A shortcut the old beacons never mapped. The far side is closer than it has any right to be.',
];

/** Pilot ranks, by survey data at the end of the shift. */
export const RANKS = [
  { min: 100, title: 'Master Cartographer', line: 'The Reach is mapped, every world named, every secret logged. The beacons will sing your name.' },
  { min: 80, title: 'Star-Charted Pilot', line: 'Almost the whole sector, charted in a single shift. The guild will want your logs.' },
  { min: 60, title: 'Seasoned Surveyor', line: 'A solid chart, a solid shift. The Reach is smaller now than it was this morning.' },
  { min: 40, title: 'Wayfinder', line: 'You found your way between the worlds, and the map is better for it.' },
  { min: 20, title: 'Stargazer', line: 'A first sketch of the sector. The rest is still out there, waiting.' },
  { min: 0, title: 'Drifter', line: 'The Reach keeps its secrets — this time. Fuel up and fly again.' },
];

export function rankFor(data) {
  for (const rank of RANKS) {
    if (data >= rank.min) return rank;
  }
  return RANKS[RANKS.length - 1];
}

/** End-screen headlines by outcome. */
export const ENDINGS = {
  charted: { kicker: 'SECTOR CHARTED', title: 'THE REACH IS MAPPED' },
  fuel: { kicker: 'ADRIFT', title: 'OUT OF FUEL' },
  hull: { kicker: 'MAYDAY', title: 'HULL BREACH — SHIP LOST' },
  time: { kicker: 'SHIFT OVER', title: 'THE BEACONS GO DARK' },
};

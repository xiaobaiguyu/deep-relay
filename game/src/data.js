// Deep Relay data tables: terrain, unit kinds, status effects, hero
// names and the three relay maps with their objectives. Pure data —
// every rule that reads these tables lives in main.js.

export const TERRAIN = {
  '.': { name: 'Seabed', cost: 1, def: 0 },
  'f': { name: 'Kelp forest', cost: 2, def: 2 },
  'h': { name: 'Rock shelf', cost: 2, def: 1, atk: 1 },
  '~': { name: 'Trench', cost: 99, def: 0 },
  'e': { name: 'Thermal vent', cost: 1, def: 0, burn: 3 },
  's': { name: 'Sonar beacon', cost: 1, def: 1, heal: 5 },
  'r': { name: 'Wreck', cost: 1, def: 2 },
};

// `strong` = clash advantage: +4 damage against those kinds (shown in forecast).
// Foe `skill` = enemy AI ability on cooldown (shockwave / hex / acid / dash / swarm).
export const KINDS = {
  warden: { name: 'Rigger', glyph: 'R', hp: 42, move: 4, rMin: 1, rMax: 1, atk: 14, def: 4, spd: 5, strong: ['stinger', 'husk'],
    skill: 'Bulkhead', skillText: 'Adjacent allies gain +3 DEF until next round.', color: '#f2b04a', dark: '#8a5a1d' },
  lancer: { name: 'Cutter', glyph: 'C', hp: 34, move: 5, rMin: 1, rMax: 2, atk: 13, def: 2, spd: 8, strong: ['spitter', 'hexer'],
    skill: 'Cutting Line', skillText: 'Strike every enemy in a straight line of 3.', color: '#57c7e3', dark: '#1f6d86' },
  archer: { name: 'Sonar', glyph: 'S', hp: 30, move: 4, rMin: 2, rMax: 4, atk: 12, def: 1, spd: 7, strong: ['stinger', 'hexer'],
    skill: 'Sonar Pulse', skillText: 'Pulse a tile and its neighbours; slows what it hits.', color: '#8fe388', dark: '#3c7a35' },
  pyre:   { name: 'Lantern', glyph: 'L', hp: 28, move: 3, rMin: 2, rMax: 3, atk: 15, def: 1, spd: 6, strong: ['brute', 'husk'],
    skill: 'Flare Nova', skillText: 'Flare-blast enemies within 2 tiles; sets them burning.', color: '#ff7a59', dark: '#96351f' },
  medic:  { name: 'Medic', glyph: 'M', hp: 33, move: 4, rMin: 1, rMax: 1, atk: 9, def: 2, spd: 6, strong: ['husk'],
    skill: 'Mend', skillText: 'Heal an ally within 3 tiles for 14 HP and cleanse status.', color: '#f6e7c8', dark: '#9a7c46' },
  husk:   { name: 'Noise Husk', glyph: 'h', hp: 22, move: 4, rMin: 1, rMax: 1, atk: 8, def: 1, spd: 4, strong: ['medic'], skill: 'Swarm',
    skillText: '+2 ATK when another noise-born stands beside its target.', color: '#9aa3b8', dark: '#454c5e' },
  stinger:{ name: 'Stinger', glyph: 's', hp: 17, move: 6, rMin: 1, rMax: 1, atk: 9, def: 0, spd: 9, strong: ['archer', 'pyre'], skill: 'Dash',
    skillText: 'Dashes 2 extra tiles when it cannot reach a diver.', color: '#c792ea', dark: '#5e3a86' },
  brute:  { name: 'Pressure Brute', glyph: 'B', hp: 40, move: 3, rMin: 1, rMax: 1, atk: 12, def: 3, spd: 3, strong: ['warden'], skill: 'Shockwave',
    skillText: 'Slams adjacent divers for 5 and shoves them back.', color: '#e05a4e', dark: '#7c271e' },
  spitter:{ name: 'Spitter', glyph: 'x', hp: 19, move: 4, rMin: 2, rMax: 3, atk: 8, def: 1, spd: 5, strong: ['warden', 'medic'], skill: 'Acid',
    skillText: 'Its spit melts armour: -2 DEF for 2 rounds.', color: '#7fd08a', dark: '#35663d' },
  hexer:  { name: 'Siren', glyph: 'X', hp: 21, move: 4, rMin: 2, rMax: 3, atk: 10, def: 1, spd: 6, strong: ['pyre', 'lancer'], skill: 'Hex',
    skillText: 'Hexes the strongest diver in range: -3 ATK for 2 rounds.', color: '#e36fb0', dark: '#7c2c58' },
};
export const STATUS_INFO = {
  burn: { icon: '♨', color: '#fb923c', text: 'burning 3/round' },
  acid: { icon: '☣', color: '#a3e635', text: '-2 DEF' },
  hex: { icon: '✧', color: '#f472b6', text: '-3 ATK' },
  slow: { icon: '◌', color: '#7dd3fc', text: '-2 MOVE' },
  mark: { icon: '◎', color: '#fde68a', text: '+2 damage taken' },
};
export const HERO_NAMES = { warden: 'Bram', lancer: 'Sera', archer: 'Tilo', pyre: 'Maren', medic: 'Odile' };

// objective: rout = silence every noise-born; charge = end 3 player phases
// with a diver on the sonar beacon (or rout); behead = down the Prime.
// events: telegraphed reinforcements arriving at the start of that round.
export const MAPS = [
  { title: 'I · The Broken Relay', goal: 'Silence the noise-born. Hold the beacon.', objective: 'rout',
    grid: ['..f....f...', '.f..~~...r.', '....~~..f..', '.h..~~..e..',
           '..r.s...h..', '.f..~~...f.', '....~~..r..', '..e....f...'],
    heroes: [['warden', 1, 3], ['lancer', 1, 4], ['archer', 0, 2], ['pyre', 0, 5], ['medic', 1, 6]],
    foes: [['husk', 8, 2], ['husk', 9, 4], ['stinger', 8, 5], ['spitter', 10, 3], ['brute', 9, 1], ['husk', 7, 6]],
    events: [] },
  { title: 'II · Kelp Hollow', goal: 'Charge the beacon: end 3 turns on it — or silence them all.', objective: 'charge', chargeNeed: 3,
    grid: ['.ff...e..f.', 'f...r...ff.', '..e..ff....', '.r.f....e.r',
           '....s..f...', 'e..f....r..', '.ff..e...f.', '..r...ff.e.'],
    heroes: [['warden', 1, 4], ['lancer', 2, 3], ['archer', 0, 6], ['pyre', 1, 2], ['medic', 0, 4]],
    foes: [['stinger', 8, 1], ['husk', 9, 3], ['hexer', 10, 2], ['brute', 8, 5], ['spitter', 10, 6], ['stinger', 7, 6], ['husk', 9, 0]],
    events: [{ round: 4, warn: 'Something fast is circling the kelp…', foes: [['stinger', 10, 0], ['stinger', 10, 7]] }] },
  { title: 'III · The Last Relay', goal: 'Behead the Pressure Prime. The rest will scatter.', objective: 'behead',
    grid: ['..r..h..r..', '.f...~~..f.', '....h~~....', '.e..r.s..e.',
           '..f....f...', '.h..~~...h.', '....~~..r..', '..r..e..f..'],
    heroes: [['warden', 2, 4], ['lancer', 1, 3], ['archer', 0, 2], ['pyre', 1, 6], ['medic', 0, 5]],
    foes: [['brute', 9, 2], ['brute', 9, 5], ['hexer', 10, 4], ['stinger', 8, 0], ['stinger', 8, 7],
           ['spitter', 10, 1], ['husk', 7, 3], ['husk', 7, 4]],
    prime: [9, 2],
    events: [{ round: 4, warn: 'The trench is humming — husks incoming…', foes: [['husk', 10, 0], ['husk', 10, 7]] }] },
];

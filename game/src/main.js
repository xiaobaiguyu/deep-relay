// Deep Relay — an original turn-based tactics game.
// Five divers keep the abyssal relay lit against the noise-born.
// Clash triangle, flanking and support bonuses, status effects (burn, acid,
// hex, slow, mark), enemy skills and focus-fire AI, terrain that fights back
// (kelp concealment, rock-shelf range, telegraphed vent eruptions, beacon
// charging), three maps with three objectives (rout / charge / behead the
// Prime), reinforcements, danger-zone overlay, defend, undo, exact enemy
// intent with damage, difficulty and an S/A/B dive rating.
// Mouse: click a unit, click a blue tile to move, click a red enemy to strike.
// Keys: arrows+Enter, Tab next unit, Q skill, W wait/defend, U undo move,
// D danger zone, N difficulty, Space ends turn.
// First screen is a mission briefing (objective, three-step controls,
// NORMAL/HARD pick); a coach bar under the board always names the next
// step, END TURN asks twice while divers are still ready, and every map
// ends on a debrief panel with the dive's numbers.

const W = 1280, H = 720;
const COLS = 11, ROWS = 8, TILE = 64;
const BX = 30, BY = 104;
const cv = document.getElementById('game');
// `ctx` is swapped to an offscreen layer while that layer is being painted
// (see the static-layer cache below); rr()/text()/panel() follow the swap.
let ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
let scale = 1, ox = 0, oy = 0;
function resize() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width / W, cv.height / H);
  ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
}
addEventListener('resize', resize); resize();

let seed = 1234567;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

const TERRAIN = {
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
const KINDS = {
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
const STATUS_INFO = {
  burn: { icon: '♨', color: '#fb923c', text: 'burning 3/round' },
  acid: { icon: '☣', color: '#a3e635', text: '-2 DEF' },
  hex: { icon: '✧', color: '#f472b6', text: '-3 ATK' },
  slow: { icon: '◌', color: '#7dd3fc', text: '-2 MOVE' },
  mark: { icon: '◎', color: '#fde68a', text: '+2 damage taken' },
};
const HERO_NAMES = { warden: 'Bram', lancer: 'Sera', archer: 'Tilo', pyre: 'Maren', medic: 'Odile' };

// objective: rout = silence every noise-born; charge = end 3 player phases
// with a diver on the sonar beacon (or rout); behead = down the Prime.
// events: telegraphed reinforcements arriving at the start of that round.
const MAPS = [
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

let G = null;
function makeUnit(kind, side, x, y) {
  const k = KINDS[kind];
  return { kind, side, x, y, px: x, py: y, hp: k.hp, maxHp: k.hp, moved: false, acted: false,
    cd: 0, guard: 0, defend: 0, name: side === 'hero' ? HERO_NAMES[kind] : k.name,
    bob: rnd() * 6.28, flash: 0, dead: false, level: 1, xp: 0, prime: false, enraged: false,
    summoned: 0, status: { burn: 0, acid: 0, hex: 0, slow: 0, mark: 0 } };
}
let DIFF = 0; // 0 normal, 1 hard (foes +2 ATK, +20% HP) — N cycles, restarts map
let briefing = false; // mission-briefing overlay, shown once at boot
function startMap(idx, keepLevels) {
  const m = MAPS[idx];
  const old = keepLevels && G ? Object.fromEntries(G.units.filter(u => u.side === 'hero').map(u => [u.kind, u])) : {};
  const prevKills = keepLevels && G ? G.totalKills : 0, prevRounds = keepLevels && G ? G.totalRounds : 0;
  G = { map: idx, round: 1, phase: 'player', units: [], sel: null, hover: null, cursor: { x: 1, y: 3 },
    reach: new Map(), targets: [], skillMode: false, log: [], particles: [], floats: [], shots: [],
    banner: null, shake: 0, over: null, busy: false, kills: 0, totalKills: prevKills, totalRounds: prevRounds,
    endArm: 0, // timestamp of first END TURN press while divers are ready
    charge: 0, danger: false, undo: null, salvaged: new Set(), warned: new Set(), focus: null };
  for (const [kind, x, y] of m.heroes) {
    const u = makeUnit(kind, 'hero', x, y);
    if (old[kind]) { u.level = old[kind].level; u.xp = old[kind].xp; u.maxHp += (u.level - 1) * 4; u.hp = u.maxHp; }
    G.units.push(u);
  }
  for (const [kind, x, y] of m.foes) {
    const u = makeUnit(kind, 'foe', x, y);
    if (DIFF === 1) { u.maxHp = Math.round(u.maxHp * 1.2); u.hp = u.maxHp; }
    if (m.prime && x === m.prime[0] && y === m.prime[1]) {
      u.prime = true; u.name = 'Pressure Prime'; u.maxHp = u.hp = DIFF === 1 ? 78 : 65;
    }
    G.units.push(u);
  }
  log(m.title + ' — ' + m.goal);
  log(objectiveText());
  banner(m.title, m.goal);
  select(G.units[0]);
}
function objectiveText() {
  const m = MAPS[G.map];
  if (m.objective === 'charge') return 'Objective: beacon charge ' + G.charge + '/' + m.chargeNeed + ' (end turn on the beacon) or rout.';
  if (m.objective === 'behead') { const p = G.units.find(u => u.prime); return 'Objective: down the Pressure Prime' + (p && !p.dead ? ' (' + p.hp + ' HP)' : '') + '.'; }
  return 'Objective: silence all ' + foes().length + ' noise-born.';
}
// One-line objective with live progress for the always-on top ribbon:
// remaining hostiles, beacon charge, or the Prime's remaining HP.
function objectiveShort() {
  const m = MAPS[G.map];
  if (m.objective === 'charge')
    return '⚡ Charge the beacon ' + G.charge + '/' + m.chargeNeed + ' — or silence all ' + foes().length;
  if (m.objective === 'behead') {
    const p = G.units.find(u => u.prime);
    return '★ Down the Pressure Prime' + (p && !p.dead ? ' — ' + p.hp + '/' + p.maxHp + ' HP' : '');
  }
  return '⚔ Silence all noise-born — ' + foes().length + ' left';
}
const tileAt = (x, y) => MAPS[G.map].grid[y][x];
const unitAt = (x, y) => G.units.find(u => !u.dead && u.x === x && u.y === y);
const heroes = () => G.units.filter(u => u.side === 'hero' && !u.dead);
const foes = () => G.units.filter(u => u.side === 'foe' && !u.dead);
function log(s) { G.log.unshift(s); G.log = G.log.slice(0, 7); statusEl.textContent = s; }
function banner(title, sub) { G.banner = { title, sub, t: 0 }; }

function moveOf(u) { return Math.max(1, KINDS[u.kind].move - (u.status.slow > 0 ? 2 : 0) + (u.enraged ? 1 : 0)); }
// Rock shelf is high ground: ranged units gain +1 max range standing on it.
function rangeOf(u, x = u.x, y = u.y) {
  const k = KINDS[u.kind];
  return { rMin: k.rMin, rMax: k.rMax + (k.rMax > 1 && tileAt(x, y) === 'h' ? 1 : 0) };
}
function reachable(u, bonus = 0) {
  const k = { move: moveOf(u) + bonus }, best = new Map([[key(u.x, u.y), 0]]), q = [[u.x, u.y, 0]];
  while (q.length) {
    const [x, y, c] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== u.side) continue;
      const nc = c + TERRAIN[tileAt(nx, ny)].cost;
      if (nc > k.move || nc >= (best.get(key(nx, ny)) ?? 99)) continue;
      best.set(key(nx, ny), nc); q.push([nx, ny, nc]);
    }
  }
  for (const [kk] of [...best]) { const [x, y] = kk.split(',').map(Number); const o = unitAt(x, y); if (o && o !== u) best.delete(kk); }
  return best;
}
function defence(u) {
  return Math.max(0, KINDS[u.kind].def + (TERRAIN[tileAt(u.x, u.y)].def || 0)
    + (u.guard > 0 ? 3 : 0) + (u.defend > 0 ? 4 : 0) - (u.status.acid > 0 ? 2 : 0));
}
// Full damage breakdown so the forecast can explain itself:
// clash +4, flank +2 (ally opposite), support +1/adjacent ally (cap +2),
// swarm +2 (husk), mark +2 taken, kelp concealment -3 vs ranged, hex -3 ATK.
function forecast(att, def) {
  const a = KINDS[att.kind];
  const high = TERRAIN[tileAt(att.x, att.y)].atk || 0;
  const clash = a.strong && a.strong.includes(def.kind) ? 4 : 0;
  let support = 0, flank = 0;
  for (const v of G.units) {
    if (v.dead || v === att || v.side !== att.side) continue;
    if (dist(v, def) === 1) {
      support++;
      if (v.x - def.x === -(att.x - def.x) && v.y - def.y === -(att.y - def.y) && dist(att, def) === 1) flank = 2;
    }
  }
  support = Math.min(2, support);
  const swarm = att.kind === 'husk' && support > 0 ? 2 : 0;
  const kelp = a.rMax > 1 && tileAt(def.x, def.y) === 'f' ? 3 : 0;
  const raw = a.atk + high + (att.level - 1) * 2 + clash + flank + support + swarm
    + (def.status.mark > 0 ? 2 : 0) - (att.status.hex > 0 ? 3 : 0)
    + (att.enraged ? 3 : 0) + (att.side === 'foe' && DIFF === 1 ? 2 : 0) - kelp;
  const dmg = Math.max(1, raw - defence(def));
  const d = dist(att, def), dr = rangeOf(def);
  const counter = (def.hp - dmg > 0 && d >= dr.rMin && d <= dr.rMax && def.status.slow === 0)
    ? Math.max(1, Math.round((KINDS[def.kind].atk - (def.status.hex > 0 ? 3 : 0) - defence(att)) * 0.6)) : 0;
  return { dmg, counter, lethal: dmg >= def.hp, clash, flank, support, swarm, kelp };
}
function targetsFor(u) {
  const r = rangeOf(u);
  return G.units.filter(v => !v.dead && v.side !== u.side && dist(u, v) >= r.rMin && dist(u, v) <= r.rMax);
}
function applyStatus(u, name, rounds) {
  if (u.dead) return;
  u.status[name] = Math.max(u.status[name], rounds);
  floatText(u.x, u.y, STATUS_INFO[name].icon + ' ' + name.toUpperCase(), STATUS_INFO[name].color);
}
function select(u) {
  G.sel = u; G.skillMode = false;
  G.reach = u && !u.moved ? reachable(u) : new Map();
  G.targets = u && !u.acted ? targetsFor(u) : [];
  if (u) G.cursor = { x: u.x, y: u.y };
}

// ---------- effects & sound ----------
let AC = null;
function beep(f, d = 0.08, type = 'sine', g = 0.05) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), gn = AC.createGain();
    o.type = type; o.frequency.value = f;
    gn.gain.setValueAtTime(g, AC.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch (e) { /* silent */ }
}
// Layered cues: short pitch sequences so select / kill / warn / win / lose
// are told apart by ear. All reuse beep(); a blocked AudioContext (no user
// gesture yet) simply stays silent and never throws into gameplay.
function cue(name) {
  const seq = {
    start: [[440, 0], [660, 90], [880, 180]],
    kill: [[880, 0], [1318, 70]],
    diverDown: [[392, 0], [311, 130], [233, 260]],
    warn: [[220, 0], [220, 140]],
    mapclear: [[659, 0], [784, 110], [1046, 220]],
    victory: [[523, 0], [659, 120], [784, 240], [1046, 360], [1318, 520]],
    defeat: [[330, 0], [262, 180], [196, 380]],
  }[name] || [];
  for (const [f, ms] of seq)
    setTimeout(() => beep(f, name === 'victory' || name === 'defeat' ? 0.34 : 0.14,
      name === 'warn' ? 'square' : 'triangle', 0.05), ms);
}
const tileCX = x => BX + x * TILE + TILE / 2;
const tileCY = y => BY + y * TILE + TILE / 2;
function burst(x, y, color, n = 16, spd = 130) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, v = spd * (0.3 + rnd());
    G.particles.push({ x: tileCX(x), y: tileCY(y), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      t: 0, life: 0.45 + rnd() * 0.5, color, r: 2 + rnd() * 3.5 });
  }
}
function floatText(x, y, text, color) {
  G.floats.push({ x: tileCX(x), y: tileCY(y) - 34, text, color, t: 0 });
}
function hurt(u, dmg, src) {
  u.hp -= dmg; u.flash = 0.25;
  floatText(u.x, u.y, '-' + dmg, u.side === 'hero' ? '#ff8a7a' : '#ffd166');
  burst(u.x, u.y, u.side === 'hero' ? '#ff8a7a' : '#ffd166', 12);
  beep(u.side === 'hero' ? 160 : 320, 0.09, 'square', 0.035);
  if (u.prime && !u.dead && u.hp > 0) {
    const frac = u.hp / u.maxHp;
    if (!u.enraged && frac <= 0.5) {
      u.enraged = true; floatText(u.x, u.y, 'ENRAGED +3 ATK', '#fb7185');
      log('The Pressure Prime enrages! +3 ATK, +1 MOVE.'); G.shake = 7; beep(110, 0.4, 'sawtooth', 0.06);
    }
    const stage = frac <= 0.33 ? 2 : frac <= 0.66 ? 1 : 0;
    if (stage > u.summoned) {
      u.summoned = stage;
      const spot = [[u.x - 1, u.y], [u.x, u.y - 1], [u.x, u.y + 1], [u.x + 1, u.y]]
        .find(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !unitAt(x, y) && tileAt(x, y) !== '~');
      if (spot) { const h = makeUnit('husk', 'foe', spot[0], spot[1]); G.units.push(h);
        burst(spot[0], spot[1], '#9aa3b8', 26, 150); log('The Prime sheds a Noise Husk!'); }
    }
  }
  if (u.hp <= 0 && !u.dead) {
    u.dead = true; u.hp = 0;
    burst(u.x, u.y, KINDS[u.kind].color, 40, 210);
    // Kill feedback reads at a glance: gold SILENCED for a noise-born the
    // crew put down, red DIVER DOWN when one of ours falls.
    if (u.side === 'hero') { floatText(u.x, u.y, 'DIVER DOWN', '#fb7185'); cue('diverDown'); }
    else if (src && src.side === 'hero') { floatText(u.x, u.y, 'SILENCED', '#fde68a'); cue('kill'); }
    else floatText(u.x, u.y, 'DOWN', '#ffffff');
    G.shake = Math.max(G.shake, 5);
    log(u.name + ' is down!');
    if (src && src.side === 'hero') { G.kills++; G.totalKills++; gainXp(src, 40); }
    if (G.sel === u) G.sel = null;
  }
}
function gainXp(u, n) {
  u.xp += n;
  if (u.xp >= 100) { u.xp -= 100; u.level++; u.maxHp += 4; u.hp = Math.min(u.maxHp, u.hp + 10);
    floatText(u.x, u.y, 'LEVEL ' + u.level, '#8fe388'); log(u.name + ' reached level ' + u.level + '!'); beep(880, 0.16); }
}
function heal(u, n) {
  const real = Math.min(n, u.maxHp - u.hp); u.hp += real;
  floatText(u.x, u.y, '+' + real, '#8fe388'); burst(u.x, u.y, '#8fe388', 10, 70); beep(660, 0.1);
  return real;
}

// ---------- actions ----------
function moveUnit(u, x, y) {
  if (u.side === 'hero' && !u.acted) G.undo = { u, x: u.x, y: u.y };
  u.x = x; u.y = y; u.moved = true; beep(440, 0.05, 'sine', 0.025);
  burst(x, y, '#57c7e3', 6, 60);
  // Wreck salvage: first diver to end a move on each wreck strips it for supplies.
  if (u.side === 'hero' && tileAt(x, y) === 'r' && !G.salvaged.has(key(x, y))) {
    G.salvaged.add(key(x, y)); heal(u, 6); gainXp(u, 15);
    log(u.name + ' salvages the wreck: +6 HP, +15 XP.');
  }
}
function undoMove() {
  const un = G.undo;
  if (!un || G.phase !== 'player' || un.u.acted || un.u.dead) { log('Nothing to undo.'); return; }
  un.u.x = un.x; un.u.y = un.y; un.u.moved = false; G.undo = null;
  log(un.u.name + ' slips back. Move undone.');
  select(un.u);
}
function waitDefend(u) {
  if (!u || u.side !== 'hero' || G.phase !== 'player' || G.over) return;
  u.moved = true; u.acted = true; u.defend = 1; G.undo = null;
  heal(u, 3); floatText(u.x, u.y, 'DEFEND +4', '#5eead4');
  log(u.name + ' braces in the current: +4 DEF, +3 HP.');
  afterAction(u);
}
function strike(att, def, mult = 1) {
  const f = forecast(att, def);
  const dmg = Math.max(1, Math.round(f.dmg * mult));
  if (KINDS[att.kind].rMax > 1)
    G.shots.push({ x1: tileCX(att.x), y1: tileCY(att.y) - 10, x2: tileCX(def.x), y2: tileCY(def.y) - 10, t: 0, color: KINDS[att.kind].color });
  hurt(def, dmg, att);
  // On-hit riders: Sonar marks, Spitter acid, Lantern embers.
  if (!def.dead && att.kind === 'archer') applyStatus(def, 'mark', 2);
  if (!def.dead && att.kind === 'spitter') applyStatus(def, 'acid', 2);
  if (!def.dead && att.kind === 'pyre') applyStatus(def, 'burn', 2);
  log(att.name + ' hits ' + def.name + ' for ' + dmg
    + (f.clash ? ' [clash +' + f.clash + ']' : '') + (f.flank ? ' [flank +' + f.flank + ']' : '')
    + (def.dead ? ' — down!' : ' (' + def.hp + ' HP left)'));
  if (!def.dead && mult === 1 && f.counter > 0) {
    hurt(att, f.counter, def);
    log(def.name + ' counters for ' + f.counter + '.');
  }
  gainXp(att, att.side === 'hero' ? 12 : 0);
  G.shake = Math.max(G.shake, 3);
}
function useSkill(u, tx, ty) {
  const k = KINDS[u.kind];
  u.acted = true; u.cd = 3;
  log(u.name + ' uses ' + k.skill + '!');
  if (u.kind === 'warden') {
    for (const v of heroes()) if (dist(u, v) <= 1) { v.guard = 1; floatText(v.x, v.y, 'GUARD', '#f2b04a'); }
    burst(u.x, u.y, '#f2b04a', 26, 110); beep(240, 0.18, 'triangle', 0.06);
  } else if (u.kind === 'lancer') {
    const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
    for (let i = 1; i <= 3; i++) {
      const v = unitAt(u.x + dx * i, u.y + dy * i);
      burst(u.x + dx * i, u.y + dy * i, '#57c7e3', 10, 90);
      if (v && v.side !== u.side) hurt(v, Math.max(1, k.atk - defence(v)), u);
    }
    beep(720, 0.12, 'sawtooth', 0.04);
  } else if (u.kind === 'archer' || u.kind === 'pyre') {
    const rad = u.kind === 'pyre' ? 2 : 1;
    for (const v of [...G.units]) {
      if (!v.dead && v.side !== u.side && Math.abs(v.x - tx) + Math.abs(v.y - ty) <= rad) {
        hurt(v, Math.max(1, k.atk - 2 - defence(v)), u);
        if (!v.dead) applyStatus(v, u.kind === 'pyre' ? 'burn' : 'slow', 2);
      }
    }
    burst(tx, ty, k.color, 40, 220); G.shake = 6; beep(140, 0.25, 'square', 0.05);
  } else if (u.kind === 'medic') {
    const v = unitAt(tx, ty);
    if (v && v.side === 'hero') {
      heal(v, 14);
      for (const s of Object.keys(v.status)) v.status[s] = 0;
      floatText(v.x, v.y, 'CLEANSED', '#5eead4');
    }
  }
  afterAction(u);
}
let skillTilesMemo = { u: null, x: -1, y: -1, tiles: null };
function skillTiles(u) {
  // Pure function of the unit's kind and tile; memoised because the skill
  // overlay asks for it every frame. Callers only read the array.
  if (skillTilesMemo.u === u && skillTilesMemo.x === u.x && skillTilesMemo.y === u.y)
    return skillTilesMemo.tiles;
  const tiles = skillTilesCompute(u);
  skillTilesMemo = { u, x: u.x, y: u.y, tiles };
  return tiles;
}
function skillTilesCompute(u) {
  const out = [];
  if (u.kind === 'warden') return [[u.x, u.y]];
  if (u.kind === 'lancer') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      for (let i = 1; i <= 3; i++) { const x = u.x + dx * i, y = u.y + dy * i;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) out.push([x, y]); }
    return out;
  }
  const range = u.kind === 'medic' ? 3 : KINDS[u.kind].rMax;
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++)
    if (Math.abs(x - u.x) + Math.abs(y - u.y) <= range && Math.abs(x - u.x) + Math.abs(y - u.y) >= (u.kind === 'medic' ? 0 : 2))
      out.push([x, y]);
  return out;
}
function afterAction(u) {
  if (checkEnd()) return;
  select(u.moved && u.acted ? nextReady() : u);
}
function nextReady() { return heroes().find(h => !h.moved || !h.acted) || null; }
function diveRating() {
  const rounds = G.totalRounds + G.round, alive = heroes().length;
  const score = alive * 20 - rounds + G.totalKills;
  return { rank: score >= 78 ? 'S' : score >= 62 ? 'A' : score >= 45 ? 'B' : 'C', rounds, alive };
}
function checkEnd() {
  if (G.over) return true; // debrief already up; never re-celebrate
  const m = MAPS[G.map];
  const prime = G.units.find(u => u.prime);
  const won = foes().length === 0
    || (m.objective === 'charge' && G.charge >= m.chargeNeed)
    || (m.objective === 'behead' && prime && prime.dead);
  if (won) {
    if (prime && prime.dead && foes().length > 0) log('With the Prime down, the noise-born scatter into the dark.');
    if (G.map < MAPS.length - 1) { G.over = 'mapclear'; banner('RELAY HELD', 'The beacon still sings. Click to dive on.'); }
    else {
      G.over = 'victory'; const r = diveRating();
      banner('THE DEEP GOES QUIET — RANK ' + r.rank,
        'Three relays held in ' + r.rounds + ' rounds, ' + r.alive + '/5 divers standing. Click to play again.');
    }
    cue(G.over === 'victory' ? 'victory' : 'mapclear');
    // Celebration: beacon-gold bursts over every standing diver.
    for (const h of heroes()) burst(h.x, h.y, '#fde68a', 26, 170);
    burst(5, 3, '#5eead4', 44, 240);
    try { localStorage.setItem('ember-banner-cleared', String(G.map + 1)); } catch (e) {}
    return true;
  }
  if (heroes().length === 0) {
    G.over = 'defeat'; banner('THE LIGHT GOES OUT', 'The noise takes this relay. Click to dive again.');
    cue('defeat'); G.shake = Math.max(G.shake, 8);
    return true;
  }
  return false;
}

// ---------- enemy AI: focus fire, skills, cover, spacing ----------
// The pack picks one focus diver (lowest effective HP it can plausibly reach)
// and every attacker gets a score bonus for hitting that diver — real focus
// fire the player can read from the intent lines and play around.
function pickFocus() {
  const hs = heroes();
  if (!hs.length) return null;
  return hs.slice().sort((a, b) =>
    (a.hp + defence(a) * 2) - (b.hp + defence(b) * 2))[0];
}
// Exact intent for the overlay: best attack this foe can make next phase,
// or the diver it will advance on. Returns {target, dmg|null}.
function intentOf(u) {
  const reach = reachable(u, u.kind === 'stinger' && u.cd === 0 ? 2 : 0);
  let best = null;
  for (const [kk] of reach) {
    const [x, y] = kk.split(',').map(Number), r = rangeOf(u, x, y);
    for (const h of heroes()) {
      const d = Math.abs(x - h.x) + Math.abs(y - h.y);
      if (d < r.rMin || d > r.rMax) continue;
      const dmg = forecast({ ...u, x, y }, h).dmg;
      const score = dmg * 3 + (dmg >= h.hp ? 100 : 0) + (G.focus === h ? 10 : 0);
      if (!best || score > best.score) best = { target: h, dmg, score };
    }
  }
  if (best) return best;
  const near = heroes().slice().sort((a, b) => dist(u, a) - dist(u, b))[0];
  return near ? { target: near, dmg: null } : null;
}
function enemyTurn() {
  G.phase = 'enemy'; G.sel = null; G.reach = new Map(); G.targets = []; G.undo = null;
  G.focus = pickFocus();
  if (G.focus) log('The pack fixates on ' + G.focus.name + ' — break line or brace!');
  banner('NOISE-BORN MOVE', 'Round ' + G.round);
  const order = foes().sort((a, b) => KINDS[b.kind].spd - KINDS[a.kind].spd);
  let i = 0;
  const step = () => {
    if (checkEnd()) return;
    if (i >= order.length) { newRound(); return; }
    const u = order[i++];
    if (u.dead) { step(); return; }
    actEnemy(u);
    setTimeout(step, 430);
  };
  setTimeout(step, 520);
}
function actEnemy(u) {
  const k = KINDS[u.kind];
  // --- skills first ---
  if (u.kind === 'brute' && u.cd === 0) {
    const adj = heroes().filter(h => dist(u, h) === 1);
    if (adj.length >= 2 || (adj.length === 1 && u.hp <= u.maxHp * 0.5)) {
      u.cd = 3; G.shake = 8; burst(u.x, u.y, '#e05a4e', 40, 240); beep(90, 0.35, 'square', 0.06);
      log(u.name + ' SHOCKWAVE!');
      for (const h of adj) {
        hurt(h, 5, u);
        const nx = h.x + Math.sign(h.x - u.x), ny = h.y + Math.sign(h.y - u.y);
        if (!h.dead && nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !unitAt(nx, ny) && tileAt(nx, ny) !== '~') {
          h.x = nx; h.y = ny; floatText(h.x, h.y, 'SHOVED', '#fda4af');
        }
      }
      return;
    }
  }
  if (u.kind === 'hexer' && u.cd === 0) {
    const r = rangeOf(u);
    const inRange = heroes().filter(h => dist(u, h) >= r.rMin && dist(u, h) <= r.rMax && h.status.hex === 0);
    const strongest = inRange.sort((a, b) => KINDS[b.kind].atk - KINDS[a.kind].atk)[0];
    if (strongest && KINDS[strongest.kind].atk >= 14) {
      u.cd = 3; applyStatus(strongest, 'hex', 2);
      burst(strongest.x, strongest.y, '#e36fb0', 24, 130); beep(980, 0.2, 'sine', 0.045);
      log(u.name + ' hexes ' + strongest.name + ': -3 ATK for 2 rounds.');
      return;
    }
  }
  // --- best attack tile: damage, kill, focus, wounded, cover, spacing ---
  const reach = reachable(u);
  let best = null;
  for (const [kk] of reach) {
    const [x, y] = kk.split(',').map(Number), r = rangeOf(u, x, y);
    const threat = heroes().filter(h => Math.abs(x - h.x) + Math.abs(y - h.y) <= 1).length;
    for (const h of heroes()) {
      const d = Math.abs(x - h.x) + Math.abs(y - h.y);
      if (d < r.rMin || d > r.rMax) continue;
      const f = forecast({ ...u, x, y }, h);
      let score = f.dmg * 3 + (f.lethal ? 100 : 0) + (h.maxHp - h.hp) * 0.7
        + (G.focus === h ? 10 : 0) + (TERRAIN[tileAt(x, y)].def || 0) * 4
        - (TERRAIN[tileAt(x, y)].burn ? 25 : 0) - threat * 6 - f.counter * 1.5;
      if (k.rMax > 1) score += d * 2; // ranged foes keep their distance
      if (!best || score > best.score) best = { x, y, target: h, score };
    }
  }
  if (best) {
    u.x = best.x; u.y = best.y;
    strike(u, best.target);
    return;
  }
  // --- no shot: stinger dashes, others advance on the focus, preferring cover ---
  const dashing = u.kind === 'stinger' && u.cd === 0;
  const reach2 = dashing ? reachable(u, 2) : reach;
  const goal = G.focus && !G.focus.dead ? G.focus : heroes()[0];
  let dest = { x: u.x, y: u.y }, bestScore = -1e9;
  for (const [kk] of reach2) {
    const [x, y] = kk.split(',').map(Number);
    const near = goal ? Math.abs(x - goal.x) + Math.abs(y - goal.y) : 0;
    const threat = heroes().filter(h => Math.abs(x - h.x) + Math.abs(y - h.y) <= 1).length;
    const s = -near * 10 + (TERRAIN[tileAt(x, y)].def || 0) * 3
      - (TERRAIN[tileAt(x, y)].burn ? 30 : 0) - (k.rMax > 1 ? threat * 8 : 0);
    if (s > bestScore) { bestScore = s; dest = { x, y }; }
  }
  const movedFar = Math.abs(dest.x - u.x) + Math.abs(dest.y - u.y) > moveOf(u);
  u.x = dest.x; u.y = dest.y;
  if (dashing && movedFar) { u.cd = 2; burst(u.x, u.y, '#c792ea', 18, 120); log(u.name + ' dashes through the dark!'); }
  else log(u.name + ' advances.');
}
function newRound() {
  G.round++; G.phase = 'player'; G.focus = pickFocus();
  // Thermal vents erupt every 3rd round (telegraphed the round before):
  // 5 damage on the vent, 2 adjacent — friend and foe alike.
  const erupting = G.round % 3 === 0;
  if (erupting) {
    log('The vents ERUPT!');
    G.shake = 7; beep(70, 0.45, 'square', 0.06);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
      if (tileAt(x, y) === 'e') burst(x, y, '#fb923c', 30, 230);
    for (const u of [...G.units]) {
      if (u.dead) continue;
      let dmg = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
        if (tileAt(x, y) === 'e') { const d = Math.abs(x - u.x) + Math.abs(y - u.y); if (d === 0) dmg = Math.max(dmg, 5); else if (d === 1) dmg = Math.max(dmg, 2); }
      if (dmg) { hurt(u, dmg, null); log(u.name + ' is caught in the eruption (-' + dmg + ')!'); }
    }
  }
  for (const u of G.units) {
    if (u.dead) continue;
    u.moved = false; u.acted = false;
    if (u.cd > 0) u.cd--;
    if (u.guard > 0) u.guard--;
    if (u.defend > 0) u.defend--;
    if (u.status.burn > 0) { hurt(u, 3, null); log(u.name + ' burns (-3).'); }
    for (const s of Object.keys(u.status)) if (u.status[s] > 0) u.status[s]--;
    if (u.dead) continue;
    const t = TERRAIN[tileAt(u.x, u.y)];
    if (t.burn && !erupting) { hurt(u, t.burn, null); log(u.name + ' burns on the vent!'); }
    if (t.heal && u.hp < u.maxHp) heal(u, t.heal);
  }
  // Telegraphed reinforcements + warnings.
  for (const ev of MAPS[G.map].events || []) {
    if (ev.round === G.round + 1 && !G.warned.has(ev.round)) { G.warned.add(ev.round); log('⚠ ' + ev.warn); }
    if (ev.round === G.round) {
      for (const [kind, x, y] of ev.foes) {
        let spot = [x, y];
        if (unitAt(x, y)) spot = [[x - 1, y], [x, y - 1], [x, y + 1]].find(([a, b]) =>
          a >= 0 && b >= 0 && a < COLS && b < ROWS && !unitAt(a, b) && tileAt(a, b) !== '~') || null;
        if (spot) { const u = makeUnit(kind, 'foe', spot[0], spot[1]);
          if (DIFF === 1) { u.maxHp = Math.round(u.maxHp * 1.2); u.hp = u.maxHp; }
          G.units.push(u); burst(spot[0], spot[1], '#fb7185', 28, 170); }
      }
      banner('REINFORCEMENTS', 'More noise-born breach the relay!');
      log('Reinforcements arrive!');
    }
  }
  if (G.round % 3 === 2) log('⚠ Vents glow hotter — eruption next round. Clear the orange tiles!');
  if (checkEnd()) return;
  banner('ROUND ' + G.round, objectiveText());
  select(nextReady());
}
function endTurn() {
  if (G.phase !== 'player' || G.over) return;
  beep(330, 0.1);
  // Beacon charging: a diver holding the sonar beacon at end of phase
  // banks one charge (the Kelp Hollow objective; elsewhere it mends the crew).
  const holder = heroes().find(h => tileAt(h.x, h.y) === 's');
  if (holder) {
    G.charge++;
    burst(holder.x, holder.y, '#5eead4', 36, 180); beep(1046, 0.22);
    log(holder.name + ' holds the beacon — charge ' + G.charge + (MAPS[G.map].chargeNeed ? '/' + MAPS[G.map].chargeNeed : '') + '!');
    if (MAPS[G.map].objective !== 'charge') heroes().forEach(h => heal(h, 2));
    if (checkEnd()) return;
  }
  enemyTurn();
}

// ---------- rendering ----------
function rrPath(x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  rrPath(x, y, w, h, r);
}
function text(s, x, y, size, color, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  // Font/align/baseline are only ever set here and nothing save/restores
  // the context, so cache them on the context object itself (layer/sprite
  // contexts each carry their own) and skip the re-parse when unchanged.
  // Reading ctx.font back instead was measurably slower than setting it.
  const font = weight + ' ' + size + 'px system-ui, sans-serif';
  if (ctx.__font !== font) { ctx.__font = font; ctx.font = font; }
  if (ctx.__align !== align) { ctx.__align = align; ctx.textAlign = align; }
  if (ctx.__baseline !== 'middle') { ctx.__baseline = 'middle'; ctx.textBaseline = 'middle'; }
  ctx.fillText(s, x, y);
}
const TILE_COLORS = {
  '.': ['#173a4d', '#12303f'], 'f': ['#14532d', '#0f4023'], 'h': ['#3d4a63', '#303c52'],
  '~': ['#06283d', '#041c2c'], 'e': ['#5c2e1a', '#47220f'], 's': ['#155e63', '#0f4a4e'], 'r': ['#334155', '#28364a'],
};
// ---------- static-layer cache (draw-only; gameplay untouched) ----------
// The backdrop gradient, board, top strip and side panel barely change
// between frames, so each is rasterised once into an offscreen layer and
// blitted per frame. A layer repaints only when its revision key changes
// (map switch, panel/top state signature, or a resize changing `scale`).
// Animated detail — kelp, trench current, vent flicker, beacon pulse,
// god-rays, marine snow, units, particles — still draws live every frame,
// in the original order, so the picture is unchanged.
const layers = { bg: null, board: null, top: null, panel: null };
function layer(name, x, y, w, h) {
  let L = layers[name];
  if (!L || L.scale !== scale) {
    try {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      const g = c.getContext('2d');
      L = g ? { cv: c, ctx: g, x, y, w, h, key: null, scale } : null;
    } catch (e) { L = null; }
    layers[name] = L;
  }
  return L;
}
// Paint `paint()` into the layer if its key changed; returns false when no
// layer is available so the caller can draw directly as a fallback.
function paintLayer(L, key, paint) {
  if (!L) return false;
  if (L.key !== key) {
    const main = ctx;
    ctx = L.ctx;
    ctx.setTransform(scale, 0, 0, scale, -L.x * scale, -L.y * scale);
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    ctx.clearRect(L.x, L.y, L.w, L.h);
    paint();
    ctx = main;
    L.key = key;
  }
  ctx.drawImage(L.cv, L.x, L.y, L.w, L.h);
  return true;
}
// Thermal-vent glow: the radial gradient is pre-rendered per flicker step
// (flicker quantised to 1/8 steps — centre alpha moves by <0.03, invisible)
// instead of creating a fresh gradient for every vent every frame.
const ventSprites = new Map();
function ventSprite(flick) {
  const step = Math.round(flick * 8);
  let s = ventSprites.get(step);
  if (!s || s.scale !== scale) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = Math.max(1, Math.round(TILE * scale));
      const g = c.getContext('2d');
      if (!g) return null;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      const rg = g.createRadialGradient(32, 38, 2, 32, 38, 30);
      rg.addColorStop(0, 'rgba(255,190,80,' + (0.95 * step / 8) + ')');
      rg.addColorStop(0.5, 'rgba(255,110,50,.55)');
      rg.addColorStop(1, 'rgba(255,80,40,0)');
      g.fillStyle = rg; g.fillRect(0, 0, TILE, TILE);
      s = { cv: c, scale };
      ventSprites.set(step, s);
    } catch (e) { return null; }
  }
  return s.cv;
}
const tileSeed = (x, y) => ((x * 31 + y * 17) % 13) / 13; // stable per-tile decoration
function tileBorder(px, py) {
  ctx.strokeStyle = 'rgba(148,197,255,.16)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
// Static half of a tile: gradient base plus rock/wreck/seabed decoration.
// Painted into the board layer once per map instead of 88 gradients/frame.
function drawTileStatic(x, y) {
  const px = BX + x * TILE, py = BY + y * TILE, ch = tileAt(x, y), c = TILE_COLORS[ch];
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
  ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
  const s = tileSeed(x, y);
  if (ch === 'h') {                          // rock shelf
    ctx.fillStyle = '#55688a';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 54); ctx.lineTo(px + 26, py + 18); ctx.lineTo(px + 42, py + 34);
    ctx.lineTo(px + 54, py + 54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8fb4dd'; ctx.beginPath(); ctx.moveTo(px + 26, py + 18); ctx.lineTo(px + 34, py + 30);
    ctx.lineTo(px + 22, py + 32); ctx.closePath(); ctx.fill();
  } else if (ch === 'r') {                   // wreck
    ctx.fillStyle = '#475569';
    rr(px + 10, py + 38, 44, 14, 3); ctx.fill();
    rr(px + 16, py + 24, 10, 16, 2); ctx.fill(); rr(px + 38, py + 28, 8, 12, 2); ctx.fill();
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(px + 21, py + 45, 3.4, 0, 7); ctx.arc(px + 43, py + 45, 3.4, 0, 7); ctx.fill();
  } else if (ch === '.') {                   // seabed speckle
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    ctx.beginPath(); ctx.arc(px + 14 + s * 36, py + 16 + s * 30, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 48 - s * 24, py + 48 - s * 18, 1.6, 0, 7); ctx.fill();
  } else return;                             // animated tiles: border drawn live, on top
  tileBorder(px, py);
}
// Animated halves of the tiles, drawn live over the board layer each frame
// with the original time formulas. Kelp strands, trench waves, kelp dots and
// tile borders each share one path across the whole board (animation stays
// inside its own tile, so pass order vs neighbours cannot change pixels;
// borders still land on top of their own tile's animation).
function drawTileAnims(t) {
  const grid = MAPS[G.map].grid;
  // kelp forest strands
  ctx.strokeStyle = '#2f9e5f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== 'f') continue;
    const px = BX + x * TILE, py = BY + y * TILE, s = tileSeed(x, y);
    for (let i = 0; i < 4; i++) {
      const kx = px + 12 + i * 13 + s * 5;
      ctx.moveTo(kx, py + 56);
      ctx.quadraticCurveTo(kx + Math.sin(t * 1.6 + i + x) * 6, py + 34, kx + Math.sin(t * 2 + i * 2) * 8, py + 12 + (i % 2) * 8);
    }
  }
  ctx.stroke();
  ctx.fillStyle = '#7ee2a8';
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== 'f') continue;
    const px = BX + x * TILE + 46, py = BY + y * TILE + 16;
    ctx.moveTo(px + 3, py); ctx.arc(px, py, 3, 0, 7);
  }
  ctx.fill();
  // trench current
  ctx.strokeStyle = 'rgba(87,199,227,.5)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== '~') continue;
    const px = BX + x * TILE, py = BY + y * TILE;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 16, off = Math.sin(t * 2.2 + x + i * 2) * 5;
      ctx.moveTo(px + 10 + off, wy);
      ctx.quadraticCurveTo(px + 32, wy - 7, px + 54 - off, wy);
    }
  }
  ctx.stroke();
  // thermal vents + sonar beacon (per-tile flicker/pulse)
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = grid[y][x];
    if (ch !== 'e' && ch !== 's') continue;
    const px = BX + x * TILE, py = BY + y * TILE, s = tileSeed(x, y);
    if (ch === 'e') {
      const flick = 0.75 + Math.sin(t * 9 + x * 3 + y) * 0.25;
      const sprite = ventSprite(flick);
      if (sprite) ctx.drawImage(sprite, px, py, TILE, TILE);
      else {
        const rg = ctx.createRadialGradient(px + 32, py + 38, 2, px + 32, py + 38, 30);
        rg.addColorStop(0, 'rgba(255,190,80,' + (0.95 * flick) + ')');
        rg.addColorStop(0.5, 'rgba(255,110,50,.55)'); rg.addColorStop(1, 'rgba(255,80,40,0)');
        ctx.fillStyle = rg; ctx.fillRect(px, py, TILE, TILE);
      }
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath(); ctx.moveTo(px + 18, py + 56); ctx.lineTo(px + 32, py + 30); ctx.lineTo(px + 46, py + 56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(px + 32, py + 34, 4.5 * flick, 0, 7); ctx.fill();
    } else {
      const pulse = (t * 0.7 + s) % 1;
      ctx.strokeStyle = 'rgba(94,234,212,' + (0.7 * (1 - pulse)) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px + 32, py + 32, 8 + pulse * 24, 0, 7); ctx.stroke();
      ctx.fillStyle = '#0b3b3f'; rr(px + 24, py + 22, 16, 26, 3); ctx.fill();
      ctx.fillStyle = '#5eead4'; ctx.beginPath(); ctx.arc(px + 32, py + 20, 6 + Math.sin(t * 4) * 1.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ccfbf1'; ctx.beginPath(); ctx.arc(px + 32, py + 20, 2.6, 0, 7); ctx.fill();
    }
  }
  // borders of the animated tiles, one stroke
  ctx.strokeStyle = 'rgba(148,197,255,.16)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = grid[y][x];
    if (ch === '.' || ch === 'h' || ch === 'r') continue;
    ctx.rect(BX + x * TILE + 0.5, BY + y * TILE + 0.5, TILE - 1, TILE - 1);
  }
  ctx.stroke();
}
function paintBoardStatic() {
  ctx.fillStyle = 'rgba(3,16,28,.75)'; rr(BX - 10, BY - 10, COLS * TILE + 20, ROWS * TILE + 20, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.4)'; ctx.lineWidth = 2; rr(BX - 10, BY - 10, COLS * TILE + 20, ROWS * TILE + 20, 16); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTileStatic(x, y);
}
// Static half of a unit (shadow, ring, body, helmet/eye, lamp, glyph):
// identical for every unit of a kind+side except the hit-flash variant, so
// it is rasterised once per variant into a sprite and blitted at the bob
// position. Animated foe arms, status icons, level/prime/defend marks,
// guard ring and the HP bar stay live in drawUnit below.
function paintUnitBody(kind, side, flash, cx, cy) {
  const k = KINDS[kind];
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 21, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = side === 'hero' ? '#2dd4bf' : '#fb7185'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 21, 7, 0, 0, 7); ctx.stroke();
  const bg = ctx.createLinearGradient(cx, cy - 26, cx, cy + 24);
  bg.addColorStop(0, flash ? '#ffffff' : k.color); bg.addColorStop(1, k.dark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 22);
  ctx.quadraticCurveTo(cx - 19, cy - 8, cx - 10, cy - 20);
  ctx.quadraticCurveTo(cx, cy - 28, cx + 10, cy - 20);
  ctx.quadraticCurveTo(cx + 19, cy - 8, cx + 17, cy + 22);
  ctx.quadraticCurveTo(cx, cy + 27, cx - 17, cy + 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
  if (side === 'hero') {
    ctx.fillStyle = '#0e2a3a'; ctx.beginPath(); ctx.arc(cx, cy - 12, 10.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#a5f3fc'; ctx.beginPath(); ctx.arc(cx, cy - 12, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#164e63'; ctx.beginPath(); ctx.arc(cx - 2.6, cy - 12, 2.1, 0, 7); ctx.arc(cx + 2.6, cy - 12, 2.1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(cx - 3.4, cy - 16.4, 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(254,240,138,.20)';
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 16); ctx.lineTo(cx + 34, cy - 26); ctx.lineTo(cx + 34, cy - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(cx + 9, cy - 16, 3, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#1a0f1e'; ctx.beginPath(); ctx.arc(cx, cy - 11, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.arc(cx - 3.6, cy - 12, 2.6, 0, 7); ctx.arc(cx + 3.6, cy - 12, 2.6, 0, 7); ctx.fill();
  }
  text(k.glyph, cx, cy + 10, 17, 'rgba(255,255,255,.95)', 'center', 800);
}
const unitSprites = new Map();
function unitSprite(u) {
  const flash = u.flash > 0;
  const key = u.kind + '|' + u.side + '|' + (flash ? 1 : 0);
  let s = unitSprites.get(key);
  if (!s || s.scale !== scale) {
    const main = ctx;
    try {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(80 * scale));
      c.height = Math.max(1, Math.round(66 * scale));
      const g = c.getContext('2d');
      if (!g) return null;
      ctx = g;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      paintUnitBody(u.kind, u.side, flash, 40, 32);
      ctx = main;
      s = { cv: c, scale };
      unitSprites.set(key, s);
    } catch (e) { ctx = main; return null; }
  }
  return s.cv;
}
function drawUnit(u, t) {
  const k = KINDS[u.kind];
  const cx = BX + u.px * TILE + TILE / 2, cy = BY + u.py * TILE + TILE / 2 + Math.sin(t * 2.4 + u.bob) * 2.2;
  const done = u.side === 'hero' && u.moved && u.acted;
  // No save/restore (12x/frame and measurably slow here): the only state
  // this function changes beyond explicit style sets is globalAlpha and
  // lineCap, both restored by hand below.
  if (done) ctx.globalAlpha = 0.55;
  const sprite = unitSprite(u);
  if (sprite) ctx.drawImage(sprite, cx - 40, cy - 32, 80, 66);
  else paintUnitBody(u.kind, u.side, u.flash > 0, cx, cy);
  if (u.side !== 'hero') {
    ctx.strokeStyle = k.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + sgn * 15, cy + 4);
      ctx.quadraticCurveTo(cx + sgn * 26, cy + 10 + Math.sin(t * 3 + u.bob) * 4, cx + sgn * 24, cy + 20); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  if (u.side === 'hero' && u.level > 1) text('Lv' + u.level, cx + 17, cy - 24, 11, '#fde68a', 'center', 800);
  if (u.prime) text('★ PRIME' + (u.enraged ? '!' : ''), cx, cy - 36, 12, '#fda4af', 'center', 900);
  if (u.defend > 0) text('⛨', cx - 20, cy - 22, 15, '#5eead4', 'center', 900);
  const sts = Object.keys(u.status).filter(s => u.status[s] > 0);
  sts.forEach((s, i) => {
    ctx.fillStyle = 'rgba(2,10,18,.85)';
    ctx.beginPath(); ctx.arc(cx - 22 + i * 15, cy - 34, 7.5, 0, 7); ctx.fill();
    text(STATUS_INFO[s].icon, cx - 22 + i * 15, cy - 33, 11, STATUS_INFO[s].color, 'center', 900);
  });
  if (u.guard > 0) { ctx.strokeStyle = '#f2b04a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy - 2, 27, 0, 7); ctx.stroke(); }
  if (done) ctx.globalAlpha = 1;
  // hp bar
  const w = 46, pct = clamp(u.hp / u.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(2,10,18,.8)'; rr(cx - w / 2, cy + 27, w, 8, 4); ctx.fill();
  ctx.fillStyle = pct > 0.5 ? '#4ade80' : pct > 0.25 ? '#facc15' : '#f87171';
  if (pct > 0) { rr(cx - w / 2 + 1, cy + 28, (w - 2) * pct, 6, 3); ctx.fill(); }
  text(u.hp + '', cx + 30, cy + 31, 12, '#e2f3ff', 'center', 800);
}
function panel(x, y, w, h, fill = 'rgba(8,25,40,.88)') {
  ctx.fillStyle = fill; rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.35)'; ctx.lineWidth = 1.5; rr(x, y, w, h, 14); ctx.stroke();
}
const BTN = { skill: { x: 770, y: 448, w: 238, h: 46 }, end: { x: 1022, y: 448, w: 228, h: 46 },
  wait: { x: 770, y: 502, w: 152, h: 40 }, danger: { x: 930, y: 502, w: 158, h: 40 }, undo: { x: 1096, y: 502, w: 154, h: 40 } };
function drawPanel(t) {
  const x = 756, w = 494;
  panel(x, BY, w, 336);
  const u = G.sel || (G.hover && unitAt(G.hover.x, G.hover.y));
  if (u) {
    const k = KINDS[u.kind];
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x + 42, BY + 44, 27, 0, 7); ctx.fill();
    text(k.glyph, x + 42, BY + 46, 30, '#08222e', 'center', 900);
    text(u.name + (u.side === 'hero' ? ' · ' + k.name + ' Lv' + u.level : ' · ' + k.name), x + 82, BY + 34, 25, '#f0fbff', 'left', 800);
    text(u.side === 'hero' ? (u.moved ? 'moved' : 'can move') + ' · ' + (u.acted ? 'acted' : 'can act')
      : 'hostile — hunts the wounded', x + 82, BY + 60, 16, u.side === 'hero' ? '#5eead4' : '#fda4af');
    const rows = [
      ['HP', u.hp + ' / ' + u.maxHp], ['MOVE', k.move + ' tiles'], ['RANGE', k.rMin === k.rMax ? k.rMin : k.rMin + '–' + k.rMax],
      ['ATK', k.atk + (u.level - 1) * 2], ['DEF', defence(u) + ' (terrain incl.)'], ['SPEED', k.spd],
    ];
    rows.forEach(([a, b], i) => {
      const cxp = x + 28 + (i % 3) * 158, cyp = BY + 102 + Math.floor(i / 3) * 54;
      ctx.fillStyle = 'rgba(45,212,191,.10)'; rr(cxp, cyp, 146, 44, 9); ctx.fill();
      text(a, cxp + 12, cyp + 14, 12, '#7dd3fc', 'left', 800);
      text(String(b), cxp + 12, cyp + 33, 19, '#ffffff', 'left', 800);
    });
    if (k.skill) {
      text('SKILL — ' + k.skill + (u.cd > 0 ? '  (ready in ' + u.cd + ')' : '  READY'), x + 28, BY + 224, 19, u.cd > 0 ? '#94a3b8' : '#fde68a', 'left', 800);
      text(k.skillText, x + 28, BY + 248, 15.5, '#cbd5e1');
    }
    const sts = Object.keys(u.status).filter(s => u.status[s] > 0);
    const strongTxt = k.strong ? 'Clash +4 vs ' + k.strong.map(s => KINDS[s].name).join(', ') : '';
    text([strongTxt, sts.map(s => STATUS_INFO[s].icon + ' ' + s + ' ' + u.status[s] + ' (' + STATUS_INFO[s].text + ')').join('  '),
      u.prime ? '★ PRIME' + (u.enraged ? ' ENRAGED' : '') : '', u.defend > 0 ? 'DEFENDING' : '']
      .filter(Boolean).join('   ·   ') || 'No status effects.',
      x + 28, BY + 270, 15, sts.length ? '#fda4af' : '#8fb8cc');
    // forecast vs hovered enemy
    const hov = G.hover && unitAt(G.hover.x, G.hover.y);
    if (G.sel && hov && hov.side === 'foe' && G.targets.includes(hov)) {
      const f = forecast(G.sel, hov);
      ctx.fillStyle = 'rgba(251,113,133,.16)'; rr(x + 28, BY + 282, w - 56, 42, 9); ctx.fill();
      const parts = [f.clash && 'clash +' + f.clash, f.flank && 'flank +' + f.flank,
        f.support && 'support +' + f.support, f.kelp && 'kelp -' + f.kelp].filter(Boolean).join(' · ');
      text('FORECAST  ' + G.sel.name + ' deals ' + f.dmg + (f.lethal ? ' — LETHAL' : '') +
        (parts ? '  (' + parts + ')' : '') + (f.counter ? '   ·   counter ' + f.counter : '   ·   no counter'),
        x + w / 2, BY + 303, 17.5, '#ffe4e6', 'center', 800);
    } else {
      const ter = G.hover ? TERRAIN[tileAt(G.hover.x, G.hover.y)] : null;
      const extra = G.hover && tileAt(G.hover.x, G.hover.y) === 'f' ? '  conceals vs ranged (-3)'
        : G.hover && tileAt(G.hover.x, G.hover.y) === 'h' ? '  ranged +1 range here'
        : G.hover && tileAt(G.hover.x, G.hover.y) === 'e' ? '  ERUPTS every 3rd round'
        : G.hover && tileAt(G.hover.x, G.hover.y) === 's' ? '  end turn here to charge'
        : G.hover && tileAt(G.hover.x, G.hover.y) === 'r' ? '  salvage: +6 HP once' : '';
      text(ter ? 'Tile: ' + ter.name + (ter.def ? '  +' + ter.def + ' DEF' : '') +
        (ter.burn ? '  burns 3/round' : '') + (ter.heal ? '  heals 5/round' : '') + extra
        : objectiveText(),
        x + 28, BY + 303, 15.5, '#a5c8dd');
    }
  }
  // buttons
  const su = G.sel;
  const skillReady = su && su.side === 'hero' && !su.acted && su.cd === 0 && G.phase === 'player';
  ctx.fillStyle = G.skillMode ? '#b45309' : skillReady ? '#0f766e' : 'rgba(30,50,70,.8)';
  rr(BTN.skill.x, BTN.skill.y, BTN.skill.w, BTN.skill.h, 12); ctx.fill();
  text(su && KINDS[su.kind].skill ? '✦ ' + KINDS[su.kind].skill : '✦ Skill', BTN.skill.x + BTN.skill.w / 2, BTN.skill.y + 23, 20, '#ffffff', 'center', 800);
  const armed = G.endArm && Date.now() - G.endArm < 4000;
  ctx.fillStyle = armed ? '#b45309' : G.phase === 'player' && !G.over ? '#be123c' : 'rgba(30,50,70,.8)';
  rr(BTN.end.x, BTN.end.y, BTN.end.w, BTN.end.h, 12); ctx.fill();
  text(armed ? '⚠ END ANYWAY?' : G.phase === 'player' ? 'END TURN ▸' : 'ENEMY TURN…',
    BTN.end.x + BTN.end.w / 2, BTN.end.y + 23, 20, '#ffffff', 'center', 800);
  const small = (b, label, on) => {
    ctx.fillStyle = on ? '#155e63' : 'rgba(30,50,70,.8)';
    rr(b.x, b.y, b.w, b.h, 10); ctx.fill();
    text(label, b.x + b.w / 2, b.y + 20, 16.5, '#ffffff', 'center', 800);
  };
  small(BTN.wait, '⛨ WAIT (W)', !!(su && su.side === 'hero' && G.phase === 'player'));
  small(BTN.danger, G.danger ? '⚠ DANGER ON' : '⚠ DANGER (D)', G.danger);
  small(BTN.undo, '↩ UNDO (U)', !!G.undo);
  // log
  panel(x, 554, w, 138, 'rgba(6,18,30,.82)');
  text('DIVE LOG', x + 24, 576, 14, '#5eead4', 'left', 800);
  const mObj = MAPS[G.map];
  text((mObj.objective === 'charge' ? '⚡ charge ' + G.charge + '/' + mObj.chargeNeed
    : mObj.objective === 'behead' ? '★ down the Prime' : '⚔ rout ' + foes().length + ' left')
    + (DIFF === 1 ? ' · HARD' : ''), x + w - 24, 576, 14, '#fde68a', 'right', 700);
  G.log.slice(0, 6).forEach((s, i) => text(s, x + 24, 600 + i * 16, 14, i === 0 ? '#f0fbff' : 'rgba(203,225,240,.72)'));
}
// Revision keys for the cached top strip / side panel: every field that can
// change what those regions show, and nothing else. When the key is stable
// the layer is blitted instead of re-rasterising ~70 text runs per frame.
function topSig() {
  const prime = G.units.find(u => u.prime);
  let s = G.map + '|' + G.round + '|' + foes().length + '|' + G.units.indexOf(G.sel)
    + '|' + G.charge + '|' + DIFF + '|' + (prime ? prime.hp + (prime.dead ? 'd' : '') : '-');
  for (const u of G.units) if (!u.dead) s += '|' + u.kind + u.side[0] + (u.moved && u.acted ? 1 : 0);
  return s;
}
function panelSig() {
  const u = G.sel || (G.hover && unitAt(G.hover.x, G.hover.y));
  const hov = G.hover && unitAt(G.hover.x, G.hover.y);
  let s = [G.map, G.phase, G.over || '', G.skillMode ? 1 : 0, G.units.indexOf(G.sel), G.charge,
    G.danger ? 1 : 0, G.undo ? 1 : 0, DIFF, foes().length,
    G.endArm ? Math.min(4, Math.floor((Date.now() - G.endArm) / 1000)) : 0,
    G.hover ? G.hover.x + ',' + G.hover.y : '-'].join('|');
  if (u) s += '|u' + [u.kind, u.side, u.hp, u.maxHp, u.level, u.moved ? 1 : 0,
    u.acted ? 1 : 0, u.cd, u.x, u.y, u.guard, u.defend, u.prime ? 1 : 0, u.enraged ? 1 : 0,
    Object.values(u.status).join('.')].join(',');
  if (hov) s += '|h' + [hov.kind, hov.hp, hov.x, hov.y, hov.guard,
    G.targets.includes(hov) ? 1 : 0].join(',');
  if (G.sel) s += '|s' + [G.sel.hp, G.sel.level, G.sel.x, G.sel.y, G.sel.guard].join(',');
  return s + '|' + G.log.join('\n');
}
// ---------- intent / danger cache (draw-only; gameplay untouched) ----------
// intentOf() runs a reachable() BFS plus forecast() per foe, and the danger
// zone another BFS plus an 88-tile scan per foe — yet both only change when
// the fight state changes. Cache both results under a signature of every
// field they read: map/terrain, difficulty, focus identity, and per unit
// kind/side/position/HP/level/cooldown/guard/defend/dead/enraged/prime and
// all five status timers (reachable reads positions+side+dead+slow/enraged;
// forecast reads the rest). Pixel positions (px/py), flash and bob are
// animation-only and deliberately excluded, so the cache survives the
// units' glide/bob animation but never a real state change.
function stateSig() {
  let s = G.map + '|' + DIFF + '|' + (G.focus ? G.units.indexOf(G.focus) : -1);
  for (const u of G.units) {
    s += '|' + u.kind + u.side[0] + u.x + ',' + u.y + ',' + u.hp + ',' + u.level + ','
      + u.cd + ',' + u.guard + ',' + u.defend + (u.dead ? 'd' : '') + (u.enraged ? 'e' : '')
      + (u.prime ? 'p' : '') + u.status.burn + '.' + u.status.acid + '.' + u.status.hex
      + '.' + u.status.slow + '.' + u.status.mark;
  }
  return s;
}
let intentCache = { key: null, list: null };
function intentList(sig) {
  if (intentCache.key !== sig) {
    const list = [];
    for (const f of foes()) {
      const intent = intentOf(f);
      if (!intent) continue;
      if (intent.dmg === null && dist(f, intent.target) > 6) continue;
      list.push({ f, target: intent.target, dmg: intent.dmg });
    }
    intentCache = { key: sig, list };
  }
  return intentCache.list;
}
let reachMemo = { map: null, x: -1, y: -1, tiles: null };
let dangerCache = { key: null, tiles: null };
function dangerTiles(sig) {
  if (dangerCache.key !== sig) {
    const danger = new Set();
    for (const f of foes()) {
      for (const [kk] of reachable(f, f.kind === 'stinger' && f.cd === 0 ? 2 : 0)) {
        const [x, y] = kk.split(',').map(Number), r = rangeOf(f, x, y);
        for (let tx = 0; tx < COLS; tx++) for (let ty = 0; ty < ROWS; ty++) {
          const d = Math.abs(tx - x) + Math.abs(ty - y);
          if (d >= r.rMin && d <= r.rMax) danger.add(key(tx, ty));
        }
      }
    }
    dangerCache = { key: sig, tiles: [...danger].map(kk => kk.split(',').map(Number)) };
  }
  return dangerCache.tiles;
}
function drawTop(t) {
  text('DEEP RELAY', 30, 34, 34, '#f0fbff', 'left', 900);
  text('last shift of the abyssal relay', 238, 38, 16, '#7dd3fc');
  const m = MAPS[G.map];
  text(m.title + '   ·   Round ' + G.round + '   ·   ' + foes().length + ' hostiles left',
    1250, 34, 19, '#fde68a', 'right', 800);
  // turn-order ribbon by speed
  const order = [...G.units].filter(u => !u.dead).sort((a, b) => KINDS[b.kind].spd - KINDS[a.kind].spd);
  text('TURN ORDER', 30, 72, 12, '#7dd3fc', 'left', 800);
  order.forEach((u, i) => {
    const x = 128 + i * 40, y = 72;
    ctx.fillStyle = KINDS[u.kind].color;
    ctx.globalAlpha = u.side === 'hero' && u.moved && u.acted ? 0.35 : 1;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#2dd4bf' : '#fb7185'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke();
    if (G.sel === u) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.stroke(); }
    text(KINDS[u.kind].glyph, x, y + 1, 14, '#08222e', 'center', 900);
    ctx.globalAlpha = 1;
  });
  // Always-on objective + difficulty, where the old controls line sat
  // (controls now live in the briefing and the coach bar).
  text(objectiveShort() + '   ·   ' + (DIFF === 1 ? 'HARD' : 'NORMAL'),
    1250, 72, 16.5, DIFF === 1 ? '#fb923c' : '#fde68a', 'right', 800);
}
// ---------- coach bar: the next step, always named ----------
// Sits in the free strip under the board. Pure read of game state; the
// ready pips mirror each diver (dim = moved and acted, ring = selected).
function readyHeroes() { return heroes().filter(h => !h.moved || !h.acted); }
function drawCoach(t) {
  if (G.over || briefing) return;
  const x = 30, y = 628, w = 704, h = 64;
  const ready = readyHeroes();
  const armed = G.endArm && Date.now() - G.endArm < 4000 && G.phase === 'player';
  let msg, sub, fill = 'rgba(8,25,40,.88)', ink = '#f0fbff';
  if (armed) {
    msg = '⚠ ' + ready.length + (ready.length === 1 ? ' diver is' : ' divers are') + ' still ready';
    sub = 'Press END TURN again to hand over anyway — or keep commanding.';
    fill = 'rgba(69,26,3,.94)'; ink = '#fde68a';
  } else if (G.phase !== 'player') {
    msg = 'Noise-born moving…'; sub = 'Watch who they hunt — the FOCUS diver needs cover.';
    ink = '#fda4af';
  } else if (G.skillMode && G.sel) {
    msg = 'Choose a gold tile for ' + KINDS[G.sel.kind].skill;
    sub = KINDS[G.sel.kind].skillText + '  ·  Esc cancels.';
    ink = '#fde68a';
  } else if (!ready.length) {
    msg = 'All divers done — END TURN ▸'; sub = 'Space or the red button hands over to the noise-born.';
    fill = 'rgba(6,40,32,.92)'; ink = '#6ee7b7';
  } else if (G.sel && G.sel.side === 'hero' && !G.sel.acted && G.targets.length) {
    msg = G.sel.name + ': strike a red-ringed enemy';
    sub = 'Hover for the damage forecast · Q skill · W wait/defend.';
  } else if (G.sel && G.sel.side === 'hero' && !G.sel.moved) {
    msg = G.sel.name + ': click a blue tile to move';
    sub = 'The number is terrain cost · kelp and wrecks grant cover.';
  } else if (G.sel && G.sel.side === 'hero' && !G.sel.acted) {
    msg = G.sel.name + ': act, or brace with WAIT';
    sub = 'Q skill · W wait (+4 DEF, +3 HP) · U undo the move.';
  } else {
    msg = 'Select a diver to command'; sub = 'Tab cycles the ready crew · D paints danger tiles.';
  }
  panel(x, y, w, h, fill);
  text('NEXT', x + 24, y + 14, 11, '#7dd3fc', 'left', 900);
  text(msg, x + 24, y + 35, 20, ink, 'left', 800);
  text(sub, x + 24, y + 55, 12.5, 'rgba(203,225,240,.8)', 'left', 600);
  // ready pips, right-aligned
  const hs = heroes();
  text('READY ' + ready.length + '/' + hs.length, x + w - 24, y + 16, 12, '#7dd3fc', 'right', 800);
  hs.forEach((u, i) => {
    const px = x + w - 24 - (hs.length - 1 - i) * 34, py = y + 42;
    ctx.globalAlpha = (!u.moved || !u.acted) ? 1 : 0.3;
    ctx.fillStyle = KINDS[u.kind].color;
    ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.fill();
    text(KINDS[u.kind].glyph, px, py + 1, 12, '#08222e', 'center', 900);
    ctx.globalAlpha = 1;
    if (G.sel === u) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 15.5, 0, 7); ctx.stroke();
    }
  });
}

// ---------- debrief: persistent win / clear / lose panel ----------
function drawDebrief(t) {
  if (!G.over) return;
  const r = diveRating();
  const x = 320, y = 216, w = 640, h = 300;
  if (G.over === 'defeat') { ctx.fillStyle = 'rgba(20,2,8,.45)'; ctx.fillRect(0, 0, W, H); }
  panel(x, y, w, h, 'rgba(4,24,44,.97)');
  const title = G.over === 'victory' ? '★ THE DEEP GOES QUIET ★'
    : G.over === 'mapclear' ? 'RELAY HELD' : 'THE LIGHT GOES OUT';
  text(title, 640, y + 44, 36, G.over === 'defeat' ? '#fb7185' : '#f0fbff', 'center', 900);
  const sub = G.over === 'victory' ? 'All three relays held. The beacon sings again.'
    : G.over === 'mapclear' ? MAPS[G.map].title + ' cleared — next: ' + MAPS[G.map + 1].title
    : 'The noise takes ' + MAPS[G.map].title + '.';
  text(sub, 640, y + 80, 17, '#5eead4', 'center', 600);
  if (G.over === 'victory') {
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(640, y + 140, 34, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(640, y + 140, 34, 0, 7); ctx.stroke();
    text(r.rank, 640, y + 142, 40, '#fff7ed', 'center', 900);
    text('DIVE RANK', 640, y + 190, 12, '#7dd3fc', 'center', 800);
  }
  const stats = G.over === 'victory'
    ? [['Rounds', r.rounds], ['Silenced', G.totalKills], ['Divers standing', r.alive + '/5'],
       ['Difficulty', DIFF === 1 ? 'HARD' : 'NORMAL']]
    : [['Rounds', G.round], ['Silenced', G.kills], ['Divers standing', heroes().length + '/5'],
       ['Difficulty', DIFF === 1 ? 'HARD' : 'NORMAL']];
  stats.forEach(([a, b], i) => {
    const cxp = x + 44 + i * 142;
    ctx.fillStyle = 'rgba(45,212,191,.10)'; rr(cxp, y + 204, 130, 48, 9); ctx.fill();
    text(a.toUpperCase(), cxp + 65, y + 218, 11, '#7dd3fc', 'center', 800);
    text(String(b), cxp + 65, y + 238, 20, '#ffffff', 'center', 800);
  });
  if (G.over === 'defeat')
    text('Tip: D paints danger tiles · WAIT braces +4 DEF · hover shows exact forecasts.',
      640, y + 190, 15, '#fda4af', 'center', 600);
  if (G.over === 'mapclear')
    text(MAPS[G.map + 1].goal, 640, y + 190, 15.5, '#fde68a', 'center', 600);
  const pulse = 0.85 + Math.sin(t * 4) * 0.15;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#0f766e'; rr(490, y + h - 58, 300, 44, 12); ctx.fill();
  ctx.globalAlpha = 1;
  text(G.over === 'victory' ? '▶ DIVE AGAIN' : G.over === 'mapclear' ? '▶ NEXT RELAY' : '↻ RETRY THIS RELAY',
    640, y + h - 36, 19, '#ffffff', 'center', 900);
}

// ---------- mission briefing: first screen ----------
const BRIEF = { normal: { x: 350, y: 488, w: 260, h: 52 },
  hard: { x: 670, y: 488, w: 260, h: 52 }, start: { x: 490, y: 560, w: 300, h: 58 } };
function drawBriefing(t) {
  if (!briefing) return;
  ctx.fillStyle = 'rgba(2,10,18,.74)'; ctx.fillRect(0, 0, W, H);
  panel(230, 48, 820, 624, 'rgba(4,24,44,.97)');
  text('DEEP RELAY', 640, 102, 52, '#f0fbff', 'center', 900);
  text('last shift of the abyssal relay — five divers, three stations, one long night',
    640, 140, 16.5, '#7dd3fc', 'center', 600);
  text('THE MISSION', 300, 182, 13, '#5eead4', 'left', 900);
  const missions = [
    ['I', 'The Broken Relay', 'silence every noise-born'],
    ['II', 'Kelp Hollow', 'charge the beacon 3 turns — or silence them all'],
    ['III', 'The Last Relay', 'down the Pressure Prime; the rest will scatter'],
  ];
  missions.forEach(([n, name, goal], i) => {
    const yy = 210 + i * 30;
    ctx.fillStyle = '#155e63'; ctx.beginPath(); ctx.arc(322, yy, 13, 0, 7); ctx.fill();
    text(n, 322, yy + 1, 13, '#ecfeff', 'center', 900);
    text(name, 348, yy, 18, '#f0fbff', 'left', 800);
    text('— ' + goal, 560, yy, 16.5, 'rgba(203,225,240,.9)', 'left', 600);
  });
  text('HOW TO COMMAND', 300, 314, 13, '#5eead4', 'left', 900);
  const steps = [
    ['1', '#38bdf8', 'Select a diver, click a BLUE tile to move (number = terrain cost).'],
    ['2', '#fb7185', 'Click a RED-ringed enemy to strike — hover first for the exact forecast.'],
    ['3', '#facc15', 'Q skill · W wait/defend · D danger tiles · then END TURN (Space).'],
  ];
  steps.forEach(([n, color, s], i) => {
    const yy = 344 + i * 32;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(322, yy, 13, 0, 7); ctx.fill();
    text(n, 322, yy + 1, 14, '#08222e', 'center', 900);
    text(s, 348, yy, 17, '#e2f3ff', 'left', 600);
  });
  text('Red intent lines show exactly who the pack will hit, and for how much. Plan around them.',
    640, 452, 15.5, '#fda4af', 'center', 600);
  const diffBtn = (b, label, sub, on, color) => {
    ctx.fillStyle = on ? color : 'rgba(30,50,70,.85)'; rr(b.x, b.y, b.w, b.h, 12); ctx.fill();
    if (on) { ctx.strokeStyle = '#f0fbff'; ctx.lineWidth = 2.5; rr(b.x, b.y, b.w, b.h, 12); ctx.stroke(); }
    text(label, b.x + b.w / 2, b.y + 18, 19, '#ffffff', 'center', 900);
    text(sub, b.x + b.w / 2, b.y + 38, 13, 'rgba(240,251,255,.85)', 'center', 600);
  };
  diffBtn(BRIEF.normal, 'NORMAL', 'the intended dive', DIFF === 0, '#0f766e');
  diffBtn(BRIEF.hard, 'HARD', 'foes +2 ATK, +20% HP', DIFF === 1, '#b45309');
  const pulse = 0.88 + Math.sin(t * 4) * 0.12;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#be123c'; rr(BRIEF.start.x, BRIEF.start.y, BRIEF.start.w, BRIEF.start.h, 14); ctx.fill();
  ctx.globalAlpha = 1;
  text('▶ START DIVE', 640, BRIEF.start.y + 29, 24, '#ffffff', 'center', 900);
  text('Enter starts · N switches difficulty in game (restarts the map)',
    640, 646, 13.5, 'rgba(203,225,240,.75)', 'center', 600);
}
function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Letterbox margins only: the backdrop layer covers the whole logical
  // frame, so a full-canvas fill underneath it is pure overdraw.
  ctx.fillStyle = '#04101e';
  if (G.shake > 0) ctx.fillRect(0, 0, cv.width, cv.height); // shake shifts the frame off its margins
  else {
    if (ox > 0) { ctx.fillRect(0, 0, ox, cv.height); ctx.fillRect(cv.width - ox, 0, ox, cv.height); }
    if (oy > 0) { ctx.fillRect(0, 0, cv.width, oy); ctx.fillRect(0, cv.height - oy, cv.width, oy); }
  }
  const shx = G.shake > 0 ? (rnd() - 0.5) * G.shake : 0, shy = G.shake > 0 ? (rnd() - 0.5) * G.shake : 0;
  ctx.setTransform(scale, 0, 0, scale, ox + shx * scale, oy + shy * scale);
  // abyss backdrop: cached gradient + live god-rays + batched marine snow
  // (kept as separate layers in the original order: the board frame is
  // translucent, so rays/snow under it tint the frame margin)
  const paintBg = () => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a2e47'); bg.addColorStop(0.55, '#062036'); bg.addColorStop(1, '#030d18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  };
  if (!paintLayer(layer('bg', 0, 0, W, H), 'bg', paintBg)) paintBg();
  // god-rays: five same-style quads as subpaths of one path, one fill
  ctx.fillStyle = 'rgba(125,211,252,.05)';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const rx = 120 + i * 260 + Math.sin(t * 0.3 + i) * 30;
    ctx.moveTo(rx, 0); ctx.lineTo(rx + 90, 0); ctx.lineTo(rx + 190, H); ctx.lineTo(rx + 40, H); ctx.closePath();
  }
  ctx.fill();
  // marine snow: 70 same-style motes as subpaths of one path, one fill
  ctx.fillStyle = 'rgba(224,242,254,.5)';
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % W, sy = ((i * 97.7 + t * (6 + i % 5)) % H), r = 1 + (i % 3) * 0.6;
    ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, 7);
  }
  ctx.fill();
  if (!paintLayer(layer('top', 0, 0, W, 92), topSig(), () => drawTop(t))) drawTop(t);
  // board: static layer (frame + tile bases + static decor) + live animation
  if (!paintLayer(layer('board', BX - 10, BY - 10, COLS * TILE + 20, ROWS * TILE + 20),
      'map' + G.map, paintBoardStatic)) paintBoardStatic();
  drawTileAnims(t);
  // move range: all tiles share one fill path and one stroke path
  // (tiles never overlap, so batched translucent fills composite identically)
  if (G.sel && G.phase === 'player' && !G.skillMode) {
    // Parsed tile list memoised on the reach Map's identity (select()
    // replaces the Map whenever reach is recomputed) + the sel tile.
    if (reachMemo.map !== G.reach || reachMemo.x !== G.sel.x || reachMemo.y !== G.sel.y) {
      const tiles = [];
      for (const [kk, c] of G.reach) {
        const [x, y] = kk.split(',').map(Number);
        if (x !== G.sel.x || y !== G.sel.y) tiles.push([x, y, c]);
      }
      reachMemo = { map: G.reach, x: G.sel.x, y: G.sel.y, tiles };
    }
    const tiles = reachMemo.tiles;
    ctx.beginPath();
    for (const [x, y] of tiles)
      rrPath(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 9);
    ctx.fillStyle = 'rgba(56,189,248,.34)'; ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,.75)'; ctx.lineWidth = 1.6; ctx.stroke();
    for (const [x, y, c] of tiles)
      text(String(c), BX + x * TILE + 13, BY + y * TILE + 13, 12, 'rgba(224,242,254,.9)', 'center', 800);
  }
  if (G.skillMode && G.sel) {
    ctx.beginPath();
    for (const [x, y] of skillTiles(G.sel))
      rrPath(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 9);
    ctx.fillStyle = 'rgba(250,204,21,.30)'; ctx.fill();
    ctx.strokeStyle = 'rgba(253,224,71,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // vent eruption telegraph: vents pulse red the round before they blow
  if (G.round % 3 === 2) {
    const p = 0.45 + Math.sin(t * 7) * 0.3;
    const vents = [];
    ctx.beginPath();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (tileAt(x, y) !== 'e') continue;
      vents.push([x, y]);
      rrPath(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 9);
    }
    ctx.strokeStyle = 'rgba(248,113,113,' + p + ')'; ctx.lineWidth = 3; ctx.stroke();
    for (const [x, y] of vents)
      text('⚠', BX + x * TILE + TILE - 13, BY + y * TILE + 14, 15, '#fca5a5', 'center', 900);
  }
  // Danger zone + enemy intent: results cached under stateSig() (see above);
  // only the lines/tiles themselves are drawn per frame.
  if (G.phase === 'player' && (!G.focus || G.focus.dead)) G.focus = pickFocus();
  const sig = G.phase === 'player' ? stateSig() : null;
  if (G.danger && G.phase === 'player') {
    ctx.beginPath();
    for (const [x, y] of dangerTiles(sig))
      rrPath(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4, 8);
    ctx.fillStyle = 'rgba(225,29,72,.30)'; ctx.fill();
  }
  // enemy intent: exact planned target + damage (solid = can hit, dashed = advancing)
  if (G.phase === 'player') {
    const intents = intentList(sig);
    ctx.lineWidth = 1.8;
    for (const it of intents) {
      const canHit = it.dmg !== null;
      ctx.setLineDash(canHit ? [] : [5, 7]);
      ctx.strokeStyle = canHit ? 'rgba(251,113,133,.75)' : 'rgba(251,113,133,.35)';
      ctx.beginPath(); ctx.moveTo(tileCX(it.f.x), tileCY(it.f.y) - 6);
      ctx.lineTo(tileCX(it.target.x), tileCY(it.target.y) - 6); ctx.stroke();
      if (canHit) {
        const mx = (tileCX(it.f.x) + tileCX(it.target.x)) / 2, my = (tileCY(it.f.y) + tileCY(it.target.y)) / 2 - 14;
        ctx.fillStyle = 'rgba(80,7,36,.9)'; ctx.beginPath(); ctx.arc(mx, my, 12, 0, 7); ctx.fill();
        text('-' + it.dmg, mx, my + 1, 12.5, '#fecdd3', 'center', 900);
      }
    }
    ctx.setLineDash([]);
    if (G.focus && !G.focus.dead) {
      ctx.strokeStyle = 'rgba(253,224,71,.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(tileCX(G.focus.x), tileCY(G.focus.y) - 4, 34, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      text('FOCUS', tileCX(G.focus.x), tileCY(G.focus.y) - 44, 11, '#fde68a', 'center', 900);
    }
  }
  // cursor + hover
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4;
  rr(BX + G.cursor.x * TILE + 2, BY + G.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
  if (G.sel) {
    const p = 0.6 + Math.sin(t * 5) * 0.4;
    ctx.strokeStyle = 'rgba(45,212,191,' + p + ')'; ctx.lineWidth = 3.4;
    rr(BX + G.sel.x * TILE + 2, BY + G.sel.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
  }
  for (const u of [...G.units].filter(u => !u.dead).sort((a, b) => a.py - b.py)) drawUnit(u, t);
  // target rings
  if (G.sel && !G.skillMode) for (const v of G.targets) {
    const p = 1 + Math.sin(t * 6) * 0.08;
    ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(tileCX(v.x), tileCY(v.y) - 4, 30 * p, 0, 7); ctx.stroke();
    text('⚔', tileCX(v.x) + 26, tileCY(v.y) - 34, 19, '#fda4af', 'center', 900);
  }
  // projectiles, particles, floats
  for (const s of G.shots) {
    const px = s.x1 + (s.x2 - s.x1) * s.t, py = s.y1 + (s.y2 - s.y1) * s.t - Math.sin(s.t * Math.PI) * 46;
    ctx.strokeStyle = s.color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px - (s.x2 - s.x1) * 0.07, py - (s.y2 - s.y1) * 0.07 + 6); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 3.4, 0, 7); ctx.fill();
  }
  // particles batched by colour + alpha bucket (alpha quantised to 1/16,
  // a <0.03 step); overlapping same-bucket motes composite in one fill
  if (G.particles.length) {
    const buckets = new Map();
    for (const p of G.particles) {
      const a = Math.round(clamp(1 - p.t / p.life, 0, 1) * 16);
      const k = p.color + '|' + a;
      if (!buckets.has(k)) buckets.set(k, { color: p.color, a: a / 16, pts: [] });
      buckets.get(k).pts.push(p);
    }
    for (const b of buckets.values()) {
      ctx.globalAlpha = b.a; ctx.fillStyle = b.color;
      ctx.beginPath();
      for (const p of b.pts) { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, 7); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const f of G.floats) {
    ctx.globalAlpha = clamp(1.4 - f.t, 0, 1);
    text(f.text, f.x, f.y - f.t * 42, 21, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  if (!paintLayer(layer('panel', 756, BY, 494, 588), panelSig(), () => drawPanel(t))) drawPanel(t);
  drawCoach(t);
  // banner (the debrief panel supersedes it once a map ends)
  if (G.banner && G.banner.t < 2.6 && !G.over && !briefing) {
    const a = G.banner.t < 0.25 ? G.banner.t / 0.25 : G.banner.t > 2.1 ? (2.6 - G.banner.t) / 0.5 : 1;
    ctx.globalAlpha = clamp(a, 0, 1) * 0.96;
    panel(240, 292, 800, 128, '#04182c');
    text(G.banner.title, 640, 340, 42, '#f0fbff', 'center', 900);
    text(G.banner.sub, 640, 386, 20, '#5eead4', 'center', 600);
    ctx.globalAlpha = 1;
  }
  drawDebrief(t);
  drawBriefing(t);
}

// ---------- input ----------
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  const px = (e.clientX - r.left) * (cv.width / r.width), py = (e.clientY - r.top) * (cv.height / r.height);
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}
const inBtn = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
function tileFromPoint(p) {
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}
// UI-only END TURN guard: while divers are still ready the first press
// only arms a warning (coach bar + button turn amber for 4s); the second
// press hands over. The endTurn() API itself is untouched, so automated
// play that drives it directly is never stalled by the guard.
function requestEndTurn() {
  if (briefing) { briefing = false; cue('start'); return; }
  if (G.phase !== 'player' || G.over) return;
  const ready = readyHeroes();
  if (ready.length && !(G.endArm && Date.now() - G.endArm < 4000)) {
    G.endArm = Date.now(); cue('warn');
    log('⚠ ' + ready.length + ' diver(s) still ready — END TURN again to confirm.');
    return;
  }
  G.endArm = 0;
  endTurn();
}
function clickTile(x, y) {
  briefing = false; // API play dismisses the briefing and still acts
  G.endArm = 0;
  if (G.over) {
    if (G.over === 'mapclear') startMap(G.map + 1, true);
    else if (G.over === 'victory') startMap(0, false);
    else startMap(G.map, false);
    return;
  }
  if (G.phase !== 'player') return;
  G.cursor = { x, y };
  const u = unitAt(x, y), sel = G.sel;
  if (G.skillMode && sel) {
    if (skillTiles(sel).some(([sx, sy]) => sx === x && sy === y)) { G.skillMode = false; useSkill(sel, x, y); }
    else { G.skillMode = false; select(sel); }
    return;
  }
  if (u && u.side === 'hero') { select(u); beep(520, 0.05, 'sine', 0.03); return; }
  if (sel && u && u.side === 'foe' && G.targets.includes(u)) {
    sel.acted = true; G.undo = null; strike(sel, u); afterAction(sel); return;
  }
  if (sel && !sel.moved && G.reach.has(key(x, y))) {
    moveUnit(sel, x, y); select(sel);
    if (sel.acted) afterAction(sel);
    return;
  }
  if (u) { G.hover = { x, y }; log(u.name + ' — ' + KINDS[u.kind].name + ', ' + u.hp + ' HP.'); }
}
cv.addEventListener('pointermove', e => {
  const p = toLogical(e), t = tileFromPoint(p);
  G.hover = t;
});
cv.addEventListener('pointerdown', e => {
  const p = toLogical(e);
  if (briefing) {
    if (inBtn(p, BRIEF.normal) || inBtn(p, BRIEF.hard)) {
      const want = inBtn(p, BRIEF.hard) ? 1 : 0;
      if (want !== DIFF) { DIFF = want; startMap(0, false); }
      beep(660, 0.07, 'triangle', 0.04);
      return; // stay on the briefing so START is a deliberate press
    }
    briefing = false; cue('start');
    log('Dive started — ' + objectiveText());
    return;
  }
  if (inBtn(p, BTN.end)) { requestEndTurn(); return; }
  if (inBtn(p, BTN.wait)) { waitDefend(G.sel); return; }
  if (inBtn(p, BTN.danger)) { G.danger = !G.danger; log('Danger zone ' + (G.danger ? 'shown — red tiles are in enemy reach.' : 'hidden.')); return; }
  if (inBtn(p, BTN.undo)) { undoMove(); return; }
  if (inBtn(p, BTN.skill)) {
    const u = G.sel;
    if (u && u.side === 'hero' && !u.acted && u.cd === 0 && G.phase === 'player') {
      if (u.kind === 'warden') useSkill(u, u.x, u.y);
      else { G.skillMode = !G.skillMode; log('Choose a gold tile for ' + KINDS[u.kind].skill + '.'); }
    }
    return;
  }
  const t = tileFromPoint(p);
  if (t) clickTile(t.x, t.y);
  else if (G.over) clickTile(0, 0);
});
addEventListener('blur', () => { if (G) G.endArm = 0; }); // stale confirm dies
addEventListener('keydown', e => {
  if (briefing) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault(); briefing = false; cue('start');
    } else if (e.key.toLowerCase() === 'n') {
      DIFF = DIFF === 0 ? 1 : 0; startMap(0, false); beep(660, 0.07, 'triangle', 0.04);
    }
    return;
  }
  if (e.key === 'Tab') { e.preventDefault();
    const ready = heroes().filter(h => !h.moved || !h.acted);
    if (ready.length) select(ready[(ready.indexOf(G.sel) + 1) % ready.length]);
  } else if (e.key === ' ' || e.key === 'Spacebar') {
    e.preventDefault();
    if (!e.repeat) requestEndTurn(); // held Space must not self-confirm
  }
  else if (e.key === 'Escape') { G.skillMode = false; if (G.sel) select(G.sel); }
  else if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    G.cursor.x = clamp(G.cursor.x + d[0], 0, COLS - 1);
    G.cursor.y = clamp(G.cursor.y + d[1], 0, ROWS - 1);
    G.hover = { ...G.cursor };
  } else if (e.key === 'Enter') clickTile(G.cursor.x, G.cursor.y);
  else if (e.key.toLowerCase() === 'q') {
    const u = G.sel;
    if (u && !u.acted && u.cd === 0) { if (u.kind === 'warden') useSkill(u, u.x, u.y); else G.skillMode = !G.skillMode; }
  }
  else if (e.key.toLowerCase() === 'w') waitDefend(G.sel);
  else if (e.key.toLowerCase() === 'u') undoMove();
  else if (e.key.toLowerCase() === 'd') { G.danger = !G.danger; log('Danger zone ' + (G.danger ? 'shown.' : 'hidden.')); }
  else if (e.key.toLowerCase() === 'n') {
    DIFF = DIFF === 0 ? 1 : 0;
    log('Difficulty: ' + (DIFF === 1 ? 'HARD — foes +2 ATK, +20% HP.' : 'NORMAL.'));
    startMap(G.map, false);
    banner(DIFF === 1 ? 'HARD MODE' : 'NORMAL MODE',
      DIFF === 1 ? 'Foes +2 ATK, +20% HP — map restarted.' : 'The intended dive — map restarted.');
  }
});

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  for (const u of G.units) {
    u.px += (u.x - u.px) * Math.min(1, dt * 9);
    u.py += (u.y - u.py) * Math.min(1, dt * 9);
    if (u.flash > 0) u.flash -= dt;
  }
  if (G.particles.length) {
    G.particles = G.particles.filter(p => (p.t += dt) < p.life);
    for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
  }
  if (G.floats.length) G.floats = G.floats.filter(f => (f.t += dt) < 1.35);
  if (G.shots.length) G.shots = G.shots.filter(s => (s.t += dt * 3.2) < 1);
  if (G.banner) G.banner.t += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  draw(t);
requestAnimationFrame(frame);
}

// ---------- boot & staged screenshot scenes (?shot=briefing|cover|battle|skill|kelp|victory) ----------
const q = new URLSearchParams(location.search);
startMap(clamp(parseInt(q.get('map') || '0', 10) || 0, 0, MAPS.length - 1), false);
const shot = q.get('shot');
// Real players land on the mission briefing; staged scenes skip it so the
// battle screenshots stay clean, except ?shot=briefing which poses it.
briefing = !shot || shot === 'briefing';
if (shot === 'cover' || shot === 'battle') {
  // mid-battle: heroes advanced, one foe wounded, archer selected with targets in range
  const pos = { warden: [4, 3], lancer: [5, 4], archer: [4, 2], pyre: [3, 5], medic: [3, 6] };
  for (const u of heroes()) { const [x, y] = pos[u.kind]; u.x = u.px = x; u.y = u.py = y; }
  const foePos = [[7, 2], [8, 4], [7, 5], [9, 3], [8, 1], [7, 6]];
  foes().forEach((u, i) => { if (foePos[i]) { u.x = u.px = foePos[i][0]; u.y = u.py = foePos[i][1]; } });
  foes()[0].hp = 13; foes()[2].hp = 9; heroes()[0].hp = 27;
  foes()[0].status.mark = 2; foes()[1].status.burn = 2; heroes()[1].status.acid = 1;
  G.round = 2; G.banner = null; G.danger = true; G.focus = pickFocus();
  log('⚠ Vents glow hotter — eruption next round!');
  log('The pack fixates on ' + G.focus.name + ' — danger zone shown.');
  select(heroes().find(u => u.kind === 'archer'));
  G.hover = { x: 7, y: 2 };
} else if (shot === 'skill') {
  const pos = { warden: [5, 4], lancer: [4, 3], archer: [3, 2], pyre: [5, 5], medic: [4, 6] };
  for (const u of heroes()) { const [x, y] = pos[u.kind]; u.x = u.px = x; u.y = u.py = y; }
  const foePos = [[7, 4], [8, 5], [7, 6], [9, 4], [8, 2], [6, 6]];
  foes().forEach((u, i) => { if (foePos[i]) { u.x = u.px = foePos[i][0]; u.y = u.py = foePos[i][1]; } });
  G.round = 4; G.banner = null;
  select(heroes().find(u => u.kind === 'pyre'));
  G.skillMode = true;
  burst(7, 4, '#ff7a59', 30, 200); burst(7, 5, '#ffd166', 22, 160);
  floatText(7, 4, 'FLARE NOVA', '#ffd166');
  log('Maren charges Flare Nova — choose the blast centre.');
} else if (shot === 'kelp') {
  // Kelp Hollow mid-charge: diver on the beacon, danger zone on, ambush warned
  startMap(1, false);
  const pos = { warden: [4, 4], lancer: [5, 3], archer: [3, 6], pyre: [4, 2], medic: [3, 4] };
  for (const u of heroes()) { const [x, y] = pos[u.kind]; u.x = u.px = x; u.y = u.py = y; u.level = 2; }
  G.round = 3; G.charge = 1; G.banner = null; G.danger = true; G.focus = pickFocus();
  log('⚠ Something fast is circling the kelp…');
  log('Bram holds the beacon — charge 1/3!');
  select(heroes().find(u => u.kind === 'lancer'));
} else if (shot === 'victory') {
  // True finale debrief: third relay, Prime down, rank panel up.
  startMap(2, false);
  for (const u of foes()) { u.dead = true; u.hp = 0; }
  heroes().forEach((u, i) => { u.level = 3; u.maxHp += 8; u.hp = u.maxHp; u.x = u.px = 4 + i; u.y = u.py = 3 + (i % 2); });
  G.round = 5; G.kills = 8; G.totalKills = 19; G.totalRounds = 11;
  checkEnd(); if (G.banner) G.banner.t = 0.6;
  log('The relay is held. The beacon sings again.');
  select(heroes()[0]);
}
window.__deepRelay = { get state() { return G; }, get briefing() { return briefing; },
  clickTile, endTurn, requestEndTurn, startMap, reachable, forecast };
requestAnimationFrame(frame);

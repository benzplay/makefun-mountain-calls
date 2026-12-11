// World generation: nine connected regions in a 3x3 pass, one seeded quest,
// one true clue, gear placed before the danger it opens.
import { makeRng, key } from './rng.js';

export const W = 30;
export const H = 17;

// Region roles run foothill (1, south-west) to summit shrine (9, north-east).
// The grid is stored north row first so the minimap reads like a map.
const ROLES = [
  { name: 'Goat Ledge',     biome: 'scree',  floor: '.', deco: ',', hazard: null,  foes: ['goat', 'goat'] },
  { name: 'Frozen Tarn',    biome: 'ice',    floor: '.', deco: "'", hazard: '=',   foes: ['wraith', 'wolf'] },
  { name: 'Summit Shrine',  biome: 'summit', floor: '.', deco: '*', hazard: null,  foes: ['beast'] },
  { name: 'River Crossing', biome: 'river',  floor: '.', deco: ',', hazard: '~',   foes: ['bandit', 'wolf'] },
  { name: 'Wind Gap',       biome: 'chasm',  floor: '.', deco: ',', hazard: '%',   foes: ['spider', 'goat'] },
  { name: 'Ember Cave',     biome: 'ember',  floor: '.', deco: ',', hazard: '^',   foes: ['spider', 'wraith'] },
  { name: 'Foothill Pines', biome: 'pine',   floor: '.', deco: ',', hazard: null,  foes: ['wolf'] },
  { name: 'Pine Hollow',    biome: 'pine',   floor: '.', deco: ',', hazard: null,  foes: ['wolf', 'wolf'] },
  { name: 'Mist Hollow',    biome: 'mist',   floor: '.', deco: ':', hazard: ':',   foes: ['wraith', 'bandit'] },
];
// Display numbers: 1 = start (south-west), 9 = summit (north-east).
const NUMBER = [7, 8, 9, 4, 5, 6, 1, 2, 3];

const QUESTS = [
  { type: 'relic', verb: 'Recover', thing: 'the Sun Relic', glyph: '*',
    done: 'The Sun Relic is warm in your pack. Now get back down alive.',
    clueGear: 'lantern' },
  { type: 'curse', verb: 'Break', thing: 'the curse on the shrine bell', glyph: 'Y',
    done: 'The bell cracks, the curse sighs out of the stone. Run for home.',
    clueGear: 'salt' },
  { type: 'beast', verb: 'Drive out', thing: 'Old One-Eye, beast of the pass', glyph: 'B',
    done: 'Old One-Eye flees over the ridge, howling. The pass is yours — if you get home.',
    clueGear: 'axe' },
];

const GEAR_SPOTS = [
  // [regionNumber, gearId] — always before the danger it opens.
  [1, 'plank'], [2, 'lantern'], [2, 'rope'], [3, 'crampons'],
  [4, 'shield'], [5, 'cloak'], [6, 'salt'], [7, 'boots'],
  [8, 'chime'], [5, 'axe'],
];

function blankRegion(rng, role, number) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : role.floor);
    }
    tiles.push(row);
  }
  // Rock and pine clusters, denser away from the middle.
  const clusters = rng.int(7, 11);
  for (let i = 0; i < clusters; i++) {
    const cx = rng.int(2, W - 3), cy = rng.int(2, H - 3);
    const glyph = role.biome === 'pine' && rng.chance(0.7) ? 'T' : '#';
    const size = rng.int(2, 6);
    let x = cx, y = cy;
    for (let s = 0; s < size; s++) {
      if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[y][x] = glyph;
      x += rng.int(-1, 1); y += rng.int(-1, 1);
    }
  }
  // Decoration that reads as terrain but never blocks.
  for (let i = 0; i < 26; i++) {
    const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
    if (tiles[y][x] === '.') tiles[y][x] = role.deco;
  }
  // A hazard band across the region: the gear gate. One narrow safe gap
  // exists, but it is guarded — gear turns a fight into a walk.
  if (role.hazard && role.hazard !== ':') {
    const vertical = rng.chance(0.5);
    const gap = rng.int(3, (vertical ? H : W) - 4);
    const line = vertical ? rng.int(10, W - 11) : rng.int(5, H - 6);
    for (let i = 1; i < (vertical ? H - 1 : W - 1); i++) {
      if (Math.abs(i - gap) <= 0) continue;
      const x = vertical ? line : i, y = vertical ? i : line;
      if (tiles[y][x] !== '#') tiles[y][x] = role.hazard;
    }
  }
  if (role.hazard === ':') {
    for (let i = 0; i < 70; i++) {
      const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
      if (tiles[y][x] === '.') tiles[y][x] = ':';
    }
  }
  return { number, name: role.name, biome: role.biome, tiles, foes: [], items: [], visited: false, changed: false };
}

function carve(tiles, x0, y0, x1, y1) {
  let x = x0, y = y0;
  while (x !== x1) { if (tiles[y][x] === '#' || tiles[y][x] === 'T') tiles[y][x] = '.'; x += Math.sign(x1 - x); }
  while (y !== y1) { if (tiles[y][x] === '#' || tiles[y][x] === 'T') tiles[y][x] = '.'; y += Math.sign(y1 - y); }
  if (tiles[y][x] === '#' || tiles[y][x] === 'T') tiles[y][x] = '.';
}

const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
export const OPPOSITE = { N: 'S', S: 'N', E: 'W', W: 'E' };

function gatePos(dir) {
  if (dir === 'N') return { x: (W / 2) | 0, y: 0 };
  if (dir === 'S') return { x: (W / 2) | 0, y: H - 1 };
  if (dir === 'W') return { x: 0, y: (H / 2) | 0 };
  return { x: W - 1, y: (H / 2) | 0 };
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const quest = { ...QUESTS[rng.int(0, 2)] };
  const regions = ROLES.map((role, i) => blankRegion(rng, role, NUMBER[i]));
  const byNumber = (n) => regions.find((r) => r.number === n);
  const gridPos = (idx) => ({ gx: idx % 3, gy: (idx / 3) | 0 });

  // Gates between every pair of neighbouring regions: all nine connected.
  regions.forEach((region, idx) => {
    const { gx, gy } = gridPos(idx);
    region.gates = {};
    for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx > 2 || ny > 2) continue;
      const target = regions[ny * 3 + nx];
      const pos = gatePos(dir);
      region.tiles[pos.y][pos.x] = '+';
      region.gates[dir] = { ...pos, to: target.number };
      carve(region.tiles, pos.x, pos.y, (W / 2) | 0, (H / 2) | 0);
    }
    // Keep the centre clear so every gate reaches every other gate.
    for (let y = 7; y <= 9; y++) for (let x = 13; x <= 16; x++)
      if (region.tiles[y][x] === '#' || region.tiles[y][x] === 'T') region.tiles[y][x] = '.';
  });

  const freeSpot = (region, minDistFrom = null) => {
    for (let tries = 0; tries < 300; tries++) {
      const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
      const t = region.tiles[y][x];
      if (t !== '.' && t !== ',') continue;
      if (region.items.some((i) => i.x === x && i.y === y)) continue;
      if (region.foes.some((f) => f.x === x && f.y === y)) continue;
      if (minDistFrom && Math.abs(x - minDistFrom.x) + Math.abs(y - minDistFrom.y) < 6) continue;
      return { x, y };
    }
    return { x: 15, y: 8 };
  };

  // Start: foothill exit and the clue cairn.
  const start = byNumber(1);
  start.tiles[13][4] = '>';
  start.exit = { x: 4, y: 13 };
  start.tiles[11][6] = '!';
  start.cairn = { x: 6, y: 11 };
  carve(start.tiles, 4, 13, 15, 8); carve(start.tiles, 6, 11, 15, 8);
  start.tiles[13][4] = '>'; start.tiles[11][6] = '!';

  // Objective at the summit shrine.
  const summit = byNumber(9);
  summit.objective = { x: 15, y: 4, glyph: quest.glyph, taken: false };
  carve(summit.tiles, 15, 4, 15, 8);
  for (let y = 3; y <= 5; y++) for (let x = 13; x <= 17; x++)
    if (summit.tiles[y][x] === '#') summit.tiles[y][x] = '.';

  // Gear and rations.
  for (const [num, id] of GEAR_SPOTS) {
    const region = byNumber(num);
    const spot = freeSpot(region);
    region.items.push({ ...spot, kind: 'gear', id });
  }
  for (const num of [1, 3, 4, 6, 8]) {
    const region = byNumber(num);
    region.items.push({ ...freeSpot(region), kind: 'ration', id: 'ration' });
  }

  // Foes. The beast only guards the summit on a beast quest; otherwise the
  // shrine is held by a wraith and a wolf.
  regions.forEach((region, idx) => {
    let kinds = ROLES[idx].foes;
    if (region.number === 9 && quest.type !== 'beast') kinds = ['wraith', 'wolf'];
    if (region.number === 1) kinds = ['wolf'];
    for (const kind of kinds) {
      const spot = freeSpot(region, region.number === 1 ? { x: 5, y: 12 } : null);
      region.foes.push(makeFoe(kind, spot.x, spot.y, rng));
    }
  });

  const clue = `Cairn clue (true): ${quest.thing} waits at the Summit Shrine, ` +
    `region 9, north-east. Carry ${quest.clueGear === 'axe' ? 'an ice axe' : quest.clueGear === 'salt' ? 'salt' : 'a storm lantern'} ` +
    `for the last stretch — and keep a ration for the way back. The pass changes behind you.`;

  return { seed: String(seed), quest, clue, regions, byNumber };
}

export const FOE_TYPES = {
  wolf:   { glyph: 'w', name: 'pass wolf',   hp: 6,  dmg: 2, pattern: 'lunge',  feedable: true,
            tell: 'crouches — it will LUNGE in a straight line' },
  goat:   { glyph: 'g', name: 'cliff goat',  hp: 7,  dmg: 3, pattern: 'charge', feedable: true,
            tell: 'paws the scree — it will CHARGE along its row/column' },
  wraith: { glyph: 'W', name: 'mist wraith', hp: 5,  dmg: 2, pattern: 'phase',  feedable: false,
            tell: 'drifts through stone toward you — salt banishes it' },
  bandit: { glyph: 'b', name: 'toll bandit', hp: 8,  dmg: 2, pattern: 'steal',  feedable: true,
            tell: 'eyes your pack — it will STEAL a ration, then flee' },
  spider: { glyph: 's', name: 'cave spider', hp: 5,  dmg: 2, pattern: 'web',    feedable: false,
            tell: 'spins — it will WEB your tile and bite' },
  beast:  { glyph: 'B', name: 'Old One-Eye', hp: 16, dmg: 4, pattern: 'charge', feedable: true,
            tell: 'lowers its great head — a CHARGE is coming' },
};

let foeSeq = 0;
export function makeFoe(kind, x, y, rng) {
  const t = FOE_TYPES[kind];
  return { id: ++foeSeq, kind, glyph: t.glyph, name: t.name, x, y,
           hp: t.hp, maxHp: t.hp, dmg: t.dmg, stun: 0, fed: false,
           phase: rng ? rng.int(0, 2) : 0, intent: '' };
}

export { key };

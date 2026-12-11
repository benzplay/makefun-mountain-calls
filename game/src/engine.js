// Engine: keyboard turns, telegraphed foe patterns, and the tactical choice
// in every ordinary encounter — attack, shove into terrain, feed, or brace.
// The pass transforms when the quest is done and you turn for home.
import { generateWorld, makeFoe, FOE_TYPES, OPPOSITE, W, H } from './world.js';
import { GEAR, HAZARDS, MAX_GEAR, hasGear, shoveOutcome } from './gear.js';
import { makeRng, dist } from './rng.js';

export function newRun(seed) {
  const world = generateWorld(seed);
  const state = {
    world, seed: String(seed), turn: 0, phase: 'out', // out | return | won | dead
    region: 1, px: 5, py: 12, hp: 20, maxHp: 20, stamina: 5, maxStamina: 5,
    rations: 2, gear: [], kills: 0, fed: 0, shoves: 0, clueRead: false,
    braced: false, webbed: 0, pendingPickup: null, help: false,
    log: [], banner: '', outcome: '',
  };
  const start = world.byNumber(1);
  start.visited = true;
  say(state, `The mountain calls. Quest: ${world.quest.verb.toLowerCase()} ${world.quest.thing}.`);
  say(state, 'Read the cairn (!) — its clue is true. Arrows/WASD move, ? for help.');
  refreshIntents(state);
  return state;
}

export const regionOf = (state) => state.world.byNumber(state.region);
export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

const tileAt = (region, x, y) =>
  x < 0 || y < 0 || x >= W || y >= H ? '#' : region.tiles[y][x];
const foeAt = (region, x, y) => region.foes.find((f) => f.x === x && f.y === y && f.hp > 0);
const solid = (t) => t === '#' || t === 'T' || t === '!';

export function nearestFoe(state, maxDist = 99) {
  const region = regionOf(state);
  let best = null, bestD = maxDist + 1;
  for (const foe of region.foes) {
    if (foe.hp <= 0 || foe.fed) continue;
    const d = dist(foe, { x: state.px, y: state.py });
    if (d < bestD) { bestD = d; best = foe; }
  }
  return best;
}

// Each foe telegraphs its next move: the player chooses against a known intent.
export function refreshIntents(state) {
  const region = regionOf(state);
  for (const foe of region.foes) {
    if (foe.hp <= 0) { foe.intent = ''; continue; }
    if (foe.fed) { foe.intent = 'fed and leaving'; continue; }
    if (foe.stun > 0) { foe.intent = `stunned (${foe.stun})`; continue; }
    const d = dist(foe, { x: state.px, y: state.py });
    const aligned = foe.x === state.px || foe.y === state.py;
    const type = FOE_TYPES[foe.kind];
    if (d > 7) foe.intent = 'prowling';
    else if (type.pattern === 'lunge' && aligned && d <= 3 && (state.turn + foe.phase) % 3 === 0)
      foe.intent = 'WILL LUNGE — step aside or brace!';
    else if (type.pattern === 'charge' && aligned && d <= 5)
      foe.intent = 'WILL CHARGE — bait into rock or brace!';
    else if (type.pattern === 'steal' && d <= 2) foe.intent = 'WILL STEAL a ration';
    else if (type.pattern === 'web' && d <= 3) foe.intent = 'WILL WEB your tile';
    else if (d === 1) foe.intent = `WILL BITE for ${foe.dmg}`;
    else foe.intent = type.tell;
  }
}

function damagePlayer(state, amount, why) {
  if (state.braced) {
    amount = hasGear(state, 'shield') ? 0 : Math.ceil(amount / 2);
    say(state, amount === 0 ? `Your shield takes it all. ${why}` : `Braced — only ${amount} gets through. ${why}`);
  } else if (amount > 0) say(state, `${why} (-${amount} HP)`);
  state.hp -= amount;
  if (state.hp <= 0 && state.phase !== 'dead') {
    state.hp = 0;
    state.phase = 'dead';
    state.outcome = `Died in ${regionOf(state).name} (region ${state.region}) on turn ${state.turn}. ` +
      `The mountain keeps what it catches. Quest: ${state.world.quest.verb} ${state.world.quest.thing} — unfinished.`;
    say(state, 'You die. The run ends. Press R to try the seed again, N for a new seed.');
  }
}

function hurtFoe(state, foe, amount, why) {
  foe.hp -= amount;
  if (foe.hp <= 0) {
    state.kills++;
    say(state, `${why} The ${foe.name} is done for.`);
    if (foe.kind === 'beast' && state.world.quest.type === 'beast') completeQuest(state);
  } else say(state, `${why} ${foe.name} HP ${foe.hp}/${foe.maxHp}.`);
}

export function completeQuest(state) {
  if (state.phase !== 'out') return;
  state.phase = 'return';
  state.banner = 'THE PASS CHANGES BEHIND YOU';
  say(state, state.world.quest.done);
  transformPass(state);
  say(state, 'Avalanches, rising rivers, night falling. Reach the foothill exit (>) in region 1.');
}

// The return journey: every region changes, but gates stay reachable.
export function transformPass(state) {
  const rng = makeRng(state.seed + ':return');
  for (const region of state.world.regions) {
    region.changed = true;
    // Avalanche rocks on open floor (never on gates, items, or the player).
    for (let i = 0; i < 14; i++) {
      const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
      const t = region.tiles[y][x];
      if ((t === '.' || t === ',') && !(region.number === state.region && x === state.px && y === state.py)
          && !region.items.some((it) => it.x === x && it.y === y))
        region.tiles[y][x] = '#';
    }
    // Rivers rise, embers spread, mist thickens.
    const spread = region.biome === 'river' ? '~' : region.biome === 'ember' ? '^' : region.biome === 'mist' ? ':' : null;
    if (spread) {
      const seeds = [];
      region.tiles.forEach((row, y) => row.forEach((t, x) => { if (t === spread) seeds.push([x, y]); }));
      for (const [x, y] of seeds) {
        const nx = x + rng.int(-1, 1), ny = y + rng.int(-1, 1);
        if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && region.tiles[ny][nx] === '.')
          region.tiles[ny][nx] = spread;
      }
    }
    // Hungry things come down in the dark.
    const kinds = region.number >= 7 ? ['wolf', 'wraith'] : ['wolf', 'goat'];
    for (const kind of kinds) {
      for (let tries = 0; tries < 80; tries++) {
        const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
        if (region.tiles[y][x] === '.' && !foeAt(region, x, y)
            && !(region.number === state.region && x === state.px && y === state.py)) {
          region.foes.push(makeFoe(kind, x, y, rng));
          break;
        }
      }
    }
  }
}

function stepOnto(state, region, x, y) {
  const t = tileAt(region, x, y);
  const hazard = HAZARDS[t];
  if (hazard) {
    if (hasGear(state, hazard.gear)) {
      say(state, `${GEAR[hazard.gear].name}: the ${hazard.name} is no trouble now.`);
    } else if (hazard.blocks) {
      say(state, `${hazard.verb}. Find ${GEAR[hazard.gear].name.toLowerCase()} or go around.`);
      return false;
    } else if (hazard.damage > 0) {
      damagePlayer(state, hazard.damage, `${hazard.verb} — ${GEAR[hazard.gear].name.toLowerCase()} would prevent this.`);
    } else say(state, `${hazard.verb}. A lantern would help.`);
  }
  state.px = x; state.py = y;

  if (t === '!' || (region.cairn && x === region.cairn.x && y === region.cairn.y)) readClue(state);
  if (t === '>' && region.number === 1) {
    if (state.phase === 'return') {
      state.phase = 'won';
      state.outcome = `You came down alive on turn ${state.turn} with ${state.hp} HP, ` +
        `${state.kills} foes beaten, ${state.fed} fed, ${state.shoves} shoved into the terrain. ` +
        `Quest complete: ${state.world.quest.verb.toLowerCase()} ${state.world.quest.thing}. The mountain lets you go — this time.`;
      say(state, 'HOME. Press R to run the seed again, N for a new mountain.');
    } else say(state, 'The way home. Not yet — the quest is unfinished.');
  }
  const obj = region.objective;
  if (obj && !obj.taken && x === obj.x && y === obj.y && state.world.quest.type !== 'beast') {
    obj.taken = true;
    completeQuest(state);
  }
  const itemIdx = region.items.findIndex((i) => i.x === x && i.y === y);
  if (itemIdx >= 0) pickup(state, region, itemIdx);
  return true;
}

function readClue(state) {
  if (!state.clueRead) {
    state.clueRead = true;
    say(state, state.world.clue);
  }
}

function pickup(state, region, idx) {
  const item = region.items[idx];
  if (item.kind === 'ration') {
    region.items.splice(idx, 1);
    state.rations++;
    say(state, `Picked up a ration (${state.rations}). Press E to eat (+6 HP), F to feed a foe.`);
    return;
  }
  if (hasGear(state, item.id)) { say(state, `Another ${GEAR[item.id].name} — you leave it.`); return; }
  if (state.gear.length >= MAX_GEAR) {
    state.pendingPickup = { region: region.number, idx, id: item.id };
    say(state, `Pack full (4). Swap for ${GEAR[item.id].name}? Press 1-4 to drop that gear, Esc to leave it.`);
    return;
  }
  region.items.splice(idx, 1);
  state.gear.push(item.id);
  say(state, `Gear: ${GEAR[item.id].name} — ${GEAR[item.id].note}`);
}

export function swapGear(state, slot) {
  const pending = state.pendingPickup;
  if (!pending || slot < 0 || slot >= state.gear.length) return;
  const region = state.world.byNumber(pending.region);
  const dropped = state.gear[slot];
  state.gear[slot] = pending.id;
  const item = region.items[pending.idx];
  if (item) { item.id = dropped; }
  state.pendingPickup = null;
  say(state, `Dropped ${GEAR[dropped].name}, took ${GEAR[pending.id].name}. Choices, choices.`);
  endTurn(state);
}

export function move(state, dx, dy) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  if (state.webbed > 0) {
    state.webbed--;
    say(state, 'Webbed! You tear free, losing the turn.');
    endTurn(state);
    return;
  }
  const region = regionOf(state);
  const nx = state.px + dx, ny = state.py + dy;
  const foe = foeAt(region, nx, ny);
  if (foe && !foe.fed) { attack(state, foe); return; }
  const t = tileAt(region, nx, ny);
  if (t === '+') { crossGate(state, region, nx, ny); return; }
  if (solid(t)) {
    if (t === '!') readClue(state);
    else say(state, 'Rock. The mountain says no.');
    return; // bumping rock is free: no turn spent
  }
  if (stepOnto(state, region, nx, ny)) endTurn(state);
}

function crossGate(state, region, x, y) {
  const dir = Object.keys(region.gates).find((d) => region.gates[d].x === x && region.gates[d].y === y);
  if (!dir) return;
  const target = state.world.byNumber(region.gates[dir].to);
  const entry = target.gates[OPPOSITE[dir]];
  state.region = target.number;
  target.visited = true;
  // Step just inside the far gate.
  const [dx, dy] = { N: [0, 1], S: [0, -1], E: [-1, 0], W: [1, 0] }[OPPOSITE[dir]];
  state.px = entry.x + dx; state.py = entry.y + dy;
  say(state, `Region ${target.number}/9: ${target.name}${target.changed ? ' — CHANGED: avalanche rock, night, hungry things' : ''}.`);
  endTurn(state);
}

export function attack(state, foe) {
  const dmg = 3 + (hasGear(state, 'axe') ? 2 : 0);
  hurtFoe(state, foe, dmg, `You strike the ${foe.name} for ${dmg}.`);
  endTurn(state);
}

// THE tactical choice, in four flavours. Each spends the turn; the foe's
// telegraphed intent then resolves against what you chose.
export function act(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  const foe = nearestFoe(state, 1);
  const free = hasGear(state, 'boots');
  if (action === 'attack') {
    if (!foe) { say(state, 'Nothing adjacent to attack.'); return; }
    attack(state, foe);
  } else if (action === 'shove') {
    if (!foe) { say(state, 'Shove what? Get beside a foe first — ideally with a hazard behind it.'); return; }
    if (!free && state.stamina < 1) { say(state, 'No stamina to shove. Brace (D) to recover.'); return; }
    if (!free) state.stamina--;
    state.shoves++;
    const region = regionOf(state);
    const dx = Math.sign(foe.x - state.px), dy = Math.sign(foe.y - state.py);
    const steps = hasGear(state, 'rope') ? 2 : 1;
    let tx = foe.x, ty = foe.y, hitTile = '.';
    for (let s = 0; s < steps; s++) {
      const nx = tx + dx, ny = ty + dy;
      const t = tileAt(region, nx, ny);
      if (solid(t) || foeAt(region, nx, ny)) { hitTile = t; break; }
      tx = nx; ty = ny; hitTile = t;
      if (HAZARDS[t]) break;
    }
    foe.x = tx; foe.y = ty;
    const out = shoveOutcome(hitTile);
    foe.stun = Math.max(foe.stun, out.stun);
    hurtFoe(state, foe, out.damage, `You shove the ${foe.name} ${out.text} (${out.damage}).`);
    endTurn(state);
  } else if (action === 'feed') {
    if (!foe) { say(state, 'Feed what? Stand beside a foe with a ration ready.'); return; }
    if (state.rations < 1) { say(state, 'No rations. The foe notices.'); return; }
    if (!FOE_TYPES[foe.kind].feedable) {
      say(state, `The ${foe.name} does not eat. ${foe.kind === 'wraith' ? 'Salt (U) banishes it.' : 'Shove it somewhere awful.'}`);
      return;
    }
    state.rations--; state.fed++;
    foe.fed = true;
    if (foe.kind === 'beast' && state.world.quest.type === 'beast') {
      say(state, 'Old One-Eye takes the ration gently, then ambles off the pass for good.');
      completeQuest(state);
    } else say(state, `You feed the ${foe.name}. It leaves, tail high. No fight, no wound — one ration poorer.`);
    endTurn(state);
  } else if (action === 'brace') {
    if (!free && state.stamina < 1) { say(state, 'Too winded even to brace. Wait (.) a turn.'); return; }
    if (!free) state.stamina--;
    state.braced = true;
    say(state, hasGear(state, 'shield')
      ? 'You set your shield. The next hit lands on oak, not you.'
      : 'You brace and sidestep. The next hit is halved.');
    endTurn(state);
  } else if (action === 'use') {
    const near = nearestFoe(state, 1);
    if (near && near.kind === 'wraith' && hasGear(state, 'salt')) {
      hurtFoe(state, near, 99, 'Salt in a shining arc — the wraith unravels.');
      endTurn(state);
    } else if (hasGear(state, 'chime')) {
      let n = 0;
      for (const f of regionOf(state).foes)
        if (f.hp > 0 && !f.fed && dist(f, { x: state.px, y: state.py }) <= 1) { f.stun = Math.max(f.stun, 2); n++; }
      say(state, n ? `The wind chime rings clear — ${n} foe(s) stunned.` : 'The chime rings. Nothing adjacent to stun.');
      if (n) endTurn(state);
    } else say(state, 'Nothing to use. Salt banishes wraiths; a chime stuns a pack.');
  } else if (action === 'eat') {
    if (state.rations < 1) { say(state, 'No rations left.'); return; }
    if (state.hp >= state.maxHp) { say(state, 'Already full. Save it for a wolf.'); return; }
    state.rations--;
    state.hp = Math.min(state.maxHp, state.hp + 6);
    say(state, `You eat. HP ${state.hp}/${state.maxHp}.`);
    endTurn(state);
  } else if (action === 'wait') {
    say(state, 'You wait, watching the foe commit.');
    endTurn(state);
  }
}

function foeTurn(state) {
  const region = regionOf(state);
  const player = { x: state.px, y: state.py };
  for (const foe of region.foes) {
    if (state.phase === 'dead') return;
    if (foe.hp <= 0) continue;
    if (foe.fed) { // wander off and vanish at the edge
      foe.x += Math.sign(foe.x - state.px) || 1;
      if (foe.x <= 0 || foe.x >= W - 1) foe.hp = 0;
      continue;
    }
    if (foe.stun > 0) { foe.stun--; continue; }
    const d = dist(foe, player);
    if (d > 8) continue;
    const type = FOE_TYPES[foe.kind];
    const aligned = foe.x === state.px || foe.y === state.py;
    const dx = Math.sign(state.px - foe.x), dy = Math.sign(state.py - foe.y);

    if (type.pattern === 'charge' && aligned && d >= 2 && d <= 5) {
      // Charge: stops beside you, or crashes into rock if you stepped aside.
      let cx = foe.x, cy = foe.y, crashed = false;
      while (Math.abs(cx - state.px) + Math.abs(cy - state.py) > 1) {
        const nx = cx + dx, ny = cy + dy;
        if (solid(tileAt(region, nx, ny))) { crashed = true; break; }
        cx = nx; cy = ny;
      }
      foe.x = cx; foe.y = cy;
      if (crashed) { foe.stun = 2; hurtFoe(state, foe, 3, `The ${foe.name} charges past and crashes into rock!`); }
      else damagePlayer(state, foe.dmg + 1, `The ${foe.name} charges into you!`);
      continue;
    }
    if (type.pattern === 'lunge' && aligned && d >= 2 && d <= 3 && (state.turn + foe.phase) % 3 === 0) {
      foe.x = state.px - dx; foe.y = state.py - dy;
      damagePlayer(state, foe.dmg + 1, `The wolf lunges!`);
      continue;
    }
    if (type.pattern === 'steal' && d === 1) {
      if (state.rations > 0) { state.rations--; foe.fed = true; say(state, 'The bandit snatches a ration and bolts!'); }
      else damagePlayer(state, foe.dmg, 'No ration to steal — the bandit stabs instead.');
      continue;
    }
    if (type.pattern === 'web' && d >= 2 && d <= 3 && state.webbed === 0) {
      state.webbed = 1;
      say(state, 'Webbing pins your boots! Your next move is lost — or brace now.');
      continue;
    }
    if (d === 1) { damagePlayer(state, foe.dmg, `The ${foe.name} bites.`); continue; }
    // Otherwise step toward you (wraiths phase through stone).
    const steps = Math.abs(state.px - foe.x) >= Math.abs(state.py - foe.y)
      ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    for (const [sx, sy] of steps) {
      if (!sx && !sy) continue;
      const nx = foe.x + sx, ny = foe.y + sy;
      const t = tileAt(region, nx, ny);
      if (nx === state.px && ny === state.py) continue;
      if (foeAt(region, nx, ny)) continue;
      if (solid(t) && foe.kind !== 'wraith') continue;
      if (t === '%' && foe.kind !== 'wraith') continue;
      foe.x = nx; foe.y = ny;
      break;
    }
  }
}

export function endTurn(state) {
  if (state.phase === 'won' || state.phase === 'dead') { refreshIntents(state); return; }
  foeTurn(state);
  state.braced = false;
  if (state.banner) state.banner = ''; // banner shows for one turn, then the map is clear
  state.turn++;
  if (state.turn % 3 === 0) state.stamina = Math.min(state.maxStamina, state.stamina + 1);
  refreshIntents(state);
}

export function visionRadius(state) {
  const dark = regionOf(state).biome === 'mist' || state.phase === 'return';
  if (!dark) return 99;
  return hasGear(state, 'lantern') ? 11 : 6;
}

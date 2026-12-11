// Rendering: one legible ASCII map, one panel that names seed, region,
// quest, clue and gear, and an encounter box that shows the tactical choice.
import { W, H, FOE_TYPES } from './world.js';
import { GEAR } from './gear.js';
import { regionOf, nearestFoe, visionRadius } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const TILE_COLORS = {
  '#': '#8b93a7', 'T': '#3fae6a', '.': '#4a4f5e', ',': '#5d7a52', "'": '#9fd8e8',
  '~': '#3d9bdc', '=': '#bfe9ff', '^': '#ff7a3c', '%': '#c792ff', ':': '#7a7f96',
  '+': '#ffd75e', '>': '#7dff8a', '!': '#ffe27a', '*': '#fff3a0', 'Y': '#ffb3ff',
};
const FOE_COLORS = { wolf: '#ff9d5c', goat: '#e8e3d5', wraith: '#b3c6ff', bandit: '#ff6b81', spider: '#c792ff', beast: '#ff4d4d' };

function text(ctx, s, x, y, size, color, bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(s, x, y);
}

function wrap(ctx, s, x, y, maxWidth, size, color, lineH = size + 5, maxLines = 4) {
  ctx.font = `${size}px ui-monospace, Menlo, Consolas, monospace`;
  const words = s.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      text(ctx, line.trim(), x, y + lines * lineH, size, color);
      lines++; line = '';
      if (lines >= maxLines) return y + lines * lineH;
    }
    line += word + ' ';
  }
  if (line.trim() && lines < maxLines) { text(ctx, line.trim(), x, y + lines * lineH, size, color); lines++; }
  return y + lines * lineH;
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#161a26';
  ctx.strokeStyle = '#3a415c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  if (title) text(ctx, title, x + 12, y + 8, 15, '#ffd75e', true);
}

export function draw(ctx, state) {
  const region = regionOf(state);
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Title bar
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 18, 10, 30, '#ffd75e', true);
  text(ctx, 'an ASCII roguelike — 9 regions, 1 quest, gear decides', 18, 44, 16, '#aab3cc');
  text(ctx, `SEED ${state.seed}   TURN ${state.turn}   ${state.phase === 'return' ? 'RETURN: THE PASS HAS CHANGED' : state.phase.toUpperCase()}`,
    VIEW_W - 18, 14, 18, state.phase === 'return' ? '#ff9d5c' : '#7dff8a', true, 'right');
  text(ctx, `REGION ${state.region}/9 · ${region.name}${region.changed ? ' (changed)' : ''}`,
    VIEW_W - 18, 40, 17, '#e8ecf7', true, 'right');

  drawMap(ctx, state, region);
  drawSidebar(ctx, state, region);

  // Footer: controls + credits, always on screen.
  text(ctx, 'Move Arrows/WASD · Shift+A attack · Shift+S shove into terrain · F feed ration · Shift+D brace/dodge · U use · E eat · . wait · ? help · R retry · N new seed',
    18, VIEW_H - 34, 15, '#8b93a7');
  text(ctx, 'Original ASCII art drawn in code for this game — no external art assets. Gear glyphs and foe tells are the art, and they support play.',
    18, VIEW_H - 16, 13, '#5d6478');

  if (state.banner && state.phase === 'return') {
    ctx.fillStyle = 'rgba(60,20,8,0.85)';
    ctx.fillRect(120, 300, 640, 54);
    text(ctx, state.banner, 440, 313, 28, '#ffb37a', true, 'center');
  }
  if (state.help) drawHelp(ctx);
  if (state.phase === 'won' || state.phase === 'dead') drawOutcome(ctx, state);
}

function drawMap(ctx, state, region) {
  const ox = 18, oy = 72, cell = 27;
  panel(ctx, ox - 6, oy - 6, W * cell + 12, H * cell + 12, null);
  const radius = visionRadius(state);
  const foe = nearestFoe(state, 8);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.max(Math.abs(x - state.px), Math.abs(y - state.py));
    let glyph = region.tiles[y][x];
    if (region.objective && !region.objective.taken && x === region.objective.x && y === region.objective.y)
      glyph = region.objective.glyph;
    const item = region.items.find((i) => i.x === x && i.y === y);
    let color = TILE_COLORS[glyph] || '#aab3cc';
    if (item && glyph !== '+') {
      glyph = item.kind === 'ration' ? 'f' : GEAR[item.id].glyph;
      color = item.kind === 'ration' ? '#ffb37a' : '#ffe27a';
    }
    const dim = d > radius;
    if (dim) color = '#232733';
    // Telegraph: highlight the row/column a charging foe will cross.
    if (foe && !dim && (foe.intent.startsWith('WILL CHARGE') || foe.intent.startsWith('WILL LUNGE'))) {
      const between = (foe.x === state.px && x === foe.x && Math.sign(y - foe.y) === Math.sign(state.py - foe.y) && Math.abs(y - foe.y) <= Math.abs(state.py - foe.y))
        || (foe.y === state.py && y === foe.y && Math.sign(x - foe.x) === Math.sign(state.px - foe.x) && Math.abs(x - foe.x) <= Math.abs(state.px - foe.x));
      if (between) { ctx.fillStyle = 'rgba(255,77,77,0.22)'; ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell); }
    }
    text(ctx, glyph, ox + x * cell + cell / 2, oy + y * cell + 2, 23, color, glyph === '+' || glyph === '>' || glyph === '!', 'center');
  }
  for (const f of region.foes) {
    if (f.hp <= 0) continue;
    const d = Math.max(Math.abs(f.x - state.px), Math.abs(f.y - state.py));
    if (d > radius) continue;
    text(ctx, f.glyph, ox + f.x * cell + cell / 2, oy + f.y * cell + 1, 25,
      f.fed ? '#5d7a52' : FOE_COLORS[f.kind], true, 'center');
    if (f.intent.startsWith('WILL'))
      text(ctx, '!', ox + f.x * cell + cell - 4, oy + f.y * cell - 4, 18, '#ff4d4d', true, 'center');
  }
  // The adventurer.
  ctx.fillStyle = 'rgba(255,215,94,0.18)';
  ctx.fillRect(ox + state.px * cell, oy + state.py * cell, cell, cell);
  text(ctx, '@', ox + state.px * cell + cell / 2, oy + state.py * cell, 27, '#ffd75e', true, 'center');
}

function drawSidebar(ctx, state, region) {
  const x = 852, w = 410;
  let y = 72;
  panel(ctx, x, y, w, 118, 'QUEST & TRUE CLUE');
  const q = state.world.quest;
  let cy = wrap(ctx, `${q.verb} ${q.thing} — Summit Shrine, region 9.${state.phase === 'return' ? ' DONE. Get home to region 1 exit (>).' : ''}`,
    x + 12, y + 32, w - 24, 16, '#e8ecf7', 21, 3);
  wrap(ctx, state.clueRead ? state.world.clue : 'Clue: read the cairn (!) in region 1 — it never lies.',
    x + 12, cy + 2, w - 24, 14, '#ffe27a', 19, 3);
  y += 126;

  panel(ctx, x, y, w, 92, 'ADVENTURER @');
  const hpBar = '█'.repeat(Math.max(0, Math.round(state.hp / 2))) + '░'.repeat(10 - Math.max(0, Math.round(state.hp / 2)));
  text(ctx, `HP ${state.hp}/${state.maxHp} ${hpBar}`, x + 12, y + 32, 17, state.hp <= 6 ? '#ff6b81' : '#7dff8a', true);
  text(ctx, `Stamina ${state.stamina}/${state.maxStamina}   Rations ${state.rations}   Kills ${state.kills} Fed ${state.fed}`,
    x + 12, y + 56, 16, '#e8ecf7');
  y += 100;

  panel(ctx, x, y, w, 118, `GEAR (${state.gear.length}/4) — gear gates the danger`);
  if (!state.gear.length) text(ctx, '(empty pack — find gear before the hazards)', x + 12, y + 34, 15, '#8b93a7');
  state.gear.forEach((id, i) => {
    text(ctx, `${i + 1}. ${GEAR[id].glyph} ${GEAR[id].name} — opens ${GEAR[id].opens}`,
      x + 12, y + 32 + i * 21, 16, '#ffe27a');
  });
  y += 126;

  // Encounter box: the tactical choice, spelled out against the foe's intent.
  const foe = nearestFoe(state, 6);
  panel(ctx, x, y, w, 128, foe ? `ENCOUNTER: ${foe.glyph} ${foe.name} HP ${foe.hp}/${foe.maxHp}` : 'ENCOUNTER');
  if (foe) {
    text(ctx, `Intent: ${foe.intent}`, x + 12, y + 32, 15, foe.intent.startsWith('WILL') ? '#ff6b81' : '#aab3cc', true);
    const lines = [
      '[Shift+A] Attack — trade blows, foe intent lands',
      '[Shift+S] Shove — into river/ember/chasm/rock: big',
      '    damage + stun, if you positioned for it',
      FOE_TYPES[foe.kind].feedable
        ? '[F] Feed a ration — foe leaves, no wound'
        : '[F] Feed — this foe does not eat. Use terrain',
      '[Shift+D] Brace/dodge — halve (shield: negate) + stamina',
    ];
    lines.forEach((l, i) => text(ctx, l, x + 12, y + 54 + i * 15, 13.5, '#e8ecf7'));
  } else {
    wrap(ctx, 'No foe near. Ordinary encounters here are choices: fight, shove into terrain, feed, or brace — against a telegraphed intent.',
      x + 12, y + 34, w - 24, 15, '#aab3cc', 20, 4);
  }
  y += 136;

  // Minimap: nine connected regions.
  panel(ctx, x, y, 150, 104, 'PASS 3×3');
  state.world.regions.forEach((r, idx) => {
    const gx = idx % 3, gy = (idx / 3) | 0;
    const mx = x + 18 + gx * 42, my = y + 34 + gy * 22;
    const here = r.number === state.region;
    ctx.fillStyle = here ? '#ffd75e' : r.visited ? '#3a415c' : '#232733';
    ctx.fillRect(mx, my, 36, 18);
    text(ctx, String(r.number), mx + 18, my + 1, 14, here ? '#0d1017' : '#aab3cc', true, 'center');
  });
  panel(ctx, x + 158, y, w - 158, 104, 'LOG');
  const lines = state.log.slice(-4);
  lines.forEach((l, i) => wrap(ctx, l, x + 170, y + 30 + i * 18, w - 182, 12.5, '#c6cde0', 15, 1));
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,10,16,0.94)';
  ctx.fillRect(180, 90, 920, 520);
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3; ctx.strokeRect(180, 90, 920, 520);
  text(ctx, 'HOW TO CROSS THE PASS', 640, 112, 30, '#ffd75e', true, 'center');
  const lines = [
    'Nine connected regions (3×3). Gates (+) join neighbours. Region 1 is home, region 9 the summit.',
    'Each seed sets ONE quest: recover a relic, break a curse, or drive out the beast.',
    'The cairn (!) clue is always true: it names the place and the gear for the last stretch.',
    'Gear gates danger: plank~river, crampons=ice, cloak^ember, rope%chasm, lantern:dark.',
    'You carry 4 gear. A full pack forces a swap choice (keys 1-4).',
    'Foes telegraph intent (!). Wolves lunge, goats charge, wraiths phase, bandits steal, spiders web.',
    'Every encounter is a choice: [A] attack, [S] shove into terrain, [F] feed, [D] brace/dodge.',
    'Bait a charge into rock. Shove a wolf into the river. Feed the beast instead of fighting it.',
    'Finish the quest and the pass CHANGES: avalanches, rising rivers, night, hungry things.',
    'Then get home to the foothill exit (>). Death ends the run and reports the outcome.',
    'Keys: Arrows/WASD move · Shift+A attack · Shift+S shove · F feed · Shift+D brace · U use · E eat · . wait · R retry seed · N new seed · ? close',
  ];
  lines.forEach((l, i) => text(ctx, l, 220, 168 + i * 36, 18, '#e8ecf7'));
}

function drawOutcome(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.88)';
  ctx.fillRect(140, 170, 1000, 360);
  ctx.strokeStyle = state.phase === 'won' ? '#7dff8a' : '#ff6b81';
  ctx.lineWidth = 4; ctx.strokeRect(140, 170, 1000, 360);
  text(ctx, state.phase === 'won' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU',
    640, 200, 40, state.phase === 'won' ? '#7dff8a' : '#ff6b81', true, 'center');
  text(ctx, `Seed ${state.seed} · Quest: ${state.world.quest.verb} ${state.world.quest.thing}`,
    640, 256, 20, '#ffe27a', true, 'center');
  wrap(ctx, state.outcome, 220, 300, 840, 20, '#e8ecf7', 28, 5);
  text(ctx, `Turns ${state.turn} · HP ${state.hp}/${state.maxHp} · Kills ${state.kills} · Fed ${state.fed} · Shoves ${state.shoves} · Gear carried ${state.gear.length}/4`,
    640, 452, 19, '#aab3cc', true, 'center');
  text(ctx, 'Press R to run this seed again · N for a new mountain', 640, 488, 18, '#ffd75e', false, 'center');
}

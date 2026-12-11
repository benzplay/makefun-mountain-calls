// Entry: keyboard turns on a canvas. ?seed= fixes the mountain,
// ?shot=cover|encounter|return|end arranges a screenshot state.
import { newRun, move, act, swapGear, say } from './engine.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { shotState } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'mountain-1';
let state = params.get('shot') ? shotState(params.get('shot'), seed) : newRun(seed);

function render() {
  draw(ctx, state);
  const last = state.log[state.log.length - 1] || '';
  status.textContent = `Region ${state.region} of 9. HP ${state.hp}. ${last}`;
}
render();

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

addEventListener('keydown', (event) => {
  const k = event.key;
  if (k === '?' || k === 'F1') { state.help = !state.help; render(); event.preventDefault(); return; }
  if (state.help) { state.help = false; render(); return; }
  if (k === 'r' || k === 'R') { state = newRun(state.seed); render(); return; }
  if (k === 'n' || k === 'N') {
    const next = 'mountain-' + Math.floor(performance.now() % 100000);
    state = newRun(next);
    history.replaceState(null, '', '?seed=' + encodeURIComponent(next));
    render(); return;
  }
  if (state.pendingPickup) {
    if (k >= '1' && k <= '4') swapGear(state, Number(k) - 1);
    else if (k === 'Escape') { state.pendingPickup = null; say(state, 'You leave it where it lies.'); }
    render(); event.preventDefault(); return;
  }
  // WASD moves; the encounter actions are A/S/F/D only when a foe is adjacent
  // would collide, so actions use shifted keys too: A=attack needs care.
  // Resolution: arrows/vi-keys always move; a/s/f/d are actions when the
  // matching move would bump a foe, otherwise they move. Shift forces action.
  const upper = k.length === 1 && k === k.toUpperCase() && k !== k.toLowerCase();
  const lower = k.toLowerCase();
  if (upper && 'asfdu e'.includes(lower)) {
    act(state, { a: 'attack', s: 'shove', f: 'feed', d: 'brace', u: 'use', e: 'eat', ' ': 'wait' }[lower]);
  } else if (k === 'A') act(state, 'attack');
  else if (k === 'S') act(state, 'shove');
  else if (k === 'F') act(state, 'feed');
  else if (k === 'D') act(state, 'brace');
  else if (k === 'u' || k === 'U') act(state, 'use');
  else if (k === 'e' || k === 'E') act(state, 'eat');
  else if (k === '.' || k === ' ') act(state, 'wait');
  else if (k === 'f') act(state, 'feed');
  else if (MOVES[k]) { move(state, MOVES[k][0], MOVES[k][1]); event.preventDefault(); }
  else return;
  render();
});

// Clicking focuses the canvas for keyboard play; a click on the map also
// steps toward that tile, so mouse players are not locked out.
canvas.addEventListener('click', (event) => {
  canvas.focus();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const tx = Math.floor((x - 18) / 27), ty = Math.floor((y - 72) / 27);
  const dx = Math.sign(tx - state.px), dy = Math.sign(ty - state.py);
  if (Math.abs(tx - state.px) >= Math.abs(ty - state.py) && dx) move(state, dx, 0);
  else if (dy) move(state, 0, dy);
  render();
});
canvas.focus();

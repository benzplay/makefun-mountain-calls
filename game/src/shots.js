// Screenshot states: real runs of the same engine, arranged so each frame
// shows what the brief asks for. ?shot=cover|encounter|return|end&seed=...
import { newRun, say, refreshIntents, completeQuest, regionOf } from './engine.js';

function giveGear(state, ids) { state.gear = [...ids]; }

export function shotState(name, seed) {
  const state = newRun(seed);
  if (name === 'cover') {
    // Mid-crossing in the Wind Gap: chasm, gear, quest and clue all on screen.
    state.region = 5; state.px = 12; state.py = 8; state.turn = 41;
    state.clueRead = true; state.rations = 2; state.hp = 17;
    giveGear(state, ['plank', 'rope', 'lantern']);
    for (const n of [1, 2, 4, 5]) state.world.byNumber(n).visited = true;
    const region = regionOf(state);
    const spider = region.foes.find((f) => f.kind === 'spider');
    if (spider) { spider.x = 17; spider.y = 8; }
    const goat = region.foes.find((f) => f.kind === 'goat');
    if (goat) { goat.x = 12; goat.y = 4; }
    say(state, 'Region 5/9: Wind Gap. Rope makes the chasm (%) a road, not a wall.');
    say(state, 'The spider spins. Shove it into the chasm, or feed the goat and slip past.');
  } else if (name === 'encounter') {
    // The ordinary encounter at its best: a wolf about to lunge, river behind
    // it, and four real choices in the panel.
    state.region = 4; state.px = 15; state.py = 8; state.turn = 26;
    state.clueRead = true; state.rations = 2; state.hp = 18;
    giveGear(state, ['plank', 'shield']);
    for (const n of [1, 2, 4]) state.world.byNumber(n).visited = true;
    const region = regionOf(state);
    // Carve a readable river column just east of the wolf.
    for (let y = 3; y <= 13; y++) region.tiles[y][17] = '~';
    for (let y = 7; y <= 9; y++) for (let x = 11; x <= 16; x++)
      if (region.tiles[y][x] === '#' || region.tiles[y][x] === 'T') region.tiles[y][x] = '.';
    const wolf = region.foes.find((f) => f.kind === 'wolf') || region.foes[0];
    wolf.kind = 'wolf'; wolf.glyph = 'w'; wolf.name = 'pass wolf';
    wolf.x = 16; wolf.y = 8; wolf.hp = 6; wolf.maxHp = 6; wolf.phase = (3 - (state.turn % 3)) % 3;
    const bandit = region.foes.find((f) => f.kind === 'bandit');
    if (bandit) { bandit.x = 10; bandit.y = 5; }
    say(state, 'The wolf crouches to LUNGE — river at its back. Shove [Shift+S], feed [F], brace [Shift+D], or trade blows [Shift+A]?');
  } else if (name === 'return') {
    // Quest done, pass transformed, night return through a changed region.
    state.region = 6; state.px = 15; state.py = 8; state.turn = 118;
    state.clueRead = true; state.rations = 1; state.hp = 12; state.kills = 4; state.fed = 2; state.shoves = 3;
    giveGear(state, ['plank', 'cloak', 'lantern', 'axe']);
    for (const r of state.world.regions) r.visited = true;
    const summit = state.world.byNumber(9);
    if (summit.objective) summit.objective.taken = true;
    completeQuest(state); // transforms every region, spawns night foes
    state.banner = ''; // a few turns later: banner gone, changed pass on show
    say(state, 'Ember Cave again — but avalanched, ember beds spread, things hunting in the dark.');
  } else if (name === 'end') {
    state.region = 1; state.px = 4; state.py = 13; state.turn = 164;
    state.clueRead = true; state.hp = 9; state.kills = 5; state.fed = 3; state.shoves = 4;
    giveGear(state, ['plank', 'cloak', 'lantern', 'axe']);
    for (const r of state.world.regions) { r.visited = true; r.changed = true; }
    state.phase = 'won';
    state.outcome = `You came down alive on turn 164 with 9 HP, 5 foes beaten, 3 fed, 4 shoved into the terrain. ` +
      `Quest complete: ${state.world.quest.verb.toLowerCase()} ${state.world.quest.thing}. The mountain lets you go — this time.`;
    say(state, 'HOME. The changed pass closes behind you.');
  }
  refreshIntents(state);
  return state;
}

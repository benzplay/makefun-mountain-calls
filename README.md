# makefun-mountain-calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/benzplay/makefun-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/benzplay/makefun-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original desktop-browser ASCII roguelike.
One adventurer (`@`) crosses a seeded mountain pass of nine connected
regions, one keyboard turn at a time. Each seed sets exactly one quest:
recover a relic, break a curse, or drive out a beast. A true clue on the
cairn points the way, gear you find gates the danger (plank/river,
crampons/ice, cloak/ember, rope/chasm, lantern/dark), and when the quest
is done the pass changes behind you — avalanches, rising rivers, night,
hungry things — for the journey home. Death ends the run and reports the
outcome.

Every ordinary encounter is a tactical choice against a telegraphed foe
intent: wolves lunge, goats charge, wraiths phase, bandits steal, spiders
web. **Attack** and trade blows, **shove** the foe into river/ember/
chasm/ice/rock for damage and stun, **feed** it a ration so it leaves, or
**brace** to halve (shield: negate) the hit. Positioning and gear decide
which choice is right.

- Bounty: https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890
- Prize: $8, 1 paid place. Entry fee: $0, verified free (`entry_fee: null`
  in the requirements API, 12 Dec 2026).
- Deadline: 16 Dec 2026 20:00 WIB (2026-12-16T13:00:00Z).
- Art: original ASCII drawn in code for this game; no external art assets.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static server. Add `?seed=your-seed`
for a fixed mountain; `?shot=cover|encounter|return|end` shows the
screenshot states. Hand-in (what the grader runs, Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: Arrows/WASD move · Shift+A attack · Shift+S shove · F feed ·
Shift+D brace/dodge · U use salt/chime · E eat · . wait · ? help ·
R retry seed · N new seed. Source is split by job: `game/src/rng.js`
(seeded RNG), `world.js` (nine regions, quest, clue), `gear.js` (gear and
hazards), `engine.js` (turns, encounters, changed pass), `render.js`
(ASCII map and panels), `shots.js` (screenshot states), `main.js` (input).
`vendor/makefun-game.ts` is the kit library, unchanged. MIT license.

---

<sub>Entered on [make.fun](https://make.fun/?ref=22fr2h37&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>

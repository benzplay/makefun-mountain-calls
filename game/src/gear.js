// Gear is the decision layer: you can carry four pieces, each one opens a
// kind of danger in the pass and changes what an ordinary encounter costs.

export const MAX_GEAR = 4;

export const GEAR = {
  rope:    { glyph: 'r', name: 'Rope & pitons',  opens: 'chasm %',  note: 'Cross chasms; shove foes farther.' },
  crampons:{ glyph: 'c', name: 'Crampons',       opens: 'ice =',    note: 'Walk ice without sliding.' },
  cloak:   { glyph: 'k', name: 'Ember cloak',    opens: 'ember ^',  note: 'Cross ember beds unburned.' },
  lantern: { glyph: 'l', name: 'Storm lantern',  opens: 'dark :',   note: 'See far in mist and on the night return.' },
  plank:   { glyph: 'p', name: 'Pine plank',     opens: 'river ~',  note: 'Bridge rivers dry-shod.' },
  axe:     { glyph: 'a', name: 'Ice axe',        opens: 'beasts',   note: '+2 attack; the beast fears it.' },
  shield:  { glyph: 'o', name: 'Round shield',   opens: 'charges',  note: 'Brace blocks a charge completely.' },
  salt:    { glyph: 's', name: 'Salt pouch',     opens: 'wraiths',  note: 'Press U by a wraith to banish it.' },
  chime:   { glyph: 'i', name: 'Wind chime',     opens: 'packs',    note: 'Press U to stun every adjacent foe.' },
  boots:   { glyph: 'b', name: 'Goat boots',     opens: 'scree',    note: 'Dodge and shove cost no stamina.' },
};

// Terrain that hurts or stops you without the right gear.
export const HAZARDS = {
  '~': { name: 'river',  gear: 'plank',    damage: 2, blocks: false, verb: 'The current slams you against the rocks' },
  '=': { name: 'ice',    gear: 'crampons', damage: 1, blocks: false, verb: 'You slide and crack a knee on the ice' },
  '^': { name: 'ember',  gear: 'cloak',    damage: 3, blocks: false, verb: 'Embers bite through your boots' },
  '%': { name: 'chasm',  gear: 'rope',     damage: 0, blocks: true,  verb: 'A chasm. Without rope there is no crossing' },
  ':': { name: 'dark',   gear: 'lantern',  damage: 0, blocks: false, verb: 'Mist swallows the path' },
};

export const hasGear = (state, id) => state.gear.includes(id);

// What shoving a foe into this tile does: the heart of the tactical choice.
export function shoveOutcome(tile) {
  switch (tile) {
    case '~': return { damage: 4, stun: 2, text: 'into the river — swept downstream, stunned' };
    case '^': return { damage: 5, stun: 1, text: 'into the embers — it scrambles out burning' };
    case '%': return { damage: 99, stun: 0, text: 'into the chasm — gone, screaming, into the dark' };
    case '=': return { damage: 2, stun: 2, text: 'across the ice — legs everywhere, stunned' };
    case '#': case 'T': return { damage: 3, stun: 2, text: 'into the rock — stunned, seeing stars' };
    default:  return { damage: 1, stun: 0, text: 'back a step' };
  }
}

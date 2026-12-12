// What a Mega Evolution tag turns into during a battle.
//
// No tag prints this, but every printed stat is the main-series stat of the species at one level with no
// IVs, EVs or nature (2026-12-13: all 22 Mega tags fit exactly), so the Mega form's base stats at that
// level give the rest. Checked against four machine readings of the energy after evolving
// (shootdoy.github.io): 144, 144 and 118 match, Gardevoir shows 146 where this gives 145.

const OTHERS = ["atk", "def", "spa", "spd", "spe"];

/** Main-series stats at `level`; base and result are {hp, atk, def, spa, spd, spe}. */
export function statsAt(base, level) {
  const out = { hp: Math.floor((2 * base.hp * level) / 100) + level + 10 };
  for (const k of OTHERS) out[k] = Math.floor((2 * base[k] * level) / 100) + 5;
  return out;
}

/** The level whose stats are exactly the printed ones, or null. */
export function levelOf(printed, base) {
  for (let level = 1; level <= 100; level++) {
    const s = statsAt(base, level);
    if (Object.keys(s).every((k) => s[k] === printed[k])) return level;
  }
  return null;
}

/** {types, stats, wheel?} of the evolved tag; null when the printed stats do not fit any level. */
export function megaOf({ printed, base, mega, types, wheel }) {
  const level = levelOf(printed, base);
  if (!level) return null;
  // HP does not change when a Pokémon Mega Evolves
  const stats = { ...statsAt(mega, level), hp: printed.hp };
  // energy = the six stats added up, divided by 5
  const gain = OTHERS.reduce((sum, k) => sum + stats[k] - printed[k], 0) / 5;
  stats.energy = Math.round(printed.energy + gain);
  return { types, stats, ...(wheel ? { wheel } : {}) };
}

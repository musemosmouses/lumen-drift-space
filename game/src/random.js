// LUMEN DRIFT — random.js
// One job: the game's only source of randomness, a seeded generator.
// Same seed, same belt: same stars, same asteroids, same flare timing.
// Nothing here reads the clock, so a run replays exactly.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a number in [min, max) from a seeded generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Roll an integer in [min, max] inclusive from a seeded generator.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one item from a list with a seeded generator.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Shuffle a copy of a list with a seeded generator (Fisher-Yates).
export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// Build a deterministic starfield: fixed stars for the backdrop.
export function makeStarfield(rng, width, height, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * width,
      y: rng() * height,
      r: 0.6 + rng() * 1.9,
      tw: rng() * 6.283,
      warm: rng() < 0.3,
    });
  }
  return stars;
}

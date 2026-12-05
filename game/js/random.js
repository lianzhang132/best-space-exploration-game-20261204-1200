// Vesper Reach — seeded random numbers. One tiny deterministic generator so
// every sector with the same seed lays out the same way, for screenshots,
// replays and fair re-runs.

/** Mulberry32: a small, fast, seedable PRNG. Returns a function yielding [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a short string into a 32-bit seed (FNV-1a). */
export function seedFromString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A convenience wrapper: pick, range and shuffle over one seeded stream. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    /** Float in [min, max). */
    range(min, max) { return min + next() * (max - min); },
    /** Integer in [min, max]. */
    int(min, max) { return Math.floor(this.range(min, max + 1)); },
    /** One element of an array. */
    pick(list) { return list[Math.floor(next() * list.length)]; },
    /** Fisher-Yates shuffle, in place, on a copy. */
    shuffled(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

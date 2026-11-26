// A small seeded random source (mulberry32) plus the value-noise helpers the
// terrain uses, so the same seed always builds the same archipelago.

/** A fast seeded PRNG returning floats in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smoothstep helper for interpolating noise. */
export function smooth(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic 2D value noise from integer lattice points. `hash` turns a
 * lattice point into a fixed pseudo-random value in [0, 1); the surface is
 * bilinearly smoothed between the four corners of the cell.
 */
export function valueNoise(x, z, hash) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  const u = smooth(xf);
  const v = smooth(zf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A fixed integer hash: same (x, z, salt) always gives the same value. */
export function hash2(x, z, salt) {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 974634211)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

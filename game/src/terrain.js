// The archipelago: three islands with airstrips, built from one deterministic
// height function so the sim, the renderer and the screenshots all agree on
// where the ground is. `heightAt(x, z)` is the only ground truth.

import { RUNWAYS, RING_COURSE, FUEL_RINGS, CARGO_CRATES, WORLD } from './config.js';
import { valueNoise, hash2 } from './random.js';

/** Island centres: x, z, radius, peak height. */
const ISLANDS = [
  { x: 0, z: 0, r: 620, peak: 62 },
  { x: 1350, z: -950, r: 480, peak: 88 },
  { x: -1250, z: 1050, r: 520, peak: 118 },
  { x: 700, z: 1100, r: 260, peak: 34 },
  { x: -900, z: -900, r: 300, peak: 44 },
  { x: 1600, z: 700, r: 220, peak: 28 },
  { x: -1600, z: -300, r: 240, peak: 30 },
];

/** Falloff of a runway's flattened apron, in metres from the strip centre. */
const APRON = 90;

/**
 * Distance from a runway centreline at which the ground is fully flat, and
 * how far the flattening fades: the strip itself is flat, a broad apron
 * around it is flat too (so takeoffs and approaches never meet a hillside),
 * and the ground returns to the island's own height beyond that.
 */
function runwayBlend(x, z, runway) {
  const dx = x - runway.x;
  const dz = z - runway.z;
  const cos = Math.cos(-runway.heading);
  const sin = Math.sin(-runway.heading);
  const along = dx * cos - dz * sin;
  const across = dx * sin + dz * cos;
  const halfLen = runway.length / 2;
  const halfWid = runway.width / 2;
  const outsideAlong = Math.max(0, Math.abs(along) - halfLen);
  const outsideAcross = Math.max(0, Math.abs(across) - halfWid);
  const outside = Math.sqrt(outsideAlong * outsideAlong + outsideAcross * outsideAcross);
  if (outside < APRON) return 1;
  const fade = (outside - APRON) / 380;
  if (fade >= 1) return 0;
  return 1 - fade * fade * (3 - 2 * fade);
}

function islandHeight(x, z) {
  let h = -6; // sea floor baseline, below the waterline
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    const d = Math.sqrt(dx * dx + dz * dz) / island.r;
    if (d >= 1) continue;
    const dome = Math.pow(Math.cos((d * Math.PI) / 2), 0.8);
    const rough =
      valueNoise(x * 0.004 + 7, z * 0.004 + 3, (a, b) => hash2(a, b, 11)) * 0.55 +
      valueNoise(x * 0.016 + 2, z * 0.016 + 9, (a, b) => hash2(a, b, 23)) * 0.45;
    h += dome * island.peak * (0.55 + rough * 0.9);
  }
  return h;
}

/** Ground height in metres at world (x, z). Sea is below y = 0. */
export function heightAt(x, z) {
  let h = islandHeight(x, z);
  for (const runway of RUNWAYS) {
    const blend = runwayBlend(x, z, runway);
    if (blend > 0) h = h * (1 - blend) + runway.elevation * blend;
  }
  return h;
}

/** True when (x, z) is dry land (above the waterline). */
export function isLand(x, z) {
  return heightAt(x, z) > 0.5;
}

/** The runway whose apron contains (x, z), or null. */
export function runwayAt(x, z) {
  for (const runway of RUNWAYS) {
    if (runwayBlend(x, z, runway) > 0.55) return runway;
  }
  return null;
}

/** Local coordinates on a runway: along (m from centre) and across (m). */
export function runwayLocal(x, z, runway) {
  const dx = x - runway.x;
  const dz = z - runway.z;
  const cos = Math.cos(-runway.heading);
  const sin = Math.sin(-runway.heading);
  return {
    along: dx * cos - dz * sin,
    across: dx * sin + dz * cos,
  };
}

/** Clamp a position inside the flyable square; returns true past the wall. */
export function beyondBounds(x, z) {
  return Math.abs(x) > WORLD.bounds || Math.abs(z) > WORLD.bounds;
}

/** Ring and crate layouts, as plain data the world and renderer share. */
export function ringCourse() {
  return RING_COURSE.map((ring) => ({ ...ring }));
}

export function fuelRings() {
  return FUEL_RINGS.map((ring) => ({ ...ring }));
}

export function cargoCrates() {
  return CARGO_CRATES.map((crate) => ({ ...crate }));
}

/** Colour for a terrain vertex: sand, grass, rock or snow by height/slope. */
export function terrainColour(height, slope, out) {
  if (height < 2.5) {
    out[0] = 0.91; out[1] = 0.82; out[2] = 0.6; // sand
  } else if (height < 55) {
    const t = (height - 2.5) / 52.5;
    out[0] = 0.36 + t * 0.08; out[1] = 0.63 - t * 0.1; out[2] = 0.29 - t * 0.04; // grass
  } else if (height < 88) {
    const t = (height - 55) / 33;
    out[0] = 0.54 - t * 0.08; out[1] = 0.5 - t * 0.06; out[2] = 0.45 - t * 0.04; // rock
  } else {
    out[0] = 0.95; out[1] = 0.96; out[2] = 0.97; // snow
  }
  if (slope > 0.7) {
    out[0] = 0.5; out[1] = 0.47; out[2] = 0.42; // steep rock
  }
  return out;
}

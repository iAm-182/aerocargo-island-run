// The game itself: screens, missions, scoring, fuel, landings and crashes.
// One `step` advances the flight model, then checks rings, crates, runways,
// terrain and the fuel gauge, and reports events the renderer and HUD act on.

import { STEP, PLANE, RUNWAYS, SCORE, MISSIONS, WORLD } from './config.js';
import { createFlightState, stepFlight } from './aircraft.js';
import { heightAt, runwayAt, runwayLocal, beyondBounds, ringCourse, fuelRings, cargoCrates } from './terrain.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

export const EVENT_RING = 1;
export const EVENT_FUEL = 2;
export const EVENT_CRATE = 4;
export const EVENT_LANDED = 8;
export const EVENT_CRASHED = 16;
export const EVENT_COMPLETE = 32;
export const EVENT_TAKEOFF = 64;
export const EVENT_STALL = 128;
export const EVENT_LOW_FUEL = 256;

const MISSION_ORDER_HOP = ['kelapa', 'bayang', 'home'];

/** A fresh world for one seed: terrain layout, mission state, score. */
export function createWorld(seed) {
  const rings = ringCourse().map((ring) => ({ ...ring, done: false }));
  const fuels = fuelRings().map((ring) => ({ ...ring, done: false }));
  const crates = cargoCrates().map((crate) => ({ ...crate, done: false }));
  return {
    seed,
    screen: SCREEN_TITLE,
    missionId: 'rings',
    flight: createFlightState(RUNWAYS[0]),
    rings,
    fuels,
    crates,
    nextRing: 0,
    hopIndex: 0,
    score: 0,
    time: 0,
    missionTime: 0,
    message: '',
    messageUntil: 0,
    best: 0,
    endReason: '',
    lowFuelWarned: false,
  };
}

export function missionOf(world) {
  return MISSIONS[world.missionId];
}

/** Objectives still open, for the HUD's mission line. */
export function missionStatus(world) {
  if (world.missionId === 'rings') {
    const done = world.rings.filter((r) => r.done).length;
    return `${done} / ${world.rings.length} rings`;
  }
  if (world.missionId === 'hop') {
    if (world.hopIndex >= MISSION_ORDER_HOP.length) return 'All strips visited';
    const next = RUNWAYS.find((r) => r.id === MISSION_ORDER_HOP[world.hopIndex]);
    return `Land at ${next.name}`;
  }
  const done = world.crates.filter((c) => c.done).length;
  if (done >= world.crates.length) return 'Crates done — land anywhere';
  return `${done} / ${world.crates.length} crates`;
}

function setMessage(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function missionComplete(world) {
  world.screen = SCREEN_COMPLETE;
  const bonus = world.missionId === 'rings' ? Math.max(0, Math.round((300 - world.missionTime) * MISSIONS.rings.timeBonusPerSecond)) : 0;
  world.score += bonus;
  world.endReason = bonus > 0 ? `Mission complete! Time bonus +${bonus}` : 'Mission complete!';
  setMessage(world, world.endReason, 6);
  return EVENT_COMPLETE;
}

function resetForMission(world) {
  world.flight = createFlightState(RUNWAYS[0]);
  world.rings.forEach((r) => { r.done = false; });
  world.fuels.forEach((r) => { r.done = false; });
  world.crates.forEach((c) => { c.done = false; });
  world.nextRing = 0;
  world.hopIndex = 0;
  world.score = 0;
  world.missionTime = 0;
  world.lowFuelWarned = false;
  world.endReason = '';
}

/** Start (or restart) the selected mission from the home runway. */
export function startMission(world) {
  resetForMission(world);
  world.screen = SCREEN_PLAY;
  setMessage(world, `${missionOf(world).name} — ${missionOf(world).tag}`, 4);
}

function distance3(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function checkRings(world) {
  let events = 0;
  const f = world.flight;
  if (world.missionId === 'rings' && world.nextRing < world.rings.length) {
    const ring = world.rings[world.nextRing];
    if (distance3(f, ring) < ring.r) {
      ring.done = true;
      world.nextRing += 1;
      world.score += SCORE.ring;
      setMessage(world, `Ring ${world.nextRing} of ${world.rings.length}! +${SCORE.ring}`, 2.5);
      events |= EVENT_RING;
      if (world.nextRing >= world.rings.length) events |= missionComplete(world);
    }
  }
  for (const ring of world.fuels) {
    if (!ring.done && distance3(f, ring) < ring.r) {
      ring.done = true;
      f.fuel = Math.min(PLANE.fuelStart, f.fuel + PLANE.fuelRing);
      world.score += SCORE.fuelRing;
      setMessage(world, `Fuel ring! +${PLANE.fuelRing} fuel`, 2.5);
      events |= EVENT_FUEL;
    }
  }
  if (world.missionId === 'cargo') {
    for (const crate of world.crates) {
      if (!crate.done && distance3(f, crate) < 14) {
        crate.done = true;
        world.score += SCORE.crate;
        setMessage(world, `Crate collected! +${SCORE.crate}`, 2.5);
        events |= EVENT_CRATE;
      }
    }
  }
  return events;
}

function checkLanding(world) {
  const f = world.flight;
  const runway = runwayAt(f.x, f.z);
  if (!runway) return 0;
  const local = runwayLocal(f.x, f.z, runway);
  const onStrip = Math.abs(local.along) < runway.length / 2 && Math.abs(local.across) < runway.width / 2;
  if (!onStrip) return 0;
  const heightAbove = f.y - runway.elevation;
  const gentle = Math.abs(f.verticalSpeed) < 4.5 && f.speed < 48;
  if (f.airborne && heightAbove < 3.2 && gentle) {
    // Wheels down on the strip: a landing.
    f.airborne = false;
    f.y = runway.elevation + 1.6;
    f.pitch = 0;
    f.roll *= 0.4;
    if (world.missionId === 'hop') {
      const wanted = MISSION_ORDER_HOP[world.hopIndex];
      if (runway.id === wanted) {
        world.hopIndex += 1;
        world.score += SCORE.landing;
        setMessage(world, `Landed at ${runway.name}! +${SCORE.landing}`, 3);
        if (world.hopIndex >= MISSION_ORDER_HOP.length) return EVENT_LANDED | missionComplete(world);
        return EVENT_LANDED;
      }
      setMessage(world, `Landed at ${runway.name} — wrong strip for this leg`, 3);
      return EVENT_LANDED;
    }
    if (world.missionId === 'cargo' && world.crates.every((c) => c.done)) {
      world.score += SCORE.landing;
      return EVENT_LANDED | missionComplete(world);
    }
    if (world.missionId === 'rings') {
      setMessage(world, `Landed at ${runway.name}. Throttle up to take off again.`, 3);
    }
    return EVENT_LANDED;
  }
  return 0;
}

function checkCrash(world) {
  const f = world.flight;
  if (!f.airborne) return 0;
  const ground = heightAt(f.x, f.z);
  const overSea = ground < 0.5;
  if (f.y <= ground + 1.2) {
    if (overSea) {
      world.endReason = 'Ditched in the sea — the Merpati floats for a moment, then settles.';
    } else if (f.speed > 55 || Math.abs(f.verticalSpeed) > 9) {
      world.endReason = 'Crashed into the hillside. The Merpati is tougher than it looks — try again.';
    } else {
      world.endReason = 'Rough landing in the scrub. Walk away, fly again.';
    }
    world.screen = SCREEN_OVER;
    return EVENT_CRASHED;
  }
  return 0;
}

/**
 * Advance the world one fixed step. `stick` and `throttleDelta` come from the
 * input; on the title screen the plane sits parked and the world idles.
 */
export function stepWorld(world, stick, throttleDelta) {
  world.time += STEP;
  if (world.screen !== SCREEN_PLAY) return 0;
  world.missionTime += STEP;
  const f = world.flight;
  let events = 0;

  // Fuel burns with throttle; empty tanks mean a glide, not a flame-out dive.
  if (f.fuel > 0) {
    f.fuel = Math.max(0, f.fuel - PLANE.fuelBurn * (0.25 + f.throttle * 0.75) * STEP);
    if (f.fuel < 20 && !world.lowFuelWarned) {
      world.lowFuelWarned = true;
      setMessage(world, 'LOW FUEL — find a green fuel ring!', 4);
      events |= EVENT_LOW_FUEL;
    }
    if (f.fuel <= 0) f.throttle = 0;
  }

  const ground = heightAt(f.x, f.z);
  const { events: flightEvents } = stepFlight(f, stick, throttleDelta, STEP, ground);
  if (flightEvents.tookOff) {
    setMessage(world, 'Airborne! Gear up with G when you are clear.', 3);
    events |= EVENT_TAKEOFF;
  }
  if (flightEvents.stalled) events |= EVENT_STALL;

  // Soft wall: the wind turns the plane back toward the archipelago.
  if (beyondBounds(f.x, f.z)) {
    const cx = Math.max(-WORLD.bounds, Math.min(WORLD.bounds, f.x));
    const cz = Math.max(-WORLD.bounds, Math.min(WORLD.bounds, f.z));
    f.x = cx;
    f.z = cz;
    setMessage(world, 'Headwind at the edge of the chart — turning back.', 2);
  }

  events |= checkRings(world);
  if (world.screen === SCREEN_PLAY) events |= checkLanding(world);
  if (world.screen === SCREEN_PLAY) events |= checkCrash(world);
  return events;
}

/** Title-screen idle: the plane sits on the runway, prop idling. */
export function stepTitle(world) {
  world.time += STEP;
  world.flight.propellerAngle += 2 * STEP;
}

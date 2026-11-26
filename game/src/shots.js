// The staged scenes behind ?shot=start|rings|landing|complete. Each one runs
// the real sim forward from a fresh world with a simple autopilot — steer the
// nose at the next objective, hold speed and altitude — so the frame is what
// a short game really looks like, and the same seed always gives the same
// frame. The shot then paints twice and sets window.__shotReady.

import { STEP, RUNWAYS, PLANE } from './config.js';
import { startMission, stepWorld, stepTitle, SCREEN_PLAY, SCREEN_COMPLETE, SCREEN_OVER } from './world.js';
import { heightAt } from './terrain.js';

/** Steer toward a point: returns a stick and throttle trim for one step. */
function autopilotTo(flight, target, wantSpeed) {
  const dx = target.x - flight.x;
  const dy = target.y - flight.y;
  const dz = target.z - flight.z;
  const dist = Math.max(1, Math.sqrt(dx * dx + dz * dz));
  // Desired heading: yaw is measured so forward = (cos yaw, -sin yaw) in (x, z).
  const wantYaw = Math.atan2(-dz, dx);
  let yawError = wantYaw - flight.yaw;
  while (yawError > Math.PI) yawError -= Math.PI * 2;
  while (yawError < -Math.PI) yawError += Math.PI * 2;
  // A right bank (positive roll) decreases yaw, so steer with the opposite sign.
  const roll = Math.max(-1, Math.min(1, -yawError * 1.6));
  const wantPitch = Math.max(-0.35, Math.min(0.4, (dy / Math.max(60, dist)) * 1.4));
  const pitch = Math.max(-1, Math.min(1, (wantPitch - flight.pitch) * 2.2));
  const throttleDelta = flight.speed < wantSpeed ? 1 : flight.speed > wantSpeed + 6 ? -1 : 0;
  return { stick: { pitch, roll }, throttleDelta };
}

function runSteps(world, seconds, steer) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SCREEN_PLAY) break;
    const { stick, throttleDelta } = steer(world);
    stepWorld(world, stick, throttleDelta);
  }
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.screen = 'title';
  if (name === 'start') {
    // Parked on the home runway at dawn light, prop idling, title up.
    for (let i = 0; i < 5 / STEP; i += 1) stepTitle(world);
    return { screen: 'title' };
  }

  if (name === 'rings') {
    startMission(world);
    world.missionId = 'rings';
    // Take off and chase the course: aim at ring 3 so the frame shows the
    // plane mid-flight with a ring ahead and the islands below.
    const target = () => {
      const ring = world.rings[Math.min(2, world.nextRing)];
      return ring ?? { x: 600, z: -500, y: 150 };
    };
    runSteps(world, 26, (w) => autopilotTo(w.flight, target(), 62));
    return { screen: SCREEN_PLAY };
  }

  if (name === 'landing') {
    world.missionId = 'hop';
    startMission(world);
    // Fly to Kelapa strip and hold the final approach: low, slow, gear down,
    // the runway filling the windscreen.
    const strip = RUNWAYS[1];
    const approach = {
      x: strip.x - Math.cos(strip.heading) * 700,
      y: strip.elevation + 55,
      z: strip.z - Math.sin(strip.heading) * 700,
    };
    runSteps(world, 34, (w) => {
      const f = w.flight;
      const near = Math.hypot(f.x - strip.x, f.z - strip.z) < 850;
      if (near && f.speed < 52) f.gearDown = true;
      const goal = near
        ? { x: strip.x, y: strip.elevation + 18, z: strip.z }
        : approach;
      return autopilotTo(f, goal, near ? 40 : 60);
    });
    return { screen: SCREEN_PLAY };
  }

  if (name === 'complete') {
    world.missionId = 'rings';
    startMission(world);
    // Fly the whole course on autopilot, then land back home: the frame is
    // the mission-complete panel over the parked plane.
    runSteps(world, 170, (w) => {
      const ring = w.rings[Math.min(w.nextRing, w.rings.length - 1)];
      return autopilotTo(w.flight, ring, 64);
    });
    if (world.screen === SCREEN_PLAY) {
      const home = RUNWAYS[0];
      runSteps(world, 90, (w) => {
        const f = w.flight;
        const near = Math.hypot(f.x - home.x, f.z - home.z) < 800;
        if (near && f.speed < 52) f.gearDown = true;
        const goal = near
          ? { x: home.x, y: home.elevation + 16, z: home.z }
          : { x: home.x - 800, y: home.elevation + 70, z: home.z };
        return autopilotTo(f, goal, near ? 38 : 58);
      });
    }
    if (world.screen === SCREEN_COMPLETE) {
      // The mission ended the moment the last ring was passed, mid-air. For
      // the shot, bring the plane back to the home strip, parked, with the
      // completed score still on the board — the frame a pilot sees after
      // landing and taxiing in.
      const f = world.flight;
      f.x = RUNWAYS[0].x + 60;
      f.z = RUNWAYS[0].z;
      f.y = RUNWAYS[0].elevation + 1.6;
      f.yaw = -RUNWAYS[0].heading;
      f.pitch = 0;
      f.roll = 0;
      f.speed = 0;
      f.throttle = 0;
      f.verticalSpeed = 0;
      f.airborne = false;
    }
    return { screen: world.screen === SCREEN_COMPLETE ? SCREEN_COMPLETE : SCREEN_OVER };
  }

  for (let i = 0; i < 5 / STEP; i += 1) stepTitle(world);
  return { screen: 'title' };
}

export { PLANE, heightAt };

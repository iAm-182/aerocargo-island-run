// The aircraft: a mesh built from primitives, and the arcade flight model
// that moves it. The model is deliberately forgiving — bank to turn, pitch to
// climb or dive, throttle to gain or lose speed — with a stall and a sink
// rate so slow, careless flying still has consequences.

import * as THREE from 'three';
import { PLANE, PALETTE } from './config.js';

function material(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...opts });
}

/**
 * Build the Merpati bush plane: red fuselage, cream wings, a glass canopy, a
 * spinning prop and fixed gear. Returns { group, propeller, gear }.
 */
export function buildPlaneMesh() {
  const group = new THREE.Group();
  const red = material(PALETTE.planeRed);
  const cream = material(PALETTE.planeCream);
  const dark = material(PALETTE.planeDark);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd4e8, roughness: 0.15, metalness: 0.6,
  });

  // Fuselage: a tapered tube with a rounded nose.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 7.2, 12), red);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.4;
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), red);
  nose.scale.set(1, 1, 1.4);
  nose.position.z = 4.0;
  group.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 10), red);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -4.2;
  group.add(tailCone);

  // Canopy: a glass bubble over the cockpit.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10), glass);
  canopy.scale.set(0.9, 0.75, 1.7);
  canopy.position.set(0, 0.72, 1.2);
  group.add(canopy);

  // Main wing: one cream slab, slightly swept, with red tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 1.9), cream);
  wing.position.set(0, -0.1, 0.9);
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 1.9), red);
    tip.position.set(side * 5.6, -0.1, 0.9);
    group.add(tip);
    // Wing struts.
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), dark);
    strut.position.set(side * 2.4, -0.75, 0.9);
    strut.rotation.z = side * 0.5;
    group.add(strut);
  }

  // Tail: horizontal stabiliser and a vertical fin.
  const stabiliser = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.1), cream);
  stabiliser.position.set(0, 0.15, -4.6);
  group.add(stabiliser);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.4), red);
  fin.position.set(0, 0.85, -4.7);
  group.add(fin);

  // Propeller: a hub and two blades, spinning around the nose axis.
  const propeller = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), dark);
  hub.rotation.x = Math.PI / 2;
  propeller.add(hub);
  for (const angle of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.6, 0.1), dark);
    blade.rotation.z = angle;
    blade.position.y = 0;
    propeller.add(blade);
  }
  propeller.position.z = 5.05;
  group.add(propeller);

  // Fixed landing gear: two legs, wheels, and a tail wheel.
  const gear = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(side * 0.9, -0.9, 1.6);
    leg.rotation.z = side * 0.25;
    gear.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.05, -1.4, 1.6);
    gear.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.75, -4.3);
  gear.add(tailWheel);
  group.add(gear);

  // Navigation lights: red on the left tip, green on the right.
  const navLeft = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
  );
  navLeft.position.set(-5.95, -0.1, 0.9);
  group.add(navLeft);
  const navRight = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x2aff66 }),
  );
  navRight.position.set(5.95, -0.1, 0.9);
  group.add(navRight);

  return { group, propeller, gear };
}

/** A fresh flight state, parked on the runway facing down the strip. */
export function createFlightState(runway) {
  // Start near the far end of the strip and take off along it: the strip's
  // direction is (cos h, 0, sin h), so the plane begins that far back.
  const back = runway.length / 2 - 30;
  return {
    x: runway.x - Math.cos(runway.heading) * back,
    y: runway.elevation + 1.6,
    z: runway.z - Math.sin(runway.heading) * back,
    yaw: -runway.heading, // down the strip: runway direction is (cos h, 0, sin h)
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: PLANE.fuelStart,
    gearDown: true,
    verticalSpeed: 0,
    propellerAngle: 0,
    airborne: false,
    stalled: false,
  };
}

const TWO_PI = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TWO_PI;
  while (a < -Math.PI) a += TWO_PI;
  return a;
}

/**
 * Advance the flight model one step. `stick` is { pitch, roll } in -1..1,
 * `throttleDelta` is -1, 0 or 1 per second of trim. Returns events:
 * { tookOff, stalled } for the world to announce.
 */
export function stepFlight(state, stick, throttleDelta, dt, groundHeight) {
  const events = { tookOff: false, stalled: false };
  const wasAirborne = state.airborne;

  state.throttle = Math.max(0, Math.min(1, state.throttle + throttleDelta * dt * 0.55));

  // Speed chases the throttle's target; gear drag and the stall cost speed.
  let target = PLANE.baseSpeed + state.throttle * PLANE.throttleSpeed;
  if (state.gearDown) target -= PLANE.gearDrag;
  if (state.fuel <= 0) target = Math.min(target, PLANE.baseSpeed);
  state.speed += (target - state.speed) * Math.min(1, PLANE.accel * dt);

  // Stick moves pitch and roll toward their limits; releasing centres them.
  const pitchTarget = stick.pitch * PLANE.maxPitchUp;
  const rollTarget = stick.roll * PLANE.maxRoll;
  const pitchRate = state.airborne ? PLANE.pitchRate : PLANE.pitchRate * 0.4;
  state.pitch += Math.max(-pitchRate * dt, Math.min(pitchRate * dt, pitchTarget - state.pitch));
  state.roll += Math.max(-PLANE.rollRate * dt, Math.min(PLANE.rollRate * dt, rollTarget - state.roll));
  state.pitch = Math.max(-PLANE.maxPitchDown, Math.min(PLANE.maxPitchUp, state.pitch));
  state.roll = Math.max(-PLANE.maxRoll, Math.min(PLANE.maxRoll, state.roll));

  // Bank turns the nose: a right bank (positive roll) swings the heading
  // toward the south side of the compass, a left bank the other way.
  const turnAuthority = Math.min(1, state.speed / 45);
  state.yaw = wrapAngle(state.yaw - Math.sin(state.roll) * PLANE.turnRate * turnAuthority * dt);

  // Stall: too slow and the wing stops flying — the nose drops and we sink.
  state.stalled = state.airborne && state.speed < PLANE.stallSpeed;
  if (state.stalled) {
    state.pitch = Math.max(state.pitch - 0.5 * dt, -0.35);
    events.stalled = true;
  }

  // Forward velocity from yaw and pitch, plus stall sink.
  const forward = {
    x: Math.cos(state.pitch) * Math.cos(state.yaw),
    y: Math.sin(state.pitch),
    z: -Math.cos(state.pitch) * Math.sin(state.yaw),
  };
  let vy = forward.y * state.speed;
  if (state.stalled) vy -= PLANE.stallSink;
  if (!state.airborne) vy = 0;
  state.verticalSpeed = vy;

  state.x += forward.x * state.speed * dt;
  state.y += vy * dt;
  state.z += forward.z * state.speed * dt;

  // Takeoff: fast enough on the ground and the wing lifts us.
  if (!state.airborne && state.speed > 34 && state.pitch > 0.04) {
    state.airborne = true;
    events.tookOff = true;
  }
  // Never sink through the runway while rolling.
  if (!state.airborne) {
    const floor = groundHeight + 1.6;
    if (state.y < floor) state.y = floor;
  }

  state.propellerAngle += (4 + state.throttle * 42 + state.speed * 0.25) * dt;
  return { events, wasAirborne };
}

/** Heading in degrees, 0 = north (-Z), 90 = east (+X) — the compass the HUD shows. */
export function headingDegrees(yaw) {
  const deg = 90 - (yaw * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Unit forward vector of the current attitude. */
export function forwardVector(state) {
  return {
    x: Math.cos(state.pitch) * Math.cos(state.yaw),
    y: Math.sin(state.pitch),
    z: -Math.cos(state.pitch) * Math.sin(state.yaw),
  };
}

// The 3D view: sky, sea, terrain, airstrips, rings, clouds and the plane,
// with a chase camera that follows the aircraft and never fights the pilot.

import * as THREE from 'three';
import { WORLD, RUNWAYS, PALETTE } from './config.js';
import { heightAt, terrainColour } from './terrain.js';
import { buildPlaneMesh, forwardVector } from './aircraft.js';
import { createRandom } from './random.js';

const TERRAIN_SEGMENTS = 150;
const CLOUD_COUNT = 26;

/** A gradient sky dome: pale at the horizon, deep blue above. */
function buildSky(scene) {
  const geometry = new THREE.SphereGeometry(6000, 24, 12);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x4f8fc4) },
      bottom: { value: new THREE.Color(0xdfeef7) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top;
      uniform vec3 bottom;
      void main() {
        float t = clamp(normalize(vPos).y * 1.6 + 0.25, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottom, top, t), 1.0);
      }`,
  });
  const dome = new THREE.Mesh(geometry, material);
  scene.add(dome);

  // The sun: a bright disc and the light that shapes the terrain.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(180, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
  );
  sun.position.set(-2600, 1500, -3200);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
}

/** The island terrain: one displaced plane with per-vertex colours. */
function buildTerrain(scene, seed) {
  const size = WORLD.size;
  const geometry = new THREE.PlaneGeometry(size, size, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const colour = [0, 0, 0];
  const tmp = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const h = heightAt(x, z);
    positions.setY(i, h);
    // Slope from the height a few metres away, for rock on steep faces.
    const hx = heightAt(x + 8, z) - heightAt(x - 8, z);
    const hz = heightAt(x, z + 8) - heightAt(x, z - 8);
    const slope = Math.min(1, Math.sqrt(hx * hx + hz * hz) / 16);
    terrainColour(h, slope, colour);
    colours[i * 3] = colour[0];
    colours[i * 3 + 1] = colour[1];
    colours[i * 3 + 2] = colour[2];
    tmp.set(x, h, z);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
}

function buildSea(scene) {
  const geometry = new THREE.PlaneGeometry(WORLD.size * 3, WORLD.size * 3, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: PALETTE.sea, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.94,
  });
  const sea = new THREE.Mesh(geometry, material);
  sea.position.y = 0;
  scene.add(sea);
}

function buildRunways(scene) {
  const stripMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.runway, roughness: 0.9 });
  const markMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.runwayMark, roughness: 0.8 });
  const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.8 });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.planeRed, roughness: 0.7 });
  for (const runway of RUNWAYS) {
    const group = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(runway.length, 1.2, runway.width), stripMaterial);
    strip.position.y = runway.elevation - 0.4;
    group.add(strip);
    // Centre dashes down the strip.
    for (let d = -runway.length / 2 + 30; d < runway.length / 2 - 20; d += 36) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 2.2), markMaterial);
      dash.position.set(d, runway.elevation + 0.35, 0);
      group.add(dash);
    }
    // Threshold bars at each end.
    for (const end of [-1, 1]) {
      for (let across = -2; across <= 2; across += 1) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 2), markMaterial);
        bar.position.set(end * (runway.length / 2 - 14), runway.elevation + 0.35, across * 4.4);
        group.add(bar);
      }
    }
    // A small hangar and a windsock beside the strip.
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 18), buildingMaterial);
    hangar.position.set(-runway.length / 2 + 26, runway.elevation + 4.5, runway.width / 2 + 24);
    group.add(hangar);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 26, 12, 1, false, 0, Math.PI), roofMaterial);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(-runway.length / 2 + 26, runway.elevation + 9, runway.width / 2 + 24);
    group.add(roof);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 12, 6), new THREE.MeshStandardMaterial({ color: 0xcccccc }));
    pole.position.set(runway.length / 2 - 20, runway.elevation + 6, -runway.width / 2 - 14);
    group.add(pole);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5, 8), new THREE.MeshStandardMaterial({ color: 0xff8c2e }));
    sock.rotation.z = -Math.PI / 2;
    sock.position.set(runway.length / 2 - 17, runway.elevation + 11.4, -runway.width / 2 - 14);
    group.add(sock);
    group.position.set(runway.x, 0, runway.z);
    group.rotation.y = -runway.heading;
    scene.add(group);
  }
}

function buildClouds(scene, seed) {
  const random = createRandom(seed ^ 0x5f3a);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
  const clouds = [];
  for (let i = 0; i < CLOUD_COUNT; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(random() * 3);
    for (let p = 0; p < puffs; p += 1) {
      const radius = 14 + random() * 22;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material);
      puff.position.set((random() - 0.5) * 60, (random() - 0.5) * 8, (random() - 0.5) * 26);
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(
      (random() - 0.5) * WORLD.size * 0.9,
      260 + random() * 160,
      (random() - 0.5) * WORLD.size * 0.9,
    );
    cloud.userData.drift = 1.5 + random() * 2.5;
    scene.add(cloud);
    clouds.push(cloud);
  }
  return clouds;
}

function ringMesh(radius, color, emissive) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius, Math.max(0.8, radius * 0.07), 10, 36),
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.9, roughness: 0.4 }),
  );
  return mesh;
}

/** The whole 3D scene plus the per-frame camera and object updates. */
export function createRenderer(canvas, seed) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe4ef, 900, 5200);

  const camera = new THREE.PerspectiveCamera(68, 1, 0.5, 12000);
  camera.position.set(0, 60, -60);

  const hemi = new THREE.HemisphereLight(0xbfd9ee, 0x4a6b4a, 0.95);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xfff2cf, 1.9);
  sunLight.position.set(-1800, 2400, -1400);
  scene.add(sunLight);

  buildSky(scene);
  buildSea(scene);
  buildTerrain(scene, seed);
  buildRunways(scene);
  const clouds = buildClouds(scene, seed);

  // Rings: course rings face the flight path; fuel rings glow green.
  const ringMeshes = [];
  const courseRings = [];
  return {
    scene,
    camera,
    renderer,
    plane: null,
    ringMeshes,
    courseRings,
    fuelMeshes: [],
    crateMeshes: [],
    clouds,
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
  };
}

/** Add the plane and the mission objects to the scene after creation. */
export function buildWorldObjects(render, world) {
  const plane = buildPlaneMesh();
  render.scene.add(plane.group);
  render.plane = plane;

  for (const ring of world.rings) {
    const mesh = ringMesh(ring.r, 0xff8c2e, 0x903c00);
    mesh.position.set(ring.x, ring.y, ring.z);
    render.scene.add(mesh);
    render.ringMeshes.push(mesh);
    render.courseRings.push(ring);
  }
  for (const ring of world.fuels) {
    const mesh = ringMesh(ring.r, PALETTE.ringFuel, 0x0a5c2e);
    mesh.position.set(ring.x, ring.y, ring.z);
    render.scene.add(mesh);
    render.fuelMeshes.push(mesh);
  }
  for (const crate of world.crates) {
    const group = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(7, 7, 7),
      new THREE.MeshStandardMaterial({ color: PALETTE.crate, roughness: 0.6 }),
    );
    group.add(box);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(7.4, 7.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x8a5a00, roughness: 0.7 }),
    );
    group.add(strap);
    const balloon = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xff5d47, roughness: 0.5 }),
    );
    balloon.position.y = 9;
    group.add(balloon);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5.5, 4), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    line.position.y = 5.5;
    group.add(line);
    group.position.set(crate.x, crate.y, crate.z);
    render.scene.add(group);
    render.crateMeshes.push(group);
  }
}

const cameraTarget = new THREE.Vector3();
const cameraPos = new THREE.Vector3();
const planePos = new THREE.Vector3();

/** Place the plane mesh, spin its prop, animate rings, and chase the camera. */
export function drawScene(render, world, time, screen, snapCamera = false) {
  const f = world.flight;
  const plane = render.plane;
  if (!plane) return;

  planePos.set(f.x, f.y, f.z);
  plane.group.position.copy(planePos);
  // The model faces +Z; yaw + PI/2 points it along the flight vector, then
  // pitch (nose up) and roll (right wing down on a right bank) follow.
  plane.group.rotation.order = 'YXZ';
  plane.group.rotation.y = f.yaw + Math.PI / 2;
  plane.group.rotation.x = -f.pitch;
  plane.group.rotation.z = -f.roll;
  plane.propeller.rotation.z = f.propellerAngle;
  plane.gear.visible = f.gearDown;

  // Rings: the next one pulses orange, finished ones go dull, fuel rings spin.
  for (let i = 0; i < render.ringMeshes.length; i += 1) {
    const mesh = render.ringMeshes[i];
    const ring = render.courseRings[i];
    const isNext = i === world.nextRing && world.missionId === 'rings' && screen === 'play';
    const done = ring.done;
    mesh.material.emissive.setHex(done ? 0x223344 : isNext ? 0x903c00 : 0x1a2a33);
    mesh.material.color.setHex(done ? 0x9fb4c0 : isNext ? 0xff8c2e : 0x6a7f8c);
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.08 : 1;
    mesh.scale.setScalar(pulse);
    mesh.rotation.y = Math.sin(time * 0.4 + i) * 0.15;
  }
  for (let i = 0; i < render.fuelMeshes.length; i += 1) {
    const mesh = render.fuelMeshes[i];
    mesh.rotation.y = time * 0.8 + i;
    mesh.visible = !world.fuels[i].done;
  }
  for (let i = 0; i < render.crateMeshes.length; i += 1) {
    const group = render.crateMeshes[i];
    group.visible = !world.crates[i].done;
    group.position.y = world.crates[i].y + Math.sin(time * 1.2 + i * 2) * 1.5;
    group.rotation.y = time * 0.3 + i;
  }
  for (const cloud of render.clouds) {
    cloud.position.x += cloud.userData.drift * (1 / 60);
    if (cloud.position.x > WORLD.half + 200) cloud.position.x = -WORLD.half - 200;
  }

  // Chase camera: behind and above the plane, easing toward its slot so the
  // view never snaps; on the title screen it orbits the parked plane.
  const forward = forwardVector(f);
  if (screen === 'title') {
    const angle = time * 0.12;
    cameraPos.set(
      f.x + Math.sin(angle) * 34,
      f.y + 10 + Math.sin(time * 0.3) * 1.5,
      f.z + Math.cos(angle) * 34,
    );
    cameraTarget.set(f.x, f.y + 1, f.z);
  } else {
    const back = 13 + Math.min(10, f.speed * 0.12);
    const up = 4.5 + Math.min(3, f.speed * 0.02);
    cameraPos.set(
      f.x - forward.x * back,
      f.y - forward.y * back + up,
      f.z - forward.z * back,
    );
    const ground = heightAt(cameraPos.x, cameraPos.z);
    if (cameraPos.y < ground + 2.5) cameraPos.y = ground + 2.5;
    cameraTarget.set(f.x + forward.x * 22, f.y + forward.y * 22 + 1, f.z + forward.z * 22);
  }
  const ease = screen === 'title' || snapCamera ? 1 : 1 - Math.pow(0.0001, 1 / 60);
  render.camera.position.lerp(cameraPos, ease);
  render.camera.lookAt(cameraTarget);
  // On screens with a centred panel (title, mission complete, game over)
  // shift the view so the plane reads to the left of it.
  if (screen === 'title') render.camera.translateX(22);
  else if (screen === 'complete' || screen === 'over') render.camera.translateX(12);

  render.renderer.render(render.scene, render.camera);
}

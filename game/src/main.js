// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, game over and mission complete.
// ?seed=N fixes the archipelago. ?shot=start|rings|landing|complete stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP, BEST_KEY, MISSIONS, RUNWAYS } from './config.js';
import { createFlightState } from './aircraft.js';
import { createRandom } from './random.js';
import { createWorld, startMission, stepWorld, stepTitle, missionOf, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_COMPLETE, EVENT_RING, EVENT_FUEL, EVENT_CRATE, EVENT_LANDED, EVENT_CRASHED, EVENT_COMPLETE } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_GEAR, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3, ACTION_RESTART } from './input.js';
import { createRenderer, buildWorldObjects, drawScene } from './render.js';
import { createHud } from './hud.js';
import { startAudio, updateAudio, playChime, playThud, playCrash } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const KNOTS = 1.94384;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const render = createRenderer(canvas, seed);
buildWorldObjects(render, world);
const hud = createHud(document);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  render.resize(width, height);
  const horizon = document.getElementById('horizon');
  if (horizon) {
    horizon.width = 110;
    horizon.height = 110;
  }
}

window.addEventListener('resize', resize);
resize();

function showScreen(screen) {
  hud.showPanel('panel-title', screen === SCREEN_TITLE);
  hud.showPanel('panel-over', screen === SCREEN_OVER);
  hud.showPanel('panel-complete', screen === SCREEN_COMPLETE);
  hud.showPanel('panel-paused', screen === SCREEN_PAUSED);
  document.getElementById('hud').style.display = screen === SCREEN_TITLE ? 'none' : 'block';
  if (screen === SCREEN_TITLE) {
    document.getElementById('title-best').textContent = world.best > 0 ? `Best score: ${world.best}` : 'First flight? Pick a mission and throttle up.';
  }
  if (screen === SCREEN_OVER) {
    document.getElementById('over-reason').textContent = world.endReason;
    document.getElementById('over-score').textContent = `Score ${world.score} — best ${world.best}`;
  }
  if (screen === SCREEN_COMPLETE) {
    document.getElementById('complete-reason').textContent = world.endReason;
    document.getElementById('complete-score').textContent = `Score ${world.score} — best ${world.best}`;
  }
}

function runShot(name) {
  const staged = stageShot(name, world);
  world.best = readBest();
  let painted = 0;
  function paint() {
    drawScene(render, world, world.time, staged.screen, painted === 0);
    hud.update(world);
    showScreen(staged.screen === 'title' ? SCREEN_TITLE : staged.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // The staged world already ran forward; paint the frozen frame.
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  world.best = best;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function setScreen(next) {
    screen = next;
    world.screen = next;
    showScreen(next);
  }

  function beginMission(missionId) {
    world.missionId = missionId;
    startMission(world);
    startAudio();
    setScreen(SCREEN_PLAY);
    announce(`Playing ${missionOf(world).name}.`);
  }

  function endRun() {
    if (world.score > best) {
      best = world.score;
      world.best = best;
      saveBest(best);
    }
    setScreen(world.screen);
    announce(`${world.screen === SCREEN_COMPLETE ? 'Mission complete' : 'Game over'}. Score ${world.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) startAudio();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) beginMission('rings');
      else if (actions & ACTION_MISSION_2) beginMission('hop');
      else if (actions & ACTION_MISSION_3) beginMission('cargo');
      else if (actions & ACTION_CONFIRM) beginMission(world.missionId);
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        setScreen(SCREEN_PAUSED);
        announce('Paused.');
      } else if (actions & ACTION_GEAR) {
        world.flight.gearDown = !world.flight.gearDown;
        world.message = world.flight.gearDown ? 'Gear down' : 'Gear up';
        world.messageUntil = world.time + 2;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        setScreen(SCREEN_PLAY);
        announce('Playing.');
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_COMPLETE) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) {
        setScreen(SCREEN_TITLE);
        world.flight = createFlightState(RUNWAYS[0]);
        world.rings.forEach((r) => { r.done = false; });
        world.fuels.forEach((r) => { r.done = false; });
        world.crates.forEach((c) => { c.done = false; });
        world.nextRing = 0;
        world.hopIndex = 0;
        world.score = 0;
        world.missionTime = 0;
        announce('AEROCARGO: ISLAND RUN. Pick a mission.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      stepTitle(world);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const stick = input.stick();
    const throttleDelta = input.throttleDelta();
    const events = stepWorld(world, stick, throttleDelta);
    if (events & (EVENT_RING | EVENT_FUEL | EVENT_CRATE)) playChime();
    if (events & EVENT_LANDED) playThud();
    if (events & EVENT_CRASHED) playCrash();
    if (events & (EVENT_CRASHED | EVENT_COMPLETE)) endRun();
    updateAudio(world.flight.throttle, world.flight.speed * KNOTS, world.flight.airborne);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    drawScene(render, world, world.time, screen);
    hud.update(world);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    }
  });

  // Mission buttons on the title screen.
  for (const mission of Object.values(MISSIONS)) {
    const button = document.getElementById(`mission-${mission.id}`);
    if (button) {
      button.addEventListener('click', () => {
        if (screen === SCREEN_TITLE) beginMission(mission.id);
      });
    }
  }
  const again = document.getElementById('over-again');
  if (again) again.addEventListener('click', () => setScreen(SCREEN_TITLE));
  const again2 = document.getElementById('complete-again');
  if (again2) again2.addEventListener('click', () => setScreen(SCREEN_TITLE));

  showScreen(SCREEN_TITLE);
  announce('AEROCARGO: ISLAND RUN. Pick a mission, then throttle up.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

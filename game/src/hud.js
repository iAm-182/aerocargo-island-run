// The HUD: DOM readouts plus a small canvas artificial horizon. Everything
// a pilot needs at a glance — airspeed, altitude, heading, fuel, throttle,
// vertical speed, mission progress and score — drawn over the 3D view.

import { headingDegrees } from './aircraft.js';
import { missionStatus } from './world.js';
import { PALETTE } from './config.js';

const KNOTS = 1.94384;
const FEET = 3.28084;

function compassStrip(heading) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  let out = '';
  for (let d = 0; d < 360; d += 15) {
    const label = d % 45 === 0 ? points[(d / 45) | 0] : String(d).padStart(3, '0');
    const diff = ((d - heading + 540) % 360) - 180;
    if (Math.abs(diff) <= 45) out += `${label}  `;
  }
  return out.trim();
}

export function createHud(documentRoot) {
  const root = documentRoot.getElementById('hud');
  const horizonCanvas = documentRoot.getElementById('horizon');
  const horizonCtx = horizonCanvas.getContext('2d');

  function set(id, text) {
    const el = documentRoot.getElementById(id);
    if (el) el.textContent = text;
  }

  function drawHorizon(pitch, roll) {
    const w = horizonCanvas.width;
    const h = horizonCanvas.height;
    const ctx = horizonCtx;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-roll);
    const offset = pitch * (h / 1.4);
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-w, -h + offset, w * 2, h);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-w, offset, w * 2, h);
    ctx.fillStyle = '#eef6fb';
    ctx.fillRect(-w, offset - 1, w * 2, 2);
    ctx.restore();
    // Fixed wings marker and centre dot.
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, h / 2);
    ctx.lineTo(w / 2 - 10, h / 2);
    ctx.moveTo(w / 2 + 10, h / 2);
    ctx.lineTo(w - 6, h / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Bezel.
    ctx.strokeStyle = 'rgba(238,246,251,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  return {
    root,
    /** Refresh every readout from the world state. */
    update(world) {
      const f = world.flight;
      const knots = Math.round(f.speed * KNOTS);
      const feet = Math.round(f.y * FEET);
      const heading = Math.round(headingDegrees(f.yaw));
      const vsFpm = Math.round(f.verticalSpeed * FEET * 60);
      set('hud-speed', `${knots}`);
      set('hud-alt', `${feet}`);
      set('hud-hdg', String(heading).padStart(3, '0'));
      set('hud-vs', `${vsFpm >= 0 ? '+' : ''}${vsFpm}`);
      set('hud-compass', compassStrip(heading));
      set('hud-fuel', `${Math.round(f.fuel)}`);
      set('hud-throttle', `${Math.round(f.throttle * 100)}%`);
      set('hud-score', String(world.score));
      set('hud-time', formatTime(world.missionTime));
      set('hud-mission', missionStatus(world));
      set('hud-gear', f.gearDown ? 'GEAR DOWN' : 'GEAR UP');
      set('hud-flaps', f.stalled ? 'STALL!' : f.airborne ? 'AIRBORNE' : 'ON GROUND');
      const fuelBar = documentRoot.getElementById('hud-fuelbar');
      if (fuelBar) {
        fuelBar.style.width = `${Math.max(0, Math.min(100, f.fuel))}%`;
        fuelBar.style.background = f.fuel < 20 ? PALETTE.hudRed : f.fuel < 45 ? PALETTE.hudAmber : PALETTE.hudGreen;
      }
      const throttleBar = documentRoot.getElementById('hud-throttlebar');
      if (throttleBar) throttleBar.style.width = `${Math.round(f.throttle * 100)}%`;
      const msg = documentRoot.getElementById('hud-message');
      if (msg) {
        const active = world.message && world.time < world.messageUntil;
        msg.textContent = active ? world.message : '';
        msg.style.opacity = active ? '1' : '0';
      }
      drawHorizon(f.pitch, f.roll);
      root.classList.toggle('low-fuel', f.fuel < 20 && world.screen === 'play');
    },
    /** Show or hide the named overlay panel. */
    showPanel(id, visible) {
      const el = documentRoot.getElementById(id);
      if (el) el.style.display = visible ? 'flex' : 'none';
    },
    setPanelText(id, text) {
      set(id, text);
    },
  };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Every tuning number and colour for AEROCARGO: ISLAND RUN in one place.
// The world is a 4000 x 4000 m archipelago: sea at y = 0, three islands with
// airstrips, a ring course and fuel rings. Speeds are m/s in the sim; the HUD
// shows knots and feet, the way a pilot reads them.

export const STEP = 1 / 60;

export const WORLD = {
  size: 4000,
  half: 2000,
  seaLevel: 0,
  /** Soft wall: beyond this the wind pushes the plane back. */
  bounds: 1900,
};

export const PLANE = {
  /** m/s at idle throttle, before the throttle adds its share. */
  baseSpeed: 26,
  /** m/s added at full throttle. */
  throttleSpeed: 56,
  /** How fast speed chases its target, per second. */
  accel: 0.55,
  /** Pitch change, radians per second at full stick. */
  pitchRate: 0.85,
  /** Roll change, radians per second at full stick. */
  rollRate: 1.9,
  /** Max bank, radians. */
  maxRoll: 1.15,
  /** Max pitch up / down, radians. */
  maxPitchUp: 0.62,
  maxPitchDown: 0.55,
  /** Turn rate from bank, radians per second at full bank. */
  turnRate: 0.55,
  /** m/s of sink when stalled (speed below stallSpeed). */
  stallSpeed: 27,
  stallSink: 9,
  /** Extra drag while the gear is down. */
  gearDrag: 4,
  /** Fuel units at the start of a sortie. */
  fuelStart: 100,
  /** Fuel burned per second at full throttle (a sortie lasts ~4 minutes). */
  fuelBurn: 0.5,
  /** Fuel restored by one green fuel ring. */
  fuelRing: 35,
};

export const RUNWAYS = [
  {
    id: 'home',
    name: 'MERPATI FIELD',
    x: 0,
    z: 0,
    heading: 0, // runway runs east-west
    length: 420,
    width: 26,
    elevation: 14,
  },
  {
    id: 'kelapa',
    name: 'KELAPA STRIP',
    x: 1350,
    z: -950,
    heading: 0.6,
    length: 380,
    width: 24,
    elevation: 18,
  },
  {
    id: 'bayang',
    name: 'BAYANG RIDGE',
    x: -1250,
    z: 1050,
    heading: -0.5,
    length: 360,
    width: 24,
    elevation: 26,
  },
];

/** Ring course for the RING RUN mission: x, z, altitude, radius. */
export const RING_COURSE = [
  { x: 300, z: -350, y: 120, r: 16 },
  { x: 750, z: -700, y: 150, r: 16 },
  { x: 1150, z: -850, y: 140, r: 15 },
  { x: 1350, z: -950, y: 110, r: 15 },
  { x: 900, z: -300, y: 180, r: 16 },
  { x: 200, z: 350, y: 200, r: 17 },
  { x: -600, z: 800, y: 170, r: 16 },
  { x: -1250, z: 1050, y: 140, r: 15 },
  { x: -900, z: 200, y: 190, r: 16 },
  { x: -300, z: -250, y: 130, r: 16 },
];

/** Green fuel rings scattered along the courses. */
export const FUEL_RINGS = [
  { x: 550, z: -520, y: 135, r: 14 },
  { x: -250, z: 580, y: 185, r: 14 },
  { x: 1050, z: -150, y: 165, r: 14 },
];

/** Floating cargo crates for the CARGO DASH mission. */
export const CARGO_CRATES = [
  { x: 600, z: -600, y: 150 },
  { x: -500, z: 600, y: 180 },
  { x: 1100, z: -100, y: 170 },
  { x: -1000, z: -400, y: 160 },
  { x: 300, z: 900, y: 175 },
];

export const MISSIONS = {
  rings: {
    id: 'rings',
    name: 'RING RUN',
    tag: 'Fly all 10 rings, beat the clock',
    key: '1',
    ringPoints: 100,
    timeBonusPerSecond: 5,
  },
  hop: {
    id: 'hop',
    name: 'ISLAND HOP',
    tag: 'Land on Kelapa, then Bayang, then home',
    key: '2',
    landingPoints: 250,
  },
  cargo: {
    id: 'cargo',
    name: 'CARGO DASH',
    tag: 'Collect 5 crates, then land anywhere',
    key: '3',
    cratePoints: 120,
    landingPoints: 250,
  },
};

export const SCORE = {
  ring: 100,
  crate: 120,
  landing: 250,
  fuelRing: 25,
};

export const PALETTE = {
  sky: 0x87b5d9,
  horizon: 0xdfeef7,
  sea: 0x2e7fa8,
  seaDeep: 0x1d5f86,
  sand: 0xe8d29a,
  grass: 0x5da24a,
  grassDark: 0x47853a,
  rock: 0x8a7f72,
  snow: 0xf2f5f7,
  runway: 0x3a3f46,
  runwayMark: 0xf5f2e8,
  planeRed: 0xd94f3d,
  planeCream: 0xf3ead8,
  planeDark: 0x2b2f36,
  ringNext: 0xff8c2e,
  ringDone: 0x9fb4c0,
  ringFuel: 0x37c978,
  crate: 0xffc53d,
  hudText: '#eef6fb',
  hudAmber: '#ffb347',
  hudRed: '#ff5d47',
  hudGreen: '#5fe08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'aerocargo-island-run.best';

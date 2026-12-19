// Sky Courier: Ring Run — every tunable number of the flight game in one place.
// Distances are in metres, speeds in metres per second, angles in radians
// unless a name says otherwise. The renderer projects this world with a
// simple pinhole camera, so these numbers also shape how the game looks.

export const VIEW = {
  width: 1280,
  height: 720,
  horizonRatio: 0.42,
  focal: 620,
  cameraHeight: 14,
  cameraBack: 26,
};

export const PLANE = {
  maxSpeed: 72,
  stallSpeed: 22,
  cruiseThrottle: 0.62,
  throttleRate: 0.55,
  turnRate: 0.85,
  pitchRate: 0.9,
  maxPitch: 0.42,
  maxRoll: 0.85,
  climbRate: 26,
  sinkRate: 9,
  startAltitude: 120,
  ceiling: 420,
  boostMultiplier: 1.35,
};

export const FUEL = {
  capacity: 100,
  burnPerSecond: 1.15,
  idleBurn: 0.25,
  ringRefill: 45,
  lowWarning: 25,
};

export const DAMAGE = {
  max: 100,
  hardLanding: 34,
  groundScrape: 12,
  ringClip: 8,
  safeSink: 4.5,
  safeSpeed: 46,
};

export const WORLD = {
  cellSize: 90,
  viewDepth: 2400,
  fieldPalette: ['#7fae4c', '#a9bd4f', '#d9b95c', '#5f9e57', '#c98f4e', '#8fbf6a', '#e0c878', '#6aa84f'],
  riverWidth: 55,
  townEvery: 7,
};

export const MISSIONS = {
  ringCount: 6,
  ringSpacing: 520,
  ringRadius: 26,
  ringAltitude: 130,
  dropZoneRadius: 95,
  runwayLength: 640,
  runwayWidth: 46,
  levelTimeBonus: 20,
};

export const SCORE = {
  ring: 250,
  centreRing: 400,
  fuelRing: 100,
  dropBullseye: 600,
  dropNear: 300,
  landingSmooth: 500,
  landingFirm: 250,
  timeBonusPerSecond: 5,
};

export const STEP = 1 / 60;
export const BEST_KEY = 'sky-courier-best';
export const TITLE = 'Sky Courier: Ring Run';

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

export function wrapAngle(angle) {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

export function headingDegrees(heading) {
  const degrees = Math.round(((heading * 180) / Math.PI + 360) % 360);
  return degrees === 0 ? 360 : degrees;
}

export function compassPoint(heading) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round((((heading * 180) / Math.PI + 360) % 360) / 45) % 8;
  return points[index];
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function formatDistance(metres) {
  if (metres >= 1000) return `${(metres / 1000).toFixed(1)} km`;
  return `${Math.round(metres)} m`;
}

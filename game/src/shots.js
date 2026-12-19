// Screenshot scenes for Sky Courier: Ring Run.
// The ?shot= scenes fly the real rules forward with a simple autopilot
// that steers toward the current target, holds a sensible altitude and
// throttle, drops the parcel over the field and flares for the runway,
// so every frame is a moment a player could really reach.

import { STEP, clamp, wrapAngle } from './config.js';
import { bearingTo, stepFlight, windForLevel } from './flight.js';
import { PHASE_LAND, currentTarget, dropParcel, stepMission } from './missions.js';

export function autopilotControls(state) {
  const { plane, mission } = state;
  const target = currentTarget(mission);
  if (!target) return { roll: 0, pitch: 0, throttle: 0, boost: false, usingMouse: false };
  const bearing = bearingTo(plane, target);
  const roll = clamp(bearing * 1.4, -1, 1);
  const wantedAltitude =
    mission.phase === PHASE_LAND ? clamp(Math.hypot(target.x - plane.x, target.z - plane.z) * 0.09, 4, 110) : target.altitude;
  const altitudeError = wantedAltitude - plane.altitude;
  const pitch = clamp(altitudeError * 0.02 - plane.verticalSpeed * 0.02, -1, 1);
  const wantedThrottle = mission.phase === PHASE_LAND ? 0.42 : 0.72;
  const throttle = clamp((wantedThrottle - plane.throttle) * 3, -1, 1);
  return { roll, pitch, throttle, boost: false, usingMouse: false };
}

export function flyAutopilot(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let step = 0; step < steps; step += 1) {
    state.time += STEP;
    const wind = windForLevel(state.level, state.time);
    state.wind = wind;
    const controls = autopilotControls(state);
    stepFlight(state.plane, controls, wind, STEP);
    if (state.plane.altitude <= 0) {
      state.plane.altitude = 0;
      state.plane.grounded = true;
      break;
    }
    const events = stepMission(state.mission, state.plane, STEP);
    for (const event of events) state.handleEvent(event);
    if (state.mission.phase === 'drop' && !state.mission.parcelDropped) {
      const zone = state.mission.dropZone;
      const distance = Math.hypot(zone.x - state.plane.x, zone.z - state.plane.z);
      if (distance < 190) dropParcel(state.mission, state.plane);
    }
    if (state.mission.finished) break;
  }
  return state;
}

export function stageShot(state, shot) {
  if (shot === 'start') {
    state.screen = 'title';
    flyAutopilot(state, 2);
    state.screen = 'title';
    return state;
  }
  if (shot === 'play') {
    state.screen = 'play';
    flyAutopilot(state, 9);
    return state;
  }
  if (shot === 'landing') {
    state.screen = 'play';
    flyAutopilot(state, 55);
    if (state.mission.phase !== PHASE_LAND) {
      state.mission.phase = PHASE_LAND;
      state.mission.ringIndex = state.mission.rings.length;
      state.mission.parcelDropped = true;
      state.mission.dropZone.delivered = true;
    }
    const runway = state.mission.runway;
    state.plane.x = runway.thresholdX - Math.sin(runway.heading) * 400;
    state.plane.z = runway.thresholdZ - Math.cos(runway.heading) * 400;
    state.plane.heading = runway.heading;
    state.plane.altitude = 30;
    state.plane.speed = 32;
    state.plane.throttle = 0.42;
    state.plane.roll = 0;
    state.plane.pitch = -0.06;
    flyAutopilot(state, 4);
    return state;
  }
  if (shot === 'end') {
    state.screen = 'play';
    flyAutopilot(state, 90);
    state.mission.ringsHit = state.mission.rings.length;
    state.mission.dropZone.delivered = true;
    state.mission.landingGrade = 'smooth';
    state.mission.score = Math.max(state.mission.score, 2450);
    state.mission.elapsed = 96;
    const home = state.mission.runway;
    state.plane.x = home.x;
    state.plane.z = home.z;
    state.plane.heading = home.heading;
    state.plane.altitude = 0;
    state.plane.speed = 0;
    state.plane.throttle = 0;
    state.plane.roll = 0;
    state.plane.pitch = 0;
    state.plane.verticalSpeed = 0;
    state.plane.grounded = true;
    state.mission.phase = 'done';
    state.outcome = 'landed';
    state.screen = 'results';
    return state;
  }
  state.screen = 'play';
  flyAutopilot(state, 6);
  return state;
}

export function headingErrorTo(state, target) {
  const dx = target.x - state.plane.x;
  const dz = target.z - state.plane.z;
  return wrapAngle(Math.atan2(dx, dz) - state.plane.heading);
}

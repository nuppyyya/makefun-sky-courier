// The courier route of Sky Courier: Ring Run.
// Each level strings three jobs together: thread the glowing rings,
// drop the parcel over the marked field, then bring the plane home to
// the runway. Fuel rings keep the route honest and the clock keeps it
// brisk, so every sortie is a small set of decisions.

import { MISSIONS, SCORE } from './config.js';
import { buildRunway, isOverRunway } from './world.js';

export const PHASE_RINGS = 'rings';
export const PHASE_DROP = 'drop';
export const PHASE_LAND = 'land';
export const PHASE_DONE = 'done';

export const EVENT_RING = 'ring';
export const EVENT_FUEL_RING = 'fuel-ring';
export const EVENT_DROP = 'drop';
export const EVENT_PHASE = 'phase';

export function buildRoute(random, level) {
  const rings = [];
  let x = 0;
  let z = 420;
  let heading = 0;
  for (let index = 0; index < MISSIONS.ringCount; index += 1) {
    heading += random.nextRange(-0.5, 0.5);
    x += Math.sin(heading) * MISSIONS.ringSpacing;
    z += Math.cos(heading) * MISSIONS.ringSpacing;
    rings.push({
      x,
      z,
      altitude: MISSIONS.ringAltitude + random.nextRange(-34, 44),
      radius: MISSIONS.ringRadius - Math.min(6, level),
      heading,
      passed: false,
      fuel: index === 2,
    });
  }
  heading += random.nextRange(-0.4, 0.4);
  const dropZone = {
    x: x + Math.sin(heading) * 620,
    z: z + Math.cos(heading) * 620,
    radius: MISSIONS.dropZoneRadius,
    delivered: false,
  };
  heading += random.nextRange(-0.35, 0.35);
  const runway = buildRunway(
    dropZone.x + Math.sin(heading) * 980,
    dropZone.z + Math.cos(heading) * 980,
    heading,
  );
  return { rings, dropZone, runway };
}

export function createMission(random, level) {
  const route = buildRoute(random, level);
  return {
    level,
    phase: PHASE_RINGS,
    ringIndex: 0,
    rings: route.rings,
    dropZone: route.dropZone,
    runway: route.runway,
    parcel: null,
    parcelDropped: false,
    score: 0,
    ringsHit: 0,
    timeLeft: 150 + level * 12,
    elapsed: 0,
    message: 'Thread the glowing rings',
    messageTime: 4,
    finished: false,
    landingGrade: null,
  };
}

export function currentTarget(mission) {
  if (mission.phase === PHASE_RINGS) {
    const ring = mission.rings[mission.ringIndex];
    return ring ? { x: ring.x, z: ring.z, altitude: ring.altitude, label: `Ring ${mission.ringIndex + 1}` } : null;
  }
  if (mission.phase === PHASE_DROP) {
    return { x: mission.dropZone.x, z: mission.dropZone.z, altitude: 60, label: 'Drop zone' };
  }
  if (mission.phase === PHASE_LAND) {
    return { x: mission.runway.thresholdX, z: mission.runway.thresholdZ, altitude: 0, label: 'Runway' };
  }
  return null;
}

export function announce(mission, text, seconds = 3.2) {
  mission.message = text;
  mission.messageTime = seconds;
}

export function dropParcel(mission, plane) {
  if (mission.phase !== PHASE_DROP || mission.parcelDropped) return null;
  mission.parcelDropped = true;
  mission.parcel = {
    x: plane.x,
    z: plane.z,
    altitude: plane.altitude,
    vx: Math.sin(plane.heading) * plane.speed * 0.55,
    vz: Math.cos(plane.heading) * plane.speed * 0.55,
    vy: 0,
    landed: false,
  };
  return mission.parcel;
}

export function stepParcel(mission, dt) {
  const parcel = mission.parcel;
  if (!parcel || parcel.landed) return null;
  parcel.vy -= 22 * dt;
  parcel.x += parcel.vx * dt;
  parcel.z += parcel.vz * dt;
  parcel.altitude += parcel.vy * dt;
  parcel.vx *= 1 - 0.7 * dt;
  parcel.vz *= 1 - 0.7 * dt;
  if (parcel.altitude <= 0) {
    parcel.altitude = 0;
    parcel.landed = true;
    const miss = Math.hypot(parcel.x - mission.dropZone.x, parcel.z - mission.dropZone.z);
    if (miss <= mission.dropZone.radius * 0.35) {
      mission.score += SCORE.dropBullseye;
      mission.dropZone.delivered = true;
      return { kind: EVENT_DROP, grade: 'bullseye', miss };
    }
    if (miss <= mission.dropZone.radius) {
      mission.score += SCORE.dropNear;
      mission.dropZone.delivered = true;
      return { kind: EVENT_DROP, grade: 'delivered', miss };
    }
    return { kind: EVENT_DROP, grade: 'missed', miss };
  }
  return null;
}

export function stepMission(mission, plane, dt) {
  const events = [];
  mission.elapsed += dt;
  mission.timeLeft -= dt;
  if (mission.messageTime > 0) mission.messageTime -= dt;

  if (mission.phase === PHASE_RINGS) {
    const ring = mission.rings[mission.ringIndex];
    if (ring) {
      const before = plane.previousZ ?? plane.z;
      const crossed = (before - ring.z) * (plane.z - ring.z) <= 0 && Math.abs(plane.z - ring.z) < 90;
      const lateral = Math.hypot(plane.x - ring.x, plane.altitude - ring.altitude);
      const nearPlane = Math.abs(plane.z - ring.z) < 26;
      if ((crossed || nearPlane) && lateral <= ring.radius) {
        ring.passed = true;
        mission.ringsHit += 1;
        const centred = lateral <= ring.radius * 0.4;
        mission.score += ring.fuel ? SCORE.fuelRing : centred ? SCORE.centreRing : SCORE.ring;
        events.push({ kind: ring.fuel ? EVENT_FUEL_RING : EVENT_RING, centred, ring });
        mission.ringIndex += 1;
        if (mission.ringIndex >= mission.rings.length) {
          mission.phase = PHASE_DROP;
          announce(mission, 'Parcel run: drop over the marked field with Space');
          events.push({ kind: EVENT_PHASE, phase: PHASE_DROP });
        } else {
          announce(mission, ring.fuel ? 'Fuel ring: tank topped up' : centred ? 'Dead centre!' : 'Ring clear', 1.6);
        }
      } else if (plane.z > ring.z + 160 && !ring.passed) {
        ring.passed = true;
        mission.ringIndex += 1;
        announce(mission, 'Ring missed — keep flying', 1.8);
        if (mission.ringIndex >= mission.rings.length) {
          mission.phase = PHASE_DROP;
          announce(mission, 'Parcel run: drop over the marked field with Space');
          events.push({ kind: EVENT_PHASE, phase: PHASE_DROP });
        }
      }
    }
  }

  const parcelEvent = stepParcel(mission, dt);
  if (parcelEvent) {
    events.push(parcelEvent);
    mission.phase = PHASE_LAND;
    announce(
      mission,
      parcelEvent.grade === 'missed' ? 'Parcel lost in the fields — land anyway' : 'Delivered! Bring her home to the runway',
    );
    events.push({ kind: EVENT_PHASE, phase: PHASE_LAND });
  }

  plane.previousZ = plane.z;
  return events;
}

export function finishLanding(mission, touchdown) {
  mission.phase = PHASE_DONE;
  mission.finished = true;
  mission.landingGrade = touchdown.smooth ? 'smooth' : 'firm';
  mission.score += touchdown.smooth ? SCORE.landingSmooth : SCORE.landingFirm;
  mission.score += Math.max(0, Math.round(mission.timeLeft)) * SCORE.timeBonusPerSecond;
  return mission.score;
}

export function missionProgress(mission) {
  if (mission.phase === PHASE_RINGS) return mission.ringIndex / Math.max(1, mission.rings.length);
  if (mission.phase === PHASE_DROP) return 0.55;
  if (mission.phase === PHASE_LAND) return 0.8;
  return 1;
}

export function planeIsHome(mission, plane) {
  return mission.phase === PHASE_LAND && isOverRunway(plane, mission.runway);
}

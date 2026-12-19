// The flight model of Sky Courier: Ring Run.
// A forgiving arcade model with real consequences: throttle sets the
// target speed, banking turns the plane, pitching trades speed for
// climb, flying too slowly stalls, and the ground judges every landing.

import { DAMAGE, FUEL, PLANE, clamp, lerp, wrapAngle } from './config.js';

export const EVENT_STALL = 'stall';
export const EVENT_GROUND = 'ground';
export const EVENT_CRASH = 'crash';
export const EVENT_LANDED = 'landed';

export function createAircraft() {
  return {
    x: 0,
    z: 0,
    altitude: PLANE.startAltitude,
    heading: 0,
    speed: 38,
    throttle: PLANE.cruiseThrottle,
    pitch: 0,
    roll: 0,
    verticalSpeed: 0,
    fuel: FUEL.capacity,
    damage: 0,
    propeller: 0,
    grounded: false,
    stalled: false,
    bounce: 0,
  };
}

export function resetAircraft(plane) {
  Object.assign(plane, createAircraft());
  return plane;
}

export function airspeedKnots(plane) {
  return Math.round(plane.speed * 1.944);
}

export function altitudeFeet(plane) {
  return Math.round(plane.altitude * 3.281);
}

export function stepFlight(plane, controls, wind, dt) {
  const events = [];
  if (plane.grounded) {
    plane.speed = Math.max(0, plane.speed - 18 * dt);
    plane.propeller += plane.speed * dt * 0.6;
    return events;
  }

  plane.throttle = clamp(plane.throttle + controls.throttle * PLANE.throttleRate * dt, 0, 1);
  const boost = controls.boost && plane.fuel > 0 ? PLANE.boostMultiplier : 1;
  const targetSpeed = plane.fuel > 0 ? plane.throttle * PLANE.maxSpeed * boost : 0;
  const speedRate = targetSpeed > plane.speed ? 7 : 11;
  plane.speed += clamp(targetSpeed - plane.speed, -speedRate * dt, speedRate * dt);

  const targetRoll = controls.roll * PLANE.maxRoll;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.pow(0.0015, dt));
  const targetPitch = controls.pitch * PLANE.maxPitch;
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.pow(0.002, dt));

  const speedFactor = clamp(plane.speed / PLANE.maxSpeed, 0.25, 1);
  plane.heading = wrapAngle(plane.heading + plane.roll * PLANE.turnRate * speedFactor * dt);

  plane.stalled = plane.speed < PLANE.stallSpeed;
  let climb = plane.pitch * PLANE.climbRate * speedFactor;
  if (plane.stalled) {
    climb -= PLANE.sinkRate * (1 - plane.speed / PLANE.stallSpeed);
    events.push(EVENT_STALL);
  }
  plane.verticalSpeed = lerp(plane.verticalSpeed, climb, 1 - Math.pow(0.01, dt));
  plane.altitude += plane.verticalSpeed * dt;
  plane.speed = clamp(plane.speed - plane.pitch * 6.5 * dt, 0, PLANE.maxSpeed * PLANE.boostMultiplier);

  if (plane.altitude > PLANE.ceiling) {
    plane.altitude = PLANE.ceiling;
    plane.verticalSpeed = Math.min(plane.verticalSpeed, 0);
  }

  const forwardX = Math.sin(plane.heading);
  const forwardZ = Math.cos(plane.heading);
  plane.x += (forwardX * plane.speed + wind.x) * dt;
  plane.z += (forwardZ * plane.speed + wind.z) * dt;
  plane.propeller += (4 + plane.throttle * 26) * dt;

  const burn = FUEL.idleBurn + plane.throttle * FUEL.burnPerSecond * (controls.boost ? 1.7 : 1);
  plane.fuel = clamp(plane.fuel - burn * dt, 0, FUEL.capacity);
  return events;
}

export function judgeTouchdown(plane, onRunway) {
  const sink = -plane.verticalSpeed;
  const gentle = sink <= DAMAGE.safeSink && plane.speed <= DAMAGE.safeSpeed && Math.abs(plane.roll) < 0.3;
  if (onRunway && gentle) return { kind: EVENT_LANDED, damage: 0, smooth: sink <= 2.2 };
  if (onRunway) return { kind: EVENT_LANDED, damage: DAMAGE.hardLanding, smooth: false };
  if (sink > 9 || plane.speed > 58) return { kind: EVENT_CRASH, damage: DAMAGE.max, smooth: false };
  return { kind: EVENT_GROUND, damage: DAMAGE.groundScrape + Math.round(sink * 2), smooth: false };
}

export function applyDamage(plane, amount) {
  plane.damage = clamp(plane.damage + amount, 0, DAMAGE.max);
  plane.bounce = 1;
  return plane.damage >= DAMAGE.max;
}

export function refillFuel(plane, amount = FUEL.ringRefill) {
  const before = plane.fuel;
  plane.fuel = clamp(plane.fuel + amount, 0, FUEL.capacity);
  return plane.fuel - before;
}

export function windForLevel(level, time) {
  const strength = 1.5 + level * 1.4;
  return {
    x: Math.sin(time * 0.05 + level) * strength,
    z: Math.cos(time * 0.037 + level * 2) * strength * 0.4,
    strength,
  };
}

export function distanceTo(plane, target) {
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  return Math.hypot(dx, dz);
}

export function bearingTo(plane, target) {
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  return wrapAngle(Math.atan2(dx, dz) - plane.heading);
}

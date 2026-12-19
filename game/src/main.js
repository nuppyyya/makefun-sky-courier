// Sky Courier: Ring Run — boot, game loop and screen flow.
// The loop advances the flight model and the courier route in fixed
// steps, the renderer paints the chase view, and the HUD draws the
// lit instruments. Title, pause and results screens wrap the flying.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { ACTION_CONFIRM, ACTION_DROP, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { applyDamage, createAircraft, judgeTouchdown, refillFuel, resetAircraft, stepFlight, windForLevel } from './flight.js';
import { EVENT_DROP, EVENT_FUEL_RING, EVENT_PHASE, EVENT_RING, createMission, dropParcel, finishLanding, stepMission } from './missions.js';
import { cloudField, isOverRunway, stepClouds, terrainHeight } from './world.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { drawHud, drawPauseScreen, drawResultsScreen, drawTitleScreen } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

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
    // Storage can be off; the best score then lasts this visit only.
  }
}

function createState(level = 1) {
  const random = createRandom(seed + level * 7919);
  const state = {
    plane: createAircraft(),
    mission: createMission(random, level),
    clouds: cloudField(),
    level,
    time: 0,
    wind: windForLevel(level, 0),
    screen: 'title',
    outcome: null,
    best: readBest(),
    stallBeep: 0,
    handleEvent: null,
  };
  state.handleEvent = (event) => handleMissionEvent(state, event);
  return state;
}

let state = createState(1);

function announceStatus(text) {
  if (status) status.textContent = text;
}

function handleMissionEvent(current, event) {
  if (event.kind === EVENT_RING) {
    audio.ringChime(event.centred);
    announceStatus(event.centred ? 'Ring dead centre' : 'Ring clear');
  }
  if (event.kind === EVENT_FUEL_RING) {
    refillFuel(current.plane);
    audio.fuelChime();
    announceStatus('Fuel ring: tank topped up');
  }
  if (event.kind === EVENT_DROP) {
    if (event.grade === 'missed') {
      announceStatus('Parcel missed the field');
    } else {
      audio.deliveryFanfare();
      announceStatus('Parcel delivered');
    }
  }
  if (event.kind === EVENT_PHASE) {
    announceStatus(event.phase === 'drop' ? 'Parcel run: drop over the marked field' : 'Bring her home to the runway');
  }
}

function endFlight(outcome) {
  state.outcome = outcome;
  state.screen = 'results';
  if (state.mission.score > state.best) {
    state.best = state.mission.score;
    saveBest(state.best);
  }
  announceStatus(outcome === 'landed' ? 'Route complete' : 'Flight over');
}

function touchGround() {
  const plane = state.plane;
  const mission = state.mission;
  const onRunway = isOverRunway(plane, mission.runway);
  const touchdown = judgeTouchdown(plane, onRunway);
  if (touchdown.kind === 'landed' && mission.phase === 'land') {
    plane.grounded = true;
    plane.altitude = 0;
    finishLanding(mission, touchdown);
    audio.landingThump(touchdown.smooth);
    endFlight('landed');
    return;
  }
  if (touchdown.kind === 'crash') {
    plane.grounded = true;
    plane.altitude = 0;
    applyDamage(plane, touchdown.damage);
    audio.crashCrunch();
    endFlight('crashed');
    return;
  }
  const destroyed = applyDamage(plane, touchdown.damage);
  audio.landingThump(false);
  if (destroyed) {
    plane.grounded = true;
    plane.altitude = 0;
    endFlight('crashed');
    return;
  }
  plane.altitude = 3;
  plane.verticalSpeed = 2.5;
  plane.speed = Math.max(plane.speed, 24);
  mission.message = onRunway ? 'Too early — finish the route first' : 'Ground scrape! Climb away';
  mission.messageTime = 2.4;
}

function stepGame(dt) {
  state.time += dt;
  state.wind = windForLevel(state.level, state.time);
  const controls = input.readControls();
  const events = stepFlight(state.plane, controls, state.wind, dt);
  if (events.includes('stall')) {
    state.stallBeep -= dt;
    if (state.stallBeep <= 0) {
      audio.stallWarning();
      state.stallBeep = 0.9;
    }
  }
  stepClouds(state.clouds, state.plane, dt);
  const missionEvents = stepMission(state.mission, state.plane, dt);
  for (const event of missionEvents) state.handleEvent(event);

  const ground = terrainHeight(state.plane.x, state.plane.z) * 0.55;
  if (state.plane.altitude <= ground && !state.plane.grounded) touchGround();
  if (state.plane.bounce > 0) state.plane.bounce = Math.max(0, state.plane.bounce - dt * 2);

  if (state.mission.timeLeft <= 0 && state.screen === 'play') endFlight('time');
  if (state.plane.damage >= 100 && state.screen === 'play') endFlight('crashed');
  audio.setEngine(state.plane.throttle, state.plane.speed, state.screen === 'play');
}

function startRoute(level) {
  const best = state.best;
  state = createState(level);
  state.best = best;
  state.screen = 'play';
  audio.ensureContext();
  announceStatus('Take off: thread the glowing rings');
}

function handleScreenInput() {
  if (state.screen === 'title') {
    if (input.takeAction(ACTION_CONFIRM)) startRoute(1);
    return;
  }
  if (state.screen === 'results') {
    if (input.takeAction(ACTION_CONFIRM)) startRoute(state.outcome === 'landed' ? state.level + 1 : state.level);
    return;
  }
  if (input.takeAction(ACTION_PAUSE)) {
    state.screen = state.screen === 'paused' ? 'play' : 'paused';
    return;
  }
  if (state.screen === 'play') {
    if (input.takeAction(ACTION_DROP)) {
      const parcel = dropParcel(state.mission, state.plane);
      if (parcel) audio.parcelWhistle();
    }
    if (input.takeAction(ACTION_RESTART)) startRoute(state.level);
  }
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM') audio.setMuted(true);
});

function draw() {
  renderer.drawScene(state);
  if (state.screen === 'play' || state.screen === 'paused') drawHud(renderer.ctx, state);
  if (state.screen === 'title') drawTitleScreen(renderer.ctx, state.best);
  if (state.screen === 'paused') drawPauseScreen(renderer.ctx);
  if (state.screen === 'results') {
    drawHud(renderer.ctx, state);
    drawResultsScreen(renderer.ctx, state, state.outcome ?? 'crashed');
  }
}

if (shot) {
  stageShot(state, shot);
  draw();
  draw();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleScreenInput();
    if (state.screen === 'play') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepGame(STEP);
        accumulator -= STEP;
        if (state.screen !== 'play') break;
      }
    } else if (state.screen === 'title') {
      state.time += elapsed;
      state.plane.propeller += elapsed * 6;
      stepClouds(state.clouds, state.plane, elapsed);
    }
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}

// Instruments and screens for Sky Courier: Ring Run.
// The HUD is drawn as lit glass panels over the chase view: altitude,
// speed and heading readouts, a compass tape, an artificial horizon,
// throttle and fuel gauges, and a mission card that always names the
// next job. Title, pause and results screens live here too.

import { FUEL, VIEW, compassPoint, formatClock, formatDistance, headingDegrees } from './config.js';
import { airspeedKnots, altitudeFeet, bearingTo, distanceTo } from './flight.js';
import { currentTarget, missionProgress } from './missions.js';

const PANEL = 'rgba(8,18,28,0.78)';
const PANEL_EDGE = 'rgba(120,200,255,0.5)';
const INK = '#eaf6ff';
const ACCENT = '#ffd23f';
const CYAN = '#6fe3ff';

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
}

function readout(ctx, x, y, label, value, colour = INK) {
  ctx.textAlign = 'left';
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = 'bold 24px monospace';
  ctx.fillText(value, x, y + 26);
}

export function drawCompassTape(ctx, plane) {
  const x = VIEW.width / 2 - 170;
  const y = 14;
  panel(ctx, x, y, 340, 52);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 6, 324, 40);
  ctx.clip();
  const heading = headingDegrees(plane.heading);
  ctx.textAlign = 'center';
  for (let offset = -60; offset <= 60; offset += 10) {
    const mark = ((heading + offset) % 360 + 360) % 360;
    const markX = VIEW.width / 2 + offset * 2.6;
    ctx.strokeStyle = CYAN;
    ctx.beginPath();
    ctx.moveTo(markX, y + 34);
    ctx.lineTo(markX, y + 42);
    ctx.stroke();
    if (mark % 30 < 10) {
      const snapped = mark - (mark % 30);
      ctx.fillStyle = INK;
      ctx.font = 'bold 13px sans-serif';
      const label = snapped === 0 ? 'N' : snapped === 90 ? 'E' : snapped === 180 ? 'S' : snapped === 270 ? 'W' : String(snapped);
      ctx.fillText(label, markX, y + 28);
    }
  }
  ctx.restore();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 7, y + 48);
  ctx.lineTo(VIEW.width / 2 + 7, y + 48);
  ctx.lineTo(VIEW.width / 2, y + 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(heading).padStart(3, '0')} ${compassPoint(plane.heading)}`, VIEW.width / 2, y + 62);
}

export function drawArtificialHorizon(ctx, plane, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(-plane.roll);
  const pitchOffset = plane.pitch * size * 0.7;
  ctx.fillStyle = '#3d7ea6';
  ctx.fillRect(-size, -size + pitchOffset, size * 2, size);
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(-size, pitchOffset, size * 2, size);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-size, pitchOffset);
  ctx.lineTo(size, pitchOffset);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.22, y + size / 2);
  ctx.lineTo(x + size * 0.42, y + size / 2);
  ctx.moveTo(x + size * 0.58, y + size / 2);
  ctx.lineTo(x + size * 0.78, y + size / 2);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGauge(ctx, x, y, width, label, fraction, colour, warning) {
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y + 5, width, 12);
  ctx.fillStyle = warning ? '#ff5d5d' : colour;
  ctx.fillRect(x, y + 5, width * Math.max(0, Math.min(1, fraction)), 12);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.strokeRect(x, y + 5, width, 12);
}

export function drawTargetArrow(ctx, plane, mission) {
  const target = currentTarget(mission);
  if (!target) return;
  const bearing = bearingTo(plane, target);
  const distance = distanceTo(plane, target);
  const centreX = VIEW.width / 2;
  const centreY = VIEW.height - 86;
  panel(ctx, centreX - 110, centreY - 30, 220, 58);
  ctx.save();
  ctx.translate(centreX - 62, centreY);
  ctx.rotate(bearing);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 4);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(target.label.toUpperCase(), centreX - 38, centreY - 2);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(formatDistance(distance), centreX - 38, centreY + 17);
}

export function drawMissionCard(ctx, mission, level) {
  const x = VIEW.width - 268;
  const y = 84;
  panel(ctx, x, y, 252, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`LEVEL ${level} · COURIER ROUTE`, x + 14, y + 24);
  ctx.fillStyle = INK;
  ctx.font = '14px sans-serif';
  const phaseText =
    mission.phase === 'rings'
      ? `Rings ${mission.ringsHit} / ${mission.rings.length}`
      : mission.phase === 'drop'
        ? 'Drop the parcel (Space)'
        : mission.phase === 'land'
          ? 'Land on the home runway'
          : 'Route complete';
  ctx.fillText(phaseText, x + 14, y + 48);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 14, y + 58, 224, 8);
  ctx.fillStyle = '#3ddc84';
  ctx.fillRect(x + 14, y + 58, 224 * missionProgress(mission), 8);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`TIME ${formatClock(mission.timeLeft)}`, x + 14, y + 90);
  ctx.fillStyle = INK;
  ctx.fillText(`SCORE ${mission.score}`, x + 128, y + 90);
}

export function drawHud(ctx, state) {
  const { plane, mission, level, wind } = state;
  drawCompassTape(ctx, plane);

  panel(ctx, 16, 14, 150, 58);
  readout(ctx, 28, 36, 'ALTITUDE FT', String(altitudeFeet(plane)));
  panel(ctx, 176, 14, 150, 58);
  readout(ctx, 188, 36, 'SPEED KT', String(airspeedKnots(plane)));
  panel(ctx, VIEW.width - 166, 14, 150, 58);
  readout(ctx, VIEW.width - 154, 36, 'WIND', `${Math.round(wind.strength * 2)} KT`);

  panel(ctx, 16, VIEW.height - 196, 190, 180);
  drawArtificialHorizon(ctx, plane, 38, VIEW.height - 182, 96);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ATTITUDE', 38, VIEW.height - 74);
  drawGauge(ctx, 146, VIEW.height - 172, 48, 'THR', plane.throttle, ACCENT, false);
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, 146, VIEW.height - 140);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('V/S', 146, VIEW.height - 112);
  ctx.fillStyle = plane.verticalSpeed < -3 ? '#ffb35c' : INK;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 196)}`, 146, VIEW.height - 96);

  panel(ctx, VIEW.width - 206, VIEW.height - 196, 190, 180);
  drawGauge(ctx, VIEW.width - 188, VIEW.height - 172, 154, 'FUEL', plane.fuel / FUEL.capacity, '#3ddc84', plane.fuel < FUEL.lowWarning);
  drawGauge(ctx, VIEW.width - 188, VIEW.height - 128, 154, 'DAMAGE', plane.damage / 100, '#ffb35c', plane.damage > 60);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('PARCEL', VIEW.width - 188, VIEW.height - 84);
  ctx.fillStyle = mission.parcelDropped ? '#ffb35c' : INK;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(mission.parcelDropped ? (mission.dropZone.delivered ? 'DELIVERED' : 'DROPPED') : 'ON BOARD', VIEW.width - 188, VIEW.height - 64);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('SCORE', VIEW.width - 188, VIEW.height - 42);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 17px monospace';
  ctx.fillText(String(mission.score), VIEW.width - 140, VIEW.height - 42);

  drawMissionCard(ctx, mission, level);
  drawTargetArrow(ctx, plane, mission);

  if (mission.messageTime > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,18,28,0.72)';
    const width = Math.max(320, mission.message.length * 11);
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - width / 2, 92, width, 42, 10);
    ctx.fill();
    ctx.fillStyle = ACCENT;
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(mission.message, VIEW.width / 2, 120);
  }

  if (plane.stalled) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d5d';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('STALL — PUSH NOSE DOWN, ADD THROTTLE', VIEW.width / 2, 170);
  } else if (plane.fuel < FUEL.lowWarning) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb35c';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('LOW FUEL — FIND THE GREEN FUEL RING', VIEW.width / 2, 170);
  }
}

function centredLines(ctx, lines, startY, gap = 30) {
  ctx.textAlign = 'center';
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, startY + index * gap);
  });
}

export function drawTitleScreen(ctx, best) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(6,20,36,0.55)');
  shade.addColorStop(1, 'rgba(6,20,36,0.82)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('SKY COURIER', VIEW.width / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('R I N G   R U N', VIEW.width / 2, 196);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#cfe9f7';
  centredLines(
    ctx,
    [
      'Fly the valley courier route: thread the rings, drop the parcel,',
      'then land gently on the home runway. Watch fuel, damage and wind.',
      '',
      'Arrows / WASD — pitch and roll      Shift / Ctrl — throttle',
      'Mouse — steer, hold button to boost      Space — drop parcel',
      'P — pause      R — restart route      M — mute',
    ],
    252,
    28,
  );
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO TAKE OFF', VIEW.width / 2, 486);
  if (best > 0) {
    ctx.fillStyle = CYAN;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`BEST ROUTE SCORE ${best}`, VIEW.width / 2, 530);
  }
}

export function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(6,20,36,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.fillStyle = INK;
  ctx.font = '17px sans-serif';
  ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 30);
}

export function drawResultsScreen(ctx, state, outcome) {
  const { mission, plane, level } = state;
  ctx.fillStyle = 'rgba(6,20,36,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = outcome === 'landed' ? '#3ddc84' : '#ff5d5d';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText(outcome === 'landed' ? 'ROUTE COMPLETE' : outcome === 'time' ? 'OUT OF TIME' : 'FLIGHT OVER', VIEW.width / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = '18px sans-serif';
  const landingLine =
    outcome === 'landed'
      ? `Landing: ${mission.landingGrade === 'smooth' ? 'butter-smooth' : 'firm but home'}`
      : outcome === 'time'
        ? 'The valley clock beat the courier today'
        : 'The little courier needs repairs';
  centredLines(
    ctx,
    [
      `Level ${level} · Rings ${mission.ringsHit} / ${mission.rings.length} · Parcel ${mission.dropZone.delivered ? 'delivered' : 'not delivered'}`,
      landingLine,
      `Fuel left ${Math.round(plane.fuel)}% · Damage ${Math.round(plane.damage)}% · Time ${formatClock(mission.elapsed)}`,
    ],
    220,
    32,
  );
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`SCORE ${mission.score}`, VIEW.width / 2, 360);
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(outcome === 'landed' ? 'SPACE — FLY THE NEXT LEVEL' : 'SPACE — TRY THE ROUTE AGAIN', VIEW.width / 2, 430);
}

// The chase-view renderer of Sky Courier: Ring Run.
// A pinhole camera rides behind the courier plane and projects the
// patchwork valley, river, towns, rings and runway onto the canvas.
// The aircraft itself is drawn as a built-up vector model: banked
// wings, spinning propeller, lit canopy and a shadow on the fields.

import { VIEW, clamp } from './config.js';
import { CELL_FOREST, CELL_TOWN, describeCell, housesInCell, terrainHeight, treesInCell } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function cameraFor(plane) {
    return {
      x: plane.x - Math.sin(plane.heading) * VIEW.cameraBack,
      z: plane.z - Math.cos(plane.heading) * VIEW.cameraBack,
      altitude: plane.altitude + VIEW.cameraHeight,
      heading: plane.heading,
      horizonY: VIEW.height * VIEW.horizonRatio + plane.pitch * 240,
    };
  }

  function project(camera, x, z, altitude = 0) {
    const dx = x - camera.x;
    const dz = z - camera.z;
    const forward = dx * Math.sin(camera.heading) + dz * Math.cos(camera.heading);
    if (forward < 6) return null;
    const right = dx * Math.cos(camera.heading) - dz * Math.sin(camera.heading);
    return {
      x: VIEW.width / 2 + (right / forward) * VIEW.focal,
      y: camera.horizonY - ((altitude - camera.altitude) / forward) * VIEW.focal,
      forward,
      scale: VIEW.focal / forward,
    };
  }

  function drawSky(camera, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, camera.horizonY + 40);
    gradient.addColorStop(0, '#2f6fb8');
    gradient.addColorStop(0.55, '#6fb3e8');
    gradient.addColorStop(1, '#cfe9f7');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, camera.horizonY + 2);
    const sunX = VIEW.width * 0.79;
    const sunY = VIEW.height * 0.14;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255,244,190,0.95)');
    glow.addColorStop(0.25, 'rgba(255,230,150,0.55)');
    glow.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
    drawMountainRidge(camera, time);
  }

  function drawMountainRidge(camera, time) {
    ctx.fillStyle = '#7d9cc4';
    ctx.beginPath();
    ctx.moveTo(0, camera.horizonY + 2);
    for (let x = 0; x <= VIEW.width; x += 32) {
      const ridge = Math.sin(x * 0.004 + camera.heading * 2.2) * 26 + Math.sin(x * 0.011 + 4) * 14;
      ctx.lineTo(x, camera.horizonY - 44 - ridge);
    }
    ctx.lineTo(VIEW.width, camera.horizonY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#93b4d4';
    ctx.beginPath();
    ctx.moveTo(0, camera.horizonY + 2);
    for (let x = 0; x <= VIEW.width; x += 40) {
      const ridge = Math.sin(x * 0.006 + camera.heading * 3.1 + 2) * 16;
      ctx.lineTo(x, camera.horizonY - 18 - ridge);
    }
    ctx.lineTo(VIEW.width, camera.horizonY + 2);
    ctx.closePath();
    ctx.fill();
    void time;
  }

  function drawClouds(camera, clouds) {
    for (const cloud of clouds) {
      const point = project(camera, cloud.x, cloud.z, cloud.altitude);
      if (!point || point.forward > 3200) continue;
      const width = cloud.scale * point.scale;
      if (width < 8) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (let puff = -1; puff <= 1; puff += 1) {
        ctx.beginPath();
        ctx.ellipse(point.x + puff * width * 0.32, point.y + Math.abs(puff) * width * 0.05, width * 0.36, width * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(210,230,245,0.7)';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y + width * 0.09, width * 0.5, width * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function cellPolygon(camera, cell) {
    const size = 90;
    const x0 = cell.cellX * size;
    const z0 = cell.cellZ * size;
    const height = cell.height * 0.55;
    const corners = [
      project(camera, x0, z0, height),
      project(camera, x0 + size, z0, height),
      project(camera, x0 + size, z0 + size, height),
      project(camera, x0, z0 + size, height),
    ];
    if (corners.some((corner) => corner === null)) return null;
    return corners;
  }

  function shadeColour(hex, factor) {
    const value = parseInt(hex.slice(1), 16);
    const r = clamp(Math.round(((value >> 16) & 255) * factor), 0, 255);
    const g = clamp(Math.round(((value >> 8) & 255) * factor), 0, 255);
    const b = clamp(Math.round((value & 255) * factor), 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  function drawTerrain(camera, plane) {
    const cells = [];
    const centreCellX = Math.floor(plane.x / 90);
    const centreCellZ = Math.floor(plane.z / 90);
    for (let dz = -3; dz <= 30; dz += 1) {
      for (let dx = -16; dx <= 16; dx += 1) {
        const cell = describeCell(centreCellX + dx, centreCellZ + dz);
        const corners = cellPolygon(camera, cell);
        if (!corners) continue;
        const distance = corners.reduce((sum, corner) => sum + corner.forward, 0) / 4;
        cells.push({ cell, corners, distance });
      }
    }
    cells.sort((a, b) => b.distance - a.distance);
    ctx.fillStyle = '#79a855';
    ctx.fillRect(0, camera.horizonY, VIEW.width, VIEW.height - camera.horizonY);
    for (const entry of cells) {
      const fog = clamp(1 - entry.distance / 3400, 0.45, 1);
      ctx.fillStyle = shadeColour(entry.cell.colour, fog);
      ctx.beginPath();
      ctx.moveTo(entry.corners[0].x, entry.corners[0].y);
      for (let index = 1; index < 4; index += 1) ctx.lineTo(entry.corners[index].x, entry.corners[index].y);
      ctx.closePath();
      ctx.fill();
      if (entry.distance < 900) {
        ctx.strokeStyle = 'rgba(60,90,40,0.18)';
        ctx.stroke();
      }
    }
    for (const entry of cells) {
      if (entry.distance > 1500) continue;
      if (entry.cell.kind === CELL_TOWN) drawHouses(camera, entry.cell);
      if (entry.cell.kind === CELL_FOREST) drawTrees(camera, entry.cell);
    }
  }

  function drawHouses(camera, cell) {
    const baseX = (cell.cellX + 0.5) * 90;
    const baseZ = (cell.cellZ + 0.5) * 90;
    for (const house of housesInCell(cell)) {
      const point = project(camera, baseX + house.offsetX, baseZ + house.offsetZ, 0);
      if (!point) continue;
      const width = house.width * point.scale;
      const height = house.height * point.scale;
      if (width < 2) continue;
      ctx.fillStyle = '#e8ddc8';
      ctx.fillRect(point.x - width / 2, point.y - height, width, height);
      ctx.fillStyle = house.roof;
      ctx.beginPath();
      ctx.moveTo(point.x - width * 0.62, point.y - height);
      ctx.lineTo(point.x, point.y - height * 1.55);
      ctx.lineTo(point.x + width * 0.62, point.y - height);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTrees(camera, cell) {
    const baseX = (cell.cellX + 0.5) * 90;
    const baseZ = (cell.cellZ + 0.5) * 90;
    for (const tree of treesInCell(cell)) {
      const point = project(camera, baseX + tree.offsetX, baseZ + tree.offsetZ, 0);
      if (!point) continue;
      const height = tree.height * point.scale;
      if (height < 2) continue;
      ctx.fillStyle = '#2f6b33';
      ctx.beginPath();
      ctx.moveTo(point.x - height * 0.32, point.y);
      ctx.lineTo(point.x, point.y - height);
      ctx.lineTo(point.x + height * 0.32, point.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRing(camera, ring, isNext, time) {
    const point = project(camera, ring.x, ring.z, ring.altitude);
    if (!point || point.forward > 2600) return;
    const radius = ring.radius * point.scale;
    if (radius < 3) return;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.05 : 1;
    const colour = ring.fuel ? '#3ddc84' : '#ffd23f';
    ctx.save();
    ctx.shadowColor = colour;
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, radius * 0.1);
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * pulse, radius * 0.94 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, radius * 0.035);
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * 0.88 * pulse, radius * 0.82 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = colour;
      ctx.font = `bold ${Math.max(11, radius * 0.32)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ring.fuel ? 'FUEL' : 'RING', point.x, point.y - radius - 8);
    }
  }

  function drawDropZone(camera, zone, time) {
    const centre = project(camera, zone.x, zone.z, 0);
    if (!centre || centre.forward > 2600) return;
    const radius = zone.radius * centre.scale;
    ctx.save();
    ctx.strokeStyle = '#ff5d8f';
    ctx.lineWidth = Math.max(2, radius * 0.05);
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, radius, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,93,143,0.55)';
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, radius * (0.55 + Math.sin(time * 3) * 0.05), radius * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff5d8f';
    ctx.fillRect(centre.x - 1, centre.y - radius * 0.7, 2, radius * 0.7);
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y - radius * 0.7);
    ctx.lineTo(centre.x + radius * 0.32, centre.y - radius * 0.58);
    ctx.lineTo(centre.x, centre.y - radius * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRunway(camera, runway) {
    const sin = Math.sin(runway.heading);
    const cos = Math.cos(runway.heading);
    const halfLength = runway.length / 2;
    const halfWidth = runway.width / 2;
    const corners = [
      project(camera, runway.x - sin * halfLength - cos * halfWidth, runway.z - cos * halfLength + sin * halfWidth, 0),
      project(camera, runway.x - sin * halfLength + cos * halfWidth, runway.z - cos * halfLength - sin * halfWidth, 0),
      project(camera, runway.x + sin * halfLength + cos * halfWidth, runway.z + cos * halfLength - sin * halfWidth, 0),
      project(camera, runway.x + sin * halfLength - cos * halfWidth, runway.z + cos * halfLength + sin * halfWidth, 0),
    ];
    if (corners.some((corner) => corner === null)) return;
    ctx.fillStyle = '#3c4048';
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let index = 1; index < 4; index += 1) ctx.lineTo(corners[index].x, corners[index].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let dash = -5; dash <= 5; dash += 1) {
      const along = dash * runway.length * 0.08;
      const point = project(camera, runway.x + sin * along, runway.z + cos * along, 0);
      if (!point) continue;
      const size = Math.max(1.5, 14 * point.scale);
      ctx.fillRect(point.x - size * 0.16, point.y - size * 0.5, size * 0.32, size);
    }
    ctx.fillStyle = '#ffd23f';
    for (let light = -4; light <= 4; light += 1) {
      const along = light * runway.length * 0.11;
      for (const side of [-1, 1]) {
        const point = project(camera, runway.x + sin * along + cos * halfWidth * side, runway.z + cos * along - sin * halfWidth * side, 0);
        if (!point) continue;
        ctx.beginPath();
        ctx.arc(point.x, point.y, Math.max(1.4, 2.4 * point.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const label = project(camera, runway.thresholdX, runway.thresholdZ, 0);
    if (label && label.forward < 1600) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.min(24, Math.max(11, 13 * label.scale))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('HOME FIELD', label.x, label.y - Math.max(8, 9 * label.scale));
    }
  }

  function drawParcel(camera, parcel) {
    if (!parcel) return;
    const point = project(camera, parcel.x, parcel.z, parcel.altitude);
    if (!point) return;
    const size = Math.max(3, 7 * point.scale);
    ctx.fillStyle = '#c98f4e';
    ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size * 0.8);
    ctx.strokeStyle = '#7d5a2e';
    ctx.strokeRect(point.x - size / 2, point.y - size / 2, size, size * 0.8);
    if (!parcel.landed) {
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y - size, size * 0.9, size * 0.4, 0, Math.PI, 0);
      ctx.fill();
    }
  }

  function drawPlaneShadow(camera, plane) {
    const ground = terrainHeight(plane.x, plane.z);
    const point = project(camera, plane.x, plane.z, ground);
    if (!point) return;
    const size = clamp(90 * point.scale * (1 - plane.altitude / 500), 8, 90);
    ctx.fillStyle = 'rgba(20,40,20,0.3)';
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, size, size * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAircraft(plane, carryingParcel, time) {
    const centreX = VIEW.width / 2;
    const centreY = VIEW.height * 0.64 - plane.pitch * 90 + Math.sin(time * 2.1) * 2 + plane.bounce * 6;
    ctx.save();
    ctx.translate(centreX, centreY);
    ctx.rotate(plane.roll * 0.72);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 62, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,60,60,0.55)';
    ctx.lineWidth = 5;
    for (let blade = 0; blade < 3; blade += 1) {
      const angle = plane.propeller * 4 + (blade * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(Math.cos(angle) * 54, -6 + Math.sin(angle) * 52);
      ctx.stroke();
    }

    const wingGradient = ctx.createLinearGradient(-190, 0, 190, 0);
    wingGradient.addColorStop(0, '#e4572e');
    wingGradient.addColorStop(0.5, '#f7f3e3');
    wingGradient.addColorStop(1, '#e4572e');
    ctx.fillStyle = wingGradient;
    ctx.beginPath();
    ctx.moveTo(-196, 8);
    ctx.lineTo(-40, -12);
    ctx.lineTo(40, -12);
    ctx.lineTo(196, 8);
    ctx.lineTo(186, 26);
    ctx.lineTo(-186, 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8c3b1d';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f7f3e3';
    ctx.beginPath();
    ctx.ellipse(0, 6, 34, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8c3b1d';
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(-34, 18, 68, 10);

    const canopy = ctx.createLinearGradient(0, -34, 0, 6);
    canopy.addColorStop(0, '#bfe9ff');
    canopy.addColorStop(1, '#3d7ea6');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.ellipse(0, -16, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-7, -24, 6, 10, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(-52, 44);
    ctx.lineTo(0, 34);
    ctx.lineTo(52, 44);
    ctx.lineTo(46, 56);
    ctx.lineTo(-46, 56);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(10, 58);
    ctx.lineTo(-10, 58);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#333333';
    ctx.beginPath();
    ctx.arc(0, -6, 9, 0, Math.PI * 2);
    ctx.fill();

    if (carryingParcel) {
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(-13, 34, 26, 18);
      ctx.strokeStyle = '#7d5a2e';
      ctx.strokeRect(-13, 34, 26, 18);
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.lineTo(0, 52);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(-196, 14, 5, 0, Math.PI * 2);
    ctx.arc(196, 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawScene(state) {
    const { plane, mission, clouds, time } = state;
    const camera = cameraFor(plane);
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.rotate(-plane.roll * 0.18);
    ctx.translate(-VIEW.width / 2, -VIEW.height / 2);
    drawSky(camera, time);
    drawTerrain(camera, plane);
    drawClouds(camera, clouds);
    drawRunway(camera, mission.runway);
    if (mission.phase !== 'done') drawDropZone(camera, mission.dropZone, time);
    const rings = [...mission.rings].sort((a, b) => {
      const da = Math.hypot(a.x - plane.x, a.z - plane.z);
      const db = Math.hypot(b.x - plane.x, b.z - plane.z);
      return db - da;
    });
    for (const ring of rings) {
      if (!ring.passed) drawRing(camera, ring, mission.rings[mission.ringIndex] === ring, time);
    }
    drawParcel(camera, mission.parcel);
    drawPlaneShadow(camera, plane);
    ctx.restore();
    drawAircraft(plane, mission.phase === 'drop' && !mission.parcelDropped, time);
  }

  return { ctx, drawScene, project, cameraFor };
}

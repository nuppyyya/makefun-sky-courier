// The valley the courier flies over in Sky Courier: Ring Run.
// Terrain is a function of position, never stored: patchwork fields, a
// winding river, little towns and soft hills are derived from cell
// hashes, so the world is endless, consistent and cheap to draw.

import { MISSIONS, WORLD } from './config.js';
import { hashCell, hashPick, smoothNoise } from './random.js';

export const CELL_FIELD = 'field';
export const CELL_RIVER = 'river';
export const CELL_TOWN = 'town';
export const CELL_HILL = 'hill';
export const CELL_FOREST = 'forest';

export function riverCentreX(z) {
  return Math.sin(z * 0.0016) * 420 + Math.sin(z * 0.00043 + 1.7) * 260;
}

export function terrainHeight(x, z) {
  const rolling = smoothNoise(x / 700, z / 700);
  const ridge = smoothNoise(x / 240 + 9, z / 240 + 3);
  const nearRiver = Math.max(0, 1 - Math.abs(x - riverCentreX(z)) / 320);
  return Math.max(0, (rolling * 26 + ridge * 14) * (1 - nearRiver * 0.8));
}

export function describeCell(cellX, cellZ) {
  const centreX = (cellX + 0.5) * WORLD.cellSize;
  const centreZ = (cellZ + 0.5) * WORLD.cellSize;
  const riverDistance = Math.abs(centreX - riverCentreX(centreZ));
  if (riverDistance < WORLD.riverWidth) {
    return { kind: CELL_RIVER, colour: '#4d8fc4', height: 0, cellX, cellZ };
  }
  const townRoll = hashCell(cellX, cellZ, 21);
  if (townRoll > 0.965 && Math.abs(cellX) % WORLD.townEvery < 3) {
    return { kind: CELL_TOWN, colour: '#b8a88e', height: 4, cellX, cellZ };
  }
  const height = terrainHeight(centreX, centreZ);
  if (height > 24) {
    return { kind: CELL_HILL, colour: '#7d9b5e', height, cellX, cellZ };
  }
  if (hashCell(cellX, cellZ, 33) > 0.9) {
    return { kind: CELL_FOREST, colour: '#4d7d45', height, cellX, cellZ };
  }
  return {
    kind: CELL_FIELD,
    colour: hashPick(cellX, cellZ, WORLD.fieldPalette, 5),
    height,
    cellX,
    cellZ,
  };
}

export function housesInCell(cell) {
  const houses = [];
  const count = 5 + Math.floor(hashCell(cell.cellX, cell.cellZ, 41) * 5);
  for (let index = 0; index < count; index += 1) {
    houses.push({
      offsetX: (hashCell(cell.cellX, cell.cellZ, 50 + index) - 0.5) * WORLD.cellSize * 0.7,
      offsetZ: (hashCell(cell.cellX, cell.cellZ, 70 + index) - 0.5) * WORLD.cellSize * 0.7,
      width: 8 + hashCell(cell.cellX, cell.cellZ, 90 + index) * 9,
      depth: 7 + hashCell(cell.cellX, cell.cellZ, 110 + index) * 8,
      height: 5 + hashCell(cell.cellX, cell.cellZ, 130 + index) * 6,
      roof: hashPick(cell.cellX, cell.cellZ, ['#a24b38', '#7d5a44', '#5d6f7a', '#94543a'], 150 + index),
    });
  }
  return houses;
}

export function treesInCell(cell) {
  const trees = [];
  const count = 7 + Math.floor(hashCell(cell.cellX, cell.cellZ, 171) * 7);
  for (let index = 0; index < count; index += 1) {
    trees.push({
      offsetX: (hashCell(cell.cellX, cell.cellZ, 180 + index) - 0.5) * WORLD.cellSize * 0.85,
      offsetZ: (hashCell(cell.cellX, cell.cellZ, 200 + index) - 0.5) * WORLD.cellSize * 0.85,
      height: 7 + hashCell(cell.cellX, cell.cellZ, 220 + index) * 7,
    });
  }
  return trees;
}

export function buildRunway(originX, originZ, heading) {
  return {
    x: originX,
    z: originZ,
    heading,
    length: MISSIONS.runwayLength,
    width: MISSIONS.runwayWidth,
    thresholdX: originX - Math.sin(heading) * MISSIONS.runwayLength * 0.5,
    thresholdZ: originZ - Math.cos(heading) * MISSIONS.runwayLength * 0.5,
  };
}

export function isOverRunway(plane, runway) {
  const dx = plane.x - runway.x;
  const dz = plane.z - runway.z;
  const along = dx * Math.sin(runway.heading) + dz * Math.cos(runway.heading);
  const across = dx * Math.cos(runway.heading) - dz * Math.sin(runway.heading);
  return Math.abs(along) <= runway.length / 2 && Math.abs(across) <= runway.width / 2;
}

export function runwayApproachPoint(runway, distance = 700) {
  return {
    x: runway.thresholdX - Math.sin(runway.heading) * distance,
    z: runway.thresholdZ - Math.cos(runway.heading) * distance,
    altitude: 95,
  };
}

export function cloudField(seedCount = 26) {
  const clouds = [];
  for (let index = 0; index < seedCount; index += 1) {
    clouds.push({
      x: (hashCell(index, 3, 301) - 0.5) * 5200,
      z: hashCell(index, 5, 307) * 5200,
      altitude: 210 + hashCell(index, 7, 311) * 130,
      scale: 60 + hashCell(index, 11, 313) * 130,
      drift: 1.2 + hashCell(index, 13, 317) * 2.2,
    });
  }
  return clouds;
}

export function stepClouds(clouds, plane, dt) {
  for (const cloud of clouds) {
    cloud.x += cloud.drift * dt;
    if (cloud.z < plane.z - 500) cloud.z += 5200;
    if (cloud.z > plane.z + 5200) cloud.z -= 5200;
    if (cloud.x < plane.x - 2800) cloud.x += 5200;
    if (cloud.x > plane.x + 2800) cloud.x -= 5200;
  }
}

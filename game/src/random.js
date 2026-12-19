// Deterministic randomness for Sky Courier: Ring Run.
// A seeded generator keeps screenshot scenes reproducible, and a small
// integer hash gives every terrain cell a stable colour and feature so
// the patchwork valley looks the same on every pass over it.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function nextFloat() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  function nextRange(low, high) {
    return low + nextFloat() * (high - low);
  }
  function nextInt(low, high) {
    return Math.floor(nextRange(low, high + 1));
  }
  function pick(list) {
    return list[Math.floor(nextFloat() * list.length)];
  }
  function chance(probability) {
    return nextFloat() < probability;
  }
  return { nextFloat, nextRange, nextInt, pick, chance };
}

export function hashCell(cellX, cellZ, salt = 0) {
  let hash = (cellX * 374761393 + cellZ * 668265263 + salt * 2246822519) >>> 0;
  hash = (hash ^ (hash >> 13)) >>> 0;
  hash = (hash * 1274126177) >>> 0;
  return ((hash ^ (hash >> 16)) >>> 0) / 4294967296;
}

export function hashPick(cellX, cellZ, list, salt = 0) {
  return list[Math.floor(hashCell(cellX, cellZ, salt) * list.length)];
}

export function smoothNoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hashCell(xi, zi, 7);
  const b = hashCell(xi + 1, zi, 7);
  const c = hashCell(xi, zi + 1, 7);
  const d = hashCell(xi + 1, zi + 1, 7);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

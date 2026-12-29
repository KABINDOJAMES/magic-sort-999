import {
  DEFAULT_CAPACITY,
  GAME_MODES,
  PALETTE_KEYS,
  VESSEL_SHAPES,
  getCapacityWeights,
} from '../constants/gameConfig';
import { isGameWon, solveBoard, validateLevel } from '../utils/gameEngine';

function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickWeightedCapacity(weights, rng) {
  const r = rng();
  let acc = 0;
  for (const [capStr, w] of Object.entries(weights)) {
    acc += w;
    if (r <= acc) return Number(capStr);
  }
  return DEFAULT_CAPACITY;
}

function maxColorsForCapacity(capacity) {
  if (capacity >= 8) return 8;  // 8 + 2 empty = 10 (+2 added = 12, clean 2×6 grid)
  if (capacity === 7) return 9; // 9 + 2 empty = 11
  if (capacity === 6) return 10;
  return 12;
}

function buildVerifiedBoard({
  colorsCount,
  capacity,
  emptyCount,
  mode,
  shape,
  seed,
  label,
  levelNumber,
}) {
  const maxAttempts = 25;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const rng = createRng(seed * 7919 + attempt * 97 + capacity * 13);
    const chosenColors = shuffle(PALETTE_KEYS, rng).slice(0, colorsCount);
    const pool = [];
    for (const c of chosenColors) {
      for (let k = 0; k < capacity; k++) pool.push(c);
    }
    const mixed = shuffle(pool, rng);

    const vessels = [];
    for (let i = 0; i < colorsCount; i++) {
      vessels.push(mixed.slice(i * capacity, (i + 1) * capacity));
    }
    for (let e = 0; e < emptyCount; e++) {
      vessels.push([]);
    }

    const anyPreSolved = vessels.some(
      (v) => v.length === capacity && v.every((c) => c === v[0])
    );
    if (anyPreSolved || isGameWon(vessels, capacity)) continue;

    if (solveBoard(vessels, capacity, { mode }).solvable) {
      return { levelNumber, label, mode, shape, capacity, colorsCount, vessels };
    }
  }

  // Deterministic fallback with one extra uniform buffer flask
  const rng = createRng(seed + 99991);
  const chosenColors = shuffle(PALETTE_KEYS, rng).slice(0, colorsCount);
  const vessels = chosenColors.map((_, idx) =>
    Array.from({ length: capacity }, (__, k) => chosenColors[(idx + k) % colorsCount])
  );
  for (let e = 0; e < emptyCount + 1; e++) vessels.push([]);

  return { levelNumber, label, mode, shape, capacity, colorsCount, vessels };
}

/**
 * Curated showcase levels introducing uniform heights 3, 4, 5, 6, and 8.
 * Every board is balanced (color count === capacity) and solver-verified.
 */
const CURATED_LEVELS = {
  1: {
    levelNumber: 1,
    mode: 'water',
    shape: 'bottle',
    capacity: 4,
    colorsCount: 2,
    isTutorial: true,
    vessels: [
      ['cyan', 'orange'],
      ['orange', 'cyan'],
      ['cyan', 'orange'],
      ['orange', 'cyan'],
    ],
  },
  2: {
    levelNumber: 2,
    mode: 'water',
    shape: 'bottle',
    capacity: 4,
    colorsCount: 3,
    vessels: [
      ['green', 'blue', 'blue', 'blue'],
      ['orange', 'blue', 'green'],
      ['green', 'orange', 'green'],
      ['orange'],
      ['orange'],
    ],
  },
  3: {
    levelNumber: 3,
    mode: 'balls',
    shape: 'tube',
    capacity: 3,
    colorsCount: 4,
    vessels: [
      ['cyan', 'coral', 'yellow'],
      ['yellow', 'green', 'cyan'],
      ['green', 'yellow', 'coral'],
      ['coral', 'cyan', 'green'],
      [],
      [],
    ],
  },
  5: {
    levelNumber: 5,
    mode: 'water',
    shape: 'bottle',
    capacity: 5,
    colorsCount: 4,
    vessels: [
      ['blue', 'green', 'orange', 'cyan', 'blue'],
      ['cyan', 'blue', 'green', 'orange', 'cyan'],
      ['orange', 'cyan', 'blue', 'green', 'orange'],
      ['green', 'orange', 'cyan', 'blue', 'green'],
      [],
      [],
    ],
  },
  8: {
    levelNumber: 8,
    mode: 'water',
    shape: 'bottle',
    capacity: 6,
    colorsCount: 5,
    vessels: [
      ['yellow', 'cyan', 'red', 'blue', 'green', 'green'],
      ['green', 'blue', 'red', 'yellow', 'green', 'red'],
      ['cyan', 'yellow', 'red', 'red', 'cyan', 'blue'],
      ['cyan', 'cyan', 'yellow', 'blue', 'green', 'cyan'],
      ['blue', 'yellow', 'red', 'blue', 'yellow', 'green'],
      [],
      [],
    ],
  },
  10: {
    levelNumber: 10,
    mode: 'balls',
    shape: 'tube',
    capacity: 8,
    colorsCount: 5,
    vessels: [
      ['orange', 'cyan', 'green', 'orange', 'cyan', 'pink', 'orange', 'blue'],
      ['orange', 'green', 'orange', 'orange', 'cyan', 'green', 'blue', 'pink'],
      ['pink', 'cyan', 'pink', 'green', 'blue', 'cyan', 'cyan', 'blue'],
      ['cyan', 'green', 'green', 'orange', 'blue', 'green', 'pink', 'green'],
      ['blue', 'orange', 'cyan', 'blue', 'pink', 'blue', 'pink', 'pink'],
      [],
      [],
    ],
  },
};

export function getLevelDefinition(levelNumber) {
  const n = Math.max(1, Math.min(999, levelNumber));

  if (CURATED_LEVELS[n]) {
    const def = CURATED_LEVELS[n];
    const cloned = { ...def, vessels: def.vessels.map((arr) => [...arr]) };
    if (validateLevel(cloned).valid) return cloned;
    return buildVerifiedBoard({
      colorsCount: def.colorsCount,
      capacity: def.capacity,
      emptyCount: 2,
      mode: def.mode,
      shape: def.shape,
      seed: n * 313,
      levelNumber: n,
    });
  }

  const rng = createRng(n * 2654435761);
  const mode = n % 3 === 0 || (n > 20 && rng() < 0.45) ? 'balls' : 'water';
  const shape = VESSEL_SHAPES[Math.floor(rng() * VESSEL_SHAPES.length)];

  // Milestone every 25 levels is a full 8-layer tower; next level is a fast 3-layer breather
  let capacity =
    n % 25 === 0
      ? 8
      : n > 25 && n % 25 === 1
      ? 3
      : pickWeightedCapacity(getCapacityWeights(n), rng);

  let colorsCount;
  if (n <= 10) colorsCount = Math.min(7, 3 + Math.floor(n / 2));
  else if (n <= 40) colorsCount = 5 + Math.floor(rng() * 4);
  else if (n <= 150) colorsCount = 6 + Math.floor(rng() * 5);
  else colorsCount = 7 + Math.floor(rng() * 6);

  colorsCount = Math.min(colorsCount, maxColorsForCapacity(capacity));

  const emptyCount =
    colorsCount >= 10 || (capacity >= 7 && colorsCount >= 9) ? 3 : 2;

  return buildVerifiedBoard({
    colorsCount,
    capacity,
    emptyCount,
    mode,
    shape,
    seed: n,
    levelNumber: n,
  });
}

export function generateRandomChallenge(seed = Date.now()) {
  const rng = createRng(seed);
  const mode = GAME_MODES[Math.floor(rng() * GAME_MODES.length)];
  const shape = VESSEL_SHAPES[Math.floor(rng() * VESSEL_SHAPES.length)];
  const capacity = pickWeightedCapacity(
    { 3: 0.12, 4: 0.20, 5: 0.22, 6: 0.18, 7: 0.14, 8: 0.14 },
    rng
  );
  const capMax = maxColorsForCapacity(capacity);
  const colorsCount = Math.min(capMax, 4 + Math.floor(rng() * (capMax - 3)));
  const emptyCount =
    colorsCount >= 10 || (capacity >= 7 && colorsCount >= 9) ? 3 : 2;

  return buildVerifiedBoard({
    colorsCount,
    capacity,
    emptyCount,
    mode,
    shape,
    seed,
    label: 'RANDOM',
    levelNumber: null,
  });
}
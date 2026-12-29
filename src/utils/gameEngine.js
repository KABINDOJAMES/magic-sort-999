import { DEFAULT_CAPACITY } from '../constants/gameConfig';

export function getTopRunLength(items) {
  if (!items.length) return 0;
  const top = items[items.length - 1];
  let count = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i] === top) count++;
    else break;
  }
  return count;
}

export function isVesselComplete(items, capacity = DEFAULT_CAPACITY) {
  if (items.length !== capacity || capacity <= 0) return false;
  const first = items[0];
  for (let i = 1; i < items.length; i++) {
    if (items[i] !== first) return false;
  }
  return true;
}

export function countCompletedVessels(vessels, capacity = DEFAULT_CAPACITY) {
  let done = 0;
  for (const items of vessels) {
    if (isVesselComplete(items, capacity)) done++;
  }
  return done;
}

export function isGameWon(vessels, capacity = DEFAULT_CAPACITY) {
  return vessels.every(
    (items) => items.length === 0 || isVesselComplete(items, capacity)
  );
}

export function canPour(
  vessels,
  fromIdx,
  toIdx,
  capacity = DEFAULT_CAPACITY,
  options = {}
) {
  if (fromIdx === toIdx) return false;
  const src = vessels[fromIdx];
  const dst = vessels[toIdx];
  if (!src || !dst || src.length === 0 || dst.length >= capacity) return false;

  if (options.lockCompleted !== false && isVesselComplete(src, capacity)) {
    return false;
  }

  const topColor = src[src.length - 1];
  return dst.length === 0 || dst[dst.length - 1] === topColor;
}

export function getPourAmount(
  vessels,
  fromIdx,
  toIdx,
  capacity = DEFAULT_CAPACITY,
  mode = 'water',
  moveFullGroupInBalls = true
) {
  const space = capacity - vessels[toIdx].length;
  const run = getTopRunLength(vessels[fromIdx]);
  if (mode === 'balls' && !moveFullGroupInBalls) return Math.min(1, space);
  return Math.min(run, space);
}

export function executePour(
  vessels,
  fromIdx,
  toIdx,
  capacity = DEFAULT_CAPACITY,
  mode = 'water',
  moveFullGroupInBalls = true
) {
  if (!canPour(vessels, fromIdx, toIdx, capacity)) return null;

  const movedCount = getPourAmount(
    vessels,
    fromIdx,
    toIdx,
    capacity,
    mode,
    moveFullGroupInBalls
  );
  if (movedCount <= 0) return null;

  const next = vessels.map((arr) => [...arr]);
  const color = next[fromIdx][next[fromIdx].length - 1];
  const slice = next[fromIdx].splice(next[fromIdx].length - movedCount, movedCount);
  next[toIdx].push(...slice);

  return {
    vessels: next,
    movedCount,
    color,
    completedTarget: isVesselComplete(next[toIdx], capacity),
  };
}

export function hasAnyValidMove(vessels, capacity = DEFAULT_CAPACITY) {
  for (let i = 0; i < vessels.length; i++) {
    const src = vessels[i];
    if (!src.length || isVesselComplete(src, capacity)) continue;

    const isMono = getTopRunLength(src) === src.length;
    for (let j = 0; j < vessels.length; j++) {
      if (i === j || !canPour(vessels, i, j, capacity)) continue;
      if (isMono && vessels[j].length === 0) continue; // pointless slide to empty tube
      return true;
    }
  }
  return false;
}

export function validateLevel(level) {
  const cap = level.capacity ?? DEFAULT_CAPACITY;
  const counts = {};
  let totalItems = 0;
  const totalSlots = level.vessels.length * cap;

  for (const items of level.vessels) {
    if (items.length > cap) {
      return { valid: false, reason: `Vessel exceeds uniform capacity ${cap}` };
    }
    totalItems += items.length;
    for (const c of items) counts[c] = (counts[c] || 0) + 1;
  }

  for (const [color, count] of Object.entries(counts)) {
    if (count !== cap) {
      return {
        valid: false,
        reason: `Color "${color}" has ${count} units; expected ${cap}`,
      };
    }
  }

  if (totalItems >= totalSlots) {
    return { valid: false, reason: 'Board has no empty buffer slots' };
  }
  return { valid: true, colorsCount: Object.keys(counts).length };
}

/**
 * Symmetry-pruned bounded DFS solver (fast even at capacity = 8, 10–12 colors).
 */
export function solveBoard(vesselsInput, capacity = DEFAULT_CAPACITY, options = {}) {
  const maxNodes = options.maxNodes ?? 25000;
  const mode = options.mode ?? 'water';
  const moveFullGroupInBalls = options.moveFullGroupInBalls ?? true;
  const n = vesselsInput.length;

  const visited = new Set();
  const stack = [vesselsInput.map((arr) => [...arr])];
  let nodes = 0;

  while (stack.length && nodes < maxNodes) {
    const state = stack.pop();
    nodes++;

    const key = state
      .map((arr) => arr.join(','))
      .sort()
      .join('|');
    if (visited.has(key)) continue;
    visited.add(key);

    let won = true;
    for (let i = 0; i < n; i++) {
      const t = state[i];
      if (t.length && (t.length !== capacity || getTopRunLength(t) !== capacity)) {
        won = false;
        break;
      }
    }
    if (won) return { solvable: true, nodes };

    const moves = [];
    for (let i = 0; i < n; i++) {
      const src = state[i];
      if (!src.length) continue;
      const rl = getTopRunLength(src);
      if (src.length === capacity && rl === capacity) continue;

      const isMono = rl === src.length;
      const top = src[src.length - 1];
      let triedEmpty = false;

      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dst = state[j];
        if (dst.length >= capacity) continue;

        let score;
        let moveCount;

        if (!dst.length) {
          if (isMono || triedEmpty) continue;
          triedEmpty = true;
          moveCount = mode === 'balls' && !moveFullGroupInBalls ? 1 : rl;
          score = 1;
        } else {
          if (dst[dst.length - 1] !== top) continue;
          const space = capacity - dst.length;
          moveCount = mode === 'balls' && !moveFullGroupInBalls ? 1 : Math.min(rl, space);
          const dstMono = getTopRunLength(dst) === dst.length;
          score =
            dstMono && dst.length + moveCount === capacity
              ? 10
              : dstMono
              ? 6
              : moveCount === rl
              ? 4
              : 2;
        }
        moves.push({ score, i, j, moveCount });
      }
    }

    moves.sort((a, b) => a.score - b.score);
    for (const { i, j, moveCount } of moves) {
      const next = state.slice();
      next[i] = state[i].slice(0, state[i].length - moveCount);
      next[j] = state[j].concat(state[i].slice(state[i].length - moveCount));
      stack.push(next);
    }
  }

  return { solvable: false, nodes };
}
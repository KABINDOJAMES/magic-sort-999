export const DEFAULT_CAPACITY = 4;
export const MIN_CAPACITY = 3;
export const MAX_CAPACITY = 8;

export const VESSEL_SHAPES = ['bottle', 'tube', 'basket', 'trough'];
export const GAME_MODES = ['water', 'balls'];

export const COLOR_PALETTE = {
  blue: '#2F6BFF',
  green: '#22C55E',
  orange: '#F97316',
  pink: '#E843D5',
  red: '#EF4444',
  brown: '#9A4E1C',
  grey: '#94A3B8',
  cyan: '#22D3EE',
  yellow: '#FACC15',
  purple: '#9333EA',
  teal: '#14B8A6',
  lime: '#84CC16',
  coral: '#FB7185',
  indigo: '#6366F1',
  gold: '#F59E0B',
  emerald: '#10B981',
  sky: '#38BDF8',
  crimson: '#BE123C',
};

export const PALETTE_KEYS = Object.keys(COLOR_PALETTE);

/**
 * Dynamic capacity weights (3 to 8 layers) scaled by level tier.
 */
export function getCapacityWeights(levelNumber) {
  if (levelNumber <= 10) return { 3: 0.15, 4: 0.35, 5: 0.25, 6: 0.12, 7: 0.08, 8: 0.05 };
  if (levelNumber <= 40) return { 3: 0.12, 4: 0.26, 5: 0.24, 6: 0.18, 7: 0.12, 8: 0.08 };
  if (levelNumber <= 150) return { 3: 0.08, 4: 0.18, 5: 0.22, 6: 0.22, 7: 0.16, 8: 0.14 };
  return { 3: 0.06, 4: 0.14, 5: 0.20, 6: 0.22, 7: 0.18, 8: 0.20 };
}

/**
 * Picks the grid column count that yields the largest readable ball/liquid slot
 * inside the available board dimensions for any uniform capacity (3–8).
 * Example on a 390×600 board with capacity 8 and 10–12 bottles:
 * selects 2 rows × 5–6 cols (~28–29 px per ball/liquid band).
 */
export function getVesselLayout({
  vesselCount,
  capacity = DEFAULT_CAPACITY,
  shape = 'bottle',
  boardWidth,
  boardHeight,
}) {
  const isWide = shape === 'basket' || shape === 'trough';
  const maxWidthCap = isWide ? 96 : capacity >= 7 ? 64 : 78;
  const maxHeightCap = capacity >= 7 ? 360 : 300;
  const minCols = Math.max(2, Math.min(vesselCount, 3));
  const maxCols = Math.min(vesselCount, 7);
  const ballGap = capacity >= 7 ? 1 : capacity >= 5 ? 2 : 3;

  let best = null;

  for (let cols = minCols; cols <= maxCols; cols++) {
    const rows = Math.ceil(vesselCount / cols);
    const hGap = cols >= 5 ? 8 : 12;
    const vGap = rows >= 3 ? 10 : 16;

    const maxW = Math.floor((boardWidth - hGap * (cols + 1)) / cols);
    const maxH = Math.min(
      maxHeightCap,
      Math.floor((boardHeight - vGap * (rows + 1)) / rows)
    );
    if (maxW < 34 || maxH < 90) continue;

    const usableW = Math.min(maxW, maxWidthCap);
    const wall = Math.max(2, Math.round(usableW * 0.045));
    const neckHeight =
      shape === 'bottle'
        ? Math.max(14, Math.round(maxH * (capacity >= 6 ? 0.10 : 0.14)))
        : 0;
    const innerH = maxH - neckHeight - wall * 2 - 4;
    const innerW = usableW - wall * 2;

    const slotByH = (innerH - ballGap * (capacity - 1)) / capacity;
    const slotByW = innerW * 0.84;
    const slotSize = Math.floor(Math.min(slotByH, slotByW));

    // Prefer balanced rows when slot sizes tie (e.g., 2×3 instead of 1×6 if both fit cleanly)
    const score = slotSize - (rows === 1 && vesselCount >= 5 && capacity <= 5 ? 6 : 0);

    if (!best || score > best.score) {
      const width = Math.max(
        36,
        Math.min(maxW, Math.round(slotSize / 0.84) + wall * 2 + 6)
      );
      const height = Math.min(
        maxH,
        neckHeight + Math.round(capacity * (slotSize + ballGap)) + wall * 2 + 6
      );
      best = { score, cols, rows, width, height, hGap, vGap };
    }
  }

  return best || { cols: 4, rows: Math.ceil(vesselCount / 4), width: 46, height: 180, hGap: 8, vGap: 10 };
}
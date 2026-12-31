// src/utils/boardLayout.js
export function computeBoardLayout(tubeCount, boardWidth, boardHeight, capacity = 4) {
  if (!tubeCount || boardWidth <= 0 || boardHeight <= 0) {
    return { rows: 1, cols: 1, vesselW: 52, vesselH: 132, liftAmount: 24, positions: [] };
  }

  const safeCap = Math.max(3, Math.min(8, Number(capacity) || 4));

  // Scale aspect ratio with capacity so 5–8 slot vessels grow taller
  // instead of compressing balls/liquids inside a 4-slot silhouette.
  // 3 -> 2.15 | 4 -> 2.55 | 5 -> 3.00 | 6 -> 3.45 | 7 -> 3.90 | 8 -> 4.35
  const idealRatio = Math.max(2.15, 2.55 + (safeCap - 4) * 0.45);
  const minRatio = Math.max(1.75, 1.9 + (safeCap - 4) * 0.32);

  const staggered = tubeCount >= 10;
  const colGap = tubeCount >= 24 ? 5 : tubeCount >= 16 ? 6 : tubeCount >= 10 ? 8 : 16;
  const rowGap = tubeCount >= 24 ? 9 : tubeCount >= 16 ? 11 : 18;
  const padX = tubeCount >= 18 ? 8 : 18;
  const topPad = 24;
  const bottomPad = 12;

  const usableW = Math.max(40, boardWidth - padX * 2);
  const usableH = Math.max(80, boardHeight - topPad - bottomPad);

  const maxRows = Math.min(tubeCount, boardWidth > boardHeight ? 4 : 6);
  const maxVesselW = tubeCount <= 5 ? 68 : tubeCount <= 9 ? 58 : 52;
  const staggerFactor = staggered ? 0.42 : 0;

  let best = null;
  for (let rows = 1; rows <= maxRows; rows++) {
    const cols = Math.ceil(tubeCount / rows);
    const maxW = (usableW - (cols - 1) * colGap) / cols;
    const effectiveRows = rows + (staggered && cols >= 3 ? staggerFactor : 0);
    const maxH = (usableH - (rows - 1) * rowGap) / effectiveRows;
    if (maxW <= 0 || maxH <= 0) continue;

    let w = Math.min(maxVesselW, maxW);
    let h = w * idealRatio;
    if (h > maxH) {
      h = maxH;
      w = Math.min(maxVesselW, maxW, h / minRatio);
    }

    // Score by effective single-slot size (diameter of a ball / height of one liquid band)
    const slotH = h / safeCap;
    const score = Math.min(w * 0.85, slotH);

    if (!best || score > best.score) {
      best = {
        rows,
        cols,
        vesselW: Math.max(24, w),
        vesselH: Math.max(52, h),
        score,
      };
    }
  }

  const { rows, cols, vesselW, vesselH } = best;
  const applyStagger = staggered && cols >= 3;
  const staggerOffset = applyStagger ? vesselH * staggerFactor : 0;
  const totalGridH = rows * vesselH + (rows - 1) * rowGap + staggerOffset;
  const startY = topPad + Math.max(0, (usableH - totalGridH) / 2);

  const positions = [];
  for (let r = 0; r < rows; r++) {
    const startIdx = r * cols;
    const itemsInRow = Math.min(cols, tubeCount - startIdx);
    const rowW = itemsInRow * vesselW + (itemsInRow - 1) * colGap;
    const startX = (boardWidth - rowW) / 2;
    const colShift = Math.floor((cols - itemsInRow) / 2);

    for (let c = 0; c < itemsInRow; c++) {
      const colSlot = colShift + c;
      const yOffset = applyStagger && colSlot % 2 === 1 ? staggerOffset : 0;
      const x = startX + c * (vesselW + colGap);
      const y = startY + r * (vesselH + rowGap) + yOffset;
      positions.push({
        x,
        y,
        rimX: x + vesselW / 2,
        rimY: y + vesselH * 0.04,
        centerX: x + vesselW / 2,
        centerY: y + vesselH / 2,
      });
    }
  }

  const liftAmount = Math.min(26, Math.max(14, vesselH * 0.2));
  return { rows, cols, vesselW, vesselH, liftAmount, positions };
}
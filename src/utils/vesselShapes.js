// src/utils/vesselShapes.js
export function getVesselGeometry(w, h, shape = 'bottle') {
  const hw = w / 2;
  const hh = h / 2;
  const stroke = Math.max(1.4, Math.min(2.6, w * 0.048));
  const rimRy = Math.max(2.6, Math.min(5.2, w * 0.085));
  const topY = -hh + rimRy + stroke;
  const botY = hh - stroke;

  if (shape === 'tube') {
    const neckHw = hw - stroke;
    const innerHw = Math.max(6, hw - stroke * 1.45);
    const botR = innerHw;
    const outerPath = `M ${-hw + stroke} ${topY} L ${-hw + stroke} ${botY - hw + stroke} A ${hw - stroke} ${hw - stroke} 0 0 0 ${hw - stroke} ${botY - hw + stroke} L ${hw - stroke} ${topY}`;
    const innerPath = `M ${-innerHw} ${topY} L ${-innerHw} ${botY - botR} A ${botR} ${botR} 0 0 0 ${innerHw} ${botY - botR} L ${innerHw} ${topY} Z`;
    return {
      outerPath,
      innerPath,
      stroke,
      rimRy,
      neckHw,
      lipLocalY: topY,
      innerHw,
      innerTopY: topY + h * 0.05,
      innerBotY: botY - stroke * 0.6,
      innerH: botY - stroke * 0.6 - (topY + h * 0.05),
      bodyCornerR: innerHw,
    };
  }

  // Default: rounded-shoulder glass bottle (matching popular game)
  const isBasket = shape === 'basket' || shape === 'trough';
  const neckHw = isBasket ? hw * 0.88 : shape === 'flask' ? hw * 0.42 : hw * 0.48;
  const neckBotY = topY + h * (isBasket ? 0.06 : 0.13);
  const shoulderBotY = topY + h * (isBasket ? 0.09 : 0.22);
  const bodyHw = hw - stroke * 1.1;
  const botR = isBasket ? w * 0.14 : Math.max(6, w * 0.22);

  const outerPath = [
    `M ${-neckHw} ${topY}`,
    `L ${-neckHw} ${neckBotY}`,
    `C ${-neckHw} ${shoulderBotY - h * 0.03}, ${-bodyHw} ${neckBotY + h * 0.02}, ${-bodyHw} ${shoulderBotY}`,
    `L ${-bodyHw} ${botY - botR}`,
    `Q ${-bodyHw} ${botY} ${-bodyHw + botR} ${botY}`,
    `L ${bodyHw - botR} ${botY}`,
    `Q ${bodyHw} ${botY} ${bodyHw} ${botY - botR}`,
    `L ${bodyHw} ${shoulderBotY}`,
    `C ${bodyHw} ${neckBotY + h * 0.02}, ${neckHw} ${shoulderBotY - h * 0.03}, ${neckHw} ${neckBotY}`,
    `L ${neckHw} ${topY}`,
  ].join(' ');

  const pad = stroke * 0.9;
  const iNeckHw = Math.max(4, neckHw - pad);
  const iBodyHw = Math.max(6, bodyHw - pad);
  const iBotY = botY - pad;
  const iBotR = Math.max(4, botR - pad * 0.5);

  const innerPath = [
    `M ${-iNeckHw} ${topY}`,
    `L ${-iNeckHw} ${neckBotY}`,
    `C ${-iNeckHw} ${shoulderBotY - h * 0.03}, ${-iBodyHw} ${neckBotY + h * 0.02}, ${-iBodyHw} ${shoulderBotY}`,
    `L ${-iBodyHw} ${iBotY - iBotR}`,
    `Q ${-iBodyHw} ${iBotY} ${-iBodyHw + iBotR} ${iBotY}`,
    `L ${iBodyHw - iBotR} ${iBotY}`,
    `Q ${iBodyHw} ${iBotY} ${iBodyHw} ${iBotY - iBotR}`,
    `L ${iBodyHw} ${shoulderBotY}`,
    `C ${iBodyHw} ${neckBotY + h * 0.02}, ${iNeckHw} ${shoulderBotY - h * 0.03}, ${iNeckHw} ${neckBotY}`,
    `L ${iNeckHw} ${topY}`,
    'Z',
  ].join(' ');

  const innerTopY = isBasket ? topY + h * 0.08 : shoulderBotY;
  return {
    outerPath,
    innerPath,
    stroke,
    rimRy,
    neckHw,
    lipLocalY: topY,
    innerHw: iBodyHw,
    innerTopY,
    innerBotY: iBotY,
    innerH: iBotY - innerTopY,
    bodyCornerR: iBotR,
  };
}

// Merge adjacent same-color layers so Tube 1's two reds have NO divider seam
export function groupLiquidRuns(items) {
  const runs = [];
  for (const color of items) {
    if (runs.length && runs[runs.length - 1].color === color) {
      runs[runs.length - 1].count += 1;
    } else {
      runs.push({ color, count: 1 });
    }
  }
  return runs;
}
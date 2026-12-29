// src/components/PourOverlay.js
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Path,
  Rect,
} from 'react-native-svg';
import { getVesselGeometry, groupLiquidRuns } from '../utils/vesselShapes';
import { soundManager } from '../utils/soundManager';

const POUR_ANGLE_DEG = 76;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export default function PourOverlay({
  pour,
  layout,
  boardWidth,
  boardHeight,
  mode,
  capacity,
  onComplete,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const srcClipId = `pSrc_${uid}`;
  const dstClipId = `pDst_${uid}`;

  const { fromPos, toPos, fromVessel, toVessel, moveCount, color } = pour;
  const { vesselW, vesselH, liftAmount } = layout;

  const srcGeo = useMemo(
    () => getVesselGeometry(vesselW, vesselH, fromVessel.shape),
    [vesselW, vesselH, fromVessel.shape]
  );
  const dstGeo = useMemo(
    () => getVesselGeometry(vesselW, vesselH, toVessel.shape),
    [vesselW, vesselH, toVessel.shape]
  );

  // Pick tilt direction so the flying bottle never leaves the screen edges
  let pourDir = fromPos.centerX <= toPos.centerX ? 1 : -1;
  if (toPos.centerX < boardWidth * 0.24) pourDir = -1;
  if (toPos.centerX > boardWidth * 0.76) pourDir = 1;

  const maxDeg = mode === 'water' ? POUR_ANGLE_DEG : 58;
  const maxRad = (pourDir * maxDeg * Math.PI) / 180;
  const localLipX = pourDir * (srcGeo.neckHw * 0.92);
  const localLipY = srcGeo.lipLocalY;
  const rotLipX = localLipX * Math.cos(maxRad) - localLipY * Math.sin(maxRad);
  const rotLipY = localLipX * Math.sin(maxRad) + localLipY * Math.cos(maxRad);

  const pourMouthX = toPos.centerX;
  const pourMouthY = toPos.centerY + dstGeo.lipLocalY - Math.max(8, vesselH * 0.08);
  const endCx = pourMouthX - rotLipX;
  const endCy = pourMouthY - rotLipY;

  const startCx = fromPos.centerX;
  const startCy = fromPos.centerY - liftAmount;

  const staticItems = useMemo(
    () => fromVessel.items.slice(0, fromVessel.items.length - moveCount),
    [fromVessel.items, moveCount]
  );
  const staticRuns = useMemo(() => groupLiquidRuns(staticItems), [staticItems]);

  const [frame, setFrame] = useState({
    cx: startCx,
    cy: startCy,
    deg: 0,
    drainT: 0, // 0 -> 1
    streamAlpha: 0,
    clock: 0,
  });

  const finishedRef = useRef(false);

  useEffect(() => {
    const flyMs = 220;
    const pourMs =
      mode === 'water' ? Math.max(380, moveCount * 220) : moveCount * 160 + 260;
    const returnMs = 220;
    const totalMs = flyMs + pourMs + returnMs;

    let soundStarted = false;
    const dropPlayed = new Set();
    const t0 = Date.now();
    let rafId = null;

    const tick = () => {
      const elapsed = Date.now() - t0;

      if (elapsed < flyMs) {
        const k = easeOutCubic(elapsed / flyMs);
        setFrame({
          cx: startCx + (endCx - startCx) * k,
          cy: startCy + (endCy - startCy) * k,
          deg: pourDir * maxDeg * k,
          drainT: 0,
          streamAlpha: 0,
          clock: elapsed,
        });
      } else if (elapsed < flyMs + pourMs) {
        const p = (elapsed - flyMs) / pourMs;
        if (mode === 'water' && !soundStarted) {
          soundStarted = true;
          soundManager.playWaterPour(pourMs);
        }
        if (mode === 'ball') {
          for (let i = 0; i < moveCount; i++) {
            const trigger = (i + 0.65) / moveCount;
            if (p >= trigger && !dropPlayed.has(i)) {
              dropPlayed.add(i);
              soundManager.playBallDrop(i);
            }
          }
        }
        setFrame({
          cx: endCx,
          cy: endCy,
          deg: pourDir * maxDeg,
          drainT: Math.min(1, p),
          streamAlpha: Math.min(1, p < 0.9 ? p * 8 : (1 - p) * 10),
          clock: elapsed,
        });
      } else if (elapsed < totalMs) {
        const k = easeInOutQuad((elapsed - flyMs - pourMs) / returnMs);
        setFrame({
          cx: endCx + (fromPos.centerX - endCx) * k,
          cy: endCy + (fromPos.centerY - endCy) * k,
          deg: pourDir * maxDeg * (1 - k),
          drainT: 1,
          streamAlpha: 0,
          clock: elapsed,
        });
      } else {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onComplete();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  if (boardWidth <= 0 || boardHeight <= 0) return null;

  const rad = (frame.deg * Math.PI) / 180;
  // Exact live world position of the rotated pouring lip
  const liveLipX = frame.cx + localLipX * Math.cos(rad) - localLipY * Math.sin(rad);
  const liveLipY = frame.cy + localLipX * Math.sin(rad) + localLipY * Math.cos(rad);

  // Compute gravity-aligned vertical bounds inside rotated bottle cavity
  const halfInnerH = srcGeo.innerH / 2;
  const midLocalY = (srcGeo.innerTopY + srcGeo.innerBotY) / 2;
  const midWorldY = frame.cy + midLocalY * Math.cos(rad);
  const maxExtY = Math.abs(srcGeo.innerHw * Math.sin(rad)) + Math.abs(halfInnerH * Math.cos(rad));
  const cavityBotY = midWorldY + maxExtY;
  const spanY = maxExtY * 2;
  const fillBoost = 1 + 0.22 * (Math.abs(frame.deg) / maxDeg);

  // Current units remaining inside tilted source bottle
  const curTopUnits = moveCount * (1 - frame.drainT);
  const layersNow =
    curTopUnits > 0.02
      ? [...staticRuns, { color, count: curTopUnits }]
      : staticRuns;

  // Target rising liquid calculation
  const dstSlotH = dstGeo.innerH / capacity;
  const dstBaseTopY = toPos.centerY + dstGeo.innerBotY - toVessel.items.length * dstSlotH;
  const risingH = mode === 'water' ? moveCount * frame.drainT * dstSlotH : 0;
  const dstSurfaceY = dstBaseTopY - risingH;

  const streamW = Math.max(4, Math.min(8, vesselW * 0.145));
  const splashScale = 0.85 + 0.28 * Math.abs(Math.sin(frame.clock * 0.022));
  const ballR = Math.min(dstGeo.innerHw * 0.84, dstSlotH * 0.45);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 999, elevation: 30 }]}>
      <Svg width={boardWidth} height={boardHeight}>
        <Defs>
          <ClipPath id={srcClipId}>
            <Path
              d={srcGeo.innerPath}
              transform={`translate(${frame.cx}, ${frame.cy}) rotate(${frame.deg})`}
            />
          </ClipPath>
          <ClipPath id={dstClipId}>
            <Path
              d={dstGeo.innerPath}
              transform={`translate(${toPos.centerX}, ${toPos.centerY})`}
            />
          </ClipPath>
        </Defs>

        {/* Rising liquid inside the destination bottle */}
        {mode === 'water' && risingH > 0.5 && (
          <G clipPath={`url(#${dstClipId})`}>
            <Rect
              x={toPos.centerX - dstGeo.innerHw - 2}
              y={dstSurfaceY}
              width={(dstGeo.innerHw + 2) * 2}
              height={risingH + 2}
              fill={color}
            />
            <Rect
              x={toPos.centerX - dstGeo.innerHw}
              y={dstSurfaceY}
              width={dstGeo.innerHw * 0.34}
              height={risingH + 2}
              fill="rgba(255,255,255,0.18)"
            />
            <Ellipse
              cx={toPos.centerX}
              cy={dstSurfaceY}
              rx={dstGeo.innerHw}
              ry={Math.max(2.6, widthOrFallback(vesselW))}
              fill={color}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth={1}
            />
          </G>
        )}

        {/* Water stream + animated splash crown */}
        {mode === 'water' && frame.streamAlpha > 0.02 && (
          <G opacity={frame.streamAlpha}>
            <Path
              d={`M ${liveLipX} ${liveLipY} Q ${toPos.centerX} ${liveLipY - 2} ${toPos.centerX} ${dstSurfaceY}`}
              fill="none"
              stroke={color}
              strokeWidth={streamW}
              strokeLinecap="round"
            />
            <Path
              d={`M ${liveLipX} ${liveLipY} Q ${toPos.centerX} ${liveLipY - 2} ${toPos.centerX} ${dstSurfaceY}`}
              fill="none"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth={streamW * 0.28}
              strokeLinecap="round"
            />
            {/* Splash crown & micro bubbles at target surface */}
            <Ellipse
              cx={toPos.centerX}
              cy={dstSurfaceY}
              rx={streamW * 1.45 * splashScale}
              ry={streamW * 0.52 * splashScale}
              fill={color}
            />
            <Circle
              cx={toPos.centerX - streamW * 1.4 * splashScale}
              cy={dstSurfaceY - 5 * splashScale}
              r={streamW * 0.3}
              fill={color}
            />
            <Circle
              cx={toPos.centerX + streamW * 1.3 * splashScale}
              cy={dstSurfaceY - 7 * splashScale}
              r={streamW * 0.26}
              fill={color}
            />
          </G>
        )}

        {/* Falling balls in ball-sorting mode */}
        {mode === 'ball' &&
          frame.drainT > 0 &&
          Array.from({ length: moveCount }, (_, k) => {
            const startFrac = k / moveCount;
            const endFrac = (k + 0.85) / moveCount;
            if (frame.drainT < startFrac) return null;
            const localK = Math.min(1, (frame.drainT - startFrac) / (endFrac - startFrac));
            const gravityK = localK * localK;
            const destCy =
              toPos.centerY + dstGeo.innerBotY - (toVessel.items.length + k + 0.5) * dstSlotH;
            const curY = liveLipY + (destCy - liveLipY) * gravityK;
            return (
              <G key={k}>
                <Circle
                  cx={toPos.centerX}
                  cy={curY}
                  r={ballR}
                  fill={color}
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth={1}
                />
                <Ellipse
                  cx={toPos.centerX - ballR * 0.28}
                  cy={curY - ballR * 0.3}
                  rx={ballR * 0.28}
                  ry={ballR * 0.16}
                  fill="rgba(255,255,255,0.5)"
                />
              </G>
            );
          })}

        {/* Lifted & tilted source bottle */}
        <G>
          {/* Back tint */}
          <Path
            d={srcGeo.innerPath}
            fill="rgba(16,20,44,0.42)"
            transform={`translate(${frame.cx}, ${frame.cy}) rotate(${frame.deg})`}
          />

          {/* Gravity-aligned horizontal liquid layers (NOT rotated!) */}
          {mode === 'water' && (
            <G clipPath={`url(#${srcClipId})`}>
              {(() => {
                let cursorY = cavityBotY;
                const boxSize = Math.max(vesselW, vesselH) * 2.2;
                return layersNow.map((run, idx) => {
                  const rawH = (run.count / capacity) * spanY * fillBoost;
                  const yTop = cursorY - rawH;
                  cursorY = yTop;
                  const isTop = idx === layersNow.length - 1;
                  return (
                    <G key={idx}>
                      <Rect
                        x={frame.cx - boxSize / 2}
                        y={yTop}
                        width={boxSize}
                        height={rawH + (idx === 0 ? 12 : 0.8)}
                        fill={run.color}
                      />
                      {isTop && (
                        <Rect
                          x={frame.cx - boxSize / 2}
                          y={yTop}
                          width={boxSize}
                          height={2.8}
                          fill="rgba(255,255,255,0.34)"
                        />
                      )}
                    </G>
                  );
                });
              })()}
            </G>
          )}

          {/* Ball stack inside tilted source */}
          {mode === 'ball' && (
            <G
              clipPath={`url(#${srcClipId})`}
              transform={`translate(${frame.cx}, ${frame.cy}) rotate(${frame.deg})`}
            >
              {fromVessel.items
                .slice(0, fromVessel.items.length - Math.ceil(frame.drainT * moveCount))
                .map((c, idx) => {
                  const cy = srcGeo.innerBotY - idx * (srcGeo.innerH / capacity) - srcGeo.innerH / (capacity * 2);
                  return <Circle key={idx} cx={0} cy={cy} r={ballR} fill={c} />;
                })}
            </G>
          )}

          {/* Outer glass contour + double rim on top */}
          <G transform={`translate(${frame.cx}, ${frame.cy}) rotate(${frame.deg})`}>
            <Path
              d={srcGeo.outerPath}
              fill="none"
              stroke="rgba(225,235,255,0.88)"
              strokeWidth={srcGeo.stroke}
              strokeLinejoin="round"
            />
            <Ellipse
              cx={0}
              cy={srcGeo.lipLocalY}
              rx={srcGeo.neckHw}
              ry={srcGeo.rimRy}
              fill="rgba(255,255,255,0.12)"
              stroke="rgba(225,235,255,0.9)"
              strokeWidth={srcGeo.stroke * 0.92}
            />
          </G>
        </G>
      </Svg>
    </View>
  );
}

function widthOrFallback(vesselW) {
  return Math.min(5, vesselW * 0.082);
}
// src/components/Vessel.js
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { getVesselGeometry, groupLiquidRuns } from '../utils/vesselShapes';

export default function Vessel({
  items = [],
  capacity = 4,
  mode = 'water', // 'water' | 'ball'
  shape = 'bottle',
  width = 48,
  height = 120,
  isSelected = false,
  liftAmount = 22,
  isHidden = false,
  onPress,
  staticStyle = null,
}) {
  const rawId = useId();
  const clipId = `vclip_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const glassGradId = `vglass_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const liftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(liftAnim, {
      toValue: isSelected ? 1 : 0,
      useNativeDriver: true,
      speed: 24,
      bounciness: 7,
    }).start();
  }, [isSelected, liftAnim]);

  const g = useMemo(() => getVesselGeometry(width, height, shape), [width, height, shape]);
  const runs = useMemo(() => groupLiquidRuns(items), [items]);
  const totalUnits = items.length;
  const slotH = g.innerH / capacity;

  const translateY = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -liftAmount],
  });
  const scale = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });

  const strokeColor = isSelected ? '#FACC15' : '#CDDCFF';
  const strokeOpacity = isSelected ? 1 : 0.78;
  const rimRy = g.rimRy;
  const topSurfaceY = g.innerBotY - totalUnits * slotH;
  const ballR = Math.min(g.innerHw * 0.84, slotH * 0.45);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          opacity: isHidden ? 0 : 1,
          zIndex: isSelected ? 50 : 1,
          transform: [{ translateY }, { scale }],
        },
        staticStyle,
      ]}
    >
      <Pressable onPress={onPress} hitSlop={4} style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
          <Defs>
            <ClipPath id={clipId}>
              <Path d={g.innerPath} />
            </ClipPath>
            <LinearGradient id={glassGradId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.18} />
              <Stop offset="24%" stopColor="#FFFFFF" stopOpacity={0.02} />
              <Stop offset="78%" stopColor="#A0B9FF" stopOpacity={0.04} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.16} />
            </LinearGradient>
          </Defs>

          {/* Back glass tint */}
          <Path d={g.innerPath} fill="#10142C" fillOpacity={0.45} />

          {/* Liquid or Balls clipped to exact glass cavity */}
          <G clipPath={`url(#${clipId})`}>
            {mode === 'water' &&
              (() => {
                let cursorY = g.innerBotY;
                return runs.map((run, idx) => {
                  const layerH = run.count * slotH;
                  const yTop = cursorY - layerH;
                  cursorY = yTop;
                  const isTop = idx === runs.length - 1;
                  return (
                    <G key={idx}>
                      <Rect
                        x={-width / 2}
                        y={yTop}
                        width={width}
                        height={layerH + (idx === 0 ? 12 : 0.8)}
                        fill={run.color}
                      />
                      {/* Side shading strip for depth */}
                      <Rect
                        x={-g.innerHw}
                        y={yTop}
                        width={g.innerHw * 0.34}
                        height={layerH + 4}
                        fill="#FFFFFF"
                        fillOpacity={0.16}
                      />
                      <Rect
                        x={g.innerHw * 0.55}
                        y={yTop}
                        width={g.innerHw * 0.45}
                        height={layerH + 4}
                        fill="#000000"
                        fillOpacity={0.18}
                      />
                      {/* Bright 3D meniscus ellipse on top liquid surface */}
                      {isTop && (
                        <Ellipse
                          cx={0}
                          cy={topSurfaceY}
                          rx={g.innerHw + 0.5}
                          ry={Math.max(2.6, Math.min(5.2, width * 0.082))}
                          fill={run.color}
                          stroke="#FFFFFF"
                          strokeOpacity={0.42}
                          strokeWidth={0.9}
                        />
                      )}
                    </G>
                  );
                });
              })()}

            {mode === 'ball' &&
              items.map((color, idx) => {
                const cy = g.innerBotY - idx * slotH - slotH * 0.5;
                return (
                  <G key={idx}>
                    <Circle
                      cx={0}
                      cy={cy}
                      r={ballR}
                      fill={color}
                      stroke="#000000"
                      strokeOpacity={0.22}
                      strokeWidth={1}
                    />
                    <Ellipse
                      cx={-ballR * 0.28}
                      cy={cy - ballR * 0.3}
                      rx={ballR * 0.3}
                      ry={ballR * 0.18}
                      fill="#FFFFFF"
                      fillOpacity={0.52}
                    />
                  </G>
                );
              })}

            {/* Subtle top-surface highlight on water */}
            {mode === 'water' && totalUnits > 0 && (
              <Ellipse
                cx={0}
                cy={topSurfaceY}
                rx={g.innerHw * 0.92}
                ry={Math.max(2.2, width * 0.068)}
                fill="#FFFFFF"
                fillOpacity={0.22}
              />
            )}
          </G>

          {/* Translucent glass specular overlay */}
          <Path d={g.innerPath} fill={`url(#${glassGradId})`} />
          <Rect
            x={-g.innerHw * 0.72}
            y={g.innerTopY + 4}
            width={Math.max(2, width * 0.075)}
            height={g.innerH * 0.78}
            rx={width * 0.04}
            fill="#FFFFFF"
            fillOpacity={0.2}
          />

          {/* Outer glass contour + double-ring open mouth */}
          <Path
            d={g.outerPath}
            fill="none"
            stroke={strokeColor}
            strokeOpacity={strokeOpacity}
            strokeWidth={g.stroke}
            strokeLinejoin="round"
          />
          <Ellipse
            cx={0}
            cy={g.lipLocalY}
            rx={g.neckHw}
            ry={rimRy}
            fill="#FFFFFF"
            fillOpacity={0.08}
            stroke={strokeColor}
            strokeOpacity={strokeOpacity}
            strokeWidth={g.stroke * 0.92}
          />
          <Ellipse
            cx={0}
            cy={g.lipLocalY + rimRy * 0.25}
            rx={g.neckHw * 0.94}
            ry={rimRy * 0.45}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.45}
            strokeWidth={Math.max(0.7, g.stroke * 0.45)}
          />
        </Svg>
      </Pressable>
    </Animated.View>
  );
}
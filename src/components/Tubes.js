import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { COLOR_PALETTE, DEFAULT_CAPACITY } from '../constants/gameConfig';

export default function Tube({
  items = [],
  capacity = DEFAULT_CAPACITY,
  mode = 'water',
  shape = 'bottle',
  width = 62,
  height = 240,
  selected = false,
  completed = false,
  onPress,
}) {
  const wall = Math.max(2, Math.round(width * 0.045));
  const isBottle = shape === 'bottle';
  const neckHeight = isBottle
    ? Math.max(14, Math.round(height * (capacity >= 6 ? 0.10 : 0.14)))
    : 0;
  const neckWidth = isBottle ? Math.round(width * 0.50) : width;

  const bodyHeight = height - neckHeight;
  const bottomRadius =
    shape === 'trough'
      ? Math.round(width * 0.16)
      : shape === 'basket'
      ? Math.round(width * 0.26)
      : Math.round(width * 0.22);

  const innerHeight = bodyHeight - wall * 2 - 4;
  const innerWidth = width - wall * 2;

  const slotHeight = innerHeight / capacity;
  const ballGap = capacity >= 7 ? 1 : capacity >= 5 ? 2 : 3;
  const ballSize = Math.floor(
    Math.min(
      innerWidth * 0.84,
      (innerHeight - ballGap * (capacity - 1)) / capacity
    )
  );

  const borderColor = completed
    ? '#34D399'
    : selected
    ? '#22D3EE'
    : '#94A3B8';

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={[
        styles.wrapper,
        {
          width,
          height,
          transform: [{ translateY: selected ? -10 : 0 }],
        },
      ]}
    >
      {isBottle && (
        <View
          style={[
            styles.neck,
            {
              width: neckWidth,
              height: neckHeight + wall,
              borderColor,
              borderWidth: wall,
              marginBottom: -wall,
            },
          ]}
        >
          <View style={styles.lipRim} />
        </View>
      )}

      <View
        style={[
          styles.body,
          {
            width,
            height: bodyHeight,
            borderColor,
            borderWidth: wall,
            borderBottomLeftRadius: bottomRadius,
            borderBottomRightRadius: bottomRadius,
            borderTopLeftRadius: isBottle ? Math.round(width * 0.20) : 6,
            borderTopRightRadius: isBottle ? Math.round(width * 0.20) : 6,
          },
        ]}
      >
        {/* Subtle graduation ticks (capacity - 1 lines) */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {Array.from({ length: Math.max(0, capacity - 1) }).map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.tick,
                {
                  bottom: (idx + 1) * slotHeight,
                  width: width * 0.22,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.glassSheen} pointerEvents="none" />

        <View
          style={[
            styles.contents,
            {
              paddingBottom: 2,
              gap: mode === 'balls' ? ballGap : 0,
            },
          ]}
        >
          {items.map((colorKey, idx) => {
            const hex = COLOR_PALETTE[colorKey] || '#64748B';
            const isBottom = idx === 0;
            const isTop = idx === items.length - 1;
            const prevSame = idx > 0 && items[idx - 1] === colorKey;

            if (mode === 'balls') {
              return (
                <View
                  key={`${idx}-${colorKey}`}
                  style={[
                    styles.ball,
                    {
                      width: ballSize,
                      height: ballSize,
                      borderRadius: ballSize / 2,
                      backgroundColor: hex,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.ballHighlight,
                      {
                        width: ballSize * 0.34,
                        height: ballSize * 0.22,
                        borderRadius: ballSize * 0.14,
                        top: ballSize * 0.16,
                        left: ballSize * 0.18,
                      },
                    ]}
                  />
                </View>
              );
            }

            return (
              <View
                key={`${idx}-${colorKey}`}
                style={[
                  styles.liquidSegment,
                  {
                    height: slotHeight + (prevSame ? 1 : 0),
                    backgroundColor: hex,
                    marginBottom: prevSame ? -1 : 0,
                    borderBottomLeftRadius: isBottom ? bottomRadius - wall : 0,
                    borderBottomRightRadius: isBottom ? bottomRadius - wall : 0,
                  },
                ]}
              >
                {isTop && <View style={styles.meniscus} />}
              </View>
            );
          })}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  neck: {
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: 'rgba(10, 26, 44, 0.72)',
    alignItems: 'center',
    zIndex: 2,
  },
  lipRim: {
    width: '122%',
    height: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: 'rgba(30, 58, 95, 0.65)',
    marginTop: -2,
  },
  body: {
    backgroundColor: 'rgba(10, 24, 42, 0.78)',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  glassSheen: {
    position: 'absolute',
    left: 4,
    top: '10%',
    bottom: '8%',
    width: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    zIndex: 3,
  },
  tick: {
    position: 'absolute',
    right: 0,
    height: 1,
    backgroundColor: 'rgba(148, 184, 218, 0.22)',
  },
  contents: {
    width: '100%',
    flexDirection: 'column-reverse',
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  liquidSegment: {
    width: '100%',
    overflow: 'hidden',
  },
  meniscus: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 999,
  },
  ball: {
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.18)',
    overflow: 'hidden',
  },
  ballHighlight: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    transform: [{ rotate: '-25deg' }],
  },
});
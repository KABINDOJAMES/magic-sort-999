// App.js
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

import { computeBoardLayout } from './src/utils/boardLayout';
import { soundManager } from './src/utils/soundManager';
import Vessel from './src/components/Vessel';
import PourOverlay from './src/components/PourOverlay';
import HomeScreen, { TROPHIES } from './src/components/HomeScreen';
import SettingsScreen from './src/components/SettingsScreen';

// ─────────────────────────────────────────────────────────────────────────────
// Constants & Palette
// ─────────────────────────────────────────────────────────────────────────────
const STORAGE_KEY = '@magic_sort_999_state_v4';
const FALLBACK_PACKAGE = 'com.anotech.magicsort999';
const MAX_LEVEL = 999;
const DEFAULT_CAPACITY = 4;
const MIN_CAPACITY = 3;
const MAX_CAPACITY = 8;
const MAX_EXTRA_VESSELS = 2;
const DISSOLVE_DURATION_MS = 560;
const WIN_CELEBRATION_MS = 1600;
const FAIL_RESTART_SECONDS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const COLOR_PALETTE = [
  '#22E04B', // neon lime green
  '#2663FF', // cobalt blue
  '#FF7B1A', // vivid orange
  '#FF5E94', // coral pink
  '#A66BFF', // lavender purple
  '#119E4B', // forest green
  '#8C471F', // warm chocolate brown
  '#FFD426', // golden yellow
  '#FF3B4E', // ruby red
  '#00D4E8', // cyan aqua
  '#D946EF', // magenta orchid
  '#7C8CA8', // slate silver
];

const SHAPES = ['bottle', 'tube', 'flask', 'basket', 'trough', 'chalice'];

const CONFETTI_COLORS = [
  '#FACC15', '#22D3EE', '#34D399', '#FB7185', '#A78BFA', '#FF7B1A', '#FFFFFF',
];

const BURST_ANGLES = Array.from({ length: 12 }, (_, i) => (i * Math.PI * 2) / 12);

const DEFAULT_STATS = {
  totalWins: 0,
  gamesPlayed: 0,
  waterWins: 0,
  ballWins: 0,
  challengeWins: 0,
  totalPours: 0,
};

function getNextRateDelayMs(nextStage) {
  if (nextStage === 1) return 14 * DAY_MS;
  if (nextStage === 2) return 30 * DAY_MS;
  return (nextStage - 1) * 30 * DAY_MS;
}

// Keep tall 7–8 slot boards readable by capping simultaneous filled vessels on screen
function maxFilledForCapacity(capacity) {
  if (capacity <= 4) return 27;
  if (capacity === 5) return 24;
  if (capacity === 6) return 21;
  if (capacity === 7) return 18;
  return 16;
}

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic Seeded PRNG & Level Builder (Levels 1–999)
// ─────────────────────────────────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getVesselCountForState(levelNum) {
  if (levelNum === 1) {
    return { filled: 2, empty: 2, shape: 'bottle', mode: 'water', capacity: 4 };
  }
  if (levelNum === MAX_LEVEL) {
    return { filled: 16, empty: 3, shape: 'chalice', mode: 'water', capacity: 8 };
  }
  const curated = {
    2: { filled: 3, empty: 2, shape: 'bottle', mode: 'water', capacity: 4 },
    3: { filled: 4, empty: 2, shape: 'bottle', mode: 'water', capacity: 4 },
    4: { filled: 5, empty: 2, shape: 'tube', mode: 'ball', capacity: 4 },
    5: { filled: 6, empty: 2, shape: 'basket', mode: 'water', capacity: 5 },
    6: { filled: 7, empty: 2, shape: 'flask', mode: 'ball', capacity: 4 },
    7: { filled: 9, empty: 2, shape: 'bottle', mode: 'water', capacity: 3 },
    8: { filled: 10, empty: 2, shape: 'chalice', mode: 'water', capacity: 5 },
    9: { filled: 12, empty: 2, shape: 'trough', mode: 'ball', capacity: 6 },
    10: { filled: 15, empty: 2, shape: 'bottle', mode: 'water', capacity: 4 },
  };
  if (curated[levelNum]) return curated[levelNum];

  const capRng = mulberry32(levelNum * 1301 + 49999);
  const cyclePos = (levelNum - 11) % 10;
  const tier = Math.min(1, (levelNum - 11) / 350);

  let capacity;
  if (cyclePos === 9) {
    capacity = capRng() > 0.45 ? 7 : 8;
  } else if (cyclePos === 4) {
    capacity = 5 + Math.floor(capRng() * 3); // 5..7
  } else {
    const r = capRng();
    if (levelNum < 60) {
      capacity = r < 0.2 ? 3 : r < 0.6 ? 4 : r < 0.88 ? 5 : 6;
    } else if (levelNum < 200) {
      capacity = r < 0.14 ? 3 : r < 0.36 ? 4 : r < 0.62 ? 5 : r < 0.82 ? 6 : r < 0.94 ? 7 : 8;
    } else {
      capacity = r < 0.1 ? 3 : r < 0.24 ? 4 : r < 0.44 ? 5 : r < 0.66 ? 6 : r < 0.84 ? 7 : 8;
    }
  }
  capacity = Math.max(MIN_CAPACITY, Math.min(MAX_CAPACITY, capacity));

  let filled;
  if (cyclePos === 9) {
    filled = Math.round(18 + tier * 9);
  } else if (cyclePos === 4) {
    filled = Math.round(13 + tier * 8);
  } else if (cyclePos === 0) {
    filled = Math.round(7 + tier * 4);
  } else {
    filled = Math.round(8 + cyclePos * 1.15 + tier * 8);
  }

  filled = Math.max(5, Math.min(maxFilledForCapacity(capacity), filled));
  const empty = filled >= 17 || (capacity >= 7 && filled >= 9) ? 3 : 2;
  const shape = SHAPES[(levelNum + Math.floor(levelNum / 7)) % SHAPES.length];
  const mode = levelNum % 4 === 0 || levelNum % 9 === 0 ? 'ball' : 'water';

  return { filled, empty, shape, mode, capacity };
}

function getMoveCount(src, dst, capacity = DEFAULT_CAPACITY) {
  if (!src || !dst || src.items.length === 0 || dst.items.length >= capacity) {
    return 0;
  }
  const topColor = src.items[src.items.length - 1];
  if (dst.items.length > 0 && dst.items[dst.items.length - 1] !== topColor) {
    return 0;
  }
  let run = 0;
  for (let i = src.items.length - 1; i >= 0 && src.items[i] === topColor; i--) {
    run += 1;
  }
  return Math.min(run, capacity - dst.items.length);
}

function isVesselComplete(vessel, capacity = DEFAULT_CAPACITY) {
  return (
    vessel.items.length === capacity &&
    vessel.items.every((c) => c === vessel.items[0])
  );
}

function isBoardSolved(vessels, capacity = DEFAULT_CAPACITY) {
  return vessels.every(
    (v) => v.items.length === 0 || isVesselComplete(v, capacity)
  );
}

function hasAnyValidMove(vessels, capacity = DEFAULT_CAPACITY) {
  for (let i = 0; i < vessels.length; i++) {
    const src = vessels[i];
    if (src.items.length === 0) continue;
    const srcUniform = src.items.every((c) => c === src.items[0]);
    for (let j = 0; j < vessels.length; j++) {
      if (i === j) continue;
      const dst = vessels[j];
      if (dst.items.length >= capacity) continue;
      if (srcUniform && dst.items.length === 0) continue;
      if (getMoveCount(src, dst, capacity) > 0) return true;
    }
  }
  return false;
}

function cloneVessels(vessels) {
  return vessels.map((v) => ({ ...v, items: [...v.items] }));
}

function buildLevel(levelNum, challengeSeed = null) {
  if (levelNum === 1 && challengeSeed === null) {
    const red = COLOR_PALETTE[8];
    const green = COLOR_PALETTE[0];
    return {
      levelNum: 1,
      mode: 'water',
      shape: 'bottle',
      capacity: DEFAULT_CAPACITY,
      isTutorial: true,
      isChallenge: false,
      vessels: [
        { id: 'v-0', shape: 'bottle', items: [red, red] },
        { id: 'v-1', shape: 'bottle', items: [red, red] },
        { id: 'v-2', shape: 'bottle', items: [green, green] },
        { id: 'v-3', shape: 'bottle', items: [green, green] },
      ],
    };
  }

  const isChallenge = challengeSeed !== null;
  const effectiveSeed = isChallenge
    ? challengeSeed
    : levelNum * 7919 + 104729;
  const rng = mulberry32(effectiveSeed);

  let spec;
  if (isChallenge) {
    const cap = MIN_CAPACITY + Math.floor(rng() * (MAX_CAPACITY - MIN_CAPACITY + 1)); // 3..8
    const maxF = maxFilledForCapacity(cap);
    const minF = Math.min(5, maxF);
    const filled = minF + Math.floor(rng() * Math.max(1, maxF - minF + 1));
    const empty = filled >= 14 || (cap >= 7 && filled >= 9) ? 3 : 2;
    spec = {
      filled,
      empty,
      capacity: cap,
      shape: SHAPES[Math.floor(rng() * SHAPES.length)],
      mode: rng() > 0.32 ? 'water' : 'ball',
    };
  } else {
    spec = getVesselCountForState(levelNum);
  }

  const { filled, empty, shape, mode, capacity } = spec;

  const paletteCopy = [...COLOR_PALETTE];
  for (let i = paletteCopy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [paletteCopy[i], paletteCopy[j]] = [paletteCopy[j], paletteCopy[i]];
  }
  const chosenColors = paletteCopy.slice(0, Math.min(paletteCopy.length, filled));

  const slots = [];
  for (let i = 0; i < filled; i++) {
    const color = chosenColors[i % chosenColors.length];
    for (let u = 0; u < capacity; u++) {
      slots.push(color);
    }
  }

  let vessels = [];
  for (let attempt = 0; attempt < 25; attempt++) {
    const arr = [...slots];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }

    for (let v = 0; v < filled; v++) {
      const start = v * capacity;
      const slice = arr.slice(start, start + capacity);
      if (slice.every((c) => c === slice[0])) {
        const swapVessel = (v + 1) % filled;
        const swapIdx = swapVessel * capacity + Math.floor(rng() * capacity);
        if (arr[swapIdx] !== arr[start]) {
          [arr[start], arr[swapIdx]] = [arr[swapIdx], arr[start]];
        }
      }
    }

    vessels = [];
    for (let v = 0; v < filled; v++) {
      vessels.push({
        id: `v-${v}`,
        shape,
        items: arr.slice(v * capacity, (v + 1) * capacity),
      });
    }
    for (let e = 0; e < empty; e++) {
      vessels.push({ id: `v-${filled + e}`, shape, items: [] });
    }

    if (!isBoardSolved(vessels, capacity) && hasAnyValidMove(vessels, capacity)) {
      break;
    }
  }

  return {
    levelNum,
    mode,
    shape,
    capacity,
    isTutorial: false,
    isChallenge,
    vessels,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Animated Vessel Slot: Dissolve burst + smooth glide/enlarge reflow
// ─────────────────────────────────────────────────────────────────────────────
function AnimatedVesselSlot({
  pos,
  width,
  height,
  isSelected,
  isDissolving,
  dissolveColor,
  children,
}) {
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const reflowScale = useRef(new Animated.Value(1)).current;

  const dissolveScale = useRef(new Animated.Value(1)).current;
  const dissolveOpacity = useRef(new Animated.Value(1)).current;
  const dissolveRotate = useRef(new Animated.Value(0)).current;
  const burstProgress = useRef(new Animated.Value(0)).current;

  const prevGeomRef = useRef(null);

  useLayoutEffect(() => {
    const prev = prevGeomRef.current;
    if (prev && !isDissolving) {
      const dx = prev.centerX - pos.centerX;
      const dy = prev.centerY - pos.centerY;
      const ratio = prev.width > 0 && width > 0 ? prev.width / width : 1;

      if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(ratio - 1) > 0.02) {
        tx.setValue(dx);
        ty.setValue(dy);
        reflowScale.setValue(ratio);

        Animated.parallel([
          Animated.spring(tx, { toValue: 0, speed: 14, bounciness: 5, useNativeDriver: true }),
          Animated.spring(ty, { toValue: 0, speed: 14, bounciness: 5, useNativeDriver: true }),
          Animated.spring(reflowScale, { toValue: 1, speed: 14, bounciness: 5, useNativeDriver: true }),
        ]).start();
      }
    }
    prevGeomRef.current = { centerX: pos.centerX, centerY: pos.centerY, width, height };
  }, [pos.centerX, pos.centerY, width, height, isDissolving, tx, ty, reflowScale]);

  useEffect(() => {
    if (!isDissolving) return;

    dissolveScale.setValue(1);
    dissolveOpacity.setValue(1);
    dissolveRotate.setValue(0);
    burstProgress.setValue(0);

    Animated.parallel([
      Animated.sequence([
        Animated.timing(dissolveScale, {
          toValue: 1.18,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(dissolveScale, {
          toValue: 0.06,
          duration: 380,
          easing: Easing.in(Easing.back(1.2)),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(dissolveRotate, { toValue: -1, duration: 80, useNativeDriver: true }),
        Animated.timing(dissolveRotate, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.timing(dissolveRotate, { toValue: 0, duration: 340, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(200),
        Animated.timing(dissolveOpacity, {
          toValue: 0,
          duration: 330,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(burstProgress, {
        toValue: 1,
        duration: DISSOLVE_DURATION_MS - 30,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [isDissolving, dissolveScale, dissolveOpacity, dissolveRotate, burstProgress]);

  const spin = dissolveRotate.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-8deg', '8deg'],
  });

  const haloSize = Math.max(width, height * 0.72);
  const burstRadius = Math.max(42, Math.min(84, width * 1.55));
  const dotBase = Math.max(6, Math.min(11, width * 0.2));

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: pos.x,
        top: pos.y,
        width,
        height,
        zIndex: isDissolving ? 700 : isSelected ? 60 : 1,
        transform: [{ translateX: tx }, { translateY: ty }, { scale: reflowScale }],
      }}
    >
      <Animated.View
        pointerEvents={isDissolving ? 'none' : 'auto'}
        style={{
          width,
          height,
          opacity: dissolveOpacity,
          transform: [{ scale: dissolveScale }, { rotate: spin }],
        }}
      >
        {children}
      </Animated.View>

      {isDissolving && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
        >
          <Animated.View
            style={{
              position: 'absolute',
              width: haloSize,
              height: haloSize,
              borderRadius: haloSize / 2,
              borderWidth: 3,
              borderColor: '#22D3EE',
              opacity: burstProgress.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0.95, 0.75, 0],
              }),
              transform: [
                {
                  scale: burstProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.45, 1.55],
                  }),
                },
              ],
            }}
          />

          {BURST_ANGLES.map((angle, idx) => {
            const dist = burstRadius * (idx % 2 === 0 ? 1 : 0.72);
            const size = idx % 2 === 0 ? dotBase : dotBase * 0.75;
            const particleColor =
              idx % 3 === 0 ? '#FACC15' : idx % 3 === 1 ? '#FFFFFF' : dissolveColor || '#22D3EE';

            return (
              <Animated.View
                key={idx}
                style={{
                  position: 'absolute',
                  width: size,
                  height: size,
                  borderRadius: idx % 2 === 0 ? size / 2 : 2,
                  backgroundColor: particleColor,
                  opacity: burstProgress.interpolate({
                    inputRange: [0, 0.65, 1],
                    outputRange: [1, 0.9, 0],
                  }),
                  transform: [
                    {
                      translateX: burstProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, Math.cos(angle) * dist],
                      }),
                    },
                    {
                      translateY: burstProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, Math.sin(angle) * dist],
                      }),
                    },
                    {
                      scale: burstProgress.interpolate({
                        inputRange: [0, 0.35, 1],
                        outputRange: [0.6, 1.25, 0.25],
                      }),
                    },
                  ],
                }}
              />
            );
          })}
        </View>
      )}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Confetti Burst Component
// ─────────────────────────────────────────────────────────────────────────────
function ConfettiBurst({ active, width, height, count = 34 }) {
  const anims = useRef(
    Array.from({ length: count }, (_, idx) => ({
      progress: new Animated.Value(0),
      startX: ((idx * 37) % 100) / 100,
      drift: (idx % 2 === 0 ? 1 : -1) * (25 + ((idx * 19) % 65)),
      size: 6 + (idx % 6),
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      delay: (idx % 9) * 55,
      rotDir: idx % 2 === 0 ? 1 : -1,
    }))
  ).current;

  useEffect(() => {
    if (!active) return;
    anims.forEach((p) => {
      p.progress.setValue(0);
      Animated.sequence([
        Animated.delay(p.delay),
        Animated.timing(p.progress, {
          toValue: 1,
          duration: 1550,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [active, anims]);

  if (!active || width <= 0 || height <= 0) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 1200 }]}>
      {anims.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.startX * width,
            top: 0,
            width: p.size,
            height: p.size * 1.45,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              {
                translateX: p.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, p.drift],
                }),
              },
              {
                translateY: p.progress.interpolate({
                  inputRange: [0, 0.25, 1],
                  outputRange: [-20, height * 0.22, height + 30],
                }),
              },
              {
                rotate: p.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${p.rotDir * 540}deg`],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Level 999 Grand Finale "WHOORAY!" Modal
// ─────────────────────────────────────────────────────────────────────────────
function GrandFinaleModal({
  visible,
  coins,
  totalPours,
  trophyCount,
  totalTrophies,
  onReturnHomeLevelOne,
  onPlayRandom,
}) {
  const raySpin = useRef(new Animated.Value(0)).current;
  const trophyBounce = useRef(new Animated.Value(0)).current;
  const titlePulse = useRef(new Animated.Value(1)).current;
  const fw1 = useRef(new Animated.Value(0)).current;
  const fw2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    const s = Animated.loop(
      Animated.timing(raySpin, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(trophyBounce, {
          toValue: -12,
          duration: 500,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(trophyBounce, {
          toValue: 0,
          duration: 500,
          easing: Easing.in(Easing.bounce),
          useNativeDriver: true,
        }),
      ])
    );
    const p = Animated.loop(
      Animated.sequence([
        Animated.timing(titlePulse, { toValue: 1.09, duration: 600, useNativeDriver: true }),
        Animated.timing(titlePulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    );
    const f1 = Animated.loop(
      Animated.sequence([
        Animated.timing(fw1, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(450),
        Animated.timing(fw1, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    const f2 = Animated.loop(
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(fw2, { toValue: 1, duration: 1250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(400),
        Animated.timing(fw2, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    s.start();
    b.start();
    p.start();
    f1.start();
    f2.start();
    return () => {
      s.stop();
      b.stop();
      p.stop();
      f1.stop();
      f2.stop();
    };
  }, [visible, raySpin, trophyBounce, titlePulse, fw1, fw2]);

  const renderFirework = (anim, leftPct, topPct, color) => (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: leftPct, top: topPct, width: 10, height: 10 }}
    >
      {BURST_ANGLES.map((angle, idx) => (
        <Animated.View
          key={idx}
          style={{
            position: 'absolute',
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: idx % 2 === 0 ? color : '#FFFFFF',
            opacity: anim.interpolate({ inputRange: [0, 0.2, 0.85, 1], outputRange: [0, 1, 0.7, 0] }),
            transform: [
              {
                translateX: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, Math.cos(angle) * 74],
                }),
              },
              {
                translateY: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, Math.sin(angle) * 74],
                }),
              },
              {
                scale: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.3, 0.2] }),
              },
            ],
          }}
        />
      ))}
    </View>
  );

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.finaleBackdrop}>
        {renderFirework(fw1, '18%', '18%', '#FACC15')}
        {renderFirework(fw2, '80%', '22%', '#22D3EE')}

        <View style={styles.finaleCard}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.rayHalo,
              {
                transform: [
                  {
                    rotate: raySpin.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          />

          <Animated.Text style={[styles.finaleTrophy, { transform: [{ translateY: trophyBounce }] }]}>
            🏆
          </Animated.Text>

          <Animated.Text style={[styles.finaleTitle, { transform: [{ scale: titlePulse }] }]}>
            WHOORAY!
          </Animated.Text>
          <Text style={styles.finaleSub}>
            You finished all 999 levels of Liquid & Marble Sort!
          </Text>

          <View style={styles.finaleStatRow}>
            <View style={styles.finaleStatBox}>
              <Text style={styles.finaleStatVal}>
                {trophyCount}/{totalTrophies}
              </Text>
              <Text style={styles.finaleStatLbl}>Trophies</Text>
            </View>
            <View style={styles.finaleStatBox}>
              <Text style={styles.finaleStatVal}>{totalPours}</Text>
              <Text style={styles.finaleStatLbl}>Pours</Text>
            </View>
            <View style={styles.finaleStatBox}>
              <Text style={styles.finaleStatVal}>{coins}</Text>
              <Text style={styles.finaleStatLbl}>Sparks</Text>
            </View>
          </View>

          <View style={styles.finaleBtnCol}>
            <Pressable style={styles.finalePrimaryBtn} onPress={onReturnHomeLevelOne}>
              <Ionicons name="home" size={18} color="#04111F" />
              <Text style={styles.finalePrimaryText}>Return Home (Level 1)</Text>
            </Pressable>

            <Pressable style={styles.finaleSecondaryBtn} onPress={onPlayRandom}>
              <Ionicons name="shuffle" size={18} color="#FEF08A" />
              <Text style={styles.finaleSecondaryText}>Play Random Game</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Game Controller ('home' | 'game' | 'settings')
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState('home'); // 'home' | 'game' | 'settings'

  const [currentLevel, setCurrentLevel] = useState(1);
  const [highestLevel, setHighestLevel] = useState(1);
  const [openedLevels, setOpenedLevels] = useState([]);
  const [completedLevels, setCompletedLevels] = useState([]);
  const [coins, setCoins] = useState(50);
  const [stats, setStats] = useState(DEFAULT_STATS);

  const [installTimestamp, setInstallTimestamp] = useState(Date.now());
  const [ratePromptStage, setRatePromptStage] = useState(0);
  const [nextRatePromptAt, setNextRatePromptAt] = useState(0);
  const [hasRated, setHasRated] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);

  const [isChallengeMode, setIsChallengeMode] = useState(false);
  const [challengeSeed, setChallengeSeed] = useState(null);

  const [boardRunId, setBoardRunId] = useState(0);
  const [vessels, setVessels] = useState([]);
  const [initialFilledCount, setInitialFilledCount] = useState(0);
  const [clearedCount, setClearedCount] = useState(0);
  const [levelMode, setLevelMode] = useState('water');
  const [levelShape, setLevelShape] = useState('bottle');
  const [capacity, setCapacity] = useState(DEFAULT_CAPACITY);
  const [isTutorial, setIsTutorial] = useState(false);

  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(0);
  const [extraAdded, setExtraAdded] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [activePour, setActivePour] = useState(null);
  const [dissolvingId, setDissolvingId] = useState(null);

  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [winBanner, setWinBanner] = useState(null);
  const [showFinaleModal, setShowFinaleModal] = useState(false);
  const [showFailModal, setShowFailModal] = useState(false);
  const [failCountdown, setFailCountdown] = useState(FAIL_RESTART_SECONDS);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);

  const handBounce = useRef(new Animated.Value(0)).current;
  const finishPourRef = useRef(null);
  const activePourRef = useRef(null);
  const winTimerRef = useRef(null);
  const dissolveTimerRef = useRef(null);
  activePourRef.current = activePour;

  const packageName = Constants.expoConfig?.android?.package ?? FALLBACK_PACKAGE;

  const persistState = useCallback(async (patch) => {
    try {
      const existingRaw = await AsyncStorage.getItem(STORAGE_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...patch }));
    } catch {
      // Ignore storage write errors cleanly
    }
  }, []);

  const loadLevel = useCallback((lvlNum, cSeed = null) => {
    clearTimeout(dissolveTimerRef.current);
    dissolveTimerRef.current = null;
    clearTimeout(winTimerRef.current);
    winTimerRef.current = null;

    const safeLvl = Math.max(1, Math.min(MAX_LEVEL, lvlNum));
    const data = buildLevel(safeLvl, cSeed);

    setBoardRunId((id) => id + 1);
    setCurrentLevel(safeLvl);
    setIsChallengeMode(cSeed !== null);
    setChallengeSeed(cSeed);
    setVessels(data.vessels);
    setInitialFilledCount(data.vessels.filter((v) => v.items.length > 0).length);
    setClearedCount(0);
    setLevelMode(data.mode);
    setLevelShape(data.shape);
    setCapacity(data.capacity);
    setIsTutorial(data.isTutorial);

    setHistory([]);
    setMoves(0);
    setExtraAdded(0);
    setSelectedIdx(null);
    setActivePour(null);
    setDissolvingId(null);
    setWinBanner(null);
    setShowFailModal(false);
    setFailCountdown(FAIL_RESTART_SECONDS);
  }, []);

  const goToHomeForNextLevel = useCallback(
    (nextLvl) => {
      loadLevel(nextLvl, null);
      setScreen('home');
    },
    [loadLevel]
  );

  useEffect(() => {
    soundManager.init();
    let mounted = true;

    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!mounted) return;
        const now = Date.now();
        if (raw) {
          const saved = JSON.parse(raw);
          const sSound = saved.soundEnabled !== false;
          const sVib = saved.vibrationEnabled !== false;
          const sLvl = Math.max(1, Math.min(MAX_LEVEL, Number(saved.currentLevel) || 1));
          const sHigh = Math.max(1, Math.min(MAX_LEVEL, Number(saved.highestLevel) || 1));
          const sOpened = Array.isArray(saved.openedLevels) ? saved.openedLevels : [];
          const sCompleted = Array.isArray(saved.completedLevels) ? saved.completedLevels : [];
          const sCoins = typeof saved.coins === 'number' ? saved.coins : 50;
          const sStats = { ...DEFAULT_STATS, ...(saved.stats || {}) };
          const sInstall = typeof saved.installTimestamp === 'number' ? saved.installTimestamp : now;
          const sStage = Number(saved.ratePromptStage) || 0;
          const sNextAt = Number(saved.nextRatePromptAt) || 0;
          const sRated = saved.hasRated === true;

          setSoundEnabled(sSound);
          soundManager.setEnabled(sSound);
          setVibrationEnabled(sVib);
          setHighestLevel(sHigh);
          setOpenedLevels(sOpened);
          setCompletedLevels(sCompleted);
          setCoins(sCoins);
          setStats(sStats);
          setInstallTimestamp(sInstall);
          setRatePromptStage(sStage);
          setNextRatePromptAt(sNextAt);
          setHasRated(sRated);
          loadLevel(sLvl, null);

          if (typeof saved.installTimestamp !== 'number') {
            persistState({ installTimestamp: now });
          }
        } else {
          setInstallTimestamp(now);
          loadLevel(1, null);
          persistState({ installTimestamp: now });
        }
      } catch {
        loadLevel(1, null);
      } finally {
        if (mounted) setHydrated(true);
      }
    })();

    return () => {
      mounted = false;
      clearTimeout(dissolveTimerRef.current);
      clearTimeout(winTimerRef.current);
      soundManager.dispose();
    };
  }, [loadLevel, persistState]);

  useEffect(() => {
    if (!hydrated || hasRated || screen !== 'home' || showFinaleModal || showRateModal) {
      return;
    }
    const now = Date.now();
    let shouldPrompt = false;
    if (ratePromptStage === 0) {
      shouldPrompt =
        stats.gamesPlayed >= 30 ||
        stats.totalWins >= 30 ||
        now - installTimestamp >= 2 * DAY_MS;
    } else if (nextRatePromptAt > 0 && now >= nextRatePromptAt) {
      shouldPrompt = true;
    }

    if (shouldPrompt) {
      const id = setTimeout(() => setShowRateModal(true), 800);
      return () => clearTimeout(id);
    }
  }, [
    hydrated,
    hasRated,
    screen,
    showFinaleModal,
    showRateModal,
    ratePromptStage,
    nextRatePromptAt,
    installTimestamp,
    stats.gamesPlayed,
    stats.totalWins,
  ]);

  useEffect(() => {
    if (!isTutorial || screen !== 'game' || winBanner) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(handBounce, {
          toValue: -8,
          duration: 420,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(handBounce, {
          toValue: 0,
          duration: 420,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isTutorial, screen, winBanner, handBounce]);

  useEffect(() => {
    if (!showFailModal || screen !== 'game') return;
    if (failCountdown <= 0) {
      loadLevel(currentLevel, isChallengeMode ? challengeSeed : null);
      return;
    }
    const timer = setTimeout(() => setFailCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [showFailModal, screen, failCountdown, currentLevel, isChallengeMode, challengeSeed, loadLevel]);

  const layout = useMemo(
  () => computeBoardLayout(vessels.length, boardSize.width, boardSize.height, capacity),
  [vessels.length, boardSize.width, boardSize.height, capacity]
);

  const nextPreviewSpec = useMemo(() => getVesselCountForState(currentLevel), [currentLevel]);

  const earnedTrophiesCount = useMemo(() => {
    const completedSet = new Set(completedLevels);
    return TROPHIES.filter((t) => t.req({ completedSet, stats })).length;
  }, [completedLevels, stats]);

  const tutorialTargetIdx = useMemo(() => {
    if (!isTutorial || screen !== 'game' || activePour || dissolvingId || winBanner) {
      return null;
    }
    if (selectedIdx !== null) {
      for (let i = 0; i < vessels.length; i++) {
        if (i !== selectedIdx && getMoveCount(vessels[selectedIdx], vessels[i], capacity) > 0) {
          return i;
        }
      }
      return null;
    }
    for (let i = 0; i < vessels.length; i++) {
      if (vessels[i].items.length > 0 && !isVesselComplete(vessels[i], capacity)) {
        return i;
      }
    }
    return null;
  }, [isTutorial, screen, activePour, dissolvingId, winBanner, selectedIdx, vessels, capacity]);

  const markLevelOpened = useCallback(
    (lvl) => {
      if (openedLevels.includes(lvl)) return;
      const next = [...openedLevels, lvl];
      setOpenedLevels(next);
      persistState({ openedLevels: next });
    },
    [openedLevels, persistState]
  );

  const handleBoardWon = useCallback(
    (finalMoves) => {
      soundManager.playWin();
      if (vibrationEnabled) Vibration.vibrate([0, 40, 60, 70]);

      const reward = isChallengeMode ? 25 : 15;
      const newCoins = coins + reward;
      const completedAll999 = !isChallengeMode && currentLevel === MAX_LEVEL;
      const nextLvl = isChallengeMode
        ? currentLevel
        : completedAll999
        ? 1
        : currentLevel + 1;

      const nextCompleted =
        isChallengeMode || completedLevels.includes(currentLevel)
          ? completedLevels
          : [...completedLevels, currentLevel];

      const nextHighest =
        !isChallengeMode && currentLevel === highestLevel
          ? Math.min(MAX_LEVEL, highestLevel + 1)
          : highestLevel;

      const nextStats = {
        totalWins: stats.totalWins + 1,
        gamesPlayed: stats.gamesPlayed + 1,
        waterWins: stats.waterWins + (levelMode === 'water' ? 1 : 0),
        ballWins: stats.ballWins + (levelMode === 'ball' ? 1 : 0),
        challengeWins: stats.challengeWins + (isChallengeMode ? 1 : 0),
        totalPours: stats.totalPours + finalMoves,
      };

      setCoins(newCoins);
      setHighestLevel(nextHighest);
      setCompletedLevels(nextCompleted);
      setStats(nextStats);
      persistState({
        coins: newCoins,
        highestLevel: nextHighest,
        currentLevel: nextLvl,
        completedLevels: nextCompleted,
        stats: nextStats,
      });

      if (completedAll999) {
        setShowFinaleModal(true);
        return;
      }

      setWinBanner({
        clearedLabel: isChallengeMode ? 'CHALLENGE CLEARED!' : `LEVEL ${currentLevel} CLEARED!`,
        reward,
        moves: finalMoves,
        nextLvl,
      });

      clearTimeout(winTimerRef.current);
      winTimerRef.current = setTimeout(() => {
        goToHomeForNextLevel(nextLvl);
      }, WIN_CELEBRATION_MS);
    },
    [
      vibrationEnabled,
      isChallengeMode,
      coins,
      currentLevel,
      completedLevels,
      highestLevel,
      stats,
      levelMode,
      persistState,
      goToHomeForNextLevel,
    ]
  );

  const finishPour = useCallback(() => {
    const pour = activePourRef.current;
    if (!pour) return;
    const { fromIdx, toIdx, moveCount, color } = pour;

    setHistory((prev) => [...prev, { vessels: cloneVessels(vessels), clearedCount }]);
    const nextMoves = moves + 1;
    setMoves(nextMoves);

    const nextVessels = vessels.map((v, idx) => {
      if (idx === fromIdx) {
        return { ...v, items: v.items.slice(0, v.items.length - moveCount) };
      }
      if (idx === toIdx) {
        return { ...v, items: [...v.items, ...Array(moveCount).fill(color)] };
      }
      return v;
    });

    setVessels(nextVessels);
    setActivePour(null);

    const targetVessel = nextVessels[toIdx];
    if (targetVessel && isVesselComplete(targetVessel, capacity)) {
      soundManager.playComplete();
      if (vibrationEnabled) Vibration.vibrate(25);
      setDissolvingId(targetVessel.id);

      clearTimeout(dissolveTimerRef.current);
      dissolveTimerRef.current = setTimeout(() => {
        dissolveTimerRef.current = null;
        const remaining = nextVessels.filter((v) => v.id !== targetVessel.id);

        setDissolvingId(null);
        setClearedCount((c) => c + 1);
        setVessels(remaining);

        if (isBoardSolved(remaining, capacity)) {
          handleBoardWon(nextMoves);
        } else if (!hasAnyValidMove(remaining, capacity)) {
          if (vibrationEnabled) Vibration.vibrate([0, 70, 50, 70]);
          setFailCountdown(FAIL_RESTART_SECONDS);
          setShowFailModal(true);
        }
      }, DISSOLVE_DURATION_MS);
      return;
    }

    if (isBoardSolved(nextVessels, capacity)) {
      handleBoardWon(nextMoves);
      return;
    }

    if (!hasAnyValidMove(nextVessels, capacity)) {
      if (vibrationEnabled) Vibration.vibrate([0, 70, 50, 70]);
      setFailCountdown(FAIL_RESTART_SECONDS);
      setShowFailModal(true);
    }
  }, [vessels, clearedCount, moves, capacity, vibrationEnabled, handleBoardWon]);

  finishPourRef.current = finishPour;

  const handleVesselPress = (idx) => {
    if (activePour || dissolvingId || winBanner || showFailModal || showFinaleModal) return;

    if (selectedIdx === null) {
      if (vessels[idx].items.length === 0) return;
      setSelectedIdx(idx);
      soundManager.playLift();
      if (vibrationEnabled) Vibration.vibrate(10);
      return;
    }

    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    const moveCount = getMoveCount(vessels[selectedIdx], vessels[idx], capacity);
    if (moveCount === 0) {
      if (vessels[idx].items.length > 0) {
        setSelectedIdx(idx);
        soundManager.playLift();
      } else {
        setSelectedIdx(null);
      }
      return;
    }

    const fromIdx = selectedIdx;
    const toIdx = idx;
    const fromPos = layout.positions[fromIdx];
    const toPos = layout.positions[toIdx];
    if (!fromPos || !toPos) return;

    const color = vessels[fromIdx].items[vessels[fromIdx].items.length - 1];
    setSelectedIdx(null);
    setActivePour({
      fromIdx,
      toIdx,
      fromPos,
      toPos,
      fromVessel: vessels[fromIdx],
      toVessel: vessels[toIdx],
      moveCount,
      color,
    });
  };

  const handleUndo = () => {
    if (activePour || dissolvingId || winBanner || history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setVessels(previous.vessels);
    setClearedCount(previous.clearedCount);
    setSelectedIdx(null);
    setShowFailModal(false);
    setMoves((m) => Math.max(0, m - 1));
    soundManager.playLift();
  };

  const handleRestart = () => {
    if (activePour) return;
    loadLevel(currentLevel, isChallengeMode ? challengeSeed : null);
  };

  const handleAddVessel = () => {
    if (activePour || dissolvingId || winBanner || extraAdded >= MAX_EXTRA_VESSELS) return;
    setHistory((prev) => [...prev, { vessels: cloneVessels(vessels), clearedCount }]);
    // Added buffer vessel inherits the level's exact uniform shape & capacity
    setVessels((prev) => [
      ...prev,
      { id: `extra-${Date.now()}-${extraAdded}`, shape: levelShape, items: [] },
    ]);
    setExtraAdded((c) => c + 1);
    setSelectedIdx(null);
    setShowFailModal(false);
    soundManager.playLift();
  };

  const handleToggleChallenge = () => {
    if (activePour) return;
    if (isChallengeMode) {
      loadLevel(currentLevel, null);
    } else {
      loadLevel(currentLevel, Date.now());
    }
  };

  const handleStartFromHome = () => {
    soundManager.playLift();
    if (isChallengeMode) {
      loadLevel(currentLevel, null);
    }
    markLevelOpened(currentLevel);
    setScreen('game');
  };

  const handleStartRandomFromHome = () => {
    soundManager.playLift();
    loadLevel(currentLevel, Date.now());
    setScreen('game');
  };

  const handleSelectLevelFromHome = (lvl) => {
    soundManager.playLift();
    loadLevel(lvl, null);
    persistState({ currentLevel: lvl });
  };

  const handleReturnHome = () => {
    if (activePour) return;
    clearTimeout(dissolveTimerRef.current);
    dissolveTimerRef.current = null;
    clearTimeout(winTimerRef.current);
    winTimerRef.current = null;
    if (winBanner) {
      goToHomeForNextLevel(winBanner.nextLvl);
      return;
    }
    setDissolvingId(null);
    setScreen('home');
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundManager.setEnabled(next);
      persistState({ soundEnabled: next });
      return next;
    });
  };

  const handleToggleVibration = (val) => {
    setVibrationEnabled(val);
    persistState({ vibrationEnabled: val });
  };

  const handleJumpLevel = (target) => {
    const safe = Math.max(1, Math.min(MAX_LEVEL, target));
    loadLevel(safe, null);
    persistState({ currentLevel: safe });
    setScreen('home');
  };

  const handleResetAllStats = () => {
    loadLevel(1, null);
    setHighestLevel(1);
    setOpenedLevels([]);
    setCompletedLevels([]);
    setCoins(50);
    setStats(DEFAULT_STATS);
    setScreen('home');
    persistState({
      currentLevel: 1,
      highestLevel: 1,
      openedLevels: [],
      completedLevels: [],
      coins: 50,
      stats: DEFAULT_STATS,
    });
  };

  const handleRateNow = async () => {
    setShowRateModal(false);
    setHasRated(true);
    persistState({ hasRated: true });
    try {
      const marketUrl = `market://details?id=${packageName}`;
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(
        canOpen ? marketUrl : `https://play.google.com/store/apps/details?id=${packageName}`
      );
    } catch {
      Alert.alert('Thank You!', 'Thanks for supporting Magic Sort 999.');
    }
  };

  const handleRateLater = () => {
    const nextStage = ratePromptStage + 1;
    const nextAt = Date.now() + getNextRateDelayMs(nextStage);
    setShowRateModal(false);
    setRatePromptStage(nextStage);
    setNextRatePromptAt(nextAt);
    persistState({ ratePromptStage: nextStage, nextRatePromptAt: nextAt });
  };

  const handleRateNever = () => {
    setShowRateModal(false);
    setHasRated(true);
    persistState({ hasRated: true });
  };

  const handleFinaleHome = () => {
    setShowFinaleModal(false);
    loadLevel(1, null);
    persistState({ currentLevel: 1 });
    setScreen('home');
  };

  const handleFinaleRandom = () => {
    setShowFinaleModal(false);
    loadLevel(1, Date.now());
    setScreen('game');
  };

  const handPos = tutorialTargetIdx !== null ? layout.positions[tutorialTargetIdx] : null;
  const clampedHandLeft = handPos
    ? Math.max(6, Math.min(boardSize.width - 78, handPos.centerX - 36))
    : 0;
  const clampedHandTop = handPos
    ? Math.min(boardSize.height - 62, handPos.y + layout.vesselH + 4)
    : 0;

  return (
    <SafeAreaProvider>
      <StatusBar
        barStyle="light-content"
        translucent={screen === 'home'}
        backgroundColor={screen === 'home' ? 'transparent' : '#061423'}
      />

      {screen === 'settings' ? (
        <SettingsScreen
          soundEnabled={soundEnabled}
          vibrationEnabled={vibrationEnabled}
          stats={stats}
          highestLevel={highestLevel}
          currentLevel={currentLevel}
          completedCount={completedLevels.length}
          trophyCount={earnedTrophiesCount}
          totalTrophies={TROPHIES.length}
          maxLevel={MAX_LEVEL}
          onToggleSound={handleToggleSound}
          onToggleVibration={handleToggleVibration}
          onRated={() => {
            setHasRated(true);
            persistState({ hasRated: true });
          }}
          onJumpLevel={handleJumpLevel}
          onResetStats={handleResetAllStats}
          onBack={() => setScreen('home')}
        />
      ) : hydrated && screen === 'home' ? (
        <HomeScreen
          currentLevel={currentLevel}
          highestLevel={highestLevel}
          maxLevel={MAX_LEVEL}
          openedLevels={openedLevels}
          completedLevels={completedLevels}
          coins={coins}
          nextMode={nextPreviewSpec.mode}
          nextVesselCount={nextPreviewSpec.filled + nextPreviewSpec.empty}
          nextCapacity={nextPreviewSpec.capacity}
          soundEnabled={soundEnabled}
          stats={stats}
          onStartLevel={handleStartFromHome}
          onStartRandom={handleStartRandomFromHome}
          onSelectLevel={handleSelectLevelFromHome}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => setScreen('settings')}
        />
      ) : (
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
          {/* Top Header Row */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Pressable
                onPress={handleReturnHome}
                style={styles.circleBtn}
                hitSlop={6}
                accessibilityLabel="Back to Home"
              >
                <Ionicons name="home-outline" size={16} color="#E0F2FE" />
              </Pressable>
              <View style={styles.coinPill}>
                <Ionicons name="sparkles" size={12} color="#FBBF24" />
                <Text style={styles.coinText}>{coins}</Text>
              </View>
            </View>

            <View style={[styles.levelPill, isChallengeMode && styles.challengePill]}>
              <Text style={styles.levelTitle}>
                {isChallengeMode ? 'CHALLENGE' : `LEVEL ${currentLevel}`}
              </Text>
              <Text style={styles.levelSub}>
                {levelMode === 'ball' ? '● BALLS' : '💧 WATER'} · {capacity}× · {clearedCount}/{initialFilledCount}
              </Text>
            </View>

            <View style={styles.headerRight}>
              <Pressable onPress={handleToggleSound} style={styles.circleBtn} hitSlop={6}>
                <Ionicons
                  name={soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
                  size={16}
                  color={soundEnabled ? '#22D3EE' : '#94A3B8'}
                />
              </Pressable>
              <Pressable onPress={handleRestart} style={styles.circleBtn} hitSlop={6}>
                <Ionicons name="refresh" size={16} color="#E0F2FE" />
              </Pressable>
              <Pressable onPress={() => setScreen('settings')} style={styles.circleBtn} hitSlop={6}>
                <Ionicons name="settings-outline" size={16} color="#E0F2FE" />
              </Pressable>
            </View>
          </View>

          {/* Main Playfield */}
          <View
            style={styles.board}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              if (width !== boardSize.width || height !== boardSize.height) {
                setBoardSize({ width, height });
              }
            }}
          >
            {hydrated && boardSize.width > 0 && boardSize.height > 0 && (
              <>
                {layout.positions.map((pos, idx) => {
                  const vessel = vessels[idx];
                  if (!vessel) return null;
                  const isSource = activePour?.fromIdx === idx;
                  const isDissolving = dissolvingId === vessel.id;
                  const dissolveColor = vessel.items[0] || '#22D3EE';

                  return (
                    <AnimatedVesselSlot
                      key={`${boardRunId}-${vessel.id}`}
                      pos={pos}
                      width={layout.vesselW}
                      height={layout.vesselH}
                      isSelected={selectedIdx === idx}
                      isDissolving={isDissolving}
                      dissolveColor={dissolveColor}
                    >
                      <Vessel
                        items={vessel.items}
                        capacity={capacity}
                        mode={levelMode}
                        shape={vessel.shape}
                        width={layout.vesselW}
                        height={layout.vesselH}
                        liftAmount={layout.liftAmount}
                        isSelected={selectedIdx === idx}
                        isHidden={isSource}
                        onPress={() => handleVesselPress(idx)}
                      />
                    </AnimatedVesselSlot>
                  );
                })}

                {activePour && (
                  <PourOverlay
                    pour={activePour}
                    layout={layout}
                    boardWidth={boardSize.width}
                    boardHeight={boardSize.height}
                    mode={levelMode}
                    capacity={capacity}
                    onComplete={() => finishPourRef.current?.()}
                  />
                )}

                {handPos && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.tutorialHand,
                      {
                        left: clampedHandLeft,
                        top: clampedHandTop,
                        transform: [{ translateY: handBounce }],
                      },
                    ]}
                  >
                    <Text style={styles.handEmoji}>👆</Text>
                    <View style={styles.handTag}>
                      <Text style={styles.handText}>
                        {selectedIdx === null ? 'TAP HERE' : 'POUR HERE'}
                      </Text>
                    </View>
                  </Animated.View>
                )}
              </>
            )}

            {winBanner && (
              <Pressable
                style={styles.winBannerWrap}
                onPress={() => goToHomeForNextLevel(winBanner.nextLvl)}
              >
                <Text style={styles.winBannerTitle}>🎉 {winBanner.clearedLabel}</Text>
                <Text style={styles.winBannerSub}>
                  {winBanner.moves} moves · +{winBanner.reward} sparks · Tap for Level {winBanner.nextLvl} →
                </Text>
              </Pressable>
            )}
          </View>

          {/* Bottom Action Bar */}
          <View style={styles.footer}>
            <Pressable
              style={[
                styles.actionBtn,
                (history.length === 0 || !!dissolvingId || !!winBanner) && styles.actionBtnDisabled,
              ]}
              onPress={handleUndo}
              disabled={history.length === 0 || !!dissolvingId || !!winBanner}
            >
              <Ionicons name="arrow-undo" size={14} color="#E0F2FE" />
              <Text style={styles.actionText}>UNDO</Text>
              {history.length > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{history.length}</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              style={[styles.actionBtn, isChallengeMode && styles.actionBtnActive]}
              onPress={handleToggleChallenge}
            >
              <Ionicons
                name={isChallengeMode ? 'book-outline' : 'shuffle'}
                size={14}
                color={isChallengeMode ? '#FFFFFF' : '#FBBF24'}
              />
              <Text style={styles.actionText}>
                {isChallengeMode ? 'STORY' : 'RANDOM'}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.actionBtn,
                (extraAdded >= MAX_EXTRA_VESSELS || !!dissolvingId || !!winBanner) &&
                  styles.actionBtnDisabled,
              ]}
              onPress={handleAddVessel}
              disabled={extraAdded >= MAX_EXTRA_VESSELS || !!dissolvingId || !!winBanner}
            >
              <Ionicons name="add-circle-outline" size={15} color="#34D399" />
              <Text style={styles.actionText}>VESSEL</Text>
              <View style={[styles.badge, extraAdded >= MAX_EXTRA_VESSELS && styles.badgeMuted]}>
                <Text style={styles.badgeText}>{MAX_EXTRA_VESSELS - extraAdded}</Text>
              </View>
            </Pressable>
          </View>

          <ConfettiBurst
            active={!!winBanner || showFinaleModal}
            width={boardSize.width}
            height={boardSize.height + 140}
            count={showFinaleModal ? 48 : 34}
          />
        </SafeAreaView>
      )}

      {/* Deadlock / Failure Modal */}
      <Modal transparent visible={showFailModal && screen === 'game'} animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.winEmoji}>🫙</Text>
            <Text style={styles.modalTitle}>No Moves Left!</Text>
            <Text style={styles.modalSubtitle}>
              Auto-restarting in {failCountdown}s…
            </Text>
            <View style={styles.modalBtnRow}>
              {extraAdded < MAX_EXTRA_VESSELS && (
                <Pressable style={styles.secondaryBtn} onPress={handleAddVessel}>
                  <Text style={styles.secondaryBtnText}>+ Add Vessel</Text>
                </Pressable>
              )}
              <Pressable style={styles.primaryBtn} onPress={handleRestart}>
                <Text style={styles.primaryBtnText}>Restart Now</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Level 999 Grand Finale WHOORAY! Modal */}
      <GrandFinaleModal
        visible={showFinaleModal}
        coins={coins}
        totalPours={stats.totalPours}
        trophyCount={earnedTrophiesCount}
        totalTrophies={TROPHIES.length}
        onReturnHomeLevelOne={handleFinaleHome}
        onPlayRandom={handleFinaleRandom}
      />

      {/* Scheduled Rate Us Modal */}
      <Modal transparent visible={showRateModal} animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: '#FBBF24' }]}>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Ionicons key={s} name="star" size={26} color="#FACC15" />
              ))}
            </View>
            <Text style={styles.modalTitle}>Enjoying Liquid & Marble Sort?</Text>
            <Text style={styles.modalSubtitle}>
              Your quick rating on Google Play helps us keep crafting more free puzzles and themes!
            </Text>

            <View style={styles.finaleBtnCol}>
              <Pressable style={styles.finalePrimaryBtn} onPress={() => void handleRateNow()}>
                <Ionicons name="star" size={17} color="#04111F" />
                <Text style={styles.finalePrimaryText}>Rate on Google Play</Text>
              </Pressable>

              <Pressable style={styles.secondaryBtnFull} onPress={handleRateLater}>
                <Text style={styles.secondaryBtnText}>Remind Me Later</Text>
              </Pressable>

              <Pressable onPress={handleRateNever} style={{ paddingTop: 6 }}>
                <Text style={styles.neverAskText}>Already rated / Don't ask again</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaProvider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#061423',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    minHeight: 58,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  coinText: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '800',
  },
  levelPill: {
    backgroundColor: '#0B253E',
    borderWidth: 1.5,
    borderColor: '#22D3EE',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignItems: 'center',
    elevation: 4,
  },
  challengePill: {
    backgroundColor: '#431407',
    borderColor: '#FB923C',
  },
  levelTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  levelSub: {
    color: '#67E8F9',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  headerRight: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 5,
  },
  circleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    flex: 1,
    position: 'relative',
  },
  tutorialHand: {
    position: 'absolute',
    width: 72,
    alignItems: 'center',
    zIndex: 600,
  },
  handEmoji: { fontSize: 28 },
  handTag: {
    backgroundColor: 'rgba(4, 17, 31, 0.92)',
    borderWidth: 1,
    borderColor: '#FACC15',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 1,
  },
  handText: {
    color: '#FACC15',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  winBannerWrap: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 18,
    backgroundColor: '#0B2239',
    borderWidth: 2,
    borderColor: '#34D399',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
    zIndex: 1300,
    elevation: 10,
  },
  winBannerTitle: {
    color: '#34D399',
    fontSize: 17,
    fontWeight: '900',
  },
  winBannerSub: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    backgroundColor: '#0B2239',
    borderWidth: 1.5,
    borderColor: '#1E466E',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    elevation: 4,
  },
  actionBtnActive: {
    backgroundColor: '#C2410C',
    borderColor: '#FDBA74',
  },
  actionBtnDisabled: {
    backgroundColor: '#081726',
    borderColor: '#152B42',
    opacity: 0.55,
  },
  actionText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  badge: {
    position: 'absolute',
    top: -7,
    right: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeMuted: {
    backgroundColor: '#475569',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 18, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#0B1F35',
    borderWidth: 1.5,
    borderColor: '#22D3EE',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  winEmoji: {
    fontSize: 42,
    marginBottom: 6,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  modalSubtitle: {
    color: '#94B8DA',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 16,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalBtnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#22D3EE',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#04111F',
    fontSize: 14,
    fontWeight: '900',
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#102C48',
    borderWidth: 1,
    borderColor: '#26537E',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnFull: {
    width: '100%',
    backgroundColor: '#102C48',
    borderWidth: 1,
    borderColor: '#26537E',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '700',
  },
  neverAskText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  finaleBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 20, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  finaleCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#0A2036',
    borderWidth: 2,
    borderColor: '#FBBF24',
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
    overflow: 'hidden',
  },
  rayHalo: {
    position: 'absolute',
    top: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 10,
    borderStyle: 'dashed',
    borderColor: '#FACC15',
    opacity: 0.25,
  },
  finaleTrophy: {
    fontSize: 66,
    marginBottom: 4,
  },
  finaleTitle: {
    color: '#FDE047',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 2,
  },
  finaleSub: {
    color: '#E0F2FE',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
  finaleStatRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginBottom: 18,
  },
  finaleStatBox: {
    flex: 1,
    backgroundColor: '#051526',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E466E',
    paddingVertical: 10,
    alignItems: 'center',
  },
  finaleStatVal: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  finaleStatLbl: {
    color: '#7EA5CC',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  finaleBtnCol: {
    width: '100%',
    gap: 10,
    alignItems: 'center',
  },
  finalePrimaryBtn: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#22D3EE',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalePrimaryText: {
    color: '#04111F',
    fontSize: 15,
    fontWeight: '900',
  },
  finaleSecondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#0F2A44',
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finaleSecondaryText: {
    color: '#FEF08A',
    fontSize: 14,
    fontWeight: '800',
  },
});

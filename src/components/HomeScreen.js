// src/components/HomeScreen.js
import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

const NUM_COLUMNS = 4;
const TILE_GAP = 8;

// Shared trophy catalog — every 100 levels + 999 finale unlocks strictly on completion
export const TROPHIES = [
  { id: 'first', icon: '💧', accent: '#38BDF8', title: 'First Pour', desc: 'Clear Level 1', req: (ctx) => ctx.completedSet.has(1) || ctx.stats.totalWins >= 1 },
  { id: 'ten', icon: '🧪', accent: '#34D399', title: 'Lab Apprentice', desc: 'Clear Level 10', req: (ctx) => ctx.completedSet.has(10) },
  { id: 'balls', icon: '🔮', accent: '#A78BFA', title: 'Sphere Sorter', desc: 'Win 3 Ball levels', req: (ctx) => ctx.stats.ballWins >= 3 },
  { id: 'random', icon: '🔀', accent: '#FB923C', title: 'Chaos Handler', desc: 'Clear 3 Random boards', req: (ctx) => ctx.stats.challengeWins >= 3 },
  { id: 'fifty', icon: '⭐', accent: '#FACC15', title: 'Rising Prism', desc: 'Clear Level 50', req: (ctx) => ctx.completedSet.has(50) },
  { id: 'l100', icon: '🥉', accent: '#F59E0B', title: 'Century Clear (100)', desc: 'Clear Level 100', req: (ctx) => ctx.completedSet.has(100) },
  { id: 'l200', icon: '🥈', accent: '#CBD5E1', title: 'Twin Century (200)', desc: 'Clear Level 200', req: (ctx) => ctx.completedSet.has(200) },
  { id: 'l300', icon: '🏅', accent: '#38BDF8', title: 'Spectrum Ace (300)', desc: 'Clear Level 300', req: (ctx) => ctx.completedSet.has(300) },
  { id: 'l400', icon: '🎖️', accent: '#2DD4BF', title: 'Cascade Sage (400)', desc: 'Clear Level 400', req: (ctx) => ctx.completedSet.has(400) },
  { id: 'l500', icon: '💠', accent: '#22D3EE', title: 'Halfway Legend (500)', desc: 'Clear Level 500', req: (ctx) => ctx.completedSet.has(500) },
  { id: 'l600', icon: '🔷', accent: '#60A5FA', title: 'Aqua Sovereign (600)', desc: 'Clear Level 600', req: (ctx) => ctx.completedSet.has(600) },
  { id: 'l700', icon: '💎', accent: '#818CF8', title: 'Crystal Keeper (700)', desc: 'Clear Level 700', req: (ctx) => ctx.completedSet.has(700) },
  { id: 'l800', icon: '🌟', accent: '#F472B6', title: 'Nebula Chemist (800)', desc: 'Clear Level 800', req: (ctx) => ctx.completedSet.has(800) },
  { id: 'l900', icon: '👑', accent: '#FBBF24', title: 'Mythic Master (900)', desc: 'Clear Level 900', req: (ctx) => ctx.completedSet.has(900) },
  { id: 'l999', icon: '🏆', accent: '#FDE047', title: 'Grand Champion (999)', desc: 'Complete all 999 levels', req: (ctx) => ctx.completedSet.has(999) },
];

const BUBBLES = [
  { left: 0.08, size: 12, dur: 9500, delay: 0, color: '#22D3EE' },
  { left: 0.22, size: 18, dur: 12500, delay: 1800, color: '#34D399' },
  { left: 0.38, size: 8, dur: 8200, delay: 700, color: '#67E8F9' },
  { left: 0.56, size: 16, dur: 11200, delay: 2400, color: '#FBBF24' },
  { left: 0.72, size: 11, dur: 9800, delay: 1200, color: '#22D3EE' },
  { left: 0.86, size: 20, dur: 14000, delay: 300, color: '#38BDF8' },
  { left: 0.93, size: 9, dur: 8900, delay: 3100, color: '#FB7185' },
  { left: 0.14, size: 7, dur: 7600, delay: 2900, color: '#A5F3FC' },
];

const LevelTile = memo(function LevelTile({
  lvl,
  unlocked,
  isCurrent,
  isOpened,
  isCleared,
  size,
  marginRight,
  marginBottom,
  onPress,
}) {
  const isMilestone = lvl % 100 === 0 || lvl === 999;
  const label = !unlocked
    ? isMilestone ? `★ ${lvl}` : `LVL ${lvl}`
    : isCleared
    ? '✓ DONE'
    : isOpened
    ? isCurrent ? 'RESUME' : 'OPENED'
    : isCurrent
    ? 'NEXT'
    : 'PLAY';

  return (
    <Pressable
      disabled={!unlocked}
      onPress={() => onPress(lvl)}
      style={[
        styles.levelTile,
        { width: size, height: size, marginRight, marginBottom },
        isMilestone && !unlocked && styles.levelTileMilestoneLocked,
        isOpened && !isCleared && styles.levelTileOpened,
        isCleared && styles.levelTileCleared,
        isCurrent && unlocked && styles.levelTileCurrent,
        !unlocked && !isMilestone && styles.levelTileLocked,
      ]}
    >
      {isMilestone && (
        <View style={styles.milestoneDot}>
          <Text style={{ fontSize: 10 }}>{isCleared ? '🏆' : '★'}</Text>
        </View>
      )}
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.levelTileNum, !unlocked && styles.levelTileNumLocked]}
      >
        {unlocked ? lvl : '🔒'}
      </Text>
      <Text style={[styles.levelTileTag, isCurrent && unlocked && { color: '#04111F' }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
});

// Original animated bioluminescent wallpaper (drifting aurora ribbons + rising bubbles)
function PrismLabBackdrop({ width, height }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;
  const bubbleAnims = useRef(BUBBLES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: 6800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: 6800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: 9200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: 9200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const bubbleLoops = bubbleAnims.map((anim, i) => {
      const cfg = BUBBLES[i];
      return Animated.loop(
        Animated.sequence([
          Animated.delay(cfg.delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: cfg.dur,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    });

    loopA.start();
    loopB.start();
    bubbleLoops.forEach((l) => l.start());
    return () => {
      loopA.stop();
      loopB.stop();
      bubbleLoops.forEach((l) => l.stop());
    };
  }, [driftA, driftB, bubbleAnims]);

  const bgGradId = `plBg_${uid}`;
  const orbCyanId = `plOrbC_${uid}`;
  const orbEmerId = `plOrbE_${uid}`;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Base midnight ocean gradient + subtle geometric lab grid */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={bgGradId} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0%" stopColor="#03101D" />
            <Stop offset="48%" stopColor="#072034" />
            <Stop offset="100%" stopColor="#041522" />
          </LinearGradient>
          <RadialGradient id={orbCyanId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#22D3EE" stopOpacity={0.32} />
            <Stop offset="65%" stopColor="#0284C7" stopOpacity={0.08} />
            <Stop offset="100%" stopColor="#0284C7" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={orbEmerId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#34D399" stopOpacity={0.26} />
            <Stop offset="65%" stopColor="#059669" stopOpacity={0.06} />
            <Stop offset="100%" stopColor="#059669" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width={width} height={height} fill={`url(#${bgGradId})`} />

        {/* Subtle minimalist dot matrix */}
        {Array.from({ length: 11 }, (_, r) =>
          Array.from({ length: 7 }, (_, c) => (
            <Circle
              key={`${r}-${c}`}
              cx={((c + 0.5) / 7) * width}
              cy={((r + 0.5) / 11) * height}
              r={1.3}
              fill="#67E8F9"
              fillOpacity={0.12}
            />
          ))
        )}

        {/* Ambient bioluminescent halos */}
        <Circle cx={width * 0.2} cy={height * 0.24} r={width * 0.52} fill={`url(#${orbCyanId})`} />
        <Circle cx={width * 0.84} cy={height * 0.62} r={width * 0.56} fill={`url(#${orbEmerId})`} />
      </Svg>

      {/* Slowly drifting translucent prism light ribbons */}
      <Animated.View
        style={{
          position: 'absolute',
          left: -width * 0.35,
          top: height * 0.14,
          width: width * 1.7,
          height: 110,
          borderRadius: 55,
          backgroundColor: '#0EA5E9',
          opacity: 0.08,
          transform: [
            { rotate: '-18deg' },
            {
              translateY: driftA.interpolate({
                inputRange: [0, 1],
                outputRange: [-24, 32],
              }),
            },
            {
              scaleX: driftA.interpolate({
                inputRange: [0, 1],
                outputRange: [0.92, 1.08],
              }),
            },
          ],
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: -width * 0.25,
          top: height * 0.56,
          width: width * 1.5,
          height: 92,
          borderRadius: 46,
          backgroundColor: '#10B981',
          opacity: 0.075,
          transform: [
            { rotate: '14deg' },
            {
              translateY: driftB.interpolate({
                inputRange: [0, 1],
                outputRange: [26, -28],
              }),
            },
          ],
        }}
      />

      {/* Rising translucent lab bubbles */}
      {BUBBLES.map((b, i) => {
        const anim = bubbleAnims[i];
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: b.left * width,
              bottom: -28,
              width: b.size,
              height: b.size,
              borderRadius: b.size / 2,
              borderWidth: 1.2,
              borderColor: b.color,
              backgroundColor: b.color,
              opacity: anim.interpolate({
                inputRange: [0, 0.12, 0.85, 1],
                outputRange: [0, 0.24, 0.18, 0],
              }),
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -(height + 60)],
                  }),
                },
                {
                  translateX: anim.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0, i % 2 === 0 ? 14 : -14, 0],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

// Original centerpiece: 3 sleek fanned glass cylinders with animated orbit ring
function PrismTrioEmblem({ size }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bob = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: -8,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const sLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    bLoop.start();
    sLoop.start();
    return () => {
      bLoop.stop();
      sLoop.stop();
    };
  }, [bob, spin]);

  const clipL = `triL_${uid}`;
  const clipC = `triC_${uid}`;
  const clipR = `triR_${uid}`;
  const sheen = `triS_${uid}`;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Slow rotating geometric orbital ring */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size * 0.96,
          height: size * 0.96,
          borderRadius: (size * 0.96) / 2,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: '#22D3EE',
          opacity: 0.28,
          transform: [
            {
              rotate: spin.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '360deg'],
              }),
            },
          ],
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: -5,
            left: '50%',
            marginLeft: -5,
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: '#34D399',
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: -4,
            left: '50%',
            marginLeft: -4,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: '#FBBF24',
          }}
        />
      </Animated.View>

      {/* Fanned laboratory cylinders */}
      <Animated.View style={{ width: size * 0.9, height: size * 0.88, transform: [{ translateY: bob }] }}>
        <Svg width="100%" height="100%" viewBox="0 0 240 230">
          <Defs>
            <ClipPath id={clipL}>
              <Rect x="38" y="48" width="46" height="132" rx="23" />
            </ClipPath>
            <ClipPath id={clipC}>
              <Rect x="97" y="26" width="46" height="156" rx="23" />
            </ClipPath>
            <ClipPath id={clipR}>
              <Rect x="156" y="54" width="46" height="126" rx="23" />
            </ClipPath>
            <LinearGradient id={sheen} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.22} />
              <Stop offset="30%" stopColor="#FFFFFF" stopOpacity={0.02} />
              <Stop offset="100%" stopColor="#67E8F9" stopOpacity={0.14} />
            </LinearGradient>
          </Defs>

          {/* Floating glass platform shadow */}
          <Ellipse cx="120" cy="202" rx="92" ry="11" fill="#020B14" fillOpacity={0.65} />
          <Ellipse cx="120" cy="200" rx="84" ry="8" fill="none" stroke="#22D3EE" strokeOpacity={0.45} strokeWidth={1.6} />

          {/* Left cylinder (tilted -11 deg) */}
          <G transform="rotate(-11 61 124)">
            <Rect x="38" y="48" width="46" height="132" rx="23" fill="#0A2238" fillOpacity={0.65} />
            <G clipPath={`url(#${clipL})`}>
              <Rect x="34" y="136" width="54" height="50" fill="#FB7185" />
              <Rect x="34" y="96" width="54" height="40" fill="#FBBF24" />
              <Ellipse cx="61" cy="96" rx="24" ry="5" fill="#FEF08A" fillOpacity={0.85} />
            </G>
            <Rect x="38" y="48" width="46" height="132" rx="23" fill={`url(#${sheen})`} stroke="#A5F3FC" strokeOpacity={0.82} strokeWidth={2.5} />
            <Ellipse cx="61" cy="48" rx="23" ry="5.5" fill="#FFFFFF" fillOpacity={0.1} stroke="#CFFAFE" strokeOpacity={0.9} strokeWidth={2} />
          </G>

          {/* Right cylinder (tilted +11 deg) */}
          <G transform="rotate(11 179 124)">
            <Rect x="156" y="54" width="46" height="126" rx="23" fill="#0A2238" fillOpacity={0.65} />
            <G clipPath={`url(#${clipR})`}>
              <Rect x="152" y="134" width="54" height="50" fill="#2563EB" />
              <Circle cx="179" cy="118" r="15" fill="#22D3EE" />
              <Ellipse cx="173" cy="112" rx="5" ry="3" fill="#FFFFFF" fillOpacity={0.6} />
              <Circle cx="179" cy="88" r="15" fill="#34D399" />
              <Ellipse cx="173" cy="82" rx="5" ry="3" fill="#FFFFFF" fillOpacity={0.6} />
            </G>
            <Rect x="156" y="54" width="46" height="126" rx="23" fill={`url(#${sheen})`} stroke="#A5F3FC" strokeOpacity={0.82} strokeWidth={2.5} />
            <Ellipse cx="179" cy="54" rx="23" ry="5.5" fill="#FFFFFF" fillOpacity={0.1} stroke="#CFFAFE" strokeOpacity={0.9} strokeWidth={2} />
          </G>

          {/* Center tall hero cylinder */}
          <G>
            <Rect x="97" y="26" width="46" height="156" rx="23" fill="#081C2E" fillOpacity={0.7} />
            <G clipPath={`url(#${clipC})`}>
              <Rect x="93" y="142" width="54" height="46" fill="#059669" />
              <Rect x="93" y="102" width="54" height="40" fill="#34D399" />
              <Rect x="93" y="68" width="54" height="34" fill="#22D3EE" />
              <Ellipse cx="120" cy="68" rx="24" ry="5.5" fill="#CFFAFE" fillOpacity={0.88} />
              <Circle cx="114" cy="122" r="2.5" fill="#FFFFFF" fillOpacity={0.55} />
              <Circle cx="127" cy="90" r="2" fill="#FFFFFF" fillOpacity={0.55} />
            </G>
            <Rect x="97" y="26" width="46" height="156" rx="23" fill={`url(#${sheen})`} stroke="#E0F2FE" strokeOpacity={0.92} strokeWidth={2.8} />
            <Ellipse cx="120" cy="26" rx="23" ry="5.5" fill="#FFFFFF" fillOpacity={0.12} stroke="#E0F2FE" strokeOpacity={0.95} strokeWidth={2.2} />
            <Rect x="106" y="42" width="5" height="106" rx="2.5" fill="#FFFFFF" fillOpacity={0.28} />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

export default function HomeScreen({
  currentLevel,
  highestLevel,
  maxLevel = 999,
  openedLevels = [],
  completedLevels = [],
  coins,
  nextMode = 'water',
  nextVesselCount = 4,
  soundEnabled,
  stats,
  onStartLevel,
  onStartRandom,
  onSelectLevel,
  onToggleSound,
  onOpenSettings,
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'levels' | 'trophies'
  const [showCoinInfo, setShowCoinInfo] = useState(false);

  const levelsListRef = useRef(null);
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const playPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const sLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(1400),
        Animated.timing(shimmerAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    const pLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(playPulse, {
          toValue: 1.1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(playPulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    sLoop.start();
    pLoop.start();
    return () => {
      sLoop.stop();
      pLoop.stop();
    };
  }, [shimmerAnim, playPulse]);

  const openedSet = useMemo(() => new Set(openedLevels), [openedLevels]);
  const completedSet = useMemo(() => new Set(completedLevels), [completedLevels]);

  const earnedTrophiesCount = useMemo(
    () => TROPHIES.filter((t) => t.req({ completedSet, stats })).length,
    [completedSet, stats]
  );

  const allLevels = useMemo(
    () => Array.from({ length: maxLevel }, (_, i) => i + 1),
    [maxLevel]
  );

  const tileSize = useMemo(
    () => Math.max(52, Math.floor((width - 64 - TILE_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS)),
    [width]
  );
  const rowHeight = tileSize + TILE_GAP;
  const rowCount = Math.ceil(maxLevel / NUM_COLUMNS);
  const initialRow = Math.max(
    0,
    Math.min(rowCount - 1, Math.floor((currentLevel - 1) / NUM_COLUMNS) - 1)
  );

  const getItemLayout = useCallback(
    (_data, rowIndex) => ({
      length: rowHeight,
      offset: rowHeight * rowIndex,
      index: rowIndex,
    }),
    [rowHeight]
  );

  const handlePickLevel = useCallback(
    (lvl) => {
      setActiveTab('home');
      onSelectLevel(lvl);
    },
    [onSelectLevel]
  );

  const scrollToLevel = useCallback(
    (lvl) => {
      const clamped = Math.max(1, Math.min(maxLevel, lvl));
      const rowIdx = Math.floor((clamped - 1) / NUM_COLUMNS);
      levelsListRef.current?.scrollToOffset({
        offset: rowIdx * rowHeight,
        animated: true,
      });
    },
    [maxLevel, rowHeight]
  );

  const renderLevelItem = useCallback(
    ({ item: lvl, index }) => {
      const isCompleted = completedSet.has(lvl);
      const isOpened = openedSet.has(lvl);
      const isCurrent = lvl === currentLevel;
      const unlocked = lvl === 1 || lvl <= highestLevel || isCompleted || isOpened;

      return (
        <LevelTile
          lvl={lvl}
          unlocked={unlocked}
          isCurrent={isCurrent}
          isOpened={isOpened}
          isCleared={isCompleted}
          size={tileSize}
          marginRight={index % NUM_COLUMNS === NUM_COLUMNS - 1 ? 0 : TILE_GAP}
          marginBottom={TILE_GAP}
          onPress={handlePickLevel}
        />
      );
    },
    [highestLevel, currentLevel, completedSet, openedSet, tileSize, handlePickLevel]
  );

  const jumpTargets = useMemo(() => {
    const raw = [1, 200, 500, 800, maxLevel];
    return raw.filter((v, i, arr) => v >= 1 && v <= maxLevel && arr.indexOf(v) === i);
  }, [maxLevel]);

  const progressRatio = Math.min(1, completedLevels.length / maxLevel);
  const emblemSize = Math.min(width * 0.68, height * 0.34, 260);
  const barWidth = Math.min(width - 36, 360);

  return (
    <View style={styles.root}>
      {/* Custom Animated Bioluminescent Prism Wallpaper */}
      <PrismLabBackdrop width={width} height={height} />

      {/* Top Minimal Header */}
      <View style={[styles.topBar, { paddingTop: Math.max(10, insets.top + 8) }]}>
        <Pressable style={styles.coinChip} onPress={() => setShowCoinInfo(true)}>
          <Ionicons name="sparkles" size={14} color="#FBBF24" />
          <Text style={styles.coinValue}>{coins}</Text>
        </Pressable>

        <Pressable style={styles.trophyChip} onPress={() => setActiveTab('trophies')}>
          <Ionicons name="trophy" size={14} color="#FBBF24" />
          <Text style={styles.trophyChipText}>
            {earnedTrophiesCount}/{TROPHIES.length}
          </Text>
        </Pressable>

        <View style={styles.topRightRow}>
          <Pressable
            onPress={onToggleSound}
            style={styles.iconBtn}
            accessibilityLabel="Toggle Sound"
          >
            <Ionicons
              name={soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
              size={20}
              color={soundEnabled ? '#22D3EE' : '#94A3B8'}
            />
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            style={styles.iconBtn}
            accessibilityLabel="Open Settings"
          >
            <Ionicons name="settings-outline" size={20} color="#E2E8F0" />
          </Pressable>
        </View>
      </View>

      {/* Main Home Hub */}
      {activeTab === 'home' && (
        <View style={styles.homeStage}>
          {/* Title Block */}
          <View style={styles.brandWrap}>
            <Text style={styles.brandTitle}>MAGIC SORT</Text>
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText}>CHAMPION EDITION</Text>
            </View>
          </View>

          {/* Animated Prism Cylinder Centerpiece */}
          <View style={styles.emblemWrap}>
            <PrismTrioEmblem size={emblemSize} />
          </View>

          {/* Original Animated Level Launch Bar */}
          <View style={[styles.launchArea, { width: barWidth }]}>
            <Pressable
              onPress={onStartLevel}
              style={({ pressed }) => [styles.levelDock, pressed && styles.dockPressed]}
            >
              {/* Diagonal shimmer beam sweeping smoothly across the dock */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.shimmerBeam,
                  {
                    transform: [
                      {
                        translateX: shimmerAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-140, barWidth + 100],
                        }),
                      },
                      { rotate: '22deg' },
                    ],
                  },
                ]}
              />

              <View style={styles.dockTopRow}>
                <View style={styles.dockTextBlock}>
                  <Text style={styles.dockEyebrow}>
                    {openedSet.has(currentLevel) && !completedSet.has(currentLevel)
                      ? 'RESUME STAGE'
                      : 'READY TO SORT'}
                  </Text>
                  <Text style={styles.dockLevelTitle}>LEVEL {currentLevel}</Text>
                  <View style={styles.dockMetaRow}>
                    <View style={styles.metaPill}>
                      <Ionicons
                        name={nextMode === 'ball' ? 'ellipse' : 'water'}
                        size={11}
                        color={nextMode === 'ball' ? '#A78BFA' : '#22D3EE'}
                      />
                      <Text style={styles.metaPillText}>
                        {nextMode === 'ball' ? 'BALLS' : 'WATER'}
                      </Text>
                    </View>
                    <View style={styles.metaPill}>
                      <Ionicons name="flask-outline" size={11} color="#34D399" />
                      <Text style={styles.metaPillText}>{nextVesselCount} VESSELS</Text>
                    </View>
                  </View>
                </View>

                <Animated.View
                  style={[styles.playOrb, { transform: [{ scale: playPulse }] }]}
                >
                  <Ionicons name="play" size={26} color="#04111F" style={{ marginLeft: 3 }} />
                </Animated.View>
              </View>

              {/* Progress Track across all 999 levels */}
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.max(progressRatio * 100, 1)}%` }]} />
              </View>
              <Text style={styles.progressLabel}>
                {completedLevels.length} / {maxLevel} levels cleared ({Math.round(progressRatio * 100)}%)
              </Text>
            </Pressable>

            {/* Secondary action row: Random Challenge + Quick Stats */}
            <View style={styles.subActionRow}>
              <Pressable
                style={({ pressed }) => [styles.randomBtn, pressed && styles.dockPressed]}
                onPress={onStartRandom}
              >
                <Ionicons name="shuffle" size={18} color="#FBBF24" />
                <Text style={styles.randomBtnText}>Random Challenge</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.quickLevelsBtn, pressed && styles.dockPressed]}
                onPress={() => setActiveTab('levels')}
              >
                <Ionicons name="grid-outline" size={17} color="#22D3EE" />
                <Text style={styles.quickLevelsText}>All Levels</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Levels Picker Tab — Virtualized 1..999 Grid */}
      {activeTab === 'levels' && (
        <View style={styles.overlayPanel}>
          <Text style={styles.panelTitle}>Level Map</Text>
          <Text style={styles.panelSub}>
            Cleared: {completedLevels.length} · Opened: {openedLevels.length} · Total: {maxLevel}
          </Text>

          <View style={styles.quickJumpRow}>
            <Pressable
              style={[styles.quickJumpChip, styles.quickJumpCurrent]}
              onPress={() => scrollToLevel(currentLevel)}
            >
              <Text style={styles.quickJumpCurrentText}>Now ({currentLevel})</Text>
            </Pressable>
            {jumpTargets.map((target) => (
              <Pressable
                key={target}
                style={styles.quickJumpChip}
                onPress={() => scrollToLevel(target)}
              >
                <Text style={styles.quickJumpText}>{target}</Text>
              </Pressable>
            ))}
          </View>

          <FlatList
            ref={levelsListRef}
            data={allLevels}
            keyExtractor={(item) => String(item)}
            numColumns={NUM_COLUMNS}
            renderItem={renderLevelItem}
            extraData={`${currentLevel}-${highestLevel}-${openedLevels.length}-${completedLevels.length}`}
            getItemLayout={getItemLayout}
            initialScrollIndex={initialRow}
            initialNumToRender={8}
            maxToRenderPerBatch={12}
            windowSize={7}
            removeClippedSubviews={true}
            showsVerticalScrollIndicator={true}
            style={styles.levelsList}
            contentContainerStyle={styles.levelsListContent}
            columnWrapperStyle={styles.levelsColumnWrapper}
            onScrollToIndexFailed={() => {
              levelsListRef.current?.scrollToOffset({
                offset: initialRow * rowHeight,
                animated: false,
              });
            }}
          />
        </View>
      )}

      {/* Trophies Tab — Milestone trophy every 100 levels + 999 Grand Trophy */}
      {activeTab === 'trophies' && (
        <View style={styles.overlayPanel}>
          <Text style={styles.panelTitle}>Trophy Cabinet</Text>
          <Text style={styles.panelSub}>
            Unlocked {earnedTrophiesCount} of {TROPHIES.length} · Milestone trophy every 100 levels
          </Text>

          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.statBig}>{highestLevel}</Text>
              <Text style={styles.statLabel}>Frontier</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statBig, { color: '#34D399' }]}>{completedLevels.length}</Text>
              <Text style={styles.statLabel}>Cleared</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statBig, { color: '#22D3EE' }]}>{stats.totalPours}</Text>
              <Text style={styles.statLabel}>Pours</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.trophyList} showsVerticalScrollIndicator={false}>
            {TROPHIES.map((t) => {
              const earned = t.req({ completedSet, stats });
              return (
                <View
                  key={t.id}
                  style={[
                    styles.trophyCard,
                    earned ? { borderColor: t.accent } : styles.trophyCardLocked,
                  ]}
                >
                  <View
                    style={[
                      styles.trophyIconCircle,
                      {
                        borderColor: earned ? t.accent : '#284563',
                        backgroundColor: earned ? '#0F2A44' : '#081829',
                      },
                    ]}
                  >
                    <Text style={styles.trophyIcon}>{earned ? t.icon : '🔒'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trophyTitle}>{t.title}</Text>
                    <Text style={styles.trophyDesc}>{t.desc}</Text>
                  </View>
                  <View
                    style={[
                      styles.trophyStatusPill,
                      earned && { backgroundColor: t.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.trophyBadge,
                        earned && { color: '#04111F' },
                      ]}
                    >
                      {earned ? 'EARNED' : 'LOCKED'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Floating Modern Glass Pill Bottom Nav */}
      <View style={[styles.navOuter, { paddingBottom: Math.max(10, insets.bottom + 6) }]}>
        <View style={styles.navPill}>
          <Pressable
            style={[styles.navTab, activeTab === 'levels' && styles.navTabActive]}
            onPress={() => setActiveTab('levels')}
          >
            <Ionicons
              name={activeTab === 'levels' ? 'grid' : 'grid-outline'}
              size={20}
              color={activeTab === 'levels' ? '#04111F' : '#8DB3D6'}
            />
            <Text style={[styles.navLabel, activeTab === 'levels' && styles.navLabelActive]}>
              Levels
            </Text>
          </Pressable>

          <Pressable
            style={[styles.navTab, activeTab === 'home' && styles.navTabActive]}
            onPress={() => setActiveTab('home')}
          >
            <Ionicons
              name={activeTab === 'home' ? 'prism' : 'prism-outline'}
              size={20}
              color={activeTab === 'home' ? '#04111F' : '#8DB3D6'}
            />
            <Text style={[styles.navLabel, activeTab === 'home' && styles.navLabelActive]}>
              Home
            </Text>
          </Pressable>

          <Pressable
            style={[styles.navTab, activeTab === 'trophies' && styles.navTabActive]}
            onPress={() => setActiveTab('trophies')}
          >
            <Ionicons
              name={activeTab === 'trophies' ? 'trophy' : 'trophy-outline'}
              size={20}
              color={activeTab === 'trophies' ? '#04111F' : '#8DB3D6'}
            />
            <Text style={[styles.navLabel, activeTab === 'trophies' && styles.navLabelActive]}>
              Trophies
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Coins Info Modal */}
      <Modal transparent visible={showCoinInfo} animationType="fade">
        <Pressable style={styles.coinModalBackdrop} onPress={() => setShowCoinInfo(false)}>
          <View style={styles.coinModalCard}>
            <Ionicons name="sparkles" size={34} color="#FBBF24" />
            <Text style={styles.panelTitle}>{coins} Sparks</Text>
            <Text style={[styles.panelSub, { marginBottom: 14 }]}>
              Earn +15 per story level cleared and +25 per Random Challenge victory.
            </Text>
            <Pressable style={styles.coinOkBtn} onPress={() => setShowCoinInfo(false)}>
              <Text style={styles.coinOkText}>Close</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#04111F',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    zIndex: 20,
    gap: 8,
  },
  coinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  coinValue: {
    color: '#FEF08A',
    fontSize: 14,
    fontWeight: '900',
  },
  trophyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  trophyChipText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '800',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 14,
  },
  brandWrap: {
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    color: '#F0F9FF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 3,
  },
  brandBadge: {
    backgroundColor: '#0C2D48',
    borderWidth: 1,
    borderColor: '#22D3EE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  brandBadgeText: {
    color: '#67E8F9',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  emblemWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchArea: {
    gap: 10,
  },
  levelDock: {
    backgroundColor: '#0A2138',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#22D3EE',
    paddingHorizontal: 18,
    paddingVertical: 14,
    overflow: 'hidden',
    elevation: 8,
  },
  dockPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  shimmerBeam: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 56,
    backgroundColor: '#67E8F9',
    opacity: 0.12,
  },
  dockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dockTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  dockEyebrow: {
    color: '#67E8F9',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  dockLevelTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0.6,
    marginVertical: 2,
  },
  dockMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#051526',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#193B5C',
  },
  metaPillText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
  },
  playOrb: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#22D3EE',
    borderWidth: 3,
    borderColor: '#A5F3FC',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#041220',
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  progressLabel: {
    color: '#7EA5CC',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 5,
    textAlign: 'right',
  },
  subActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  randomBtn: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 14,
    paddingVertical: 11,
  },
  randomBtnText: {
    color: '#FEF08A',
    fontSize: 13,
    fontWeight: '800',
  },
  quickLevelsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0B2239',
    borderWidth: 1,
    borderColor: '#1E466E',
    borderRadius: 14,
    paddingVertical: 11,
  },
  quickLevelsText: {
    color: '#E0F2FE',
    fontSize: 13,
    fontWeight: '800',
  },
  overlayPanel: {
    flex: 1,
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 10,
    backgroundColor: '#091B2E',
    borderWidth: 1.5,
    borderColor: '#1D4266',
    borderRadius: 22,
    padding: 16,
  },
  panelTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  panelSub: {
    color: '#86A9CB',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  quickJumpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
    marginBottom: 10,
  },
  quickJumpChip: {
    flex: 1,
    backgroundColor: '#0D2640',
    borderWidth: 1,
    borderColor: '#1E466E',
    borderRadius: 999,
    paddingVertical: 5,
    alignItems: 'center',
  },
  quickJumpCurrent: {
    flex: 1.55,
    backgroundColor: '#0E7490',
    borderColor: '#67E8F9',
  },
  quickJumpText: {
    color: '#BAE6FD',
    fontSize: 10,
    fontWeight: '800',
  },
  quickJumpCurrentText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  levelsList: {
    flex: 1,
  },
  levelsListContent: {
    paddingBottom: 12,
  },
  levelsColumnWrapper: {
    justifyContent: 'flex-start',
  },
  levelTile: {
    backgroundColor: '#0F2A44',
    borderWidth: 1.5,
    borderColor: '#25527A',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  levelTileMilestoneLocked: {
    backgroundColor: '#162438',
    borderColor: '#854D0E',
    opacity: 0.85,
  },
  levelTileOpened: {
    backgroundColor: '#0C4A6E',
    borderColor: '#38BDF8',
  },
  levelTileCleared: {
    backgroundColor: '#064E3B',
    borderColor: '#34D399',
  },
  levelTileCurrent: {
    backgroundColor: '#22D3EE',
    borderColor: '#FDE047',
  },
  levelTileLocked: {
    backgroundColor: '#071423',
    borderColor: '#172E47',
    opacity: 0.65,
  },
  milestoneDot: {
    position: 'absolute',
    top: 3,
    right: 4,
  },
  levelTileNum: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  levelTileNumLocked: {
    fontSize: 15,
  },
  levelTileTag: {
    color: '#E0F2FE',
    fontSize: 8.5,
    fontWeight: '800',
    marginTop: 2,
  },
  statRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#051423',
    borderWidth: 1,
    borderColor: '#1A3A5B',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statBig: {
    color: '#FBBF24',
    fontSize: 20,
    fontWeight: '900',
  },
  statLabel: {
    color: '#7EA5CC',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  trophyList: {
    gap: 8,
    paddingBottom: 10,
  },
  trophyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C233A',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 11,
    gap: 10,
  },
  trophyCardLocked: {
    borderColor: '#1A334E',
    backgroundColor: '#071626',
    opacity: 0.72,
  },
  trophyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyIcon: {
    fontSize: 21,
  },
  trophyTitle: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '800',
  },
  trophyDesc: {
    color: '#86A9CB',
    fontSize: 11,
    marginTop: 1,
  },
  trophyStatusPill: {
    backgroundColor: '#112942',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  trophyBadge: {
    color: '#64748B',
    fontSize: 9.5,
    fontWeight: '900',
  },
  navOuter: {
    paddingHorizontal: 18,
    paddingTop: 4,
  },
  navPill: {
    flexDirection: 'row',
    backgroundColor: '#0A1E33',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#1D4266',
    padding: 5,
    gap: 6,
    elevation: 6,
  },
  navTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 22,
  },
  navTabActive: {
    backgroundColor: '#22D3EE',
  },
  navLabel: {
    color: '#8DB3D6',
    fontSize: 12,
    fontWeight: '800',
  },
  navLabelActive: {
    color: '#04111F',
    fontWeight: '900',
  },
  coinModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 12, 22, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  coinModalCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#0B1F35',
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  coinOkBtn: {
    backgroundColor: '#22D3EE',
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 10,
  },
  coinOkText: {
    color: '#04111F',
    fontSize: 14,
    fontWeight: '900',
  },
});
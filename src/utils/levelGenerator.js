import { CAPACITY, COLOR_KEYS, SHAPES } from '../constants/gameData';

// Deterministic seed randomizer for consistent 999-level progression
function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function generateLevel(levelNum) {
  let seed = levelNum * 1234.567 + 42;

  // 1. Determine Difficulty Parameters based on Level 1 to 999
  let colorCount = 2;
  let emptyTubes = 1;
  let vesselType = SHAPES.TUBE;
  let mode = 'liquid'; // 'liquid' or 'balls'

  if (levelNum === 1) {
    // Trivial introductory tutorial level
    return {
      level: 1,
      tubes: [
        ['ruby', 'ruby'],   // half filled
        ['emerald', 'emerald'], // half filled
        [], // empty tube
      ],
      shape: SHAPES.TUBE,
      mode: 'liquid',
      title: 'TUTORIAL • 2 COLORS',
      isTutorial: true,
    };
  }

  // Escalating metrics based on progression tier
  if (levelNum <= 3) {
    colorCount = 2;
    emptyTubes = 1;
    vesselType = SHAPES.TUBE;
    mode = 'liquid';
  } else if (levelNum <= 10) {
    colorCount = 3;
    emptyTubes = 2;
    vesselType = levelNum % 2 === 0 ? SHAPES.TUBE : SHAPES.BOTTLE;
    mode = levelNum % 3 === 0 ? 'balls' : 'liquid';
  } else if (levelNum <= 25) {
    colorCount = 4;
    emptyTubes = 2;
    vesselType = [SHAPES.TUBE, SHAPES.BOTTLE, SHAPES.FLASK][levelNum % 3];
    mode = levelNum % 2 === 0 ? 'balls' : 'liquid';
  } else if (levelNum <= 60) {
    colorCount = 5;
    emptyTubes = 2;
    vesselType = [SHAPES.BOTTLE, SHAPES.FLASK, SHAPES.BASKET][levelNum % 3];
    mode = levelNum % 3 === 0 ? 'balls' : 'liquid';
  } else if (levelNum <= 120) {
    colorCount = 6;
    emptyTubes = 2;
    mode = seededRandom(seed++) > 0.5 ? 'balls' : 'liquid';
  } else if (levelNum <= 250) {
    colorCount = 7 + (levelNum % 2); // 7-8 colors
    emptyTubes = 2;
  } else if (levelNum <= 500) {
    colorCount = 9 + (levelNum % 2); // 9-10 colors
    emptyTubes = 3;
  } else if (levelNum <= 750) {
    colorCount = 11 + (levelNum % 2); // 11-12 colors
    emptyTubes = 3;
  } else {
    // Master Levels (751 - 999): High density multi-vessel sorting
    colorCount = Math.min(12 + Math.floor((levelNum - 750) / 40), COLOR_KEYS.length - 2);
    emptyTubes = levelNum > 900 ? 4 : 3;
  }

  // Dynamic vessel shape per level
  const shapesPool = Object.values(SHAPES);
  vesselType = shapesPool[Math.floor(seededRandom(seed++) * shapesPool.length)];
  mode = seededRandom(seed++) > 0.5 ? 'balls' : 'liquid';

  // Extract color subset
  const levelColors = COLOR_KEYS.slice(0, colorCount);
  
  // Fill pool with full items (4 per color)
  const pool = [];
  levelColors.forEach(color => {
    for (let i = 0; i < CAPACITY; i++) {
      pool.push(color);
    }
  });

  // Fisher-Yates Shuffle with deterministic level seed
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(seededRandom(seed++) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Distribute into tubes
  const tubes = [];
  for (let i = 0; i < colorCount; i++) {
    tubes.push(pool.slice(i * CAPACITY, (i + 1) * CAPACITY));
  }
  for (let i = 0; i < emptyTubes; i++) {
    tubes.push([]);
  }

  const titles = [
    'ALCHEMIST APPRENTICE',
    'POTION LAB',
    'MAGIC BREW',
    'ELEMENTAL SHIFT',
    'SORCERER’S TRIAL',
    'MYSTIC SORT',
    'GRANDMASTER ALCHEMY',
  ];
  const title = titles[Math.floor(seededRandom(levelNum) * titles.length)] + ` • ${colorCount} COLORS`;

  return {
    level: levelNum,
    tubes,
    shape: vesselType,
    mode,
    title,
    isTutorial: false,
  };
}
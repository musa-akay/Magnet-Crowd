// Level data for Magnet Crowd: one plain config object per level (the web build's stand-in for a
// LevelDataSO asset). Everything a level needs lives here; index.html only reads it.
//
// Loaded as a classic <script> (not an ES module) so the game also starts when index.html is
// opened straight from disk: browsers refuse module imports from file:// pages.
//
// Fields
//   levelIndex      1-based number shown in the HUD
//   levelName       title on the intro card
//   arenaShape      'circle' | 'hexagon' | 'roundedSquare'  (outline of the central pool)
//   patternType     'colorClusters' | 'concentricRings' | 'pyramidPile' | 'turntableVortex'
//   colorWaves      the colours in the order the magnet collects them. Per wave:
//                     color  palette index (0 Mercan, 1 Kobalt, 2 Hardal, 3 Zümrüt)
//                     count  how many pieces of that colour the pattern places
//                     gate   true = this wave's area is closed by a breakable gate that opens
//                            once the previous wave is delivered (unused by pile / vortex)
//   agitatorSpeed   turntable speed in rad/s; 0 = still pool
//   timeLimit       seconds for the level
//   pattern         optional generator settings: spokes (breakable radial walls per ring),
//                   slicesPerColor and twist (vortex)
//   minArenaRadius  optional lower bound for the pool size

(function () {
const COLORS = { MERCAN: 0, KOBALT: 1, HARDAL: 2, ZUMRUT: 3 };
const { MERCAN, KOBALT, HARDAL, ZUMRUT } = COLORS;

const LEVELS = [
  {
    levelIndex: 1, levelName: 'İlk Çekim',
    arenaShape: 'roundedSquare', patternType: 'colorClusters',
    colorWaves: [{ color: MERCAN, count: 24 }, { color: KOBALT, count: 24 }],
    agitatorSpeed: 0, timeLimit: 80,
  },
  {
    levelIndex: 2, levelName: 'Renk Kapısı',
    arenaShape: 'circle', patternType: 'colorClusters',
    colorWaves: [{ color: KOBALT, count: 28 }, { color: HARDAL, count: 28, gate: true }],
    agitatorSpeed: 0, timeLimit: 90,
  },
  {
    levelIndex: 3, levelName: 'Soğan',
    arenaShape: 'circle', patternType: 'concentricRings',
    colorWaves: [{ color: MERCAN, count: 36 }, { color: HARDAL, count: 30, gate: true }, { color: KOBALT, count: 22, gate: true }],
    agitatorSpeed: 0, timeLimit: 120,
  },
  {
    levelIndex: 4, levelName: 'Kabuk Kabuk',
    arenaShape: 'hexagon', patternType: 'concentricRings',
    colorWaves: [{ color: ZUMRUT, count: 40 }, { color: MERCAN, count: 34, gate: true }, { color: HARDAL, count: 26, gate: true }],
    agitatorSpeed: 0, timeLimit: 135,
  },
  {
    levelIndex: 5, levelName: 'Girdap',
    arenaShape: 'circle', patternType: 'turntableVortex',
    colorWaves: [{ color: KOBALT, count: 30 }, { color: MERCAN, count: 30 }, { color: HARDAL, count: 30 }],
    agitatorSpeed: 0.32, timeLimit: 140,
    pattern: { slicesPerColor: 3, twist: 0.3 },
  },
  {
    levelIndex: 6, levelName: 'Vida Tepesi',
    arenaShape: 'roundedSquare', patternType: 'pyramidPile',
    colorWaves: [{ color: HARDAL, count: 45 }, { color: ZUMRUT, count: 40 }, { color: MERCAN, count: 35 }],
    agitatorSpeed: 0, timeLimit: 160,
  },
  {
    levelIndex: 7, levelName: 'Çığ',
    arenaShape: 'hexagon', patternType: 'pyramidPile',
    colorWaves: [{ color: MERCAN, count: 55 }, { color: KOBALT, count: 50 }, { color: ZUMRUT, count: 45 }],
    agitatorSpeed: 0, timeLimit: 190,
  },
  {
    levelIndex: 8, levelName: 'Dört Kat',
    arenaShape: 'circle', patternType: 'concentricRings',
    colorWaves: [{ color: KOBALT, count: 44 }, { color: ZUMRUT, count: 38, gate: true }, { color: MERCAN, count: 30, gate: true }, { color: HARDAL, count: 22, gate: true }],
    agitatorSpeed: 0, timeLimit: 190,
  },
  {
    levelIndex: 9, levelName: 'Labirent Soğan',
    arenaShape: 'hexagon', patternType: 'concentricRings',
    colorWaves: [{ color: HARDAL, count: 46 }, { color: MERCAN, count: 40, gate: true }, { color: ZUMRUT, count: 32, gate: true }, { color: KOBALT, count: 24, gate: true }],
    agitatorSpeed: 0, timeLimit: 215,
    pattern: { spokes: 3 },
  },
  {
    levelIndex: 10, levelName: 'Final: Dev Yığın',
    arenaShape: 'circle', patternType: 'pyramidPile',
    colorWaves: [{ color: MERCAN, count: 70 }, { color: KOBALT, count: 66 }, { color: HARDAL, count: 62 }, { color: ZUMRUT, count: 58 }],
    agitatorSpeed: 0.16, timeLimit: 330,
  },
];

const SHAPES = ['circle', 'hexagon', 'roundedSquare'];
const PATTERNS = ['colorClusters', 'concentricRings', 'pyramidPile', 'turntableVortex'];

// Fail loudly on a malformed level instead of producing an empty or unwinnable pool.
function validateLevel(level) {
  const where = `Level ${level.levelIndex} (${level.levelName})`;
  if (!SHAPES.includes(level.arenaShape)) throw new Error(`${where}: unknown arenaShape "${level.arenaShape}"`);
  if (!PATTERNS.includes(level.patternType)) throw new Error(`${where}: unknown patternType "${level.patternType}"`);
  if (!Array.isArray(level.colorWaves) || level.colorWaves.length < 1) throw new Error(`${where}: colorWaves is empty`);
  const seen = new Set();
  for (const w of level.colorWaves) {
    if (!(w.color >= 0 && w.color <= 3)) throw new Error(`${where}: colour ${w.color} is not 0-3`);
    if (seen.has(w.color)) throw new Error(`${where}: colour ${w.color} appears in two waves`);
    if (!(w.count > 0)) throw new Error(`${where}: wave of colour ${w.color} has no pieces`);
    seen.add(w.color);
  }
  if (!(level.timeLimit > 0)) throw new Error(`${where}: timeLimit must be positive`);
  if (!(level.agitatorSpeed >= 0)) throw new Error(`${where}: agitatorSpeed must be 0 or more`);
  return level;
}
LEVELS.forEach(validateLevel);

window.MagnetLevelData = { COLORS, LEVELS, validateLevel };
})();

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
//   timeLimit       seconds for the level (finishing in time = 1 star)
//   starTimes       [twoStar, threeStar]: finish within this many seconds (wrong-colour penalties
//                   count as time spent) for 2 / 3 stars
//   wrongPenalty    optional seconds lost per wrong-colour hit (default in index.html CFG.balance)
//   loadDrag        optional slowdown per carried piece: speed x max(0.45, 1 - n * loadDrag)
//   pattern         optional generator settings: spokes (breakable radial walls per ring),
//                   slicesPerColor and twist (vortex)
//   minArenaRadius  optional lower bound for the pool size
//   brief           one-line order text on the intro card (filled from BRIEFS below)

(function () {
const COLORS = { MERCAN: 0, KOBALT: 1, HARDAL: 2, ZUMRUT: 3 };
const { MERCAN, KOBALT, HARDAL, ZUMRUT } = COLORS;

// Times were set from an autopilot run (perfect aim, keyboard): 3 stars is about twice its time,
// 2 stars about three times, the limit about five times. Re-tune after playtesting by hand.
const LEVELS = [
  // 1 - Öğret: topla ve bırak. Tek renk, tek kutu.
  {
    levelIndex: 1, levelName: 'İlk Çekim',
    arenaShape: 'roundedSquare', patternType: 'colorClusters',
    colorWaves: [{ color: MERCAN, count: 40 }],
    agitatorSpeed: 0, timeLimit: 30, starTimes: [17, 10],
  },
  // 2 - Öğret: iki renk, doğru kutuyu seç.
  {
    levelIndex: 2, levelName: 'İki Kutu',
    arenaShape: 'circle', patternType: 'colorClusters',
    colorWaves: [{ color: MERCAN, count: 24 }, { color: KOBALT, count: 24 }],
    agitatorSpeed: 0, timeLimit: 55, starTimes: [30, 19],
  },
  // 3 - Öğret: kapı, yani sıralama.
  {
    levelIndex: 3, levelName: 'Renk Kapısı',
    arenaShape: 'circle', patternType: 'colorClusters',
    colorWaves: [{ color: KOBALT, count: 28 }, { color: HARDAL, count: 28, gate: true }],
    agitatorSpeed: 0, timeLimit: 50, starTimes: [26, 16],
  },
  // 4 - Sına: katmanları dıştan içe soy.
  {
    levelIndex: 4, levelName: 'Soğan',
    arenaShape: 'circle', patternType: 'concentricRings',
    colorWaves: [{ color: MERCAN, count: 30 }, { color: HARDAL, count: 26, gate: true }, { color: KOBALT, count: 20, gate: true }],
    agitatorSpeed: 0, timeLimit: 75, starTimes: [44, 28],
  },
  // 5 - Nefes: kısa ve kolay; üç yıldız için hız denemesi.
  {
    levelIndex: 5, levelName: 'Nefes',
    arenaShape: 'roundedSquare', patternType: 'colorClusters',
    colorWaves: [{ color: ZUMRUT, count: 16 }, { color: MERCAN, count: 16 }, { color: KOBALT, count: 16 }],
    agitatorSpeed: 0, timeLimit: 60, starTimes: [35, 22],
  },
  // 6 - Öğret: hareketli zemin, akıntıyı kullan.
  {
    levelIndex: 6, levelName: 'Girdap',
    arenaShape: 'circle', patternType: 'turntableVortex',
    colorWaves: [{ color: KOBALT, count: 26 }, { color: MERCAN, count: 26 }, { color: HARDAL, count: 26 }],
    agitatorSpeed: 0.32, timeLimit: 105, starTimes: [62, 40],
    pattern: { slicesPerColor: 3, twist: 0.3 },
  },
  // 7 - Öğret: karışık yığın. Yanlış renk pahalı, yaklaşma açısını seç.
  {
    levelIndex: 7, levelName: 'Karışık Yığın',
    arenaShape: 'hexagon', patternType: 'pyramidPile',
    colorWaves: [{ color: HARDAL, count: 40 }, { color: ZUMRUT, count: 36 }, { color: MERCAN, count: 32 }],
    agitatorSpeed: 0, timeLimit: 150, starTimes: [90, 60],
    wrongPenalty: 4,
  },
  // 8 - Öğret: yük arttıkça yavaşlarsın. Bir tur daha mı, yoksa boşalt mı?
  {
    levelIndex: 8, levelName: 'Ağır Yük',
    arenaShape: 'roundedSquare', patternType: 'colorClusters',
    colorWaves: [{ color: KOBALT, count: 34 }, { color: ZUMRUT, count: 34 }, { color: MERCAN, count: 34 }, { color: HARDAL, count: 34 }],
    agitatorSpeed: 0, timeLimit: 90, starTimes: [52, 34],
    loadDrag: 0.016,
  },
  // 9 - Birleştir: katmanlar + kırılacak duvarlar.
  {
    levelIndex: 9, levelName: 'Labirent Soğan',
    arenaShape: 'hexagon', patternType: 'concentricRings',
    colorWaves: [{ color: HARDAL, count: 40 }, { color: MERCAN, count: 34, gate: true }, { color: ZUMRUT, count: 28, gate: true }, { color: KOBALT, count: 22, gate: true }],
    agitatorSpeed: 0, timeLimit: 100, starTimes: [60, 40],
    pattern: { spokes: 3 },
  },
  // 10 - Final: dönen zemin + karışık yığın + ağır yük, hepsi birden.
  {
    levelIndex: 10, levelName: 'Final: Dev Yığın',
    arenaShape: 'circle', patternType: 'pyramidPile',
    colorWaves: [{ color: MERCAN, count: 50 }, { color: KOBALT, count: 46 }, { color: HARDAL, count: 42 }, { color: ZUMRUT, count: 38 }],
    agitatorSpeed: 0.16, timeLimit: 240, starTimes: [155, 105],
    wrongPenalty: 3, loadDrag: 0.008,
  },
];

const BRIEFS = [
  'Küçük bir atölyeden gelen kırmızı hurda. Tek konteyner, tek kamyon.',
  'Bir mahalle toplama noktası: kırmızı ve mavi metal ayrı konteynerlere gidecek.',
  'Mavi parçalar kamyona yüklenmeden hardal kapısı açılmaz. Sırayla çalış.',
  'Üst üste yığılmış katmanlar. Dıştan içe soy, kapıları sırayla aç.',
  'Sakin bir vardiya. Üç renk, kısa süre: rekor için fırsat.',
  'Döner platformlu bir ayrıştırma hattı. Akıntıyı kullan, boşa kürek çekme.',
  'Karışık bir hurda tepesi geldi. Yanlış konteynere atılan parça sevkiyatı geciktirir.',
  'Dört konteyner, ağır yük. Taşıdıkça yavaşlarsın, sık sık boşalt.',
  'Duvarlarla bölünmüş eski bir depo. Kırarak ilerle, sırayı bozma.',
  'Büyük sevkiyat: dönen zemin, dev yığın ve ağır yük. Tesisin en büyük siparişi.',
];
LEVELS.forEach((l, i) => { l.brief = BRIEFS[i]; });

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
  const st = level.starTimes;
  if (!Array.isArray(st) || st.length !== 2 || !(st[1] > 0 && st[1] < st[0] && st[0] < level.timeLimit))
    throw new Error(`${where}: starTimes must be [twoStar, threeStar] with 0 < threeStar < twoStar < timeLimit`);
  if (level.wrongPenalty != null && !(level.wrongPenalty >= 0)) throw new Error(`${where}: wrongPenalty must be 0 or more`);
  if (level.loadDrag != null && !(level.loadDrag >= 0)) throw new Error(`${where}: loadDrag must be 0 or more`);
  if (!(level.agitatorSpeed >= 0)) throw new Error(`${where}: agitatorSpeed must be 0 or more`);
  return level;
}
LEVELS.forEach(validateLevel);

window.MagnetLevelData = { COLORS, LEVELS, validateLevel };
})();

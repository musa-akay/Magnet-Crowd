// Pool pattern generators: where the pieces and barriers of a level go inside the central pool.
// Pure functions with no three.js dependency. They return positions only; index.html spawns the
// meshes and its physics lets everything settle, so no layout looks drawn with a ruler.
// Loaded as a classic <script> so the game also runs from file://; exposes window.MagnetPatterns.
//
// generatePattern(level, { spacing, seed }) returns
//   pieces          [{ color, x, z, y, kind, yaw }]  y = height above the piece's resting height
//   barriers        [{ kind: 'ring', cx, cz, r, unlockColor }
//                    | { kind: 'segment', x1, z1, x2, z2, unlockColor }]
//                   unlockColor = colour whose delivery opens the gate; null = a stone wall that
//                   breaks when the magnet rams it
//   contentRadius   radius around the centre that the layout occupies
//   turntableRadius radius of the rotating floor disk (0 = none)
//   propellerRadius radius of the agitator in the middle (0 = none)

(function () {
// Pile geometry, shared with the physics in index.html: two pieces touch at `stack` apart, so
// hex layers `spacing` apart and `layerHeight` above each other rest in each other's pockets.
const PILE = { stack: 0.56, spacing: 0.58, layerHeight: 0.45, slope: 0.55 };

const GOLDEN = 2.399963229728653;
const TAU = Math.PI * 2;

// mulberry32: small seeded generator, so a seed always rebuilds the same pool.
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Area one piece takes up on the floor at the given spacing.
const cellArea = spacing => spacing * spacing * 0.95;
// Outer radius of an annulus starting at `inner` that holds `count` pieces.
const annulusOuter = (inner, count, spacing) => Math.sqrt(inner * inner + count * cellArea(spacing) / Math.PI);

// Vogel (sunflower) spiral over the annulus [a, b]: even coverage that never lines up into rows,
// plus per-piece jitter so neighbouring pieces do not sit at identical distances.
function sunflower(count, a, b, rng, spacing, rotation) {
  const pts = [], jitter = spacing * 0.22;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(a * a + (b * b - a * a) * (i + 0.5) / count);
    const th = i * GOLDEN + rotation;
    pts.push({ x: Math.cos(th) * r + (rng() - 0.5) * 2 * jitter, z: Math.sin(th) * r + (rng() - 0.5) * 2 * jitter });
  }
  return pts;
}

// Like sunflower(), but keeps out of areas `reject` refuses (walls), still placing exactly `count`.
function fillAnnulus(count, a, b, rng, spacing, reject) {
  if (!reject) return sunflower(count, a, b, rng, spacing, rng() * TAU);
  let tries = count, pts = [];
  for (let attempt = 0; attempt < 12; attempt++) {
    pts = sunflower(tries, a, b, rng, spacing, rng() * TAU).filter(p => !reject(p));
    if (pts.length >= count) break;
    tries = Math.ceil(tries * 1.15) + 2;
  }
  while (pts.length > count) pts.splice(Math.floor(rng() * pts.length), 1);
  return pts;
}

function distToSegment(p, s) {
  const sx = s.x2 - s.x1, sz = s.z2 - s.z1, l2 = sx * sx + sz * sz;
  const t = Math.max(0, Math.min(1, ((p.x - s.x1) * sx + (p.z - s.z1) * sz) / l2));
  return Math.hypot(p.x - (s.x1 + sx * t), p.z - (s.z1 + sz * t));
}

// 1. Color Clusters & Gates: one island per colour around the centre. A wave flagged `gate` gets
// a breakable ring around its island that opens once the previous colour is delivered.
function colorClusters(level, rng, spacing) {
  const waves = level.colorWaves, k = waves.length;
  const gateGap = 0.8, lane = 2.0;
  const shapes = waves.map(w => {
    const r = Math.max(1.0, Math.sqrt(w.count * cellArea(spacing) / Math.PI));
    const stretch = 0.85 + rng() * 0.3; // slightly oval islands look poured, not stamped
    return { r, stretch, tilt: rng() * TAU, reach: r * Math.max(stretch, 1 / stretch) + 0.35 };
  });
  const maxReach = Math.max(...shapes.map(s => s.reach)) + gateGap;
  const ring = k === 1 ? 0 : (maxReach + lane / 2) / Math.sin(Math.PI / k);
  const rot = rng() * TAU;
  const pieces = [], barriers = [];
  waves.forEach((w, i) => {
    const s = shapes[i], a = rot + i * TAU / k + (rng() - 0.5) * 0.25, d = ring * (0.96 + rng() * 0.08);
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, ct = Math.cos(s.tilt), st = Math.sin(s.tilt);
    for (const p of sunflower(w.count, 0, s.r, rng, spacing, rng() * TAU)) {
      const u = (p.x * ct + p.z * st) * s.stretch, v = (-p.x * st + p.z * ct) / s.stretch;
      pieces.push({ color: w.color, x: cx + u * ct - v * st, z: cz + u * st + v * ct });
    }
    if (w.gate && i > 0) barriers.push({ kind: 'ring', cx, cz, r: s.reach + gateGap * 0.55, unlockColor: waves[i - 1].color });
  });
  return { pieces, barriers, contentRadius: ring * 1.04 + maxReach };
}

// 2. Concentric Rings: the first colour is the outer ring, later colours sit further in. Between
// rings there is a buffer lane; when the inner wave is gated a breakable ring wall stands in it.
// pattern.spokes adds stone walls across each ring that the magnet has to ram through.
function concentricRings(level, rng, spacing) {
  const waves = level.colorWaves, n = waves.length, spokes = level.pattern?.spokes ?? 0;
  const bands = new Array(n), barriers = [];
  let r = 0;
  for (let i = n - 1; i >= 0; i--) {
    const inner = i === n - 1 ? 0 : r + (waves[i + 1].gate ? 1.5 : 0.95);
    const outer = Math.max(inner + 1.0, annulusOuter(inner, waves[i].count, spacing), i === n - 1 ? 1.3 : 0);
    if (i < n - 1 && waves[i + 1].gate) barriers.push({ kind: 'ring', cx: 0, cz: 0, r: (r + inner) / 2, unlockColor: waves[i].color });
    bands[i] = { a: inner, b: outer };
    r = outer;
  }
  const walls = [];
  if (spokes > 0) {
    bands.forEach((band, i) => {
      if (i === n - 1 || band.b - band.a < 0.9) return; // the core disk and thin rings stay open
      const off = rng() * TAU;
      for (let s = 0; s < spokes; s++) {
        const a = off + s * TAU / spokes, c = Math.cos(a), si = Math.sin(a);
        walls.push({ kind: 'segment', x1: c * (band.a + 0.05), z1: si * (band.a + 0.05), x2: c * (band.b - 0.05), z2: si * (band.b - 0.05), unlockColor: null });
      }
    });
  }
  const reject = walls.length ? p => walls.some(w => distToSegment(p, w) < 0.5) : null;
  const pieces = [];
  waves.forEach((w, i) => {
    for (const p of fillAnnulus(w.count, bands[i].a, bands[i].b, rng, spacing, reject)) pieces.push({ color: w.color, x: p.x, z: p.z });
  });
  return { pieces, barriers: barriers.concat(walls), contentRadius: r + 0.3 };
}

// 3. 3D Pyramid Pile: offset hexagonal layers stacked into a cone. The first colour is the outer,
// lower skin and later colours sit deeper and higher, so pulling the first colour out from the
// sides undercuts the rest and it slides down. Spawned slightly loose so it settles on load.
function pyramidPile(level, rng) {
  const waves = level.colorWaves, total = waves.reduce((a, w) => a + w.count, 0);
  const { spacing: s, layerHeight: h, slope } = PILE;
  const rowH = s * Math.sqrt(3) / 2;
  const offsets = [[0, 0], [s / 2, rowH / 3], [0, rowH * 2 / 3]]; // ABC stacking
  const layer = (k, radius) => {
    const pts = [], [ox, oz] = offsets[k % 3], rows = Math.ceil(radius / rowH) + 1;
    for (let row = -rows; row <= rows; row++) {
      const z = row * rowH + oz, shift = (row & 1) ? s / 2 : 0, cols = Math.ceil(radius / s) + 1;
      for (let col = -cols; col <= cols; col++) {
        const x = col * s + shift + ox;
        if (Math.hypot(x, z) <= radius) pts.push({ x, z, k });
      }
    }
    return pts;
  };
  const layersFor = base => { const out = []; for (let k = 0; base - k * slope > 0.25; k++) out.push(layer(k, base - k * slope)); return out; };
  let base = 1.4, layers = layersFor(base);
  while (layers.reduce((a, l) => a + l.length, 0) < total) { base += 0.12; layers = layersFor(base); }

  // Fill from the peak down so the pile always has a top; the last (lowest) layer used is filled
  // from its centre outwards and so still carries everything above it.
  const chosen = [];
  for (let k = layers.length - 1; k >= 0; k--) {
    const l = layers[k], need = total - chosen.length;
    if (need <= 0) break;
    if (l.length <= need) chosen.push(...l);
    else chosen.push(...l.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)).slice(0, need));
  }
  const footprint = Math.max(...chosen.map(p => Math.hypot(p.x, p.z)));
  const top = Math.max(1, layers.length - 1);
  for (const p of chosen) p.score = Math.hypot(p.x, p.z) / footprint + (1 - p.k / top) * 0.35 + (rng() - 0.5) * 0.18;
  chosen.sort((p, q) => q.score - p.score);

  const pieces = [];
  let at = 0;
  for (const w of waves) {
    for (let i = 0; i < w.count; i++, at++) {
      const p = chosen[at];
      pieces.push({ color: w.color, x: p.x + (rng() - 0.5) * 0.06, z: p.z + (rng() - 0.5) * 0.06, y: p.k * h + 0.02 + rng() * 0.05 });
    }
  }
  const spin = level.agitatorSpeed > 0;
  return { pieces, barriers: [], contentRadius: footprint + 1.4, turntableRadius: spin ? footprint + 2.1 : 0 };
}

// 4. Turntable Vortex: a ring of pieces cut into pie slices that bend into a spiral (twist), on a
// floor that turns at agitatorSpeed around a propeller in the middle. Each colour's share of
// the circle follows its count.
function turntableVortex(level, rng, spacing) {
  const waves = level.colorWaves, k = waves.length, total = waves.reduce((a, w) => a + w.count, 0);
  const slicesPer = level.pattern?.slicesPerColor ?? 3, twist = level.pattern?.twist ?? 0.3;
  const hub = 1.8, outer = annulusOuter(hub, total, spacing);
  const seq = [];
  for (let s = 0; s < slicesPer; s++) for (let i = 0; i < k; i++) seq.push(i);
  const weight = seq.reduce((a, i) => a + waves[i].count, 0), edges = [];
  let acc = 0;
  for (const i of seq) { acc += waves[i].count / weight * TAU; edges.push(acc); }
  const rot = rng() * TAU;
  const pieces = sunflower(total, hub, outer, rng, spacing, rng() * TAU).map(p => {
    const r = Math.hypot(p.x, p.z);
    let a = (Math.atan2(p.z, p.x) + r * twist + rot) % TAU; if (a < 0) a += TAU;
    let slice = edges.findIndex(e => a < e); if (slice < 0) slice = seq.length - 1;
    return { color: waves[seq[slice]].color, x: p.x, z: p.z };
  });
  return { pieces, barriers: [], contentRadius: outer + 0.2, turntableRadius: outer + 0.9, propellerRadius: 1.15 };
}

const GENERATORS = { colorClusters, concentricRings, pyramidPile, turntableVortex };

function generatePattern(level, { spacing = 0.62, seed = (Math.random() * 2 ** 32) >>> 0 } = {}) {
  const generate = GENERATORS[level.patternType];
  if (!generate) throw new Error(`Unknown patternType "${level.patternType}"`);
  const rng = makeRng(seed);
  const out = generate(level, rng, spacing);
  for (const p of out.pieces) {
    p.kind = Math.floor(rng() * 3);
    p.yaw = rng() * TAU;
    if (p.y === undefined) p.y = 0;
  }
  return { turntableRadius: 0, propellerRadius: 0, seed, ...out };
}

window.MagnetPatterns = { PILE, generatePattern };
})();

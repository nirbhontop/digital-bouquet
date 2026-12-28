/* data.js — palettes and bouquet recipes (flowers, wrap paper, ribbon, glow, sparkles).
   No dependencies; loads in the browser (window.BouquetData) and in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BouquetData = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // name: [rgb, base brightness]
  const PALETTES = {
    pearl:     { rgb: [1.00, 0.95, 0.93], base: 0.52 },
    blush:     { rgb: [1.00, 0.52, 0.62], base: 0.34 },
    rose:      { rgb: [1.00, 0.25, 0.40], base: 0.24 },
    crimson:   { rgb: [0.94, 0.07, 0.12], base: 0.14 },
    wine:      { rgb: [0.64, 0.08, 0.22], base: 0.08 },
    silver:    { rgb: [0.85, 0.86, 0.95], base: 0.44 },
    coral:     { rgb: [1.00, 0.42, 0.30], base: 0.30 },
    tangerine: { rgb: [1.00, 0.56, 0.16], base: 0.30 },
    apricot:   { rgb: [1.00, 0.72, 0.52], base: 0.42 },
    cream:     { rgb: [1.00, 0.94, 0.80], base: 0.52 },
    butter:    { rgb: [1.00, 0.88, 0.45], base: 0.46 },
    gold:      { rgb: [1.00, 0.72, 0.08], base: 0.32 },
    lemon:     { rgb: [1.00, 0.93, 0.30], base: 0.50 },
    amber:     { rgb: [0.92, 0.50, 0.04], base: 0.26 },
    umbra:     { rgb: [0.36, 0.19, 0.07], base: 0.12 },
    cocoa:     { rgb: [0.55, 0.32, 0.10], base: 0.20 },
    magenta:   { rgb: [0.92, 0.14, 0.62], base: 0.26 },
    orchid:    { rgb: [0.82, 0.42, 1.00], base: 0.32 },
    lilac:     { rgb: [0.74, 0.58, 1.00], base: 0.36 },
    violet:    { rgb: [0.52, 0.28, 0.92], base: 0.22 },
    indigo:    { rgb: [0.34, 0.20, 0.68], base: 0.14 },
    lavender:  { rgb: [0.66, 0.56, 1.00], base: 0.34 },
    plum:      { rgb: [0.46, 0.12, 0.44], base: 0.12 },
    white:     { rgb: [1.00, 1.00, 0.98], base: 0.56 },
    snow:      { rgb: [0.94, 0.96, 1.00], base: 0.52 },
    stem:      { rgb: [0.18, 0.68, 0.36], base: 0.30 },
    leaf:      { rgb: [0.18, 0.70, 0.34], base: 0.26 },
    sage:      { rgb: [0.48, 0.66, 0.52], base: 0.30 },
    moss:      { rgb: [0.28, 0.50, 0.22], base: 0.18 },
    olive:     { rgb: [0.46, 0.56, 0.24], base: 0.24 },
    teal:      { rgb: [0.14, 0.52, 0.46], base: 0.22 },
    // midnight bloom stock
    neon:      { rgb: [1.00, 0.13, 0.50], base: 0.26 },
    cyan:      { rgb: [0.08, 0.82, 1.00], base: 0.34 },
    cyanPale:  { rgb: [0.72, 0.98, 1.00], base: 0.54 },
    jade:      { rgb: [0.10, 0.92, 0.52], base: 0.38 },
    ember:     { rgb: [1.00, 0.40, 0.12], base: 0.36 },
    // wrapping paper + ribbon stock
    kraft:     { rgb: [0.80, 0.66, 0.48], base: 0.48 },
    ivory:     { rgb: [0.86, 0.78, 0.64], base: 0.46 },
    dusty:     { rgb: [0.86, 0.64, 0.68], base: 0.46 },
    slate:     { rgb: [0.42, 0.44, 0.56], base: 0.40 },
    rosegold:  { rgb: [0.97, 0.68, 0.56], base: 0.42 },
  };

  // I(type, palette, x, y, z, radius, tiltX, tiltY, tiltZ, petals, openMax, palette2, extra)
  function I(t, p, x, y, z, r, tx, ty, tz, n, o, p2, k) {
    return { t: t, p: p, x: x, y: y, z: z, r: r, tx: tx || 0, ty: ty || 0, tz: tz || 0,
             n: n || 6, o: o === undefined ? 1 : o, p2: p2 || null, k: k || null };
  }

  // rows: [palette, x, y, z, radius, tiltX, tiltY, tiltZ, petals, openMax]
  function rows(type, list, p2, k) {
    return list.map(function (r) {
      return I(type, r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], p2 || null, k || null);
    });
  }
  function wrap(pal, ribbon, tieY, topY, vDip, halfW, z) {
    return { pal: pal, ribbon: ribbon, tieY: tieY, topY: topY, vDip: vDip, halfW: halfW, z: z === undefined ? 0.24 : z };
  }
  function filler(p, x, y, z, r, n) { return I('filler', p, x, y, z, r, 0, 0, 0, n || 3); }

  const PEONY = { peony: true };
  const COLLECTIONS = [];

  // ============================================================ 0. Midnight Bloom (hero)
  // A single giant neon rose under a cyan butterfly, starfield and drifting embers.
  COLLECTIONS.push({
    id: 'midnight', title: 'Midnight Bloom',
    bg: '#030106',
    glow: [[255, 24, 110], [0, 188, 210]], glowAlpha: [0.20, 0.12], glowBoost: 1.42,
    sparkles: 38, sparkPal: 'pearl',
    leaf: { pal: 'jade', count: 0 },
    items: rows('rose', [
      ['neon', 0.06, 0.12, 0.02, 0.58, 0.02, 0.06, -0.04, 12, 1.00],
    ], null, { twist: 0.34, layers: 7, ruffle: 0.10 }),
    bloom: [0],
    butterfly: { x: -0.36, y: 0.80, z: 0.25, size: 0.33, t0: 0.52,
                 pal: 'cyan', rimPal: 'butter', bodyPal: 'cyanPale' },
    ambient: { stars: 142, floaters: 24, dust: 46 },
  });

  // ============================================================ 1. Blush Wrap
  // Paper-wrapped blush and crimson roses with baby's breath, like a florist's hand-tied cone.
  COLLECTIONS.push({
    id: 'blush', title: 'Blush Wrap',
    wrap: wrap('kraft', 'pearl', -0.62, 0.08, 0.26, 0.66, 0.24),
    glow: [[244, 114, 182], [251, 113, 133]], sparkles: 18,
    leaf: { pal: 'leaf', count: 2, len: 0.82, wid: 0.92, curl: 1.0, up: 0.36, spread: 0.62 },
    items: rows('rose', [
      ['blush',   -0.12,  0.66,  0.14, 0.195, -0.06, -0.10,  0.30, 7, 1.00],
      ['rose',     0.30,  0.56,  0.08, 0.190,  0.10,  0.20, -0.40, 8, 1.00],
      ['rose',     0.04,  0.24,  0.32, 0.200,  0.06,  0.08, -0.10, 8, 1.00],
      ['blush',   -0.36,  0.36,  0.10, 0.170, -0.08, -0.26,  0.36, 7, 1.00],
      ['blush',   -0.26,  0.00,  0.36, 0.160,  0.10, -0.12,  0.18, 6, 0.96],
      ['rose',     0.36,  0.10,  0.22, 0.170,  0.08,  0.22, -0.34, 7, 1.00],
      ['blush',    0.02,  0.94, -0.04, 0.140, -0.10,  0.04,  0.12, 6, 0.98],
      ['rose',     0.40,  0.86, -0.08, 0.125, -0.08,  0.14, -0.22, 6, 0.96],
      ['wine',    -0.38,  0.76, -0.10, 0.120, -0.10, -0.16,  0.24, 6, 0.94],
      ['apricot',  0.16, -0.10,  0.38, 0.100,  0.14,  0.10, -0.20, 5, 0.80],
      ['blush',    0.58,  0.40,  0.02, 0.115,  0.06,  0.28, -0.30, 5, 0.88],
      ['crimson', -0.56,  0.20,  0.06, 0.105, -0.08, -0.28,  0.30, 5, 0.86],
    ]).concat([
      filler('pearl',  -0.52, 0.62, 0.16, 0.050, 3),
      filler('pearl',   0.56, 0.70, 0.06, 0.050, 3),
      filler('silver',  0.68, 0.16, 0.12, 0.045, 3),
      filler('pearl',  -0.66, 0.40, 0.10, 0.042, 3),
    ]),
    bloom: [9, 10, 11, 8, 7, 6, 5, 4, 3, 2, 1, 0],
    bloomShift: 0.030,
  });

  // ============================================================ 2. Crimson Rose
  COLLECTIONS.push({
    id: 'rose', title: 'Crimson Rose',
    wrap: wrap('ivory', 'rose', -0.66, 0.02, 0.22, 0.62, 0.24),
    glow: [[225, 29, 72], [244, 114, 182]], sparkles: 12,
    leaf: { pal: 'leaf', count: 2, len: 0.85, wid: 0.95, curl: 1.0, up: 0.38, spread: 0.62 },
    items: rows('rose', [
      ['crimson', -0.50,  0.16,  0.18, 0.215, -0.10, -0.22,  0.40, 7, 1.00],
      ['blush',    0.24,  0.54,  0.02, 0.235,  0.18,  0.12, -0.30, 8, 1.00],
      ['rose',    -0.42,  0.56, -0.06, 0.160, -0.12, -0.18,  0.20, 6, 0.96],
      ['pearl',   -0.03,  0.16,  0.34, 0.250,  0.08,  0.10,  0.00, 8, 1.00],
      ['rose',     0.44, -0.06,  0.20, 0.225,  0.10,  0.22,  0.60, 7, 1.00],
      ['silver',   0.80,  0.20, -0.12, 0.100,  0.05,  0.28,  0.10, 5, 0.92],
      ['wine',    -0.10, -0.28,  0.24, 0.110,  0.26,  0.10,  0.30, 5, 0.62],
      ['wine',    -0.70, -0.14, -0.16, 0.075, -0.18, -0.15,  0.50, 4, 0.55],
      ['crimson', -0.84,  0.44, -0.22, 0.060, -0.15, -0.28,  0.20, 4, 0.52],
      ['silver',  -0.62,  0.82, -0.18, 0.050,  0.15, -0.10,  0.40, 4, 0.50],
      ['rose',     0.68, -0.32, -0.14, 0.075,  0.20,  0.15, -0.30, 4, 0.55],
      ['crimson',  0.03,  0.94, -0.12, 0.055, -0.12,  0.05,  0.30, 4, 0.50],
    ]),
    bloom: [8, 4, 10, 6, 7, 5, 9, 11, 1, 2, 0, 3],
    bloomShift: 0.030,
  });

  // ============================================================ 3. Peony Party
  COLLECTIONS.push({
    id: 'peony', title: 'Peony Party',
    wrap: wrap('dusty', 'pearl', -0.62, 0.10, 0.26, 0.68, 0.24),
    glow: [[244, 114, 182], [167, 139, 250]], sparkles: 16,
    leaf: { pal: 'leaf', count: 2, len: 0.95, wid: 1.02, curl: 1.0, up: 0.38, spread: 0.62 },
    items: rows('rose', [
      ['blush',    0.02,  0.28,  0.32, 0.255,  0.05,  0.08,  0.00, 10, 1.00],
      ['rose',     0.34,  0.58,  0.10, 0.225,  0.10,  0.20, -0.30,  9, 1.00],
      ['lilac',   -0.34,  0.52,  0.12, 0.225, -0.08, -0.20,  0.28,  9, 1.00],
      ['apricot', -0.02,  0.88, -0.02, 0.175, -0.08,  0.04,  0.10,  8, 1.00],
      ['cream',    0.42,  0.06,  0.24, 0.195,  0.08,  0.24, -0.36,  8, 0.98],
      ['rose',    -0.38,  0.06,  0.26, 0.185,  0.10, -0.22,  0.34,  8, 0.98],
      ['lilac',    0.12, -0.12,  0.36, 0.135,  0.12,  0.08, -0.20,  6, 0.86],
      ['coral',   -0.60,  0.30, -0.04, 0.135, -0.08, -0.28,  0.42,  6, 0.92],
      ['blush',    0.62,  0.36, -0.06, 0.125,  0.06,  0.28, -0.40,  6, 0.92],
    ], null, PEONY).concat([
      filler('pearl',  -0.54, 0.66, 0.14, 0.050, 3),
      filler('pearl',   0.58, 0.72, 0.04, 0.048, 3),
      filler('silver',  0.70, 0.12, 0.12, 0.042, 3),
    ]),
    bloom: [6, 8, 7, 4, 5, 3, 2, 1, 0],
    bloomShift: 0.034,
  });

  // ============================================================ 4. Tulip Field
  COLLECTIONS.push({
    id: 'tulip', title: 'Tulip Field',
    wrap: wrap('ivory', 'coral', -0.86, -0.20, 0.14, 0.56, 0.22),
    glow: [[251, 146, 60], [244, 114, 182]], sparkles: 10,
    leaf: { pal: 'leaf', count: 1, len: 1.55, wid: 0.50, curl: 0.55, up: 1.25, spread: 0.42 },
    items: rows('tulip', [
      ['coral',     0.05, -0.16,  0.30, 0.200,  0.05,  0.12, -0.05, 6, 0.96],
      ['magenta',  -0.42,  0.06,  0.16, 0.185, -0.06, -0.30,  0.22, 6, 1.00],
      ['gold',      0.44,  0.12,  0.12, 0.180,  0.08,  0.28, -0.20, 6, 1.00],
      ['blush',    -0.20,  0.50,  0.00, 0.175, -0.10, -0.10,  0.16, 6, 1.00],
      ['cream',     0.22,  0.56, -0.04, 0.170,  0.10,  0.12, -0.14, 6, 1.00],
      ['violet',   -0.64,  0.34, -0.14, 0.150, -0.12, -0.38,  0.28, 6, 0.98],
      ['tangerine', 0.55,  0.02, -0.02, 0.155,  0.16,  0.24, -0.30, 6, 0.98],
      ['wine',     -0.58, -0.06,  0.02, 0.140, -0.14, -0.20,  0.34, 6, 0.94],
      ['butter',    0.02,  0.86, -0.16, 0.130, -0.12,  0.04,  0.12, 6, 0.96],
    ]),
  });

  // ============================================================ 5. Sunflower Yard
  const SUN_K = { inner: 0.30, gap: 0.60, point: 0.15, layers: 2, center: 'seed' };
  const SUN_ITEMS = rows('radial', [
    ['gold',     0.06,  0.14,  0.28, 0.340,  0.10,  0.14, -0.10, 16, 1.00],
    ['gold',    -0.34,  0.60,  0.02, 0.260, -0.08, -0.20,  0.22, 14, 1.00],
    ['amber',    0.50,  0.32,  0.06, 0.250,  0.14,  0.26, -0.30, 14, 1.00],
    ['gold',    -0.54,  0.10,  0.08, 0.220,  0.05, -0.30,  0.40, 13, 0.98],
    ['butter',   0.10,  0.94, -0.16, 0.160, -0.15,  0.05,  0.10, 12, 0.96],
    ['pearl',    0.62,  0.02,  0.22, 0.110,  0.10,  0.20, -0.35, 14, 1.00],
    ['pearl',   -0.26,  0.30,  0.34, 0.100,  0.04, -0.08,  0.12, 14, 1.00],
    ['pearl',   -0.02, -0.20,  0.34, 0.100,  0.12, -0.06,  0.30, 14, 1.00],
  ], 'umbra', SUN_K);
  SUN_ITEMS[2].p2 = 'cocoa'; SUN_ITEMS[4].p2 = 'cocoa';
  SUN_ITEMS[5].p2 = 'gold'; SUN_ITEMS[6].p2 = 'gold'; SUN_ITEMS[7].p2 = 'gold';
  COLLECTIONS.push({
    id: 'sunflower', title: 'Sunflower Yard',
    wrap: wrap('kraft', 'gold', -0.76, -0.08, 0.22, 0.64, 0.22),
    glow: [[251, 191, 36], [251, 146, 60]], sparkles: 12,
    leaf: { pal: 'olive', count: 2, len: 1.20, wid: 0.95, curl: 1.05, up: 0.38, spread: 0.70 },
    items: SUN_ITEMS,
  });

  // ============================================================ 6. Daisy Chain
  COLLECTIONS.push({
    id: 'daisy', title: 'Daisy Chain',
    wrap: wrap('ivory', 'blush', -0.78, -0.14, 0.20, 0.62, 0.22),
    glow: [[249, 168, 212], [253, 224, 71]], sparkles: 12,
    leaf: { pal: 'leaf', count: 2, len: 0.95, wid: 0.85, curl: 1.1, up: 0.42, spread: 0.58 },
    items: rows('radial', [
      ['pearl',   -0.02,  0.06,  0.26, 0.215,  0.06,  0.10, -0.05, 18, 1.00],
      ['blush',    0.42,  0.34,  0.06, 0.190,  0.10,  0.22, -0.24, 16, 1.00],
      ['white',   -0.44,  0.32,  0.04, 0.190, -0.08, -0.20,  0.20, 16, 1.00],
      ['lilac',    0.32, -0.04,  0.24, 0.170,  0.12,  0.14, -0.34, 15, 1.00],
      ['snow',    -0.36, -0.06,  0.22, 0.165,  0.10, -0.12,  0.34, 15, 1.00],
      ['apricot', -0.64,  0.04, -0.04, 0.140, -0.06, -0.30,  0.30, 14, 0.98],
      ['pearl',    0.66,  0.06, -0.06, 0.140,  0.06,  0.30, -0.30, 14, 0.98],
      ['white',    0.04,  0.66, -0.08, 0.155, -0.10,  0.04,  0.10, 15, 1.00],
      ['orchid',  -0.22,  0.84, -0.12, 0.120, -0.12, -0.10,  0.16, 13, 0.96],
      ['blush',    0.36,  0.82, -0.12, 0.115, -0.12,  0.10, -0.16, 13, 0.96],
      ['snow',     0.00, -0.16,  0.34, 0.125,  0.16, -0.02,  0.22, 14, 0.98],
      ['pearl',   -0.72,  0.44, -0.16, 0.100, -0.10, -0.24,  0.36, 12, 0.94],
    ], 'gold', { inner: 0.22, gap: 0.58, point: 0.35, layers: 2, center: 'dome' }),
  });

  // ============================================================ 7. Lavender Dusk
  const LAV_ITEMS = [
    ['violet',    0.02,  0.30,  0.24, 0.330,  0.05,  0.06,  0.02],
    ['lavender', -0.30,  0.34,  0.12, 0.300,  0.00, -0.10,  0.28],
    ['lilac',     0.34,  0.30,  0.10, 0.290,  0.04,  0.10, -0.30],
    ['indigo',   -0.56,  0.20,  0.00, 0.270, -0.04, -0.14,  0.52],
    ['violet',    0.58,  0.16, -0.02, 0.270,  0.02,  0.14, -0.55],
    ['lavender', -0.14,  0.68, -0.06, 0.270, -0.06, -0.04,  0.14],
    ['lilac',     0.18,  0.72, -0.10, 0.250, -0.08,  0.05, -0.16],
    ['indigo',   -0.44, -0.06,  0.08, 0.240,  0.06, -0.16,  0.66],
    ['violet',    0.46, -0.10,  0.08, 0.240,  0.06,  0.16, -0.66],
    ['lavender',  0.06, -0.24,  0.24, 0.220,  0.10,  0.05,  0.00],
    ['lilac',    -0.70,  0.44, -0.16, 0.200, -0.08, -0.22,  0.75],
    ['violet',    0.72,  0.42, -0.18, 0.200, -0.06,  0.20, -0.72],
  ].map(function (r) {
    return I('spike', r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], 22, 0.92, null, { wid: 0.13 });
  }).concat([
    filler('pearl', -0.26,  0.06, 0.24, 0.050, 3),
    filler('silver', 0.30, -0.12, 0.26, 0.045, 3),
    filler('pearl',  0.20,  0.46, 0.18, 0.040, 3),
    filler('snow',  -0.10, -0.14, 0.24, 0.042, 3),
  ]);
  COLLECTIONS.push({
    id: 'lavender', title: 'Lavender Dusk',
    wrap: wrap('slate', 'lavender', -0.82, -0.26, 0.18, 0.62, 0.22),
    glow: [[139, 92, 246], [99, 102, 241]], sparkles: 16,
    leaf: { pal: 'sage', count: 3, len: 0.46, wid: 1.30, curl: 1.35, up: 0.20, spread: 1.15 },
    bloomShift: 0.016, items: LAV_ITEMS,
  });

  // ============================================================ 8. Lily Noir
  const LILY_K = { inner: 0.14, gap: 0.42, point: 1.0, layers: 1, center: 'stamen' };
  const LILY_ITEMS = [
    I('radial', 'pearl',    0.04,  0.16,  0.28, 0.300,  0.06,  0.10, -0.05,  6, 1.00, 'amber', LILY_K),
    I('radial', 'apricot',  0.48,  0.44,  0.06, 0.235,  0.12,  0.24, -0.24,  6, 1.00, 'coral', LILY_K),
    I('radial', 'snow',    -0.46,  0.46,  0.04, 0.230, -0.10, -0.22,  0.25,  6, 1.00, 'amber', LILY_K),
    I('radial', 'blush',    0.38, -0.04,  0.30, 0.205,  0.14,  0.16, -0.40,  6, 1.00, 'rose',  LILY_K),
    I('radial', 'rose',    -0.42, -0.02,  0.26, 0.195, -0.10, -0.18,  0.42,  6, 1.00, 'plum',  LILY_K),
    I('radial', 'pearl',    0.02,  0.86, -0.10, 0.180, -0.10,  0.02,  0.12,  6, 0.96, 'gold',  LILY_K),
    I('rose',   'crimson', -0.22, -0.20,  0.36, 0.125,  0.18, -0.10,  0.20,  5, 0.72, 'crimson', null),
    I('rose',   'wine',     0.64,  0.14,  0.22, 0.110,  0.10,  0.24, -0.30,  5, 0.70, 'wine', null),
    I('rose',   'crimson', -0.68,  0.22,  0.14, 0.100, -0.10, -0.28,  0.30,  5, 0.66, 'crimson', null),
  ];
  COLLECTIONS.push({
    id: 'lily', title: 'Lily Noir',
    wrap: wrap('slate', 'gold', -0.74, -0.06, 0.22, 0.64, 0.22),
    glow: [[245, 158, 11], [190, 24, 93]], sparkles: 16,
    leaf: { pal: 'moss', count: 2, len: 1.10, wid: 0.74, curl: 1.0, up: 0.44, spread: 0.64 },
    items: LILY_ITEMS,
  });

  return { PALETTES: PALETTES, COLLECTIONS: COLLECTIONS, I: I, rows: rows };
});

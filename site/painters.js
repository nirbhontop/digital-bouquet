/* painters.js — flower / stem / leaf point painters.
   Pure math, no DOM. Each painter pushes [x, y, z, tone, paletteId] tuples into a PointBuf. */
(function (root, factory) {
  const data = root.BouquetData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const api = factory(data);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BouquetPaint = api;
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  const GRID_W = 180, GRID_H = 260;
  const TAU = Math.PI * 2;
  const CELL_WORLD = (2.0 / GRID_W) * 0.5;
  const PALETTES = DATA.PALETTES;

  // ---------- helpers ----------
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

  function smooth(e0, e1, x) {
    let t = (x - e0) / (e1 - e0 + 1e-9);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1e-9;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function matMul(a, b) {
    const o = new Array(9);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
      }
    }
    return o;
  }
  function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function tiltRot(t) { return matMul(rotX(t[0]), matMul(rotY(t[1]), rotZ(t[2]))); }

  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
      a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
    ];
  }
  function bezd(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
      3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
      3 * u * u * (p1[2] - p0[2]) + 6 * u * t * (p2[2] - p1[2]) + 3 * t * t * (p3[2] - p2[2]),
    ];
  }
  function stemPoint(st, s) { return bez(st.p0, st.p1, st.p2, st.p3, s); }

  // ---------- point buffer: [x, y, z, tone, paletteId] ----------
  function PointBuf(cap) { this.cap = cap; this.n = 0; this.a = new Float32Array(cap * 5); }
  PointBuf.prototype.reset = function () { this.n = 0; };
  PointBuf.prototype.push = function (x, y, z, t, pal) {
    if (this.n >= this.cap) {
      const na = new Float32Array(this.cap * 2 * 5);
      na.set(this.a);
      this.a = na;
      this.cap *= 2;
    }
    const o = this.n * 5;
    this.a[o] = x; this.a[o + 1] = y; this.a[o + 2] = z; this.a[o + 3] = t; this.a[o + 4] = pal;
    this.n++;
  };

  // =================================================================== rose
  function roseTone(name, s, v, kw) {
    const side = smooth(0.80, 1.0, Math.abs(s));
    const lip = smooth(0.55, 1.0, v);
    const vein = 0.08 * Math.cos(9.0 * Math.PI * s) * Math.sqrt(1.0 - v);
    const heart = 0.22 * (1.0 - kw) * smooth(0.04, 0.30, v);
    const groove = 0.14 * (1.0 - smooth(0.18, 0.50, v));
    return clamp(PALETTES[name].base + 0.22 * v + 0.50 * lip + 0.14 * side + vein + heart - groove, 0, 1);
  }

  // layers of fan petals, outer first, heart last
  function roseCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const name = f.p, r0 = f.r, petals = f.n, openMax = f.o;
    const e = 1 - Math.pow(1 - grow, 2.4);
    const o = 0.16 + (openMax - 0.16) * e;
    const R = r0 * (0.42 + 0.58 * e);
    const cell = CELL_WORLD;
    const span = Math.ceil((R / cell) * 1.06);
    const N = 2 * span + 1, M = N * N;
    const rr = new Float32Array(M), ph = new Float32Array(M), T = new Float32Array(M).fill(-1);
    for (let iy = 0; iy < N; iy++) {
      const ly = (iy - span) * cell;
      for (let ix = 0; ix < N; ix++) {
        const lx = (ix - span) * cell, idx = iy * N + ix;
        rr[idx] = Math.hypot(lx, ly);
        ph[idx] = Math.atan2(ly, lx);
      }
    }
    const rng = mulberry32(f.seed), kk = f.k || {}, peony = !!kk.peony;
    const K = kk.layers || (peony ? 7 : 6), counts = [];
    const twistBase = kk.twist !== undefined ? kk.twist : (peony ? 1.15 : 0.80);
    const twistK = kk.twist !== undefined ? kk.twist : (peony ? 0.75 : 0.70);
    const ruffleAmp = kk.ruffle !== undefined ? kk.ruffle : (peony ? 0.115 : 0.075);
    for (let i = 0; i < K; i++) counts.push(Math.max(2, Math.round(petals * (0.55 + 0.45 * i / (K - 1)))));
    let rMaxAll = 0;
    for (let li = K - 1; li >= 0; li--) {
      const kw = li / (K - 1), n = counts[li];
      const fOpen = 1 - (1 - o) * 0.55 * kw;
      const rOutBase = R * Math.pow((li + 1) / K, 1.6) * fOpen;
      const rIn = li === 0 ? 0 : 0.60 * R * Math.pow(li / K, 1.6) * fOpen;
      rMaxAll = Math.max(rMaxAll, rOutBase * 1.2);
      const cand = [];
      for (let idx = 0; idx < M; idx++) { const r = rr[idx]; if (r >= rIn && r <= rOutBase * 1.2) cand.push(idx); }
      const off = rng() * TAU;
      const w = (Math.PI / n) * 1.45;
      for (let j = 0; j < n; j++) {
        const ang0 = off + TAU * j / n + 0.35 * li + (rng() * 0.20 - 0.10);
        const rScale = 0.90 + rng() * 0.18;
        const rMax = rOutBase * rScale * 1.12;
        const twist = twistBase + twistK * kw;
        for (let c = 0; c < cand.length; c++) {
          const idx = cand[c], r = rr[idx];
          if (r > rMax) continue;
          let dphi = ph[idx] - (ang0 + twist * (r / R));
          dphi -= Math.round(dphi / TAU) * TAU;
          const s = dphi / w;
          if (s < -1 || s > 1) continue;
          const lobe = Math.sqrt(Math.max(0, 1 - s * s));
          const ruffle = 1 + ruffleAmp * (0.25 + 0.75 * kw) * Math.sin(3.4 * Math.PI * s + j * 1.7 + li * 0.8);
          const rOut = rOutBase * rScale * (0.78 + 0.22 * lobe) * ruffle;
          const v = (r - rIn) / Math.max(rOut - rIn, 1e-9);
          if (v < 0 || v > 1) continue;
          T[idx] = roseTone(name, s, v, kw);
        }
      }
    }
    const m = f.rot, px = f.pos[0], py = f.pos[1], pz = f.pos[2];
    const pid = f.palId, full = 0.80 + 0.20 * e;
    for (let iy = 0; iy < N; iy++) {
      const ly = (iy - span) * cell;
      for (let ix = 0; ix < N; ix++) {
        const idx = iy * N + ix, tv = T[idx];
        if (tv < 0) continue;
        const lx = (ix - span) * cell;
        const uu = rr[idx] / Math.max(R, 1e-9);
        const lz = R * 0.10 * clamp(1 - Math.pow(uu, 1.5), 0, 1) * (0.5 + 0.5 * o);
        out.push(
          m[0] * lx + m[1] * ly + m[2] * lz + px,
          m[3] * lx + m[4] * ly + m[5] * lz + py,
          m[6] * lx + m[7] * ly + m[8] * lz + pz,
          Math.min(1, tv * full), pid
        );
      }
    }
  }

  // =================================================================== tulip
  // Local plane: base knot at y = -0.60R, petals rise to ~+1.0R. Six teardrops,
  // three behind and three in front; the cup folds shut as a bud, opens with grow.
  function tulipCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const e = 1 - Math.pow(1 - grow, 2.2);
    const R = f.r, cell = CELL_WORLD;
    const spread = 0.46 + 0.54 * e;
    const Lk = 0.42 + 0.58 * e;
    const hw = R * 1.12, top = R * 1.66 * Lk, bot = R * 0.64;
    const spanX = Math.ceil(hw / cell);
    const spanY0 = Math.ceil(bot / cell), spanY1 = Math.ceil(top / cell);
    const NX = 2 * spanX + 1, NY = spanY0 + spanY1 + 1;
    const Z = new Float32Array(NX * NY).fill(-9), T = new Float32Array(NX * NY);
    const rng = mulberry32(f.seed);
    const base = PALETTES[f.p].base;
    const petals = [
      { th: -0.68, len: 1.50, w: 0.42, z: -0.06, dim: 0.80 },
      { th: 0.68, len: 1.50, w: 0.42, z: -0.06, dim: 0.80 },
      { th: 0.00, len: 1.58, w: 0.42, z: -0.02, dim: 0.87 },
      { th: -0.37, len: 1.66, w: 0.41, z: 0.09, dim: 1.00 },
      { th: 0.37, len: 1.66, w: 0.41, z: 0.09, dim: 1.00 },
      { th: 0.00, len: 1.44, w: 0.23, z: 0.15, dim: 1.06 },
    ];
    const baseY = -0.60 * R;
    for (let pp = 0; pp < petals.length; pp++) {
      const pt = petals[pp];
      const th = pt.th * spread + (rng() * 0.05 - 0.025);
      const L = pt.len * R * Lk, W = pt.w * R * (0.74 + 0.26 * e);
      const st = Math.sin(th), ct = Math.cos(th);
      for (let iy = 0; iy < NY; iy++) {
        const ly = (iy - spanY0) * cell, yy = ly - baseY;
        if (yy < 0 || yy > L) continue;
        for (let ix = 0; ix < NX; ix++) {
          const lx = (ix - spanX) * cell;
          const u = (lx * st + yy * ct) / L;
          if (u <= 0 || u >= 1) continue;
          const wprof = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.74)), 0.62);
          if (wprof < 0.02) continue;
          const qc = (lx * ct - yy * st) / (W * wprof);
          if (qc <= -1 || qc >= 1) continue;
          const lobe = Math.sqrt(1 - qc * qc);
          const stripe = 0.15 * Math.cos(5 * Math.PI * qc) * Math.sqrt(1 - 0.5 * u);
          const throat = 0.24 * (1 - smooth(0.0, 0.46, u));
          const lip = 0.44 * smooth(0.58, 1.0, u) * (0.55 + 0.45 * lobe);
          const edge = 0.10 * smooth(0.72, 1.0, Math.abs(qc));
          const tone = (base + 0.16 * u + lip + stripe + edge - throat) * pt.dim;
          const zl = pt.z * R + R * 0.12 * lobe * (0.4 + 0.6 * e) + R * 0.05 * u;
          const idx = iy * NX + ix;
          if (zl >= Z[idx]) { Z[idx] = zl; T[idx] = clamp(tone, 0, 1); }
        }
      }
    }
    const m = f.rot, px = f.pos[0], py = f.pos[1], pz = f.pos[2], pid = f.palId;
    for (let iy = 0; iy < NY; iy++) {
      const ly = (iy - spanY0) * cell;
      for (let ix = 0; ix < NX; ix++) {
        const idx = iy * NX + ix, zl = Z[idx];
        if (zl < -8) continue;
        const lx = (ix - spanX) * cell;
        out.push(
          m[0] * lx + m[1] * ly + m[2] * zl + px,
          m[3] * lx + m[4] * ly + m[5] * zl + py,
          m[6] * lx + m[7] * ly + m[8] * zl + pz,
          T[idx], pid
        );
      }
    }
  }

  // =================================================================== radial
  // Sunflower / daisy / lily: one polar lattice, a centre disc, 1-2 rings of petals.
  function radialCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const k = f.k || {};
    const e = 1 - Math.pow(1 - grow, 2.4);
    const R = f.r * (0.26 + 0.74 * e);
    const inner = k.inner !== undefined ? k.inner : 0.30;
    const rc = inner * (0.55 + 0.45 * e);
    const layers = k.layers || 1;
    const gap = (k.gap || 0.58) * (0.42 + 0.58 * e);
    const pw = 0.58 + 0.55 * (k.point || 0);
    const n = f.n, cell = CELL_WORLD;
    const span = Math.ceil((R * 1.08) / cell), N = 2 * span + 1, M = N * N;
    const rr = new Float32Array(M), ph = new Float32Array(M);
    const Z = new Float32Array(M).fill(-9), T = new Float32Array(M), P = new Float32Array(M);
    for (let iy = 0; iy < N; iy++) {
      const ly = (iy - span) * cell;
      for (let ix = 0; ix < N; ix++) {
        const lx = (ix - span) * cell, idx = iy * N + ix;
        rr[idx] = Math.hypot(lx, ly); ph[idx] = Math.atan2(ly, lx);
      }
    }
    const rng = mulberry32(f.seed);
    const base = PALETTES[f.p].base, cbase = PALETTES[f.p2 || f.p].base;
    const pid = f.palId, cpid = f.palId2, sector = TAU / n, uIn = rc * 0.55;
    for (let li = 0; li < layers; li++) {
      const isBack = layers > 1 && li === 0;
      const off = isBack ? sector * 0.5 : 0, lenK = isBack ? 1.0 : 0.93, dim = isBack ? 0.84 : 1.0;
      const jit = new Float32Array(n);
      for (let j = 0; j < n; j++) jit[j] = (isBack ? 0.92 : 0.95) + rng() * 0.10;
      for (let idx = 0; idx < M; idx++) {
        const r = rr[idx]; if (r > R * 1.05) continue;
        const u = r / R; if (u <= uIn) continue;
        const rel = ph[idx] - off, jf = Math.round(rel / sector);
        const jm = ((jf % n) + n) % n, s = (rel - jf * sector) / (sector * 0.5);
        const L = lenK * jit[jm]; if (u >= L) continue;
        const v = (u - uIn) / (L - uIn); if (v <= 0 || v >= 1) continue;
        const prof = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.66)), pw);
        const halfW = gap * prof; if (halfW < 0.02) continue;
        const q = s / halfW; if (q <= -1 || q >= 1) continue;
        const aq = Math.abs(q), sq = Math.abs(s);
        const lip = 0.40 * smooth(0.50, 1.0, v) * (0.55 + 0.45 * (1 - 0.5 * aq));
        let ridge;
        if ((k.point || 0) > 0.5) {
          ridge = -0.20 * Math.exp(-(sq / 0.13) * (sq / 0.13)) * (1 - 0.45 * v)
                + 0.10 * Math.cos(6 * Math.PI * sq) * (1 - 0.6 * v);
        } else {
          ridge = 0.11 * Math.cos(3 * Math.PI * s) * (1 - 0.35 * v)
                + 0.05 * Math.exp(-(sq / 0.12) * (sq / 0.12)) - 0.08 * smooth(0.78, 1, aq);
        }
        const tone = clamp((base + 0.18 * v + lip + ridge) * dim, 0, 1);
        const zl = R * (0.035 * li + 0.075 * Math.max(0, 1 - u * 1.15) + 0.02 * Math.sin(Math.PI * v));
        if (zl >= Z[idx]) { Z[idx] = zl; T[idx] = tone; P[idx] = pid; }
      }
      if (li === layers - 1) {
        const style = k.center || 'dome';
        for (let idx = 0; idx < M; idx++) {
          const r = rr[idx]; if (r > rc * R) continue;
          const v = (r / R) / rc, phi = ph[idx];
          let tone, zl;
          if (style === 'seed') {
            const arms = Math.cos(TAU * (8.0 * (phi / TAU) + 9.0 * v * v));
            const fleck = smooth(0.62, 1.0, 0.5 + 0.5 * arms);
            tone = cbase + 0.08 + 0.15 * (1 - v) + 0.36 * fleck * (1 - 0.35 * v) + 0.08 * v;
            zl = R * (0.10 + 0.09 * Math.sqrt(1 - v * v));
          } else if (style === 'stamen') {
            const dome = Math.sqrt(Math.max(0, 1 - v * v));
            tone = 0.26 + 0.26 * dome + 0.10 * Math.cos(6 * phi) * v - 0.12 * smooth(0.78, 1, v);
            zl = R * (0.07 + 0.07 * dome);
          } else {
            const dome = Math.sqrt(Math.max(0, 1 - v * v));
            tone = cbase + 0.26 + 0.40 * dome + 0.07 * Math.cos(9 * phi) * v;
            zl = R * (0.10 + 0.10 * dome);
          }
          if (zl >= Z[idx]) { Z[idx] = zl; T[idx] = clamp(tone, 0.04, 1); P[idx] = cpid; }
        }
      }
    }
    const m = f.rot, px = f.pos[0], py = f.pos[1], pz = f.pos[2];
    function emit(lx, ly, lz, tone, pid2) {
      out.push(
        m[0] * lx + m[1] * ly + m[2] * lz + px,
        m[3] * lx + m[4] * ly + m[5] * lz + py,
        m[6] * lx + m[7] * ly + m[8] * lz + pz,
        tone, pid2
      );
    }
    for (let iy = 0; iy < N; iy++) {
      const ly = (iy - span) * cell;
      for (let ix = 0; ix < N; ix++) {
        const idx = iy * N + ix, zl = Z[idx];
        if (zl < -8) continue;
        emit((ix - span) * cell, ly, zl, T[idx], P[idx]);
      }
    }
    // lily stamens arc forward out of the throat, amber anthers at the tips
    if ((k.center || '') === 'stamen') {
      for (let j = 0; j < 6; j++) {
        const a = TAU * j / 6 + 0.26 + (rng() - 0.5) * 0.10;
        for (let ss = 0; ss <= 1.001; ss += 0.04) {
          const rad = R * (0.03 + 0.50 * ss), ang = a + 0.50 * ss * ss;
          const lz = R * (0.18 + 0.08 * Math.sin(Math.PI * ss)) * (0.5 + 0.5 * e);
          const fx = Math.cos(ang) * rad, fy = Math.sin(ang) * rad;
          const ft = 0.50 + 0.26 * ss;
          emit(fx, fy, lz, ft, cpid);
          emit(fx + R * 0.012, fy, lz + 0.001, ft, cpid);
        }
        const rad = R * 0.55, ang = a + 0.50;
        const ax = Math.cos(ang) * rad, ay = Math.sin(ang) * rad;
        const tx = -Math.sin(ang), ty = Math.cos(ang);
        for (let q = -2; q <= 2; q++) {
          for (let w = -1; w <= 1; w++) {
            const lx = ax + tx * q * R * 0.022 + Math.cos(ang) * w * R * 0.016;
            const ly = ay + ty * q * R * 0.022 + Math.sin(ang) * w * R * 0.016;
            emit(lx, ly, R * 0.30, 0.84 - 0.06 * Math.abs(q), cpid);
          }
        }
      }
    }
  }

  // =================================================================== lavender spike
  // A wand of small bud whorls up the local +y axis; widest in the belly, tapering to a crown bud.
  function spikeCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const e = 1 - Math.pow(1 - grow, 2.0);
    const h = f.r, wMax = h * ((f.k && f.k.wid) || 0.13), n = f.n;
    const base = PALETTES[f.p].base;
    const m = f.rot, px = f.pos[0], py = f.pos[1], pz = f.pos[2], pid = f.palId;
    const lim = Math.min(1, e * 1.03);
    const rx0 = wMax * 0.46, ry0 = rx0 * 1.22;

    function bud(cx, cy, cz, rx, ry, ang, v, bright) {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = Math.max(3, Math.ceil((2 * rx) / CELL_WORLD) + 1);
      const ny = Math.max(3, Math.ceil((2 * ry) / CELL_WORLD) + 1);
      for (let iy = 0; iy < ny; iy++) {
        const qy = (iy / (ny - 1)) * 2 - 1;
        for (let ix = 0; ix < nx; ix++) {
          const qx = (ix / (nx - 1)) * 2 - 1;
          const d = qx * qx + qy * qy;
          if (d > 1) continue;
          const lx = cx + (ca * qx * rx - sa * qy * ry);
          const ly = cy + (sa * qx * rx + ca * qy * ry);
          const lz = cz + Math.sqrt(1 - d) * rx * 0.8;
          const hl = clamp(0.50 - 0.42 * qx + 0.38 * qy, 0, 1);
          const tone = clamp(base + 0.10 * v + 0.48 * hl * bright + 0.08 * (1 - d), 0.04, 1);
          out.push(
            m[0] * lx + m[1] * ly + m[2] * lz + px,
            m[3] * lx + m[4] * ly + m[5] * lz + py,
            m[6] * lx + m[7] * ly + m[8] * lz + pz,
            tone, pid
          );
        }
      }
    }

    for (let k = 0; k < n; k++) {
      const v = 0.05 + 0.90 * (k / (n - 1));
      if (v > lim) continue;
      const belly = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.8);
      const xw = wMax * belly;
      const y = -h + 2 * h * v;
      const size = (0.58 + 0.42 * belly) * (1 - 0.38 * smooth(0.82, 1, v));
      const hi = (k % 2) ? 0.004 : -0.004;
      // left and right florets lean outward, a smaller one sits forward between them
      bud(-xw, y + hi, 0, rx0 * size, ry0 * size, 0.46, v, 0.94);
      bud(xw, y - hi, 0, rx0 * size, ry0 * size, -0.46, v, 0.94);
      bud(0, y + hi * 0.5, rx0 * 0.55, rx0 * 0.74 * size, ry0 * 0.82 * size, 0, v, 1.08);
    }
    if (0.975 <= lim) {
      bud(0, h * 0.94, rx0 * 0.30, rx0 * 0.68, ry0 * 0.92, 0, 0.98, 1.04);
    }
  }

  // =================================================================== filler sprigs (baby's breath)
  function fillerCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const e = 1 - Math.pow(1 - grow, 2.0);
    const rng = mulberry32(f.seed);
    const twigs = f.n || 3, r = f.r;
    const base = [0.24 * f.x, -1.27, -0.06];
    for (let j = 0; j < twigs; j++) {
      const tx = f.x + (rng() - 0.5) * 2.6 * r;
      const ty = f.y + (rng() - 0.5) * 2.0 * r + 0.02;
      const tz = f.z + (rng() - 0.5) * 1.4 * r;
      const p3 = [tx, ty, tz];
      const p1 = [base[0] + (tx - base[0]) * 0.30 + (rng() - 0.5) * 0.10, base[1] + (ty - base[1]) * 0.42, base[2] + (tz - base[2]) * 0.3];
      const p2 = [base[0] + (tx - base[0]) * 0.72 - (rng() - 0.5) * 0.08, base[1] + (ty - base[1]) * 0.78, base[2] + (tz - base[2]) * 0.7];
      const NS = 34, tEnd = Math.min(1, e * 1.03);
      for (let s = 1; s <= NS; s++) {
        const t = (s / NS) * tEnd;
        const p = bez(base, p1, p2, p3, t);
        out.push(p[0], p[1], p[2], 0.26 + 0.10 * t, f.stemPalId);
      }
      const NB = 21;
      for (let b = 0; b < NB; b++) {
        const t = (0.34 + 0.66 * (b / (NB - 1))) * e;
        if (t > e) continue;
        const p = bez(base, p1, p2, p3, clamp(t, 0, 1));
        const side = (b % 2 ? 1 : -1);
        const cx = p[0] + side * r * (0.22 + rng() * 0.72);
        const cy = p[1] + (rng() - 0.45) * r * 1.15;
        const cz = p[2] + (rng() - 0.5) * r * 0.7;
        const rad = r * (0.15 + rng() * 0.13) * (0.6 + 0.4 * e);
        for (let q = 0; q < 12; q++) {
          const a = (q / 12) * TAU + rng() * 0.6;
          const rad2 = rad * (q === 0 ? 0.0 : 0.4 + 0.6 * rng());
          const tone = q === 0 ? 0.97 : clamp(0.68 + 0.26 * rng() - 0.12 * (rad2 / rad), 0, 1);
          out.push(cx + Math.cos(a) * rad2, cy + Math.sin(a) * rad2, cz + (rng() - 0.5) * rad * 0.8, tone, f.palId);
        }
      }
    }
  }

  // =================================================================== stem tube
  function stemCloud(stem, grow, out) {
    const N = 300;
    const xs = new Float64Array(N), ys = new Float64Array(N), zs = new Float64Array(N), arc = new Float64Array(N);
    let acc = 0, lx = 0, ly = 0, lz = 0;
    for (let i = 0; i < N; i++) {
      const p = bez(stem.p0, stem.p1, stem.p2, stem.p3, i / (N - 1));
      xs[i] = p[0]; ys[i] = p[1]; zs[i] = p[2];
      if (i > 0) acc += Math.hypot(p[0] - lx, p[1] - ly, p[2] - lz);
      arc[i] = acc; lx = p[0]; ly = p[1]; lz = p[2];
    }
    const total = acc || 1e-9, pid = stem.palId;
    // lateral sample count follows stem width so thick stems fill solid glyph columns
    const maxW = stem.thickness;
    const nU = clamp(Math.ceil((2 * maxW) / (CELL_WORLD * 0.55)), 5, 25);
    const us = [];
    for (let q = 0; q < nU; q++) us.push(nU === 1 ? 0 : -0.9 + 1.8 * q / (nU - 1));
    for (let i = 0; i < N; i++) {
      const a = arc[i] / total;
      if (a > grow + 1e-6) break;
      const d = bezd(stem.p0, stem.p1, stem.p2, stem.p3, i / (N - 1));
      const pl = Math.hypot(d[0], d[1]) || 1e-9;
      const pxn = -d[1] / pl, pyn = d[0] / pl;
      const w = stem.thickness * (1 - 0.45 * a);
      for (let k = 0; k < nU; k++) {
        const u = us[k];
        const lit = clamp(0.52 - 0.40 * u, 0, 1);
        const tone = clamp(0.24 + 0.30 * lit + 0.10 * a - 0.10 * Math.abs(u), 0.08, 0.95);
        out.push(xs[i] + pxn * u * w, ys[i] + pyn * u * w, zs[i], tone, pid);
      }
    }
  }

  // =================================================================== leaf blade
  function leafCloud(leaf, grow, out) {
    if (grow <= 0.002) return;
    const g = 1 - Math.pow(1 - grow, 2);
    const S = 36, Q = 15;
    const L = leaf.length * g, Wd = leaf.width * g;
    const U = leaf.dir, n0 = leaf.nrm;
    const d0 = n0[0] * U[0] + n0[1] * U[1] + n0[2] * U[2];
    const Nv = norm3([n0[0] - U[0] * d0, n0[1] - U[1] * d0, n0[2] - U[2] * d0]);
    const V = norm3(cross(Nv, U));
    const pid = leaf.palId;
    for (let i = 0; i < S; i++) {
      const s = i / (S - 1);
      const width = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.92)), 0.72) * (1 - 0.10 * s);
      const bendN = leaf.curl * L * Math.sin(Math.PI * s) * 0.45;
      const droop = 0.16 * L * s * s;
      const cx = leaf.anchor[0] + U[0] * L * s + Nv[0] * bendN;
      const cy = leaf.anchor[1] + U[1] * L * s + Nv[1] * bendN - droop;
      const cz = leaf.anchor[2] + U[2] * L * s + Nv[2] * bendN;
      for (let j = 0; j < Q; j++) {
        const q = -1 + 2 * j / (Q - 1), aq = Math.abs(q);
        const midrib = Math.exp(-(q / 0.13) * (q / 0.13)) * (1 - 0.45 * s);
        const cv = 0.5 + 0.5 * Math.cos((s * 11.0 + aq * 2.2) * Math.PI);
        const vein = cv * cv * cv * (1 - midrib) * (1 - s * 0.5) * 0.16;
        const edge = smooth(0.72, 1.0, aq) * (0.35 + 0.45 * s);
        const tone = clamp(0.24 + 0.10 * (1 - s) + 0.40 * midrib + vein + 0.24 * edge, 0.05, 1);
        out.push(cx + V[0] * Wd * width * q, cy + V[1] * Wd * width * q, cz + V[2] * Wd * width * q, tone, pid);
      }
    }
  }

  // =================================================================== wrap paper
  // A cone of paper gathered at the tie, rising to two shoulders with a soft V opening
  // in the middle. Folds fan out from the gather, grain breaks it up, the cut lip catches light.
  function wrapCloud(f, grow, out) {
    if (grow <= 0.002) return;
    const e = 1 - Math.pow(1 - grow, 2.1);
    const cell = CELL_WORLD;
    const tieY = f.tieY, topY = f.topY, vDip = f.vDip, halfW = f.halfW, z0 = f.z;
    const base = PALETTES[f.p].base, pid = f.palId;
    const spanY = topY - tieY;
    const ix0 = -Math.ceil(halfW / cell), ix1 = Math.ceil(halfW / cell);
    const iy0 = Math.floor(tieY / cell) - 1, iy1 = Math.ceil((topY + 0.01) / cell);
    for (let iy = iy0; iy <= iy1; iy++) {
      const ly = iy * cell;
      const u = (ly - tieY) / spanY;
      if (u < -0.01 || u > 1.02) continue;
      const halfWAt = 0.22 + (halfW - 0.22) * Math.pow(clamp(u, 0, 1), 0.80);
      for (let ix = ix0; ix <= ix1; ix++) {
        const lx = ix * cell, ax = Math.abs(lx);
        if (ax > halfWAt) continue;
        const yTop = topY - vDip * (1 - smooth(0.02, 0.58, ax / halfW));
        if (ly > yTop) continue;
        if ((ly - tieY) > e * (yTop - tieY)) continue;
        const ang = Math.atan2(lx, (ly - tieY) + 0.12 * spanY);
        const fold = 0.085 * Math.cos(9.5 * ang + 0.8) + 0.045 * Math.cos(21.0 * ang + 2.1);
        const hsh = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
        const grain = ((hsh - Math.floor(hsh)) - 0.5) * 0.10;
        const lip = 1 - smooth(0, 0.045, yTop - ly);
        const sideEdge = smooth(0.86, 1.0, ax / Math.max(halfWAt, 1e-6));
        const shade = smooth(0.34, 0.0, u);
        const tone = clamp(base + 0.12 * u + fold + grain + 0.15 * lip + 0.07 * sideEdge
          - 0.18 * shade - 0.08 * (lx / halfW), 0.08, 0.96);
        const zl = z0 + 0.05 * (1 - (lx / halfW) * (lx / halfW)) + 0.03 * clamp(u, 0, 1);
        out.push(lx, ly, zl, tone, pid);
      }
    }
  }

  // =================================================================== ribbon bow
  // Tied at the gather point: two satin loops, a knot and two swallow-tailed tails.
  function bowCloud(f, g, out) {
    if (g <= 0.002) return;
    const e = 1 - Math.pow(1 - g, 2.0);
    const zp = f.z + 0.125;
    const base = PALETTES[f.ribbon].base, pid = f.ribPalId;
    const ky = f.tieY + 0.014;
    const s = 0.35 + 0.65 * e;

    function patch(cx, cy, rx, ry, rot, dim, crease) {
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const nx = Math.ceil((rx * 1.35) / CELL_WORLD), ny = Math.ceil((ry * 1.35) / CELL_WORLD);
      for (let iy = -ny; iy <= ny; iy++) {
        for (let ix = -nx; ix <= nx; ix++) {
          const lx0 = ix * CELL_WORLD, ly0 = iy * CELL_WORLD;
          const qx = (cr * lx0 + sr * ly0) / rx, qy = (-sr * lx0 + cr * ly0) / ry;
          const d = qx * qx + qy * qy;
          if (d > 1) continue;
          let hole = 0;
          if (crease) {
            const hx = (qx - 0.20) / 0.52, hy = (qy - 0.08) / 0.44;
            hole = hx * hx + hy * hy < 1 ? 1 : 0;
          }
          const dome = Math.sqrt(1 - d);
          const hl = clamp(0.55 - 0.40 * qx + 0.30 * qy, 0, 1);
          const tone = clamp(base * dim + 0.22 * dome + 0.36 * hl - 0.26 * hole, 0.05, 1);
          out.push(cx + lx0, cy + ly0, zp - 0.02 * d + 0.012 * dome, tone, pid);
        }
      }
    }

    function tail(dir, len, sway) {
      const steps = 50;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const cx = dir * (0.026 + 0.130 * u + sway * Math.sin(u * 2.4) * 0.6) * s;
        const cy = ky - 0.014 - len * u * s;
        const wHalf = (0.036 + 0.018 * u) * s * (0.72 + 0.28 * Math.min(1, u * 6));
        const nq = Math.max(2, Math.ceil((2 * wHalf) / CELL_WORLD));
        for (let j = 0; j <= nq; j++) {
          const q = -1 + 2 * j / nq;
          if (u > 0.88 && Math.abs(q) < ((u - 0.88) / 0.12) * 0.85) continue;
          const hl = clamp(0.56 - 0.42 * q, 0, 1);
          const tone = clamp(base + 0.08 * (1 - u) + 0.34 * hl - 0.10 * Math.abs(q), 0.05, 1);
          out.push(cx + q * wHalf, cy, zp - 0.035 + 0.012 * (1 - u), tone, pid);
        }
      }
    }

    tail(-1, 0.30, 0.040);
    tail(1, 0.33, -0.035);
    patch(-0.074 * s, ky + 0.030 * s, 0.090 * s, 0.055 * s, 0.42, 1.00, true);
    patch(0.074 * s, ky + 0.028 * s, 0.090 * s, 0.055 * s, -0.42, 0.94, true);
    patch(0, ky, 0.036 * s, 0.042 * s, 0, 1.14, false);
  }

  // =================================================================== sparkles
  function sparkleCloud(f, bloom, time, out) {
    const gate = smooth(0.58, 0.70, bloom);
    if (gate <= 0.001) return;
    const step = 0.00405;
    for (let i = 0; i < f.list.length; i++) {
      const s = f.list[i];
      const tw = 0.5 + 0.5 * Math.sin(TAU * (time * s.rate + s.phase));
      const bright = gate * (0.20 + 0.80 * smooth(0.30, 0.85, tw));
      if (bright < 0.12) continue;
      const size = s.size, arm = step * (0.55 + 0.55 * bright);
      out.push(s.x, s.y, 1.6, clamp(0.72 + 0.28 * tw, 0, 1), f.palId);
      for (let k = 1; k <= size; k++) {
        const t = bright * (1 - 0.7 * k / (size + 1)), off = k * arm;
        out.push(s.x + off, s.y, 1.6, t, f.palId);
        out.push(s.x - off, s.y, 1.6, t, f.palId);
        out.push(s.x, s.y + off, 1.6, t, f.palId);
        out.push(s.x, s.y - off, 1.6, t, f.palId);
      }
      if (size > 1) {
        const d = arm * 0.72, t2 = bright * 0.5;
        out.push(s.x + d, s.y + d, 1.6, t2, f.palId);
        out.push(s.x - d, s.y - d, 1.6, t2, f.palId);
        out.push(s.x + d, s.y - d, 1.6, t2, f.palId);
        out.push(s.x - d, s.y + d, 1.6, t2, f.palId);
      }
    }
  }

  // =================================================================== butterfly
  // Luminous butterfly: two lobe-pairs per side filled with cyan gradients, bright wing roots,
  // dotted golden rims, pale body and two thin antennae. Wings flutter gently with p.
  function butterflyCloud(f, bloom, time, out) {
    if (bloom < f.t0) return;
    const grow = clamp((bloom - f.t0) / 0.16, 0, 1);
    const ge = 1 - Math.pow(1 - grow, 2.2);
    const size = f.size * ge;
    if (size <= 0.002) return;
    const cx = f.x, cy = f.y, cz = f.z, cell = CELL_WORLD;
    const pidWing = f.palId, pidRim = f.rimId, pidBody = f.bodyId;
    const flap = 0.86 + 0.14 * Math.cos(TAU * time * 10 + (f.phase || 0));
    const hover = Math.sin(TAU * time * 3 + (f.phase || 0)) * 0.018;
    const cyH = cy + hover;
    const step = (cell * 0.78) / size;

    // wing ellipses in local units (x outward from body, y up)
    const up = { cx: 0.50, cy: 0.44, rx: 0.50, ry: 0.72, th: -0.50 };
    const lo = { cx: 0.42, cy: -0.22, rx: 0.36, ry: 0.42, th: -0.95 };
    function prep(w) { w.cs = Math.cos(w.th); w.sn = Math.sin(w.th); }
    prep(up); prep(lo);
    function localD(w, x, y) {
      const dx = x - w.cx, dy = y - w.cy;
      const q = (w.cs * dx + w.sn * dy) / w.rx;
      const r = (-w.sn * dx + w.cs * dy) / w.ry;
      return { q: q, r: r, d: q * q + r * r };
    }

    for (let side = -1; side <= 1; side += 2) {
      // wing fill
      for (let y = -0.62; y <= 1.18; y += step) {
        for (let x = 0; x <= 1.10; x += step) {
          const du = localD(up, x, y), dl = localD(lo, x, y);
          const inU = du.d <= 1, inL = dl.d <= 1;
          if (!inU && !inL) continue;
          const d = inU && inL ? Math.min(du.d, dl.d) : (inU ? du.d : dl.d);
          const w = inU ? du : dl;
          const phi = Math.atan2(w.r, w.q);
          const vein = 0.07 * Math.cos(8.0 * phi) * (1 - d) + 0.045 * Math.cos(15.0 * phi + 0.6);
          const rootD = Math.hypot(x, y - 0.06);
          const rootGlow = clamp(1 - rootD / 0.46, 0, 1);
          const rim = smooth(0.70, 1.0, d);
          let tone = clamp(0.24 + 0.34 * (1 - d) + 0.30 * rootGlow + vein + 0.12 * rim, 0.05, 1);
          if (!inU && inL) tone = clamp(tone * 0.90, 0.05, 1);
          let pal = pidWing;
          const h1 = Math.sin(x * 91.7 + y * 47.3 + side * 13.1) * 43758.5453;
          if (rootD < 0.34 && (h1 - Math.floor(h1)) > 0.58) {
            pal = pidBody;
            tone = clamp(tone + 0.24, 0, 1);
          }
          const wx = cx + side * x * size * flap;
          const wy = cyH + y * size;
          const wz = cz + size * (0.10 * (1 - x) - 0.04 * d);
          out.push(wx, wy, wz, tone, pal);
        }
      }

      // dotted rims around each lobe
      function rimDots(w, count, skip, seed) {
        for (let k = 0; k < count; k++) {
          if (k % skip === 0) continue;
          const a = TAU * k / count;
          const qx = w.rx * Math.cos(a), qy = w.ry * Math.sin(a);
          const lx = w.cx + w.cs * qx - w.sn * qy;
          const ly = w.cy + w.sn * qx + w.cs * qy;
          const other = w === up ? lo : up;
          const od = localD(other, lx, ly);
          if (od.d < 0.94) continue;
          const wx = cx + side * lx * size * flap;
          const wy = cyH + ly * size;
          const wz = cz + size * (0.14 * (1 - lx) + 0.03);
          const rimPal = (k + seed) % 9 === 0 ? pidBody : pidRim;
          const rimTone = rimPal === pidBody ? 0.98 : 0.94;
          const e = cell * (rimPal === pidBody ? 0.9 : 0.72);
          out.push(wx, wy, wz, rimTone, rimPal);
          out.push(wx + e, wy, wz, rimTone, rimPal);
          out.push(wx - e, wy, wz, rimTone, rimPal);
          out.push(wx, wy + e, wz, rimTone, rimPal);
          out.push(wx, wy - e, wz, rimTone, rimPal);
          if (rimPal === pidBody) out.push(wx + e * 0.7, wy + e * 0.7, wz, rimTone, rimPal);
        }
      }
      rimDots(up, 120, 3, side + 1);
      rimDots(lo, 86, 3, side + 4);

      // antenna: thin curved line with tiny beads
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, u = 1 - t;
        const lx = 0.02 * u * u + 2 * u * t * 0.12 + t * t * 0.24;
        const ly = 0.36 * u * u + 2 * u * t * 0.66 + t * t * 0.84;
        const wx = cx + side * lx * size * flap;
        const wy = cyH + ly * size;
        const wz = cz + size * 0.16;
        const e = cell * (i % 5 === 0 ? 0.85 : 0.45);
        out.push(wx, wy, wz, i % 5 === 0 ? 0.96 : 0.78, pidRim);
        if (i % 5 === 0 || i > 23) {
          out.push(wx + e, wy, wz, 0.9, pidRim);
          out.push(wx, wy + e, wz, 0.9, pidRim);
        }
      }
    }

    // body: slender tapered thorax + abdomen down the centre
    for (let y = -0.38; y <= 0.36; y += step * 0.75) {
      const t = (y + 0.38) / 0.74;
      const hw = 0.012 + 0.030 * Math.sin(Math.PI * Math.pow(t, 0.78));
      for (let x = -hw; x <= hw; x += step * 0.7) {
        const tone = clamp(0.48 + 0.42 * (1 - Math.abs(x) / Math.max(hw, 1e-4)), 0, 1);
        out.push(cx + x * size, cyH + y * size, cz + size * 0.16, tone, pidBody);
      }
    }
  }

  function paintFlower(f, grow, out) {
    switch (f.t) {
      case 'rose': roseCloud(f, grow, out); break;
      case 'tulip': tulipCloud(f, grow, out); break;
      case 'radial': radialCloud(f, grow, out); break;
      case 'spike': spikeCloud(f, grow, out); break;
      case 'filler': fillerCloud(f, grow, out); break;
    }
  }

  return {
    GRID_W: GRID_W, GRID_H: GRID_H, CELL_WORLD: CELL_WORLD, TAU: TAU,
    PointBuf: PointBuf, clamp: clamp, smooth: smooth, mulberry32: mulberry32,
    norm3: norm3, cross: cross, matMul: matMul, rotX: rotX, rotY: rotY, rotZ: rotZ, tiltRot: tiltRot,
    bez: bez, bezd: bezd, stemPoint: stemPoint,
    roseCloud: roseCloud, tulipCloud: tulipCloud, radialCloud: radialCloud,
    spikeCloud: spikeCloud, fillerCloud: fillerCloud, stemCloud: stemCloud, leafCloud: leafCloud,
    wrapCloud: wrapCloud, bowCloud: bowCloud, sparkleCloud: sparkleCloud,
    butterflyCloud: butterflyCloud,
    paintFlower: paintFlower,
  };
});

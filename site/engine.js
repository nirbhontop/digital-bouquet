/* engine.js — bouquet assembler + glyph rasterizer.
   Geometry for every flower is built once (full bloom) and cached; each frame only
   reveals / scales the cached points, so even 80k points stay cheap. Pure math, no DOM. */
(function (root, factory) {
  const data = root.BouquetData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const paint = root.BouquetPaint || (typeof require !== 'undefined' ? require('./painters.js') : null);
  const api = factory(data, paint);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BouquetEngine = api;
})(typeof self !== 'undefined' ? self : this, function (DATA, P) {
  'use strict';

  const GRID_W = P.GRID_W, GRID_H = P.GRID_H, CELLS = GRID_W * GRID_H;
  const TAU = P.TAU, clamp = P.clamp;

  const PAL_LIST = Object.keys(DATA.PALETTES).map(function (k) { return DATA.PALETTES[k]; });
  const PAL_ID = {};
  Object.keys(DATA.PALETTES).forEach(function (k, i) { PAL_ID[k] = i; });

  function Bouquet(colId, seed) {
    if (typeof colId !== 'string') { seed = colId; colId = 'rose'; }
    seed = seed === undefined ? 6 : seed;
    let col = DATA.COLLECTIONS[0];
    for (let i = 0; i < DATA.COLLECTIONS.length; i++) {
      if (DATA.COLLECTIONS[i].id === colId) { col = DATA.COLLECTIONS[i]; break; }
    }
    this.col = col;
    this.id = col.id;
    this.seed = seed;
    this.flowers = [];
    this.stems = [];
    this.leaves = [];
    this.fillers = [];

    const rng = P.mulberry32(seed);
    const lcfg = col.leaf, items = col.items, wrapped = !!col.wrap;
    const stemPal = PAL_ID.stem;
    const leafPal = PAL_ID[lcfg.pal] !== undefined ? PAL_ID[lcfg.pal] : PAL_ID.leaf;
    const leafCount = lcfg.count === undefined ? 2 : lcfg.count;
    const upK = lcfg.up === undefined ? 0.40 : lcfg.up;
    const spreadK = (lcfg.spread === undefined ? 0.60 : lcfg.spread) / 0.60;
    const lenK = lcfg.len || 1, widK = lcfg.wid || 1, curlK = lcfg.curl || 1;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.t === 'filler') {
        this.fillers.push({
          t: 'filler', x: it.x, y: it.y, z: it.z, r: it.r, n: it.n || 3,
          p: it.p, palId: PAL_ID[it.p], stemPalId: stemPal, t0: 0, t1: 0,
        });
        continue;
      }
      const palId = PAL_ID[it.p];
      if (palId === undefined) throw new Error('unknown palette: ' + it.p);
      const p2 = it.p2 || it.p;
      const f = {
        t: it.t, p: it.p, palId: palId, p2: p2,
        palId2: PAL_ID[p2] === undefined ? palId : PAL_ID[p2],
        pos: [it.x, it.y, it.z], r: it.r, rot: P.tiltRot([it.tx, it.ty, it.tz]),
        n: it.n, o: it.o, k: it.k, seed: seed * 101 + i + 1, t0: 0, t1: 0,
      };
      this.flowers.push(f);

      // stem: when wrapped, every stem is cinched through the paper's gather point
      const anchorOff = it.t === 'tulip' ? 0.58 * it.r : it.t === 'spike' ? 0.98 * it.r
        : it.r > 0.34 ? 0.84 * it.r : 0.04 + 0.16 * it.r;
      const tipZ = (it.t === 'tulip' || it.t === 'spike') ? 0.02 : 0.14;
      const tip = [it.x, it.y - anchorOff, it.z - tipZ];
      let base, c1, c2;
      if (wrapped) {
        const tieX = col.wrap.tieX || 0, tieY = col.wrap.tieY;
        base = [(rng() * 2 - 1) * 0.085, -1.39 + 0.04 * rng(), -0.05 + 0.05 * rng()];
        const knot = [tieX + (rng() * 2 - 1) * 0.012, tieY + 0.01, 0.07 + 0.02 * rng()];
        const p1y = tieY - 0.24 - 0.05 * rng();
        c1 = [base[0] * 0.45, p1y, base[2] + 0.03];
        c2 = [(8 * knot[0] - base[0] - tip[0]) / 3 - c1[0],
              (8 * knot[1] - base[1] - tip[1]) / 3 - c1[1],
              (8 * knot[2] - base[2] - tip[2]) / 3 - c1[2]];
      } else {
        base = [0.30 * it.x + (rng() * 0.10 - 0.05) - 0.02, -1.41 + 0.05 * rng(), -0.10 + 0.05 * rng()];
        const bend = rng() * 0.44 - 0.22, dy = tip[1] - base[1];
        c1 = [base[0] + bend, base[1] + 0.48 * dy, base[2] + 0.06];
        c2 = [tip[0] - 0.45 * bend, tip[1] - 0.40 * dy, tip[2] + 0.02];
      }
      const stT0 = 0.012 + 0.0062 * Math.min(i, 15);
      const thick = it.t === 'spike' ? 0.0065 + 0.018 * it.r
        : 0.008 + 0.030 * Math.min(it.r, 0.26) + (it.r > 0.30 ? (it.r - 0.30) * 0.42 : 0);
      const stem = {
        p0: base, p1: c1, p2: c2, p3: tip, thickness: thick, palId: stemPal,
        t0: stT0, t1: stT0 + 0.215,
      };
      this.stems.push(stem);

      const side = it.x >= 0 ? 1 : -1;
      for (let k = 0; k < leafCount; k++) {
        const sLeaf = wrapped
          ? (leafCount === 1 ? 0.62 + 0.06 * rng() : (k === 0 ? 0.60 + 0.08 * rng() : 0.72 + 0.07 * rng()))
          : (leafCount === 1 ? 0.15 + 0.06 * rng() : (k === 0 ? 0.24 + 0.10 * rng() : 0.48 + 0.10 * rng()));
        const anchor = P.stemPoint(stem, sLeaf);
        const sgn = leafCount === 1 ? side : (k === 0 ? side : -side);
        const ang = sgn * (0.60 + 0.35 * rng()) * spreadK;
        // wrapped stems tuck their leaves behind the paper so only the tips fan out past the rim
        const dirZ = wrapped ? (-0.08 + 0.10 * rng()) : (0.15 + 0.20 * rng());
        const dir = P.norm3([Math.sin(ang), upK + 0.28 * rng(), dirZ]);
        const nrm = P.norm3([0.25 * sgn, -0.30, wrapped ? 0.55 : 1.0]);
        const length = (0.20 + 0.09 * rng()) * (0.85 + 0.65 * Math.min(it.r, 0.30)) * lenK;
        const width = length * (0.30 + 0.08 * rng()) * widK;
        const curl = (0.6 + 0.7 * rng()) * curlK;
        const lfT0 = stem.t0 + (stem.t1 - stem.t0) * Math.min(0.98, sLeaf);
        this.leaves.push({
          anchor: anchor, dir: dir, nrm: nrm, length: length, width: width, curl: curl,
          t0: lfT0, t1: lfT0 + 0.075, palId: leafPal,
        });
      }
    }

    // bloom schedule: explicit order when the recipe gives one, else back-to-front by depth
    let order = [];
    const seen = {};
    if (col.bloom) {
      for (let k = 0; k < col.bloom.length; k++) {
        const idx = col.bloom[k];
        if (idx < this.flowers.length && !seen[idx]) { order.push(idx); seen[idx] = 1; }
      }
      for (let i = 0; i < this.flowers.length; i++) if (!seen[i]) order.push(i);
    } else {
      for (let i = 0; i < this.flowers.length; i++) order.push(i);
      order.sort(function (a, b) {
        const da = this.flowers[a], db = this.flowers[b];
        return (da.pos[2] - db.pos[2]) || (da.r - db.r);
      }.bind(this));
    }
    const shift = col.bloomShift || (col.id === 'rose' ? 0.033 : 0.036);
    for (let rank = 0; rank < order.length; rank++) {
      const f = this.flowers[order[rank]];
      const t0 = 0.26 + shift * rank;
      f.t0 = t0;
      f.t1 = t0 + (f.t === 'rose' ? 0.30 : 0.27);
    }
    for (let j = 0; j < this.fillers.length; j++) {
      const fl = this.fillers[j];
      fl.t0 = 0.34 + 0.040 * j;
      fl.t1 = fl.t0 + 0.24;
    }
    if (col.wrap) {
      const wc = col.wrap;
      this.wrap = {
        p: wc.pal, palId: PAL_ID[wc.pal], ribbon: wc.ribbon, ribPalId: PAL_ID[wc.ribbon],
        tieY: wc.tieY, topY: wc.topY, vDip: wc.vDip, halfW: wc.halfW, z: wc.z === undefined ? 0.24 : wc.z,
        t0: 0.20, t1: 0.44,
      };
    }
    if (col.sparkles) {
      const rs = P.mulberry32(seed * 977 + 13), list = [];
      for (let i = 0; i < col.sparkles; i++) {
        const a = rs() * TAU, rad = 0.66 + rs() * 0.36;
        let x = Math.cos(a) * rad * 0.80, y = 0.36 + Math.sin(a) * rad * 0.62;
        if (y < -0.02) y = -0.02 + rs() * 0.10;
        if (y > 1.22) y = 1.22 - rs() * 0.08;
        list.push({ x: x, y: y, phase: rs(), rate: 1.3 + rs() * 2.0, size: 1 + (rs() < 0.55 ? 1 : 0) + (rs() < 0.30 ? 1 : 0) });
      }
      this.sparkles = { list: list, palId: PAL_ID[col.sparkPal || 'pearl'] };
    }
    if (col.butterfly) {
      const b = col.butterfly;
      this.butterfly = {
        x: b.x, y: b.y, z: b.z, size: b.size, phase: b.phase || 0,
        t0: b.t0 === undefined ? 0.50 : b.t0,
        palId: PAL_ID[b.pal || 'cyan'],
        rimId: PAL_ID[b.rimPal || 'butter'],
        bodyId: PAL_ID[b.bodyPal || 'cyanPale'],
      };
    }

    this.buildCache();
    this.buf = new P.PointBuf(this.totalPoints + 26000);
    this.depth = new Float32Array(CELLS);
    this.tone = new Float32Array(CELLS);
    this.pal = new Uint8Array(CELLS);
  }

  // ---------- build the full-bloom geometry once ----------
  Bouquet.prototype.buildCache = function () {
    const pb = new P.PointBuf(120000);
    const PX = [], PY = [], PZ = [], PB = [], PT = [], PP = [];
    const groups = [];
    const self = this;

    function addGroup(kind, t0, t1, center, birthFn, kScale) {
      const start = PX.length;
      const a = pb.a;
      for (let i = 0, o = 0; i < pb.n; i++, o += 5) {
        PX.push(a[o]); PY.push(a[o + 1]); PZ.push(a[o + 2]);
        PB.push(clamp(birthFn(a[o], a[o + 1], a[o + 2], i), 0, 1));
        PT.push(a[o + 3]); PP.push(a[o + 4]);
      }
      groups.push({ kind: kind, start: start, end: PX.length, t0: t0, t1: t1,
                    cx: center ? center[0] : 0, cy: center ? center[1] : 0, cz: center ? center[2] : 0,
                    kScale: kScale !== false });
      pb.reset();
    }

    // flowers
    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      P.paintFlower(f, 1.0, pb);
      const cx = f.pos[0], cy = f.pos[1], cz = f.pos[2];
      const Rmax = f.r * (f.t === 'rose' ? 1.15 : f.t === 'tulip' ? 1.35 : 1.05);
      addGroup('flower', f.t0, f.t1, f.pos, function (x, y, z, idx) {
        const u = Math.hypot(x - cx, y - cy, z - cz) / Rmax;
        const h = Math.sin(idx * 12.9898 + i * 3.1) * 43758.5453;
        return u * 0.84 + (h - Math.floor(h)) * 0.16;
      }, true);
    }
    // stems
    for (let i = 0; i < this.stems.length; i++) {
      const s = this.stems[i];
      P.stemCloud(s, 1.0, pb);
      const y0 = Math.min(s.p0[1], s.p3[1]), y1 = Math.max(s.p0[1], s.p3[1]);
      addGroup('static', s.t0, s.t1, null, function (x, y) {
        return (y - y0) / Math.max(y1 - y0, 1e-6);
      }, false);
    }
    // leaves
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i];
      P.leafCloud(l, 1.0, pb);
      const ax = l.anchor[0], ay = l.anchor[1], az = l.anchor[2], Lmax = l.length * 1.12;
      addGroup('static', l.t0, l.t1, null, function (x, y, z) {
        return Math.hypot(x - ax, y - ay, z - az) / Lmax;
      }, false);
    }
    // fillers
    for (let i = 0; i < this.fillers.length; i++) {
      const fl = this.fillers[i];
      P.fillerCloud(fl, 1.0, pb);
      const bx = 0.24 * fl.x, by = -1.27, bz = -0.06;
      let dmax = 1e-6;
      for (let k = 0, o = 0; k < pb.n; k++, o += 5) {
        const d = Math.hypot(pb.a[o] - bx, pb.a[o + 1] - by, pb.a[o + 2] - bz);
        if (d > dmax) dmax = d;
      }
      addGroup('static', fl.t0, fl.t1, null, function (x, y, z) {
        return Math.hypot(x - bx, y - by, z - bz) / dmax;
      }, false);
    }
    // paper wrap
    if (this.wrap) {
      const w = this.wrap;
      P.wrapCloud(w, 1.0, pb);
      addGroup('static', w.t0, w.t1, null, function (x, y) {
        const yTop = w.topY - w.vDip * (1 - P.smooth(0.02, 0.58, Math.abs(x) / w.halfW));
        return (y - w.tieY) / Math.max(yTop - w.tieY, 1e-6);
      }, false);
      // ribbon bow, scales out from the knot once the paper is up
      P.bowCloud(w, 1.0, pb);
      const kx = 0, ky = w.tieY + 0.014, kz = w.z + 0.12;
      addGroup('bow', w.t1 - 0.06, w.t1 + 0.10, [kx, ky, kz], function (x, y, z) {
        return Math.hypot(x - kx, y - ky, z - kz) / 0.36;
      }, true);
    }

    this.PX = new Float32Array(PX); this.PY = new Float32Array(PY); this.PZ = new Float32Array(PZ);
    this.PB = new Float32Array(PB); this.PT = new Float32Array(PT); this.PP = new Uint8Array(PP);
    this.groups = groups;
    this.totalPoints = PX.length;
  };

  // ---------- per-frame reveal ----------
  Bouquet.prototype.assemble = function (p, yawExtra, t) {
    p = clamp(p, 0, 1);
    const time = t === undefined ? p : t;
    const out = this.buf;
    const a = out.a;
    const PX = this.PX, PY = this.PY, PZ = this.PZ, PB = this.PB, PT = this.PT, PP = this.PP;
    const G = this.groups;
    let o = 0;
    for (let gi = 0; gi < G.length; gi++) {
      const g = G[gi];
      let gr = (p - g.t0) / (g.t1 - g.t0);
      if (gr <= 0) continue;
      if (gr > 1) gr = 1;
      const e = 1 - Math.pow(1 - gr, 2.2);
      const k = g.kScale ? (0.30 + 0.70 * e) : 1;
      const lim = gr * 1.03 + 0.001;
      const s0 = g.start, s1 = g.end;
      if (k !== 1) {
        const cx = g.cx, cy = g.cy, cz = g.cz;
        for (let i = s0; i < s1; i++) {
          if (PB[i] > lim) continue;
          a[o] = cx + (PX[i] - cx) * k;
          a[o + 1] = cy + (PY[i] - cy) * k;
          a[o + 2] = cz + (PZ[i] - cz) * k;
          a[o + 3] = PT[i]; a[o + 4] = PP[i]; o += 5;
        }
      } else {
        for (let i = s0; i < s1; i++) {
          if (PB[i] > lim) continue;
          a[o] = PX[i]; a[o + 1] = PY[i]; a[o + 2] = PZ[i];
          a[o + 3] = PT[i]; a[o + 4] = PP[i]; o += 5;
        }
      }
    }
    out.n = o / 5;
    if (this.sparkles) P.sparkleCloud(this.sparkles, p, time, out);
    if (this.butterfly) P.butterflyCloud(this.butterfly, p, time, out);
    const ang = 0.050 * Math.sin(TAU * 1.10 * time) + 0.018 * Math.sin(TAU * 0.63 * time + 1.0) + (yawExtra || 0);
    const c = Math.cos(ang), s = Math.sin(ang);
    const arr = out.a;
    for (let i = 0, oo = 0; i < out.n; i++, oo += 5) {
      const x = arr[oo], z = arr[oo + 2];
      arr[oo] = c * x + s * z;
      arr[oo + 2] = -s * x + c * z;
    }
    return out;
  };

  // ---------- glyph rasterizer: perspective projection into the 180x260 depth buffer ----------
  Bouquet.prototype.rasterize = function (p) {
    const pts = this.buf, a = pts.a;
    const depth = this.depth, tone = this.tone, pal = this.pal;
    depth.fill(-1e9);
    const focal = 2.55, zoom = 1.0 + 0.045 * p;
    const ky = 2.0 * (GRID_H / GRID_W);
    let count = 0;
    for (let i = 0, o = 0; i < pts.n; i++, o += 5) {
      const z = a[o + 2];
      const persp = focal / (focal - z);
      const gx = ((a[o] * persp * zoom) * 0.5 + 0.5) * GRID_W - 0.5;
      const gy = (0.5 - ((a[o + 1] + 0.04) * persp * zoom) / ky) * GRID_H - 0.5;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) continue;
      count++;
      const idx = iy * GRID_W + ix;
      if (z > depth[idx]) {
        depth[idx] = z;
        tone[idx] = a[o + 3];
        pal[idx] = a[o + 4];
      }
    }
    return count;
  };

  return {
    GRID_W: GRID_W, GRID_H: GRID_H, PALETTES: DATA.PALETTES, PAL_LIST: PAL_LIST, PAL_ID: PAL_ID,
    COLLECTIONS: DATA.COLLECTIONS, Bouquet: Bouquet,
  };
});

/* app.js — Flower Lab: full-bleed canvas player that draws every bouquet as live
   ASCII glyph art (character + colour per cell, rendered with real text), with
   per-scene dust assembly intros, glow, sparkle drift, landing gate, collection
   rail and controls. */
(function () {
  'use strict';

  var W = 1080, H = 1920;
  var FRAMES = 450, FPS = 30;          // 15 s living showcase loop after the intro
  var PREVIEW_FRAME = 300;             // still shown under the landing gate
  var INK_MS = 1700;                   // dust-stream intro: trail of glowing dust assembles the bouquet
  var TAU = Math.PI * 2;
  var COLS = (window.FlowerScenes && window.FlowerScenes.collections) || [];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- scene caches: full render, blurred bloom copy, ambient particles ----------
  var imageCache = {};   // id -> { img, ready, error, blur, amb, accents }
  var gSparks = {};      // tiny glow sprite cache
  var stateDirtyHook = function () {};

  var ASCII_FONT = 'Consolas, "Cascadia Mono", "DejaVu Sans Mono", "Courier New", monospace';
  var activeSceneId = null;
  var renderQueue = [];
  var renderScheduled = false;

  // ---------- live ASCII glyph art: decode the packed grid and draw real text ----------
  function parseAsciiBuffer(buf) {
    var dv = new DataView(buf);
    var hlen = dv.getUint32(0, true);
    var head = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 4, hlen)));
    var off = 4 + hlen;
    var n = head.cols * head.rows;
    var out = { head: head };
    out.char = new Uint8Array(buf, off, n); off += n;
    if (head.kind === 'standard') {
      out.front = new Uint8Array(buf, off, n * 3); off += n * 3;
      out.back = new Uint8Array(buf, off, n * 3); off += n * 3;
      var gn = head.glowW * head.glowH * 3;
      out.glow = new Uint8Array(buf, off, gn); off += gn;
    } else {
      out.color = new Uint8Array(buf, off, n * 3); off += n * 3;
      if (head.bgW) {
        var bn = head.bgW * head.bgH * 3;
        out.bg = new Uint8Array(buf, off, bn); off += bn;
      }
      if (head.dustCount) {
        var dust = [];
        for (var k = 0; k < head.dustCount; k++) {
          dust.push({ x: dv.getUint16(off, true), y: dv.getUint16(off + 2, true), g: dv.getUint8(off + 4), a: dv.getUint8(off + 5) });
          off += 6;
        }
        out.dust = dust;
      }
    }
    return out;
  }

  function decodeAsciiPayload(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer().then(parseAsciiBuffer);
  }

  // Rasterise the grid with real monospace glyphs: dim back colour under each cell,
  // bright front colour on the character itself, soft glow underneath, then max-blend.
  function renderGlyphArt(data) {
    var head = data.head;
    var cols = head.cols, rows = head.rows, cellW = head.cellW, cellH = head.cellH;
    var gridW = head.gridW, gridH = head.gridH;
    var n = cols * rows;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    g.fillStyle = 'rgb(' + head.background[0] + ',' + head.background[1] + ',' + head.background[2] + ')';
    g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';

    function blitRGB(arr, w, h, x, y, dw, dh, op, smooth) {
      var tc = document.createElement('canvas');
      tc.width = w; tc.height = h;
      var tctx = tc.getContext('2d');
      var im = tctx.createImageData(w, h);
      var d = im.data, count = w * h;
      for (var q = 0, j = 0, r = 0; q < count; q++, j += 4, r += 3) {
        d[j] = arr[r]; d[j + 1] = arr[r + 1]; d[j + 2] = arr[r + 2]; d[j + 3] = 255;
      }
      tctx.putImageData(im, 0, 0);
      g.save();
      g.globalCompositeOperation = op || 'source-over';
      g.imageSmoothingEnabled = smooth !== false;
      g.drawImage(tc, x, y, dw, dh);
      g.restore();
    }

    if (data.bg) blitRGB(data.bg, head.bgW, head.bgH, 0, 0, W, H, 'source-over', true);
    if (data.glow) blitRGB(data.glow, head.glowW, head.glowH, 0, 0, W, H, 'lighten', true);

    // per-cell dim fill layer (the colour between the glyph strokes)
    var bc = document.createElement('canvas');
    bc.width = cols; bc.height = rows;
    var bctx = bc.getContext('2d');
    var bim = bctx.createImageData(cols, rows);
    var bd = bim.data;
    var i, j, k;
    if (head.kind === 'standard') {
      var back = data.back;
      for (i = 0, j = 0, k = 0; i < n; i++, j += 4, k += 3) {
        bd[j] = back[k]; bd[j + 1] = back[k + 1]; bd[j + 2] = back[k + 2]; bd[j + 3] = 255;
      }
    } else {
      var color = data.color;
      var cf = head.cellFill || 0.6;
      for (i = 0, j = 0, k = 0; i < n; i++, j += 4, k += 3) {
        bd[j] = (color[k] * cf) | 0; bd[j + 1] = (color[k + 1] * cf) | 0; bd[j + 2] = (color[k + 2] * cf) | 0; bd[j + 3] = 255;
      }
    }
    bctx.putImageData(bim, 0, 0);

    var lc = document.createElement('canvas');
    lc.width = W; lc.height = H;
    var lg = lc.getContext('2d');
    lg.fillStyle = '#000';
    lg.fillRect(0, 0, W, H);
    lg.imageSmoothingEnabled = false;
    lg.drawImage(bc, 0, 0, gridW, gridH);

    lg.font = 'bold ' + head.size + 'px ' + ASCII_FONT;
    lg.textAlign = 'left';
    lg.textBaseline = 'middle';
    var chars = head.chars;
    var front = head.kind === 'standard' ? data.front : data.color;
    var twinkles = [];
    var twHits = 0;
    for (var r = 0; r < rows; r++) {
      var y = r * cellH + cellH * 0.5;
      var rowOff = r * cols;
      for (var c = 0; c < cols; c++) {
        var idx = rowOff + c;
        var ch = chars.charAt(data.char[idx]);
        if (ch === ' ') continue;
        var o = idx * 3;
        var fr = front[o], fg = front[o + 1], fb = front[o + 2];
        if (fr + fg + fb < 12) continue;
        var x = c * cellW;
        lg.fillStyle = 'rgb(' + fr + ',' + fg + ',' + fb + ')';
        lg.fillText(ch, x, y);
        if (fr + fg + fb > 330) {
          twHits++;
          if (twHits % 11 === 0 && twinkles.length < 280) {
            twinkles.push([x, y, ch, fr, fg, fb, (twHits * 0.6180339887) % 1, 0.55 + ((twHits * 0.137) % 1) * 0.9]);
          }
        }
      }
    }

    g.save();
    g.globalCompositeOperation = 'lighten';
    g.drawImage(lc, 0, 0);
    g.restore();

    if (data.dust && data.dust.length) {
      g.save();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 ' + (head.dustSize || 22) + 'px ' + ASCII_FONT;
      var dc = head.dustColor || [255, 206, 130];
      var dg = '.+*';
      for (var di = 0; di < data.dust.length; di++) {
        var du = data.dust[di];
        if (du.a <= 0) continue;
        g.fillStyle = 'rgba(' + dc[0] + ',' + dc[1] + ',' + dc[2] + ',' + (du.a / 255).toFixed(3) + ')';
        g.fillText(dg.charAt(du.g), du.x, du.y);
      }
      g.restore();
    }

    return { canvas: cv, twinkles: twinkles, size: head.size };
  }

  // live twinkling glyph layer drawn over the glyph art during the showcase loop
  function drawGlyphTwinkles(target, entry, t, zoom, fx, fy, sx, sy) {
    var tw = entry.twinkles;
    if (!tw || !tw.length) return;
    target.save();
    target.translate(fx + sx, fy + sy);
    target.scale(zoom, zoom);
    target.translate(-fx, -fy);
    target.font = 'bold ' + entry.glyphSize + 'px ' + ASCII_FONT;
    target.textAlign = 'left';
    target.textBaseline = 'middle';
    target.globalCompositeOperation = 'lighter';
    for (var i = 0; i < tw.length; i++) {
      var c = tw[i];
      var wave = Math.sin(TAU * (t * c[7] * 4 + c[6]));
      if (wave <= 0.3) continue;
      var a = (wave - 0.3) / 0.7;
      var tr = Math.min(255, c[3] + 46), tg = Math.min(255, c[4] + 46), tb = Math.min(255, c[5] + 46);
      target.fillStyle = 'rgba(' + tr + ',' + tg + ',' + tb + ',' + (0.62 * a).toFixed(3) + ')';
      target.fillText(c[2], c[0], c[1]);
    }
    target.restore();
  }

  function scheduleGlyphPump() {
    if (renderScheduled) return;
    renderScheduled = true;
    window.setTimeout(pumpGlyphQueue, 0);
  }

  function pumpGlyphQueue() {
    renderScheduled = false;
    if (!renderQueue.length) return;
    var pick = 0;
    for (var i = 0; i < renderQueue.length; i++) {
      if (renderQueue[i].id === activeSceneId) { pick = i; break; }
    }
    var entry = renderQueue.splice(pick, 1)[0];
    renderGlyphEntry(entry);
    if (renderQueue.length) scheduleGlyphPump();
  }

  function renderGlyphEntry(entry) {
    entry.queued = false;
    if (entry.rendered) return;
    entry.rendered = true;
    try {
      var art = renderGlyphArt(entry.data);
      entry.img = art.canvas;
      entry.twinkles = art.twinkles;
      entry.glyphSize = art.size;
      entry.blur = buildBlur(entry.img);
      entry.dust = buildDust(entry.img);
      entry.ready = true;
    } catch (e) {
      entry.error = true;
      entry.ready = false;
    }
    entry.data = null;
    if (!entry.counted) { entry.counted = true; loadStats.loaded++; }
    var ws = entry.waiters; entry.waiters = [];
    for (var i = 0; i < ws.length; i++) { try { ws[i](entry); } catch (err) {} }
    stateDirtyHook();
  }

  function glowSprite(rgb) {
    var key = rgb.join(',');
    if (gSparks[key]) return gSparks[key];
    var cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    var c = cv.getContext('2d');
    var gr = c.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.95)');
    gr.addColorStop(0.25, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.55)');
    gr.addColorStop(0.6, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.16)');
    gr.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    gSparks[key] = cv;
    return cv;
  }

  function buildAmbient(col, idx) {
    var rs = mulberry32((idx + 1) * 977 + 41);
    var accents = (col.accent || [[255, 210, 225], [255, 235, 240]]).map(function (c) { return c.slice(); });
    var palette = [accents[0], accents[1] || accents[0], [255, 246, 238]];
    var stars = [], motes = [];
    for (var i = 0; i < 22; i++) {
      stars.push({
        x: rs() * W, y: rs() * H,
        size: 5 + rs() * rs() * 22,
        rgb: palette[Math.floor(rs() * palette.length)],
        phase: rs(), rate: 2 + Math.floor(rs() * 5),
        base: 0.35 + rs() * 0.55,
      });
    }
    for (var j = 0; j < 16; j++) {
      motes.push({
        x: rs() * W, y: rs(), r: 1.4 + rs() * 2.6,
        rgb: palette[Math.floor(rs() * palette.length)],
        phase: rs(), riseCycles: 1 + Math.floor(rs() * 2),
        sway: 18 + rs() * 54, swayCycles: 1 + Math.floor(rs() * 3),
        alpha: 0.22 + rs() * 0.40, pulse: 2 + Math.floor(rs() * 3),
      });
    }
    return { stars: stars, motes: motes };
  }

  // Sample the finished scene into ~3k glowing dust specks; the intro streams them
  // in from a butterfly trail (bottom wrap first, top petals last) until they form
  // the whole bouquet, like the reel's 4-second dust intro.
  function buildDust(img) {
    var sw = 135, sh = 240;
    var cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, sw, sh);
    var data = cx.getImageData(0, 0, sw, sh).data;
    var cells = [];
    for (var iy = 0; iy < sh; iy++) {
      for (var ix = 0; ix < sw; ix++) {
        var p = (iy * sw + ix) * 4;
        var r = data[p], g = data[p + 1], b = data[p + 2];
        var lum = Math.max(r, g, b) / 255;
        if (lum < 0.115) continue;
        cells.push([ix, iy, r, g, b, lum]);
      }
    }
    var target = 3200;
    var stride = Math.max(1, cells.length / target);
    var rs = mulberry32(4242);
    var specks = [];
    for (var f = 0; f < cells.length; f += stride) {
      var cell = cells[Math.floor(f)];
      // jitter within the 8px cell; push colour toward saturation so specks pop
      var tx = (cell[0] + 0.12 + 0.76 * rs()) * (W / sw);
      var ty = (cell[1] + 0.12 + 0.76 * rs()) * (H / sh);
      var boost = 1.12;
      var v = ty / H;
      var climb = 1 - v;                       // 0 at the stem tip, 1 at the top blooms
      var arrive = 0.28 + 0.44 * climb + (rs() - 0.5) * 0.08;
      specks.push({
        tx: tx, ty: ty,
        r: Math.min(255, cell[2] * boost),
        g: Math.min(255, cell[3] * boost),
        b: Math.min(255, cell[4] * boost),
        arrive: Math.max(0.10, Math.min(0.78, arrive)),
        flight: 0.30 + rs() * 0.04,
        side: (rs() - 0.5) * (170 + rs() * 230),
        jx: (rs() - 0.5) * 150,
        jy: (rs() - 0.5) * 110,
        phase: rs() * TAU,
        tw: 0.75 + rs() * 0.5,
        size: 0.9 + Math.pow(rs(), 2.2) * 1.1,
      });
    }
    return { specks: specks };
  }

  function buildBlur(img, ctx) {
    var cv = document.createElement('canvas');
    cv.width = 270; cv.height = 480;
    var c = cv.getContext('2d');
    try { c.filter = 'blur(5px)'; } catch (e) {}
    c.drawImage(img, -10, -10, 290, 500);
    try { c.filter = 'none'; } catch (e) {}
    // second soft pass via self-blit keeps highlights creamy on every engine
    var cv2 = document.createElement('canvas');
    cv2.width = 135; cv2.height = 240;
    var c2 = cv2.getContext('2d');
    c2.drawImage(cv, 0, 0, 135, 240);
    c.drawImage(cv2, -8, -14, 286, 508);
    return cv;
  }

  function loadScene(col, idx, onReady) {
    var id = col.id;
    var entry = imageCache[id];
    if (entry) {
      if (entry.ready) { if (onReady) onReady(entry); }
      else if (onReady) entry.waiters.push(onReady);
      return entry;
    }
    entry = {
      id: id, img: null, data: null, ready: false, error: false, rendered: false, queued: false,
      blur: null, dust: null, amb: null, twinkles: null, glyphSize: 7, accents: col.accent,
      counted: false, waiters: onReady ? [onReady] : [],
    };
    imageCache[id] = entry;
    entry.amb = buildAmbient(col, idx);
    function fail() {
      entry.error = true;
      if (!entry.counted) { entry.counted = true; loadStats.loaded++; }
      var ws = entry.waiters; entry.waiters = [];
      for (var i = 0; i < ws.length; i++) { try { ws[i](entry); } catch (err) {} }
      stateDirtyHook();
    }
    var script = document.createElement('script');
    script.src = col.ascii;
    script.async = true;
    script.onload = function () {
      var store = window.FLOWER_ASCII || {};
      var b64 = store[id];
      if (b64) { try { delete store[id]; } catch (e) { store[id] = null; } }
      if (!b64 || typeof DecompressionStream === 'undefined') { fail(); return; }
      decodeAsciiPayload(b64).then(function (data) {
        entry.data = data;
        entry.queued = true;
        renderQueue.push(entry);
        scheduleGlyphPump();
      }).catch(fail);
    };
    script.onerror = fail;
    document.head.appendChild(script);
    return entry;
  }

  // ---------- ASCII loading animation: glyph particles converge into a rose ----------
  var ASCII_ROSE = [
    '    .-~~-.        .-~~-.    ',
    '  .\' .--. \'.    .\' .--. \'.  ',
    ' /  /    \\  \\  /  /    \\  \\ ',
    '|  |  ()  |  ||  |  ()  |  |',
    ' \\  \\    /  /  \\  \\    /  / ',
    '  \'. \'--\' .\'    \'. \'--\' .\'  ',
    '    \'-~~-\'        \'-~~-\'    ',
    '              |||             ',
    '             / | \\            ',
  ];
  var SPIN = ['|', '/', '-', '\\'];
  var loadStats = { total: 0, loaded: 0 };

  // ---------- boot ----------
  function init() {
    var canvas = document.getElementById('stage');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');

    var gate = document.getElementById('gate');
    var stageShade = document.getElementById('stageShade');
    var stageTitle = document.getElementById('stageTitle');
    var tabBar = document.getElementById('collections');
    var tabsPrev = document.getElementById('tabsPrev');
    var tabsNext = document.getElementById('tabsNext');
    var music = window.FlowerMusic || null;

    // working layer for the masked, zoomed scene
    var layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    var lctx = layer.getContext('2d');

    // ambient sparkle layer
    var ambCanvas = document.createElement('canvas');
    ambCanvas.width = W; ambCanvas.height = H;
    var actx = ambCanvas.getContext('2d');

    // loader layer: glyph particles assemble into ASCII_ROSE, then a small blurred copy supplies glow
    var pCanvas = document.createElement('canvas');
    pCanvas.width = W; pCanvas.height = H;
    var pctx = pCanvas.getContext('2d');
    var pBlurCanvas = document.createElement('canvas');
    pBlurCanvas.width = 270; pBlurCanvas.height = 480;
    var pBlurCtx = pBlurCanvas.getContext('2d');
    var MONO = '"Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';

    var loaderGeo = (function () {
      var lines = ASCII_ROSE, lh = 58, lh2 = 30, maxLen = 0, i;
      for (i = 0; i < lines.length; i++) maxLen = Math.max(maxLen, lines[i].length);
      var measure = 1;
      try {
        ctx.save();
        ctx.font = '700 46px ' + MONO;
        measure = ctx.measureText('M').width || 27.6;
        ctx.restore();
      } catch (e) { measure = 27.6; }
      var x0 = W / 2 - (maxLen * measure) / 2;
      var top = H * 0.34 - (lines.length * lh) / 2;
      var particles = [], glyphs = ['+', '*', '.', ':', 'x'];
      var idx = 0;
      for (var r = 0; r < lines.length; r++) {
        for (var c = 0; c < lines[r].length; c++) {
          var ch = lines[r][c];
          if (ch === ' ') continue;
          var rng = mulberry32(1337 + idx * 977 + r * 31 + c * 7);
          particles.push({
            ch: ch,
            tx: x0 + c * measure + measure / 2,
            ty: top + r * lh,
            col: c, row: r,
            delay: rng() * 0.30,
            dur: 0.50 + rng() * 0.14,
            angle: rng() * TAU,
            dist: 380 + rng() * 560,
            spin: (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 1.8),
            glyph: glyphs[Math.floor(rng() * glyphs.length)],
            wobble: 6 + rng() * 12,
            phase: rng() * TAU,
            pulse: 0.6 + rng() * 0.4,
          });
          idx++;
        }
      }
      var dust = [];
      var dr = mulberry32(90210);
      for (i = 0; i < 76; i++) {
        dust.push({
          x: dr() * W, y: dr() * H,
          r: 1.4 + dr() * 3.4,
          rise: 40 + dr() * 150,
          sway: 16 + dr() * 64,
          phase: dr() * TAU,
          alpha: 0.16 + dr() * 0.42,
          glyph: dr() < 0.30 ? '+' : (dr() < 0.4 ? '*' : '.'),
        });
      }
      return { particles: particles, dust: dust, chW: measure, top: top, lh: lh, x0: x0 };
    })();

    // half-resolution additive buffer for the dust-stream intro
    var dustCanvas = document.createElement('canvas');
    dustCanvas.width = 540; dustCanvas.height = 960;
    var dustCtx = dustCanvas.getContext('2d');
    var dustImgData = dustCtx.createImageData(540, 960);
    var dustBuf = dustImgData.data;

    // butterfly-style guide path the dust launches from (orbits down around the bouquet)
    function trailXY(s) {
      var c = clamp(s, 0, 1);
      var a = TAU * (0.10 + 1.55 * c);
      var rx = W * (0.37 - 0.08 * c);
      var ry = H * (0.19 - 0.05 * c);
      return [
        W * 0.5 + Math.cos(a) * rx,
        H * (0.16 + 0.60 * c) + Math.sin(a * 1.7 + 0.5) * ry * 0.55,
      ];
    }

    var INTRO_MODES = {
      crystal_rose: 'trail',
      butterfly_blossoms: 'flutter',
      ember_roses: 'ember',
      luminous_peonies: 'rings',
      peony_bouquet: 'petals',
      lantern_tulips: 'lantern',
      tulip_bouquet: 'glyphrain',
      sunflower_bouquet: 'sunburst',
      daisy_bouquet: 'vortex',
      lavender_bouquet: 'breeze',
      lily_bouquet: 'rise',
      silk_poppies: 'ribbons',
      watercolor_blooms: 'rain',
    };
    var RING_CENTERS = [[W * 0.62, H * 0.28], [W * 0.30, H * 0.46], [W * 0.68, H * 0.64]];
    var WORD_CHARS = 'tulipbloompaperbowribbonsilkrose';
    var FLY_CORNERS = [[-40, -40], [W + 40, -40], [W + 40, H + 40], [-40, H + 40]];

    // Position of one dust speck at local flight progress `raw` for each intro style.
    function flyPos(mode, s, i, raw, launch) {
      var tx = s.tx, ty = s.ty, x, y, sx, sy, dx, dy, len, px, py, a, r, st, es, bow;
      es = raw * raw * (3 - 2 * raw);
      if (mode === 'trail') {
        st = trailXY(clamp(Math.max(0, launch) * 1.42, 0, 0.96));
        sx = st[0] + s.jx; sy = st[1] + s.jy;
        dx = tx - sx; dy = ty - sy; len = Math.hypot(dx, dy) || 1; px = -dy / len; py = dx / len;
        var arcT = Math.sin(Math.PI * raw) * s.side;
        var wobT = Math.sin(raw * 9 + s.phase) * 22 * (1 - raw);
        x = sx + dx * es + px * (arcT + wobT);
        y = sy + dy * es + py * (arcT + wobT) + Math.cos(raw * 11 + s.phase) * 12 * (1 - raw);
        return [x, y];
      }
      if (mode === 'flutter') {
        var sideF = (i % 2) ? 1 : -1;
        var ft = Math.max(0, launch);
        sx = W * (sideF < 0 ? 0.26 : 0.74) + Math.cos(sideF * TAU * ft * 1.9 + 0.4) * W * 0.20 + s.jx * 0.45;
        sy = H * (0.20 + 0.16 * ft) + Math.sin(sideF * TAU * ft * 1.9 * 1.8) * H * 0.075 + s.jy * 0.45;
        dx = tx - sx; dy = ty - sy;
        var swF = Math.sin(Math.PI * raw);
        var curlF = (200 + 70 * Math.sin(s.phase)) * swF;
        var caF = s.phase + raw * 4.6;
        x = sx + dx * es + Math.cos(caF) * curlF;
        y = sy + dy * es + Math.sin(caF) * curlF * 0.85;
        return [x, y];
      }
      if (mode === 'ember') {
        sx = W * 0.5 + s.jx * 3.0 + (tx - W * 0.5) * 0.32;
        sy = H * (0.99 + ((s.jy + 55) / 550) * 0.14);
        dx = tx - sx; dy = ty - sy;
        bow = Math.sin(Math.PI * raw);
        x = sx + dx * es + Math.sin(raw * 7 + s.phase) * 38 * bow;
        y = sy + dy * es - 34 * bow * Math.cos(s.phase * 0.5);
        return [x, y];
      }
      if (mode === 'rings') {
        st = RING_CENTERS[i % 3];
        a = s.phase;
        r = 26 + s.tw * 34;
        sx = st[0] + Math.cos(a) * r; sy = st[1] + Math.sin(a) * r;
        dx = tx - sx; dy = ty - sy; len = Math.hypot(dx, dy) || 1; px = -dy / len; py = dx / len;
        bow = Math.sin(Math.PI * raw);
        var bow2 = Math.sin(Math.PI * raw * 2);
        x = sx + dx * es + Math.cos(a) * bow * 120 + px * bow2 * 70;
        y = sy + dy * es + Math.sin(a) * bow * 120 + py * bow2 * 70;
        return [x, y];
      }
      if (mode === 'petals') {
        sx = ((i * 0.61803398875) % 1) * W + s.jx * 0.6;
        sy = -40 - (s.phase / TAU) * 180;
        dx = tx - sx; dy = ty - sy;
        y = sy + dy * Math.pow(raw, 1.15);
        x = sx + dx * es + Math.sin(raw * 5.2 + s.phase) * 85 * (1 - raw * 0.6);
        return [x, y];
      }
      if (mode === 'lantern') {
        var lane = i % 5;
        var lt = clamp(Math.max(0, launch) * 1.05, 0, 0.92);
        var lx = W * (0.12 + 0.19 * lane) + Math.sin(lt * TAU * 0.7 + lane * 1.3) * 46;
        var ly = H * (0.97 - 0.66 * lt);
        sx = lx + s.jx * 0.45; sy = ly + s.jy * 0.45;
        dx = tx - sx; dy = ty - sy; len = Math.hypot(dx, dy) || 1; px = -dy / len; py = dx / len;
        bow = Math.sin(Math.PI * raw);
        x = sx + dx * es + px * bow * (120 + s.side * 0.4) + Math.sin(raw * 6 + s.phase) * 24 * bow;
        y = sy + dy * es + py * bow * (80 + s.side * 0.25);
        return [x, y];
      }
      if (mode === 'glyphrain') {
        sx = tx + s.jx * 0.35; sy = -60 - (s.phase / TAU) * 140;
        x = sx + Math.sin(raw * 4 + s.phase) * 10 * (1 - raw);
        y = sy + (ty - sy) * Math.pow(raw, 1.12);
        return [x, y];
      }
      if (mode === 'sunburst') {
        var bsx = W * 0.5, bsy = H * 0.42;
        var angS = Math.atan2(ty - bsy, tx - bsx) + (s.side / 800) * (1 - raw) * 0.9;
        var distS = Math.hypot(tx - bsx, ty - bsy);
        var rrS = distS * es + Math.sin(Math.PI * raw) * (180 + s.tw * 160);
        x = bsx + Math.cos(angS) * rrS + s.jx * 0.15 * (1 - raw);
        y = bsy + Math.sin(angS) * rrS * 0.96 + s.jy * 0.15 * (1 - raw);
        return [x, y];
      }
      if (mode === 'vortex') {
        var vsx = W * 0.5, vsy = H * 0.42;
        var txp = tx - vsx, typ = ty - vsy;
        var rt = Math.hypot(txp, typ);
        var at = Math.atan2(typ, txp);
        var a0 = s.phase;
        var r0 = 560 + (s.jx + 75) * 3.2;
        var turns = 1.15 + (s.phase / TAU) * 0.85;
        var angV = a0 + (at - a0 + turns * TAU) * es;
        var rcur = r0 * (1 - es) + rt * es;
        x = vsx + Math.cos(angV) * rcur;
        y = vsy + 0.95 * Math.sin(angV) * rcur;
        return [x, y];
      }
      if (mode === 'breeze') {
        var left = (i % 2 === 0);
        sx = left ? -60 : W + 60;
        sy = ty + s.jy * 1.3 + Math.sin(s.phase) * 120;
        dx = tx - sx; dy = ty - sy;
        var waveB = Math.sin(Math.PI * raw) * Math.sin(raw * 4.4 + s.phase) * 86;
        x = sx + dx * es;
        y = sy + dy * es + waveB;
        return [x, y];
      }
      if (mode === 'rise') {
        sx = tx + s.jx * 0.28;
        sy = H * 1.01 + (s.phase / TAU) * 120;
        dx = tx - sx; dy = ty - sy;
        x = sx + dx * es + Math.sin(raw * 4.6 + s.phase) * 28 * (1 - raw);
        y = sy + dy * Math.pow(raw, 0.86);
        return [x, y];
      }
      if (mode === 'ribbons') {
        var corner = i % 4;
        sx = FLY_CORNERS[corner][0]; sy = FLY_CORNERS[corner][1];
        dx = tx - sx; dy = ty - sy; len = Math.hypot(dx, dy) || 1; px = -dy / len; py = dx / len;
        var sb = s.side * 1.15;
        var c1x = sx + dx * 0.24 + px * sb, c1y = sy + dy * 0.24 + py * sb;
        var c2x = sx + dx * 0.76 - px * sb, c2y = sy + dy * 0.76 - py * sb;
        var iu = 1 - raw;
        x = iu * iu * iu * sx + 3 * iu * iu * raw * c1x + 3 * iu * raw * raw * c2x + raw * raw * raw * tx;
        y = iu * iu * iu * sy + 3 * iu * iu * raw * c1y + 3 * iu * raw * raw * c2y + raw * raw * raw * ty;
        return [x, y];
      }
      if (mode === 'rain') {
        sx = tx + s.jx * 0.75;
        sy = -70 - (s.phase / TAU) * 220;
        x = sx + Math.sin(raw * 3 + s.phase) * 10 * (1 - raw);
        y = sy + (ty - sy) * Math.pow(raw, 1.35);
        return [x, y];
      }
      return [tx, ty];
    }

    function addDust(buf, x, y, r, g, b, alpha, rad) {
      var bw = 540, bh = 960;
      var x0 = Math.floor(x - rad), x1 = Math.ceil(x + rad);
      var y0 = Math.floor(y - rad), y1 = Math.ceil(y + rad);
      var span = rad + 0.7, inv = 1 / (span * span);
      if (x1 < 0 || y1 < 0 || x0 >= bw || y0 >= bh) return;
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
      if (x1 >= bw) x1 = bw - 1; if (y1 >= bh) y1 = bh - 1;
      for (var yy = y0; yy <= y1; yy++) {
        var dy = yy - y;
        for (var xx = x0; xx <= x1; xx++) {
          var dx = xx - x;
          var d2 = dx * dx + dy * dy;
          if (d2 > span * span) continue;
          var w = (1 - d2 * inv) * alpha;
          if (w <= 0) continue;
          var idx = (yy * bw + xx) * 4;
          buf[idx] = Math.min(255, buf[idx] + r * w);
          buf[idx + 1] = Math.min(255, buf[idx + 1] + g * w);
          buf[idx + 2] = Math.min(255, buf[idx + 2] + b * w);
          buf[idx + 3] = 255;
        }
      }
    }

    var vignette = (function () {
      var v = ctx.createRadialGradient(W * 0.5, H * 0.46, H * 0.28, W * 0.5, H * 0.46, H * 0.74);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(0.74, 'rgba(0,0,0,0.16)');
      v.addColorStop(1, 'rgba(0,0,0,0.58)');
      return v;
    })();

    var state = {
      colIndex: 0, progress: PREVIEW_FRAME, playing: false, glow: true,
      dirty: true, lastFrame: -1, renderMs: 0, entered: false, switching: false,
      loadedId: null, bloomP: 1, inking: false, inkStart: 0,
    };
    var initAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    stateDirtyHook = function () { state.dirty = true; };
    loadStats.total = COLS.length;
    loadStats.loaded = 0;
    var current = null;       // image cache entry for active collection
    var auraGrad = null;
    var titleTimer = null, switchTimer = null;
    var focusX = W * 0.5, focusY = H * 0.36, maxR = 1080;

    function measureFocus(col) {
      var f = col.focus || [0.5, 0.36];
      focusX = f[0] * W; focusY = f[1] * H;
      maxR = Math.max(
        Math.hypot(focusX, focusY),
        Math.hypot(W - focusX, focusY),
        Math.hypot(focusX, H - focusY),
        Math.hypot(W - focusX, H - focusY)
      );
    }

    function makeAura(col) {
      var acc = col.accent || [[255, 150, 180], [255, 220, 230]];
      var a = acc[0], b = acc[1] || acc[0];
      var g = ctx.createRadialGradient(focusX, focusY, 0, focusX, focusY, W * 0.95);
      g.addColorStop(0, 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',0.26)');
      g.addColorStop(0.45, 'rgba(' + b[0] + ',' + b[1] + ',' + b[2] + ',0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      return g;
    }

    // ---------- tabs ----------
    var tabs = [];
    if (tabBar) {
      for (var ci = 0; ci < COLS.length; ci++) {
        (function (idx) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'col-tab';
          b.setAttribute('role', 'tab');
          b.title = COLS[idx].title + '  (key ' + (idx + 1) + ')';
          var num = document.createElement('span');
          num.className = 'num';
          num.textContent = String(idx + 1).padStart(2, '0');
          var nm = document.createElement('span');
          nm.textContent = COLS[idx].title;
          b.appendChild(num);
          b.appendChild(nm);
          b.addEventListener('click', function () { selectCollection(idx); });
          tabBar.appendChild(b);
          tabs.push(b);
        })(ci);
      }
    }

    function updateTabArrows() {
      if (!tabBar) return;
      var max = tabBar.scrollWidth - tabBar.clientWidth;
      if (tabsPrev) tabsPrev.disabled = tabBar.scrollLeft <= 1 || max <= 1;
      if (tabsNext) tabsNext.disabled = tabBar.scrollLeft >= max - 1 || max <= 1;
    }
    function scrollTabsBy(dir) {
      if (!tabBar) return;
      var step = Math.max(180, tabBar.clientWidth * 0.6) * dir;
      if (tabBar.scrollBy) tabBar.scrollBy({ left: step, behavior: 'smooth' });
      else tabBar.scrollLeft += step;
    }
    if (tabsPrev) tabsPrev.addEventListener('click', function () { scrollTabsBy(-1); });
    if (tabsNext) tabsNext.addEventListener('click', function () { scrollTabsBy(1); });
    if (tabBar) {
      tabBar.addEventListener('scroll', updateTabArrows, { passive: true });
      tabBar.addEventListener('wheel', function (e) {
        if (!tabBar.scrollWidth || tabBar.scrollWidth <= tabBar.clientWidth + 1) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.ctrlKey) {
          e.preventDefault();
          tabBar.scrollLeft += e.deltaY;
          updateTabArrows();
        }
      }, { passive: false });
    }
    window.addEventListener('resize', updateTabArrows);
    window.setTimeout(updateTabArrows, 0);
    window.setTimeout(updateTabArrows, 350);

    function showStageTitle(idx) {
      if (!stageTitle) return;
      var col = COLS[idx];
      stageTitle.innerHTML = '';
      var sm = document.createElement('small');
      sm.textContent = 'N\u00b0 ' + String(idx + 1).padStart(2, '0') + ' \u00b7 ' + col.id.replace(/_/g, ' ');
      stageTitle.appendChild(sm);
      stageTitle.appendChild(document.createTextNode(col.title));
      stageTitle.classList.add('show');
      if (titleTimer) clearTimeout(titleTimer);
      titleTimer = setTimeout(function () { stageTitle.classList.remove('show'); }, 1900);
    }

    // apply a collection immediately (used for first load and under the shade)
    function applyCollection(idx, announce) {
      var col = COLS[idx];
      state.colIndex = idx;
      activeSceneId = col.id;
      measureFocus(col);
      auraGrad = makeAura(col);
      current = null;
      state.loadedId = null;
      state.progress = state.entered ? 0 : PREVIEW_FRAME;
      state.lastFrame = -1;
      state.playing = state.entered;
      state.lastTime = 0;
      state.dirty = true;
      for (var k = 0; k < tabs.length; k++) {
        var on = k === idx;
        tabs[k].classList.toggle('active', on);
        tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      }
      if (tabBar && tabBar.scrollTo && tabs[idx]) {
        var left = tabs[idx].offsetLeft - (tabBar.clientWidth - tabs[idx].offsetWidth) / 2;
        tabBar.scrollTo({ left: Math.max(0, left), behavior: state.entered ? 'smooth' : 'auto' });
      }
      document.title = col.title + ' \u2014 Flower Lab \u00b7 OBJECT_006';
      if (announce) showStageTitle(idx);

      var entry = loadScene(col, idx, function (ready) {
        if (COLS[state.colIndex].id === col.id) {
          current = ready;
          state.loadedId = col.id;
          if (state.inking && ready.ready) {
            state.inkStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
          }
          state.dirty = true;
          if (!state.switching) { render(); state.dirty = false; }
        }
      });
      current = entry.ready ? entry : null;
      state.loadedId = entry.ready ? col.id : null;
      if (state.entered) {
        state.inking = true;
        state.inkStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      }
      syncButtons();
      render();
      state.dirty = false;
    }

    function selectCollection(idx) {
      idx = ((idx % COLS.length) + COLS.length) % COLS.length;
      if (state.switching) return;
      if (!state.entered) return;
      if (idx === state.colIndex) {
        showStageTitle(idx);
        if (music) music.chime(idx);
        return;
      }
      state.switching = true;
      showStageTitle(idx);
      if (music) music.chime(idx);
      if (stageShade) stageShade.classList.add('on');
      switchTimer = setTimeout(function () {
        applyCollection(idx, false);
        if (stageShade) stageShade.classList.remove('on');
        state.switching = false;
        state.dirty = true;
      }, 140);
      state.dirty = true;
    }

    function placeScene(target, img, zoom, fx, fy, sx, sy) {
      target.save();
      target.translate(fx + sx, fy + sy);
      target.scale(zoom, zoom);
      target.translate(-fx, -fy);
      target.drawImage(img, 0, 0, W, H);
      target.restore();
    }

    // fallback while the active image is still downloading: glyph particles form an ASCII rose
    function drawAsciiRose(now, e, accRgb, acc2Rgb, finalCol) {
      pctx.setTransform(1, 0, 0, 1, 0, 0);
      pctx.globalAlpha = 1;
      pctx.clearRect(0, 0, W, H);
      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';

      pctx.font = '500 22px ' + MONO;
      for (var di = 0; di < loaderGeo.dust.length; di++) {
        var du = loaderGeo.dust[di];
        var ddy = ((du.y - now * 0.001 * du.rise) % H + H) % H;
        var ddx = du.x + Math.sin(now * 0.0015 + du.phase) * du.sway;
        var da = du.alpha * (0.55 + 0.45 * Math.sin(now * 0.004 + du.phase));
        pctx.fillStyle = 'rgba(' + acc2Rgb + ',' + da.toFixed(3) + ')';
        if (du.glyph === '.') {
          pctx.beginPath(); pctx.arc(ddx, ddy, du.r, 0, TAU); pctx.fill();
        } else {
          pctx.fillText(du.glyph, ddx, ddy);
        }
      }

      var visIn = smooth(0, 0.06, e);
      var parts = loaderGeo.particles;
      for (var pi = 0; pi < parts.length; pi++) {
        var p = parts[pi];
        var local = clamp((e - p.delay) / p.dur, 0, 1);
        var eased = 1 - Math.pow(1 - local, 3);
        var ang = p.angle + eased * p.spin;
        var rad = p.dist * (1 - eased);
        var wob = Math.sin(now / 240 + p.phase) * p.wobble * (1 - local);
        var cx = p.tx + Math.cos(ang) * rad + wob;
        var cy = p.ty + Math.sin(ang) * rad * 0.84 + Math.cos(now / 280 + p.phase) * p.wobble * (1 - local) * 0.6;
        var alphaBase = visIn * (0.30 + 0.70 * Math.min(1, local * 2.4)) * (0.74 + 0.26 * eased);
        if (local < 0.72) {
          for (var g = 2; g >= 1; g--) {
            var eg = clamp(e - p.delay - p.dur * 0.075 * g, 0, 1);
            var eeg = 1 - Math.pow(1 - eg, 3);
            var radg = p.dist * (1 - eeg);
            var angg = p.angle + eeg * p.spin;
            var gx = p.tx + Math.cos(angg) * radg;
            var gy = p.ty + Math.sin(angg) * radg * 0.84;
            pctx.font = '600 24px ' + MONO;
            pctx.fillStyle = 'rgba(' + acc2Rgb + ',' + (alphaBase * 0.32 / g).toFixed(3) + ')';
            pctx.fillText(g === 1 ? ':' : '.', gx, gy);
          }
          pctx.font = '700 ' + Math.round(26 + 12 * eased) + 'px ' + MONO;
          pctx.fillStyle = 'rgba(' + accRgb + ',' + (alphaBase * 0.95).toFixed(3) + ')';
          pctx.fillText(p.glyph, cx, cy);
        } else {
          var shimmer = 0.78 + 0.22 * Math.sin(now / 150 * p.pulse + p.col * 0.35 + p.row * 0.55);
          pctx.font = '700 46px ' + MONO;
          pctx.fillStyle = 'rgba(' + finalCol + ',' + (alphaBase * shimmer).toFixed(3) + ')';
          pctx.fillText(p.ch, cx, cy);
        }
      }

      pBlurCtx.setTransform(1, 0, 0, 1, 0, 0);
      pBlurCtx.clearRect(0, 0, 270, 480);
      try { pBlurCtx.filter = 'blur(4px)'; } catch (err) {}
      pBlurCtx.drawImage(pCanvas, 0, 0, 270, 480);
      try { pBlurCtx.filter = 'none'; } catch (err) {}
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.52 + 0.34 * smooth(0.72, 1, e);
      ctx.drawImage(pBlurCanvas, 0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(pCanvas, 0, 0);
    }

    // FX layer drawn over the dust buffer for each intro style (guide sparks, rings, ribbons...)
    function drawIntroFx(mode, now, e, acc, acc2, glyphTrail) {
      var c = ctx;
      var fade = 1 - smooth(0.86, 1, e);
      if (fade <= 0.01) return;
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (mode === 'trail') {
        var hp = trailXY(clamp(e * 1.42, 0, 0.96));
        var hf = 0.62 * (0.82 + 0.18 * Math.sin(now / 85));
        c.font = '600 32px ' + MONO;
        c.fillStyle = 'rgba(255,250,252,' + (hf * fade).toFixed(3) + ')';
        c.fillText('+', hp[0], hp[1]);
      } else if (mode === 'flutter') {
        for (var s2 = 0; s2 < 2; s2++) {
          var side = s2 ? 1 : -1;
          var ft = clamp(e, 0, 1);
          var hx = W * (side < 0 ? 0.26 : 0.74) + Math.cos(side * TAU * ft * 1.9 + 0.4) * W * 0.20;
          var hy = H * (0.20 + 0.16 * ft) + Math.sin(side * TAU * ft * 1.9 * 1.8) * H * 0.075;
          var flap = Math.sin(now / 55 + s2 * 1.7);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (var wg = -1; wg <= 1; wg += 2) {
            c.fillStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (0.23 * fade).toFixed(3) + ')';
            c.beginPath();
            c.ellipse(hx + wg * 25, hy - 4, 22, 15 + 7 * flap * wg, wg * 0.5, 0, TAU);
            c.fill();
          }
          c.restore();
          c.font = '600 34px ' + MONO;
          c.fillStyle = 'rgba(255,246,250,' + (0.86 * fade).toFixed(3) + ')';
          c.fillText('+', hx, hy);
        }
      } else if (mode === 'ember') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var k = 0; k < 16; k++) {
          var ph = k * 0.61;
          var ey = H * (1.02 - ((e * 1.25 + k * 0.117) % 1) * 0.95);
          var ex = W * (0.08 + 0.84 * ((k * 0.618) % 1)) + Math.sin(now / 260 + ph) * 38;
          var ea = 0.52 * fade * (0.6 + 0.4 * Math.sin(now / 120 + ph));
          var eg = c.createRadialGradient(ex, ey, 0, ex, ey, 18 + 8 * Math.sin(now / 160 + ph));
          eg.addColorStop(0, 'rgba(255,226,170,' + ea.toFixed(3) + ')');
          eg.addColorStop(0.4, 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (ea * 0.7).toFixed(3) + ')');
          eg.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = eg;
          c.fillRect(ex - 28, ey - 28, 56, 56);
        }
        c.restore();
      } else if (mode === 'rings') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var q = 0; q < 3; q++) {
          var ct = RING_CENTERS[q];
          for (var ring = 0; ring < 2; ring++) {
            var rr = ((e * 1.5 + ring * 0.42 + q * 0.17) % 1) * 600 + 20;
            var al = (1 - rr / 640) * 0.32 * fade;
            if (al <= 0) continue;
            c.strokeStyle = 'rgba(' + acc2[0] + ',' + acc2[1] + ',' + acc2[2] + ',' + al.toFixed(3) + ')';
            c.lineWidth = 3;
            c.beginPath();
            c.arc(ct[0], ct[1], rr, 0, TAU);
            c.stroke();
          }
        }
        c.restore();
      } else if (mode === 'petals') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var p2 = 0; p2 < 10; p2++) {
          var px2 = W * ((p2 * 0.618 + 0.11) % 1) + Math.sin(now / 700 + p2) * 55;
          var py2 = ((e * 1.15 + p2 * 0.113) % 1) * H * 0.95;
          var rot = now / 900 + p2 * 1.4;
          c.fillStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (0.26 * fade).toFixed(3) + ')';
          c.beginPath();
          c.ellipse(px2, py2, 13, 6.5, rot, 0, TAU);
          c.fill();
        }
        c.restore();
      } else if (mode === 'lantern') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        var ltH = clamp(e * 1.05, 0, 0.92);
        for (var ln = 0; ln < 5; ln++) {
          var lx = W * (0.12 + 0.19 * ln) + Math.sin(ltH * TAU * 0.7 + ln * 1.3) * 46;
          var ly = H * (0.97 - 0.66 * ltH);
          var lg = c.createRadialGradient(lx, ly, 0, lx, ly, 42);
          lg.addColorStop(0, 'rgba(255,236,190,' + (0.75 * fade).toFixed(3) + ')');
          lg.addColorStop(0.35, 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (0.42 * fade).toFixed(3) + ')');
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = lg;
          c.fillRect(lx - 46, ly - 46, 92, 92);
          c.font = '600 26px ' + MONO;
          c.fillStyle = 'rgba(255,244,224,' + (0.74 * fade).toFixed(3) + ')';
          c.fillText('(o)', lx, ly);
        }
        c.restore();
      } else if (mode === 'glyphrain') {
        c.save();
        c.font = '700 24px ' + MONO;
        for (var gi = 0; gi < glyphTrail.length; gi++) {
          var gt = glyphTrail[gi];
          c.fillStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (gt.alpha * 0.85 * fade).toFixed(3) + ')';
          c.fillText(gt.ch, gt.x, gt.y);
        }
        c.restore();
      } else if (mode === 'sunburst') {
        var sbx = W * 0.5, sby = H * 0.42;
        c.save();
        c.globalCompositeOperation = 'lighter';
        var pulseS = 0.7 + 0.3 * Math.sin(now / 200);
        for (var ray = 0; ray < 20; ray++) {
          var angR = ray / 20 * TAU + now / 4000;
          for (var jr = 1; jr <= 6; jr++) {
            var radR = jr * 72 * pulseS + 40;
            var raR = 0.34 * (1 - jr / 8) * fade;
            c.fillStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + raR.toFixed(3) + ')';
            c.fillRect(sbx + Math.cos(angR) * radR - 2, sby + Math.sin(angR) * radR * 0.92 - 2, 4, 4);
          }
        }
        c.restore();
      } else if (mode === 'vortex') {
        var vbx = W * 0.5, vby = H * 0.42;
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var arm = 0; arm < 3; arm++) {
          for (var jv = 1; jv <= 22; jv++) {
            var radV = jv * 26;
            var angV = arm * TAU / 3 + radV * 0.011 + now / 900;
            var vaV = (1 - jv / 24) * 0.36 * fade;
            c.fillStyle = 'rgba(' + acc2[0] + ',' + acc2[1] + ',' + acc2[2] + ',' + vaV.toFixed(3) + ')';
            c.fillRect(vbx + Math.cos(angV) * radV - 2, vby + Math.sin(angV) * radV * 0.92 - 2, 4, 4);
          }
        }
        c.restore();
      } else if (mode === 'breeze') {
        c.save();
        c.font = '600 34px ' + MONO;
        c.textAlign = 'left';
        var waves = ['~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~', '  ~   ~   ~   ~   ~   ~   ~'];
        var sweep = clamp(e * 1.25, 0, 1);
        for (var w = 0; w < 2; w++) {
          var dirL = w === 0;
          var hxW = dirL ? (-260 + (W + 300) * sweep) : (W + 260 - (W + 300) * sweep);
          var hyW = H * (0.30 + 0.18 * w) + Math.sin(now / 380 + w * 2.1) * 70;
          c.fillStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (0.32 * fade).toFixed(3) + ')';
          c.fillText(waves[w], hxW, hyW);
        }
        c.restore();
      } else if (mode === 'rise') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var st = 0; st < 7; st++) {
          var sx2 = W * (0.10 + 0.133 * st) + Math.sin(st * 2.3) * 70;
          var topY = H * (1.02 - 0.97 * clamp(e * 1.05 + st * 0.03, 0, 1));
          for (var jr2 = 0; jr2 < 10; jr2++) {
            var yy2 = topY + jr2 * 26;
            if (yy2 > H) break;
            var aa2 = 0.34 * (1 - jr2 / 11) * fade;
            c.fillStyle = 'rgba(' + acc2[0] + ',' + acc2[1] + ',' + acc2[2] + ',' + aa2.toFixed(3) + ')';
            c.fillRect(sx2 + Math.sin((yy2 + now * 0.2) / 90 + st) * 10 - 2, yy2 - 2, 4, 4);
          }
        }
        c.restore();
      } else if (mode === 'ribbons') {
        var eCur = clamp(e * 1.05, 0, 1);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var ci = 0; ci < 4; ci++) {
          var P0 = FLY_CORNERS[ci];
          var P3 = [W * 0.5 + (ci % 2 ? 130 : -130), H * (0.40 + 0.07 * ci)];
          var dxc = P3[0] - P0[0], dyc = P3[1] - P0[1], lc = Math.hypot(dxc, dyc) || 1;
          var pxx = -dyc / lc, pyy = dxc / lc;
          var sidec = (ci % 2 ? 1 : -1) * 200;
          var C1x = P0[0] + dxc * 0.3 + pxx * sidec, C1y = P0[1] + dyc * 0.3 + pyy * sidec;
          var C2x = P0[0] + dxc * 0.7 - pxx * sidec, C2y = P0[1] + dyc * 0.7 - pyy * sidec;
          c.beginPath();
          for (var q2 = 0; q2 <= 26; q2++) {
            var u = (q2 / 26) * eCur, iu = 1 - u;
            var bx = iu * iu * iu * P0[0] + 3 * iu * iu * u * C1x + 3 * iu * u * u * C2x + u * u * u * P3[0];
            var by = iu * iu * iu * P0[1] + 3 * iu * iu * u * C1y + 3 * iu * u * u * C2y + u * u * u * P3[1];
            if (q2 === 0) c.moveTo(bx, by); else c.lineTo(bx, by);
          }
          c.strokeStyle = 'rgba(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ',' + (0.13 * fade).toFixed(3) + ')';
          c.lineWidth = 9;
          c.stroke();
          c.strokeStyle = 'rgba(255,240,246,' + (0.36 * fade).toFixed(3) + ')';
          c.lineWidth = 1.5;
          c.stroke();
        }
        c.restore();
      } else if (mode === 'rain') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (var rn = 0; rn < 14; rn++) {
          var rx = W * ((rn * 0.618 + 0.07) % 1) + Math.sin(now / 600 + rn) * 14;
          var ry = ((e * 1.5 + rn * 0.071) % 1) * H;
          var ra2 = 0.30 * fade * (0.6 + 0.4 * Math.sin(now / 140 + rn));
          c.strokeStyle = 'rgba(' + acc2[0] + ',' + acc2[1] + ',' + acc2[2] + ',' + ra2.toFixed(3) + ')';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(rx, ry);
          c.lineTo(rx - 3, ry + 34);
          c.stroke();
        }
        c.restore();
      }
      c.restore();
    }

    // Per-scene dust intro: every bouquet assembles from glowing specks, but each uses
    // its own choreography (trail, butterflies, embers, rings, petals, lanterns, glyph
    // rain, sunburst, vortex, breeze, rising stems, silk ribbons or rain).
    function drawDustIntro(now, e, col, acc, acc2) {
      var dust = current.dust;
      var mode = INTRO_MODES[col.id] || 'trail';
      var crisp = smooth(0.80, 1, e);
      var dotsFade = 1 - crisp * 0.97;
      var zoom = 1 + 0.028 * (1 - smooth(0, 0.85, e));

      if (crisp > 0.002) {
        ctx.save();
        ctx.globalAlpha = crisp;
        ctx.translate(W / 2, H / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-W / 2, -H / 2);
        ctx.drawImage(current.img, 0, 0, W, H);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (dotsFade <= 0.01) return;

      var dustCol = [
        Math.round(acc2[0] * 0.45 + 200 * 0.55),
        Math.round(acc2[1] * 0.45 + 234 * 0.55),
        Math.round(acc2[2] * 0.45 + 255 * 0.55),
      ];
      var tails = (mode === 'rain') ? [0.055, 0.11, 0.165]
        : (mode === 'ribbons' || mode === 'breeze' || mode === 'trail' || mode === 'ember') ? [0.06, 0.12]
        : [0.07];
      var glyphTrail = [];
      dustBuf.fill(0);
      var specks = dust.specks;

      for (var i = 0; i < specks.length; i++) {
        var s = specks[i];
        var v = s.ty / H, climb = 1 - v;
        var arrive = s.arrive, flight = s.flight;
        if (mode === 'petals' || mode === 'glyphrain') {
          arrive = 0.24 + 0.46 * v + (s.phase / TAU - 0.5) * 0.08;
          flight = mode === 'petals' ? 0.34 : 0.26;
        } else if (mode === 'rain') {
          arrive = 0.25 + 0.45 * v + (s.phase / TAU - 0.5) * 0.08;
          flight = 0.22;
        } else if (mode === 'rings' || mode === 'sunburst') {
          var rn = clamp(Math.hypot(s.tx - W * 0.5, s.ty - H * 0.42) / 980, 0, 1);
          arrive = 0.22 + 0.48 * rn + (s.phase / TAU - 0.5) * 0.06;
          flight = 0.32;
        } else if (mode === 'vortex') {
          arrive = 0.28 + 0.42 * (s.phase / TAU) + (s.tw - 0.75) * 0.04;
          flight = 0.36;
        } else if (mode === 'flutter') {
          arrive = 0.28 + 0.42 * climb + (s.phase / TAU - 0.5) * 0.06;
          flight = 0.32;
        } else if (mode === 'ribbons') {
          flight = 0.34;
        }
        var launch = arrive - flight;
        if (e <= launch) continue;
        var raw = clamp((e - launch) / flight, 0, 1);
        var rr, gg, bb, alpha, rad, x, y;
        if (raw >= 1) {
          var twk = 0.80 + 0.20 * Math.sin(now / 190 * s.tw + s.phase);
          rr = s.r * twk; gg = s.g * twk; bb = s.b * twk;
          alpha = 0.88 * dotsFade;
          rad = s.size * 1.15;
          x = s.tx; y = s.ty;
        } else {
          var pos = flyPos(mode, s, i, raw, launch);
          x = pos[0]; y = pos[1];
          var k = Math.pow(1 - raw, 1.35) * 0.86;
          rr = s.r * (1 - k) + dustCol[0] * k;
          gg = s.g * (1 - k) + dustCol[1] * k;
          bb = s.b * (1 - k) + dustCol[2] * k;
          var pulse = 0.72 + 0.28 * Math.sin(now / 105 + s.phase);
          alpha = (0.42 + 0.58 * Math.sin(Math.PI * raw * 0.9 + 0.15)) * pulse * smooth(0, 0.10, raw);
          rad = 1.0 + 0.85 * Math.sin(Math.PI * raw) + s.size * 0.35;
          for (var ti = 0; ti < tails.length; ti++) {
            var braw = raw - tails[ti];
            if (braw <= 0) continue;
            var bp = flyPos(mode, s, i, braw, launch);
            addDust(dustBuf, bp[0] * 0.5, bp[1] * 0.5, dustCol[0], dustCol[1], dustCol[2],
              alpha * (0.42 / tails.length) * (tails.length - ti) / tails.length, 0.85);
          }
          if (mode === 'glyphrain' && (i % 23 === 0)) {
            glyphTrail.push({ x: x, y: y, ch: WORD_CHARS[((i / 23) | 0) % WORD_CHARS.length], alpha: alpha });
          }
        }
        addDust(dustBuf, x * 0.5, y * 0.5, rr, gg, bb, alpha, rad);
      }

      dustCtx.putImageData(dustImgData, 0, 0);
      pBlurCtx.setTransform(1, 0, 0, 1, 0, 0);
      pBlurCtx.clearRect(0, 0, 270, 480);
      try { pBlurCtx.filter = 'blur(3px)'; } catch (err) {}
      pBlurCtx.drawImage(dustCanvas, 0, 0, 270, 480);
      try { pBlurCtx.filter = 'none'; } catch (err) {}
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85 * dotsFade;
      ctx.drawImage(pBlurCanvas, 0, 0, W, H);
      ctx.globalAlpha = Math.min(1, 0.95 * dotsFade);
      ctx.drawImage(dustCanvas, 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      drawIntroFx(mode, now, e, acc, acc2, glyphTrail);
    }

    function drawLoader() {
      var col = COLS[state.colIndex];
      var acc = (col.accent && col.accent[0]) || [255, 160, 190];
      var acc2 = (col.accent && col.accent[1]) || acc;
      var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var elapsed = Math.max(0, now - (state.inking ? state.inkStart : initAt));
      var e = clamp(elapsed / INK_MS, 0, 1);
      var accRgb = acc[0] + ',' + acc[1] + ',' + acc[2];
      var acc2Rgb = acc2[0] + ',' + acc2[1] + ',' + acc2[2];
      var finalCol = Math.round(255 - (255 - acc2[0]) * 0.25) + ',' +
        Math.round(255 - (255 - acc2[1]) * 0.30) + ',' +
        Math.round(255 - (255 - acc2[2]) * 0.28);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);

      // soft accent halo that swells as dust settles into the bouquet
      var haloA = 0.085 + 0.06 * smooth(0.35, 1, e);
      var halo = ctx.createRadialGradient(W / 2, H * 0.44, 0, W / 2, H * 0.44, W * 0.8);
      halo.addColorStop(0, 'rgba(' + accRgb + ',' + haloA.toFixed(3) + ')');
      halo.addColorStop(0.5, 'rgba(' + acc2Rgb + ',' + (haloA * 0.4).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      if (current && current.ready && current.dust) {
        drawDustIntro(now, e, col, acc, acc2);
      } else {
        // marching dot rows like a terminal bed
        ctx.font = '500 22px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var scroll = (now / 34) % 44;
        ctx.fillStyle = 'rgba(' + accRgb + ',0.13)';
        for (var row = 0; row < 44; row++) {
          var y = row * 44 - scroll + 44;
          var phase = row % 2;
          var dots = phase
            ? '.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .'
            : '  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .';
          ctx.fillText(dots, W / 2 + (phase ? 11 : -11), y);
        }
        drawAsciiRose(now, e, accRgb, acc2Rgb, finalCol);
      }

      // caption block fades away as the crisp scene rises under the settled dust
      var textFade = 1 - smooth(0.72, 0.96, e);
      if (textFade > 0.01) {
        // sparkle row orbiting above the centre
        ctx.font = '600 30px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var sp = ['+', '*', '.', '+', '.', '*', '+', '.'];
        var spOff = Math.floor(now / 160) % sp.length;
        ctx.fillStyle = 'rgba(' + accRgb + ',' + (0.85 * textFade).toFixed(3) + ')';
        ctx.fillText(sp.slice(spOff).join(' ') + ' ' + sp.slice(0, spOff).join(' '), W / 2, loaderGeo.top - 64);

        // status line with spinner
        var dots3 = '...'.slice(0, 1 + Math.floor(now / 360) % 3);
        var spin = SPIN[Math.floor(now / 130) % SPIN.length];
        ctx.font = '600 30px ' + MONO;
        ctx.fillStyle = 'rgba(255, 244, 248,' + (0.82 * textFade).toFixed(3) + ')';
        ctx.fillText(spin + '  growing ' + col.title.toLowerCase() + dots3, W / 2, H * 0.815);

        // progress bar: fills with time once the active scene is ready, held back while loading
        var loadShare = loadStats.loaded / Math.max(1, loadStats.total);
        var timeShare = clamp(elapsed / INK_MS, 0, 1);
        var activeReady = !!(current && current.ready);
        var pct = Math.round(100 * (activeReady ? timeShare : Math.min(timeShare, loadShare)));
        var cells = 26;
        var filled = Math.round(cells * pct / 100);
        var bar = '[' + '#'.repeat(filled) + '.'.repeat(cells - filled) + '] ' + String(pct).padStart(3, ' ') + '%';
        ctx.font = '600 32px ' + MONO;
        ctx.fillStyle = 'rgba(' + accRgb + ',' + (0.96 * textFade).toFixed(3) + ')';
        ctx.fillText(bar, W / 2, H * 0.865);

        ctx.font = '500 24px ' + MONO;
        ctx.fillStyle = 'rgba(255, 240, 245,' + (0.42 * textFade).toFixed(3) + ')';
        ctx.fillText(loadStats.loaded + ' / ' + loadStats.total + ' scenes inked', W / 2, H * 0.902);
      }
    }

    function drawAmbient(entry, p, t) {
      var amb = entry.amb;
      if (!amb) return;
      var c = actx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      var reveal = smooth(0.42, 0.96, p);
      if (reveal <= 0.01) return;
      var i, s, rgb, tw, a;
      for (i = 0; i < amb.stars.length; i++) {
        s = amb.stars[i];
        rgb = s.rgb;
        tw = 0.5 + 0.5 * Math.sin(TAU * (t * s.rate + s.phase));
        a = s.base * (0.25 + 0.75 * tw) * reveal;
        var spr = glowSprite(rgb);
        var sz = s.size * (2.2 + 1.2 * tw);
        c.globalAlpha = clamp(a, 0, 1);
        c.drawImage(spr, s.x - sz / 2, s.y - sz / 2, sz, sz);
        // crisp diagonal cross glint on the brightest pulse
        if (tw > 0.62) {
          c.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (a * 0.55).toFixed(3) + ')';
          c.lineWidth = 1.5;
          var arm = s.size * (1.1 + 0.9 * tw);
          c.beginPath();
          c.moveTo(s.x - arm, s.y); c.lineTo(s.x + arm, s.y);
          c.moveTo(s.x, s.y - arm); c.lineTo(s.x, s.y + arm);
          c.stroke();
        }
      }
      for (i = 0; i < amb.motes.length; i++) {
        var m = amb.motes[i];
        rgb = m.rgb;
        var fy = ((m.y - t * m.riseCycles) % 1 + 1) % 1;
        var mx = m.x + Math.sin(TAU * (t * m.swayCycles + m.phase)) * m.sway;
        a = m.alpha * reveal * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(TAU * (t * m.pulse + m.phase))));
        var ms = glowSprite(rgb);
        var msz = m.r * 9;
        c.globalAlpha = clamp(a, 0, 1);
        c.drawImage(ms, mx - msz / 2, fy * H - msz / 2, msz, msz);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }

    function render() {
      var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (state.inking || !current || !current.ready) {
        drawLoader();
        state.renderMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
        return;
      }

      var frame = Math.floor(state.progress) % FRAMES;
      if (frame < 0) frame = 0;
      var t = frame / FRAMES;
      var col = COLS[state.colIndex];
      var phase = col.phase || 0;
      var zoom = 1 + 0.007 * Math.sin(TAU * t * 2 + phase);
      var sx = Math.sin(TAU * t + phase) * 4.5;
      var sy = Math.cos(TAU * t * 1.5 + phase) * 5.5;

      // 1) zoomed, breathing scene on the working layer
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over';
      lctx.globalAlpha = 1;
      lctx.clearRect(0, 0, W, H);
      lctx.imageSmoothingEnabled = true;
      lctx.imageSmoothingQuality = 'high';
      placeScene(lctx, current.img, zoom, focusX, focusY, sx, sy);
      if (state.glow) drawGlyphTwinkles(lctx, current, t, zoom, focusX, focusY, sx, sy);

      // 2) composite on the main canvas
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);

      if (state.glow && auraGrad) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.34 + 0.12 * Math.sin(TAU * t * 1.5 + phase);
        ctx.fillStyle = auraGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.drawImage(layer, 0, 0);

      if (state.glow && current.blur) {
        ctx.globalCompositeOperation = 'screen';
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 0.30 + 0.09 * Math.sin(TAU * t * 3 + phase);
        placeScene(ctx, current.blur, zoom, focusX, focusY, sx, sy);
        ctx.globalAlpha = 0.16 + 0.05 * Math.sin(TAU * t * 2 + phase + 1.1);
        ctx.save();
        ctx.translate(focusX + sx, focusY + sy);
        ctx.scale(zoom * 1.035, zoom * 1.035);
        ctx.translate(-focusX, -focusY);
        ctx.drawImage(current.blur, 0, 0, W, H);
        ctx.restore();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      if (state.glow) {
        drawAmbient(current, 1, t);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(ambCanvas, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);

      state.loadedId = col.id;
      state.renderMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    }

    var rafPending = false, lastTickAt = 0;

    function frameStep(now) {
      rafPending = false;
      lastTickAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (!now) now = lastTickAt;
      if (!state.lastTime) state.lastTime = now;
      var dt = Math.min(0.1, Math.max(0.0001, (now - state.lastTime) / 1000));
      state.lastTime = now;

      if (state.inking && !state.switching) {
        if (now - state.inkStart >= INK_MS && current && current.ready) {
          state.inking = false;
          state.lastTime = now;
          state.progress = 0;
          state.lastFrame = -1;
          state.dirty = true;
        } else {
          state.dirty = true;
        }
      }
      if (state.playing && !state.switching && !state.inking) {
        state.progress += dt * FPS;
        if (state.progress >= FRAMES) state.progress -= FRAMES;
        var f = Math.floor(state.progress);
        if (f !== state.lastFrame) {
          state.lastFrame = f;
          state.dirty = true;
        }
      }
      // keep the ASCII loader spinning while the active scene is still inking
      if (!state.switching && (!current || !current.ready)) state.dirty = true;
      if (state.dirty && !state.switching) {
        render();
        state.dirty = false;
      }
      if (!rafPending && typeof window.requestAnimationFrame === 'function') {
        rafPending = true;
        window.requestAnimationFrame(frameStep);
      }
    }

    // watchdog: rAF can stall in occluded windows / background tabs / automation
    window.setInterval(function () {
      if ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - lastTickAt > 150) {
        frameStep(0);
      }
    }, 60);

    // ---------- controls ----------
    var btnPlay = document.getElementById('btnPlay');
    var btnReplay = document.getElementById('btnReplay');
    var btnGlow = document.getElementById('btnGlow');
    var btnSave = document.getElementById('btnSave');
    var btnMusic = document.getElementById('btnMusic');
    var musicLabel = document.getElementById('musicLabel');

    function syncButtons() {
      if (btnPlay) btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      if (btnGlow) btnGlow.setAttribute('aria-pressed', state.glow ? 'true' : 'false');
      if (btnMusic && music) {
        var on = music.isEnabled();
        btnMusic.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (musicLabel) musicLabel.textContent = on ? 'Music on' : 'Music off';
      }
    }

    if (btnPlay) btnPlay.addEventListener('click', function () {
      state.playing = !state.playing;
      state.lastTime = 0;
      syncButtons();
    });
    if (btnReplay) btnReplay.addEventListener('click', function () {
      state.inking = true;
      state.inkStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      state.progress = 0;
      state.lastFrame = -1;
      state.playing = true;
      state.lastTime = 0;
      state.dirty = true;
      if (music) music.chime('replay');
      syncButtons();
    });
    if (btnGlow) btnGlow.addEventListener('click', function () {
      state.glow = !state.glow;
      state.dirty = true;
      syncButtons();
    });
    if (btnMusic) btnMusic.addEventListener('click', function () {
      if (!music) return;
      music.setEnabled(!music.isEnabled());
      syncButtons();
    });
    if (btnSave) btnSave.addEventListener('click', function () {
      var col = COLS[state.colIndex];
      var frame = Math.floor(state.progress) % FRAMES;
      canvas.toBlob(function (blob) {
        if (!blob) return;
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'digital-bouquet-' + col.id + '-' + String(frame + 1).padStart(3, '0') + '.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }, 'image/png');
    });

    // ---------- the gate ----------
    function enterLab() {
      if (state.entered) return;
      state.entered = true;
      document.body.classList.add('entered');
      if (gate) {
        gate.classList.add('out');
        gate.setAttribute('aria-hidden', 'true');
        setTimeout(function () { if (gate && gate.parentNode) gate.parentNode.removeChild(gate); }, 900);
      }
      if (music) music.enter();
      state.inking = true;
      state.inkStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      state.progress = 0;
      state.lastFrame = -1;
      state.playing = true;
      state.lastTime = 0;
      state.dirty = true;
      syncButtons();
      setTimeout(function () { showStageTitle(state.colIndex); }, 420);
    }
    if (gate) gate.addEventListener('click', enterLab);
    if (enterBtn) enterBtn.addEventListener('click', function (e) { e.stopPropagation(); enterLab(); });

    window.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (!state.entered) {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { e.preventDefault(); enterLab(); }
        return;
      }
      if (tag === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (btnPlay) btnPlay.click();
      } else if (e.code === 'ArrowRight') {
        selectCollection(state.colIndex + 1);
      } else if (e.code === 'ArrowLeft') {
        selectCollection(state.colIndex - 1);
      } else if (e.code === 'KeyG') {
        if (btnGlow) btnGlow.click();
      } else if (e.code === 'KeyM') {
        if (btnMusic) btnMusic.click();
      } else if (/^Digit[1-9]$/.test(e.code)) {
        var n = parseInt(e.code.slice(5), 10) - 1;
        if (n < COLS.length) selectCollection(n);
      }
    });

    var hook = {
      state: state, render: render, setCollection: selectCollection, enter: enterLab, music: music,
      collections: COLS, W: W, H: H, FRAMES: FRAMES, FPS: FPS, INK_MS: INK_MS,
      drawLoader: drawLoader, loadStats: loadStats,
      get current() { return current; },
      get ready() { return !!(current && current.ready); },
      glyphArt: renderGlyphArt,
    };
    window.__bouquet = hook;
    syncButtons();
    applyCollection(0, false);
    frameStep(0);

    // Preload every scene immediately (in parallel) so blooms and switches are instant.
    for (var wi = 1; wi < COLS.length; wi++) loadScene(COLS[wi], wi, function () {});
    hook.warm = function () { for (var i = 0; i < COLS.length; i++) loadScene(COLS[i], i, function () {}); };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* app.js — Flower Lab: full-bleed canvas renderer, landing gate, collection transitions,
   dock controls and music toggle. */
(function () {
  'use strict';

  var E = window.BouquetEngine;
  var W = 1080, H = 1920, CELL = 6;
  var GW = E.GRID_W, GH = E.GRID_H;
  var FRAMES = 450, FPS = 30;
  var RAMP = ' .,:;~+*x&%#@';
  var FONT = '7px "Cascadia Mono", "Cascadia Code", Consolas, "DejaVu Sans Mono", monospace';

  // ---------- glyph atlas: 6x6 alpha masks ----------
  function buildAtlas() {
    var atlas = [];
    var cv = document.createElement('canvas');
    cv.width = CELL; cv.height = CELL;
    var c = cv.getContext('2d', { willReadFrequently: true });
    for (var i = 0; i < RAMP.length; i++) {
      var ch = RAMP[i];
      var mask = new Float32Array(CELL * CELL);
      if (ch !== ' ') {
        c.clearRect(0, 0, CELL, CELL);
        c.fillStyle = '#fff';
        c.font = FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ch, CELL / 2, CELL / 2 + 0.6);
        var d = c.getImageData(0, 0, CELL, CELL).data;
        for (var k = 0; k < CELL * CELL; k++) mask[k] = d[k * 4 + 3] / 255;
      }
      atlas.push(mask);
    }
    return atlas;
  }

  var PAL_RGB = E.PAL_LIST.map(function (p) { return p.rgb.map(function (v) { return v * 255; }); });

  // per-cell stable dither jitter so tone steps break up like print grain
  var JIT = new Float32Array(GW * GH);
  (function () {
    for (var iy = 0, idx = 0; iy < GH; iy++) {
      for (var ix = 0; ix < GW; ix++, idx++) {
        var h = ((Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663)) & 0xFFFF);
        JIT[idx] = ((h % 7) - 3) * 0.035;
      }
    }
  })();

  // ---------- scene buffer (transparent, glyphs only) ----------
  var sceneCanvas = document.createElement('canvas');
  sceneCanvas.width = W; sceneCanvas.height = H;
  var sctx = sceneCanvas.getContext('2d');
  var imgData = sctx.createImageData(W, H);
  var u32 = new Uint32Array(imgData.data.buffer);

  // ---------- low-res bloom buffer ----------
  var glowCanvas = document.createElement('canvas');
  glowCanvas.width = 180; glowCanvas.height = 320;
  var gctx = glowCanvas.getContext('2d');

  function composeScene(engine, atlas) {
    u32.fill(0);
    var data = imgData.data;
    var depth = engine.depth, tone = engine.tone, pal = engine.pal;
    var n = RAMP.length;
    for (var iy = 0, idx = 0; iy < GH; iy++) {
      var y0 = iy * CELL;
      for (var ix = 0; ix < GW; ix++, idx++) {
        if (depth[idx] < -1e8) continue;
        var t = tone[idx];
        if (t < 0) t = 0; else if (t > 1) t = 1;
        var q = Math.floor(t * (n - 1) + JIT[idx]);
        if (q < 1) q = 1; else if (q > n - 1) q = n - 1;
        var mask = atlas[q];
        var base = PAL_RGB[pal[idx]];
        var k = 0.60 + 0.62 * t;
        var hot = (t - 0.68) * 2.4;
        hot = hot < 0 ? 0 : hot > 1 ? 1 : hot;
        hot *= 0.46;
        var r = base[0] * k, g = base[1] * k, b = base[2] * k;
        r += (255 - r) * hot; g += (255 - g) * hot; b += (255 - b) * hot;
        if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255;
        var x0 = ix * CELL;
        for (var dy = 0; dy < CELL; dy++) {
          var pp = ((y0 + dy) * W + x0) * 4, mo = dy * CELL;
          for (var dx = 0; dx < CELL; dx++, pp += 4) {
            var al = mask[mo + dx];
            if (al <= 0.003) continue;
            data[pp] = r; data[pp + 1] = g; data[pp + 2] = b; data[pp + 3] = al * 255;
          }
        }
      }
    }
    sctx.putImageData(imgData, 0, 0);
  }

  function makeGrad(ctx, cx, cy, r0, r1, rgb, a0) {
    var gr = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    gr.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a0 + ')');
    gr.addColorStop(0.55, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (a0 * 0.42) + ')');
    gr.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    return gr;
  }

  // ---------- boot ----------
  function init() {
    var canvas = document.getElementById('stage');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var atlas = buildAtlas();
    var cols = E.COLLECTIONS;
    var gate = document.getElementById('gate');
    var enterBtn = document.getElementById('enterBtn');
    var stageShade = document.getElementById('stageShade');
    var stageTitle = document.getElementById('stageTitle');
    var tabBar = document.getElementById('collections');
    var music = window.FlowerMusic || null;

    var vignette = (function () {
      var v = ctx.createRadialGradient(W * 0.5, H * 0.46, H * 0.26, W * 0.5, H * 0.46, H * 0.72);
      v.addColorStop(0, 'rgba(2,2,5,0)');
      v.addColorStop(0.72, 'rgba(2,2,5,0.26)');
      v.addColorStop(1, 'rgba(2,2,5,0.74)');
      return v;
    })();

    var state = {
      colIndex: 0, progress: FRAMES - 1, playing: false, glow: true,
      dirty: true, lastFrame: -1, renderMs: 0, entered: false, switching: false,
    };
    var engine = null, gradA = null, gradB = null, titleTimer = null, switchTimer = null;

    // ---------- tabs ----------
    var tabs = [];
    if (tabBar) {
      for (var ci = 0; ci < cols.length; ci++) {
        (function (idx) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'col-tab';
          b.setAttribute('role', 'tab');
          b.title = cols[idx].title + '  (key ' + (idx + 1) + ')';
          var num = document.createElement('span');
          num.className = 'num';
          num.textContent = String(idx + 1).padStart(2, '0');
          var nm = document.createElement('span');
          nm.textContent = cols[idx].title;
          b.appendChild(num);
          b.appendChild(nm);
          b.addEventListener('click', function () { selectCollection(idx); });
          tabBar.appendChild(b);
          tabs.push(b);
        })(ci);
      }
    }

    function showStageTitle(idx) {
      if (!stageTitle) return;
      var col = cols[idx];
      stageTitle.innerHTML = '';
      var sm = document.createElement('small');
      sm.textContent = 'N\u00b0 ' + String(idx + 1).padStart(2, '0') + ' \u00b7 ' + col.id;
      stageTitle.appendChild(sm);
      stageTitle.appendChild(document.createTextNode(col.title));
      stageTitle.classList.add('show');
      if (titleTimer) clearTimeout(titleTimer);
      titleTimer = setTimeout(function () { stageTitle.classList.remove('show'); }, 1900);
    }

    // apply a collection immediately (no fade) — used for the first load and under the shade
    function applyCollection(idx, announce) {
      var col = cols[idx];
      state.colIndex = idx;
      engine = new E.Bouquet(col.id, 6);
      if (window.__bouquet) window.__bouquet.engine = engine;
      state.progress = state.entered ? 0 : FRAMES - 1;
      state.lastFrame = -1;
      state.playing = state.entered;
      state.lastTime = 0;
      state.dirty = true;
      var gl = col.glow || [[244, 114, 182], [251, 113, 133]];
      gradA = makeGrad(ctx, W * 0.50, H * 0.30, 0, W * 0.66, gl[0], 0.26);
      gradB = makeGrad(ctx, W * 0.54, H * 0.56, 0, W * 0.52, gl[1], 0.14);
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
      syncButtons();
      render();
      state.dirty = false;
    }

    // user-picked collection: dark shade in → swap → bloom → shade out
    function selectCollection(idx) {
      idx = ((idx % cols.length) + cols.length) % cols.length;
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
      }, 190);
      state.dirty = true;
    }

    function render() {
      var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var frame = Math.floor(state.progress) % FRAMES;
      if (frame < 0) frame = 0;
      var p = frame / (FRAMES - 1);
      engine.assemble(p, 0);
      engine.rasterize(p);
      composeScene(engine, atlas);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#06050a';
      ctx.fillRect(0, 0, W, H);

      if (state.glow) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.82 + 0.18 * Math.sin(p * Math.PI * 2);
        ctx.fillStyle = gradA; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = gradB; ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.drawImage(sceneCanvas, 0, 0);

      if (state.glow) {
        gctx.clearRect(0, 0, 180, 320);
        gctx.drawImage(sceneCanvas, 0, 0, 180, 320);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.52; ctx.drawImage(glowCanvas, 0, 0, W, H);
        ctx.globalAlpha = 0.26; ctx.drawImage(glowCanvas, -28, -28, W + 56, H + 56);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);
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

      if (state.playing && !state.switching) {
        state.progress += dt * FPS;
        if (state.progress >= FRAMES) state.progress -= FRAMES;
        var f = Math.floor(state.progress);
        if (f !== state.lastFrame) {
          state.lastFrame = f;
          state.dirty = true;
        }
      }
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
      var col = cols[state.colIndex];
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

    // ---------- the gate: click to enter the Flower Lab ----------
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
        if (n < cols.length) selectCollection(n);
      }
    });

    var hook = {
      state: state, render: render, setCollection: selectCollection, enter: enterLab, engine: null, music: music,
      get engineTotal() { return engine ? engine.totalPoints : 0; },
    };
    window.__bouquet = hook;
    syncButtons();
    applyCollection(0, false);
    frameStep(0);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

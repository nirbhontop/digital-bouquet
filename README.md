# OBJECT_006 · Flower Lab — The Digital Bouquet

A hand-tied, paper-wrapped bouquet of flowers grown out of **ASCII glyphs**, rendered live in the browser and animated from bare stems to full bloom. Styled after the wrapped-bouquet reels that started it: folded kraft/ivory paper, satin ribbon bows, baby's breath, sparkles, soft bloom glow — and a soft romantic piano built entirely in code.

This repository contains two builds of the same idea:

| Build | Where | What it is |
| --- | --- | --- |
| **Web app (Flower Lab)** | [`site/`](site/) | Zero-dependency Canvas 2D experience with 9 bouquets, frosted landing gate, procedural piano, transitions, 1080×1920 PNG export. **This is what is hosted on Vercel.** |
| **Python renderer** | [`python/`](python/) | The original 1080×1920, 450-frame / 15 s MP4 renderer using NumPy + Pillow + ffmpeg. |

![Flower Lab — Midnight Bloom](site/preview.png)

---

## Live site

**Live site:** https://digital-bouquet-three.vercel.app
**Repository:** https://github.com/nirbhontop/digital-bouquet

Open the site, click **Click to enter**, and the landing gate dissolves into the Flower Lab with the first bouquet blooming from scratch and romantic piano fading in.

---

## The nine bouquets

Switch with the numbered tabs, keys **1–9**, or **← / →**. The tab rail scrolls horizontally — use the ‹ › arrow buttons, mouse wheel, trackpad or the styled scrollbar.

| # | Bouquet | Flowers | Wrapping / setting |
| --- | --- | --- | --- |
| 01 | **Midnight Bloom** (hero) | one giant neon rose, thick glowing jade stem | bare dark stage, cyan butterfly with dotted gold rims, starfield, drifting embers & bokeh petals |
| 02 | **Blush Wrap** | 12 blush / rose / crimson roses + baby's breath | kraft paper, cream satin bow |
| 03 | **Crimson Rose** | 12 crimson / blush / pearl roses | ivory paper, rose-pink bow |
| 04 | **Peony Party** | 9 ruffled peonies — blush, rose, lilac, apricot, cream | dusty-pink paper, pearl bow |
| 05 | **Tulip Field** | 9 six-petal tulip cups | ivory paper, coral bow |
| 06 | **Sunflower Yard** | 5 sunflowers + 3 small daisies | kraft paper, gold bow |
| 07 | **Daisy Chain** | 12 daisies and cosmos | ivory paper, blush bow |
| 08 | **Lavender Dusk** | 12 lavender wands + baby's breath | slate paper, lavender bow |
| 09 | **Lily Noir** | 6 star lilies with amber stamens + crimson rose accents | slate paper, gold bow |

The wrapped bouquets are built the same way, on the same 720-frame / 24 s loop (30 fps): the bloom plays over the first 64% (~15.4 s) and then holds fully open for the remaining ~8.6 s while sway, twinkle, butterfly flutter and bokeh drift keep moving, before the loop restarts.

1. **Stems rise** from the bottom, bundled through where the paper will gather.
2. **Paper wraps** up around them — a folded cone with a soft V-cut opening, fan folds and print grain.
3. **Ribbon bow pops** at the gather point — two satin loops, a knot and swallow-tailed tails.
4. **Leaves unfurl** behind the wrap so tips fan past the rim.
5. **Flowers bloom back-to-front** — each petal, ruffle, disc floret or lavender whorl scaled in from the flower's centre.
6. **Sparkles twinkle**, the bouquet sways gently and loops.

**Midnight Bloom** follows the same timeline in its own visual language, inspired by a glowing-rose-and-butterfly reel: a thick jade stem rises, a single giant neon rose blooms to fill the frame, a cyan butterfly with fluttering lobes and dotted golden rims fades in against a twinkling starfield, while ember, rose and cyan bokeh petals drift behind everything. A nocturne ambient layer (stars, dust, bokeh sprites) runs only for collections with `ambient` metadata, and the bloom pass picks it up for extra glow.

Per-bouquet palette, glow halo colour, sparkle count, wrap paper and ribbon, butterfly and ambient settings are all defined as data.

### Previews

| | |
| --- | --- |
| ![Midnight Bloom](site/previews/midnight.png) | ![Blush Wrap](site/previews/blush.png) |
| ![Crimson Rose](site/previews/rose.png) | ![Peony Party](site/previews/peony.png) |
| ![Tulip Field](site/previews/tulip.png) | ![Sunflower Yard](site/previews/sunflower.png) |
| ![Daisy Chain](site/previews/daisy.png) | ![Lavender Dusk](site/previews/lavender.png) |
| ![Lily Noir](site/previews/lily.png) | |

---

## Web app features

- **Landing gate** — frosted-glass "Flower Lab" cover with a serif gradient title and pulsing ring button. Click anywhere (or press Enter / Space) to enter. The full-bloom hero sits blurred behind the glass until you're in.
- **Romantic piano soundtrack** — no audio files. `music.js` composes a gentle F-major progression (Fmaj7 → C/E → Dm7 → Bbmaj7 → F/A → Gm7 → Bbmaj7 → Csus4) at 66 BPM using WebAudio: felt-piano arpeggios, warm string pad, sine bass and a glassy bell melody with convolution reverb. Starts on the enter click (browser autoplay rule) and fades in.
- **Music on/off** — pill button top-right with an animated equalizer, or press **M**. Fades out and stops scheduling when off; resumes when on.
- **Transitions** — switching bouquets fades a dark shade over the stage, swaps the cached engine, restarts the bloom and lifts the shade, while the bouquet title card fades in at the bottom. Soft bell chimes play on switches and replay.
- **Dock controls** — Pause/Play, Replay, Glow on/off, Save PNG.
- **Save PNG** — exports the current 1080×1920 frame (`digital-bouquet-<id>-<frame>.png`).
- **No cursor effects** — the animation is hands-off: hovering the canvas triggers no re-render and no particle displacement, so it stays smooth.
- **Nocturne ambience for Midnight Bloom** — a cached canvas sprite layer draws twinkling stars, drifting dust and soft bokeh petals over a near-black `#030106` stage, included in the low-res bloom pass for luminous edges.
- **Long full-bloom hold** — each 24 s loop spends ~15 s blooming and ~9 s fully open with living motion, so the finished bouquet lingers before it resets.
- **Scrollable bouquet rail** — nine numbered pills in a horizontal scroller with glass arrow buttons, wheel scrolling, active-tab auto-centering and a slim gradient scrollbar.
- **Keyboard**: `Space` pause/play · `←` / `→` cycle bouquets · `1–9` pick bouquet · `G` glow · `M` music.
- **Responsive** — 9:16 stage scales with viewport height; controls remain usable on mobile widths. Respects `prefers-reduced-motion`.

### Why it's fast

- **Geometry cached once per bouquet.** Flower, stem, leaf, wrap and bow points are generated at full bloom in the `Bouquet` constructor and reused every frame. Per frame the engine only reveals/scales cached points (55k–81k points) and rasterizes them into a depth buffer.
- **180×260 glyph grid** — the scene is resolved per 6×6 px cell into nearest-glyph ASCII with a per-cell stable dither.
- **Cheap bloom** — glow is a 180×320 downsampled copy of the scene upscaled additively twice, not a per-frame full-resolution `canvas.filter = blur()`.
- **Tight render loop** — frames only render when the 30 fps timeline advances; `requestAnimationFrame` plus a watchdog for occluded tabs.
- **Measured**: ~2–3 ms engine time per frame in Node, ~3–7 ms total render in headless Chrome (was 40–80 ms before caching).

### Project structure

```
digital-bouquet/
├── site/                  # web app (Vercel output directory)
│   ├── index.html         # landing gate, shell, dock
│   ├── style.css          # glass UI, gate, tabs, transitions, responsive layout
│   ├── data.js            # palette table + 9 bouquet recipes (positions, wrap, ribbon, glow, butterfly, ambient)
│   ├── painters.js        # pure-math point painters (flowers, stems, leaves, wrap, bow, sparkles, butterfly)
│   ├── engine.js          # Bouquet assembler, geometry cache, glyph rasterizer (also runs in Node)
│   ├── music.js           # procedural WebAudio romantic piano + UI chimes
│   ├── app.js             # glyph atlas, canvas compositing, bloom, timeline, UI logic
│   ├── preview.png
│   └── previews/          # frame 449 export for every bouquet
├── python/
│   ├── bouquet.py         # original Python/NumPy/Pillow MP4 renderer
│   └── requirements.txt   # numpy, pillow, imageio-ffmpeg
├── out/                   # Python render output (bouquet.mp4 + stills)
├── vercel.json            # static deploy config (outputDirectory: site)
└── README.md
```

### Run locally

The site has **no build step and no dependencies**. Either:

- double-click `site/index.html`, or
- serve the folder:

```bash
npx serve site
# or
python -m http.server 8080 --directory site
```

### How the rendering pipeline works

1. **`data.js`** declares palettes and recipes. Each recipe lists flowers (`t`, palette `p`, position `x,y,z`, radius `r`, tilt `tx,ty,tz`, type-specific `k`), a `leaf` config, an optional `bloom` order, a `wrap(pal, ribbon, tieY, topY, vDip, halfW, z)` cone, a `glow` pair of RGB colours and a `sparkles` count.
2. **`painters.js`** turns each flower into 3D points with tone and palette id:
   - `roseCloud` — layered fan petals; `k.peony` adds 7 layers, more twist and ruffle.
   - `tulipCloud` — six-petal closed cup with inner/outer walls.
   - `radialCloud` — sunflower / daisy / lily discs and petals.
   - `spikeCloud` — lavender stems with stacked whorls.
   - `fillerCloud` — baby's breath twigs.
   - `stemCloud`, `leafCloud` — bent stems and curled leaves.
   - `wrapCloud` — folded paper cone; `bowCloud` — loops, knot, swallow-tailed tails; `sparkleCloud` — twinkling four-point sparkles; `butterflyCloud` — fluttering wing lobes, gradient fills, dotted rims, body and antennae.
3. **`engine.js`** (`Bouquet`) builds stems with wrapped gather points, places leaves, assigns bloom timing, caches all points into typed arrays with per-point birth time, then per frame `assemble(progress)` reveals/scales and `rasterize()` projects through a perspective camera into the `180×260` depth/tone/palette buffers.
4. **`app.js`** turns the grid into RGBA glyph pixels via a pre-rasterized 13-step glyph atlas, composites the scene over gradient glow, draws the optional nocturne ambient layer (stars, dust, bokeh sprites), adds low-res bloom and a vignette, and drives the timeline, gate, tabs, transitions and controls.
5. **`music.js`** schedules bars ahead of the AudioContext clock with `setInterval`, synthesizing everything from oscillators, gain envelopes, filters and a generated impulse-response reverb.

### Add your own bouquet

Push one entry into `COLLECTIONS` in `site/data.js` using the `rows(type, [...])` and `wrap(...)` helpers:

```js
wrap('kraft', 'cream', -0.58, 0.42, 0.26, 0.92, 0.24)
//    paper    ribbon  tieY   topY  vDip  halfW  z
```

Types: `rose` (add `k: { peony: true }` for peonies, or `k: { twist, layers, ruffle }` to tune the swirl), `tulip`, `radial`, `spike`, `filler`.
Fields: `glow: [[r,g,b],[r,g,b]]`, `glowAlpha`, `glowBoost`, `bg`, `sparkles: N`, `sparkPal`, `leaf: { pal, count, len, wid, curl, up, spread }`, `bloomShift`, optional `butterfly: { x, y, z, size, t0, pal, rimPal, bodyPal }` and `ambient: { stars, floaters, dust }`.
The tab, bloom schedule, wrap, bow, glow and sparkles pick it up automatically. Select it with seeds via Node for smoke tests:

```js
const E = require('./site/engine.js');
const b = new E.Bouquet('blush', 6);
b.assemble(0.8, 0); b.rasterize(0.8);
console.log(b.totalPoints, b.buf.n);
```

---

## Original Python renderer

The first build recreates the original reel as a 1080×1920, 450-frame (15 s @ 30 fps) MP4 of a single procedural ASCII rose bouquet, with a small code-editor strip at the bottom of the frame.

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r python/requirements.txt

python python/bouquet.py                    # full render -> out/bouquet.mp4
python python/bouquet.py --still 303        # single frame -> out/still_0303.png
```

Output files live in `out/`. The Python script is independent of the web app and is kept for reference.

---

## Deploying to Vercel

`vercel.json` sets the static output directory to `site/`.

```bash
npm i -g vercel     # once
vercel login
vercel --prod       # from the repo root
```

Or import the GitHub repository in the Vercel dashboard — no framework preset, no build command, output directory `site`.

---

## Credits

- Built as **OBJECT_006 / Flower Lab**.
- Visual direction inspired by wrapped ASCII bouquet reels on Instagram (`formflux.dev`, `_thecodingdiva_`).
- All flowers, wrapping, ribbon, sparkles and music are generated procedurally — no image, font or audio assets are bundled beyond the preview PNGs.

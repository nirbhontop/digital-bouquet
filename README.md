# Flower Lab — The Digital Bouquet

Thirteen intricate diamond-art bouquets drawn live on canvas out of **real ASCII glyphs** on a 1080×1920 black stage — crystal rose, butterflies, ember roses, luminous peonies, tulips, sunflowers, daisies, lavender, lilies, silk poppies and watercolor blooms. Each bouquet is assembled from glowing dust by its own intro choreography, then lives on a 15-second looping showcase of twinkling glyphs, glow, sparkles and drifting motes, over a procedural romantic piano.

| Build | Where | What it is |
| --- | --- | --- |
| **Web app (Flower Lab)** | [`site/`](site/) | Zero-dependency static site: live glyph-art canvas renderer, per-scene dust intros, scrollable collection rail, landing gate, procedural WebAudio piano, 1080×1920 PNG export. **This is what runs on Vercel.** |
| **Scene sources** | [`flowers/`](flowers/) | The thirteen Python renderers (`pygame-ce` + `numpy`) that compute each scene's 3D flowers and per-cell characters/colours, plus the exporter that packs the glyph grids for the web player. |

---

## Live site

**Live site:** https://digital-bouquet-three.vercel.app
**Repository:** https://github.com/nirbhontop/digital-bouquet

Open the site, click **Click to enter**, and watch the dust intro assemble the Crystal Rose glyph by glyph — each collection uses its own intro style (see below). Music starts on the same click.

---

## The thirteen bouquets

Switch with the numbered tabs, keys **1–9**, or **← / →**. The tab rail scrolls horizontally — use the ‹ › arrow buttons, mouse wheel, trackpad or the styled scrollbar. The active tab auto-centres.

| # | Scene | File | What blooms | Intro style |
| --- | --- | --- | --- | --- |
| 01 | **Crystal Rose** (hero) | `crystal_rose` | a rose wrapped in a faceted glass heart, satin bow and trailing ribbon | `trail` — butterfly-style spark drags a glowing dust trail around the bloom |
| 02 | **Butterfly Blossoms** | `butterfly_blossoms` | a blush-and-cream bouquet with organza butterflies lifting off | `flutter` — two fluttering emitters with wing ovals spiral dust in |
| 03 | **Ember Roses** | `ember_roses` | red and champagne roses under a shower of golden embers | `ember` — embers rise from the bottom of the frame and cool into petals |
| 04 | **Luminous Peonies** | `luminous_peonies` | three ruffled pink peonies laced with glowing silk threads | `rings` — three glowing peony rings expand and throw specks outward |
| 05 | **Peony Bouquet** | `peony_bouquet` | coral peonies, wax flowers and drifting petals in blush paper | `petals` — petals drift down from the top and settle into the bouquet |
| 06 | **Lantern Tulips** | `lantern_tulips` | a coral tulip posy with star-lit sparkles and glass leaves | `lantern` — five glowing `(o)` lanterns float up on curling lanes |
| 07 | **Tulip Bouquet** | `tulip_bouquet` | pink tulips word-woven from `tulip|bloom` glyphs in kraft paper | `glyphrain` — letters from the scene's own words rain down as dust |
| 08 | **Sunflower Bouquet** | `sunflower_bouquet` | bold sunflowers in newsprint wrap with gold glow | `sunburst` — rotating sun rays burst outward from the heart |
| 09 | **Daisy Bouquet** | `daisy_bouquet` | white daisies with amber centres and a satin peach bow | `vortex` — a three-arm spiral galaxy spins dust into place |
| 10 | **Lavender Bouquet** | `lavender_bouquet` | 84 violet spikes in smoky paper with blue mist | `breeze` — opposing left/right wave streams and `~` gusts sweep across |
| 11 | **Lily Bouquet** | `lily_bouquet` | lilies and roses woven from flower names in silk wrap | `rise` — seven vertical stems grow upward and bloom at the tips |
| 12 | **Silk Poppies** | `silk_poppies` | amber and ice-blue poppies with pleated petals and a bronze bow | `ribbons` — four cubic-bezier silk ribbons stream in from the corners |
| 13 | **Watercolor Blooms** | `watercolor_blooms` | golden garden blooms in cool rain with painted leaves | `rain` — slanted rain streaks and falling drops paint the scene in |

Every scene keeps its original seeded 3D composition and token vocabulary (`rose()`, `lily()`, `bloom{}lily()`, `leaf;`, `paper[]=`, `bow()`, `morpho{}`, `tulip`, `crystal`, `ribbon[]`, `@`, `01`, …). Nothing is a flat picture: the browser receives the character grid and colours, and rasterises the actual glyphs itself. The original bottom-left watermark/HUD is gone.

---

## Motion

Each collection starts with a **1.7 s dust intro** (`INK_MS = 1700`), then a seamless **15 s showcase loop** (450 frames at 30 fps):

1. **Dust intro (1.7 s)** — the rendered glyph art is sampled into ~3,200 glowing colour specks (`buildDust`) and drawn additively into a 540×960 buffer with a blurred glow pass. Every speck launches from its scene's choreography (`flyPos` / `drawIntroFx` in `app.js`), arcs in with a comet tail and settles onto its own pixel. As the last specks land, the crisp glyph art fades up (`smooth(0.80, 1, e)`) and the HUD captions/spinner/progress bar fade away with the dust.
2. **Showcase loop (15 s)** — the bouquet holds with a breathing zoom of ±0.7%, a few pixels of sway, pulsing blurred glow, accent aura, drifting ambient sparkles, and a live layer of twinkling glyphs re-drawn on top of the art. The loop is seamless.

**Replay** restarts the dust intro from zero. Switching collections resets progress to zero so the new scene plays its own intro immediately. While a collection's glyph art is still being prepared, a fallback ASCII-rose glyph loader animates.

---

## Controls

| Control | Action |
| --- | --- |
| **Click to enter** / Enter / Space (on gate) | Start the lab and music |
| **Pause / Play** / Space | Freeze or resume the timeline |
| **Replay** | Restart the current collection from its dust intro |
| **Glow** / G | Toggle the aura, bloom halo, twinkles and drifting sparkles |
| **Music** / M | Toggle the procedural piano |
| **Save PNG** | Download the current 1080×1920 frame as `digital-bouquet-<scene>-<frame>.png` |
| **1–9**, **← / →**, tabs | Switch bouquet (arrow buttons scroll the rail) |

---

## How the web player works

- **Glyph bundles.** `flowers/export_glyphs.py` captures each `Painter`'s per-cell grid — character index, front/back RGB colour (or tint colour for the lily/tulip mask scenes), soft glow layer, and ray/dust metadata — packs it into a gzip blob and writes `site/ascii/<id>.js` (`window.FLOWER_ASCII[id] = "<base64>"`). Total ~3.6 MB for all 13 scenes; each loads as a plain script so `file://` works too.
- **Live ASCII rendering.** On load, `app.js` decompresses the bundle with `DecompressionStream('gzip')`, fills the dim per-cell colour layer, draws every non-space character with `ctx.fillText` in bold Consolas/mono at the original 4×6 / 5×9 / 6×10 px cell grid, then max-blends (`lighten`) it over the glow (and the tulip's ray background + dust glyphs).
- **Preload.** `data.js` lists the 13 scenes. Scripts load in parallel; glyph art is rasterised one scene per task with the active scene jumping the queue, then each entry builds its blurred glow copy, dust-speck table and ambient motes. The caption bar shows `n / 13 scenes inked`.
- **Canvas pipeline (showcase).** Per frame: draw the active glyph canvas into an offscreen layer with zoom/sway → overlay live twinkling glyphs → composite on black → add accent aura, tight (`screen`) and wide blurred halos, ambient sparkles (`lighter`), then a soft vignette. A full 1080×1920 render takes ~1–5 ms on desktop.
- **No build step.** Static HTML/CSS/JS (`index.html`, `style.css`, `data.js`, `music.js`, `app.js`) and `ascii/*.js`. Open `site/index.html` directly or serve the folder.
- **Music.** `music.js` synthesises a gentle piano (two detuned partials + fast attack + exponential decay, convolution-style reverb, chord progression, sparkle arpeggios, UI chimes) with WebAudio — no audio files.
- **Export.** Save PNG reads the live canvas at 1080×1920 — the downloaded image contains the actual rendered glyphs.

```
site/
├── index.html         # gate, stage, rail, dock, footer
├── style.css          # glass UI, gate, scrollable rail, responsive layout
├── data.js            # 13-scene manifest (title, ascii bundle, focus, accent palette, phase)
├── app.js             # glyph decoder/rasteriser, dust intros, showcase player, controls
├── music.js           # procedural WebAudio piano
├── ascii/*.js         # gzipped glyph grids (characters + colours) per scene
└── README.md
```

---

## Regenerating the scenes

Requires Python 3 with `pygame-ce`, `numpy`, `pillow` and `scipy`:

```powershell
pip install pygame-ce numpy pillow scipy
python flowers/export_all.py            # all 13 glyph bundles → site/ascii/*.js (~220 s)
python flowers/export_glyphs.py crystal_rose   # one scene only
```

`export_glyphs.py` runs the scene's `Painter` headlessly (`SDL_VIDEODRIVER=dummy`), captures `_glyph_export`, and writes the gzipped base64 bundle. `export_all.py` runs all thirteen in parallel. The Python `Painter.draw()` still rasterises to a pygame surface, so `python flowers/render_all.py` / `python flowers/render_all.py crystal_rose` can render local PNG stills into `flowers/png/` for inspection; those are gitignored and not used by the site.

---

## Deploying

The repo is wired for Vercel as a static site:

- `vercel.json` sets `outputDirectory: "site"`, `framework: null`, `cleanUrls: true`.
- `.vercelignore` keeps `flowers/`, `out/` and docs out of the upload.
- Any push to `main` auto-deploys. To deploy by hand: `npx vercel --prod`.

---

## Credits

Scene art code generated for the Flower Lab reels by **diamondart.dev**; HUD removal, glyph export, live ASCII renderer, web player, per-scene dust intros, showcase motion and procedural piano built for this project.

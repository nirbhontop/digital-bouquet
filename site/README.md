# Web app — Flower Lab

Static, dependency-free web build deployed to Vercel. See the [root README](../README.md) for features, controls, architecture and scene regeneration steps.

Quick start: double-click `index.html`, or run `npx serve .` from this folder.

- 13 scenes listed in `data.js`, loaded from `ascii/<id>.js` glyph bundles and drawn live as real ASCII characters on canvas (no raster scene images).
- Every collection opens with its own 1.7 s dust-assembly intro (`INTRO_MODES` / `flyPos` / `drawIntroFx` in `app.js`): trail, flutter, ember, rings, petals, lantern, glyphrain, sunburst, vortex, breeze, rise, ribbons, rain.
- After the intro, a seamless 15 s showcase loop (450 frames at 30 fps) breathes zoom, sway, glow, aura, ambient sparkles and live twinkling glyphs. Replay restarts the dust intro.
- Elements: `index.html`, `style.css`, `data.js` (scene manifest: title, ascii bundle, focus, accent palette, phase), `music.js` (procedural WebAudio piano), `app.js` (glyph rasteriser, dust intros, showcase player, glow, sparkles, rail, controls, PNG export), `ascii/*.js`.

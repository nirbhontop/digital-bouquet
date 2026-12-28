# Web app — Flower Lab

This folder is the static, dependency-free web build deployed to Vercel. See the [root README](../README.md) for the full feature tour, controls, architecture notes and deploy instructions.

Quick start: double-click `index.html`, or run `npx serve .` from this folder. The loop is 720 frames at 30 fps (24 s): ~15.4 s bloom then ~8.6 s holding in full bloom while sway, sparkles, butterfly and ambient particles keep moving. The bouquet rail scrolls with its ‹ › arrows, mouse wheel, trackpad or scrollbar.

Files: `index.html`, `style.css`, `data.js` (palettes + 9 bouquet recipes including Midnight Bloom with its butterfly and nocturne ambient metadata), `painters.js` (point painters + butterfly), `engine.js` (`Bouquet` geometry cache + glyph rasterizer), `music.js` (procedural WebAudio piano), `app.js` (canvas compositing, nocturne ambient layer, timeline, UI), `preview.png`, `previews/`.

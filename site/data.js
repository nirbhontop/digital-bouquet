/* data.js — Flower Lab scene manifest.
   Each scene is exported from the matching script in /flowers as a live ASCII
   glyph grid (character + colour per cell, packed in ascii/<id>.js and drawn
   with real text on canvas at 1080x1920). `focus` is the zoom centre, `accent`
   drives the glow, drifting sparkles and per-scene dust intro. */
window.FlowerScenes = {
  collections: [
    {
      id: 'crystal_rose', title: 'Crystal Rose',
      ascii: 'ascii/crystal_rose.js',
      focus: [0.50, 0.27], accent: [[255, 132, 170], [228, 222, 255]], phase: 0.2,
    },
    {
      id: 'butterfly_blossoms', title: 'Butterfly Blossoms',
      ascii: 'ascii/butterfly_blossoms.js',
      focus: [0.50, 0.34], accent: [[240, 206, 164], [255, 232, 198]], phase: 0.9,
    },
    {
      id: 'ember_roses', title: 'Ember Roses',
      ascii: 'ascii/ember_roses.js',
      focus: [0.50, 0.34], accent: [[255, 119, 92], [255, 196, 132]], phase: 1.6,
    },
    {
      id: 'luminous_peonies', title: 'Luminous Peonies',
      ascii: 'ascii/luminous_peonies.js',
      focus: [0.50, 0.36], accent: [[255, 168, 198], [255, 214, 226]], phase: 2.1,
    },
    {
      id: 'peony_bouquet', title: 'Peony Bouquet',
      ascii: 'ascii/peony_bouquet.js',
      focus: [0.50, 0.38], accent: [[255, 150, 186], [255, 206, 220]], phase: 2.7,
    },
    {
      id: 'lantern_tulips', title: 'Lantern Tulips',
      ascii: 'ascii/lantern_tulips.js',
      focus: [0.50, 0.36], accent: [[255, 142, 104], [255, 196, 156]], phase: 3.3,
    },
    {
      id: 'tulip_bouquet', title: 'Tulip Bouquet',
      ascii: 'ascii/tulip_bouquet.js',
      focus: [0.50, 0.38], accent: [[255, 160, 150], [255, 214, 196]], phase: 3.8,
    },
    {
      id: 'sunflower_bouquet', title: 'Sunflower Bouquet',
      ascii: 'ascii/sunflower_bouquet.js',
      focus: [0.50, 0.38], accent: [[255, 196, 88], [255, 226, 156]], phase: 4.4,
    },
    {
      id: 'daisy_bouquet', title: 'Daisy Bouquet',
      ascii: 'ascii/daisy_bouquet.js',
      focus: [0.50, 0.37], accent: [[255, 224, 190], [255, 178, 92]], phase: 4.9,
    },
    {
      id: 'lavender_bouquet', title: 'Lavender Bouquet',
      ascii: 'ascii/lavender_bouquet.js',
      focus: [0.50, 0.36], accent: [[160, 134, 255], [122, 112, 240]], phase: 5.5,
    },
    {
      id: 'lily_bouquet', title: 'Lily Bouquet',
      ascii: 'ascii/lily_bouquet.js',
      focus: [0.50, 0.44], accent: [[240, 156, 184], [130, 180, 250]], phase: 6.0,
    },
    {
      id: 'silk_poppies', title: 'Silk Poppies',
      ascii: 'ascii/silk_poppies.js',
      focus: [0.50, 0.36], accent: [[255, 150, 138], [255, 214, 188]], phase: 6.6,
    },
    {
      id: 'watercolor_blooms', title: 'Watercolor Blooms',
      ascii: 'ascii/watercolor_blooms.js',
      focus: [0.50, 0.36], accent: [[255, 172, 146], [255, 214, 166]], phase: 7.1,
    },
  ],
};

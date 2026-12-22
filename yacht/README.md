# Deck saloon 58 concept study

Concept study for a 17.9 m aluminium deck-saloon fast cruiser: a parametric hull
generator, hydrostatics, a 3-DOF velocity prediction model and an interactive
three.js model of the exterior and interior.

- `site/core/` hull generator, hydrostatics, VPP and boat definition (shared by Node and the browser)
- `src/study.mjs` runs every configuration, plus the reference fleet in `data/fleet.json`, and writes `site/data/results.json`
- `src/calibrate.mjs` checks the VPP against a reference polar in `data/`
- `site/` the page: `index.html`, `js/` (3D model, viewer, charts, plans), `renders/` (area renders)
- `scripts/render.mjs` regenerates the area renders with Playwright via `site/render.html`
- `scripts/export-glb.mjs` exports the three.js model to `build/yacht.glb`; `scripts/blender_render.py` ray-traces stills from it with Blender's `bpy` module into `site/renders/hd/`
- `scripts/film.mjs` captures the walk-around film frame by frame and encodes it with ffmpeg

```
npm install
npm run build   # copy three.js into site/vendor
npm run study   # regenerate results.json
```

Serve `site/` with any static server to view. All figures are concept-level estimates.

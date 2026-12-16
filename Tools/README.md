# Tools

Build, geometry, catalog, and verification scripts for `Assets/NLI_Prototype_Kit`, curated sprites from `Assets/NLI_SoftFantasy_ARPG/Sprites/`, and `Prototypes/`. None of these scripts modify source PNG/JPG bytes.

## Active Phaser-First Catalog & Export Pipeline

- `npm run build:catalog` (`python3 Tools/build_kit_catalog.py`) — Read-only analysis of [`kit-assets.json`](../Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) covering `57` `prototype_kit` assets, `116` SHA-256 deduplicated `curated_legacy` assets, and `9` hero clip sheets (`182` unique native files). Computes alpha bounding rects, foot pivots, `pushContactOffsets`, alpha-edge warnings, and tile wrap-edge MAE/RMSE scores; regenerates [`sprite-catalog.json`](../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) and missing Documentation `.meta` files. Requires `Tools/kit-tests/requirements.txt`.
- `npm run build:phaser` (`python3 Tools/build_kit_catalog.py && python3 Tools/export_phaser_pack.py`) — Builds `sprite-catalog.json` then packs **225 calibrated frames** via Python Pillow (`Image.Resampling.LANCZOS`, zero Chromium) into `2` Phaser 3 MultiAtlas pages (`dungeon-atlas-0.png` `2048×2048`, `dungeon-atlas-1.png` `2048×1024`, `dungeon-atlas.json`), `4` `TileSprite` JPEGs (`floor.jpg`, `grass.jpg`, `wall_cap.jpg`, `wall_face.jpg`), and `dungeon-config.json` (`21` animations, `World Spec`, `Compiled Wall Geometry`, `23` SFX cues). Pass `--tiled` to `Tools/export_phaser_pack.py` to also emit `Prototypes/PhaserDungeon/assets/diorama-tileset.tsx`.
- [`Tools/wall_geometry.py`](wall_geometry.py) — Shared rounded diorama wall & carved doorway geometry compiler (`168px` projection height, `12px` corners, `80×104` doorways).

## Verification (`Tools/kit-tests/`)

- `python3 Tools/kit-tests/native_art.py` — Verifies generation record SHA-256 hashes, frozen `manifest.json` integrity, Unity `.meta` parity (`0` missing, `0` orphan under `Assets/`), and unified `sprite-catalog.json` QA gates (`canvasEdgeMaxAlpha <= 8` on `prototype_kit`, `< 1e-6` px foot-anchor error, `20` combat regions, `4/4` `pushContactOffsets`, and tile wrap-edge continuity).
- `npm run test:sim` (`node --test Tools/kit-tests/sim.test.mjs`) — Deterministic Node unit tests for the zero-Phaser ESM `Dungeon Simulation` ([`Prototypes/PhaserDungeon/sim.js`](../Prototypes/PhaserDungeon/sim.js)).
- `npm run test:phaser` — Rebuilds the catalog & MultiAtlas (`npm run build:phaser`) and runs [`Tools/kit-tests/phaser-pack.mjs`](kit-tests/phaser-pack.mjs) to verify multi-page atlas/config parity and headless Playwright WebGL showcase + Pack Inspector smoke checks.

## Frozen Legacy Targets ([`ADR-0003`](../docs/adr/0003-asset-pack-and-phaser-first-focus.md))

`Prototypes/DungeonWalk/`, `Prototypes/GodotImport/`, and `Assets/NLI_Prototype_Kit/Documentation/manifest.json` remain frozen and unbroken until the Phaser kit and autotiles mature (see [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md)):

- `python3 Tools/build_prototype_kit.py` — Legacy `manifest.json`, Unity `.meta`, and `Prototypes/DungeonWalk/kit-data.js` builder.
- `npm run build:preview` (`Tools/build-preview.mjs`) & `npm run test:kit` — Frozen standalone HTML preview build & Playwright suite.
- `npm run build:godot` (`Tools/build-godot-import.mjs`) & `npm run test:godot` — Frozen Godot 4 staging & headless engine checks (`GODOT_RENDER=1` renders screenshots).

See [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md), [`GLOSSARY.md`](../GLOSSARY.md), [`Assets/NLI_Prototype_Kit/README.md`](../Assets/NLI_Prototype_Kit/README.md), [`Prototypes/PhaserDungeon/README.md`](../Prototypes/PhaserDungeon/README.md), and [`Prototypes/GodotImport/README.md`](../Prototypes/GodotImport/README.md) for acceptance boundaries.

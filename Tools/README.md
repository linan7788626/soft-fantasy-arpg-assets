# Tools

Build, geometry, catalog, and verification scripts for `Assets/NLI_Prototype_Kit`, curated sprites from `Assets/NLI_SoftFantasy_ARPG/Sprites/`, and `Prototypes/`. None of these scripts modify source PNG/JPG bytes.

## Active Phaser 4 Catalog & Export Pipeline

- `npm run build:catalog` (`python3 Tools/build_kit_catalog.py`) — Read-only analysis of [`kit-assets.json`](../Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) covering `prototype_kit` assets, SHA-256 deduplicated `curated_legacy` assets, hero clip sheets, and animated actor/terrain sheets (`211` unique native files). Computes alpha bounding rects, foot pivots, `pushContactOffsets`, alpha-edge warnings, and axis-aware tile wrap-edge MAE/RMSE scores; regenerates [`sprite-catalog.json`](../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) and missing Documentation `.meta` files. Requires `Tools/kit-tests/requirements.txt`.
- `npm run build:phaser` (`python3 Tools/build_kit_catalog.py && python3 Tools/export_phaser_pack.py`) — Builds `sprite-catalog.json` then packs all calibrated frames via Python Pillow (`Image.Resampling.LANCZOS`, zero Chromium) into:
  - Showcase PNG MultiAtlas + `TileSprite` JPEGs + `dungeon-config.json` under `Prototypes/PhaserDungeon/assets/`.
  - Slim consumer **Phaser 4 (`4.3.0`) WebP SDK bundle** under `dist/phaser/` (`diorama-atlas-*.webp`, `diorama-atlas.json`, `tiles/*.webp`, `diorama-pack.json`, `diorama-phaser.js`, and auto-generated strict TypeScript definitions `diorama-phaser.d.ts`, ~`3.97 MB`, `97.9%` reduction vs raw kit).
- [`Tools/wall_geometry.py`](wall_geometry.py) — Frozen rounded diorama wall & carved doorway geometry compiler (`168px` projection height, `12px` corners, `80×104` doorways).

## Verification (`Tools/kit-tests/`)

- `python3 Tools/kit-tests/native_art.py` — Verifies generation record SHA-256 hashes, frozen `manifest.json` integrity, Unity `.meta` parity (`0` missing, `0` orphan under `Assets/`), and unified `sprite-catalog.json` QA gates (`canvasEdgeMaxAlpha <= 8` on `prototype_kit`, `< 1e-6` px foot-anchor error, `20` combat regions, `4/4` `pushContactOffsets`, and axis-aware tile wrap-edge continuity).
- `npm run test:sim` (`node --test Tools/kit-tests/sim.test.mjs`) — Deterministic Node unit tests for the zero-Phaser ESM `Dungeon Simulation` ([`Prototypes/PhaserDungeon/sim.js`](../Prototypes/PhaserDungeon/sim.js)).
- `npm run test:phaser` — Rebuilds the catalog, showcase PNG pack & `dist/phaser/` WebP SDK (`npm run build:phaser`) and runs [`Tools/kit-tests/phaser-pack.mjs`](kit-tests/phaser-pack.mjs) to verify multi-page atlas/config/WebP parity and headless Playwright **Phaser 4 (`4.3.0`)** showcase + Pack Inspector checks.

## Frozen Legacy Targets ([`ADR-0003`](../docs/adr/0003-asset-pack-and-phaser-first-focus.md))

`Prototypes/DungeonWalk/`, `Prototypes/GodotImport/`, and `Assets/NLI_Prototype_Kit/Documentation/manifest.json` remain frozen and unbroken until the Phaser kit and autotiles mature (see [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md)):

- `python3 Tools/build_prototype_kit.py` — Legacy `manifest.json`, Unity `.meta`, and `Prototypes/DungeonWalk/kit-data.js` builder.
- `npm run build:preview` (`Tools/build-preview.mjs`) & `npm run test:kit` — Frozen standalone HTML preview build & Playwright suite.
- `npm run build:godot` (`Tools/build-godot-import.mjs`) & `npm run test:godot` — Frozen Godot 4 staging & headless engine checks (`GODOT_RENDER=1` renders screenshots).

See [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md), [`GLOSSARY.md`](../GLOSSARY.md), [`Assets/NLI_Prototype_Kit/README.md`](../Assets/NLI_Prototype_Kit/README.md), [`Prototypes/PhaserDungeon/README.md`](../Prototypes/PhaserDungeon/README.md), and [`Prototypes/GodotImport/README.md`](../Prototypes/GodotImport/README.md) for acceptance boundaries.

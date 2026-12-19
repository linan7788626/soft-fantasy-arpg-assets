# Tools

Build, geometry, catalog, and verification scripts for `Assets/NLI_Prototype_Kit`, curated sprites from `Assets/NLI_SoftFantasy_ARPG/Sprites/`, and `Prototypes/`. None of these scripts modify source PNG/JPG bytes.

## Active Phaser 4 Catalog & Export Pipeline

- `npm run build:catalog` (`python3 Tools/build_kit_catalog.py`) — Read-only analysis of [`kit-assets.json`](../Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) covering `88` `prototype_kit` assets, `116` SHA-256 deduplicated `curated_legacy` assets, `9` hero clip sheets, and `30` animated terrain/actor/VFX sheets (`243` unique native files). Supports `equalColumns: true` for multi-particle VFX flipbooks, computes alpha bounding rects, foot pivots, `pushContactOffsets`, alpha-edge warnings, and axis-aware tile wrap-edge MAE/RMSE scores; regenerates [`sprite-catalog.json`](../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) and missing Documentation `.meta` files. Requires `Tools/kit-tests/requirements.txt`.
- `npm run build:phaser` (`python3 Tools/build_kit_catalog.py && python3 Tools/export_phaser_pack.py`) — Builds `sprite-catalog.json` then packs all `361` calibrated frames (`90` animations) + `14` certified seamless tiles via Python Pillow (`Image.Resampling.LANCZOS`, zero Chromium) into:
  - Showcase lossless PNG MultiAtlas + `TileSprite` JPEGs + `dungeon-config.json` + Tiled bundle (`assets/tiled/`: `sample-overworld.tmj`, `sample-dungeon.tmj`, `sample-interior.tmj`) under `Prototypes/PhaserDungeon/assets/` (`17.13 MB`, `91.8%` reduction).
  - Slim consumer **Phaser 4 (`4.3.0`) WebP SDK bundle** under `dist/phaser/` (`@nli/diorama-phaser-sdk` `package.json`, `README.md`, `diorama-atlas-*.webp`, `diorama-atlas.json`, `tiles/*.webp`, `diorama-pack.json`, `diorama-phaser.js`, `wall-baker.js`, `hud-kit.js`, `tiled-loader.js`, `fx-kit.js`, `starter-scene-example.js`, auto-generated strict TypeScript definitions `diorama-phaser.d.ts`, and `tiled/` `.tsx`/`.tmj` maps — **`4.93 MB`**, **`97.6%` reduction** vs `207.72 MB` raw kit). Supports opt-in `--sync-to <dir>` (wired via `npm run sync:pyquest`).
- [`Tools/wall_geometry.py`](wall_geometry.py) — Frozen Python rounded diorama wall geometry compiler for legacy `12×8` rooms (`168px` projection height, `12px` corners, `80×104` doorways). For arbitrary `W×H` scrolling rooms and Tiled maps in Phaser 4, use the pure-JS runtime port [`Prototypes/PhaserDungeon/sdk/wall-baker.js`](../Prototypes/PhaserDungeon/sdk/wall-baker.js).

## Verification (`Tools/kit-tests/`)

- `python3 Tools/kit-tests/native_art.py` — Verifies `136` provenance SHA-256 hashes across `17` auto-discovered JSON files, frozen `manifest.json` integrity, Unity `.meta` parity (`1453/1453`, `0` missing, `0` orphan under `Assets/`), and unified `sprite-catalog.json` QA gates (`canvasEdgeMaxAlpha <= 8` on `prototype_kit`, `< 1e-6` px foot-anchor error, `20` combat regions, `4/4` `pushContactOffsets`, and `14/14` seamless tiles).
- `npm run test:sim` (`node --test Tools/kit-tests/sim.test.mjs Tools/kit-tests/wall-baker.test.mjs Tools/kit-tests/tiled-loader.test.mjs`) — Deterministic Node unit tests (`21/21`) covering zero-Phaser ESM `Dungeon Simulation` ([`sim.js`](../Prototypes/PhaserDungeon/sim.js)), pure-JS runtime wall compilation ([`wall-baker.js`](../Prototypes/PhaserDungeon/sdk/wall-baker.js)), Tiled coordinate/mask parsing ([`tiled-loader.js`](../Prototypes/PhaserDungeon/sdk/tiled-loader.js)), and `fx-kit.js` Canvas fallback guards.
- `npm run test:phaser` — Rebuilds the catalog, showcase PNG pack, Tiled `.tsx`/`.tmj` bundle & `dist/phaser/` WebP SDK (`npm run build:phaser`) and runs [`Tools/kit-tests/phaser-pack.mjs`](kit-tests/phaser-pack.mjs) to verify multi-page atlas/config/WebP/Tiled/package parity, NS vs Side enemy & Town NPC height parity, and headless Playwright **Phaser 4 (`4.3.0`)** runtime checks across all 13 rooms (including walkable cottage interior & multi-NPC talk animations), scrolling TilemapLayers, dynamic wall baking, Tilt-Shift & PointLight FX toggle, live `tiled-loader.js` object spawning & `buildDioramaTiledRoom('sample-interior')`, painted HUD/Subscreen/Boss Bar, and Pack Inspector.

## Frozen Legacy Targets ([`ADR-0003`](../docs/adr/0003-asset-pack-and-phaser-first-focus.md))

`Prototypes/DungeonWalk/`, `Prototypes/GodotImport/`, and `Assets/NLI_Prototype_Kit/Documentation/manifest.json` remain frozen and unbroken until multi-engine publication (see [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md)):

- `python3 Tools/build_prototype_kit.py` — Legacy `manifest.json`, Unity `.meta`, and `Prototypes/DungeonWalk/kit-data.js` builder.
- `npm run build:preview` (`Tools/build-preview.mjs`) & `npm run test:kit` — Frozen standalone HTML preview build & Playwright suite.
- `npm run build:godot` (`Tools/build-godot-import.mjs`) & `npm run test:godot` — Frozen Godot 4 staging & headless engine checks (`GODOT_RENDER=1` renders screenshots).

See [`ASSETS_ROADMAP.md`](../ASSETS_ROADMAP.md), [`GLOSSARY.md`](../GLOSSARY.md), [`Assets/NLI_Prototype_Kit/README.md`](../Assets/NLI_Prototype_Kit/README.md), [`Prototypes/PhaserDungeon/README.md`](../Prototypes/PhaserDungeon/README.md), and [`Prototypes/GodotImport/README.md`](../Prototypes/GodotImport/README.md) for acceptance boundaries.

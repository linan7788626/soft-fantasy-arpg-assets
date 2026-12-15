# Tools

Build, geometry, and verification scripts for `Assets/NLI_Prototype_Kit` and `Prototypes/`. None of these scripts modify source PNG bytes.

## Build & Geometry Scripts

- `python3 Tools/build_prototype_kit.py` — Read-only analysis of kit PNGs; regenerates `Assets/NLI_Prototype_Kit/Documentation/manifest.json`, Unity `.meta` files, and `Prototypes/DungeonWalk/kit-data.js`. Requires `Tools/kit-tests/requirements.txt`.
- `Tools/wall_geometry.py` — Shared rounded dungeon wall & carved doorway geometry generator used by web and Godot prototypes.
- `npm run build:preview` (`Tools/build-preview.mjs`) — Embeds native sprites, manifest, and scripts into standalone `Prototypes/DungeonWalk/index.html`.
- `npm run build:godot` (`Tools/build-godot-import.mjs`) — Stages byte-identical native sprites and manifest into rebuildable `Prototypes/GodotImport/Art/`.
- `npm run build:phaser` (`Tools/build-phaser-pack.mjs`) — Packs calibrated frames into a Phaser 3 MultiAtlas (`Prototypes/PhaserDungeon/assets/`).

## Verification (`Tools/kit-tests/`)

- `python3 Tools/kit-tests/native_art.py` — Verifies generation record SHA-256 hashes, alpha bounds, and frame foot anchors.
- `npm run test:kit` — Builds standalone preview and runs Playwright regression tests for movement, actions, walls, linked rooms, and dungeon quest.
- `npm run test:godot` — Stages assets and runs headless Godot import/runtime checks (`GODOT_RENDER=1` saves rendered screenshots).
- `npm run test:phaser` — Builds and validates the Phaser 3 MultiAtlas packing and frame integrity.

See [`Assets/NLI_Prototype_Kit/README.md`](../Assets/NLI_Prototype_Kit/README.md), [`Prototypes/GodotImport/README.md`](../Prototypes/GodotImport/README.md), and [`Prototypes/PhaserDungeon/README.md`](../Prototypes/PhaserDungeon/README.md) for acceptance boundaries.

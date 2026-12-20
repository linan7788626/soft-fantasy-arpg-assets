# License, Pixel Fidelity & Provenance Ledger

This document consolidates the licensing scope, clean-room originality statement, pixel-preservation guarantees, and automated SHA-256 provenance ledger for **NLI Soft Fantasy ARPG** (`soft-fantasy-arpg-assets`).

---

## 1. Visual Style Lock & Clean-Room Independence

- **Style Identifier:** `NL-ARPG-SOFT-766DF2B7` — warm, glossy clay/ceramic toy-diorama 2D Action RPG art inspired by the miniature tabletop aesthetic of *The Legend of Zelda: Link's Awakening* (Switch).
- **Clean-Room Assets:** Every sprite, tile, animation sheet, UI panel, and VFX flipbook in this repository was generated specifically for this pack. **No downloaded third-party asset pack files (such as PixelFrog, Tiny Swords, or Nintendo textures) are included**, and this repository is not an official extension or endorsement of any third-party asset pack.
- **Repository Scope:** This repository distributes art assets, calibration metadata, Tiled level templates, and standalone pure-ESM Phaser 4 runtime SDK helpers (`Prototypes/PhaserDungeon/sdk/` → `dist/phaser/`). External game code (such as `pyquest`) consumes `dist/phaser/` cleanly via opt-in `--sync-to` or local package import.

---

## 2. Usage & Distribution Terms

- **Internal & Project Use:** Assets and SDK modules in this repository are authored for first-party use across NLI / `pyquest` Action RPG projects and future curated storefront publication.
- **Derived Runtime Exports:** WebGL-packed textures (`Prototypes/PhaserDungeon/assets/`, `dist/phaser/`) and `overview.png` are deterministically derived via Python Pillow (`Image.Resampling.LANCZOS`) from the native source assets under `Assets/`. Source PNG/JPG files under `Assets/` are never destructively modified, re-quantized, or downscaled in place.
- **Third-Party Runtime Dependencies:**
  - Interactive showcase loads **Phaser `4.3.0`** (MIT License) via CDN or local `node_modules/phaser` during automated testing.
  - Build/verification tools use standard Python (`Pillow`, `numpy`, `scipy`) and Node.js (`playwright` for headless smoke tests).

---

## 3. Two-Tier SHA-256 Provenance Ledger

Every delivered asset in the repository is traceable through two complementary provenance archives:

### Tier A — Base Pack (`Assets/NLI_SoftFantasy_ARPG/`, v0.2.1)
- **Scope:** `224` native static PNG sprites (`219` redrawn + `4` approved originals + `1` static `NPC_Elder.png`) paired with `224` Unity static Prefabs.
- **Records:** [`Assets/NLI_SoftFantasy_ARPG/Documentation/PROVENANCE.md`](../Assets/NLI_SoftFantasy_ARPG/Documentation/PROVENANCE.md), `Asset_Manifest.json`, `Generation_Records/` (`220` JSON generation records), and `Generation_Prompts/` (`5` prompt archives).
- **Deduplication:** `116` compatible sprites from `Assets/NLI_SoftFantasy_ARPG/Sprites/` are referenced directly (zero file duplication) by the unified diorama catalog (`31` byte-identical cross-pack duplicates excluded automatically via SHA-256 in [`Tools/build_kit_catalog.py`](../Tools/build_kit_catalog.py)).

### Tier B — Curated Toy-Diorama Kit (`Assets/NLI_Prototype_Kit/`)
- **Automated Gate:** [`Tools/kit-tests/native_art.py`](../Tools/kit-tests/native_art.py) auto-discovers every phase manifest JSON under `Assets/NLI_Prototype_Kit/Documentation/` and verifies byte-exact SHA-256 hashes, Unity `.meta` parity (`0` missing, `0` orphan), alpha-edge cleanliness (`canvasEdgeMaxAlpha <= 8`), foot-anchor accuracy (`< 1e-6` px), seamless tile continuity (`MAE <= 18.0`), and 4×4 Wang corner autotile continuity (`MAE <= 2.0`).
- **Verified Kit Provenance Manifests (`22` auto-discovered JSON files, `183` SHA-256 records):**
  - Core Prototype Kit & Hero/Dungeon Foundations (`prototype-kit` generation manifests + frozen [`manifest.json`](../Assets/NLI_Prototype_Kit/Documentation/manifest.json))
  - **P0 Seamless Tiles & Dungeon Extensions:** certified base tiles, dirt path, cliff wall & stairs, turquoise water shoreline & waterfall, abyssal pit, cracked wall, locked/boss doors & modular connectors
  - **P1 Core Animated Actors:** Boss Golem 4-state sheets, Cave Bat flap, Elder idle/talk, Hero 4-way breathing idle, shield block, lift/carry & defeat
  - **P2.1–P2.2 Enemies, 4-Way Motion, Biomes & VFX:** Boar, Goblin, Mushroom, Skeleton, Boss Crimson Knight (side + North/South sheets), Beach / Deep Forest / Mountain Crag biome tiles & props, and 5 multi-frame VFX flipbooks
  - **P2.3 Walkable Interiors & Town NPCs:** [`p2-3-interiors-npcs.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-3-interiors-npcs.json) (`12` records: wood floor, plaster wall face & cap, 6 cottage props, Shopkeeper / Blacksmith / Villager 4f sheets)
  - **P2.4 Wandering Town NPCs & Blacksmith Forge:** [`p2-4-wandering-npcs-forge.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-4-wandering-npcs-forge.json) (`11` records: workshop stone floor, 4-way Villager & Town Guard walk/idle sheets, Forge furnace, anvil, weapon rack, inn stove, potted plant)
  - **P2.5 Village Inn & 4-Way Shopkeeper / Blacksmith Cast:** [`p2-5-village-inn-evening.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-5-village-inn-evening.json) (`8` records: 4-way Shopkeeper & Blacksmith walk sheets, tavern bar, banquet feast table, cider cask rack, candle chandelier)
  - **P2.6 Tiled Wang Corner Autotiles:** [`p2-6-wang-autotiles.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-6-wang-autotiles.json) (`6` records: deterministic `4×4` Wang corner transition sheets for `Grass↔Dirt`, `Grass↔Water`, `Sand↔Water`, `Grass↔Sand`, `Grass↔Moss`, and `Floor↔AbyssPit`, synthesized read-only from the certified base tiles via [`Tools/build_wang_autotiles.py`](../Tools/build_wang_autotiles.py))
  - **P2.7 Hero Action Clips, Wandering Elder, Arcane Mage & Braziers:** [`p2-7-hero-actions-mage-braziers.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-7-hero-actions-mage-braziers.json) (`10` records: 4-way Hero bow/jump/swim, 4-way Elder walk, 4-way Arcane Mage + pulsing orb VFX, unlit & 3f lit dungeon braziers)
  - **P2.8 Portraits, Royal Shrine Sanctum & Weather FX:** [`p2-8-portraits-sanctum-weather.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-8-portraits-sanctum-weather.json) (`12` records: 6 painted bust portraits for Hero & all 5 Town NPCs, certified seamless Sanctum marble floor & horizontal wall face, plus Sanctum altar, stained-glass sunbeam window, blessing statue & fluted pillar)

---

## 4. Frozen Compatibility Boundaries ([`ADR-0003`](adr/0003-asset-pack-and-phaser-first-focus.md))

Until future multi-engine publication (P3 Unity `.unitypackage` & Godot 4 `.tres` upgrades), the following legacy artifacts remain frozen and regression-checked by `native_art.py`:

- [`Assets/NLI_Prototype_Kit/Documentation/manifest.json`](../Assets/NLI_Prototype_Kit/Documentation/manifest.json) (`66` native images, `69` module/clip entries, `20` combat regions)
- `Prototypes/DungeonWalk/` (legacy standalone HTML walk prototype)
- `Prototypes/GodotImport/` (legacy Godot 4.x import trial)
- `Tools/wall_geometry.py` (frozen Python rounded diorama wall compiler)

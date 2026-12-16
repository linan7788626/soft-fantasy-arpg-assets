# Soft Fantasy ARPG Assets

**NLI Soft Fantasy ARPG** — a warm, soft-glow fantasy ARPG sprite pack for Unity. 224 static sprites with transparency, each paired with a ready-to-use static Prefab.

![Pack style overview — hero, portal, castle, NPC Elder, enemies and items composed from the pack's final sprites](overview.png)

- **Version:** 0.2.1
- **Sprites:** 224 PNG (219 individually redrawn, 4 approved originals preserved byte-for-byte, 1 new NPC — the Elder)
- **Style:** `NL-ARPG-SOFT-766DF2B7` — warm, soft-painted fantasy
- **Compatibility:** Unity 2022.3 / Unity 6.0 (editor tools target these APIs)

**[📦 Open the icon preview](preview.html)** — a standalone, offline icon browser for all 224 sprites: search, category filter, light/dark/checkerboard backgrounds, and full-size viewing. No server needed; just open it from a clone of this repo.

An additional in-pack catalog with old-vs-new comparisons is available at [`Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html`](Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html) (Chinese UI).

## Pixel Fidelity

All final images are native generated PNGs. Original pixels **and alpha channels are preserved** — no upsampling, no background removal, no re-cropping, no non-power-of-two scaling. Per-image native sizes are recorded in [`Assets/NLI_SoftFantasy_ARPG/Documentation/Asset_Manifest.json`](Assets/NLI_SoftFantasy_ARPG/Documentation/Asset_Manifest.json); do not assume a uniform canvas from filenames.

## Repository Layout

```
soft-fantasy-arpg-assets/
├─ preview.html                  # Icon preview (English) — offline, search & category filter
├─ overview.png                  # Pack style overview banner
├─ README.md                     # English guide (this file)
├─ README_START_HERE.md          # Chinese quick-start (v0.2.1 base pack)
├─ ASSETS_ROADMAP.md             # Link's Awakening visual spec, inventory baseline, and P0–P3 slices
├─ GLOSSARY.md                   # Canonical domain vocabulary
├─ package.json                  # Build & test scripts (catalog, sim, Phaser, frozen legacy targets)
├─ docs/
│  └─ adr/                       # Architecture Decision Records (ADR-0001..0003)
├─ Assets/
│  ├─ NLI_SoftFantasy_ARPG/      # Unity base pack (224 static sprites + prefabs) — copy with its .meta
│  │  ├─ Sprites/                # ★ 224 final sprites — primary base-pack source folder
│  │  ├─ Prefabs/                # 224 static SpriteRenderer prefabs (mirrors Sprites/)
│  │  ├─ Source/                 # Legacy_Sprites/ (219 old images for comparison) + Approved_Reference
│  │  ├─ Source_Crops/           # Legacy design-reference crops
│  │  ├─ Documentation/          # Manifest, asset index, 220 generation records + prompts
│  │  ├─ Previews/               # In-pack catalog (Chinese, old-vs-new compare)
│  │  ├─ Reference_Panels/       # Per-category contact sheets
│  │  ├─ Style/                  # Style card (NL-ARPG-SOFT-766DF2B7)
│  │  └─ Editor/                 # Optional Unity editor browser (Tools menu)
│  └─ NLI_Prototype_Kit/         # Modular kit sprites + unified kit-assets.json / sprite-catalog.json / world-spec.json / sfx-cues.json
├─ Prototypes/
│  ├─ PhaserDungeon/             # ★ Active Phaser 3 (WebGL) MultiAtlas Showcase, Pack Inspector & ESM sim starter
│  ├─ DungeonWalk/               # [Frozen per ADR-0003] Standalone HTML dungeon prototype
│  └─ GodotImport/               # [Frozen per ADR-0003] Godot 4.x native sprite import trial
├─ Samples/
│  └─ 2026-10-30/                # Early generation sample prompts, images & preview index
└─ Tools/                        # Catalog builder, Pillow MultiAtlas exporter, wall geometry & Art/Phaser/sim tests
```

`Assets/NLI_SoftFantasy_ARPG/Sprites/` is the primary base-pack source folder; everything the base pack ships for game use is either in it or mirrors it (`Prefabs/`).

### Sprite Categories

| Category | Count |
|---|---|
| Environment (terrain, nature, buildings) | 72 |
| Items | 39 |
| Characters | 32 |
| Enemies | 28 |
| UI | 27 |
| VFX | 22 |
| Boss | 4 |
| **Total** | **224** |

## Unity Usage

1. Copy the `Assets/NLI_SoftFantasy_ARPG` folder and its sibling `.meta` file into your project's `Assets/` directory.
2. Sprite and Prefab GUIDs from the previous version are preserved — treat this as an in-place upgrade of the same asset pack, not a fresh import.
3. Import defaults: 100 PPU, center pivot, Bilinear, Clamp, no compression.
4. Optional editor menu: **Tools → NLI Soft Fantasy → Open Asset Browser** (editor-only; no runtime, URP, or third-party dependencies).

Actual in-game display scale and ground/foot anchor points still need calibration in your project.

## Known Limitations

- Characters and enemies are **independent static poses** — not calibrated as continuous animations.
- Terrain samples are **not yet validated for seamless tiling**.
- Prefabs contain no colliders, AI, Animators, or game logic.
- The castle Small/Medium/Large set represents construction tiers; world sizes are not yet unified.
- Soft, semi-transparent pixels are fully preserved; terrain solid surfaces may be opaque.
- File validation is not a substitute for an actual Unity Editor import test.

See [`KNOWN_LIMITATIONS.md`](Assets/NLI_SoftFantasy_ARPG/Documentation/KNOWN_LIMITATIONS.md) and [`PROVENANCE.md`](Assets/NLI_SoftFantasy_ARPG/Documentation/PROVENANCE.md) for details.

## Provenance

Every asset is AI-generated (built-in `image_gen`), and each of the 220 generation records — prompts, reference images, original output paths, hashes, sizes, and visual review notes — is archived under `Documentation/Generation_Records/`. The 4 approved originals plus the NPC Elder have their prompts under `Documentation/Generation_Prompts/`.

> **Note:** `Source/Generated/` (the byte-identical generated-source copies of `Sprites/`, MD5-verified) is kept locally but not tracked in git — see `.gitignore`. The records' `Source/Generated/...` output paths therefore refer to files that exist in the original pack but not in this repository.

This repository contains **art assets only** — no PyQuest game runtime code was modified.

## Changelog

- **0.2.1** (2026-10-28) — Added NPC Elder (`Sprites/Characters/NPCs/NPC_Elder.png`, 1254×1254, single static standing pose: cream robe, blue-gold shoulder cape, white beard, wooden staff).
- **0.2.0** — Full redraw of 219 legacy assets; 4 approved originals retained.

## Curated *Link's Awakening* Kit & Phaser-First Showcase

Per [`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md) and [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md), active development curates compatible sprites from [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](Assets/NLI_SoftFantasy_ARPG/Sprites/) alongside [`Assets/NLI_Prototype_Kit`](Assets/NLI_Prototype_Kit/README.md) with zero PNG byte duplication, driven by [`GLOSSARY.md`](GLOSSARY.md) domain terminology:

- **Unified Curated Catalog (`npm run build:catalog`):** [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) compiles [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) into [`sprite-catalog.json`](Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) covering **182 unique native files** (`57` `prototype_kit` assets + `116` SHA-256 deduplicated `curated_legacy` assets + `9` hero clip sheets; `31` cross-pack byte-identical legacy duplicates excluded via SHA-256, including `5` caught from curated candidates), plus alpha-edge and tile-continuity QA metrics.
- **Phaser 3 Showcase & Pack Inspector ([`Prototypes/PhaserDungeon`](Prototypes/PhaserDungeon/README.md)):**
  - **Python Pillow Exporter (`npm run build:phaser`):** [`Tools/export_phaser_pack.py`](Tools/export_phaser_pack.py) packs **225 calibrated frames** across **2 MultiAtlas pages** (`dungeon-atlas-0.png` `2048×2048` + `dungeon-atlas-1.png` `2048×1024`), **4 `TileSprite` JPEGs** (`floor.jpg`, `grass.jpg`, `wall_cap.jpg`, `wall_face.jpg`), and **21 animations** (`8.91 MB` packed vs `172.79 MB` raw, `94.8%` reduction; optional `--tiled` `.tsx` output).
  - **Play Showcase & Pack Inspector:** Powered by zero-Phaser ESM `sim.js` (`Dungeon Simulation`), `audio.js` (23 cues from [`sfx-cues.json`](Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json)), `strings.js`, and [`world-spec.json`](Assets/NLI_Prototype_Kit/Documentation/world-spec.json) across **5 Rooms** (`overworld` village + Boss Golem AI, `hall`, `elbow`, `puzzle`, `arena`), with baked rounded diorama walls and a toggleable **Pack Inspector** (11 category filters, 5 backdrops, Scale Lineup, and 4-way animation scrubber with foot-pivot crosshairs).
  - **Verification:** `python3 Tools/kit-tests/native_art.py`, `npm run test:sim`, and `npm run test:phaser`.
- **Frozen Legacy Targets ([`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md)):** [`Prototypes/DungeonWalk/index.html`](Prototypes/DungeonWalk/index.html), [`Prototypes/GodotImport`](Prototypes/GodotImport/README.md), and [`Assets/NLI_Prototype_Kit/Documentation/manifest.json`](Assets/NLI_Prototype_Kit/Documentation/manifest.json) remain frozen as-is without breaking changes until the Phaser kit and autotiles mature.

See [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md), [`GLOSSARY.md`](GLOSSARY.md), and [`Tools/README.md`](Tools/README.md) for the production schedule, domain vocabulary, and script usage.

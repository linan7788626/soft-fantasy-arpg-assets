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
├─ package.json                  # Build & Playwright/Godot/Phaser test scripts
├─ Assets/
│  ├─ NLI_SoftFantasy_ARPG/      # Unity base pack (224 static sprites + prefabs) — copy with its .meta
│  │  ├─ Sprites/                # ★ 224 final sprites — primary asset source folder
│  │  ├─ Prefabs/                # 224 static SpriteRenderer prefabs (mirrors Sprites/)
│  │  ├─ Source/                 # Legacy_Sprites/ (219 old images for comparison) + Approved_Reference
│  │  ├─ Source_Crops/           # Legacy design-reference crops
│  │  ├─ Documentation/          # Manifest, asset index, 220 generation records + prompts
│  │  ├─ Previews/               # In-pack catalog (Chinese, old-vs-new compare)
│  │  ├─ Reference_Panels/       # Per-category contact sheets
│  │  ├─ Style/                  # Style card (NL-ARPG-SOFT-766DF2B7)
│  │  └─ Editor/                 # Optional Unity editor browser (Tools menu)
│  └─ NLI_Prototype_Kit/         # Modular dungeon & character action sprite kit + manifests
├─ Prototypes/
│  ├─ DungeonWalk/               # Standalone HTML interactive dungeon prototype + validation snapshots
│  ├─ PhaserDungeon/             # Phaser 3 (WebGL) MultiAtlas vertical slice
│  └─ GodotImport/               # Godot 4.x native sprite import & runtime test project
├─ Samples/
│  └─ 2026-10-30/                # Early generation sample prompts, images & preview index
└─ Tools/                        # Build scripts (preview/Godot/Phaser/manifest) & kit-tests/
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

## Modular Dungeon Kit & Engine Prototypes

In addition to the unchanged 224-sprite base pack, [`Assets/NLI_Prototype_Kit`](Assets/NLI_Prototype_Kit/README.md) provides a modular *Link's Awakening*–inspired dungeon kit (sculpted stone floors, 168px rounded continuous walls with carved doorways, four-direction idle/walk/push/combat hero animations, enemies, NPC Elder, props, mechanisms, VFX, and HUD icons) exercised across three prototypes:

- **Standalone Web Preview ([`Prototypes/DungeonWalk/index.html`](Prototypes/DungeonWalk/index.html))** — Self-contained offline HTML prototype with embedded native textures, four linked rooms (Hall, L-shaped Gallery, Puzzle Room, Slime Arena), crate/pressure-plate/key/chest/crystal-switch/spike mechanisms, Elder NPC dialogue & gem shop, combat (sword, charge spin, bow, bombs, dash), minimap, quest checklist, speedrun timer, and frame/background inspection controls. Rebuild with `npm run build:preview`; verify with `npm run test:kit`.
- **Phaser 3 Vertical Slice ([`Prototypes/PhaserDungeon`](Prototypes/PhaserDungeon/README.md))** — WebGL prototype powered by an automatically packed `2048×2048` Phaser 3 MultiAtlas and tileable surface textures derived losslessly from the kit sprites. Build with `npm run build:phaser`; verify with `npm run test:phaser`.
- **Godot 4 Import Trial ([`Prototypes/GodotImport`](Prototypes/GodotImport/README.md))** — Native Godot 4 project importing byte-identical kit PNGs and shared manifest coordinates. Stage assets with `npm run build:godot`; verify with `npm run test:godot` (or `GODOT_RENDER=1 npm run test:godot` for rendered screenshots). This does not establish Unity Editor acceptance or complete game integration.

See [`Assets/NLI_Prototype_Kit/README.md`](Assets/NLI_Prototype_Kit/README.md) and [`Tools/README.md`](Tools/README.md) for script usage and acceptance limits.

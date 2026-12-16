# *Link's Awakening* Toy-Diorama Art Production Roadmap

Production plan, curated inventory baseline, locked visual specification, and automated Art QA gates for evolving this repository into a cohesive *Link's Awakening* (Switch)–inspired toy-diorama ARPG asset pack—built Phaser-first on `sprite-catalog.json`, `world-spec.json`, and `sim.js`, then packaged for multi-engine publication ([`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md)).

Canonical domain terms (`Room`, `Run`, `Dungeon Simulation`, `Presentation Adapter`, `Player Intent`, `Room Mechanism`, `World Spec`, `Sprite Calibration Catalog`, `Compiled Wall Geometry`, `Kit Asset Descriptor`) follow [`GLOSSARY.md`](GLOSSARY.md).

---

## 1. Current Packed & QA-Verified Inventory

Generated from [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) into [`sprite-catalog.json`](Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) via [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) (`npm run build:catalog`), then packed into WebGL textures via [`Tools/export_phaser_pack.py`](Tools/export_phaser_pack.py) (`npm run build:phaser`).

- **Unique Native Files:** `182` (`57` `prototype_kit` assets + `116` byte-deduplicated `curated_legacy` assets from [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](Assets/NLI_SoftFantasy_ARPG/Sprites/) + `9` hero directional clip sheets; `31` cross-pack byte-identical legacy duplicates excluded via SHA-256, including `5` caught from curated candidates).
- **Phaser 3 MultiAtlas Export (Python Pillow `LANCZOS`):** `225` packed frames across `2` atlas pages (`dungeon-atlas-0.png` `2048×2048` · `129` frames, `dungeon-atlas-1.png` `2048×1024` · `96` frames) + `4` `TileSprite` JPEGs (`floor.jpg`, `grass.jpg`, `wall_cap.jpg`, `wall_face.jpg`) + `21` animations (`hero-walk-*`, `hero-push-*`, `hero-idle-*`, `hero-attack-*`, `hero-hurt-*` × 4 directions + `slime-idle`).
- **Payload Savings:** `8.91 MB` (`9,340,534` bytes) packed vs. `172.79 MB` (`181,183,381` bytes) raw (`94.8%` reduction). Optional `--tiled` flag emits `diorama-tileset.tsx`.

| Category | Catalog Entries | Contents & Current Readiness |
|---|---:|---|
| `tiles` | 4 | `floor`, `floor_grass`, `wall_cap`, `wall_face` (`TileSprite` 512×512 JPEGs; all `seamlessCertified: true`, `wall_face` horizontal-only) |
| `buildings` | 19 | Cottages, blue/orange houses, market stall, well, bench, fence, small/medium/large castles, towers, stone pillars, supply crates |
| `nature` | 23 | Diorama trees (standard, large, autumn, snow), bush, rocks, stump, wildflowers, plants, wooden signs, ruins, wooden bridge |
| `props` | 20 | Modular walls/pillars/doors, pushable crate, pressure plates, chests, portal, wall torch/banner, royal rug, grate, barrel, lantern, stairs down, crystal switch, floor spikes |
| `characters` | 9 (+9 clips) | NPC Elder (`npc_elder` static pose) + 8 hero combat sheets (`20` calibrated directional attack/hurt regions) + `9` directional walk/push/idle clip sheets |
| `enemies` | 5 | Slime 3-frame animated loop (`slime_1..3`), Cave Bat (`enemy_bat`, static), Boss Golem (`boss_golem`, static) |
| `enemies_static_ref` | 5 | Curated static reference poses awaiting animation (`Boar`, `Goblin`, `Mushroom`, `Skeleton`, `Crimson Knight`) |
| `items` | 38 | Keys, gems, coins, potions, weapons, shields, bows, bombs, scrolls, quest pickups |
| `ui` | 28 | Full/half/empty hearts, HUD frames, slots, badges, meters |
| `vfx` | 22 | Sword slash arcs, hit stars, dust puffs, magic sparkles, explosions |
| **Total** | **173 assets + 9 clip sheets** | **182 unique native files -> 225 packed MultiAtlas frames** |

### Seamless Tile Continuity Baseline

Measured by [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) and gated by [`Tools/kit-tests/native_art.py`](Tools/kit-tests/native_art.py) (`SEAMLESS_CERTIFIED_MAX_MAE = 18.0` across RGB `0..255` wrap edges, respecting `seamlessAxis`: `both` | `horizontal` | `vertical`). All 4 base tiles passed 3×3 / 3×1 visual wrap inspection and are certified:

| Tile ID | Source File | `seamlessAxis` | `seamlessCertified` | H_MAE | V_MAE | H_RMSE | V_RMSE | Notes |
|---|---|---|---|---:|---:|---:|---:|---|
| `floor` | [`Floor_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Floor_Diorama_v6.jpg) | `both` | `true` | 6.126 | 8.650 | 7.468 | 10.327 | 3×3 travertine grid visually seamless |
| `floor_grass` | [`Floor_Overworld_Grass.jpg`](Assets/NLI_Prototype_Kit/Sprites/Floor_Overworld_Grass.jpg) | `both` | `true` | 5.828 | 6.117 | 7.971 | 8.520 | 3×3 meadow grass visually seamless |
| `wall_cap` | [`Wall_Cap_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Wall_Cap_Diorama_v6.jpg) | `both` | `true` | 6.769 | 8.821 | 8.235 | 10.241 | 3×3 slate wall cap visually seamless |
| `wall_face` | [`Wall_Face_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Wall_Face_Diorama_v6.jpg) | `horizontal` | `true` | 6.434 | 66.734 | 9.094 | 68.050 | 3×1 horizontal wrap seamless (top molding + base trim) |

---

## 2. Locked *Link's Awakening* (Switch) Visual Spec

All future asset generation and pack curation MUST adhere to these locked parameters:

- **Grid & Resolution:** `64px` logical cell PPU (`cellPx: 64`); `pixelPostprocessing: "none"` (no nearest-neighbor pixelation, re-cropping, or lossy quantization of source PNG/JPGs under `Assets/`).
- **Camera & Diorama Projection:** Oblique ~50° top-down view; enclosed dungeon walls use [`Tools/wall_geometry.py`](Tools/wall_geometry.py) with `40px` wall cap thickness, `128px` south-facing wall projection (`168px` total height), `12px` inner/outer corner radii, and carved `80×104` doorways.
- **Style & Lighting (`NL-ARPG-SOFT-766DF2B7`):** Warm ceramic/clay painterly lighting ([`Assets/NLI_SoftFantasy_ARPG/Style/`](Assets/NLI_SoftFantasy_ARPG/Style/)), rounded glossy toy-like silhouettes, warm ochre/terracotta highlights, cool slate shadows, wall-base ambient occlusion, and soft grounded contact shadows centered on each sprite's calibrated foot pivot.
- **Canonical Scale Ratios (relative to `64px` cell):**
  - **Hero:** ~`1.25×` tile target proportion (`1×1` collision footprint, calibrated foot pivot)
  - **Standard Enemies (`Slime`, `Bat`, `Goblin`, `Skeleton`, `Mushroom`, `Boar`):** `~0.7×–1.15×` tile (`1×1` footprint; `Slime` `68px` ≈ `1.06×`, `Bat` `44px` ≈ `0.69×`)
  - **Elder NPC:** ~`0.9×–1.0×` tile (`58px` width, `1×1` footprint)
  - **Bosses (`Boss Golem`, `Crimson Knight`):** ~`1.8×–2.0×` tile (`116px`–`128px` width, `2×2` footprint)
  - **Trees (`prop_tree`, `nature_tree_large`):** `2×2` tiles (`104px`–`116px` width)
  - **Cottages / Houses / Castles:** `2.5×–3×3` tiles (`154px`–`196px` for `2×2` / `3×2` cottages & houses; `224px` for `3×3` large castle)

### Automated Art QA Gates

Every asset update must pass all automated checks before committing:

1. **Catalog & Provenance (`python3 Tools/build_kit_catalog.py`):** Validates `kit-assets.json` paths, SHA-256 deduplication, alpha bounding boxes, and tile wrap-edge MAE/RMSE; generates `sprite-catalog.json` and missing `.meta` files.
2. **Native Art QA (`python3 Tools/kit-tests/native_art.py`):**
   - Verifies provenance record SHA-256 hashes and frozen `manifest.json` immutability.
   - Enforces `canvasEdgeMaxAlpha <= 8` on all `prototype_kit` sprites and clip sheets (tracks `curated_legacy` warnings separately).
   - Verifies `< 1e-6` px foot-anchor precision across all directional clip frames, `4/4` finite `pushContactOffsets`, and `20` non-overlapping directional hero combat regions.
   - Enforces `H_MAE <= 18.0` and `V_MAE <= 18.0` for any tile marked `seamlessCertified: true`.
   - Audits Unity `.meta` parity under `Assets/` (`0` missing, `0` orphan).
3. **Simulation & Phaser Showcase (`npm run test:sim` & `npm run test:phaser`):** Validates deterministic `sim.js` rules and runs Playwright WebGL + Pack Inspector smoke checks against the freshly exported MultiAtlas.

---

## 3. Production Slices

### P0 — Seamless Overworld & Dungeon Autotiles

Goal: eliminate visible seams in open-world and dungeon layouts and provide complete modular terrain transitions.

- [x] **Certify Base 4 Tiles:** Inspect 3×3 tiled grids of `floor`, `floor_grass`, `wall_cap`, and horizontal `wall_face` in Pack Inspector; retouch wrap edges if any visual seam remains and set `seamlessCertified: true` in [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) (supporting horizontal-only certification mode for `wall_face` in `build_kit_catalog.py` / `native_art.py`).
- [x] **Dirt & Cobblestone Path Autotiles (9-Slice + Seamless Fill):** Warm rounded paths over `floor_grass` (`Tile_Overworld_DirtPath.jpg` certified seamless + `Autotile_Overworld_Path_9Slice.png` live in Overworld) at `64px` cell alignment.
- [x] **Toy-Diorama Cliffs, Ledges & Stairs:** Raised grassy plateau rims (`Tile_Overworld_Cliff_Wall.jpg` horizontal-certified + `Autotile_Overworld_Cliff_9Slice.png`) and carved stone-and-timber cliff staircase (`Prop_Cliff_Stairs_Stone.png`), live on Overworld north horizon.
- [x] **Animated Water Shoreline & Waterfall:** Certified seamless turquoise water tile (`Tile_Overworld_Water.jpg`), 3-frame animated shoreline pond (`Autotile_Water_Shoreline_3f.png` -> `water-shoreline`), and 3-frame vertical waterfall strip (`VFX_Waterfall_Strip_3f.png` -> `waterfall-loop`).
- [ ] **Modular Dungeon Tile Extensions:** Seamless inner/outer wall corners, T-junctions, cracked bombable wall overlays, locked key doors, boss doors, and abyssal pit tiles.

### P1 — Animated Core Actors

Goal: replace single-frame stand-ins in [`Prototypes/PhaserDungeon/`](Prototypes/PhaserDungeon/README.md) with calibrated multi-frame animations matching Hero fidelity.

- [ ] **Boss Golem (`boss_golem`) 4-State Sheet:** Idle breathing (2–4 frames), heavy stomp walk (4 frames), windup telegraph + ground slam (4 frames), and hurt/crumble defeat (2–3 frames) at `2×2` footprint (`116px–128px`).
- [ ] **Cave Bat (`enemy_bat`) Animated Sheet:** 4-frame wing-flap hover loop + dive/swoop + hit recoil (`1×1` footprint, `44px–52px`).
- [ ] **Elder NPC (`npc_elder`) Idle & Talk Sheet:** 2-frame robe/beard breathing idle + 2-frame staff/hand talking gesture (`1×1` footprint, `58px`).
- [ ] **Hero Missing Action Clips (4 Directions):**
  - [ ] 2-frame calm breathing idle (replacing 1-frame static idle hold).
  - [ ] Shield raise / block pose (4 directions).
  - [ ] Lift / carry / throw sequence for pots, crates, and bombs (4 directions).
  - [ ] Defeat / collapse sequence.

### P2 — Enemy Archetype Animations & Biomes

Goal: graduate all `enemies_static_ref` prototypes into playable animated enemies and expand environment variety beyond the starter village/dungeon.

- [ ] **Animate 5 Static Enemy References (`enemies_static_ref` → `enemies`):**
  - [ ] `Boar` ([`Boar_Pose01.png`](Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Boars/Boar_Pose01.png), `74px`): 4-way trot, snort charge telegraph, tusk strike, hurt.
  - [ ] `Goblin` ([`Goblin_Pose01.png`](Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Goblins/Goblin_Pose01.png), `62px`): 4-way patrol walk, club/spear swing, stagger.
  - [ ] `Mushroom` ([`Mushroom_Pose01.png`](Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Mushrooms/Mushroom_Pose01.png), `54px`): bouncy hop loop, spore-cloud puff attack, hurt.
  - [ ] `Skeleton` ([`Skeleton_Pose01.png`](Assets/NLI_SoftFantasy_ARPG/Sprites/Enemies/Skeletons/Skeleton_Pose01.png), `64px`): rattle walk, blade slash, collapse/reassemble.
  - [ ] `Crimson Knight` ([`Crimson_Knight_Large_Pose.png`](Assets/NLI_SoftFantasy_ARPG/Sprites/Boss/Crimson_Knight_Large_Pose.png), `128px`, `2×2` Boss): armored stride, heavy sweeping cleave, shield guard, phase telegraph.
- [ ] **Coastal / Beach Biome:** Sand tiles, wet shoreline transitions, palm trees, driftwood, tidepool rocks, and beach crabs/props.
- [ ] **Deep Forest Biome:** Dense canopy borders, mossy ground tiles, hollow log tunnels, glowing forest flora, and paired stone shrines.
- [ ] **Mountain / Crag Biome:** Slate cliff autotiles, mine-cart tracks/cave entrance, boulders, and snow-dusted terrain paired with `nature_tree_snow`.

### P3 — Multi-Engine Release & Store Publication

Goal: turn the mature Phaser-first asset pack into a turnkey multi-engine release (`ADR-0003` multi-engine phase).

- [ ] **Unified Release Package (`Assets/NLI_Diorama_ARPG/`):** Consolidate curated legacy + kit sprites, certified autotiles, animated actor sheets, `sprite-catalog.json`, and Unity `.meta` pairs without breaking base-pack GUID provenance.
- [ ] **Tiled Integration (`.tsx` + `.tmx`):** Export `diorama-tileset.tsx` via `python3 Tools/export_phaser_pack.py --tiled` and author playable `.tmx` sample maps aligned with `world-spec.json`.
- [ ] **Unity Release (`.unitypackage`):** Generate sliced multi-sprite `.meta` animations, Animator Controllers, `TilePalette` assets, 2D colliders, and sample scenes tested in Unity Editor.
- [ ] **Godot 4 Release (`Prototypes/GodotImport/` Upgrade):** Unfreeze [`Prototypes/GodotImport/`](Prototypes/GodotImport/README.md) and generate Godot 4 `TileSet` + `SpriteFrames` `.tres` resources directly from `sprite-catalog.json` and `world-spec.json`; evaluate retiring or upgrading [`Prototypes/DungeonWalk/`](Prototypes/DungeonWalk/index.html).
- [ ] **Storefront Collateral:** Refresh [`overview.png`](overview.png), standalone offline preview browser, English/Chinese quick-start guides, and final license + provenance bundle.

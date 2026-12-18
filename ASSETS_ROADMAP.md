# *Link's Awakening* Toy-Diorama Art Production Roadmap

Production plan, curated inventory baseline, locked visual specification, and automated Art QA gates for evolving this repository into a cohesive *Link's Awakening* (Switch)–inspired toy-diorama ARPG asset pack—built Phaser-first on `sprite-catalog.json`, `world-spec.json`, and `sim.js`, then packaged for multi-engine publication ([`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md)).

Canonical domain terms (`Room`, `Run`, `Dungeon Simulation`, `Presentation Adapter`, `Player Intent`, `Room Mechanism`, `World Spec`, `Sprite Calibration Catalog`, `Compiled Wall Geometry`, `Kit Asset Descriptor`) follow [`GLOSSARY.md`](GLOSSARY.md).

---

## 1. Current Packed & QA-Verified Inventory

Generated from [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) into [`sprite-catalog.json`](Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) via [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) (`npm run build:catalog`), then packed into WebGL textures via [`Tools/export_phaser_pack.py`](Tools/export_phaser_pack.py) (`npm run build:phaser`).

- **Unique Native Files:** `211` (`69` `prototype_kit` assets + `116` byte-deduplicated `curated_legacy` assets from [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](Assets/NLI_SoftFantasy_ARPG/Sprites/) + `9` hero directional clip sheets + `17` animated terrain/actor sheets; `31` cross-pack byte-identical legacy duplicates excluded via SHA-256, including `5` caught from curated candidates).
- **Phaser 3 MultiAtlas Export (Python Pillow `LANCZOS`, lossless `optimize=True`):** `297` packed frames across `3` atlas pages (`dungeon-atlas-0.png` `2048×2048` · `64` frames, `dungeon-atlas-1.png` `2048×2048` · `145` frames, `dungeon-atlas-2.png` `2048×1024` · `88` frames) + `8` `TileSprite` JPEGs (`floor.jpg`, `grass.jpg`, `wall_cap.jpg`, `wall_face.jpg`, `path_dirt.jpg`, `cliff_wall.jpg`, `water.jpg`, `dungeon_pit.jpg`) + `62` animations (4-way Hero walk/push/breathing-idle/attack/hurt/shield/lift + `hero-defeat`, `slime-idle`, Boss Golem 7 clips, `bat-flap`, Elder idle/talk, `water-shoreline`, `waterfall-loop`, Boar 4 clips, Goblin 3 clips, Mushroom 3 clips, Skeleton 3 clips, and Boss Crimson Knight 6 clips).
- **Payload Savings:** `13.95 MB` packed vs. `190.22 MB` raw (`92.7%` reduction). Optional `--tiled` flag emits `diorama-tileset.tsx`.

| Category | Catalog Entries | Contents & Current Readiness |
|---|---:|---|
| `tiles` | 10 (+1 anim) | `8` certified seamless `TileSprite` JPEGs (`floor`, `floor_grass`, `wall_cap`, `wall_face`, `tile_path_dirt`, `tile_cliff_wall`, `tile_water`, `tile_dungeon_pit`) + `autotile_path_9slice`, `autotile_cliff_9slice` + 3-frame `water_shoreline` anim sheet |
| `buildings` | 19 | Cottages, blue/orange houses, market stall, well, bench, fence, small/medium/large castles, towers, stone pillars, supply crates |
| `nature` | 23 | Diorama trees (standard, large, autumn, snow), bush, rocks, stump, wildflowers, plants, wooden signs, ruins, wooden bridge |
| `props` | 26 | Modular walls/pillars/doors (including locked key door, ornate boss door, cracked bombable wall, L-corner & T-junction connectors), pushable crate, pressure plates, chests, portal, wall torch/banner, royal rug, grate, barrel, lantern, dungeon & cliff stairs, crystal switch, floor spikes |
| `characters` | 9 (+9 clips, +5 anims) | Elder NPC (`elder-idle` / `elder-talk`) + 8 hero combat sheets (`20` directional attack/hurt regions) + `9` walk/push/idle clip sheets + Hero 2f breathing idle, live 4-way shield block, live 4-way lift/carry/throw, and 3f defeat |
| `enemies` | 10 (+10 anims) | Slime 3f loop (`slime_1..3`), Cave Bat 4f `bat-flap`, Boss Golem 4-state sheets, plus all 5 graduated P2.1 archetypes: Boar 4f, Goblin 4f, Mushroom 4f, Skeleton 4f, and Boss Crimson Knight 2×4f (`idle`/`walk`/`guard`/`windup`/`cleave`/`hurt`) |
| `enemies_static_ref` | 0 | All 5 reference archetypes graduated to animated playable enemies in `enemies` (`Wilds` & `Crypt` showcase rooms) |
| `items` | 38 | Keys, gems, coins, potions, weapons, shields, bows, bombs, scrolls, quest pickups |
| `ui` | 28 | Full/half/empty hearts, HUD frames, slots, badges, meters |
| `vfx` | 22 (+1 anim) | Sword slash arcs, hit stars, dust puffs, magic sparkles, explosions + 3-frame `waterfall-loop` |
| **Total** | **185 assets + 9 clip + 17 anim sheets** | **211 unique native files -> 297 packed MultiAtlas frames + 8 TileSprites (62 animations)** |

### Seamless Tile Continuity Baseline

Measured by [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) and gated by [`Tools/kit-tests/native_art.py`](Tools/kit-tests/native_art.py) (`SEAMLESS_CERTIFIED_MAX_MAE = 18.0` across RGB `0..255` wrap edges, respecting `seamlessAxis`: `both` | `horizontal` | `vertical`). All 8 base, overworld & dungeon tiles passed 3×3 / 3×1 visual wrap inspection and are certified:

| Tile ID | Source File | `seamlessAxis` | `seamlessCertified` | H_MAE | V_MAE | H_RMSE | V_RMSE | Notes |
|---|---|---|---|---:|---:|---:|---:|---|
| `floor` | [`Floor_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Floor_Diorama_v6.jpg) | `both` | `true` | 6.126 | 8.650 | 7.468 | 10.327 | 3×3 travertine grid visually seamless |
| `floor_grass` | [`Floor_Overworld_Grass.jpg`](Assets/NLI_Prototype_Kit/Sprites/Floor_Overworld_Grass.jpg) | `both` | `true` | 5.828 | 6.117 | 7.971 | 8.520 | 3×3 meadow grass visually seamless |
| `wall_cap` | [`Wall_Cap_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Wall_Cap_Diorama_v6.jpg) | `both` | `true` | 6.769 | 8.821 | 8.235 | 10.241 | 3×3 slate wall cap visually seamless |
| `wall_face` | [`Wall_Face_Diorama_v6.jpg`](Assets/NLI_Prototype_Kit/Sprites/Wall_Face_Diorama_v6.jpg) | `horizontal` | `true` | 6.434 | 66.734 | 9.094 | 68.050 | 3×1 horizontal wrap seamless (top molding + base trim) |
| `tile_path_dirt` | [`Tile_Overworld_DirtPath.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Overworld_DirtPath.jpg) | `both` | `true` | 4.906 | 6.592 | 6.623 | 9.563 | 3×3 dirt & rounded cobble path visually seamless |
| `tile_cliff_wall` | [`Tile_Overworld_Cliff_Wall.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Overworld_Cliff_Wall.jpg) | `horizontal` | `true` | 6.740 | 35.546 | 9.281 | 47.767 | 3×1 horizontal wrap seamless (grass rim + cliff strata) |
| `tile_water` | [`Tile_Overworld_Water.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Overworld_Water.jpg) | `both` | `true` | 4.652 | 7.526 | 6.227 | 9.125 | 3×3 sunlit turquoise water caustics visually seamless |
| `tile_dungeon_pit` | [`Tile_Dungeon_Abyss_Pit.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Dungeon_Abyss_Pit.jpg) | `both` | `true` | 1.249 | 1.309 | 1.656 | 1.748 | 3×3 abyssal dungeon chasm visually seamless |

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
- [x] **Modular Dungeon Tile Extensions:** Seamless certified abyssal pit tile (`Tile_Dungeon_Abyss_Pit.jpg`), cracked bombable secret wall (`Prop_Dungeon_Cracked_Wall.png`), locked key door (`Prop_Dungeon_Door_Locked.png`), ornate boss door (`Prop_Dungeon_Door_Boss.png`), and modular L-corner / T-junction wall connectors (`Prop_Dungeon_Wall_Corner_L.png`, `Prop_Dungeon_Wall_TJunction.png`) wired live across dungeon rooms.

### P1 — Animated Core Actors

Goal: replace single-frame stand-ins in [`Prototypes/PhaserDungeon/`](Prototypes/PhaserDungeon/README.md) with calibrated multi-frame animations matching Hero fidelity.

- [x] **Boss Golem (`boss_golem`) 4-State Sheets:** Idle breathing & heavy stomp walk (`Boss_Golem_Idle_4f.png` -> `boss-golem-idle`, `boss-golem-walk`), windup telegraph + ground slam (`Boss_Golem_Attack_4f.png` -> `boss-golem-windup`, `boss-golem-slam`, `boss-golem-attack`), and hurt/crumble defeat (`Boss_Golem_Hurt_3f.png` -> `boss-golem-hurt`, `boss-golem-crumble`) at `2×2` footprint (`116px`), wired live into Overworld Boss AI.
- [x] **Cave Bat (`enemy_bat`) Animated Sheet:** 4-frame wing-flap flying loop (`Enemy_Bat_Flap_4f.png` -> `bat-flap`, `10 fps`, `1×1` footprint, `48px`), wired live into Puzzle/Dungeon bats.
- [x] **Elder NPC (`npc_elder`) Idle & Talk Sheet:** 2-frame calm breathing idle + 2-frame friendly talking/staff gesture (`NPC_Elder_Anim_4f.png` -> `elder-idle`, `elder-talk`, `58px`), wired live to Hall dialog state.
- [x] **Hero Missing Action Clips (4 Directions):**
  - [x] 2-frame calm breathing idle (`Hero_Idle_Breathe_Four.png` paired into `hero-idle-{east,south,west,north}` at `2 fps`).
  - [x] Shield raise / block pose (`Hero_Shield_Four.png` -> `hero-shield-{east,south,west,north}`).
  - [x] Lift / carry overhead stance (`Hero_Lift_Four.png` -> `hero-lift-{east,south,west,north}`).
  - [x] Defeat / collapse sequence (`Hero_Defeat_3f.png` -> `hero-defeat`, wired live when `hp <= 0`).

### P2 — Enemy Archetype Animations & Biomes

Goal: graduate all `enemies_static_ref` prototypes into playable animated enemies and expand environment variety beyond the starter village/dungeon.

- [x] **Animate 5 Static Enemy References (`enemies_static_ref` → `enemies`):**
  - [x] `Boar` ([`Enemy_Boar_Anim_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Enemy_Boar_Anim_4f.png), `74px`): trot loop (`boar-trot`), snort charge telegraph (`boar-charge`), tusk strike (`boar-strike`), hurt (`boar-hurt`) — live `boar_charge` AI in `Wilds`.
  - [x] `Goblin` ([`Enemy_Goblin_Anim_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Enemy_Goblin_Anim_4f.png), `62px`): patrol walk (`goblin-walk`), hand-axe slash (`goblin-attack`), stagger (`goblin-hurt`) — live `goblin_patrol` AI in `Wilds`.
  - [x] `Mushroom` ([`Enemy_Mushroom_Anim_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Enemy_Mushroom_Anim_4f.png), `54px`): bouncy hop loop (`mushroom-hop`), spore-cloud puff attack (`mushroom-puff`), hurt (`mushroom-hurt`) — live `mushroom_hopper` AI in `Wilds`.
  - [x] `Skeleton` ([`Enemy_Skeleton_Anim_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Enemy_Skeleton_Anim_4f.png), `64px`): rattle march (`skeleton-walk`), blade slash (`skeleton-slash`), kneeling collapse (`skeleton-collapse`) — live `skeleton_guard` AI in `Crypt`.
  - [x] `Crimson Knight` ([`Boss_Crimson_Knight_Idle_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Boss_Crimson_Knight_Idle_4f.png) + [`Boss_Crimson_Knight_Attack_4f.png`](Assets/NLI_Prototype_Kit/Sprites/Boss_Crimson_Knight_Attack_4f.png), `128px`, `2×2` Boss): armored idle/stride, frontal shield guard (`crimson-knight-guard`), phase telegraph (`crimson-knight-windup`), heavy sweeping cleave (`crimson-knight-cleave`), hurt/kneel (`crimson-knight-hurt`) — live `crimson_knight_boss` AI in `Crypt`.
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

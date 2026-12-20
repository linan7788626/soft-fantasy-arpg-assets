# *Link's Awakening* Toy-Diorama Art Production Roadmap

Production plan, curated inventory baseline, locked visual specification, and automated Art QA gates for evolving this repository into a cohesive *Link's Awakening* (Switch)–inspired toy-diorama ARPG asset pack—built Phaser-first on `sprite-catalog.json`, `world-spec.json`, and `sim.js`, then packaged for multi-engine publication ([`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md)).

Canonical domain terms (`Room`, `Run`, `Dungeon Simulation`, `Presentation Adapter`, `Player Intent`, `Room Mechanism`, `World Spec`, `Sprite Calibration Catalog`, `Compiled Wall Geometry`, `Kit Asset Descriptor`) follow [`GLOSSARY.md`](GLOSSARY.md).

---

## 1. Current Packed & QA-Verified Inventory

Generated from [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) into [`sprite-catalog.json`](Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) via [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) (`npm run build:catalog`), then packed into WebGL textures via [`Tools/export_phaser_pack.py`](Tools/export_phaser_pack.py) (`npm run build:phaser`).

- **Unique Native Files:** `268` (`104` `prototype_kit` assets + `116` byte-deduplicated `curated_legacy` assets from [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](Assets/NLI_SoftFantasy_ARPG/Sprites/) + `9` hero directional clip sheets + `39` animated terrain/actor/VFX sheets; `31` cross-pack byte-identical legacy duplicates excluded via SHA-256).
- **Phaser 4 (`4.3.0`) MultiAtlas & WebP SDK Export (Python Pillow `LANCZOS`):** `406` packed frames across `3` `2048×2048` atlas pages (`54 + 124 + 228`) + `15` certified seamless `TileSprite` textures + `104` animations (4-way Hero walk/push/breathing-idle/attack/hurt/shield/lift + `hero-defeat`, `slime-idle`, Boss Golem 7 clips, `bat-flap`, Town NPC cast idle/talk for Elder, Shopkeeper, Blacksmith, Villager & Town Guard + **4-way directional wandering walks** for Villager, Town Guard, Shopkeeper & Blacksmith, `water-shoreline`, `beach-wet-shore`, `waterfall-loop`, 4-way directional Boar/Goblin/Skeleton/Crimson Knight, Mushroom 3 clips, and 5 animated VFX flipbooks: `vfx-slash-arc`, `vfx-bomb-explosion`, `vfx-bush-leaves`, `vfx-water-splash`, `vfx-pickup-sparkle`).
- **Payload Savings:** `18.57 MB` lossless PNG showcase (`91.8%` saved) and **`5.37 MB` WebP consumer SDK (`dist/phaser/`, `97.6%` saved)** vs. `226.91 MB` raw kit. Tiled `.tsx`/`.tmj` bundle (`104` extruded terrain tiles with **2 native Tiled `<wangsets>`** across 6 certified 4×4 Wang corner pairs, `191` object defs, `sample-overworld.tmj` `20×14`, `sample-dungeon.tmj` `16×12`, `sample-interior.tmj` `12×8`, `sample-forge.tmj` `12×8`, `sample-inn.tmj` `12×8` with `Props`/`Entities`/`Triggers` layers, waypoint patrols & evening lighting properties) and `@nli/diorama-phaser-sdk` consumer package (`package.json`, `README.md`, `diorama-phaser.js`, `wall-baker.js`, `hud-kit.js`, `tiled-loader.js`, `fx-kit.js`, `starter-scene-example.js`, `diorama-phaser.d.ts`) exported automatically on every `npm run build:phaser` (with opt-in `npm run sync:pyquest` sync).

| Category | Catalog Entries | Contents & Current Readiness |
|---|---:|---|
| `tiles` | 23 (+2 anims) | `15` certified seamless `TileSprite` textures (`floor`, `floor_grass`, `wall_cap`, `wall_face`, `tile_path_dirt`, `tile_cliff_wall`, `tile_water`, `tile_dungeon_pit`, `tile_beach_sand`, `tile_forest_moss`, `tile_mountain_slate`, `tile_interior_wood`, `tile_interior_wall_face`, `tile_interior_wall_cap`, `tile_interior_stone`) + `autotile_path_9slice`, `autotile_cliff_9slice` + **`6` certified `4×4` Wang corner autotile sheets** (`Grass↔Dirt`, `Grass↔Water`, `Sand↔Water`, `Grass↔Sand`, `Grass↔Moss`, `Floor↔AbyssPit`, `MAE = 0.000`) + 3f `water_shoreline` & `beach_wet_shore` anim sheets |
| `buildings` | 21 | Cottages, blue/orange houses, market stall, well, bench, fence, small/medium/large castles, towers, stone pillars, supply crates, mossy forest shrine, mountain mine cave arch |
| `nature` | 27 | Diorama trees (standard, large, autumn, snow, palm), bush, rocks, stump, wildflowers, plants, wooden signs, ruins, wooden bridge, coastal driftwood & shells, forest hollow log, bioluminescent mushrooms |
| `props` | 42 | Modular walls/pillars/doors (locked key door, ornate boss door, cracked bombable wall, L-corner & T-junction connectors), pushable crate, pressure plates, chests, portal, wall torch/banner, royal rug, grate, barrel, lantern, dungeon & cliff stairs, crystal switch, floor spikes, mountain mine cart, cottage interior props (hearth, bookshelf, shop counter, patchwork bed, dining table set, welcome doormat), Blacksmith Forge props (smelting forge furnace, anvil, weapon rack, kitchen cooking stove, potted plant), plus Village Inn/Tavern props (tavern bar, banquet feast table, cider cask rack, candle chandelier) |
| `characters` | 9 (+9 clips, +17 anims) | Town NPC animated cast (`elder-idle/talk`, `shopkeeper-idle/talk/walk-side/walk-north/walk-south`, `blacksmith-idle/talk/walk-side/walk-north/walk-south`, `villager-idle/talk/walk-side/walk-north/walk-south`, `guard-idle/talk/walk-side/walk-north/walk-south`) + 8 hero combat sheets (`20` directional attack/hurt regions) + `9` walk/push/idle clip sheets + Hero 2f breathing idle, live 4-way shield block, live 4-way lift/carry/throw, and 3f defeat |
| `enemies` | 10 (+14 anims) | Slime 3f loop (`slime_1..3`), Cave Bat 4f `bat-flap`, Boss Golem 4-state sheets, Mushroom 4f, plus **4-way directional** (East/West + North/South) animated sheets for Boar, Goblin, Skeleton, and Boss Crimson Knight |
| `enemies_static_ref` | 0 | All 5 reference archetypes graduated to animated playable enemies in `enemies` |
| `items` | 38 | Keys, gems, coins, potions, weapons, shields, bows, bombs, scrolls, quest pickups (wired live into painted HUD & Subscreen) |
| `ui` | 28 | Full/half/empty hearts, painted `NineSlice` parchment/stone/map frames, boss health & charge bars, slots, badges (wired live into `sdk/hud-kit.js`) |
| `vfx` | 22 (+6 anims) | Static VFX + `waterfall-loop` + 5 multi-frame flipbook strips (`vfx-slash-arc`, `vfx-bomb-explosion`, `vfx-bush-leaves`, `vfx-water-splash`, `vfx-pickup-sparkle`) |
| **Total** | **220 assets + 9 clip + 39 anim sheets** | **268 unique native files -> 406 packed MultiAtlas frames + 15 TileSprites + 104 Tiled terrain tiles (104 animations)** |

### Seamless Tile Continuity Baseline

Measured by [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) and gated by [`Tools/kit-tests/native_art.py`](Tools/kit-tests/native_art.py) (`SEAMLESS_CERTIFIED_MAX_MAE = 18.0` across RGB `0..255` wrap edges, respecting `seamlessAxis`: `both` | `horizontal` | `vertical`). All 15 base, overworld, dungeon, biome, cottage & forge interior tiles passed visual wrap inspection and are certified:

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
| `tile_beach_sand` | [`Tile_Beach_Sand.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Beach_Sand.jpg) | `both` | `true` | 3.737 | 4.489 | 4.785 | 5.927 | 3×3 warm golden-ivory coastal sand ripples visually seamless |
| `tile_forest_moss` | [`Tile_Forest_MossFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Forest_MossFloor.jpg) | `both` | `true` | 1.177 | 1.326 | 1.572 | 1.772 | 3×3 emerald woodland moss & clover floor visually seamless |
| `tile_mountain_slate` | [`Tile_Mountain_SlateFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Mountain_SlateFloor.jpg) | `both` | `true` | 7.844 | 8.235 | 11.523 | 11.346 | 3×3 frost-dusted alpine slate bedrock visually seamless |
| `tile_interior_wood` | [`Tile_Interior_WoodFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Interior_WoodFloor.jpg) | `both` | `true` | 5.165 | 6.968 | 6.691 | 8.702 | 3×3 warm honey-oak cottage floorboards visually seamless |
| `tile_interior_wall_face` | [`Tile_Interior_Wall_Face.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Interior_Wall_Face.jpg) | `horizontal` | `true` | 7.205 | 45.078 | 9.140 | 48.876 | 3×1 horizontal wrap seamless (oak crown, plaster bays & baseboard) |
| `tile_interior_wall_cap` | [`Tile_Interior_Wall_Cap.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Interior_Wall_Cap.jpg) | `both` | `true` | 3.848 | 7.515 | 5.030 | 9.444 | 3×3 dark walnut cutaway timber wall cap visually seamless |
| `tile_interior_stone` | [`Tile_Interior_StoneFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Interior_StoneFloor.jpg) | `both` | `true` | 5.104 | 6.984 | 6.612 | 8.907 | 3×3 warm sandstone/terracotta forge workshop floor visually seamless |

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
- [x] **Coastal / Beach Biome:** Certified seamless sand tile ([`Tile_Beach_Sand.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Beach_Sand.jpg)), 3f animated wet shoreline cove ([`Autotile_Beach_WetShore_3f.png`](Assets/NLI_Prototype_Kit/Sprites/Autotile_Beach_WetShore_3f.png) -> `beach-wet-shore`), coconut palm tree ([`Prop_Palm_Tree.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Palm_Tree.png)), driftwood & seashells ([`Prop_Beach_Driftwood_Shells.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Beach_Driftwood_Shells.png)) — live in playable `Beach` room.
- [x] **Deep Forest Biome:** Certified seamless moss floor ([`Tile_Forest_MossFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Forest_MossFloor.jpg)), hollow mossy log tunnel ([`Prop_Forest_Hollow_Log.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Hollow_Log.png)), bioluminescent fairy mushrooms ([`Prop_Forest_Glow_Mushrooms.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Glow_Mushrooms.png)), and ancient stone shrine ([`Prop_Forest_Stone_Shrine.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Forest_Stone_Shrine.png)) — live in playable `Forest` room.
- [x] **Mountain / Crag Biome:** Certified seamless alpine slate floor ([`Tile_Mountain_SlateFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Mountain_SlateFloor.jpg)), mountain mine cave entrance arch ([`Prop_Mountain_Cave_Arch.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Mountain_Cave_Arch.png)), and crystal-loaded mine cart ([`Prop_Mountain_MineCart.png`](Assets/NLI_Prototype_Kit/Sprites/Prop_Mountain_MineCart.png)) paired with `nature_tree_snow` & `tile_cliff_wall` — live in playable `Crag` room.
- [x] **4-Way Directional Enemies & Multi-Frame VFX Flipbooks:** North/South directional sheets for Boar, Goblin, Skeleton, and Boss Crimson Knight + 5 multi-frame VFX flipbooks (`vfx-slash-arc`, `vfx-bomb-explosion`, `vfx-bush-leaves`, `vfx-water-splash`, `vfx-pickup-sparkle`).
- [x] **Phaser 4 Consumer SDK & Miniature FX Kit (Track A — Ready for `pyquest`):**
  - [x] Pure-ESM Tiled Object-Layer Spawner & All-in-One Room Builder ([`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js)) with `Props`/`Entities`/`Triggers` layers in `sample-overworld.tmj` & `sample-dungeon.tmj`.
  - [x] Switch *Link's Awakening* Miniature Tilt-Shift + Vignette + Batched WebGL `PointLight` Rig ([`sdk/fx-kit.js`](Prototypes/PhaserDungeon/sdk/fx-kit.js)), wired live into the Phaser 4 showcase with `#fx-btn` toggle (`✨ 微缩景深`).
  - [x] Installable & syncable `dist/phaser/` consumer package (`@nli/diorama-phaser-sdk` `package.json`, `README.md`, [`sdk/starter-scene-example.js`](Prototypes/PhaserDungeon/sdk/starter-scene-example.js), extended TypeScript definitions, and opt-in `npm run sync:pyquest` / `--sync-to`).

### P2.3 — Walkable Building Interiors & Town NPCs *(Completed)*

Goal: deliver cozy *Link's Awakening*–style enterable interiors and town life sprites for `pyquest` (prioritized ahead of P3 multi-engine exports).

- [x] **Cozy Building Interior Tiles & Walls:** Certified seamless warm honey-oak floor (`Tile_Interior_WoodFloor.jpg`), horizontal-seamless plaster & half-timber interior wall elevation (`Tile_Interior_Wall_Face.jpg`), cutaway dark walnut wall cap (`Tile_Interior_Wall_Cap.jpg`), plus 6 cozy interior props (`Prop_Interior_Hearth.png`, `Prop_Interior_Bookshelf.png`, `Prop_Interior_ShopCounter.png`, `Prop_Interior_Bed.png`, `Prop_Interior_TableSet.png`, `Prop_Interior_Doormat.png`).
- [x] **Town NPC Animated Cast:** Shopkeeper (`NPC_Shopkeeper_Anim_4f.png` -> `shopkeeper-idle/talk`), Blacksmith (`NPC_Blacksmith_Anim_4f.png` -> `blacksmith-idle/talk`), and Villager (`NPC_Villager_Anim_4f.png` -> `villager-idle/talk`) calibrated to `65–68px` world height alongside Elder & Hero, with full multi-NPC dialog & shop support in `sim.js`, `strings.js`, `game.js`, and `sdk/tiled-loader.js`.
- [x] **Playable Interior Showcase Room & Tiled Interior Map (`sample-interior.tmj`):** Enterable cottage/shop interior (`interior`, 13th room) linked directly from `Overworld`'s cottage front doormat, dynamically baking timber/plaster walls and glowing hearth `PointLight`s, plus turnkey `sample-interior.tmj` (`12×8`, 92 wood floor cells, map-level `wallFaceTile`/`wallCapTile` auto-resolution in `buildDioramaTiledRoom()`).

### P2.4 — Wandering 4-Direction Town NPCs & Blacksmith Forge / Inn Interiors *(Completed)*

Goal: bring town life and enterable workshops alive with 4-way patrolling NPCs, Blacksmith Forge services, and reusable Tiled wander AI for `pyquest`.

- [x] **4-Way Wandering Town NPC Cast:** Added 4-direction walk cycles for Villager (`NPC_Villager_Walk_Side_4f.png`, `NPC_Villager_Walk_NS_4f.png` -> `villager-walk-side/south/north`) and new Town Guard (`NPC_TownGuard_Anim_4f.png`, `NPC_TownGuard_Walk_Side_4f.png`, `NPC_TownGuard_Walk_NS_4f.png` -> `guard-idle/talk/walk-side/south/north`), height-calibrated (`65–70.5px`, `<= 2.03px` idle-vs-walk drift).
- [x] **Blacksmith Forge & Inn/Kitchen Interior Props & Stone Floor:** Certified seamless workshop hearthstone floor (`Tile_Interior_StoneFloor.jpg`) plus 5 interior props (`Prop_Interior_ForgeFurnace.png`, `Prop_Interior_Anvil.png`, `Prop_Interior_WeaponRack.png`, `Prop_Interior_KitchenStove.png`, `Prop_Interior_PottedPlant.png`) with automatic warm `'campfire'` `PointLight` inference on furnaces & stoves in `sdk/fx-kit.js`.
- [x] **14th Playable Room (`forge`), Deterministic Patrol AI & `sample-forge.tmj`:** Enterable Blacksmith Forge linked from `Overworld`'s blue house doormat (hosting `master_blacksmith` full-HP repair + forged ammo bundle services and patrolling `forge_guard`), wandering NPCs in `interior` and `tiled_overworld`, reusable `updateTiledNpcWander()` in [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js), and `sample-forge.tmj` (`12×8`, `92` stone floor cells, NW coal-alcove cutout).

### P2.5 — Village Inn / Tavern Interior, 4-Way Shopkeeper & Blacksmith Walks & Evening Lighting *(Completed)*

Goal: complete 4-way wandering motion across the entire playable Town NPC cast and add a cozy dusk/night lighting system for atmospheric interiors and overworlds.

- [x] **Complete 4-Way Town NPC Cast:** Added 4-direction walk cycles for Shopkeeper (`NPC_Shopkeeper_Walk_Side_4f.png`, `NPC_Shopkeeper_Walk_NS_4f.png` -> `shopkeeper-walk-side/south/north`) and Blacksmith (`NPC_Blacksmith_Walk_Side_4f.png`, `NPC_Blacksmith_Walk_NS_4f.png` -> `blacksmith-walk-side/south/north`), height-calibrated (`67.0–68.2px`, `< 1px` frame-0 drift) and wired into `ACTOR_PRESETS` in [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js).
- [x] **Village Inn / Tavern Interior Props:** Delivered 4 tavern props (`Prop_Interior_TavernBar.png`, `Prop_Interior_BanquetTable.png`, `Prop_Interior_CaskRack.png`, `Prop_Interior_Chandelier.png`), with automatic `'lantern'` `PointLight` inference on candle chandeliers.
- [x] **Day / Evening / Night Ambient Lighting SDK & 15th Playable Room (`inn`):** Added `TIME_OF_DAY_PRESETS`, `createDioramaAmbientOverlay()`, and `pointLightRig.setIntensityMultiplier()` in [`sdk/fx-kit.js`](Prototypes/PhaserDungeon/sdk/fx-kit.js), wired live `#time-btn` day/evening/night cycling in the showcase, added enterable 15th room `"inn"` (`暮光旅店 Inn`, default `'evening'` ambience, Innkeeper stew & ration services, patrolling Shopkeeper & Blacksmith) linked from `tiled_overworld`, and exported `sample-inn.tmj` (`12×8`, `92` wood floor cells, NE cellar cutout, `ambientPreset: 'evening'`).

### P2.6 — Tiled Wang Corner Autotiles & Organic Terrain Transitions *(Completed)*

Goal: eliminate hard `64×64` square terrain borders in Tiled maps and `pyquest` with certified painterly Wang corner autotiles, native Tiled 1.10/1.11 `<wangsets>`, and runtime walkability/autotile helpers.

- [x] **6 Certified `4×4` (`1024×1024`) Toy-Diorama Wang Corner Sheets ([`Tools/build_wang_autotiles.py`](Tools/build_wang_autotiles.py)):** Synthesized strictly periodic (`H_MAE = 0.000, V_MAE = 0.000`) painterly transition sheets for `Grass↔Dirt Path`, `Grass↔Water`, `Beach Sand↔Water`, `Grass↔Beach Sand`, `Grass↔Forest Moss`, and `Dungeon Stone↔Abyss Pit` (registered with `role: "autotile_sheet"`, SHA-256 provenance in [`p2-6-wang-autotiles.json`](Assets/NLI_Prototype_Kit/Documentation/p2-6-wang-autotiles.json), and automated `<= 2.0` MAE QA gates in `build_kit_catalog.py` & `native_art.py`).
- [x] **Native Tiled `<wangsets>` Terrain Export (`104` Extruded Tiles):** Extended `diorama-terrain.png` (`544×884`, backwards-compatible GIDs `1..20` preserved + `84` transition tiles at `21..104`) and `diorama-terrain.tsx` + embedded `.tmj` tilesets with two Tiled corner Wang sets: `Overworld Terrains` (`5` colors, `75` `wangtiles`) and `Dungeon Terrains` (`2` colors, `16` `wangtiles`), keeping `dist/phaser/diorama-atlas-*.webp` at `5.37 MB` (`0` sprite-atlas bloat).
- [x] **Upgraded Sample Maps, Pack Inspector Previews & SDK Helpers:** Rebuilt `sample-overworld.tmj` (curved village roads, NW woodland moss glades, SW meadow pond, golden lakeside beach cove) and `sample-dungeon.tmj` (3D beveled stone chasm brink) via deterministic corner-vertex Wang solving; added `extractTiledTerrainGrid()` & `autoTileWangCornerGrid()` to [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js) and [`sdk/diorama-phaser.d.ts`](Prototypes/PhaserDungeon/sdk/diorama-phaser.d.ts), plus live `WANG 16T` 4×4 previews in Pack Inspector.

### P3 — Multi-Engine Release & Store Publication *(Deferred — Phaser 4 First)*

Goal: optional future multi-engine export once the Phaser 4 pack & `pyquest` content slices are complete (`ADR-0003`; Godot 4 & Unity currently deferred per project priority).

- [ ] **Unified Release Package (`Assets/NLI_Diorama_ARPG/`):** Consolidate curated legacy + kit sprites, certified autotiles, animated actor sheets, `sprite-catalog.json`, and Unity `.meta` pairs without breaking base-pack GUID provenance.
- [x] **Tiled Integration (`.tsx` + `.tmj` + Runtime JS Wall Baker + Entity Spawner):** Automatic export of extruded `diorama-terrain.png`/`.tsx`, `diorama-objects.tsx` with collision boxes, and embedded-tileset `sample-overworld.tmj` (`20×14`) + `sample-dungeon.tmj` (`16×12`), paired with pure-JS [`sdk/wall-baker.js`](Prototypes/PhaserDungeon/sdk/wall-baker.js), [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js) & scrolling Phaser 4 camera rooms.
- [ ] **Unity Release (`.unitypackage`):** *(Deferred)* Generate sliced multi-sprite `.meta` animations, Animator Controllers, `TilePalette` assets, 2D colliders, and sample scenes tested in Unity Editor.
- [ ] **Godot 4 Release (`Prototypes/GodotImport/` Upgrade):** *(Deferred)* Unfreeze [`Prototypes/GodotImport/`](Prototypes/GodotImport/README.md) and generate Godot 4 `TileSet` + `SpriteFrames` `.tres` resources directly from `sprite-catalog.json` and `world-spec.json`; evaluate retiring or upgrading [`Prototypes/DungeonWalk/`](Prototypes/DungeonWalk/index.html).
- [x] **Storefront Collateral:** Refreshed [`overview.png`](overview.png) via deterministic [`Tools/build_overview_banner.py`](Tools/build_overview_banner.py) (`npm run build:overview`), updated bilingual EN/ZH quick-start guides ([`README.md`](README.md), [`README_START_HERE.md`](README_START_HERE.md)), and consolidated [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md) alongside offline preview browsers (`preview.html`, `Asset_Catalog.html`).

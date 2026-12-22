# *Link's Awakening* Toy-Diorama Art Production Roadmap

Production plan, curated inventory baseline, locked visual specification, and automated Art QA gates for evolving this repository into a cohesive *Link's Awakening* (Switch)–inspired toy-diorama ARPG asset pack—built Phaser-first on `sprite-catalog.json`, `world-spec.json`, and `sim.js`, then packaged for multi-engine publication ([`ADR-0003`](docs/adr/0003-asset-pack-and-phaser-first-focus.md)).

Canonical domain terms (`Room`, `Run`, `Dungeon Simulation`, `Presentation Adapter`, `Player Intent`, `Room Mechanism`, `World Spec`, `Sprite Calibration Catalog`, `Compiled Wall Geometry`, `Kit Asset Descriptor`) follow [`GLOSSARY.md`](GLOSSARY.md).

---

## 1. Current Packed & QA-Verified Inventory

Generated from [`kit-assets.json`](Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) into [`sprite-catalog.json`](Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json) via [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) (`npm run build:catalog`), then packed into WebGL textures via [`Tools/export_phaser_pack.py`](Tools/export_phaser_pack.py) (`npm run build:phaser`).

- **Unique Native Files:** `349` (`233` active files in `Assets/NLI_Prototype_Kit/Sprites/` = `160` kit assets + `9` hero directional clip sheets + `64` animated terrain/living-world/actor/boss/prop/VFX sheets, plus `116` deduplicated `curated_legacy` sprites in [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](Assets/NLI_SoftFantasy_ARPG/Sprites/); all `108` excluded/duplicate legacy sprites, `9` early draft kit sprites, pre-production `Samples/`, and retired legacy prototypes have been pruned from disk).
- **Phaser 4 (`4.3.0`) MultiAtlas & WebP SDK Export (Python Pillow `LANCZOS`):** `533` packed frames across `4` `2048×2048` atlas pages (`116 + 214 + 53 + 150`; `8` graduated `static_enemy_ref` actor stand-ins excluded from runtime packing) + `21` certified seamless `TileSprite` textures + `157` animations (including dedicated **Segmented Moldorm Serpent** 5th biome boss 6 clips `serpent-head-idle/windup/lunge/hurt`, `serpent-body-pulse`, `serpent-tail-glow`, **4f flickering dungeon wall torch** `dungeon-torch-flicker`, **Astral Archmage** 4th caster boss 6 clips, plus all 4-way Hero/NPC/Enemy/Boss/Living-World/VFX animations).
- **Payload Savings, Zero-Duplication Core/Full Tiering & Opt-In Foley/Stings Audio (`v1.5.0-curated-diorama-pack`):** `23.71 MB` lossless PNG showcase (`91.0%` saved), **`5.75 MB` Full WebP consumer SDK (`dist/phaser/diorama-pack.json`, `97.8%` saved)**, **`2.91 MB` Core WebP fast-boot tier (`dist/phaser/diorama-core-pack.json`, `330` frames sharing the leading `2` WebP atlas pages with zero file duplication + `7` Core tiles + `79` Core anims)** vs. `264.51 MB` raw kit, plus an opt-in **`127.6 KB` Opus-in-OGG foley & musical stings audio sub-pack** (`16` physical-modeled SFX one-shots + `4` Zelda-style musical stings + `4` seamless `3.0s` biome ambient loops in `dist/phaser/audio/`). Tiled `.tiled-project`/`.tsx`/`.tmj` bundle (`221` extruded terrain tiles with **3 native Tiled `<wangsets>`** across `14` certified 4×4 Wang corner pairs, `225` object defs, turnkey `diorama.tiled-project`, `7` `.tmj` sample maps; GIDs `1..191` 100% backwards-compatible) and `@nli/diorama-phaser-sdk` consumer package exported automatically on every `npm run build:phaser`.

| Category | Catalog Entries | Contents & Current Readiness |
|---|---:|---|
| `tiles` | 37 (+2 anims) | `21` certified seamless `TileSprite` textures (`floor`, `floor_grass`, `wall_cap`, `wall_face`, `tile_path_dirt`, `tile_cliff_wall`, `tile_water`, `tile_dungeon_pit`, `tile_beach_sand`, `tile_forest_moss`, `tile_mountain_slate`, `tile_interior_wood`, `tile_interior_wall_face`, `tile_interior_wall_cap`, `tile_interior_stone`, `tile_sanctum_marble`, `tile_sanctum_wall_face`, `tile_frost_snow`, `tile_astral_obsidian`, `tile_cobble_plaza`, `tile_volcanic_basalt`) + `autotile_path_9slice`, `autotile_cliff_9slice` + **`14` certified `4×4` Wang corner autotile sheets** (`Grass↔Dirt`, `Grass↔Water`, `Sand↔Water`, `Grass↔Sand`, `Grass↔Moss`, `Floor↔AbyssPit`, `Grass↔MountainSlate`, `Dirt↔MountainSlate`, `Floor↔SanctumMarble`, `InteriorWood↔InteriorStone`, `MountainSlate↔FrostSnow`, `Floor↔AstralObsidian`, `Grass↔CobblePlaza`, `Floor↔VolcanicBasalt`, `MAE = 0.000`) + 3f `water_shoreline` & `beach_wet_shore` anim sheets |
| `buildings` | 21 | Cottages, blue/orange houses, market stall, well, bench, fence, small/medium/large castles, towers, stone pillars, supply crates, mossy forest shrine, mountain mine cave arch |
| `nature` | 27 (+2 anims) | Diorama trees (standard, large, autumn, snow, palm), **3f wind-swaying tree & meadow wildflowers** (`tree-wind-sway`, `flowers-wind-sway`), bush, rocks, stump, wildflowers, plants, wooden signs, ruins, wooden bridge, coastal driftwood & shells, forest hollow log, bioluminescent mushrooms |
| `props` | 59 (+4 anims) | Modular walls/pillars/doors, pushable crate, pressure plates, chests (+ **3f `chest-open-seq` opening animation**), portal, wall torch (+ **4f `dungeon-torch-flicker` flickering sconce animation**), banner, royal rug, grate, barrel, lantern, dungeon & cliff stairs, **modular multi-tier cliff/ledge/bridge kit**, **classic Zelda dungeon gadgets & rails**, crystal switch, floor spikes, mountain mine cart, cottage/forge/inn/sanctum interior props, **crackling hearth flame & chimney smoke (`hearth-flame-flicker`, `chimney-smoke-puff`)**, interactive unlit/lit dungeon braziers (`brazier-flame`) |
| `characters` | 9 (+9 clips, +25 anims) | Complete 5-NPC Town animated cast (`elder`, `shopkeeper`, `blacksmith`, `villager`, `guard` — all with idle/talk + 4-way directional walk sheets) + 8 hero combat sheets (`20` directional attack/hurt regions) + `9` walk/push/idle clip sheets + Hero 2f breathing idle, live 4-way shield block, lift/carry/throw, 2f bow draw/release, Roc's Feather jump, 2f breaststroke swim, 2f Item-Get hold-overhead & 3f defeat |
| `enemies` | 10 (+23 anims) | Slime 3f loop (`slime_1..3`), Cave Bat 4f `bat-flap`, Boss Golem 4-state sheets, **Ancient Moss Guardian 3rd biome boss** (idle/walk/windup/slam/hurt), **Astral Archmage 4th caster boss** (idle/float/ward/windup/cast/hurt), **Segmented Moldorm Serpent 5th boss** (head idle/windup/lunge/hurt + dorsal carapace body pulse + glowing ruby tail weakpoint), **Mimic Chest miniboss** (disguise/chomp/hurt), Mushroom 4f, plus **4-way directional** (East/West + North/South) animated sheets for Boar, Goblin, Skeleton, Boss Crimson Knight, and ranged Arcane Mage (`8` legacy static stand-in actor refs carry `role: "static_enemy_ref"` and are excluded from MultiAtlas packing) |
| `enemies_static_ref` | 0 | All 5 reference archetypes graduated to animated playable enemies in `enemies` |
| `items` | 43 | Keys, gems, coins, potions, weapons, shields, bows, bombs, **returning Boomerang (`item_boomerang`)**, **classic Zelda collectibles & relics (`item_heart_container`, `item_heart_piece`, `item_pegasus_boots`, `item_rocs_feather`)**, scrolls, quest pickups (wired live into painted HUD & Subscreen) |
| `ui` | 48 | Full/half/empty hearts, painted `NineSlice` parchment/stone/map/save-slot frames (`ui_panel_save_slot`), boss health & charge bars, slots, **keycap/gamepad badges** (`ui_keycap_e`, `ui_keycap_space`, `ui_gamepad_abxy`), **classic dungeon relic icons** (`ui_icon_dungeon_map`, `ui_icon_compass`, `ui_icon_boss_key`), plus **all 13 painted bust dialog portraits & emotions across all 6 speakers** (`Hero` neutral/determined/surprised, `Elder` neutral/happy, `Shopkeeper` neutral/happy, `Blacksmith` neutral/proud, `Villager` neutral/excited, `Town Guard` neutral/alert wired live via `resolveSpeakerPortrait()` in `sdk/hud-kit.js`) |
| `vfx` | 22 (+8 anims) | Static VFX + `waterfall-loop` + `arcane-orb-pulse` + 6 multi-frame flipbook strips (`vfx-slash-arc`, `vfx-bomb-explosion`, `vfx-bush-leaves`, `vfx-water-splash`, `vfx-pickup-sparkle`, `vfx-pot-shards`) |
| **Total** | **276 assets + 9 clip + 64 anim sheets** | **349 unique native files -> 533 packed MultiAtlas frames + 21 TileSprites + 221 Tiled terrain tiles (157 animations) + 24 Opus-in-OGG foley/stings/ambient audio files (127.6 KB)** |

### Seamless Tile Continuity Baseline

Measured by [`Tools/build_kit_catalog.py`](Tools/build_kit_catalog.py) and gated by [`Tools/kit-tests/native_art.py`](Tools/kit-tests/native_art.py) (`SEAMLESS_CERTIFIED_MAX_MAE = 18.0` across RGB `0..255` wrap edges, respecting `seamlessAxis`: `both` | `horizontal` | `vertical`). All 21 base, overworld, dungeon, biome, village plaza, volcanic forge, alpine frost, astral obsidian, cottage, forge & sanctum interior tiles passed visual wrap inspection and are certified:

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
| `tile_sanctum_marble` | [`Tile_Sanctum_MarbleFloor.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Sanctum_MarbleFloor.jpg) | `both` | `true` | 2.050 | 1.964 | 2.973 | 2.942 | 3×3 warm ivory/cream marble & gold-inlaid shrine floor visually seamless |
| `tile_sanctum_wall_face` | [`Tile_Sanctum_Wall_Face.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Sanctum_Wall_Face.jpg) | `horizontal` | `true` | 4.649 | 33.493 | 9.097 | 38.087 | 3×1 horizontal wrap seamless (fluted ivory stonework & gilded frieze) |
| `tile_frost_snow` | [`Tile_Frost_Snow.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Frost_Snow.jpg) | `both` | `true` | 0.783 | 0.798 | 1.118 | 1.116 | 3×3 sculpted alpine powder snowpack & glacier pebbles visually seamless |
| `tile_astral_obsidian` | [`Tile_Astral_Obsidian.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Astral_Obsidian.jpg) | `both` | `true` | 0.793 | 0.836 | 1.157 | 1.201 | 3×3 carved star-flecked obsidian sanctuary flagstones with antique-gold inlays |
| `tile_cobble_plaza` | [`Tile_Cobble_Plaza.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Cobble_Plaza.jpg) | `both` | `true` | 0.994 | 1.020 | 1.398 | 1.391 | 3×3 warm Mabe-village limestone & terracotta plaza cobblestones with mossy mortar |
| `tile_volcanic_basalt` | [`Tile_Volcanic_Basalt.jpg`](Assets/NLI_Prototype_Kit/Sprites/Tile_Volcanic_Basalt.jpg) | `both` | `true` | 0.740 | 0.794 | 1.082 | 1.130 | 3×3 dark charcoal volcanic forge basalt flagstones with glowing amber ember cracks |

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

1. **Catalog & Provenance (`python3 Tools/build_kit_catalog.py`):** Validates `kit-assets.json` paths, SHA-256 deduplication, alpha bounding boxes, and tile wrap-edge MAE/RMSE; generates `sprite-catalog.json`.
2. **Native Art QA (`python3 Tools/kit-tests/native_art.py`):**
   - Verifies all `233` kit provenance record SHA-256 hashes across `26` manifests (`1:1` with `Assets/NLI_Prototype_Kit/Sprites/`).
   - Enforces `canvasEdgeMaxAlpha <= 8` on all `prototype_kit` sprites and clip sheets (tracks `curated_legacy` warnings separately).
   - Verifies `< 1e-6` px foot-anchor precision across all directional clip frames, `4/4` finite `pushContactOffsets`, and `20` non-overlapping directional hero combat regions.
   - Enforces `H_MAE <= 18.0` and `V_MAE <= 18.0` for any tile marked `seamlessCertified: true`.
   - Audits `Assets/` tree hygiene (`0` stray Unity `.meta`/`.prefab` clutter).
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

### P2.7 — Hero Action Clips, Wandering Elder, Ranged Arcane Mage & Dungeon Braziers *(Completed)*

Goal: round out *Link's Awakening* combat/traversal fidelity with dedicated Hero bow/jump/swim poses, a ranged dungeon caster, patrolling Elder, and an interactive brazier torch puzzle.

- [x] **Hero Bow, Jump & Swim 4-Way Sheets + Wandering Elder:** Added `Hero_Bow_Four.png` (`hero-bow-*`), `Hero_Jump_Four.png` (`hero-jump-*` wired to `[V]`/`[J]` Roc's Feather jump with shadow-separation arc), `Hero_Swim_Four.png` (`hero-swim-*` auto-active in shallow water), and `NPC_Elder_Walk_Side_4f.png` / `NPC_Elder_Walk_NS_4f.png` (`elder-walk-*`), completing 4-way walking across all 5 Town NPCs.
- [x] **Ranged Arcane Mage & Interactive Braziers:** Added 4-way `Enemy_Mage_Anim_4f.png` / `Enemy_Mage_NS_4f.png` (`mage-hover/cast/hurt`), pulsing `VFX_Arcane_Orb_3f.png` (`arcane-orb-pulse`, shield- & sword-deflectable projectiles), and `Prop_Dungeon_Brazier_Unlit.png` + `Prop_Dungeon_Brazier_Lit_3f.png` (`brazier-flame`, arrow/sword ignition with live `'torch'` `PointLight` + bonus gem reward), plus SFX cues (`jump`, `swim`, `brazier_light`, `mage_cast`) and provenance in [`p2-7-hero-actions-mage-braziers.json`](Assets/NLI_Prototype_Kit/Documentation/p2-7-hero-actions-mage-braziers.json).

### P2.8 — Painted Dialog Portraits, Royal Shrine Sanctum & Diorama Weather FX *(Completed)*

Goal: add Nintendo-style expressive dialog portraits, atmospheric biome weather particles, and a grand enterable Royal Shrine Sanctum interior.

- [x] **6 Painted Bust Dialog Portraits:** Added `512×512` painterly portraits (`UI_Portrait_Hero.png`, `UI_Portrait_Elder.png`, `UI_Portrait_Shopkeeper.png`, `UI_Portrait_Blacksmith.png`, `UI_Portrait_Villager.png`, `UI_Portrait_TownGuard.png`), wired dynamically via `PORTRAIT_BY_SPEAKER` in [`sdk/hud-kit.js`](Prototypes/PhaserDungeon/sdk/hud-kit.js).
- [x] **Diorama Weather Particle FX SDK (`createDioramaWeatherFX`):** Added `WEATHER_PRESETS` (`none`, `fireflies`, `embers`, `leaves`, `rain`, `snow`, `sunmotes`) to [`sdk/fx-kit.js`](Prototypes/PhaserDungeon/sdk/fx-kit.js) (lightweight `<= 32`-particle pooled screen-space system with zero shaders & Canvas safety), automatic map-level `weatherPreset` mounting in [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js), and live `#weather-btn` toggle in the showcase.
- [x] **16th Playable Room (`sanctum`) & `sample-sanctum.tmj`:** Added certified seamless `Tile_Sanctum_MarbleFloor.jpg` (appended at Tiled local index `104` / GID `105` so legacy GIDs `1..104` remain 100% backwards-compatible) + `Tile_Sanctum_Wall_Face.jpg` + 4 Sanctum props (`Altar`, `SunbeamWindow`, `SaveStatue`, `Pillar`), enterable from Deep Forest's stone shrine doormat (`88` marble cells, `sunmotes` weather, patrolling Elder & Guard, 4-column subscreen layout for 16 rooms), with provenance in [`p2-8-portraits-sanctum-weather.json`](Assets/NLI_Prototype_Kit/Documentation/p2-8-portraits-sanctum-weather.json).

### v1.0.0 — Storefront Release Polish *(Completed)*

Goal: ship a production-ready `v1.0.0-curated-diorama-pack` release with fast-boot WebP tiering, a unified offline asset catalog, and a one-command storefront zip packager.

- [x] **Zero-Duplication Core + Full WebP Tiering (`Tools/export_phaser_pack.py`):** Shelf-packs Core frames (`297` frames: Hero, Town NPCs, HUD/Portraits, Items, VFX & core interactive props) onto the leading `2` `2048×2048` WebP atlas pages and emits `dist/phaser/diorama-core-atlas.json` + `dist/phaser/diorama-core-pack.json` (`2.68 MB` WebP, `7` core tiles, `75` core anims, **zero duplicated `.webp` files on disk**) alongside `diorama-pack.json` (`4.83 MB` WebP Full).
- [x] **Unified Offline Catalog (`Tools/build_offline_catalog.py`, `npm run build:catalog-html`):** Generates root [`preview.html`](preview.html) (`128.8 KB`, zero base64 blobs, works via `file://`) covering all `290` curated files with category/source filters, `5` backdrops, pivot crosshair toggle, `3×3` tile wrap mode, `4×4` Wang badges, and an HTML5 `<canvas>` `requestAnimationFrame` animation player.
- [x] **Storefront Release Zip Builder (`Tools/build_release_zip.py`, `npm run build:release`):** Non-destructively packages `dist/soft-fantasy-diorama-arpg-v1.1.0.zip` (`phaser4-sdk/`, `documentation/`, category-organized `source-assets/`, zip-local `preview.html`, `overview.png`, bilingual docs & provenance) with automated `ZipFile.testzip()` CRC verification.

### v1.1.0 — Multi-Elevation Cliffs, 1-Way Ledges, Rope Bridges, 4 Biome Wang Sets & 8-Frame Atlas Cleanup *(Completed)*

Goal: unblock chapter-scale Tiled level authoring in `pyquest` with modular multi-elevation plateau cliffs, 1-way jumpable south ledges, dry water-spanning rope bridges, all 4 missing biome Wang autotile pairs, and zero WebP bloat.

- [x] **8-Frame MultiAtlas Space Cleanup:** Demoted `8` graduated static stand-in actor refs (`npc_elder`, `enemy_bat`, `boss_golem`, `ref_enemy_boar`, `ref_enemy_goblin`, `ref_enemy_mushroom`, `ref_enemy_skeleton`, `ref_boss_crimson_knight`) to `role: "static_enemy_ref"` and excluded them from MultiAtlas packing, `diorama-objects.tsx`, and `DioramaAssetId` (keeping Full WebP at `4.84 MB` and shrinking Core WebP to `2.67 MB`).
- [x] **4 New Certified `4×4` Biome Wang Corner Sheets (`10` Total, `H_MAE = 0.000, V_MAE = 0.000`):** Synthesized `Grass↔Mountain Slate`, `Dirt Path↔Mountain Slate`, `Dungeon Stone↔Sanctum Marble` (gilded trim inlay), and `Interior Wood↔Interior Stone` (beveled oak hearth threshold) via [`Tools/build_wang_autotiles.py`](Tools/build_wang_autotiles.py), preserving Tiled GIDs `1..105` 100% backwards-compatible and appending the `56` new transitions at `106..161` (`161` terrain tiles across `3` native `<wangsets>`: `Overworld Terrains`, `Dungeon Terrains`, `Interior Terrains`).
- [x] **6 Modular Elevation Cliff, Ledge & Rope Bridge Props + Tiled Elevation SDK:** Added `Prop_Cliff_Ledge_South.png`, `Prop_Cliff_Corner_Outer_SW.png`, `Prop_Cliff_Face_Segment.png`, `Prop_Cliff_Waterfall_Mouth.png`, `Prop_Bridge_Rope_Horizontal.png`, and `Prop_Bridge_Rope_Vertical.png` (provenance in [`v1-1-elevation-cliffs-bridges.json`](Assets/NLI_Prototype_Kit/Documentation/v1-1-elevation-cliffs-bridges.json)); upgraded [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js) with `elevationGrid` + automatic `bridgeGrid` water/pit walkability overrides, floor-depth (`4.5`) non-colliding bridge spawning, `ledges` extraction, and pure-ESM `tryTiledLedgeHop()` / `stepTiledLedgeHop()`.
- [x] **Turnkey `diorama.tiled-project`, `sample-highlands.tmj` (`20×14`) & 17th Playable Room (`highlands`):** Added Tiled 1.10/1.11 project templates with custom enums & classes (`DioramaLedge`, `DioramaBridge`, `DioramaTrigger`, `DioramaNpc`), exported `sample-highlands.tmj` + Wang-upgraded `sample-sanctum.tmj` & `sample-inn.tmj`, and wired the 17th showcase room (`高地断崖 Highlands`) with live 1-way south ledge hops and dry H/V rope bridge crossings in `sim.js`, `game.js`, and 4-column `hud-kit.js`.

### v1.2.0 — Classic Zelda Dungeon Gadgets, Multi-Frame Hero Actions & 3rd Boss *(Completed)*

Goal: bring classic *Link's Awakening* dungeon mechanics, multi-frame hero actions, a 3rd biome boss, and a classic treasure-room miniboss into both the asset catalog and live Phaser 4 showcase.

- [x] **Multi-Frame Hero Actions & Item-Get:** Added 4-way `Hero_Bow_Release_Four.png` (`hero-bow-*` 2f draw/release), `Hero_Swim_Stroke_Four.png` (`hero-swim-*` 2f breaststroke), and `Hero_ItemGet_2f.png` (`hero-item-get` hold-overhead fanfare with floating reward icon).
- [x] **Classic Dungeon Gadgets & Rails:** Added returning `Item_Boomerang.png` (`[Q]` stun/switch/loot magnet), smashable `Prop_Dungeon_Clay_Pot.png` + `VFX_Pot_Shards_4f.png` (`vfx-pot-shards`), `Prop_Floor_Cracked_Tile.png` (crumble -> abyss pit), `Prop_Timed_Switch.png`, `Prop_Movable_Statue.png`, and straight/curved minecart rails (`Prop_Minecart_Track_Straight.png`, `Prop_Minecart_Track_Curve.png`).
- [x] **3rd Biome Boss & Miniboss:** Added Ancient Moss Guardian (`Boss_Moss_Guardian_Idle_4f.png` + `Boss_Moss_Guardian_Attack_4f.png` in Deep Forest) and Mimic Chest (`Enemy_Mimic_Chest_4f.png` in Tiled Sanctum), with provenance in [`v1-2-dungeon-gadgets-boss.json`](Assets/NLI_Prototype_Kit/Documentation/v1-2-dungeon-gadgets-boss.json).

### v1.3.0 — Living Environment Animations, Menu/Keycap/Emotion UI & Opt-In Foley Audio Kit *(Completed)*

Goal: add breathing environmental life, complete UI/input/emotion polish, and a zero-bloat opt-in real foley `.ogg` audio sub-pack for `pyquest` and storefront release.

- [x] **Living Environment Animations (`4` Sheets / `13` Expansion Frames):** Added `Nature_Tree_WindSway_3f.png` (`tree-wind-sway`), `Nature_Flowers_Sway_3f.png` (`flowers-wind-sway`), `Prop_Hearth_Flame_Smoke_4f.png` (`hearth-flame-flicker`, `chimney-smoke-puff`), and `Prop_Chest_Open_Seq_3f.png` (`chest-open-seq` + `openTiledChest()` in [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js)), wired live across Overworld and Interior rooms.
- [x] **Menu, Keycap, Relic & Emotion Portrait UI (`10` Core UI Sprites):** Added `UI_Keycap_Action_E.png`, `UI_Keycap_Space.png`, `UI_Gamepad_Buttons_ABXY.png`, `UI_Icon_Dungeon_Map.png`, `UI_Icon_Compass.png`, `UI_Icon_Boss_Key.png`, `UI_Panel_Title_SaveSlot.png`, `UI_Portrait_Hero_Determined.png`, `UI_Portrait_Hero_Surprised.png`, and `UI_Portrait_Elder_Happy.png` (provenance in [`v1-3-living-world-ui.json`](Assets/NLI_Prototype_Kit/Documentation/v1-3-living-world-ui.json)), plus `resolveSpeakerPortrait()` and `createInputPromptBadge()` in [`sdk/hud-kit.js`](Prototypes/PhaserDungeon/sdk/hud-kit.js).
- [x] **Opt-In Real Foley `.ogg` Audio Sub-Pack (`Tools/build_foley_audio.py` & `sdk/audio-kit.js`):** Deterministically synthesizes `16` physical-modeled foley SFX + `4` periodic zero-click `3.0s` biome ambient loops (`100.0 KB` total Opus-in-OGG under gitignored `assets/audio/` & `dist/phaser/audio/`, verified via Chromium `OfflineAudioContext`), exported as `@nli/diorama-phaser-sdk/audio-kit` with seamless WebAudio synth fallback.

### v1.4.0 — Late-Game Frost/Obsidian Wang Biomes, Dedicated Astral Archmage Boss, Full NPC Emotions & Musical Stings *(Completed)*

Goal: complete all 6 speakers' emotion portrait pairs, add a dedicated 4th caster boss, expand late-game Tiled Wang biomes, and add Zelda-style musical stings.

- [x] **Alpine Frost & Astral Obsidian Certified Biomes (`12` Wang Sheets, `191` Tiled Terrain Tiles):** Added seamless `Tile_Frost_Snow.jpg` (`H_MAE=0.78, V_MAE=0.80`) + `Autotile_Wang_MountainSlate_FrostSnow.png` and `Tile_Astral_Obsidian.jpg` (`H_MAE=0.79, V_MAE=0.84`) + `Autotile_Wang_Floor_AstralObsidian.png` (`H_MAE = 0.000, V_MAE = 0.000`), preserving Tiled GIDs `1..161` 100% backwards-compatible.
- [x] **Dedicated 4th Caster Boss (`Boss_Astral_Archmage_*_4f.png`) & Remaining 4 Town NPC Emotion Portraits:** Added 8-frame Astral Archmage (`astral-archmage-idle/float/ward/windup/cast/hurt`, wired live in `crag`) and completed all 13 bust portraits across all 6 speakers (`Shopkeeper Happy`, `Blacksmith Proud`, `Villager Excited`, `Town Guard Alert`), with provenance in [`v1-4-lategame-archmage-emotions.json`](Assets/NLI_Prototype_Kit/Documentation/v1-4-lategame-archmage-emotions.json).
- [x] **4 Zelda-Style Orchestrated Musical Stings (`Tools/build_foley_audio.py` & `sdk/audio-kit.js`):** Added `sting_puzzle_secret.ogg`, `sting_item_fanfare.ogg`, `sting_boss_intro.ogg`, and `sting_inn_rest.ogg` (`127.6 KB` total audio sub-pack) + `FOLEY_STING_KEYS` / `playSting()` in `sdk/audio-kit.js`.

### v1.5.0 — Segmented Moldorm Serpent Boss, Cobblestone Plaza & Volcanic Forge Wang Biomes, Living Dungeon Torches & Classic Zelda Relics *(Completed)*

Goal: deliver the quintessential multi-segment *Link's Awakening* Moldorm dungeon boss, village plaza & volcanic dungeon Wang terrains, animated dungeon wall torches, and classic Zelda progression collectibles while staying within the 4-page MultiAtlas and WebP/PNG byte ceilings.

- [x] **Village Cobblestone Plaza & Volcanic Forge Basalt Certified Biomes (`14` Wang Sheets, `221` Tiled Terrain Tiles):** Added seamless `Tile_Cobble_Plaza.jpg` (`H_MAE=0.99, V_MAE=1.02`) + `Autotile_Wang_Grass_CobblePlaza.png` (`Grass↔Cobble Plaza` sculpted limestone curb) and `Tile_Volcanic_Basalt.jpg` (`H_MAE=0.74, V_MAE=0.79`) + `Autotile_Wang_Floor_VolcanicBasalt.png` (`Dungeon Stone↔Volcanic Basalt` glowing scorched ember rim, `H_MAE = 0.000, V_MAE = 0.000`), preserving Tiled GIDs `1..191` 100% backwards-compatible and appending `192..221`.
- [x] **Segmented Moldorm / Serpent 5th Boss (`Boss_Serpent_Head_4f.png` & `Boss_Serpent_Segments_4f.png`):** Added armored emerald-jade & brass Moldorm serpent head (`serpent-head-idle/windup/lunge/hurt`) + modular carapace body & glowing ruby tail weakpoint (`serpent-body-pulse`, `serpent-tail-glow`), wired live in `beach` (`beach_serpent_moldorm`) with 4 trailing segments, sinusoidal slither + lunge AI, `2×` glowing tail weakpoint critical hits (`popup.tail_crit`), and Heart Container boss drop (`ACTOR_PRESETS.serpent_moldorm_boss`).
- [x] **Living Dungeon Wall Torches & Classic Zelda Relics (`5` Assets):** Added 4-frame flickering wrought-iron wall sconce `Prop_Dungeon_Torch_Lit_4f.png` (`dungeon-torch-flicker`, wired live onto all dungeon wall torches in `game.js`) and 4 Core collectibles (`Item_Heart_Container.png`, `Item_Heart_Piece.png`, `Item_Pegasus_Boots.png`, `Item_Rocs_Feather.png`), with full SHA-256 provenance in [`v1-5-serpent-plaza-volcanic-relics.json`](Assets/NLI_Prototype_Kit/Documentation/v1-5-serpent-plaza-volcanic-relics.json) and transparent-pixel PNG compression hygiene in `Tools/export_phaser_pack.py`.

### P3 — Multi-Engine Release & Store Publication *(Deferred — Phaser 4 First)*

Goal: optional future multi-engine export once the Phaser 4 pack & `pyquest` content slices are complete (`ADR-0003`; Godot 4 & Unity currently deferred per project priority).

- [x] **Storefront Release Archive (`dist/soft-fantasy-diorama-arpg-v1.5.0.zip`):** Non-destructive curated zip archive (`261.57 MB`, `461` files) consolidating `source-assets/`, `phaser4-sdk/` (including opt-in `audio/`), `documentation/`, `overview.png`, and offline `preview.html` without touching base-pack GUID provenance.
- [x] **Tiled Integration (`diorama.tiled-project` + `.tsx` + `.tmj` + Runtime JS Wall Baker + Elevation & Entity Spawner):** Automatic export of extruded `diorama-terrain.png`/`.tsx` (`221` tiles + `3` native `<wangsets>` across `14` Wang corner pairs), `diorama-objects.tsx` (`225` defs with collision boxes), turnkey `diorama.tiled-project`, and `7` embedded-tileset `.tmj` sample maps (`sample-overworld`, `sample-dungeon`, `sample-interior`, `sample-forge`, `sample-inn`, `sample-sanctum`, `sample-highlands`), paired with pure-JS [`sdk/wall-baker.js`](Prototypes/PhaserDungeon/sdk/wall-baker.js), [`sdk/tiled-loader.js`](Prototypes/PhaserDungeon/sdk/tiled-loader.js) & scrolling Phaser 4 camera rooms.
- [ ] **Unity Release (`.unitypackage`):** *(Deferred)* Generate sliced multi-sprite `.meta` animations, Animator Controllers, `TilePalette` assets, 2D colliders, and sample scenes tested in Unity Editor.
- [ ] **Godot 4 Release (Future P3):** *(Deferred)* Generate Godot 4 `TileSet` + `SpriteFrames` `.tres` resources directly from `sprite-catalog.json` and `world-spec.json` (early `Prototypes/GodotImport/` and `Prototypes/DungeonWalk/` trials were retired post-`v1.0.0`).
- [x] **Storefront Collateral:** Refreshed [`overview.png`](overview.png) via deterministic [`Tools/build_overview_banner.py`](Tools/build_overview_banner.py) (`npm run build:overview`), unified offline [`preview.html`](preview.html) (`npm run build:catalog-html`), updated bilingual EN/ZH quick-start guides ([`README.md`](README.md), [`README_START_HERE.md`](README_START_HERE.md)), and consolidated [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md).

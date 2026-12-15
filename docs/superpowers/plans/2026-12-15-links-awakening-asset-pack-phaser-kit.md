# Link's Awakening Toy-Diorama Asset Pack & Phaser-First Kit Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify compatible assets from `NLI_SoftFantasy_ARPG` and `NLI_Prototype_Kit` into one declarative, QA-verified *Link's Awakening*–style ARPG asset pack, backed by a fast Python Pillow Phaser 3 MultiAtlas exporter, an upgraded Phaser showcase + Pack Inspector, and a prioritized art-gap roadmap.

**Architecture:** One hand-authored `kit-assets.json` references native PNG/JPG sprites across both `Assets/NLI_Prototype_Kit/Sprites/` and curated compatible categories of `Assets/NLI_SoftFantasy_ARPG/Sprites/` with zero byte duplication. Python calibration (`Tools/build_kit_catalog.py`) emits `sprite-catalog.json` and runs Asset-Pack Art QA (provenance hashes, alpha-edge halo check, foot-anchor jitter, and seamless tile-edge continuity). A fast Pillow exporter (`Tools/export_phaser_pack.py`) packs multi-page `2048×2048` Phaser 3 MultiAtlases, seamless TileSprites, and optional Tiled `.tsx` metadata. `Prototypes/PhaserDungeon/` serves as the single live pack showcase, scale/animation inspector, and game starter backed by a clean, zero-Phaser `sim.js` + room-centric `world-spec.json`. `DungeonWalk` and `GodotImport` stay frozen and unbroken until the Phaser kit matures.

**Tech Stack:** Python 3.11+ (Pillow 12, NumPy, SciPy), Node.js 26+ (ESM, `node --test`), Phaser 3.87 (WebGL), Playwright (headless Phaser runtime smoke check).

**Spec:** [GLOSSARY.md](../../../GLOSSARY.md), [ADR-0003](../../adr/0003-asset-pack-and-phaser-first-focus.md).

## Global Constraints

- **Native sprite bytes are sacred:** NEVER modify, crop, resize, or duplicate any source PNG/JPG under `Assets/NLI_Prototype_Kit/Sprites/` or `Assets/NLI_SoftFantasy_ARPG/Sprites/`. Maintain 0 orphan and 0 missing Unity `.meta` files under `Assets/`.
- **Zero bundler:** `Prototypes/PhaserDungeon/` uses native ES modules and runs directly via `python3 -m http.server --directory Prototypes/PhaserDungeon` (no Vite/webpack/new npm deps).
- **Do not break frozen targets:** Leave `Assets/NLI_Prototype_Kit/Documentation/manifest.json`, `Prototypes/DungeonWalk/`, and `Prototypes/GodotImport/` untouched and working until the future multi-engine publish phase.
- **No Chromium during asset packing:** `npm run build:phaser` uses Python + Pillow (`LANCZOS`) directly.
- **Dynamic stats everywhere:** Frame counts, atlas page counts, and packed MB sizes are derived from `dungeon-config.json` (no stale hardcoded `106`/`109` literals).

## Review Focus

1. **Multi-page MultiAtlas frame lookup & packing overflow:** Adding ~120 curated `NLI_SoftFantasy_ARPG` sprites brings the pack to ~220–240 frames (spanning 2+ `2048×2048` atlas pages); `export_phaser_pack.py` and `PhaserDungeon` (`this.load.multiatlas`) must load all pages cleanly with zero frame collisions or clipped edges. *(Pinned in Task 2 & Task 4.)*
2. **Legacy sprite deduplication & path resolution:** Curated legacy sprites live under `Assets/NLI_SoftFantasy_ARPG/Sprites/...` while kit sprites live under `Assets/NLI_Prototype_Kit/Sprites/...`; `kit-assets.json` must use repo-root-relative paths (`Assets/...`) and reject duplicate `id`s or superseded legacy duplicates (`NPC_Elder`, `Portal_Blue_Gold`, `Slime_Pose*`, etc.). *(Pinned in Task 1.)*
3. **Seamless tile-edge QA accuracy:** Tile continuity check in `native_art.py` must distinguish seamless tiles from visibly seamed tiles (computing wrap-around left↔right and top↔bottom border MAE/RMSE in RGB) and report honesty warnings without falsely failing known prototype textures that are explicitly marked `seamlessCertified: false`. *(Pinned in Task 1.)*
4. **Boss Golem AI & fixed `spawnLoot` argument order:** `sim.js` must give `boss_golem` chase → windup telegraph → slam → recover AI and emit 2 valid `loot_coin` drops on defeat, and `game.js` must bind `spawnLoot` to simulation entities (fixing the legacy `spawnLoot('loot_coin', gx-24, gy)` swap bug). *(Pinned in Task 3 & Task 4.)*
5. **Pack Inspector mode vs. Play mode isolation:** Switching between Play Mode and Pack Inspector Mode in `PhaserDungeon` must cleanly pause simulation ticks, preserve room state, and avoid Phaser texture/sprite leaks across repeated toggles. *(Pinned in Task 3 & Task 4.)*

---

## File Structure

### New Files
- `Assets/NLI_Prototype_Kit/Documentation/kit-assets.json` (+ `.meta`) — Unified declarative Kit Asset Descriptor (all 66 active `NLI_Prototype_Kit` sprites/clips + curated compatible `NLI_SoftFantasy_ARPG` buildings, nature, props, items, UI, VFX; zero duplicate PNGs).
- `Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json` (+ `.meta`) — Generated Sprite Calibration Catalog (rects, native sizes, canonical pivots, `displayWidth`, `tileFootprint`, clip frames/FPS, cell-space `pushContactOffsets`, category index, tile-seam scores, SHA-256 hashes).
- `Assets/NLI_Prototype_Kit/Documentation/world-spec.json` (+ `.meta`) — Room-centric World Spec for the Phaser showcase (`overworld` village enriched with curated houses/well/fences/flowers/stall/signs + Boss Golem; plus `hall`, `elbow`, `puzzle`, `arena`).
- `Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json` (+ `.meta`) — 23 canonical `snake_case` procedural SFX cues (including `charge_ready` and `slam`).
- `Tools/build_kit_catalog.py` — Pure calibration & Art QA catalog builder reading `kit-assets.json` and writing `sprite-catalog.json` (+ Unity `.meta` generation for new JSON files).
- `Tools/export_phaser_pack.py` — Fast Python Pillow exporter reading `sprite-catalog.json`, `world-spec.json`, `walls.json` (compiled from `wall_geometry.py`), and `sfx-cues.json`; emits multi-page Phaser 3 MultiAtlas, TileSprites, `dungeon-config.json`, and optional Tiled `.tsx` tileset (`--tiled`).
- `Prototypes/PhaserDungeon/sim.js` — Pure, zero-Phaser ESM Dungeon Simulation module (`createDungeonSimulation` → `{ step(dt, input), room, run, snapshot(), restore(snap) }` + `routeSimEvents`).
- `Prototypes/PhaserDungeon/audio.js` — Shared Web Audio adapter consuming `sfx-cues.json`.
- `Prototypes/PhaserDungeon/strings.js` — Chinese UI text formatter for semantic event/dialog/objective keys.
- `Tools/kit-tests/sim.test.mjs` — Fast in-process `node --test` suite for `Prototypes/PhaserDungeon/sim.js`.
- `ASSETS_ROADMAP.md` — Prioritized *Link's Awakening* (Switch) art-gap checklist and production spec (seamless autotiles, animated actors, scale guide, store-ready release checklist).

### Modified Files
- `Tools/kit-tests/native_art.py` — Add catalog verification (`sprite-catalog.json`), provenance auto-discovery, alpha-edge QA on curated assets, and seamless tile-edge continuity metrics.
- `Tools/kit-tests/phaser-pack.mjs` — Multi-page MultiAtlas validation driven dynamically from `sprite-catalog.json` + headless Playwright Phaser runtime smoke test (all 5 Rooms, Pack Inspector toggle, Boss Golem defeat double-coin drop).
- `Prototypes/PhaserDungeon/game.js` & `Prototypes/PhaserDungeon/index.html` — Thin Phaser 3 Presentation Adapter over `sim.js` + `audio.js` + `strings.js`, enriched Overworld village using curated legacy props, baked rounded dungeon walls, toggleable **Pack Inspector Mode** (category browser, bg switcher, animation frame scrubber, foot-pivot crosshair, scale-comparison lineup), and dynamic frame/MB stats badge.
- `package.json` — Point `build:phaser` to `python3 Tools/export_phaser_pack.py`, add `build:catalog` and `test:sim`, keep frozen `build:preview`/`build:godot`/`test:kit`/`test:godot` intact.
- `README.md`, `Tools/README.md`, `Prototypes/PhaserDungeon/README.md` — Document the unified curated pack, Phaser-first workflow, Art QA checks, and Pack Inspector.

### Deleted Files
- `Tools/build-phaser-pack.mjs` (replaced by Python Pillow `Tools/export_phaser_pack.py`).

---

### Task 1: Curated Unified `kit-assets.json`, Calibration Builder & Art QA

**Files:**
- Create: `Assets/NLI_Prototype_Kit/Documentation/kit-assets.json`
- Create: `Tools/build_kit_catalog.py`
- Modify: `Tools/kit-tests/native_art.py`
- Output: `Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json`

**Interfaces:**
- `kit-assets.json` schema:
  ```json
  {
    "version": "0.17.0-curated-diorama-pack",
    "styleCode": "NL-ARPG-SOFT-766DF2B7",
    "cellPx": 64,
    "assets": [
      {
        "id": "prop_village_well",
        "file": "Assets/NLI_SoftFantasy_ARPG/Sprites/Environment/Buildings_And_Props/Well.png",
        "sourcePack": "curated_legacy",
        "category": "buildings",
        "role": "sprite",
        "pivot": [0.5, 0.94],
        "displayWidth": 82,
        "tileFootprint": [1, 1],
        "packMaxDim": 192
      }
    ],
    "clips": { "walks": {}, "pushes": {}, "idles": {} },
    "combatPoses": { "eastPoses": {}, "sheetAnchors": {} }
  }
  ```
- Curated legacy inclusion policy (zero duplicates of `NLI_Prototype_Kit` items):
  - **Include (~115–125 compatible sprites):**
    - `buildings` (16): `House_Blue`, `House_Orange`, `Cottage`, `Market_Stall`, `Well`, `Bench`, `Wooden_Fence`, `Castle_Small`, `Castle_Medium`, `Castle_Large`, `Castle_Tower`, `Tower_Small`, `Banner_Tower`, `Pennant`, `Stone_Pillars`, `Supply_Crates`, `Flowers_And_Crates`, `Lamp_Wall`
    - `nature` (20): `Tree_Small`, `Tree_Large`, `Tree_Autumn`, `Tree_Snow`, `Stump`, `Daisy`, `Flowers_Pink`, `Flowers_Yellow`, `White_Flowers`, `Plants_Field`, `Plant_Small`, `Sign_Wood`, `Sign_Small`, `Standing_Rock`, `Stone_Gate`, `Wall_Ruins01`, `Wall_Ruins02`, `Lantern_Small`, `Torch`, `Wood_Bridge`
    - `items` (35): all 13 `Items/Weapons` (except `Arrow` duplicate if covered, or include as distinct `item_arrow_legacy`? Keep `Arrow` out since `Item_Arrow` exists; include `Sword_01..03`, `Bow`, `Crossbow`, `Axe_01..02`, `Spear`, `Staff_Blue/Gold/Red`, `Throwing_Dart`), all 9 `Items/Armor` (`Shield_01..03`, `Helmet`, `Armor_Blue/Dark/White`, `Amulet_01..02`), non-duplicate `Items/Consumables` (`Potion_Blue`, `Potion_Green`, `Scroll`, `Chest_Red`, `Gold_Token`), non-duplicate `Items/Loot` (`Coins_Stack01`, `Coins_Stack02`, `Gem_Gold`, `Gem_Red`, `Heart`)
    - `ui` (24): `Bar_Health`, `Bar_Mana`, `Button_Bag`, `Button_Empty`, `Button_Settings`, `Button_Sword01..03`, `Button_Wall`, `Panel_Map01..02`, `Panel_Parchment01..03`, `Panel_Stone`, `Panel_StonePurple`, `Slot_Bow`, `Slot_Swords`, `Coin_01..02`, `Gem_01..03`, `Heart_Red01..03`
    - `vfx` (19): `Ground_Impact`, `Rock_Impact_01..02`, `Fire_Burst_01..02`, `Fire_Explosion`, `Ice_Burst_01`, `Ice_Crystal_01..02`, `Ice_Splash`, `Blue_Arc_01..02`, `Blue_Sweep`, `Gold_Arc_01..02`, `Gold_Ring`, `Gold_Sweep`, `Dust_Trail`, `Smoke_Small`, `Star_Sparks_01..02`
    - `enemies_static_ref` (5 representative archetypes — 1 primary pose each from `Boar`, `Goblin`, `Mushroom`, `Skeleton`, `Crimson_Knight`, clearly tagged `role: "static_enemy_ref"` so the Pack Inspector shows them alongside the animated kit enemies while marking them as needing animation!)
  - **Exclude from runtime pack:** uncalibrated `Hero_Row*` static poses (31), duplicate `Slime_Pose*`/`Bat_Pose*`/`NPC_Elder`/`Portal_Blue_Gold`/`Barrel_01..02`/`Bush_01..03`/`Rock_01`/`Rocks_02..03`/`Banner_Red`/`Banner_Blue`/`Lantern_Pillar`/`Chest_Blue`/`Key`/`Bomb`/`Potion_Red`/`Coin_Single`/`Gem_Blue`/`Gem_Green`/`Heart_Empty`, uncalibrated `Terrain_Samples` (18), and illustration `Terrain_Compositions` (4).

- [ ] **Step 1: Author `Assets/NLI_Prototype_Kit/Documentation/kit-assets.json`** encoding all 66 active kit entries + the curated legacy assets above with canonical `category`, `role`, `pivot`, `displayWidth`, `tileFootprint`, `packMaxDim`, `seamlessCertified` flag on tiles, and clip/combat metadata.
- [ ] **Step 2: Implement `Tools/build_kit_catalog.py`** reading `kit-assets.json`, validating unique IDs and existing files, computing alpha bounding rects, clip frames/head scales/foot anchors, cell-space `pushContactOffsets`, tile wrap-edge continuity scores (`tileSeamScore: { horizontalMae, verticalMae }`), SHA-256 hashes, category counts, and writing `sprite-catalog.json` + missing Unity `.meta` files under `Assets/NLI_Prototype_Kit/Documentation/`.
- [ ] **Step 3: Upgrade `Tools/kit-tests/native_art.py`** to keep checking existing `manifest.json` (for frozen targets) AND verify `sprite-catalog.json` (all curated + kit SHA-256 hashes, RGBA canvas-edge alpha checks, frame foot-anchor error `=== 0`, and print the seamless-tile continuity report).
- [ ] **Step 4: Run and verify**
  Run: `python3 Tools/build_kit_catalog.py && python3 Tools/kit-tests/native_art.py`
  Expected: Exits `0`, reports exact curated + kit sprite counts, seamless tile metrics, 0 duplicate IDs, 0 orphan/missing `.meta` files.

---

### Task 2: Room-Centric `world-spec.json`, `sfx-cues.json` & Fast Python Pillow Phaser Exporter

**Files:**
- Create: `Assets/NLI_Prototype_Kit/Documentation/world-spec.json`
- Create: `Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json`
- Create: `Tools/export_phaser_pack.py`
- Modify: `package.json` (`build:catalog`, `build:phaser`, `test:sim`)
- Delete: `Tools/build-phaser-pack.mjs`

**Interfaces:**
- `Tools/export_phaser_pack.py [--tiled]`:
  - Reads `sprite-catalog.json`, `world-spec.json`, `sfx-cues.json`, and compiles `walls` for enclosed dungeon Rooms via `Tools/wall_geometry.py`.
  - Uses **Python Pillow (`Image.Resampling.LANCZOS`)** to export downscaled TileSprite JPEGs (`floor.jpg`, `grass.jpg`, `wall_cap.jpg`, `wall_face.jpg`) and shelf-pack ALL catalog sprites + hero/combat frames into `2048×2048` MultiAtlas pages (`dungeon-atlas-0.png`, `dungeon-atlas-1.png`, ...) + `dungeon-atlas.json`.
  - Writes `Prototypes/PhaserDungeon/assets/dungeon-config.json` containing `version`, `styleCode`, `cellPx`, `textures`, `stats` (`total_frames`, `atlas_pages`, `raw_kit_bytes`, `packed_bytes`, `savings_percent`), `anims` (derived from `sprite-catalog.json` clips — no hardcoded `frameRate: 9`!), `catalogMeta` (`categories`, per-asset `displayWidth`/`tileFootprint`/`sourcePack`/`role`/`category` for the Pack Inspector), `worldSpec`, `walls`, `sfxCues`, and `calibration.pushContactOffsets`.
  - When `--tiled` is passed, also exports `Prototypes/PhaserDungeon/assets/diorama-tileset.tsx` referencing packed tile textures and props for Tiled map editing.

- [ ] **Step 1: Author `world-spec.json` and `sfx-cues.json`**
  Populate `overworld` with a cohesive *Link's Awakening* village vignette using our newly curated assets (`Prop_Village_Cottage`, `House_Blue`, `Well`, `Wooden_Fence`, `Sign_Wood`, `Market_Stall`, `Flowers_Pink`, `Flowers_Yellow`, `Tree_Canopy`, `Tree_Small`, `Stump`, Dungeon Entrance Stairs → `hall`, and `Boss Golem` arena corner!) alongside the 4 dungeon Rooms (`hall`, `elbow`, `puzzle`, `arena`).
  Author all 23 canonical `snake_case` cues in `sfx-cues.json` (including `charge_ready` and `slam`).
- [ ] **Step 2: Implement `Tools/export_phaser_pack.py`** using Pillow shelf-packing (sorted tallest-first, `PAD = 4`, `MAX_PAGE = 2048`, power-of-2 page dimensions) and clean JSON serialization.
- [ ] **Step 3: Update `package.json` and remove `Tools/build-phaser-pack.mjs`**
  Wire `"build:catalog": "python3 Tools/build_kit_catalog.py"`, `"build:phaser": "python3 Tools/build_kit_catalog.py && python3 Tools/export_phaser_pack.py"`, and `"test:sim": "node --test Tools/kit-tests/sim.test.mjs"`.
- [ ] **Step 4: Run `npm run build:phaser` and verify outputs**
  Expected: Completes in <3s with zero Chromium, outputs multi-page `dungeon-atlas-*.png` + `dungeon-atlas.json` + `dungeon-config.json`, prints frame/page/MB savings summary.

---

### Task 3: Engine-Agnostic `sim.js` Core + Upgraded Phaser 3 Showcase & Pack Inspector

**Files:**
- Create: `Prototypes/PhaserDungeon/sim.js`
- Create: `Prototypes/PhaserDungeon/audio.js`
- Create: `Prototypes/PhaserDungeon/strings.js`
- Create: `Tools/kit-tests/sim.test.mjs`
- Modify: `Prototypes/PhaserDungeon/game.js`
- Modify: `Prototypes/PhaserDungeon/index.html`

**Interfaces:**
- `Prototypes/PhaserDungeon/sim.js`: pure zero-Phaser ESM implementing our locked Hybrid interface:
  `export function createDungeonSimulation(worldSpec, { startRoomId, calibration, initialSnapshot })` → `{ step(dt, input), room, run, snapshot(), restore(snap) }`, plus `export function routeSimEvents(events, adapter)`.
- `Prototypes/PhaserDungeon/audio.js`: `export function createWebAudioAdapter(cues, { enabled })` → `{ play(key), setEnabled(bool), isEnabled() }`.
- `Prototypes/PhaserDungeon/strings.js`: `export function formatDialog/formatPopup/formatToast/formatObjective/formatRoomLabel(...)`.
- `Prototypes/PhaserDungeon/index.html` & `game.js`:
  - **Dynamic header:** frame/page/MB badge and Room buttons populated directly from `dungeon-config.json`.
  - **Mode Switch (`🎮 Play Showcase` | `🔍 Pack Inspector`):**
    - **Play Showcase:** Runs `sim.js` across all 5 Rooms (`overworld` village + Boss Golem + 4 dungeon chambers), renders curated village buildings/fences/flowers/well/stall, renders baked rounded diorama walls from `cfg.walls` (`textures.addCanvas` guarded by `textures.exists`), fixes Golem AI (chase → windup → slam with curated `Rock_Impact_01`/`Ground_Impact` VFX → double `loot_coin` drop!), crate pushing, slime windup/potion, Elder shop, crystal switches, spikes, and stairs.
    - **Pack Inspector:** Interactive Phaser/HTML browser over the loaded MultiAtlas: filter by category (`All`, `Tiles`, `Buildings`, `Nature`, `Props`, `Characters`, `Enemies`, `Items`, `UI`, `VFX`, `Static Enemy Refs`), switch preview backdrop (`Grass`, `Dungeon Stone`, `Dark`, `Light`, `Checker`), toggle **Scale Lineup** (Hero vs. Slime vs. Golem vs. Tree vs. Cottage vs. House on a 64px tile grid with foot-pivot crosshairs!), and scrub 4-way Hero / Slime animations frame-by-frame.

- [ ] **Step 1: Write failing tests in `Tools/kit-tests/sim.test.mjs` (TDD)**
  Test: Overworld Boss Golem windup/slam & double `loot_coin` drop at valid cell coords; Hall crate 3-phase push → plate → north gate → Elbow key + north-release latch → Hall chest → Arena Slime directional cone/windup/potion/escape; Puzzle crystal switch barriers & periodic spike half-heart floor; Elder dialog & gem shop; `snapshot()`/`restore()` JSON determinism; `sfx` cue completeness against `sfx-cues.json`.
- [ ] **Step 2: Run `npm run test:sim` to confirm FAIL**
- [ ] **Step 3: Implement `sim.js`, `audio.js`, and `strings.js`** and verify `npm run test:sim` passes 100%.
- [ ] **Step 4: Upgrade `Prototypes/PhaserDungeon/game.js` and `index.html`** with the thin Phaser 3 Presentation Adapter, baked `walls` canvas shells, curated Overworld village, and **Pack Inspector Mode** (plus a clean `window.__PHASER_PACK__` read-only test handle exposing `{ mode, roomId, sim, setMode, switchRoom, stats }`).

---

### Task 4: Multi-Page MultiAtlas & Phaser Runtime Verification (`npm run test:phaser`)

**Files:**
- Modify: `Tools/kit-tests/phaser-pack.mjs`

- [ ] **Step 1: Upgrade `Tools/kit-tests/phaser-pack.mjs`**
  1. **Static pack integrity:** load `sprite-catalog.json` + `dungeon-atlas.json` + `dungeon-config.json`; verify every expected packed frame exists across all atlas pages, zero frame overlaps on every page, all tile JPEGs exist and match configured dimensions, and `stats.total_frames` matches actual packed frame count.
  2. **Headless Playwright Phaser runtime smoke:** serve `Prototypes/PhaserDungeon/` via an ephemeral Node HTTP server (`127.0.0.1:0`), boot Chromium, verify `0` console/page errors, verify header badge reflects dynamic frame count, switch across all 5 Rooms (`overworld`, `hall`, `elbow`, `puzzle`, `arena`) without texture collisions, switch back to `overworld` and defeat Boss Golem verifying 2 valid `loot_coin` drops spawn, and toggle `Pack Inspector` mode + category filter cleanly.
- [ ] **Step 2: Run `npm run test:phaser` and `npm run test:sim`**
  Expected: Both exit `0` with 0 failures!

---

### Task 5: *Link's Awakening* Art Production Roadmap (`ASSETS_ROADMAP.md`) & Docs Alignment

**Files:**
- Create: `ASSETS_ROADMAP.md`
- Modify: `README.md`, `Tools/README.md`, `Prototypes/PhaserDungeon/README.md`

- [ ] **Step 1: Author `ASSETS_ROADMAP.md`** grounded in our exact sprite inventory and seamless-tile QA report:
  - Inventory summary of what's already ready (66 kit + ~120 curated legacy assets)
  - Locked *Link's Awakening* (Switch) visual spec (64px cell PPU, oblique ~50° camera, warm ceramic/clay lighting, scale ratios: Hero 1.25×, Tree 2×2, Cottage 3×3, Boss 2×2)
  - Prioritized art-generation slices (**P0** seamless overworld & dungeon autotiles, **P1** animated Boss Golem / Bat / Elder + Hero missing actions, **P2** upgrading the 5 static enemy archetypes to animated sheets + new biomes, **P3** store-ready release bundle for Unity / Godot / Phaser / Tiled).
- [ ] **Step 2: Update `README.md`, `Tools/README.md`, and `Prototypes/PhaserDungeon/README.md`** to reflect the unified curated pack, Pillow exporter, Pack Inspector, and frozen status of `DungeonWalk`/`GodotImport`.
- [ ] **Step 3: Final full verification pass (fresh command output, zero skipped gates):**
  1. `python3 Tools/build_kit_catalog.py`
  2. `python3 Tools/kit-tests/native_art.py`
  3. `npm run test:sim`
  4. `npm run test:phaser`
  5. Unity `.meta` audit (`0` orphan, `0` missing under `Assets/`).
  Expected: Every command exits `0`.

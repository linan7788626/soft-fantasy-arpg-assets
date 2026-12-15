# Architecture Deepening (Candidates 1–6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deepen the `NLI_Prototype_Kit` architecture across all 6 approved candidates: split monolithic `manifest.json` into authored vs. generated artifacts, unify target exporting with Python Pillow, extract a pure zero-bundler ESM `Dungeon Simulation`, complete the diorama wall/AO/fade compiler, unify the procedural audio & shared browser helpers, and move verification onto real module interfaces across Canvas 2D, Phaser 3, and Godot 4.

**Architecture:** Authored data (`kit-assets.json`, `world-spec.json`, `sfx-cues.json`) drives pure Python calibration (`sprite-catalog.json`) and diorama compilation (`walls.json`), which feed a single Python Pillow Target Export Seam (`preview`, `godot`, `phaser`). A pure, zero-bundler ESM `Dungeon Simulation` advances `Run` state in logical grid cells and explicit `dt` seconds via `{ step(dt, input), room, run, snapshot(), restore(snap) }`, consumed directly by Node tests, inlined for offline `file://` Canvas 2D (`DungeonWalk`), staged for Phaser 3 (`PhaserDungeon`), and contract-mirrored by Godot 4 (`GodotImport`).

**Tech Stack:** Python 3.11+ (Pillow 12, NumPy, SciPy), Node.js 26+ (native ESM, `node --test`), Playwright (Chromium visual & Phaser runtime smoke verification), Phaser 3.87 (WebGL), Godot 4 (`/Applications/Godot.app/Contents/MacOS/Godot`).

**Spec:** [GLOSSARY.md](../../../GLOSSARY.md), [ADR-0001](../../adr/0001-headless-esm-simulation-and-godot-mirror.md), [ADR-0002](../../adr/0002-split-kit-artifacts-and-pillow-export-seam.md).

## Global Constraints

- **Native sprite bytes are sacred:** NEVER modify, resize, crop, or overwrite any PNG/JPG under `Assets/NLI_Prototype_Kit/Sprites/` or `Assets/NLI_SoftFantasy_ARPG/`. Every existing Unity `.meta` pairing under `Assets/` must remain intact (0 orphan, 0 missing).
- **Zero bundler:** No Vite, esbuild, webpack, or new npm dependencies. `Prototypes/DungeonWalk/index.html` MUST open standalone over `file://` (inlined classic `<script>`, zero module CORS failures). `Prototypes/PhaserDungeon/` MUST run when served with `--directory Prototypes/PhaserDungeon`.
- **Unit purity in Dungeon Simulation:** Strictly logical grid cells and explicit `dt` seconds. Zero `performance.now()`, `Date.now()`, `Math.random()`, DOM globals, pixel constants (`OX`/`OY`/`T`), or localized UI prose inside `dungeon-simulation.js`.
- **Vocabulary (`GLOSSARY.md` & `codebase-design`):** Use canonical terms (`Room`, `Run`, `Dungeon Simulation`, `Presentation Adapter`, `Player Intent`, `Room Mechanism`, `World Spec`, `Sprite Calibration Catalog`, `Compiled Wall Geometry`, `Kit Asset Descriptor`) and `snake_case` SFX keys (23 cues including `charge_ready` and `slam`).
- **Preserve existing `npm` entrypoints:** `build:preview`, `build:godot`, `build:phaser`, `test:kit`, `test:godot`, `test:phaser` keep working, plus new `test:sim` and `test:visual`.
- **Clean `git status` on routine tests:** Visual PNG screenshot dumps are opt-in (`SAVE_SCREENSHOTS=1` for web, `GODOT_RENDER=1` for Godot).
- **Retire `manifest.json` cleanly:** After all consumers migrate to `(sprite-catalog.json, world-spec.json, walls.json, sfx-cues.json)`, delete `Assets/NLI_Prototype_Kit/Documentation/manifest.json` (+ its `.meta`) and `Prototypes/DungeonWalk/kit-data.js` so no stale duplicate remains.

## Review Focus

1. **Standalone `file://` script inlining breaks ES module imports/exports:** Browsers reject `<script type="module">` over `file://` CORS; `Tools/export_kit.py --target preview` must strip/wrap shared ESM modules cleanly into one classic inline `<script>` without colliding top-level bindings. *(Pinned in Task 5 & Task 9 isolated `file://` test.)*
2. **Coarse `dt` tunneling & non-deterministic crate push:** Passing `dt = 0.7` in Node tests or a slow browser frame must sub-step (`<= 0.05s`) cleanly so arrows, spikes, crate push (`approach → push → release`), and Golem windups never skip walls or hit windows, and `snapshot()` → `JSON.stringify` → `restore()` must preserve internal latches (`northGateLatch`, `arrivedViaGate`). *(Pinned in Task 3.)*
3. **Doorway AO & open/closed gate switching:** `walls.json` `ao_strips` must split the north plinth shadow cleanly around `gate.opening.rect` when `doorOpen === true` and draw a continuous shadow when `doorOpen === false`, without hardcoded `layout === 'elbow'|'puzzle'` branches. *(Pinned in Task 2 & Task 9 visual wall tests.)*
4. **Phaser 3 canvas texture baking & Overworld Golem defeat:** `textures.addCanvas` keys must not collide across repeated room switches (`overworld → hall → overworld`), and defeating Boss Golem must drop two collectible `loot_coin` entities at valid coordinates (fixing the legacy swapped-argument `spawnLoot('loot_coin', x, y)` bug). *(Pinned in Task 3 & Task 7/9 Phaser runtime smoke test.)*
5. **Unity `.meta` consistency & provenance records:** Removing `manifest.json` and adding `kit-assets.json`, `world-spec.json`, `sprite-catalog.json`, `walls.json`, `sfx-cues.json` under `Assets/NLI_Prototype_Kit/Documentation/` requires updating `.meta` files cleanly (0 orphan `.meta`, 0 missing `.meta`) and keeping all 10 existing provenance JSON SHA-256 checks green. *(Pinned in Task 1 & Task 9.)*

---

## File Structure

### New Files
- `Assets/NLI_Prototype_Kit/Documentation/kit-assets.json` (+ `.meta`) — Hand-authored Kit Asset Descriptor (all sprites, tiles, combat sheets, clips, roles, pivots, display widths, pack sizes, FPS, combat anchors).
- `Assets/NLI_Prototype_Kit/Documentation/world-spec.json` (+ `.meta`) — Hand-authored room-centric World Spec (`overworld`, `hall`, `elbow`, `puzzle`, `arena`, uniform `enclosure`/`grid`/`floorTile`/`palette`, owned mechanisms/enemies/props/exits/decor, top-level `rules` & `minimap`).
- `Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json` (+ `.meta`) — 23 canonical `snake_case` procedural audio cue recipes.
- `Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json` (+ `.meta`) — Generated Sprite Calibration Catalog (native sizes, alpha rects, foot pivots, cell-space `pushContactOffsets`, canonical `activeFiles[]`, SHA-256 hashes).
- `Assets/NLI_Prototype_Kit/Documentation/walls.json` (+ `.meta`) — Generated Compiled Wall Geometry (contours, faces, outlines, cutaways, `ao_strips`, `face_shade`, `fade_params`).
- `Prototypes/Shared/dungeon-simulation.js` — Pure zero-bundler ESM Dungeon Simulation module (`createDungeonSimulation`, `routeSimEvents`).
- `Prototypes/Shared/web-audio-adapter.js` — Shared Web Audio adapter driven by `sfx-cues.json` (`createWebAudioAdapter`).
- `Prototypes/Shared/zh-cn-strings.js` — Shared Chinese UI text formatter for semantic `dialog`, `popup`, `toast`, and `objective` keys (`formatDialog`, `formatPopup`, `formatToast`, `formatObjective`).
- `Prototypes/Shared/wall-painter.js` — Shared Canvas 2D painter for `walls.json` (used directly by `DungeonWalk` and to bake offscreen `textures.addCanvas` shells in `PhaserDungeon`).
- `Tools/export_kit.py` — Unified Python Target Export Seam (`--target preview|godot|phaser|all`) using Pillow (`LANCZOS`) for Phaser tiles & MultiAtlas packing.
- `Tools/kit-tests/test_geometry.py` — Unit tests for `Tools/wall_geometry.py` (`world-spec.json`-driven compilation, cutouts, partitions, AO strips, fade params).
- `Tools/kit-tests/sim.test.mjs` — Fast in-process `node --test` suite covering all Dungeon Simulation rules, Room Mechanisms, Enemy AI, quests, Boss Golem, and `snapshot`/`restore` determinism.
- `Tools/kit-tests/visual.mjs` — Single-Chromium Playwright visual & render-slice verification harness (replaces 11 old scripts; `SAVE_SCREENSHOTS=1` opt-in).
- `Prototypes/GodotImport/validate.gd` — Detached Godot 4 verification script operating on `main.tscn`'s public interface (replaces embedded `main.gd:2210-2700`).

### Modified Files
- `Tools/build_prototype_kit.py` — Pure calibration builder reading `kit-assets.json` + `world-spec.json`, writing `sprite-catalog.json`, `walls.json`, and Unity `.meta` files (zero hardcoded gameplay dicts).
- `Tools/wall_geometry.py` — Data-driven Diorama Geometry Compiler (`compile_walls(world_spec, sprite_catalog, kit_root)`).
- `Tools/kit-tests/native_art.py` — Auto-discover provenance JSONs with `records` arrays; validate against `sprite-catalog.json`.
- `Tools/kit-tests/phaser-pack.mjs` — Keep static MultiAtlas checks (driven dynamically from `sprite-catalog.json`) + add Playwright Phaser 3 runtime smoke check across all 5 Rooms.
- `Tools/kit-tests/godot.mjs` — Invoke Godot with detached `validate.gd`.
- `Prototypes/DungeonWalk/preview.js` & `index.template.html` — Thin Canvas 2D Presentation Adapter with explicit render-slice seam (`renderStage(options)`), zero `window.KIT_TEST` backdoor, dynamic Room options.
- `Prototypes/PhaserDungeon/game.js` & `index.html` — Thin Phaser 3 Presentation Adapter over staged `dungeon-simulation.js` + shared helpers, baked `walls.json` canvas textures, dynamic frame/MB badge.
- `Prototypes/GodotImport/main.gd` & `wall_fade.gdshader` — Consume `sprite-catalog.json`, `world-spec.json`, `walls.json` (`ao_strips` & shader `fade_params` uniforms), and `sfx-cues.json`; delete all 490 lines of inline tests and `if verifying:` flags.
- `package.json`, `README.md`, `Tools/README.md` — Wire `build:*`, `test:sim`, `test:visual`, `test:kit`, `test:phaser`, `test:godot` and refresh docs.

### Deleted Files (once replacements pass verification)
- `Assets/NLI_Prototype_Kit/Documentation/manifest.json` & `manifest.json.meta`
- `Prototypes/DungeonWalk/kit-data.js`
- `Tools/build-preview.mjs`, `Tools/build-godot-import.mjs`, `Tools/build-phaser-pack.mjs`
- `Tools/kit-tests/{browser,isolated-preview,preview-feedback,directions,walls,actions,enclosure,integrated-door,wall-fade,linked-rooms,dungeon-quest}.mjs`

---

### Task 1: Authored Kit Asset Descriptor, World Spec, Calibration Builder & Provenance Auto-Discovery (Candidates 2 & 3)

**Files:**
- Create: `Assets/NLI_Prototype_Kit/Documentation/kit-assets.json`
- Create: `Assets/NLI_Prototype_Kit/Documentation/world-spec.json`
- Create: `Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json` (generated)
- Modify: `Tools/build_prototype_kit.py`
- Modify: `Tools/kit-tests/native_art.py`

**Interfaces:**
- Produces `kit-assets.json`: `{ version, styleCode, cellPx: 64, pixelPostprocessing: "none", assets: [{ id, file, role: "tile"|"sprite"|"combat_sheet", pivot: [x,y], displayWidth?: number, packMaxDim?: number, tileExport?: { out, width, height, quality }, rectDivide?: { axis, divisor } }], clips: { walks, pushes, idles }, combatPoses: { eastPoses, sheetAnchors } }`.
- Produces `world-spec.json`: `{ version, startRoomId: "hall", rules: { hero, combat, abilities, dash, lootValues, speedrun }, minimap: { rooms }, rooms: { overworld, hall, elbow, puzzle, arena } }` where each Room has `{ id, labelKey, enclosure: "dungeon_walls"|"open_overworld", floorTile, palette?, grid: { width, height, cutouts?, partitions? }, spawn, gate?, cratePlate?, crystalSwitches?, spikeTraps?, portals?, stairs?, elder?, questKey?, questChest?, props?, enemies?, decor: { wall?, floor? } }`.
- Produces `sprite-catalog.json`: `{ version, styleCode, cellPx, pixelPostprocessing, assets: [...], walks, pushes, idles, heroActions, pushContactOffsets: { north, south, east, west }, activeFiles: string[], limits: string[] }` (NO legacy `walk` alias).

- [ ] **Step 1: Author `kit-assets.json` and `world-spec.json`**
  Extract all 66 active sprite/tile/sheet/clip entries, canonical pivots (`[0.5, 1.0]` ground-anchored for actors/props, `[0.5, 0.5]` centered for HUD/VFX/items/floor/tiles), canonical `displayWidth` values, `packMaxDim`, `tileExport`, clip `fps: 8`, and combat anchor pixel coordinates from `Tools/build_prototype_kit.py` + `Tools/build-phaser-pack.mjs` into `kit-assets.json`.
  Extract all 5 Rooms (`overworld`, `hall`, `elbow`, `puzzle`, `arena`), their footprints (`elbow` SE cutout `{x:6,y:4,w:6,h:4}`, `puzzle` partition `{axis:'x',coord:8,openRange:[3,6]}`), spawns, crate/plate positions, portals, stairs, Elder NPC, quest key/chest, enemies (`slime_chaser`, `bat_patrol`, `golem_boss`), props, decor, palettes, run rules, and minimap boxes into `world-spec.json`.

- [ ] **Step 2: Update `Tools/kit-tests/native_art.py` first (TDD check)**
  Update `native_art.py` to:
  1. Auto-discover every `*.json` in `Assets/NLI_Prototype_Kit/Documentation/` containing a top-level `records` list and verify every `delivered_file` SHA-256.
  2. Read `sprite-catalog.json` (instead of `manifest.json`), verify `activeFiles` completeness, SHA-256 hashes, native sizes, RGBA alpha bounds (`edge_max <= 8`), 44 movement clip frames + foot anchors, 20 directional combat regions, and non-null cell-space `pushContactOffsets` for all 4 directions.
  Run `python3 Tools/kit-tests/native_art.py` and confirm it fails because `sprite-catalog.json` does not exist yet.

- [ ] **Step 3: Refactor `Tools/build_prototype_kit.py`**
  Read `kit-assets.json` and `world-spec.json`; compute alpha bounding rects, clip frames/head-width scales/contact points, combat anchors, SHA-256 hashes, precomputed cell-space `pushContactOffsets` (`{ dx, dy }` per direction matching `preview.js:771-778` algebraically with `OX`/`OY` eliminated), and deduplicated `activeFiles[]`; write `sprite-catalog.json`, call `compile_walls(...)` (temporary bridge until Task 2 completes) to write `walls.json`, and generate missing Unity `.meta` files cleanly. Remove all hardcoded gameplay dicts and double-assigned `version`/`limits` dead code.

- [ ] **Step 4: Run calibration and verify `native_art.py` passes**
  Run: `python3 Tools/build_prototype_kit.py && python3 Tools/kit-tests/native_art.py`
  Expected: `sprite-catalog.json` written, `native_art.py` exits `0` with all provenance records, active images, clip frames, and 20 combat regions verified, and 0 orphan/missing `.meta` files under `Assets/NLI_Prototype_Kit/`.

---

### Task 2: Complete Diorama Geometry Compiler (`Tools/wall_geometry.py` → `walls.json`) (Candidate 5)

**Files:**
- Modify: `Tools/wall_geometry.py`
- Create: `Tools/kit-tests/test_geometry.py`
- Output: `Assets/NLI_Prototype_Kit/Documentation/walls.json`

**Interfaces:**
- Consumes: `world-spec.json` (`rooms`, `enclosure === 'dungeon_walls'`, `grid`, `gate`), `sprite-catalog.json` (`wall_cap` and `wall_face` `native_size`).
- Produces: `compile_walls(world_spec: dict, sprite_catalog: dict) -> dict` written to `walls.json`:
  `{ thickness, height, corner_radius, cap_asset, face_asset, texture_period, gate, face_shade: { overhang_px, overhang_stops, plinth_px, plinth_stops }, fade_params: { center_y_offset, radii: [82,110], max_alpha: 0.82, inner_stop: 0.52, depth_in: [-12,16], depth_out: [148,176], side_range: [0,36] }, rooms: { [roomId]: { cap_contours, cap_outer_contours, cap_hole_contours, foreground_rects, faces, outlines, bounds, cutaway_ends, cutaway_lips, ao_strips: [{ rect: [x,y,w,h], grad: [x1,y1,x2,y2], stops, gate_state: "always"|"open"|"closed" }] } } }`.

- [ ] **Step 1: Write failing unit tests in `Tools/kit-tests/test_geometry.py`**
  Test:
  1. Compiles only `enclosure === 'dungeon_walls'` Rooms (`hall`, `elbow`, `puzzle`, `arena`), omitting `overworld`.
  2. Custom synthetic Room with a cutout and partition compiles cleanly with zero hardcoded room names.
  3. North wall `ao_strips` include a continuous `gate_state == "closed"` strip and two split `gate_state == "open"` strips bracketing `gate.opening.rect`.
  4. `elbow` automatically derives 3 `cutaway_ends` (`(0,8)`, `(6,8)`, `(12,4)`) and 2 `cutaway_lips`; `puzzle` automatically derives 3 `cutaway_ends` (`(0,8)`, `(8,8)`, `(12,8)`) and internal partition AO strips.
  5. `fade_params` and `face_shade` are present with exact expected dimensions (`radii == [82, 110]`, `overhang_px == 22`, `plinth_px == 12`).

- [ ] **Step 2: Run `python3 -m unittest Tools/kit-tests/test_geometry.py` to confirm FAIL**

- [ ] **Step 3: Refactor `Tools/wall_geometry.py` to implement `compile_walls(world_spec, sprite_catalog)`**
  Derive floor mask from `room['grid']` (`width`, `height`, `cutouts`), wall mask from perimeter + `partitions`, cutaway ends from south-exposed vertical wall terminations, cutaway lips from south-exposed horizontal floor runs, and `ao_strips` from every floor-to-wall interior edge (north plinth split by `gate.opening.rect` for `open` vs `closed`, side edges, partition faces, bottom cutaway rim). Emit `face_shade` and `fade_params`. Wire `Tools/build_prototype_kit.py` to call `compile_walls`.

- [ ] **Step 4: Run tests & rebuild `walls.json`**
  Run: `python3 Tools/build_prototype_kit.py && python3 -m unittest Tools/kit-tests/test_geometry.py -v`
  Expected: All geometry tests PASS, `walls.json` generated cleanly.

---

### Task 3: Pure Zero-Bundler ESM Dungeon Simulation + In-Process Test Suite (Candidate 1)

**Files:**
- Create: `Prototypes/Shared/dungeon-simulation.js`
- Create: `Tools/kit-tests/sim.test.mjs`

**Interfaces:**
- Consumes: `worldSpec` (`world-spec.json`), `calibration` (`{ pushContactOffsets, maxStepDt }` from `sprite-catalog.json`).
- Produces:
  - `export function createDungeonSimulation(worldSpec, options = {})` where `options` is `{ startRoomId?, calibration?, initialSnapshot? }`.
  - Returned handle:
    - `step(dt, input?)` where `input` is `{ move?: { x, y }, chargeHold?: boolean, intents?: PlayerIntent[] }` → `{ room, run, events }`.
    - `get room()` — cached, frozen, JSON-plain active Room view (stable entity `id`s, hero pose/activity, gate, mechanisms, questProps, props, unified `enemies`, arrows, bombs, loots, potions).
    - `get run()` — cached, frozen, JSON-plain Run view (`roomId`, `hp`, `maxHp`, `gems`, `bombs`, `arrows`, `crystalState`, `comboCount`, `comboTimer`, `questMilestone`, `milestones`, `objective: { key, params }`, `dashReadyRatio`, `chargeRatio`, `runTime`, `bestTime`, `rank`, `cleared`, `dialog`, `minimap`).
    - `snapshot()` → JSON-serializable checkpoint including all per-Room progress and internal latches (`northGateLatch`, `arrivedViaGate`).
    - `restore(snap)` → deterministically restores state and refreshes views.
  - `export function routeSimEvents(events, adapter)` — runs strictly after `step()` returns; invokes `adapter.onEvent?.(ev)` and typed handlers (`onSfx`, `onVfx`, `onShake`, `onPopup`, `onDialog`, `onToast`, `onRoomChanged`).
  - `PlayerIntent` union: `interact`, `attack`, `spin_release`, `arrow`, `bomb`, `dash`, `shop_buy` (`slot: 1|2`), `face`, `jump_room` (`roomId`, `preserveRun?`), `retry_room`, `reset_run`, `toggle_door`.

- [ ] **Step 1: Write comprehensive failing tests in `Tools/kit-tests/sim.test.mjs` (TDD)**
  Cover all mechanics and Review Focus items using `node:test` + `world-spec.json` + `sprite-catalog.json`:
  1. Contract validation: rejects negative/NaN `dt`, unknown `roomId`, unknown `intent.type`; rejects domain blocks (`0` arrows, locked chest, blocked push) without throwing.
  2. Hall crate-and-plate 3-phase push (`approach → push → release`) strictly on `dt` (zero wall-clock), repeat-push rejection, door opening, `gate → key` quest transition, and coarse `dt = 0.7` sub-stepping.
  3. Linked Room transition (`hall ↔ elbow`), internalized north-gate latch holding player inside `elbow` while `move.y < 0` until released, persistent Hall crate/door state on return, key pickup (`key → chest`), chest unlock (`chest → complete`) + coin drop, and debug `toggle_door` isolation from quest milestones.
  4. Puzzle Room: partition collision & open rows `[3, 6)`, crystal switch toggled by sword / spin / arrow / bomb flipping blue↔red raised barriers, periodic spike trap half-heart damage (`0.5` non-lethal floor in puzzle, dodged by dash i-frames), breakables & bombable boulder loot.
  5. Elbow dungeon stairs shortcut (`elbow → arena`) and Hall Elder NPC stage-aware dialog keys + gem shop (`slot: 1` bombs, `slot: 2` arrows, insufficient gems dialog key, walk-away auto-dismiss).
  6. Arena Slime combat: directional sword cone miss vs. hit, knockback, windup → lunge → recover, low-HP potion drop & heal-only-when-damaged, charge-spin 360° AoE, arrows, bombs, Slime defeat opening north gate, escape victory + `S`/`A`/`B` speedrun rank + `bestTime` retention on `reset_run`.
  7. Overworld & Boss Golem: `overworld` footprint, cottage/tree obstacle collision, `golem_boss` chase → heavy windup telegraph → AoE slam (`slam` SFX + shake) → recover, defeating Golem drops **two** collectible `loot_coin` items at valid cell coordinates (`(x, y)` non-NaN, distinct offsets), stairs from `overworld → hall`.
  8. Determinism & `snapshot()`/`restore()`: round-tripping through `JSON.parse(JSON.stringify(sim.snapshot()))` mid-run (including active `northGateLatch`) produces bit-identical subsequent `step()` outputs and events; `routeSimEvents` routes all 7 semantic channels.

- [ ] **Step 2: Run `node --test Tools/kit-tests/sim.test.mjs` to confirm FAIL**

- [ ] **Step 3: Implement `Prototypes/Shared/dungeon-simulation.js`**
  Implement pure zero-bundler ESM with internal private registries for Room Mechanisms, Enemy profiles (`slime_chaser`, `bat_patrol`, `golem_boss`), and Abilities, fixed `<= 0.05s` sub-stepping, cached frozen `room`/`run` views, canonical `snake_case` SFX keys, semantic keys for `dialog`/`popup`/`toast`/`objective`, and JSON-pure `snapshot()`/`restore()`.

- [ ] **Step 4: Run `node --test Tools/kit-tests/sim.test.mjs` and confirm ALL PASS**
  Expected: 100% tests pass in < 150ms with zero browser launches.

---

### Task 4: Procedural Audio Seam & Shared Browser Presentation Helpers (Candidate 6 + Shared Helpers)

**Files:**
- Create: `Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json`
- Create: `Prototypes/Shared/web-audio-adapter.js`
- Create: `Prototypes/Shared/zh-cn-strings.js`
- Create: `Prototypes/Shared/wall-painter.js`
- Modify: `Tools/kit-tests/sim.test.mjs` (add cue-completeness & formatter checks)

**Interfaces:**
- `sfx-cues.json`: `{ version, cues: { [cueKey]: [[freqStart, freqEnd, durationSec, type, volume, delaySec], ...] } }` containing all 23 canonical `snake_case` cues (`slash`, `hit`, `smash`, `gem`, `key`, `chest`, `heal`, `door`, `hurt`, `portal`, `push`, `dash`, `talk`, `charge_ready`, `spin`, `fuse`, `boom`, `bow`, `buy`, `crystal`, `stairs`, `victory`, `slam`).
- `web-audio-adapter.js`: `export function createWebAudioAdapter(cues, { enabled = true } = {})` → `{ play(cueKey), setEnabled(bool), isEnabled() }`.
- `zh-cn-strings.js`: `export function formatDialog(dialog)`, `export function formatPopup(ev)`, `export function formatToast(ev)`, `export function formatObjective(objective)`, `export function formatRoomLabel(roomId)`.
- `wall-painter.js`: `export function computeForegroundFade(roomWalls, fadeParams, px, py)`, `export function paintWallSlice(ctx, opts)` (renders `wallFace`, `wallCap`, `door`, `outlines`, `cutawayEnds`, `cutawayLips`, `aoStrips` cleanly from `walls.json` without any Room-ID branching).

- [ ] **Step 1: Author `sfx-cues.json` with all 23 standardized `snake_case` cues** (exact tones from `preview.js:85-106`, renaming `chargeReady` → `charge_ready`, plus a deep heavy `slam` cue for Boss Golem).
- [ ] **Step 2: Implement `web-audio-adapter.js`, `zh-cn-strings.js`, and `wall-painter.js`** as pure dependency-free ESM.
- [ ] **Step 3: Add unit checks in `Tools/kit-tests/sim.test.mjs`** asserting every `sfx` key emitted by `dungeon-simulation.js` exists in `sfx-cues.json` and every semantic `dialog`/`popup`/`toast`/`objective` key formats to a non-empty string in `zh-cn-strings.js`.
- [ ] **Step 4: Re-run `python3 Tools/build_prototype_kit.py` (generating `.meta` for `sfx-cues.json`) and `node --test Tools/kit-tests/sim.test.mjs`**
  Expected: All PASS.

---

### Task 5: Unified Python Pillow Target Export Seam (`Tools/export_kit.py`) (Candidate 3)

**Files:**
- Create: `Tools/export_kit.py`
- Modify: `package.json` (`build:preview`, `build:godot`, `build:phaser`, `test:sim`)
- Delete (after Task 6/7/8 verify): `Tools/build-preview.mjs`, `Tools/build-godot-import.mjs`, `Tools/build-phaser-pack.mjs`

**Interfaces:**
- CLI: `python3 Tools/export_kit.py --target preview|godot|phaser|all`
- Consumes: `sprite-catalog.json`, `world-spec.json`, `walls.json`, `sfx-cues.json`, `Prototypes/Shared/*.js`, `Prototypes/DungeonWalk/{index.template.html,preview.js}`.
- Produces:
  1. `preview` adapter: bundles `sprite-catalog`, `world-spec`, `walls`, `sfx-cues`, base64-encoded `activeFiles[]`, and inlined ESM-stripped `Prototypes/Shared/*.js` + `preview.js` into standalone offline `file://` `Prototypes/DungeonWalk/index.html` (zero `<script type="module">` CORS issues!).
  2. `godot` adapter: copies byte-identical `activeFiles[]` + `sprite-catalog.json`, `world-spec.json`, `walls.json`, `sfx-cues.json` into `Prototypes/GodotImport/Art/`.
  3. `phaser` adapter: uses **Python Pillow (`Image.Resampling.LANCZOS`)** — zero Chromium! — to export downscaled seamless tile JPEGs + shelf-packed `2048×2048` MultiAtlas (`dungeon-atlas-0.png`, `dungeon-atlas.json`), derives `anims` & `stats` dynamically from `sprite-catalog.json`, writes `dungeon-config.json` (including `worldSpec`, `walls`, `sfxCues`, `calibration`, `textures`, `anims`, `stats`), and stages `Prototypes/Shared/{dungeon-simulation,web-audio-adapter,zh-cn-strings,wall-painter}.js` into `Prototypes/PhaserDungeon/shared/` so `--directory Prototypes/PhaserDungeon` works seamlessly.

- [ ] **Step 1: Implement `Tools/export_kit.py`** with the 3 clean adapter functions (`export_preview`, `export_godot`, `export_phaser`) sharing one catalog loader (`load_kit_bundle()`).
  Note on ESM inlining for `preview`: bundle `Prototypes/Shared/*.js` + `preview.js` in topological order by stripping `import ... from '...';` lines and `export ` keywords inside one IIFE `(() => { ... })()`, keeping `renderStage` / inspection hooks cleanly scoped on a minimal read-only `window.__DUNGEON_WALK__` surface (or clean DOM/render-slice interface in Task 6).
- [ ] **Step 2: Update `package.json` `build:*` scripts** to invoke `python3 Tools/export_kit.py --target <name>` and add `"test:sim": "node --test Tools/kit-tests/sim.test.mjs"`.
- [ ] **Step 3: Run `npm run build:phaser` and `npm run build:godot`**
  Expected: Phaser packs in ~1–2s with zero Chromium, prints exact packed frame/page/MB stats, stages `Prototypes/PhaserDungeon/shared/*.js`; Godot stages byte-identical `activeFiles` + all 4 JSON artifacts.

---

### Task 6: Thin Canvas 2D Presentation Adapter (`Prototypes/DungeonWalk`) (Candidates 1, 4, 5, 6)

**Files:**
- Modify: `Prototypes/DungeonWalk/index.template.html`
- Modify: `Prototypes/DungeonWalk/preview.js`
- Output: `Prototypes/DungeonWalk/index.html` (via `npm run build:preview`)

**Interfaces:**
- Consumes: `createDungeonSimulation`, `routeSimEvents`, `createWebAudioAdapter`, `zh-cn-strings.js`, `wall-painter.js`, plus injected bundle `{ catalog, worldSpec, walls, sfxCues, embeddedImages }`.
- Exposes explicit read-only render-slice & inspector interface `window.DUNGEON_VIEW` (`{ renderStage({ slices, cutaway, fade }), loadedImageCount(), expectedImageCount(), snapshot(), restore(snap), step(dt, input), room(), run(), setQaMode({ playing, stepping, action, direction, background }) }`) — replacing the 38-field `window.KIT_TEST` global dump and eliminating all `ctx.drawImage`/`ctx.fillRect` monkey-patching!

- [ ] **Step 1: Update `Prototypes/DungeonWalk/index.template.html`**
  Populate `#layout` dynamically from `worldSpec.rooms` (including `overworld`), update the download link to point to `sprite-catalog.json` / `world-spec.json`, and remove `<script src="kit-data.js"></script>`.
- [ ] **Step 2: Refactor `Prototypes/DungeonWalk/preview.js`** into a thin Canvas 2D Presentation Adapter (~550 lines, down from 1,719):
  - Delegates 100% of gameplay to `createDungeonSimulation(worldSpec, { calibration })`.
  - Routes semantic events via `routeSimEvents` to `createWebAudioAdapter`, Canvas VFX/popup pools, screen shake, and `zh-cn-strings.js`.
  - Uses `wall-painter.js` (`paintWallSlice`, `computeForegroundFade`) for all enclosed Rooms (and grass/courtyard floor for `open_overworld`), deleting ~90 lines of hardcoded `elbow`/`puzzle` AO branching and deleting the `fillRect`-hack comments (`L1014`, `L1077`).
  - Supports explicit `slices` filter (`['wallCap']`, `['wallCap', 'wallFace']`, `['wallCap', 'wallFace', 'door']`, or `null` for full scene) on `renderStage`.
  - Keeps QA frame-scrubber (`#frames`, `#mechanisms`, `#play`, `#step`, `#action`, `#background`) cleanly local to the Presentation Adapter.
- [ ] **Step 3: Build & smoke-verify `Prototypes/DungeonWalk/index.html`**
  Run: `npm run build:preview`
  Expected: Builds standalone `Prototypes/DungeonWalk/index.html` cleanly with dynamic native image count (`66` images).

---

### Task 7: Thin Phaser 3 Presentation Adapter (`Prototypes/PhaserDungeon`) (Candidates 1, 3, 5, 6)

**Files:**
- Modify: `Prototypes/PhaserDungeon/game.js`
- Modify: `Prototypes/PhaserDungeon/index.html`

**Interfaces:**
- Consumes: `./shared/dungeon-simulation.js`, `./shared/web-audio-adapter.js`, `./shared/zh-cn-strings.js`, `./shared/wall-painter.js`, and `assets/dungeon-config.json` (which now bundles `worldSpec`, `walls`, `sfxCues`, `calibration`, `textures`, `anims`, `stats`).

- [ ] **Step 1: Update `Prototypes/PhaserDungeon/index.html`**
  Replace hardcoded `109 Frames` badge and hardcoded room buttons with dynamic DOM population from `dungeon-config.json` (`stats.total_frames`, `stats.packed_bytes`, `worldSpec.rooms`).
- [ ] **Step 2: Refactor `Prototypes/PhaserDungeon/game.js`** into a thin Phaser 3 Presentation Adapter:
  - Drives all 5 Rooms (`overworld`, `hall`, `elbow`, `puzzle`, `arena`) through `createDungeonSimulation` + `routeSimEvents` (fixing crate push, slime windup/potion, Golem windup/slam AI, and the `spawnLoot` argument-swap bug automatically!).
  - Uses `createWebAudioAdapter(cfg.sfxCues)` (deleting the drifted 8-key `SFX` object) and `zh-cn-strings.js` for toasts/dialogs/popups.
  - Bakes each enclosed Room's `walls.json` background & foreground shells onto cached offscreen canvas textures via `wall-painter.js` + `this.textures.addCanvas(key, canvas)` (guarding cache hits via `this.textures.exists(key)` across repeated Room switches), giving Phaser 3 rounded masonry, carved doorways, puzzle partitions, cutaway ends, and AO at 1 draw call per shell.
  - Reconciles retained-mode Phaser sprites by stable entity `id` from `sim.room` and updates `HudScene` from `sim.run`.
  - Reads canonical `displayWidth` from `cfg.displayWidths` and renders dynamic stats in the welcome toast.
- [ ] **Step 3: Rebuild Phaser pack**
  Run: `npm run build:phaser`
  Expected: Clean pack & staged `./shared/*.js`.

---

### Task 8: Godot 4 Contract-Aligned Adapter & Detached `validate.gd` (Candidates 2, 4, 5, 6)

**Files:**
- Modify: `Prototypes/GodotImport/wall_fade.gdshader`
- Modify: `Prototypes/GodotImport/main.gd`
- Create: `Prototypes/GodotImport/validate.gd`
- Modify: `Tools/kit-tests/godot.mjs`

**Interfaces:**
- Consumes from `res://Art/`: `sprite-catalog.json`, `world-spec.json`, `walls.json`, `sfx-cues.json`.
- `wall_fade.gdshader` exposes uniforms `fade_radii`, `fade_max_alpha`, `fade_inner` fed from `walls.json.fade_params`.
- `main.gd` removes lines `2210-2700` (`run_validation`) and every `if verifying:` branch, keeping clean public action methods (`set_room`, `move_by`, `interact_action`, `push_crate`, `attack_action`, `get_state_snapshot`).
- `validate.gd` runs headless or rendered (`GODOT_RENDER=1`) against `res://main.tscn`, verifying resource import, directional clips, `walls.json` geometry, quest/combat/mechanism flows, and writing `res://Validation/report.json`.

- [ ] **Step 1: Parameterize `wall_fade.gdshader`** with `fade_radii`, `fade_max_alpha`, `fade_inner` uniforms (defaulting to `vec2(82.0, 110.0)`, `0.82`, `0.52`).
- [ ] **Step 2: Update `Prototypes/GodotImport/main.gd`** to load `sprite-catalog.json`, `world-spec.json`, `walls.json` (painting `ao_strips` & passing `fade_params` to shader — deleting hardcoded `elbow`/`puzzle` AO branches!), and `sfx-cues.json` (looping in `setup_sfx()` — deleting 22 hardcoded frequency arrays!). Remove `var verifying`, all `if verifying:` guards, and `run_validation()`.
- [ ] **Step 3: Create `Prototypes/GodotImport/validate.gd` and update `Tools/kit-tests/godot.mjs`** to launch `validate.gd` cleanly for `--verify`.
- [ ] **Step 4: Run `npm run test:godot`**
  Expected: Real Godot headless import + `validate.gd` exits `0` with `Validation/report.json` `status: "passed"` and zero script/parse errors.

---

### Task 9: Unified Visual & Phaser Runtime Verification, Legacy Cleanup & Final Docs (Candidate 4 + Cleanup)

**Files:**
- Create: `Tools/kit-tests/visual.mjs`
- Modify: `Tools/kit-tests/phaser-pack.mjs`
- Modify: `package.json`, `Tools/README.md`, `README.md`
- Delete: `Assets/NLI_Prototype_Kit/Documentation/manifest.json` (+ `.meta`), `Prototypes/DungeonWalk/kit-data.js`, `Tools/build-preview.mjs`, `Tools/build-godot-import.mjs`, `Tools/build-phaser-pack.mjs`, and the 11 replaced Playwright gameplay/monkey-patch scripts in `Tools/kit-tests/`.

**Interfaces:**
- `npm run test:visual` (`node Tools/kit-tests/visual.mjs`): single Chromium launch verifying:
  1. Standalone `file://` AND isolated temp-dir HTTP hosting of `Prototypes/DungeonWalk/index.html` with 0 page errors and `loadedImageCount() === expectedImageCount()` (dynamic from `sprite-catalog.json`).
  2. Wall-cap continuity across all enclosed Rooms (`hall`, `elbow`, `puzzle`, `arena`) using `DUNGEON_VIEW.renderStage({ slices: ['wallCap'], cutaway: false })` — ZERO Canvas monkey-patching!
  3. Enclosure silhouette & carved doorway opening (`slices: ['wallCap', 'wallFace']` and `['wallCap', 'wallFace', 'door']`), rounded corner alpha, puzzle open passage, and wall-fade transparency.
  4. QA inspector controls (`#play`, `#step`, `#background` light/checker/dark, `#layout` switching including `overworld`).
  5. Writes JSON report; writes PNGs ONLY when `SAVE_SCREENSHOTS=1`.
- `npm run test:phaser` (`node Tools/kit-tests/phaser-pack.mjs`): static MultiAtlas validation (dynamic required frames derived from `sprite-catalog.json`, 0 overlaps, valid pixels) + local HTTP server Playwright runtime smoke check across all 5 Rooms (`overworld`, `hall`, `elbow`, `puzzle`, `arena`) verifying 0 page errors, dynamic stats badge, baked wall textures, and defeating Boss Golem spawns 2 `loot_coin` items.

- [ ] **Step 1: Implement `Tools/kit-tests/visual.mjs` and upgrade `Tools/kit-tests/phaser-pack.mjs`**
- [ ] **Step 2: Update `package.json` test scripts** (`test:sim`, `test:visual`, `test:kit: "npm run build:preview && npm run test:sim && npm run test:visual"`, `test:phaser`, `test:godot`).
- [ ] **Step 3: Delete retired legacy files** (`manifest.json`, `manifest.json.meta`, `kit-data.js`, old `build-*.mjs`, 11 replaced `kit-tests/*.mjs`) and update `Tools/README.md` & `README.md`.
- [ ] **Step 4: Run FULL end-to-end verification suite (fresh output, zero skipped gates):**
  1. `python3 Tools/build_prototype_kit.py`
  2. `python3 -m unittest Tools/kit-tests/test_geometry.py -v`
  3. `python3 Tools/kit-tests/native_art.py`
  4. `npm run test:kit` (`build:preview` + `test:sim` + `test:visual`)
  5. `npm run test:phaser` (`build:phaser` + static atlas + Playwright Phaser runtime smoke)
  6. `npm run test:godot` (`build:godot` + real Godot headless import + `validate.gd`)
  7. Unity `.meta` pairing audit under `Assets/` (`0` orphan, `0` missing) and `git status` sanity check.
  Expected: Every single command exits `0` with 0 failures!

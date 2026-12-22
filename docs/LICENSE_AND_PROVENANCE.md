# License, Pixel Fidelity & Provenance Ledger

This document consolidates the licensing scope, clean-room originality statement, pixel-preservation guarantees, and automated SHA-256 provenance ledger for **NLI Soft Fantasy ARPG** (`soft-fantasy-arpg-assets`).

---

## 1. Visual Style Lock & Clean-Room Independence

- **Style Identifier:** `NL-ARPG-SOFT-766DF2B7` — warm, glossy clay/ceramic toy-diorama 2D Action RPG art inspired by the miniature tabletop aesthetic of *The Legend of Zelda: Link's Awakening* (Switch).
- **Clean-Room Assets:** Every sprite, tile, animation sheet, UI panel, and VFX flipbook in this repository was generated specifically for this pack. **No downloaded third-party asset pack files (such as PixelFrog, Tiny Swords, or Nintendo textures) are included**, and this repository is not an official extension or endorsement of any third-party asset pack.
- **Repository Scope:** This repository distributes art assets, calibration metadata, Tiled level templates, and standalone pure-ESM Phaser 4 runtime SDK helpers (`Prototypes/PhaserDungeon/sdk/` → `dist/phaser/`). External game code (such as `pyquest`) consumes `dist/phaser/` cleanly via opt-in `--sync-to` or local package import.

---

## 2. Usage & Distribution Terms

- **Commercial & Indie Game-Dev License:** Full royalty-free game-development license terms are published in [`LICENSE-ASSETS.txt`](../LICENSE-ASSETS.txt) (unlimited commercial & non-commercial games, modification & atlas packing permitted; standalone asset-pack redistribution prohibited).
- **Derived Runtime Exports:** WebGL-packed textures (`Prototypes/PhaserDungeon/assets/`, `dist/phaser/`) and `overview.png` are deterministically derived via Python Pillow (`Image.Resampling.LANCZOS`) from the native source assets under `Assets/`. Source PNG/JPG files under `Assets/` are never destructively modified, re-quantized, or downscaled in place.
- **Third-Party Runtime Dependencies:**
  - Interactive showcase loads **Phaser `4.3.0`** (MIT License) via CDN or local `node_modules/phaser` during automated testing.
  - Build/verification tools use standard Python (`Pillow`, `numpy`, `scipy`) and Node.js (`playwright` for headless smoke tests).

---

## 3. Two-Tier SHA-256 Provenance Ledger

Every delivered asset in the repository is traceable through two complementary provenance archives:

### Tier A — Curated Base Pack Subset (`Assets/NLI_SoftFantasy_ARPG/`)
- **Scope:** `116` deduplicated native static PNG sprites (`Sprites/`) + style lock files (`Style/`), referenced directly with zero file duplication by the unified diorama catalog (`sprite-catalog.json`, verified by SHA-256 on every `native_art.py` run). Superseded/duplicate legacy sprites, Unity `.meta`/`.prefab`/Editor files, and pre-redraw comparison logs were retired post-`v1.0.0` (preserved in git history at tag `v1.0.0` prior to history compaction).

### Tier B — Curated Toy-Diorama Kit (`Assets/NLI_Prototype_Kit/`)
- **Automated Gate:** [`Tools/kit-tests/native_art.py`](../Tools/kit-tests/native_art.py) auto-discovers every phase manifest JSON under `Assets/NLI_Prototype_Kit/Documentation/` and verifies byte-exact SHA-256 hashes, clean `Assets/` tree hygiene (`0` stray `.meta`/`.prefab` files), alpha-edge cleanliness (`canvasEdgeMaxAlpha <= 8`), foot-anchor accuracy (`< 1e-6` px), seamless tile continuity (`MAE <= 18.0`), and 4×4 Wang corner autotile continuity (`MAE <= 2.0`).
- **Verified Kit Provenance Manifests (`27` auto-discovered JSON files, `240` SHA-256 records — `1:1` with all `240` active sprites/tiles/sheets in `Assets/NLI_Prototype_Kit/Sprites/`):**
  - Core Prototype Kit & Hero/Dungeon Foundations (`generation-records.json`, `round2/3/5-generation.json`, `diorama-art.json`, `atmosphere-vfx-art.json`, `combat-art.json`, `directional-combat-art.json`, `quest-art.json`)
  - **P0 Seamless Tiles & Dungeon Extensions:** certified base tiles, dirt path, cliff wall & stairs, turquoise water shoreline & waterfall, abyssal pit, cracked wall, locked/boss doors & modular connectors
  - **P1 Core Animated Actors:** Boss Golem 4-state sheets, Cave Bat flap, Elder idle/talk, Hero 4-way breathing idle, shield block, lift/carry & defeat
  - **P2.1–P2.2 Enemies, 4-Way Motion, Biomes & VFX:** Boar, Goblin, Mushroom, Skeleton, Boss Crimson Knight (side + North/South sheets), Beach / Deep Forest / Mountain Crag biome tiles & props, and 5 multi-frame VFX flipbooks
  - **P2.3 Walkable Interiors & Town NPCs:** [`p2-3-interiors-npcs.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-3-interiors-npcs.json) (`12` records: wood floor, plaster wall face & cap, 6 cottage props, Shopkeeper / Blacksmith / Villager 4f sheets)
  - **P2.4 Wandering Town NPCs & Blacksmith Forge:** [`p2-4-wandering-npcs-forge.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-4-wandering-npcs-forge.json) (`11` records: workshop stone floor, 4-way Villager & Town Guard walk/idle sheets, Forge furnace, anvil, weapon rack, inn stove, potted plant)
  - **P2.5 Village Inn & 4-Way Shopkeeper / Blacksmith Cast:** [`p2-5-village-inn-evening.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-5-village-inn-evening.json) (`8` records: 4-way Shopkeeper & Blacksmith walk sheets, tavern bar, banquet feast table, cider cask rack, candle chandelier)
  - **P2.6 + v1.1 + v1.4 + v1.5 Tiled Wang Corner Autotiles:** [`p2-6-wang-autotiles.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-6-wang-autotiles.json) (`14` records: deterministic `4×4` Wang corner transition sheets including `Grass↔CobblePlaza`, `Floor↔VolcanicBasalt`, `MountainSlate↔FrostSnow`, and `Floor↔AstralObsidian`, synthesized read-only from the certified base tiles via [`Tools/build_wang_autotiles.py`](../Tools/build_wang_autotiles.py))
  - **P2.7 Hero Action Clips, Wandering Elder, Arcane Mage & Braziers:** [`p2-7-hero-actions-mage-braziers.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-7-hero-actions-mage-braziers.json) (`10` records: 4-way Hero bow/jump/swim, 4-way Elder walk, 4-way Arcane Mage + pulsing orb VFX, unlit & 3f lit dungeon braziers)
  - **P2.8 Portraits, Royal Shrine Sanctum & Weather FX:** [`p2-8-portraits-sanctum-weather.json`](../Assets/NLI_Prototype_Kit/Documentation/p2-8-portraits-sanctum-weather.json) (`12` records: 6 painted bust portraits for Hero & all 5 Town NPCs, certified seamless Sanctum marble floor & horizontal wall face, plus Sanctum altar, stained-glass sunbeam window, blessing statue & fluted pillar)
  - **v1.1 Multi-Elevation Cliffs, 1-Way Ledge & Rope Bridges:** [`v1-1-elevation-cliffs-bridges.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-1-elevation-cliffs-bridges.json) (`6` records: 1-way jumpable south grassy cliff ledge, modular SW/SE outer cliff corner, straight cliff face segment, carved mossy waterfall mouth, and horizontal + vertical hemp-rope suspension bridges)
  - **v1.2 Dungeon Gadgets, Multi-Frame Hero Actions & 3rd Boss:** [`v1-2-dungeon-gadgets-boss.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-2-dungeon-gadgets-boss.json) (`14` records: 4-way Hero swim stroke & bow release companion sheets, 2f Hero Item-Get hold-overhead, returning Boomerang item, smashable terracotta Clay Pot + 4f pot-shards VFX flipbook, cracked collapsing floor slab, weighted/timed hourglass switch, pushable owl-knight stone statue, straight + 90-degree curved minecart rails, Ancient Moss Guardian 3rd biome boss idle/attack sheets, and animated Mimic Chest miniboss sheet)
  - **v1.3 Living Environment Animations & Menu/Keycap/Emotion UI:** [`v1-3-living-world-ui.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-3-living-world-ui.json) (`14` records: 3f wind-swaying tree canopy, 3f wind-swaying meadow wildflowers, 4f hearth fire flicker & chimney smoke puff sheet, 3f chest opening sequence sheet, painted `E` / `SPACE` / `ABXY` input prompt icons, Dungeon Map / Compass / Boss Key relic icons, 9-sliceable title/save-slot banner panel, Hero Determined & Surprised bust portraits, and Elder Happy bust portrait; paired with deterministic procedural Opus-in-OGG foley audio generated by [`Tools/build_foley_audio.py`](../Tools/build_foley_audio.py))
  - **v1.4 Late-Game Frost/Obsidian Biomes, Astral Archmage Boss, Remaining Town NPC Emotions & Musical Stings:** [`v1-4-lategame-archmage-emotions.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-4-lategame-archmage-emotions.json) (`8` records: certified seamless `Tile_Frost_Snow.jpg` & `Tile_Astral_Obsidian.jpg`, 8-frame dedicated 4th caster boss `Boss_Astral_Archmage_Idle_4f.png` & `Boss_Astral_Archmage_Cast_4f.png`, and remaining 4 Town NPC emotion portraits `UI_Portrait_Shopkeeper_Happy.png`, `UI_Portrait_Blacksmith_Proud.png`, `UI_Portrait_Villager_Excited.png`, `UI_Portrait_TownGuard_Alert.png`; paired with 4 Zelda-style orchestrated Opus-in-OGG musical stings in [`Tools/build_foley_audio.py`](../Tools/build_foley_audio.py))
  - **v1.5 Segmented Moldorm Serpent Boss, Cobblestone Plaza & Volcanic Forge Biomes, Living Dungeon Torches & Classic Zelda Collectibles:** [`v1-5-serpent-plaza-volcanic-relics.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-5-serpent-plaza-volcanic-relics.json) (`9` records: certified seamless `Tile_Cobble_Plaza.jpg` & `Tile_Volcanic_Basalt.jpg`, 8-frame multi-segment 5th boss `Boss_Serpent_Head_4f.png` & `Boss_Serpent_Segments_4f.png`, 4-frame flickering dungeon wall sconce `Prop_Dungeon_Torch_Lit_4f.png`, and 4 classic Zelda progression collectibles `Item_Heart_Container.png`, `Item_Heart_Piece.png`, `Item_Pegasus_Boots.png`, `Item_Rocs_Feather.png`)
  - **v1.6 Royal Crowned Slime King & Celestial Astral Dragon Bosses, Koholint Owl Statue & Living Plaza/Campfire Props:** [`v1-6-bosses-plaza-volcanic-props.json`](../Assets/NLI_Prototype_Kit/Documentation/v1-6-bosses-plaza-volcanic-props.json) (`7` records: 8-frame 6th boss `Boss_Slime_King_Idle_4f.png` & `Boss_Slime_King_Jump_4f.png`, 8-frame 7th boss `Boss_Astral_Dragon_Idle_4f.png` & `Boss_Astral_Dragon_Attack_4f.png`, carved stone `Prop_Owl_Statue.png`, 3-frame `Prop_Plaza_Fountain_3f.png`, and 4-frame `Prop_Campfire_Lit_4f.png`; paired with 32-cue Opus-in-OGG audio kit in [`Tools/build_foley_audio.py`](../Tools/build_foley_audio.py) and storefront media builder [`Tools/build_storefront_media.py`](../Tools/build_storefront_media.py))

---

## 4. Legacy Retirement & Active Geometry Boundary ([`ADR-0003`](adr/0003-asset-pack-and-phaser-first-focus.md))

Following the `v1.0.0` Phaser 4 release, the superseded legacy prototypes (`Prototypes/DungeonWalk/`, `Prototypes/GodotImport/`), legacy `manifest.json`, pre-production `Samples/`, and unreferenced draft/duplicate sprites were retired from the active tree (preserved in git history at tag `v1.0.0`). [`Tools/wall_geometry.py`](../Tools/wall_geometry.py) remains active as the deterministic classic `12×8` diorama wall compiler imported by [`Tools/export_phaser_pack.py`](../Tools/export_phaser_pack.py).

# Soft Fantasy Diorama ARPG — Complete Top-Down 2D Toy-Diorama Pack (`v1.6.0`)

> **Tagline (itch.io Short Description):**
> *Hand-crafted Switch Link's Awakening–inspired toy-diorama ARPG pack: 21 certified seamless biomes, 14 Wang 4×4 autotiles, 7 animated bosses, 4-way hero & town NPCs, walkable interiors, painted UI, 32 Opus audio cues, 9 turnkey Tiled `.tmj` maps & a `< 3.5 MB` Phaser 4 ESM SDK!*

---

## What's Inside (`v1.6.0-curated-diorama-pack`)

### 1. Certified Seamless Biomes & 14 Turnkey `4×4` Wang Autotile Sets
- **21 Certified Seamless Floor/Wall Tiles** (`1024×1024` RGB, toroidal edge-wrap verified `MAE ≈ 0`):
  - Overworld: Emerald Grass, Dirt Path, Cobblestone Plaza, Animated Shoreline Water, Warm Beach Sand, Deep Forest Moss, Mountain Slate, Alpine Frost Snow.
  - Dungeons & Sanctums: Limestone Dungeon Floor, Carved Wall Face/Cap, Volcanic Forge Basalt, Astral Obsidian, Sanctum Marble, Abyssal Void.
  - Walkable Interiors: Warm Cottage Plank Floor, Cozy Interior Plaster Wall, Stone Hearth Flagstones.
- **14 Certified `4×4` Corner Wang Autotile Sheets** (`221` terrain tiles in `diorama-terrain.tsx` with 3 native Tiled Wang Sets: `Overworld Terrains`, `Dungeon Terrains`, `Interior Terrains`) — paint winding roads, sandy beaches, cobblestone town plazas, snow-capped mountain ridges, volcanic calderas, and astral sanctums directly in **Tiled 1.10 / 1.11+** with zero seams!

### 2. Expressive 4-Directional Hero, Living Town NPCs & 7 Distinct Boss Archetypes
- **Hero Complete Action Suite (4-Directional):** Idle, Walk, Sword Combo, Spin-Slash, Shield Guard, Crate/Statue Push, Power-Bracelet Lift & Carry, Bow Aim/Shoot, Roc's Feather Jump, Swim, Item-Get Fanfare Pose, and Defeat.
- **5 Animated 4-Way Wandering Town NPCs + Emotion Portraits:** Elder, Shopkeeper, Blacksmith, Villager, and Town Guard — each with idle, talk, 4-way walk cycles, and calibrated expression portraits (`neutral`, `happy`, `proud`, `excited`, `alert`, plus Hero `determined` & `surprised`).
- **7 Distinct Animated Boss Archetypes** (zero silhouette reuse across chapters!):
  1. **Royal Crowned Slime King** (`idle`, `wobble`, `windup`, `leap`, `slam`, `hurt`)
  2. **Armored Moldorm Serpent** (segmented head + pulsing body + weak-point glowing tail)
  3. **Ancient Moss Guardian** (forest monolith stomp & vine slam)
  4. **Crimson Knight** (shielded guard, directional walk, cleave & stagger)
  5. **Stone Golem Titan** (shockwave windup, ground slam & hurt)
  6. **Astral Archmage** (hovering cosmic caster with starlight orb barrages)
  7. **Celestial Astral Dragon** (wing-flared starfire breath, sweeping claw arc & hover)
- **8 Classic Overworld & Dungeon Enemies:** Slime, Goblin, Wild Boar, Skeleton, Arcane Mage, Hopper Mushroom, Orbiting Bat, and Ambush Chest Mimic.

### 3. Walkable Interiors, Elevation Cliffs, Interactive Props & Painted UI
- **Walkable Town Buildings & Interiors:** Cottage, Blacksmith Forge, Twilight Inn, Royal Sanctum, Market Stall, Village Well, **Animated Plaza Fountain (`3f`)**, **Animated Campfire (`4f`)**, **Koholint Owl Hint Statue**, glowing Hearths (`4f`), and Flickering Dungeon Wall Torches (`4f`).
- **Multi-Elevation Highlands Kit:** Modular cliff faces, corners, stairs, 1-way jumpable south ledges, animated cliff waterfalls, and horizontal/vertical rope bridges.
- **Classic Adventure Collectibles & Dungeon Gadgets:** Sword, Shield, Bow, Boomerang, Bombs, Heart Container, Piece of Heart, Pegasus Boots, Roc's Feather, Potions, Keys, Chests (`3f` open sequence), Cracked Walls, Crumbling Floors, Movable Statues, Timed & Crystal Switches.
- **Painted Toy-Diorama UI & Input Prompts:** Parchment/stone 9-slice frames, minimap chrome, hearts (`full`/`half`/`empty`), boss bar, save-slot panel, and `E` / `SPACE` / `ABXY` prompt badges.

### 4. Built-In Opus-in-OGG Audio Sub-Pack (`32` Cues, `< 220 KB`)
- **20 Physical-Modeled Foley One-Shots:** sword slash, spin slash, impact hit, shield block, bow, boomerang, bomb fuse, explosion, pot smash, chest open, gem pickup, key jingle, stone door, water swim, floor crumble, mimic chomp, Pegasus dash, Roc jump, spin charge ready, and boss roar.
- **6 Musical Stings:** Puzzle Secret, Item Fanfare, Boss Intro, Inn Rest, Victory Clear, and Game Over.
- **6 Zero-Click `3.0s` Seamless Biome Ambient Loops:** Village Breeze, Inn Hearth, Dungeon Echo, Ocean Surf, Alpine Wind, and Volcanic Forge.

### 5. Turnkey Tiled Project (`9` `.tmj` Maps) + Zero-DOM Phaser 4 ESM SDK
- **9 Ready-to-Open Tiled `.tmj` Sample Maps:** `sample-overworld.tmj`, `sample-town-plaza.tmj`, `sample-highlands.tmj`, `sample-dungeon.tmj`, `sample-volcanic-sanctum.tmj`, `sample-interior.tmj`, `sample-forge.tmj`, `sample-inn.tmj`, `sample-sanctum.tmj` + `diorama.tiled-project`.
- **Two-Tier WebP MultiAtlas Architecture:**
  - **Core Fast-Boot Tier (`diorama-core-pack.json`):** `< 3.5 MB` WebP across `2` leading pages (Hero, NPCs, HUD/Portraits, Items, VFX & core props) for instant web boot!
  - **Full Pack (`diorama-pack.json`):** Complete biomes, all 7 bosses, buildings & interiors with strict TypeScript `.d.ts` definitions (`DioramaAssetId`, `DioramaAnimKey`) and 6 zero-DOM Phaser 4.3+ SDK modules (`diorama-phaser.js`, `wall-baker.js`, `tiled-loader.js`, `fx-kit.js`, `hud-kit.js`, `audio-kit.js`).

---

## Technical Specs

| Metric | Value |
| --- | --- |
| Grid Cell Size | `64×64 px` (`2×` retina atlas density) |
| Source Artwork | Full-resolution transparent RGBA PNGs + `1024×1024` seamless JPGs |
| Certified Wang Autotiles | `14` `4×4` sheets (`221` terrain GIDs, `H_MAE = 0.000, V_MAE = 0.000`) |
| Turnkey Tiled Maps | `9` `.tmj` maps + `diorama-terrain.tsx` + `diorama-objects.tsx` |
| Audio Sub-Pack | `32` Opus-in-OGG files (`20` SFX + `6` Stings + `6` Biome Loops) |
| Phaser 4 SDK | Pure ESM (`@nli/diorama-phaser-sdk`), WebGL + Canvas fallback, full `.d.ts` |
| License | Royalty-Free Commercial & Indie Game Development (`LICENSE-ASSETS.txt`) |

---

## Recommended itch.io Metadata & Tags
- **Category:** Game Assets → 2D → Tilesets & Sprites
- **Tags:** `top-down`, `zelda`, `arpg`, `2d-assets`, `tileset`, `autotile`, `tiled`, `phaser`, `fantasy`, `diorama`
- **Included Storefront Media (`dist/itch-io/`):**
  - `cover-630x500.png` (Cover Thumbnail)
  - `01-village-cobble-plaza.png` — Mabe-style Village Plaza, Fountain & Town NPCs
  - `02-highlands-elevation.png` — Highlands Cliffs, Snowcaps, Waterfalls & Hero Moveset
  - `03-walkable-interiors-npcs.png` — Walkable Interiors, Hearths & Painted UI Chrome
  - `04-dungeon-bosses-gadgets.png` — All 7 Animated Bosses, Collectibles & Living Torches
  - `05-tiled-wang-inspector.png` — 14 Wang Autotiles, 9 Tiled `.tmj` Maps & Phaser 4 SDK
  - `showcase-reel.gif` — Animated Living-World & Boss Showcase Loop

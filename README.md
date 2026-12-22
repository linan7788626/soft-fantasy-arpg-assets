# Soft Fantasy ARPG Assets

**NLI Soft Fantasy ARPG** — a warm, clay/ceramic *Link's Awakening* (Switch)–inspired **2D toy-diorama Action RPG asset pack**, paired with a standalone **Phaser 4 (`4.3.0`, WebGL) Consumer SDK** (`@nli/diorama-phaser-sdk` with Core & Full WebP tiers), **Tiled (`diorama.tiled-project` / `.tsx` / `.tmj`)** multi-elevation level-authoring bundle (`9` turnkey `.tmj` maps), interactive **19-room Play Showcase + Pack Inspector**, unified offline [`preview.html`](preview.html) catalog, deterministic **itch.io storefront media generator** (`npm run build:storefront`), explicit commercial asset license ([`LICENSE-ASSETS.txt`](LICENSE-ASSETS.txt)), and storefront `.zip` release builder.

![Pack style overview — Overworld Village & Biomes, Walkable Interiors & Blacksmith Forge, Dungeons, Bosses, VFX & Painted HUD](overview.png)

- **Curated Diorama Kit Version:** `1.6.0-curated-diorama-pack`
- **Visual Style Lock:** `NL-ARPG-SOFT-766DF2B7` — warm ceramic/clay toy-diorama painterly art (`64px` logical cell PPU, `pixelPostprocessing: "none"`)
- **Unified Curated Inventory:** **`356` unique native files** (`161` kit assets including `21` certified seamless tiles, `14` certified `4×4` Wang corner autotile sheets, `6` modular cliff/ledge/bridge props, `6` classic Zelda dungeon gadget/rail props, **Koholint Owl Hint Statue**, Boomerang, `4` classic Zelda collectibles & relics — Heart Container, Piece of Heart, Pegasus Boots, Roc's Feather — `14` menu/keycap/relic/emotion-portrait UI assets & `6` base painted dialog portraits completing emotion expressions for all 6 speakers + `116` SHA-256 deduplicated curated legacy assets + `9` hero clip sheets + `70` animated actor/boss/living-world/terrain/prop/VFX sheets featuring **all 7 distinct boss archetypes** — **Royal Crowned Slime King**, **Celestial Astral Dragon**, **Segmented Moldorm Serpent**, **Astral Archmage**, **Ancient Moss Guardian**, **Crimson Knight**, and **Stone Golem** — plus **3f Village Plaza Fountain**, **4f Animated Campfire**, and **4f flickering Dungeon Wall Torch**; `8` graduated static stand-in actor refs are excluded from runtime MultiAtlas packing)
- **Phaser 4 (`4.3.0`) WebP Consumer SDK (`dist/phaser/`):**
  - **Full Pack (`diorama-pack.json`):** **`557` calibrated frames** across `5` MultiAtlas pages + **`21` certified seamless `TileSprite` textures** (`+Cobble Plaza`, `+Volcanic Basalt`, `+Frost Snow`, `+Astral Obsidian`) + **`221` Tiled Wang terrain tiles (`3` native `<wangsets>`, `diorama.tiled-project`, `9` turnkey `.tmj` sample maps including `sample-town-plaza.tmj` & `sample-volcanic-sanctum.tmj`; GIDs `1..221` 100% backwards-compatible)** + **`171` animations** in **`5.95 MB` WebP** (`97.8%` smaller than `267.50 MB` raw kit)
  - **Core Fast-Boot Pack (`diorama-core-pack.json`):** **`330` frames** (Hero with multi-frame bow/swim & 2f Item-Get, all 5 Town NPCs, HUD, Keycaps, Relic icons & all **13 Portraits/Emotions**, Items including Boomerang, Heart Container, Piece of Heart, Pegasus Boots & Roc's Feather, VFX including pot shards & core interactive props) sharing the leading `2` WebP pages (zero file duplication) + `7` Core tiles + `79` Core animations in **`2.91 MB` WebP**
  - **Opt-In Foley, Musical Stings & Biome Ambience Sub-Pack (`dist/phaser/audio/` + `sdk/audio-kit.js`):** **`20` physical-modeled Opus-in-OGG SFX one-shots** (`+dash`, `+jump`, `+charge_ready`, `+boss_roar`) **+ `6` Zelda-style orchestrated musical stings** (`puzzle_secret`, `item_fanfare`, `boss_intro`, `inn_rest`, `victory_clear`, `game_over`) **+ `6` zero-click seamless `3.0s` biome ambient loops** (`village_breeze`, `inn_hearth`, `dungeon_echo`, `ocean_surf`, `alpine_wind`, `volcanic_forge`) in **`180.5 KB` total**, with automatic WebAudio synth fallback (`sfx-cues.json`)
- **中文快速上手指南:** See [`README_START_HERE.md`](README_START_HERE.md) · **Commercial License:** [`LICENSE-ASSETS.txt`](LICENSE-ASSETS.txt) · **Storefront Copy:** [`docs/STOREFRONT_ITCH_IO.md`](docs/STOREFRONT_ITCH_IO.md) · **Provenance Ledger:** [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md)

---

## Quick Start — Phaser 4 (`4.3.0`) Consumer SDK (`pyquest` / Vite)

Every `npm run build:phaser` generates a zero-DOM, pure-ESM consumer bundle under `dist/phaser/` (`@nli/diorama-phaser-sdk`) with strict TypeScript definitions (`diorama-phaser.d.ts`) and embedded-tileset Tiled `.tmj` maps.

### 1. Build or Sync into Your Game Repo

```bash
# Build catalog, showcase PNG MultiAtlas, Tiled bundle & dist/phaser/ WebP SDK
npm run build:phaser

# One-step sync into ../pyquest/public/assets/diorama/
npm run sync:pyquest

# Or sync into any custom Vite/Phaser 4 public directory
python3 Tools/export_phaser_pack.py --sync-to /path/to/your-game/public/assets/diorama
```

### 2. Load & Build a Tiled Room with Tilt-Shift, PointLights & Wandering NPCs

```js
import {
  preloadDioramaPack,
  loadDioramaTilesFromPack,
  registerDioramaAnims,
  createActorSprite,
} from './assets/diorama/diorama-phaser.js';
import { buildDioramaTiledRoom, updateTiledNpcWander } from './assets/diorama/tiled-loader.js';
import { applyDioramaCameraFX, createDioramaPointLightRig } from './assets/diorama/fx-kit.js';
import { createDioramaHud } from './assets/diorama/hud-kit.js';

// In preload():
preloadDioramaPack(this, { baseUrl: 'assets/diorama' });
this.load.image('diorama-terrain', 'assets/diorama/tiled/diorama-terrain.png');
this.load.tilemapTiledJSON('sample-forge', 'assets/diorama/tiled/sample-forge.tmj');

// In create():
const pack = this.cache.json.get('diorama-pack');
loadDioramaTilesFromPack(this, pack, {
  baseUrl: 'assets/diorama',
  start: true,
  onComplete: () => {
    registerDioramaAnims(this, pack);
    this.lightRig = createDioramaPointLightRig(this, { depth: 6.5 });
    this.room = buildDioramaTiledRoom(this, pack, {
      mapKey: 'sample-forge',
      pointLightRig: this.lightRig,
      cameraFx: true,
    });
    this.hero = createActorSprite(this, pack, this.room.playerSpawn.x, this.room.playerSpawn.y, 'hero_idle_south_0');
  },
});

// In update(time, delta):
this.lightRig?.update(time / 1000);
updateTiledNpcWander(this.room.actors, delta / 1000, { playerX: this.hero.x, playerY: this.hero.y });
```

See [`Prototypes/PhaserDungeon/sdk/starter-scene-example.js`](Prototypes/PhaserDungeon/sdk/starter-scene-example.js) for a full Arcade Physics starter scene and [`Prototypes/PhaserDungeon/README.md`](Prototypes/PhaserDungeon/README.md) for SDK module details.

### 3. Run the Interactive 19-Room Showcase & Pack Inspector

```bash
# Build derived showcase MultiAtlas & Tiled bundle first after a fresh clone
npm run build:phaser
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# Open http://localhost:8080
```

- **Play Showcase (19 Rooms):** Overworld village, Forest Wilds, Hall, Elbow, Puzzle, Slime Arena, Abyssal Crypt, Scrolling Tiled Wilds (`20×14`) & Tiled Sanctum (`16×12`), Beach (Moldorm Serpent), Deep Forest (Moss Guardian), Mountain Crag (Astral Archmage, `alpine` ambience), Cottage Interior, Blacksmith Forge, Twilight Village Inn, Royal Shrine Sanctum, Multi-Elevation Highlands (`20×14`, `sample-highlands.tmj`), **Town Cobblestone Plaza (`20×14`, `sample-town-plaza.tmj`, 3f Fountain, 4f Campfire, interactive Owl Hint Statue & Royal Crowned Slime King boss)**, and **Volcanic Dragon Sanctum (`16×12`, `sample-volcanic-sanctum.tmj`, `volcanic` ambience, flickering wall torches, Owl Hint Statue & Celestial Astral Dragon boss)**.
- **Pack Inspector:** Toggleable live browser with category filters + `Anim Sheets` (`70` sheets), `5` backdrops, `Scale Lineup`, `3×3 Tile Wrap` seam verifier, `4×4` Wang previews (`14` sheets), and 4-way frame-by-frame animation scrubber.
- **Unified Offline Asset Catalog:** Open [`preview.html`](preview.html) (`155.9 KB`, covers all `356` curated files + canvas animation player) directly from disk without a server.

---

## Repository Layout

```text
soft-fantasy-arpg-assets/
├─ LICENSE-ASSETS.txt               # Commercial & indie game-dev royalty-free asset license
├─ overview.png                     # Auto-composed 1920×960 storefront showcase banner (npm run build:overview)
├─ README.md                        # English storefront & quick-start guide (this file)
├─ README_START_HERE.md             # Chinese quick-start guide (Phaser 4 SDK + Unity base pack)
├─ ASSETS_ROADMAP.md                # Link's Awakening visual spec, inventory baseline, and P0–P3 slices
├─ GLOSSARY.md                      # Canonical domain vocabulary
├─ preview.html                     # Unified offline catalog for all 356 curated files + canvas anim player (npm run build:catalog-html)
├─ package.json                     # Build, storefront media, sync & QA scripts
├─ docs/
│  ├─ LICENSE_AND_PROVENANCE.md     # License terms, style lock & full SHA-256 provenance ledger
│  ├─ STOREFRONT_ITCH_IO.md         # Copy-ready itch.io storefront page copy & feature matrix
│  └─ adr/                          # Architecture Decision Records (ADR-0001..0003)
├─ Assets/
│  ├─ NLI_SoftFantasy_ARPG/         # Curated legacy source sprites (116 deduplicated PNGs + style lock)
│  └─ NLI_Prototype_Kit/            # Curated diorama kit (240 active native sprites/tiles/anim sheets, world-spec & catalog)
├─ Prototypes/
│  └─ PhaserDungeon/                # ★ Active Phaser 4 (4.3.0) Showcase, Pack Inspector & Pure-ESM SDK (`assets/` built via `npm run build:phaser`, gitignored)
├─ dist/phaser/                     # Generated @nli/diorama-phaser-sdk WebP + Tiled bundle (gitignored)
├─ dist/itch-io/                    # Generated itch.io cover, 5 1920x1080 showcase boards & animated reel (npm run build:storefront, gitignored)
└─ Tools/                           # Catalog builder, Pillow MultiAtlas/Tiled exporter, overview composer & QA tests
```

---

## Verification & Quality Gates

All asset builds are non-destructive: source PNG/JPG files under `Assets/` remain byte-identical.

```bash
npm run build:wang                    # Deterministically regenerate the 14 certified 4×4 Wang corner autotile sheets
npm run build:phaser                  # Rebuild sprite-catalog.json, MultiAtlas, Core/Full WebP SDK, Tiled <wangsets> & Foley/Stings .ogg audio
npm run build:audio                   # Regenerate 16 foley SFX + 4 musical stings + 4 seamless biome ambient .ogg loops (127.6 KB Opus-in-OGG)
npm run build:overview                # Regenerate root overview.png storefront banner
npm run build:catalog-html            # Regenerate unified offline preview.html catalog (< 200 KB)
npm run build:release                 # Package storefront release archive dist/soft-fantasy-diorama-arpg-v1.5.0.zip
python3 Tools/kit-tests/native_art.py # Provenance (233/233 across 26 files), edge alpha, foot anchors, 21 tiles + 14 Wang sheets & clean Assets tree
npm run test:sim                      # Zero-Phaser sim.js, wall-baker.js, tiled-loader.js, hud-kit.js, fx-kit.js & audio-kit.js tests (36/36; requires build:phaser)
npm run test:phaser                   # Full build + headless Chromium Phaser 4.3 WebGL runtime (17 rooms), audio decode, Core tier & Inspector suite
```

---

See [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md), [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md), [`GLOSSARY.md`](GLOSSARY.md), and [`Tools/README.md`](Tools/README.md) for full details.

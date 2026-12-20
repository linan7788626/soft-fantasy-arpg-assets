# Soft Fantasy ARPG Assets

**NLI Soft Fantasy ARPG** — a warm, clay/ceramic *Link's Awakening* (Switch)–inspired **2D toy-diorama Action RPG asset pack**, paired with a standalone **Phaser 4 (`4.3.0`, WebGL) Consumer SDK** (`@nli/diorama-phaser-sdk` with Core & Full WebP tiers), **Tiled (`.tsx` / `.tmj`)** level-authoring bundle, interactive **16-room Play Showcase + Pack Inspector**, unified offline [`preview.html`](preview.html) catalog, storefront `.zip` release builder, and the preserved **Unity `v0.2.1` base pack** (`224` static sprites + prefabs).

![Pack style overview — Overworld Village & Biomes, Walkable Interiors & Blacksmith Forge, Dungeons, Bosses, VFX & Painted HUD](overview.png)

- **Curated Diorama Kit Version:** `1.0.0-curated-diorama-pack` (Base Unity Pack `v0.2.1` preserved byte-for-byte)
- **Visual Style Lock:** `NL-ARPG-SOFT-766DF2B7` — warm ceramic/clay toy-diorama painterly art (`64px` logical cell PPU, `pixelPostprocessing: "none"`)
- **Unified Curated Inventory:** **`290` unique native files** (`117` kit assets including `6` certified `4×4` Wang corner autotile sheets & `6` painted NPC/Hero dialog portraits + `116` SHA-256 deduplicated curated legacy assets + `9` hero clip sheets + `48` animated actor/terrain/prop/VFX sheets)
- **Phaser 4 (`4.3.0`) WebP Consumer SDK (`dist/phaser/`):**
  - **Full Pack (`diorama-pack.json`):** **`451` calibrated frames** across `4` `2048×2048` MultiAtlas pages + **`17` certified seamless `TileSprite` textures** + **`105` Tiled Wang terrain tiles (`2` native `<wangsets>`, `6` sample `.tmj` maps)** + **`127` animations** in **`4.83 MB` WebP** (`98.0%` smaller than `238.83 MB` raw kit)
  - **Core Fast-Boot Pack (`diorama-core-pack.json`):** **`297` frames** (Hero, all 5 Town NPCs, HUD & 6 Portraits, Items, VFX & core interactive props) sharing the leading `2` WebP pages (zero file duplication) + `7` Core tiles + `75` Core animations in **`2.68 MB` WebP**
- **中文快速上手指南:** See [`README_START_HERE.md`](README_START_HERE.md) · **License & Provenance Ledger:** See [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md)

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

### 3. Run the Interactive 16-Room Showcase & Pack Inspector

```bash
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# Open http://localhost:8080
```

- **Play Showcase (16 Rooms):** Overworld village (with enterable Cottage & Blacksmith Forge doorways, Hero bow/jump/swim & wandering NPCs), Forest Wilds, Hall, Elbow, Puzzle (with ranged Arcane Mage & interactive dungeon braziers), Slime Arena, Abyssal Crypt, Scrolling Tiled Wilds (`20×14`, with enterable Village Inn doorway) & Tiled Sanctum (`16×12`), Beach, Deep Forest (with enterable Royal Shrine Sanctum doorway), Mountain Crag, Cottage Interior (`12×8`), Blacksmith Forge (`12×8`), Twilight Village Inn (`12×8`, auto evening candlelight), and Royal Shrine Sanctum (`12×8`, marble floor, altar/sunbeam/statue props & golden sunmotes weather FX), with live Day/Evening/Night lighting, Diorama Weather FX (`#weather-btn`), and 6 speaker-matched painted dialog portraits.
- **Pack Inspector:** Toggleable live browser with category filters + `Anim Sheets` (`48` sheets), `5` backdrops, `Scale Lineup`, `3×3 Tile Wrap` seam verifier, `4×4` Wang previews, and 4-way frame-by-frame animation scrubber.
- **Unified Offline Asset Catalog:** Open [`preview.html`](preview.html) (`128.8 KB`, covers all `290` curated files + canvas animation player) or [`Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html`](Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html) (ZH base pack) directly from disk without a server.

---

## Repository Layout

```text
soft-fantasy-arpg-assets/
├─ overview.png                     # Auto-composed 1920×960 storefront showcase banner (npm run build:overview)
├─ README.md                        # English storefront & quick-start guide (this file)
├─ README_START_HERE.md             # Chinese quick-start guide (Phaser 4 SDK + Unity base pack)
├─ ASSETS_ROADMAP.md                # Link's Awakening visual spec, inventory baseline, and P0–P3 slices
├─ GLOSSARY.md                      # Canonical domain vocabulary
├─ preview.html                     # Unified offline catalog for all 290 curated files + canvas anim player (npm run build:catalog-html)
├─ package.json                     # Build, sync & QA scripts
├─ docs/
│  ├─ LICENSE_AND_PROVENANCE.md     # License terms, style lock & full SHA-256 provenance ledger
│  └─ adr/                          # Architecture Decision Records (ADR-0001..0003)
├─ Assets/
│  ├─ NLI_SoftFantasy_ARPG/         # Unity v0.2.1 base pack (224 static sprites + prefabs, preserved GUIDs)
│  └─ NLI_Prototype_Kit/            # Curated diorama kit sprites, anim sheets, tiles, world-spec & catalog
├─ Prototypes/
│  ├─ PhaserDungeon/                # ★ Active Phaser 4 (4.3.0) Showcase, Pack Inspector & Pure-ESM SDK
│  ├─ DungeonWalk/                  # [Frozen per ADR-0003] Legacy standalone HTML dungeon prototype
│  └─ GodotImport/                  # [Frozen per ADR-0003] Legacy Godot 4.x native sprite import trial
├─ dist/phaser/                     # Generated @nli/diorama-phaser-sdk WebP + Tiled bundle (gitignored)
└─ Tools/                           # Catalog builder, Pillow MultiAtlas/Tiled exporter, overview composer & QA tests
```

---

## Verification & Quality Gates

All asset builds are non-destructive: source PNG/JPG files under `Assets/` remain byte-identical.

```bash
npm run build:wang                    # Deterministically regenerate the 6 certified 4×4 Wang corner autotile sheets
npm run build:phaser                  # Rebuild sprite-catalog.json, MultiAtlas, Core/Full WebP SDK & Tiled <wangsets> bundle
npm run build:overview                # Regenerate root overview.png storefront banner
npm run build:catalog-html            # Regenerate unified offline preview.html catalog (< 200 KB)
npm run build:release                 # Package storefront release archive dist/soft-fantasy-diorama-arpg-v1.0.0.zip
python3 Tools/kit-tests/native_art.py # Provenance (183/183 across 22 files), edge alpha, foot anchors, 17 tiles + 6 Wang sheets & Unity .meta
npm run test:sim                      # Zero-Phaser sim.js, wall-baker.js, tiled-loader.js & fx-kit.js tests (28/28)
npm run test:phaser                   # Full build + headless Chromium Phaser 4.3 WebGL runtime, Core tier & Inspector suite
```

---

## Unity Base Pack (`Assets/NLI_SoftFantasy_ARPG`, v0.2.1)

The original 224-sprite Unity pack remains intact and byte-identical for Unity 2022.3 / Unity 6.0 projects:

1. Copy `Assets/NLI_SoftFantasy_ARPG` together with its sibling `.meta` file into your Unity project's `Assets/` folder.
2. Sprite and Prefab GUIDs are preserved for in-place upgrades (`100 PPU`, center pivot, Bilinear, Clamp, no compression).
3. Optional editor browser: **Tools → NLI Soft Fantasy → Open Asset Browser**.
4. Note that base-pack prefabs are static `SpriteRenderer` containers (no Animator/AI); for animated sheets, certified seamless tiles, and calibrated pivots, see [`Assets/NLI_Prototype_Kit/README.md`](Assets/NLI_Prototype_Kit/README.md) and [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md).

See [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md), [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md), [`GLOSSARY.md`](GLOSSARY.md), and [`Tools/README.md`](Tools/README.md) for full details.

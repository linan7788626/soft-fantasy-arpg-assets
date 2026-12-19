# Phaser 4 Showcase, Pack Inspector & Consumer SDK (`Prototypes/PhaserDungeon`)

基于统一精选《织梦岛》风格素材目录（[`sprite-catalog.json`](../../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json)）与纯 ESM `Dungeon Simulation` 构建的 **Phaser 4 (`4.3.0`, WebGL Beam)** 互动试玩展厅、**Pack Inspector**（素材检视器）及可复用消费端 SDK。架构与冻结边界参见 [`ADR-0003`](../../docs/adr/0003-asset-pack-and-phaser-first-focus.md)、[`GLOSSARY.md`](../../GLOSSARY.md) 与 [`ASSETS_ROADMAP.md`](../../ASSETS_ROADMAP.md)。

## 资源打包与独立消费包 (`dist/phaser/`)

运行以下命令可先编译统一目录（`npm run build:catalog`）并从原始素材无损派生（绝不修改 `Assets/` 原文件字节）Phaser 4 专用资源：

```bash
npm run build:phaser
```

管线由 [`Tools/build_kit_catalog.py`](../../Tools/build_kit_catalog.py) 与 [`Tools/export_phaser_pack.py`](../../Tools/export_phaser_pack.py)（`Pillow Image.Resampling.LANCZOS`，零 Chromium）组成，同时产出两套目标：

1. **展厅与检视器包 (`Prototypes/PhaserDungeon/assets/`)**：
   - 无损 PNG **Phaser 4 MultiAtlas**（`dungeon-atlas.json` + `dungeon-atlas-*.png`，`297` 个校准帧，均匀 `atlasDensity: 2.0`，自带脚底 `anchor` 锚点）。
   - `8` 张认证无缝 `TileSprite` 贴图（`floor.jpg`、`grass.jpg`、`wall_cap.jpg`、`wall_face.jpg`、`path_dirt.jpg`、`cliff_wall.jpg`、`water.jpg`、`dungeon_pit.jpg`）。
   - `dungeon-config.json`（`62` 组动画、`world-spec.json` 房间、`Compiled Wall Geometry`、`sfx-cues.json` 与 Pack Inspector 元数据）。
2. **轻量独立消费包 (`dist/phaser/`，约 `3.97 MB` WebP，减少 `97.9%`)**：
   - WebP MultiAtlas（`diorama-atlas.json` + `diorama-atlas-*.webp`）与 `tiles/*.webp`。
   - 精简运行时清单 `diorama-pack.json`（无 demo 关卡与 Inspector 冗余数据）。
   - 纯 ESM SDK [`sdk/diorama-phaser.js`](sdk/diorama-phaser.js) 与自动生成的严格 TypeScript 类型声明 [`sdk/diorama-phaser.d.ts`](sdk/diorama-phaser.d.ts)（含 `DioramaAssetId` / `DioramaFrameName` / `DioramaTileId` / `DioramaAnimKey` 联合类型）。

### 在自己的 Phaser 4 项目中接入

将 `dist/phaser/` 复制到你项目的静态目录（例如 `public/assets/diorama/`），只需 3 步：

```js
import {
  preloadDioramaPack,
  loadDioramaTilesFromPack,
  registerDioramaAnims,
  createActorSprite,
  createPropSprite,
  spawnDioramaVfx,
} from './assets/diorama/diorama-phaser.js';

class BootScene extends Phaser.Scene {
  preload() {
    preloadDioramaPack(this, { baseUrl: 'assets/diorama' });
  }
  create() {
    const pack = this.cache.json.get('diorama-pack');
    loadDioramaTilesFromPack(this, pack, {
      baseUrl: 'assets/diorama',
      start: true,
      onComplete: () => {
        registerDioramaAnims(this, pack);
        this.scene.start('PlayScene', { pack });
      },
    });
  }
}
```

## 架构与功能模式

- **引擎无关核心与适配器**：[`sim.js`](sim.js)（零 Phaser/DOM 的确定性 `Dungeon Simulation`）、[`audio.js`](audio.js)（Web Audio 合成器）、[`strings.js`](strings.js)（语义文本格式化）、[`sdk/diorama-phaser.js`](sdk/diorama-phaser.js)（Phaser 4 SDK 辅助库），以及 [`game.js`](game.js)（Phaser 4 `Presentation Adapter`）。
- **Play Showcase**：涵盖 `overworld`、`wilds`、`hall`、`elbow`、`puzzle`、`arena`、`crypt` 等房间，支持挥剑、回旋斩、弓箭、炸弹、举盾格挡 (`C`)、举起/投掷 (`G`)、冲刺越坑 (`Shift`)、木箱机关与多 Boss 战。
- **Pack Inspector（素材检视器）**：顶部一键切换 `Play Showcase` / `Pack Inspector`，提供全分类与 `Anim Sheets` 筛选、5 种背景、Scale Lineup、`3×3 Tile Wrap` 无缝检视与 4 向动画逐帧拖拽检视器。

## 本地运行

由于 Phaser 4 通过 `fetch` 加载 JSON 与多页图集，请使用任意本地静态服务器打开本目录：

```bash
npx serve Prototypes/PhaserDungeon
# 或
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
```

然后访问 `http://localhost:8080`（或 `serve` 输出的地址）。

## 校验

```bash
python3 Tools/kit-tests/native_art.py  # 图集目录、边界 Alpha、脚底锚点、Tile 连续性与 Unity .meta 校验
npm run test:sim                       # sim.js 确定性单元校验
npm run test:phaser                    # 重建 MultiAtlas + WebP SDK 并运行静态 + Playwright Phaser 4 校验
```

更多脚本说明见 [`Tools/README.md`](../../Tools/README.md)。

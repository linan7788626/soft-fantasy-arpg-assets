# Phaser 4 Showcase, Pack Inspector & Consumer SDK (`Prototypes/PhaserDungeon`)

基于统一精选《织梦岛》风格素材目录（[`sprite-catalog.json`](../../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json)）与纯 ESM `Dungeon Simulation` 构建的 **Phaser 4 (`4.3.0`, WebGL Beam)** 互动试玩展厅、**Pack Inspector**（素材检视器）与可复用消费端 SDK。架构与冻结边界参见 [`ADR-0003`](../../docs/adr/0003-asset-pack-and-phaser-first-focus.md)、[`GLOSSARY.md`](../../GLOSSARY.md) 与 [`ASSETS_ROADMAP.md`](../../ASSETS_ROADMAP.md)。

## 资源打包与独立消费包 (`dist/phaser/`)

运行以下命令可先编译统一目录（`npm run build:catalog`）并从原始素材无损派生（绝不修改 `Assets/` 原文件字节）Phaser 4 专用资源、Tiled 地图与消费端 SDK：

```bash
npm run build:phaser
```

管线由 [`Tools/build_kit_catalog.py`](../../Tools/build_kit_catalog.py) 与 [`Tools/export_phaser_pack.py`](../../Tools/export_phaser_pack.py)（`Pillow Image.Resampling.LANCZOS`，零 Chromium）组成，同时产出两套目标：

1. **展厅与检视器包 (`Prototypes/PhaserDungeon/assets/`)**：
   - 无损 PNG **Phaser 4 MultiAtlas**（`dungeon-atlas.json` + 3 页 `2048×2048` 图集，共 **`406` 个校准帧**，均匀 `atlasDensity: 2.0`，自带脚底 `anchor` 锚点）。
   - **`15` 张认证无缝 `TileSprite` 贴图**（含地牢石板、草地、墙顶、墙面、泥路、悬崖、水面、深渊坑、海岸沙滩、密林苔藓、山脊岩板，以及小屋橡木地板、半木结构灰泥室内墙面、胡桃木室内墙顶与铁匠工坊暖砂岩石板地板）。
   - **`104` 组动画**（含 4 向主角动作、5 位城镇 NPC `Elder`/`Shopkeeper`/`Blacksmith`/`Villager`/`Town Guard` 站立与对话、**全套 4 位巡逻 NPC 4 向行走动画** `villager-walk-*`、`guard-walk-*`、`shopkeeper-walk-*` 与 `blacksmith-walk-*`、4 向敌人 `Boar` / `Goblin` / `Skeleton` / `Crimson Knight`、3 位 Boss、2 套动态岸线与 5 套多帧序列帧 VFX）。
   - **Tiled 套件 (`assets/tiled/`)**：2px 边缘外扩地形图集 `diorama-terrain.png` + `diorama-terrain.tsx`（**104 地形格 + 2 套原生 Tiled `<wangsets>` 角点地形笔刷**：`Overworld Terrains` 5 色 75 格、`Dungeon Terrains` 2 色 16 格，前 20 格 GID 保持完全向后兼容）、带碰撞箱的 `diorama-objects.tsx`（191 物件定义）与内嵌图集可直接被 `load.tilemapTiledJSON()` 加载的 `sample-overworld.tmj`（`20×14` Wang 有机过渡村口与湖湾）、`sample-dungeon.tmj`（`16×12` Wang 倒角深渊地牢）、`sample-interior.tmj`（`12×8`）、`sample-forge.tmj`（`12×8`）及 `sample-inn.tmj`（`12×8` 黄昏暮光旅店）。
2. **轻量独立消费包 (`dist/phaser/`，`5.37 MB` WebP，较 `226.91 MB` 原始包减少 `97.6%`，可直接同步至 `pyquest`)**：
   - WebP MultiAtlas（`diorama-atlas.json` + `diorama-atlas-*.webp`）与 `tiles/*.webp`。
   - 精简运行时清单 `diorama-pack.json`、`package.json`（`@nli/diorama-phaser-sdk`）与消费端接入说明 `README.md`。
   - 5 个纯 ESM Phaser 4 SDK 模块 + 完整示例场景与自动生成的严格 TypeScript 类型声明 [`sdk/diorama-phaser.d.ts`](sdk/diorama-phaser.d.ts)：
     - [`sdk/diorama-phaser.js`](sdk/diorama-phaser.js)：资源加载、动画注册、等比角色/道具生成、序列帧 VFX 播放。
     - [`sdk/wall-baker.js`](sdk/wall-baker.js)：纯 JS 任意 `W×H` 立体圆角地牢墙运行时烘焙与 Arcade Physics 碰撞器生成。
     - [`sdk/tiled-loader.js`](sdk/tiled-loader.js)：Tiled `Props`/`Entities`/`Triggers` 对象层自动生成器、多图层通行/危险网格提取 `extractTiledTerrainGrid()`、运行时 Wang 角点求解器 `autoTileWangCornerGrid()`、可复用 4 向巡逻 NPC 更新器 `updateTiledNpcWander()` 与一站式房间构建器 `buildDioramaTiledRoom()`（支持地图级 `ambientPreset` 自动挂载）。
     - [`sdk/fx-kit.js`](sdk/fx-kit.js)：Phaser 4 微缩移轴景深（Tilt-Shift）+ 柔光暗角 + 合批 WebGL `PointLight` 动态发光 + 昼夜环境光叠加 `createDioramaAmbientOverlay()`。
     - [`sdk/hud-kit.js`](sdk/hud-kit.js)：基于图集手绘 UI 的 `NineSlice` HUD、Boss 血条、可点击小地图与 `[I]`/`[Tab]` 背包子界面。
     - [`sdk/starter-scene-example.js`](sdk/starter-scene-example.js)：可直接复制到 `pyquest` 的完整 Phaser 4.3 Arcade Physics 接入示例。
   - 同步输出 `dist/phaser/tiled/` 全套 `.tsx` / `.tmj` 地图文件（含 `Props`/`Entities`/`Triggers` 对象层）。

### 在自己的 Phaser 4 项目 (`pyquest`) 中接入

可通过一键同步脚本把 `dist/phaser/` 复制到 `../pyquest/public/assets/diorama/`，或在 `pyquest/package.json` 中通过 `file:` 安装 `@nli/diorama-phaser-sdk`：

```bash
npm run sync:pyquest
# 或同步至任意目标目录：
python3 Tools/export_phaser_pack.py --sync-to /path/to/your-game/public/assets/diorama
```

完整一键式 Tiled + 移轴景深 + PointLight + HUD 接入示例见 [`sdk/starter-scene-example.js`](sdk/starter-scene-example.js)：

```js
import {
  preloadDioramaPack,
  loadDioramaTilesFromPack,
  registerDioramaAnims,
  createActorSprite,
} from './assets/diorama/diorama-phaser.js';
import { buildDioramaTiledRoom } from './assets/diorama/tiled-loader.js';
import { applyDioramaCameraFX, createDioramaPointLightRig } from './assets/diorama/fx-kit.js';
import { createDioramaHud } from './assets/diorama/hud-kit.js';
```

## 架构与功能模式

- **15 个可玩房间（Play Showcase）**：
  - 经典地牢与村口：`overworld`（村口小屋与蓝顶铁匠铺门垫均可按 `E` 直接进入室内）、`wilds`、`hall`、`elbow`、`puzzle`、`arena`、`crypt`
  - 可行走建筑室内与 4 向巡逻城镇 NPC：`interior`（`sample-interior.tmj` 橡木地板 + 厨灶与盆栽 + 杂货店老板 / 铁匠 / 散步旅人）、`forge`（`sample-forge.tmj` 砂岩地板 + 熔炉 / 铁砧 / 武器架 + 铁匠大师满血修整与精锻补给包 + 4 向巡逻城镇卫兵）、`inn`（`sample-inn.tmj` 暮光旅店 + 黄昏烛光氛围 + 吧台 / 宴席长桌 / 酒桶架 / 蜡烛吊灯 + 4 向巡步旅店老板热汤补给与下班铁匠）
  - 卷轴 Tiled 地图：`tiled_overworld`（`20×14` 相机跟随 `sample-overworld.tmj` + 暮光旅店入口与巡逻旅人/卫兵）、`tiled_dungeon`（`16×12` 运行时烘焙立体墙 `sample-dungeon.tmj`）
  - 三大区域生态：`beach`（阳光海岸）、`forest`（幽邃密林）、`crag`（霜岩山脊）
- **Phaser 4 微缩移轴景深、昼夜光影与动态光源 (`sdk/fx-kit.js`)**：页眉提供 `✨ 微缩景深: 开/关` 与 `☀️/🌇/🌙 昼夜: 白昼/黄昏/夜晚` 实时切换（`camera.filters.external.addTiltShift` + `addVignette` + `createDioramaAmbientOverlay`），并为壁炉、锻造熔炉、厨灶、蜡烛吊灯、宴席烛台、火把、灯笼、传送门、水晶开关、密林发光蘑菇与石龛挂载合批 WebGL `PointLight` 动态发光。
- **手绘 Diorama HUD (`sdk/hud-kit.js`)**：手绘心形血量、回旋斩蓄力条、4 格装备槽（剑/盾/弓/炸弹）、宝石与钥匙计数、交互式手绘小地图、Boss 专属血条、长老与城镇 NPC 羊皮纸对话框与 `[I]`/`[Tab]` 背包子界面（15 房间 3 列自适应布局）。
- **Pack Inspector（素材检视器）**：一键切换，支持全分类 + `Anim Sheets`（39 套动画表）筛选、5 种背景、Scale Lineup、`3×3 Tile Wrap` 无缝检视与 4 向逐帧动画测试。

## 本地运行与校验

```bash
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# 访问 http://localhost:8080

python3 Tools/kit-tests/native_art.py  # 图集目录、边界 Alpha、脚底锚点、15 张无缝 Tile + 6 套 Wang 表与 Unity .meta 校验
npm run test:sim                       # sim.js + wall-baker.js + tiled-loader.js + fx-kit.js 确定性单元校验（25 项）
npm run test:phaser                    # 重建 MultiAtlas + WebP SDK + Tiled 并运行 Phaser 4 Playwright 校验
```

更多脚本说明见 [`Tools/README.md`](../../Tools/README.md)。

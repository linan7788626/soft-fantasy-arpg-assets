# Phaser 4 Showcase, Pack Inspector & Consumer SDK (`Prototypes/PhaserDungeon`)

基于统一精选《织梦岛》风格素材目录（[`sprite-catalog.json`](../../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json)）与纯 ESM `Dungeon Simulation` 构建的 **Phaser 4 (`4.3.0`, WebGL Beam)** 互动试玩展厅、**Pack Inspector**（素材检视器）与可复用消费端 SDK。架构与冻结边界参见 [`ADR-0003`](../../docs/adr/0003-asset-pack-and-phaser-first-focus.md)、[`GLOSSARY.md`](../../GLOSSARY.md) 与 [`ASSETS_ROADMAP.md`](../../ASSETS_ROADMAP.md)。

## 资源打包与独立消费包 (`dist/phaser/`)

运行以下命令可先编译统一目录（`npm run build:catalog`）并从原始素材无损派生（绝不修改 `Assets/` 原文件字节）Phaser 4 专用资源、Tiled 地图与消费端 SDK：

```bash
npm run build:phaser
```

管线由 [`Tools/build_kit_catalog.py`](../../Tools/build_kit_catalog.py)、[`Tools/export_phaser_pack.py`](../../Tools/export_phaser_pack.py)（`Pillow Image.Resampling.LANCZOS`，零 Chromium）与 [`Tools/build_foley_audio.py`](../../Tools/build_foley_audio.py)（`numpy`/`scipy` + `ffmpeg libopus`）组成，同时产出两套目标：

1. **展厅与检视器包 (`Prototypes/PhaserDungeon/assets/`)**：
   - 无损 PNG **Phaser 4 MultiAtlas**（`dungeon-atlas.json` + 4 页 `2048×2048` 图集，共 **`533` 个校准帧**，均匀 `atlasDensity: 2.0`，自带脚底 `anchor` 锚点；`8` 个已动画化的静态替身引用已剔除）。
   - **`21` 张认证无缝 `TileSprite` 贴图**（含 `v1.5.0` 新增村口鹅卵石广场 `Tile_Cobble_Plaza` 与火山锻造玄武岩 `Tile_Volcanic_Basalt`，以及 `v1.4.0` 高山霜雪 `Tile_Frost_Snow` 与星界黑曜石神殿 `Tile_Astral_Obsidian`）。
   - **`157` 组动画**（新增第 5 位分段式 **Moldorm 翡翠巨蛇 Boss** 6 组动画 `serpent-head-idle/windup/lunge/hurt` / `serpent-body-pulse` / `serpent-tail-glow` 与 **4 帧摇曳地牢壁灯火把** `dungeon-torch-flicker`，以及星界大魔导师与全套主角/NPC/敌人/Boss/生态动态环境/VFX 动画）。
   - **Tiled 套件 (`assets/tiled/`)**：2px 边缘外扩地形图集 `diorama-terrain.png` + `diorama-terrain.tsx`（**221 地形格 + 3 套原生 Tiled `<wangsets>` 角点地形笔刷，含 `Cobble Plaza`、`Volcanic Basalt`、`Frost Snow` 与 `Astral Obsidian`，GID `1..191` 100% 向后兼容**）、带碰撞箱的 `diorama-objects.tsx`（225 物件定义）、开箱即用 `diorama.tiled-project` 与 7 张 `.tmj` 示例地图。
   - **可选拟音与音乐短笛 `.ogg` 音频子包 (`assets/audio/`)**：`16` 个物理建模 SFX + `4` 首塞尔达风交响短笛 + `4` 首零咔哒声 3.0s 生态无缝环境循环（`127.6 KB` Opus-in-OGG）。
2. **轻量独立消费包 (`dist/phaser/`，Full `5.75 MB` WebP / Core `2.91 MB` WebP，较 `264.51 MB` 原始包减少 `97.8%`，可直接同步至 `pyquest`)**：
   - 零重复文件分级 WebP MultiAtlas：Full 包（`diorama-pack.json` + `diorama-atlas.json` + 4 页 `diorama-atlas-*.webp` + 21 张 `tiles/*.webp`）与极速启动 Core 包（`diorama-core-pack.json` + `diorama-core-atlas.json`，零冗余复用前 2 页 WebP 图集、`330` 帧含全部 13 张角色情绪半身像与生命容器/心之碎片/飞马靴/洛克羽毛、`7` 张核心无缝地砖、`79` 组核心动画，仅 `2.91 MB`）。
   - 消费端包清单 `package.json`（`@nli/diorama-phaser-sdk`，导出 `./pack.json`、`./core-pack.json`、`./audio-kit` 与 `./audio-manifest.json`）与接入说明 `README.md`。
   - 6 个纯 ESM Phaser 4 SDK 模块 + 完整示例场景与自动生成的严格 TypeScript 类型声明 [`sdk/diorama-phaser.d.ts`](sdk/diorama-phaser.d.ts)：
     - [`sdk/diorama-phaser.js`](sdk/diorama-phaser.js)：资源加载（支持 Core/Full 分级清单）、动画注册、等比角色/道具生成、序列帧 VFX 播放。
     - [`sdk/wall-baker.js`](sdk/wall-baker.js)：纯 JS 任意 `W×H` 立体圆角地牢墙运行时烘焙与 Arcade Physics 碰撞器生成。
     - [`sdk/tiled-loader.js`](sdk/tiled-loader.js)：Tiled `Props`/`Entities`/`Triggers` 对象层自动生成器、3 帧开箱动画助手 `openTiledChest()`、多图层高程/桥面覆写网格提取 `extractTiledTerrainGrid()`（`elevationGrid` + `bridgeGrid`）、纯 ESM 单向断崖跳跃助手 `tryTiledLedgeHop()` / `stepTiledLedgeHop()`、运行时 Wang 角点求解器 `autoTileWangCornerGrid()`、全套 5 位城镇 NPC 4 向巡逻更新器 `updateTiledNpcWander()` 与一站式房间构建器 `buildDioramaTiledRoom()`。
     - [`sdk/fx-kit.js`](sdk/fx-kit.js)：Phaser 4 微缩移轴景深（Tilt-Shift）+ 柔光暗角 + 合批 WebGL `PointLight` 动态发光 + 昼夜环境光叠加 `createDioramaAmbientOverlay()` + 轻量级生态天气粒子 `createDioramaWeatherFX()`。
     - [`sdk/hud-kit.js`](sdk/hud-kit.js)：基于图集手绘 UI 的 `NineSlice` HUD、9 张角色情绪动态匹配半身像解析器 `resolveSpeakerPortrait()`、手绘键帽/手柄提示徽章 `createInputPromptBadge()`、Boss 血条、可点击小地图与 `[I]`/`[Tab]` 17 房间 4 列自适应背包子界面（含地图/罗盘/Boss 钥匙圣物徽章）。
     - [`sdk/audio-kit.js`](sdk/audio-kit.js)：可选拟真拟音 `.ogg` 预加载 `preloadDioramaAudio()`、按房间生态自动切换无缝环境音 `inferRoomAmbience()` 与混合播放控制器 `createDioramaAudioController()`（自动无感回落至 `sfx-cues.json` WebAudio 合成音效）。
     - [`sdk/starter-scene-example.js`](sdk/starter-scene-example.js)：可直接复制到 `pyquest` 的完整 Phaser 4.3 Arcade Physics 接入示例。
   - 同步输出 `dist/phaser/tiled/` 与 `dist/phaser/audio/` 全套地图与音频文件。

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

- **17 个可玩房间（Play Showcase）**：
  - 经典地牢与村口：`overworld`（村口小屋与蓝顶铁匠铺门垫均可按 `E` 直接进入室内，主角支持弓箭/跳跃/涉水）、`wilds`、`hall`、`elbow`、`puzzle`（含远程奥术法师与双互动火盆谜题）、`arena`、`crypt`
  - 可行走建筑室内与全套 5 位 4 向巡逻城镇 NPC：`interior`（`sample-interior.tmj` 橡木地板）、`forge`（`sample-forge.tmj` 砂岩地板 + 铁匠工坊）、`inn`（`sample-inn.tmj` 暮光旅店 + 黄昏烛光氛围）、`sanctum`（`sample-sanctum.tmj` 皇家神殿圣所 + 大理石地板/祭坛/彩窗光柱/祈福雕像/光尘天气 + 巡逻长老与卫兵，由 `forest` 密林石龛门垫进入）
  - 卷轴 Tiled 地图与多层高程断崖：`tiled_overworld`（`20×14` 相机跟随 `sample-overworld.tmj` + 暮光旅店入口与巡逻旅人/卫兵）、`tiled_dungeon`（`16×12` 运行时烘焙立体墙 `sample-dungeon.tmj`）、`highlands`（`20×14` `sample-highlands.tmj` 多层高程高地，含模块化崖壁/瀑布口、草坡单向南向跳崖与干脚横纵双绳桥）
  - 三大区域生态：`beach`（阳光海岸）、`forest`（幽邃密林）、`crag`（霜岩山脊）
- **Phaser 4 微缩移轴景深、昼夜光影、生态天气与动态光源 (`sdk/fx-kit.js`)**：页眉提供 `✨ 微缩景深`、`☀️/🌇/🌙 昼夜` 与 `🍃 天气` 实时切换，并为壁炉、锻造熔炉、厨灶、蜡烛吊灯、点燃火盆、圣殿祭坛/彩窗/祈福雕像、火把、灯笼、传送门、水晶开关与发光蘑菇挂载合批 WebGL `PointLight` 动态发光。
- **手绘 Diorama HUD (`sdk/hud-kit.js`)**：手绘心形血量、回旋斩蓄力条、5 格装备槽（剑/盾/弓/炸弹/回旋镖 `[Q]`）、宝石与钥匙计数、交互式手绘小地图、Boss 专属血条（含远古苔木守护者）、6 位角色动态匹配半身像对话框与 `[I]`/`[Tab]` 背包子界面（17 房间 4 列自适应布局）。
- **Pack Inspector（素材检视器）**：一键切换，支持全分类 + `Anim Sheets`（64 套动画表）筛选、5 种背景、Scale Lineup、`3×3 Tile Wrap` 无缝检视、`4×4 Wang`（14 套）预览与 4 向逐帧动画测试。

## 本地运行与校验

`Prototypes/PhaserDungeon/assets/` 为派生构建产物（已加入 `.gitignore`），首次克隆后请先运行 `npm run build:phaser` 再启动本地静态服务：

```bash
npm run build:phaser
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# 访问 http://localhost:8080

python3 Tools/kit-tests/native_art.py  # 图集目录、边界 Alpha、脚底锚点、21 张无缝 Tile + 14 套 Wang 表与资源树整洁度校验
npm run test:sim                       # sim.js + wall-baker.js + tiled-loader.js + hud-kit.js + fx-kit.js + audio-kit.js 单元校验（36 项）
npm run test:phaser                    # 重建 MultiAtlas + Core/Full WebP SDK + Tiled 并运行 Phaser 4 Playwright 校验
```

更多脚本说明见 [`Tools/README.md`](../../Tools/README.md)。

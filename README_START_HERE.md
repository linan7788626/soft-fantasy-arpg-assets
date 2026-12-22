# NLI Soft Fantasy ARPG · 中文快速上手指南

![素材包总览图 — 村口与生态、可行走建筑室内与铁匠工坊、地牢 Boss 与手绘 HUD](overview.png)

**NLI Soft Fantasy ARPG** 是一套《塞尔达传说：织梦岛》（Switch）风格的 **2D 暖色陶土微缩模型（Toy-Diorama）动作 RPG 素材包**，内含可直接接入的 **Phaser 4 (`4.3.0`, WebGL) 独立消费端 SDK（`@nli/diorama-phaser-sdk`，含 Core 轻量包与 Full 完整包分级）**、**Tiled（`diorama.tiled-project`/`.tsx`/`.tmj`）多层高程关卡套件（`9` 张开箱即用 `.tmj` 地图）**、**19 房间互动试玩展厅 + Pack Inspector 素材检视器**、统一离线图鉴 [`preview.html`](preview.html)、**itch.io 商店宣传素材生成器（`npm run build:storefront`）**、商业授权协议 [`LICENSE-ASSETS.txt`](LICENSE-ASSETS.txt) 与一键商店发布包打包器。

- **当前策划版版本：** `1.6.0-curated-diorama-pack` · **锁定画风码：** `NL-ARPG-SOFT-766DF2B7`（`64px` 逻辑网格，`pixelPostprocessing: "none"`）
- **统一精选资源规模：** **`356` 个唯一原生文件**（`161` 件策划套件素材含 `21` 张认证无缝地砖、`14` 套认证 `4×4` Wang 角点自动平铺表、`6` 件模块化断崖/单向跳坡/绳桥物件、`6` 件经典塞尔达地牢机关/矿轨物件、**星枭石像（Owl Hint Statue）**、回旋镖与 `4` 件经典收集圣物、`14` 件键帽/圣物/存档横幅/角色情绪头像 UI 与 `6` 张基础手绘半身像 + `116` 件 SHA-256 去重精选旧包素材 + `9` 张主角方向动作表 + `70` 套动画表，集齐 **7 位独立 Boss** —— **皇家史莱姆王**、**星界幻龙**、**分段翡翠巨蛇 Moldorm**、**星界大魔导师**、**远古苔木守护者**、**绯红骑士**、**远古石像守卫** —— 以及 **3 帧广场喷泉**、**4 帧户外篝火** 与 **4 帧地牢壁灯火把**；`8` 个静态替身引用已剔除）
- **Phaser 4 WebP 消费包 (`dist/phaser/`)：**
  - **Full 完整包 (`diorama-pack.json`)：** **`557` 帧**（5 页 MultiAtlas）+ **`21` 张认证无缝 `TileSprite`** + **`221` 格 Tiled Wang 地形图集（3 套原生 `<wangsets>`、`diorama.tiled-project` 与 9 张 `.tmj` 示例地图，新增 `sample-town-plaza.tmj` 与 `sample-volcanic-sanctum.tmj`）** + **`171` 组动画**，仅 **`5.95 MB` WebP**（较 `267.50 MB` 原始素材压缩 **`97.8%`**）
  - **Core 极速启动包 (`diorama-core-pack.json`)：** **`330` 帧**零重复文件复用前 `2` 页 WebP 图集 + `7` 张核心无缝地砖 + `79` 组核心动画，仅 **`2.91 MB` WebP**
  - **可选拟真拟音、音乐短笛与生态循环子包 (`dist/phaser/audio/` + `sdk/audio-kit.js`)：** **`20` 个物理建模 Opus-in-OGG 音效**（新增 `dash`/`jump`/`charge_ready`/`boss_roar`）**+ `6` 首塞尔达风交响短笛**（新增 `victory_clear`/`game_over`）**+ `6` 首零咔哒声 3.0s 生态无缝环境循环**（新增 `alpine_wind`/`volcanic_forge`），合计仅 **`180.5 KB`**，支持自动回落至 `sfx-cues.json` WebAudio 合成音效
- **英文主页：** [`README.md`](README.md) · **商业授权：** [`LICENSE-ASSETS.txt`](LICENSE-ASSETS.txt) · **itch.io 商店文案：** [`docs/STOREFRONT_ITCH_IO.md`](docs/STOREFRONT_ITCH_IO.md) · **溯源总表：** [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md) · **完整路线图：** [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md)

---

## 一、Phaser 4 (`4.3.0`) 与 `pyquest` 一键接入

每次执行 `npm run build:phaser` 都会自动输出零 DOM 依赖的纯 ESM 消费包 `dist/phaser/`（包含 WebP MultiAtlas、Tiled 地图、可选拟音 `.ogg` 音频子包、6 个 SDK 模块与自动生成的严格 TypeScript 类型声明 `diorama-phaser.d.ts`）。

### 1. 构建并同步至 `pyquest`（或任意 Vite + Phaser 4 项目）

```bash
# 重新编译目录、展厅 PNG 图集、Tiled 套件与 dist/phaser/ WebP SDK
npm run build:phaser

# 一键同步 dist/phaser/ 至 ../pyquest/public/assets/diorama/
npm run sync:pyquest

# 或同步至任意目标项目的静态资源目录
python3 Tools/export_phaser_pack.py --sync-to /path/to/your-game/public/assets/diorama
```

### 2. 代码接入（Tiled 房间构建 + 微缩移轴景深 + PointLight + 4 向巡逻 NPC）

完整可直接复制的 Arcade Physics 场景示例见 [`Prototypes/PhaserDungeon/sdk/starter-scene-example.js`](Prototypes/PhaserDungeon/sdk/starter-scene-example.js)：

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
```

- **Tiled 现成示例地图与项目模板（`tiled/`）：** 提供开箱即用 `diorama.tiled-project`（内置枚举与 `DioramaLedge`/`DioramaBridge`/`DioramaTrigger`/`DioramaNpc` 对象类）及 7 张示例地图：`sample-overworld.tmj`（`20×14` 卷轴村口草原）、`sample-dungeon.tmj`（`16×12` 倒角深渊地牢）、`sample-interior.tmj`（`12×8` 温暖小屋商店）、`sample-forge.tmj`（`12×8` 石板铁匠工坊）、`sample-inn.tmj`（`12×8` 黄昏烛光暮光旅店，含木地板↔石板炉台 Wang 过渡）、`sample-sanctum.tmj`（`12×8` 大理石圣殿室内，含石板↔金边大理石 Wang 过渡与金色光尘天气）与 `sample-highlands.tmj`（`20×14` 多层高程断崖高地，含 `Ground`/`Plateau`/`Paths` 高程分层、`草地/泥路↔山岩板` Wang 过渡、模块化崖壁/瀑布口、单向南向跳坡与横纵双绳桥），全部内嵌 `diorama-terrain`（`221` 格 2px 防缝图集 + `3` 套原生 `<wangsets>`：`Overworld Terrains`/`Dungeon Terrains`/`Interior Terrains`，覆盖 `14` 组角点过渡含村口鹅卵石广场与火山玄武岩，原有 GID `1..191` 100% 向后兼容）。
- **内置可复用 SDK 模块：**
  - `diorama-phaser.js`：一键预加载（支持 Full `diorama-pack.json` 与 `2.91 MB` Core `diorama-core-pack.json`）、TileSprite 注册、动画注册、等比角色/道具生成、序列帧 VFX 播放。
  - `wall-baker.js`：纯 JS 任意 `W×H` 立体圆角墙体运行时烘焙与 Arcade 静态碰撞器。
  - `tiled-loader.js`：`buildDioramaTiledRoom()`、`spawnTiledObjects()`、`openTiledChest()`（播放 `chest-open-seq` 3 帧开箱动画）、多图层高程/桥面覆写网格提取 `extractTiledTerrainGrid()`（`elevationGrid` + `bridgeGrid`）、纯 ESM 单向断崖跳跃助手 `tryTiledLedgeHop()` / `stepTiledLedgeHop()`、运行时 Wang 角点求解器 `autoTileWangCornerGrid()` 与 5 位城镇 NPC 巡逻更新器 `updateTiledNpcWander()`。
  - `fx-kit.js`：Phaser 4 移轴微缩景深 + 柔光暗角 + 合批 WebGL `PointLight` 动态发光 + 昼夜环境光叠加 `createDioramaAmbientOverlay()` + 轻量级生态天气粒子 `createDioramaWeatherFX()`（萤火虫/余烬/落叶/细雨/飘雪/光尘，自动 Canvas 降级保护）。
  - `hud-kit.js`：手绘羊皮纸/石框 `NineSlice` HUD、9 张角色情绪动态匹配半身像解析器 `resolveSpeakerPortrait()`、手绘键帽/手柄提示徽章 `createInputPromptBadge()`、Boss 血条、交互式小地图与 17 房间 4 列自适应 `[I]`/`[Tab]` 背包子界面（含地牢地图/罗盘/Boss 钥匙圣物徽章）。
  - `audio-kit.js`：可选拟真拟音 `.ogg` 预加载 `preloadDioramaAudio()`、按房间生态自动推断环境音 `inferRoomAmbience()` 与混合播放控制器 `createDioramaAudioController()`（自动无缝回落至 `sfx-cues.json` WebAudio 合成音效）。

---

## 二、本地启动 19 房间试玩展厅与 Pack Inspector

```bash
# 首次克隆后先构建被 gitignore 的展厅图集与 Tiled 套件
npm run build:phaser
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# 浏览器打开 http://localhost:8080
```

- **Play Showcase（19 个可玩房间）：** 包含前 17 间展厅（村口/猎场/大厅/回廊/机关房/竞技场/深渊圣殿/卷轴草原与地牢/海岸/密林/霜岩山脊/小屋/铁匠铺/旅店/圣域/高地断崖），以及 `v1.6.0` 新增的 **中心广场 (`town_plaza`, `sample-town-plaza.tmj`, 3f 喷泉/4f 篝火/可互动星枭石像与皇家史莱姆王 Boss)** 与 **熔岩龙殿 (`volcanic_sanctum`, `sample-volcanic-sanctum.tmj`, 火山玄武岩+星界黑曜石 Wang 祭坛/摇曳壁灯火把/星枭石像与星界幻龙 Boss)**。
- **Pack Inspector（素材检视器）：** 页眉一键切换，支持全分类 + `Anim Sheets`（70 套动画表）筛选、5 种背景、Scale Lineup 比例对照、`3×3 Tile Wrap` 无缝检视、`4×4 Wang`（14 套）预览与 4 向逐帧动画测试。
- **统一离线资产图鉴：** 无需本地服务器，直接双击打开 [`preview.html`](preview.html)（`155.9 KB`，覆盖全部 `356` 个精选文件并内置 `<canvas>` 动画播放器）。

---

## 三、自动化质检与验收命令

所有导出脚本均为只读无损派生，绝不修改 `Assets/` 下原始图片字节：

```bash
npm run build:wang                    # 确定性重建 14 套认证 4×4 Wang 角点自动平铺表
npm run build:phaser                  # 重建统一目录、Phaser 4 MultiAtlas、Core/Full WebP SDK、Tiled <wangsets>（9 张 .tmj）与 32 曲 Opus 音频
npm run build:audio                   # 单独重建 20 个拟音 SFX + 6 首音乐短笛 + 6 首生态无缝环境循环 .ogg（180.5 KB）
npm run build:overview                # 重新生成仓库根目录 overview.png 展示总图
npm run build:storefront              # 生成 dist/itch-io/ 封面图、5 张 1920×1080 特性展板与动态 GIF 演示
npm run build:catalog-html            # 生成根目录统一离线图鉴 preview.html（< 200 KB）
npm run build:release                 # 打包商店发布压缩包 dist/soft-fantasy-diorama-arpg-v1.6.0.zip
python3 Tools/kit-tests/native_art.py # 校验 240 条 SHA-256 溯源（27 份清单）、边界 Alpha、脚底锚点、21 张无缝贴图 + 14 套 Wang 表与资源树整洁度
npm run test:sim                      # 确定性核心仿真 + 墙体烘焙 + Tiled/HUD/Audio 单元校验（38 项，需先 build:phaser）
npm run test:phaser                   # 全量打包 + 无头 Chromium Phaser 4.3 运行时（19 房间）、音频解码、Core 分级包与检视器端到端验收
```

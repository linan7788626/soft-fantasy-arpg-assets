# NLI Soft Fantasy ARPG · 中文快速上手指南

![素材包总览图 — 村口与生态、可行走建筑室内与铁匠工坊、地牢 Boss 与手绘 HUD](overview.png)

**NLI Soft Fantasy ARPG** 是一套《塞尔达传说：织梦岛》（Switch）风格的 **2D 暖色陶土微缩模型（Toy-Diorama）动作 RPG 素材包**，内含可直接接入的 **Phaser 4 (`4.3.0`, WebGL) 独立消费端 SDK（`@nli/diorama-phaser-sdk`，含 Core 轻量包与 Full 完整包分级）**、**Tiled（`.tsx`/`.tmj`）关卡套件**、**16 房间互动试玩展厅 + Pack Inspector 素材检视器**、统一离线图鉴 [`preview.html`](preview.html) 与一键商店发布包打包器，同时完整保留 **Unity `v0.2.1` 基础静态包（224 张原生 PNG + 224 个 Prefab）**。

- **当前策划版版本：** `1.0.0-curated-diorama-pack` · **锁定画风码：** `NL-ARPG-SOFT-766DF2B7`（`64px` 逻辑网格，`pixelPostprocessing: "none"`）
- **统一精选资源规模：** **`290` 个唯一原生文件**（`117` 件策划套件素材含 `6` 套认证 `4×4` Wang 角点自动平铺表与 `6` 张手绘角色对话半身像 + `116` 件 SHA-256 去重精选旧包素材 + `9` 张主角方向动作表 + `48` 套角色/城镇 NPC/怪物/岸线/火盆/VFX 动画表）
- **Phaser 4 WebP 消费包 (`dist/phaser/`)：**
  - **Full 完整包 (`diorama-pack.json`)：** **`451` 帧**（4 页 `2048×2048` MultiAtlas）+ **`17` 张认证无缝 `TileSprite`** + **`105` 格 Tiled Wang 地形图集（2 套原生 `<wangsets>`，6 张 `.tmj` 示例地图）** + **`127` 组动画**，仅 **`4.83 MB` WebP**（较 `238.83 MB` 原始素材压缩 **`98.0%`**）
  - **Core 极速启动包 (`diorama-core-pack.json`)：** **`297` 帧**（主角、5 位城镇 NPC、手绘 HUD 与 6 张头像、道具、VFX 与核心互动机关），零重复文件复用前 `2` 页 WebP 图集 + `7` 张核心无缝地砖 + `75` 组核心动画，仅 **`2.68 MB` WebP**
- **英文主页：** [`README.md`](README.md) · **授权与溯源总表：** [`docs/LICENSE_AND_PROVENANCE.md`](docs/LICENSE_AND_PROVENANCE.md) · **完整路线图：** [`ASSETS_ROADMAP.md`](ASSETS_ROADMAP.md)

---

## 一、Phaser 4 (`4.3.0`) 与 `pyquest` 一键接入

每次执行 `npm run build:phaser` 都会自动输出零 DOM 依赖的纯 ESM 消费包 `dist/phaser/`（包含 WebP MultiAtlas、Tiled 地图、5 个 SDK 模块与自动生成的严格 TypeScript 类型声明 `diorama-phaser.d.ts`）。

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

- **Tiled 现成示例地图（`tiled/`）：** `sample-overworld.tmj`（`20×14` 卷轴村口草原，含自然弧形泥路/林间苔藓/沙滩浅湾/池塘岸线 Wang 过渡）、`sample-dungeon.tmj`（`16×12` 地牢，含 3D 倒角深渊断崖 Wang 过渡、奥术法师与互动火盆）、`sample-interior.tmj`（`12×8` 温暖小屋商店）、`sample-forge.tmj`（`12×8` 石板铁匠工坊）、`sample-inn.tmj`（`12×8` 黄昏烛光暮光旅店）与 `sample-sanctum.tmj`（`12×8` 大理石圣殿室内，含金色光尘天气与巡逻长老/卫兵），全部内嵌 `diorama-terrain`（`105` 格 2px 防缝图集 + 原生 `Overworld Terrains`/`Dungeon Terrains` `<wangsets>` 地形笔刷，旧 GID `1..104` 完全兼容）与 `Props`/`Entities`/`Triggers` 对象层。
- **内置可复用 SDK 模块：**
  - `diorama-phaser.js`：一键预加载（支持 Full `diorama-pack.json` 与 `2.68 MB` Core `diorama-core-pack.json`）、TileSprite 注册、动画注册、等比角色/道具生成、序列帧 VFX 播放。
  - `wall-baker.js`：纯 JS 任意 `W×H` 立体圆角墙体运行时烘焙与 Arcade 静态碰撞器。
  - `tiled-loader.js`：`buildDioramaTiledRoom()`（支持地图级黄昏/夜晚环境光与天气特效自动挂载）、`spawnTiledObjects()`、地形可通行/危险网格提取 `extractTiledTerrainGrid()`、运行时 Wang 角点求解器 `autoTileWangCornerGrid()` 与全套 5 位城镇 NPC 的 4 向巡逻/礼让更新器 `updateTiledNpcWander()`。
  - `fx-kit.js`：Phaser 4 移轴微缩景深 + 柔光暗角 + 合批 WebGL `PointLight` 动态发光 + 昼夜环境光叠加 `createDioramaAmbientOverlay()` + 轻量级生态天气粒子 `createDioramaWeatherFX()`（萤火虫/余烬/落叶/细雨/飘雪/光尘，自动 Canvas 降级保护）。
  - `hud-kit.js`：手绘羊皮纸/石框 `NineSlice` HUD、6 位角色动态匹配半身像对话框（`PORTRAIT_BY_SPEAKER`）、Boss 血条、交互式小地图与 16 房间 4 列自适应 `[I]`/`[Tab]` 背包子界面。

---

## 二、本地启动 16 房间试玩展厅与 Pack Inspector

```bash
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# 浏览器打开 http://localhost:8080
```

- **Play Showcase（16 个可玩房间）：** 阳光村口（可从门垫按 `E` 走入杂货小屋与铁匠工坊，主角支持弓箭 `[F]`、跳跃 `[V]`/`[J]`、涉水游泳）、森林猎场、战斗大厅、L 形回廊、机关房（含远程奥术法师与可点燃火盆谜题）、史莱姆竞技场、深渊圣殿、卷轴草原（可走入暮光旅店）/ 卷轴地牢（Tiled 相机跟随）、阳光海岸、幽邃密林（可从石龛门垫进入圣殿室内）、霜岩山脊、小屋室内、铁匠工坊、暮光旅店与皇家神殿圣所（大理石地板、祭坛/彩窗光柱/祈福雕像与光尘天气），页眉支持实时切换微缩景深、白昼/黄昏/夜晚与 7 种生态天气。
- **Pack Inspector（素材检视器）：** 页眉一键切换，支持全分类 + `Anim Sheets`（48 套动画表）筛选、5 种背景、Scale Lineup 比例对照、`3×3 Tile Wrap` 无缝检视、`4×4 Wang` 预览与 4 向逐帧动画测试。
- **统一离线资产图鉴：** 无需本地服务器，直接双击打开 [`preview.html`](preview.html)（`128.8 KB`，覆盖全部 `290` 个精选文件并内置 `<canvas>` 动画播放器）或 [`Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html`](Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html)（中文基础包对照）。

---

## 三、自动化质检与验收命令

所有导出脚本均为只读无损派生，绝不修改 `Assets/` 下原始图片字节：

```bash
npm run build:wang                    # 确定性重建 6 套认证 4×4 Wang 角点自动平铺表
npm run build:phaser                  # 重建统一目录、Phaser 4 MultiAtlas、Core/Full WebP SDK 与 Tiled <wangsets> 套件
npm run build:overview                # 重新生成仓库根目录 overview.png 展示总图
npm run build:catalog-html            # 生成根目录统一离线图鉴 preview.html（< 200 KB）
npm run build:release                 # 打包商店发布压缩包 dist/soft-fantasy-diorama-arpg-v1.0.0.zip
python3 Tools/kit-tests/native_art.py # 校验 183 条 SHA-256 溯源（22 份清单）、边界 Alpha、脚底锚点、17 张无缝贴图 + 6 套 Wang 表与 Unity .meta
npm run test:sim                      # 确定性核心仿真 + 墙体烘焙 + Tiled Wang 加载器单元校验（28 项）
npm run test:phaser                   # 全量打包 + 无头 Chromium Phaser 4.3 运行时、Core 分级包与检视器端到端验收
```

---

## 四、Unity 基础静态包使用说明 (`Assets/NLI_SoftFantasy_ARPG` v0.2.1)

原 `v0.2.1` Unity 基础包（224 张原生透明 PNG + 224 个静态 Prefab，保留历史 GUID）完整冻结保存，未做任何破坏性改动：

1. 将 `Assets/NLI_SoftFantasy_ARPG` 连同同级 `.meta` 文件整体复制进 Unity 工程的 `Assets/` 目录。
2. 默认导入建议：`100 PPU`、中心 Pivot、`Bilinear`、`Clamp`、无压缩、无非幂次缩放（原始画布尺寸见 `Documentation/Asset_Manifest.json`）。
3. 可选编辑器菜单：**Tools → NLI Soft Fantasy → Open Asset Browser / Create Gallery Scene**。
4. 如需已校准脚底锚点、无缝平铺贴图与多帧序列动画表，请直接参考 [`Assets/NLI_Prototype_Kit/README.md`](Assets/NLI_Prototype_Kit/README.md) 与 [`Prototypes/PhaserDungeon/README.md`](Prototypes/PhaserDungeon/README.md)。

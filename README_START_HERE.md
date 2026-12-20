# NLI Soft Fantasy ARPG · 中文快速上手指南

![素材包总览图 — 村口与生态、可行走建筑室内与铁匠工坊、地牢 Boss 与手绘 HUD](overview.png)

**NLI Soft Fantasy ARPG** 是一套《塞尔达传说：织梦岛》（Switch）风格的 **2D 暖色陶土微缩模型（Toy-Diorama）动作 RPG 素材包**，内含可直接接入的 **Phaser 4 (`4.3.0`, WebGL) 独立消费端 SDK（`@nli/diorama-phaser-sdk`）**、**Tiled（`.tsx`/`.tmj`）关卡套件**、**15 房间互动试玩展厅 + Pack Inspector 素材检视器**，同时完整保留 **Unity `v0.2.1` 基础静态包（224 张原生 PNG + 224 个 Prefab）**。

- **当前策划版版本：** `0.20.0-curated-diorama-pack` · **锁定画风码：** `NL-ARPG-SOFT-766DF2B7`（`64px` 逻辑网格，`pixelPostprocessing: "none"`）
- **统一精选资源规模：** **`268` 个唯一原生文件**（`104` 件策划套件素材含 `6` 套认证 `4×4` Wang 角点自动平铺表 + `116` 件 SHA-256 去重精选旧包素材 + `9` 张主角方向动作表 + `39` 套角色/城镇 NPC/怪物/岸线/VFX 动画表）
- **Phaser 4 WebP 消费包 (`dist/phaser/`)：** **`406` 帧**（3 页 `2048×2048` MultiAtlas）+ **`15` 张认证无缝 `TileSprite`** + **`104` 格 Tiled Wang 地形图集（2 套原生 `<wangsets>`）** + **`104` 组动画**，总大小仅 **`5.37 MB` WebP**（较 `226.91 MB` 原始素材压缩 **`97.6%`**）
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

- **Tiled 现成示例地图（`tiled/`）：** `sample-overworld.tmj`（`20×14` 卷轴村口草原，含自然弧形泥路/林间苔藓/沙滩浅湾/池塘岸线 Wang 过渡）、`sample-dungeon.tmj`（`16×12` 地牢，含 3D 倒角深渊断崖 Wang 过渡）、`sample-interior.tmj`（`12×8` 温暖小屋商店）、`sample-forge.tmj`（`12×8` 石板铁匠工坊）、`sample-inn.tmj`（`12×8` 黄昏烛光暮光旅店），全部内嵌 `diorama-terrain`（`104` 格 2px 防缝图集 + 原生 `Overworld Terrains`/`Dungeon Terrains` `<wangsets>` 地形笔刷）与 `Props`/`Entities`/`Triggers` 对象层。
- **内置可复用 SDK 模块：**
  - `diorama-phaser.js`：一键预加载、TileSprite 注册、动画注册、等比角色/道具生成、序列帧 VFX 播放。
  - `wall-baker.js`：纯 JS 任意 `W×H` 立体圆角墙体运行时烘焙与 Arcade 静态碰撞器。
  - `tiled-loader.js`：`buildDioramaTiledRoom()`（支持地图级黄昏/夜晚环境光自动挂载）、`spawnTiledObjects()`、地形可通行/危险网格提取 `extractTiledTerrainGrid()`、运行时 Wang 角点求解器 `autoTileWangCornerGrid()` 与全套 4 位城镇 NPC 的 4 向巡逻/礼让更新器 `updateTiledNpcWander()`。
  - `fx-kit.js`：Phaser 4 移轴微缩景深 + 柔光暗角 + 合批 WebGL `PointLight` 动态发光 + 昼夜环境光叠加 `createDioramaAmbientOverlay()`（自动 Canvas 降级保护）。
  - `hud-kit.js`：手绘羊皮纸/石框 `NineSlice` HUD、Boss 血条、交互式小地图与 `[I]`/`[Tab]` 背包子界面。

---

## 二、本地启动 15 房间试玩展厅与 Pack Inspector

```bash
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
# 浏览器打开 http://localhost:8080
```

- **Play Showcase（15 个可玩房间）：** 阳光村口（可从门垫按 `E` 走入杂货小屋与铁匠工坊）、森林猎场、战斗大厅、L 形回廊、机关房、史莱姆竞技场、深渊圣殿、卷轴草原（可走入暮光旅店）/ 卷轴地牢（Tiled 相机跟随）、阳光海岸、幽邃密林、霜岩山脊、小屋室内、铁匠工坊与暮光旅店（默认黄昏烛光氛围，页眉可实时切换白昼/黄昏/夜晚）。
- **Pack Inspector（素材检视器）：** 页眉一键切换，支持全分类 + `Anim Sheets`（39 套动画表）筛选、5 种背景、Scale Lineup 比例对照、`3×3 Tile Wrap` 无缝检视与 4 向逐帧动画测试。
- **离线基础包图鉴：** 无需本地服务器，直接双击打开 [`Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html`](Assets/NLI_SoftFantasy_ARPG/Previews/Asset_Catalog.html)（中文新旧对照）或 [`preview.html`](preview.html)（英文）。

---

## 三、自动化质检与验收命令

所有导出脚本均为只读无损派生，绝不修改 `Assets/` 下原始图片字节：

```bash
npm run build:wang                    # 确定性重建 6 套认证 4×4 Wang 角点自动平铺表
npm run build:phaser                  # 重建统一目录、Phaser 4 MultiAtlas、WebP SDK 与 Tiled <wangsets> 套件
npm run build:overview                # 重新生成仓库根目录 overview.png 展示总图
python3 Tools/kit-tests/native_art.py # 校验 161 条 SHA-256 溯源、边界 Alpha、脚底锚点、15 张无缝贴图 + 6 套 Wang 表与 Unity .meta
npm run test:sim                      # 确定性核心仿真 + 墙体烘焙 + Tiled Wang 加载器单元校验（25 项）
npm run test:phaser                   # 全量打包 + 无头 Chromium Phaser 4.3 运行时与检视器端到端验收
```

---

## 四、Unity 基础静态包使用说明 (`Assets/NLI_SoftFantasy_ARPG` v0.2.1)

原 `v0.2.1` Unity 基础包（224 张原生透明 PNG + 224 个静态 Prefab，保留历史 GUID）完整冻结保存，未做任何破坏性改动：

1. 将 `Assets/NLI_SoftFantasy_ARPG` 连同同级 `.meta` 文件整体复制进 Unity 工程的 `Assets/` 目录。
2. 默认导入建议：`100 PPU`、中心 Pivot、`Bilinear`、`Clamp`、无压缩、无非幂次缩放（原始画布尺寸见 `Documentation/Asset_Manifest.json`）。
3. 可选编辑器菜单：**Tools → NLI Soft Fantasy → Open Asset Browser / Create Gallery Scene**。
4. 如需已校准脚底锚点、无缝平铺贴图与多帧序列动画表，请直接参考 [`Assets/NLI_Prototype_Kit/README.md`](Assets/NLI_Prototype_Kit/README.md) 与 [`Prototypes/PhaserDungeon/README.md`](Prototypes/PhaserDungeon/README.md)。

# Phaser 3 Showcase & Pack Inspector (`Prototypes/PhaserDungeon`)

基于统一精选《织梦岛》风格素材目录（[`sprite-catalog.json`](../../Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json)）与纯 ESM `Dungeon Simulation` 构建的 **Phaser 3 (WebGL)** 互动试玩展厅与 **Pack Inspector**（素材检视器）。架构与冻结边界参见 [`ADR-0003`](../../docs/adr/0003-asset-pack-and-phaser-first-focus.md)、[`GLOSSARY.md`](../../GLOSSARY.md) 与 [`ASSETS_ROADMAP.md`](../../ASSETS_ROADMAP.md)。

## 资源打包管线（Python Pillow，零 Chromium）

运行以下命令可先编译统一目录（`npm run build:catalog`）并从原始素材无损派生（绝不修改 `Assets/` 原文件字节）Phaser 3 专用资源：

```bash
npm run build:phaser
```

管线由 [`Tools/build_kit_catalog.py`](../../Tools/build_kit_catalog.py)（汇总 [`kit-assets.json`](../../Assets/NLI_Prototype_Kit/Documentation/kit-assets.json) 中的 **182 个去重原生文件**：`57` 个套件素材 + `116` 个精选旧版素材 + `9` 张主角动作图集）与 [`Tools/export_phaser_pack.py`](../../Tools/export_phaser_pack.py)（`Pillow Image.Resampling.LANCZOS`）组成，支持追加 `--tiled` 参数导出 `diorama-tileset.tsx`。

输出位于 `Prototypes/PhaserDungeon/assets/`：
- **双页 Phaser 3 MultiAtlas（`dungeon-atlas.json` + `dungeon-atlas-0.png` `2048×2048` 129 帧 + `dungeon-atlas-1.png` `2048×1024` 96 帧）**：共收纳 **225 个校准帧**，每帧自带脚底 `anchor` 锚点（`sprite.setOriginFromFrame()` 自动对齐）。
- **4 张 `TileSprite` 平铺贴图**：`floor.jpg`、`grass.jpg`、`wall_cap.jpg`、`wall_face.jpg`（512px 级 WebGL 友好 JPEG；当前 4 项在 Art QA 中均标注 `seamlessCertified: false`，详见 [`ASSETS_ROADMAP.md`](../../ASSETS_ROADMAP.md)）。
- **`dungeon-config.json`**：包含 **21 组动画**（`hero-walk-*`、`hero-push-*`、`hero-idle-*`、`hero-attack-*`、`hero-hurt-*` × 4 方向 + `slime-idle`）、[`world-spec.json`](../../Assets/NLI_Prototype_Kit/Documentation/world-spec.json)（5 个 Room）、`Compiled Wall Geometry`（烘焙圆角立体墙与门洞数据）、[`sfx-cues.json`](../../Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json)（23 个 `snake_case` 音效配方）及图集校准元数据。
- **体积对比**：从 **172.79 MB** 原始素材压缩至 **8.91 MB（减少 94.8%）**。

## 架构与功能模式

- **引擎无关核心与适配器**：[`sim.js`](sim.js)（零 Phaser/DOM 的确定性 `Dungeon Simulation`）、[`audio.js`](audio.js)（消费 23 个 `sfx-cues.json` 音效键的 Web Audio 合成器）、[`strings.js`](strings.js)（语义文本格式化），以及 [`game.js`](game.js)（Phaser 3 `Presentation Adapter`）。
- **Play Showcase（5 个 Room）**：
  - `overworld`（阳光村口草地外景（大厅 hall 为默认起始房间） + **Boss 傀儡 `boss_golem` AI** 与双倍金币掉落）
  - `hall`（大厅 + 长老宝石商店、木箱压板、宝箱与传送门）
  - `elbow`（青苔侧翼：洞穴蝙蝠、金钥匙、密梯）
  - `puzzle`（机关房：红蓝水晶开关、周期地刺与原生半心 HUD）
  - `arena`（竞技场：史莱姆 Boss 战与通关判定）
- **Pack Inspector（素材检视器）**：顶部一键切换 `Play Showcase` / `Pack Inspector`，提供 **11 个分类筛选**（`all` + `tiles` / `buildings` / `nature` / `props` / `characters` / `enemies` / `items` / `ui` / `vfx` / `enemies_static_ref`）、**5 种背景**（Grass / Dungeon Stone / Dark / Light / Checker）、**Scale Lineup**（64px 网格 + 脚底准星比例尺对比）与 **4 向动画逐帧拖拽检视器**（含脚底 `anchor` 准星与图集元数据检查）。

## 本地运行

由于 Phaser 3 通过 `fetch` 加载 JSON 与多页图集，请使用任意本地静态服务器打开仓库或本目录：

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
npm run test:phaser                    # 重建 MultiAtlas 并运行静态 + Playwright WebGL / Pack Inspector 校验
```

更多脚本说明见 [`Tools/README.md`](../../Tools/README.md)。

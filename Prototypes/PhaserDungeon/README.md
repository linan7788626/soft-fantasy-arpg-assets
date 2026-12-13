# Phaser 3 Vertical Slice (`Prototypes/PhaserDungeon`)

基于 `Assets/NLI_Prototype_Kit` 自动打包生成的 **Phaser 3 (WebGL)** 地牢试玩原型与标准 MultiAtlas 资源包。

## 资源打包管线

运行以下命令可从原始高分辨率素材无损派生（绝不修改 `Assets/NLI_Prototype_Kit/Sprites/` 原字节）Phaser 3 专用资源：

```bash
npm run build:phaser
```

输出位于 `Prototypes/PhaserDungeon/assets/`：
- **`dungeon-atlas-0.png` + `dungeon-atlas.json`**：单张 `2048×2048` Phaser 3 MultiAtlas，收纳全部 **106 个校准帧**（4 方向走路/推箱/待机/挥剑/受击 + 史莱姆 + 蝙蝠 + 长老 + 水晶开关 + 地刺 + 密梯 + 半心 HUD + 道具/特效），每帧自带 `anchor` 脚底锚点（`sprite.setOriginFromFrame()` 自动对齐）。
- **`floor.jpg` / `wall_cap.jpg` / `wall_face.jpg`**：512px 级 WebGL 友好的 `TileSprite` 无缝平铺贴图。
- **`dungeon-config.json`**：Phaser 3 动画表（`hero-walk-*`、`hero-attack-*`、`slime-idle` 等）、4 个房间配置、生物群系色板与机关坐标。
- **体积对比**：从 60.94 MB 原始 PNG 压缩至 **4.35 MB（减少 92.9%）**，WebGL 单次纹理绑定即可批处理绘制所有精灵。

## 本地运行

由于 Phaser 3 通过 `fetch` 加载 JSON 与图集，请使用任意本地静态服务器打开本目录：

```bash
npx serve Prototypes/PhaserDungeon
# 或
python3 -m http.server 8080 --directory Prototypes/PhaserDungeon
```

然后访问 `http://localhost:8080`（或 `serve` 输出的地址）。

## 校验

```bash
npm run test:phaser
```

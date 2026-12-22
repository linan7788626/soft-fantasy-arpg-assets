# NLI Curated Toy-Diorama Kit (`v1.5.0-curated-diorama-pack`)

本目录保存《塞尔达传说：织梦岛》（Switch）风格 2D 暖色陶土微缩模型 ARPG 策划套件的 **`233` 个原生精选素材**（[`Sprites/`](Sprites/)：`160` 件套件素材含 `21` 张认证无缝地砖、`14` 套认证 `4×4` Wang 角点自动平铺表、`6` 件模块化断崖/单向跳坡/绳桥物件、`6` 件地牢机关/矿轨物件、回旋镖与 `4` 件经典塞尔达收集圣物（生命容器/心之碎片/飞马靴/洛克羽毛）、`14` 件键帽/圣物/存档横幅/角色情绪头像 UI 与 `6` 张基础手绘半身像覆盖全部 6 位角色 + `9` 张主角方向动作表 + `64` 套多帧角色/Boss（含第 4 位星界大魔导师与第 5 位分段式翡翠巨蛇 Moldorm Boss）/生态动态环境（含 4 帧摇曳地牢壁灯火把）/城镇 NPC/怪物/岸线/火盆/VFX 动画表）以及配套规范与 SHA-256 溯源清单（[`Documentation/`](Documentation/)）。

所有原生图片均保持无损像素（`pixelPostprocessing: "none"`），与 [`Assets/NLI_SoftFantasy_ARPG/Sprites/`](../NLI_SoftFantasy_ARPG/Sprites/) 中 **`116` 张去重精选旧包素材**通过 [`Documentation/sprite-catalog.json`](Documentation/sprite-catalog.json) 统一编目（合计 **`349` 个唯一原生文件**）。

## 核心清单与文档

- [`Documentation/kit-assets.json`](Documentation/kit-assets.json)：素材注册表（分类、脚底 Pivot、尺寸比例、无缝轴与动画定义）。
- [`Documentation/sprite-catalog.json`](Documentation/sprite-catalog.json)：由 `npm run build:catalog` 生成的统一校准目录（含 Alpha 裁切框、脚底坐标、`pushContactOffsets` 与无缝/Wang MAE 评分）。
- [`Documentation/world-spec.json`](Documentation/world-spec.json)：17 房间互动试玩展厅的数据驱动布局与机关规范。
- [`Documentation/sfx-cues.json`](Documentation/sfx-cues.json)：Web Audio 合成音效预设。
- `Documentation/*.json`（`26` 份自动发现溯源清单，共 `233` 条 SHA-256 记录，与 `Sprites/` 内 `233` 个文件一一对应）。

## 快速使用与校验

- **中文总览与 Phaser 4 / `pyquest` 接入指南：** [`README_START_HERE.md`](../../README_START_HERE.md)
- **Phaser 4 (`4.3.0`) 17 房间展厅与独立 WebP SDK：** [`Prototypes/PhaserDungeon/README.md`](../../Prototypes/PhaserDungeon/README.md)
- **离线资产浏览器：** 直接双击仓库根目录 [`preview.html`](../../preview.html)
- **自动化构建与质检命令：**

```bash
npm run build:phaser                  # 重建 sprite-catalog.json、MultiAtlas、Core/Full WebP SDK、Tiled 地图与拟音 .ogg 音频
python3 Tools/kit-tests/native_art.py # 校验 233 条 SHA-256 溯源、边界 Alpha、脚底锚点、21 张无缝/14 套 Wang 贴图与资源树整洁度
npm run test:sim                      # 核心仿真、墙体烘焙、Tiled/HUD/Audio 与天气/光影单元校验（36/36）
npm run test:phaser                   # Phaser 4.3 运行时（17 房间）、音频解码、Core/Full WebP 分级包与 Pack Inspector 端到端验收
```

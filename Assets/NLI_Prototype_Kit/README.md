# NLI 地牢与主角动作套件 v0.15

主角拥有四个方向的战斗动作（每向3帧挥剑、2帧受击）与完整《塞尔达传说：织梦岛》风格核心技能与地牢机关库：
- **P0 地牢核心机关（v0.15 新增）**：机关房新增**水晶切换开关**（`Crystal_Switch_Blue.png`，挥剑/回旋斩/炸弹/弓箭均可敲击切换蓝↔红状态并升降对应颜色的障碍方格）、**周期伸缩地刺陷阱**（`Floor_Spikes_Out.png`，伸出时造成 0.5 心伤害并由原生半心图标 `HUD_Heart_Half.png` 精准渲染），以及 L 形回廊东侧的**下楼石阶密梯**（`Stairs_Dungeon_Down.png`，靠近按 E 直达竞技场）。
- **Phaser 3 专用图集打包与垂直切片（v0.15 新增）**：新增 `npm run build:phaser` 打包管线（`Tools/build-phaser-pack.mjs`），在不修改任何原始 PNG 字节的前提下，将全部 106 个校准帧（含脚底 `anchor` 锚点）无损派生为单张 `2048×2048` Phaser 3 MultiAtlas + 3 张 `TileSprite` 平铺贴图（总体积从 60.94 MB 压至 **4.35 MB，减少 92.9%**），并附带可运行 Phaser 3 试玩工程 `Prototypes/PhaserDungeon/` 与自动化验证 `npm run test:phaser`。
- **战斗与探索**：长按空格蓄力（0.45s）释放 360° 金色回旋斩；按 F 射出远程箭矢（狙击洞穴蝙蝠、敲击水晶开关、击碎木桶或击退史莱姆）；按 B 放置定时炸弹炸碎石堆；按 Shift 冲刺闪避；大厅长老支持对话与宝石商店（`1` 买炸弹、`2` 买箭矢）；右侧栏集成地牢小地图、任务清单、速通计时器与冷却条。全场景采用立体微缩石材、墙基 AO、墙顶投影、泛光与免依赖合成音效。套件累计保留71张原生图，预览内嵌62张（53模块+9动作图集）。

## 预览与操作

打开仓库根目录 `Prototypes/DungeonWalk/index.html`，可单独复制离线打开。方向键/WASD 移动，E 互动，空格攻击。支持四种房间、朝向/动作选择、动作演示、逐帧、帧率、深浅/棋盘背景及碰撞格。停止移动使用独立站姿。动作选择器用于逐帧检查，场景中的真实移动/推箱会选择相应动作。

大厅的木箱压住压力板后，沿北门继续走即可进入 L 形回廊。走近回廊右侧的金钥匙即可拾取（左上角显示钥匙徽章），再从入口原路返回。靠近大厅蓝金宝箱按 E 开箱。开箱后，大厅右下的蓝色传送门开启，走近按 E 进入战斗房。面朝史莱姆按空格挥剑，出剑方向同步播放原生金色弧光与命中星光特效，看到蓄力提示时可以退开。主角和史莱姆各有三点生命（左上角显示原生红心 HUD）；史莱姆降至 1 点生命时会掉落红药水，受伤时走近即可回复 1 点生命（满血保留不浪费）。击败史莱姆后穿过北门即通关。倒下时按 R 或 E 只重试战斗。两个房间各自保留木箱和压力板状态，钥匙也会随角色返回。网页的“重开谜题”按钮可重新开始。门口的短折廊通过切换场景表现。手动选择房间会重开试验，机关房保留独立试验入口。

大厅采用暖橙石墙、琥珀地砖和深蓝墙顶，回廊使用金色墙面、橄榄绿地砖和青绿墙顶。配色由同一份清单的 `palette` 提供，原生图像按房间在绘制时着色。

推箱先按正常行走速度接近箱面，再用320ms推动箱子，最后100ms松手过渡至待机。手部接触点随箱面移动，箱子落定后判定压力板。自动靠近会检查路径和终点碰撞。箱子地面碰撞与高于地面的绘制轮廓分离，允许从箱后接近，不会把向下推箱者困在整格碰撞中。

## 四面墙与坐标

围墙厚40逻辑像素，墙面向上投影128，总投影高度168（上一版为88）。内外角保留12px圆角；石材按32px一层重复，避免把原有石块纵向拉长。门洞直接从同一面墙中扣除，宽80、高104；门扇嵌入76×100的区域。墙顶连续跨过入口，周围石缝共用同一套坐标，不再叠加独立石门框或门墩。

`Documentation/manifest.json` 中 `walls.layouts` 为两端共用的圆角轮廓、墙面变换和前景区域。`cap_outer_contours` 与 `cap_hole_contours` 分别记录墙帽外轮廓和室内空洞；`walls.gate.render_mode` 为 `carved-wall`，`opening.contour` 为实际门洞，`opening.leaf_rect` 为门扇位置。开门时隐藏门扇，墙体几何不变。旧版开/关门原图归档保留，不再参与当前渲染。

生成逻辑见 `Tools/wall_geometry.py`。网页用纹理填充与门洞裁切；Godot用缓存多边形、空洞扣除和重复纹理。所有操作只影响渲染，不改写PNG。高墙下的机关房通道扩为第3至5行，箱子与压力板移到第3行，保持通路可见。

`walks`、`idles`、`pushes` 记录方向动作。每帧含原图左上角坐标 `rect`、脚底 `pivot`，推箱另有 `contact`。`pixel_scale` 在一套图内固定，以头盔尺度校准；屈膝时不会将整帧重新拉到同一高度。`walk` 保留为向右行走的兼容入口。Unity基础metadata仍是单精灵导入，动作切帧以清单为准。

## 工具与证据

- `python3 Tools/build_prototype_kit.py`：只读分析PNG并重建清单、Unity metadata、kit-data.js。依赖 `Tools/kit-tests/requirements.txt`。
- `python3 Tools/kit-tests/native_art.py`：核对五批生成记录哈希、透明边界、帧范围与脚底坐标，不改图。
- `npm run build:preview`：将原图字节、清单和脚本内嵌为独立HTML。
- `npm run test:kit`：离线/独立托管、动作、推箱、机关、三布局墙帽连续性回归。
- `npm run build:godot`：复制原图与清单到独立Godot工程的可重建Art目录。
- `npm run build:phaser` / `npm run test:phaser`：将 62 张原图派生打包为单张 `2048×2048` Phaser 3 MultiAtlas（4.35 MB，减少 92.9%）与 21 组动画配置并校验全部 106 帧零重叠与像素有效性。
- `GODOT_RENDER=1 npm run test:godot`：真实Godot导入、运行与截图；普通 `npm run test:godot` 是无界面引擎测试。

网页报告/截图位于 `Prototypes/DungeonWalk/Validation/`，引擎报告/截图位于 `Prototypes/GodotImport/Validation/`。最新验收为 `Documentation/Acceptance_2026-11-05_integrated.md`。

织梦岛风微缩石材地砖、墙顶、三段式墙面立面与皇家蓝金地毯的新生成记录与 SHA-256 见 `Documentation/diorama-art.json`。北墙火把、蓝金月牙挂旗的新生成记录与复用的斩击/星光/扬尘特效、红心图标、红药水原图路径与 SHA-256 见 `Documentation/atmosphere-vfx-art.json`。新图集的提示词、参考图、原始生成输出与 SHA-256 见 `Documentation/directional-combat-art.json`。东向姿势、史莱姆和传送门的原图路径与哈希见 `Documentation/combat-art.json`。攻击从出手到收招锁定同一朝向。脚下扇区与实际命中判定共用脚底原点、朝向、距离和角度。受击在碰撞瞬间锁定姿势方向。南向挥剑帧用靴底作为锚点，剑尖低于靴底时也不影响角色位置。网页可选择「攻击」或「受击」，用「下一帧」逐个检查。钥匙和宝箱的来源、开盖图提示词与哈希见 `Documentation/quest-art.json`。前几轮提示词、参考图、原始生成输出与哈希分别见 `generation-records.json`、`round2-generation.json`、`round3-generation.json`、`round4-generation.json`、`round5-generation.json`。此前不合格白雾背景曾通过内置image_gen重新生成透明版本；交付文件均逐字节复制最后选用输出，没有本地抠图、缩放或裁切。

## 边界

这是一批可交互美术修订，仍待用户对步态、推箱姿态与新墙体外观作视觉验收。待机是单张静姿，没有呼吸循环；行走/披风仍可能有细节变化，不据此宣称完整角色动画生产定稿。攻击、受击与更多机关不在本批。

网页与 Godot 预览默认隐藏朝向镜头的南侧前景墙。两侧原有石材延伸到下缘并收圆，与地板的低矮边线相接。地面边界仍阻挡角色。穿过北门时保留原有的局部淡化。地板尚非完整自动铺砖集。墙体采用正交圆角连续几何；材质重复尚未证明逐像素对边一致。旧侧墙/柱继续保留为候选原图。Godot实机报告仅覆盖此试验工程；Unity Editor与完整PyQuest运行时集成尚未验收。

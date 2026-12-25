# 机械急诊室

在浏览器里玩的 3D 修机器游戏，手机横屏为主。送来的机器都还在运转，你要一边让它撑住，一边把它修好。一台机器就是一关，现在有两台：

- **星形发动机**：飞机在雷雨里往下掉，九个气缸接连熄火，发动机不能停。
- **深潜器**：海沟里五个舱接连进水，船一直往下沉。

发动机和工具由 `tools/blender/` 里的脚本建模、烘焙，再压成网页用的模型和贴图；天空和声音由代码实时生成，没有外部素材。3D 用 three.js 0.170，从 jsDelivr 加载；字体来自 Google Fonts，所以第一次打开需要联网。

## 运行

```bash
python3 tools/serve.py 8797
```

然后打开 <http://localhost:8797>。不用安装依赖，也没有构建步骤。想在手机上玩，命令后面加 `--lan`，手机和电脑连同一个网络，打开它打印出来的地址。

单独打开发动机：`engine.html#full-0` 直接开修，`#full-1` 是严苛，`#title` 是主界面用的标题画面，发动机在屏幕右边。

## 操作

先点工具，再点坏的地方，镜头推近，工具咬在零件上。之后手指在屏幕哪里动都算，抬手只是停下：扳手画圈拧，钳子拖，焊枪沿缝走，冷却和油壶按住，铁锤踩准节奏点。点空白处松开。这六件是前两台用的，以后的机器可以带自己的工具，手势不变。

| 按键 | 作用 |
|---|---|
| 1–6 | 换工具 |
| ← → | 看相邻的缸 |
| Q / ↓ | 松开，再按回全景 |
| 空格 | 看穿（攒满后可用） |
| P / Esc | 暂停 |
| M | 静音 |

手机可以触屏玩。

## 代码

- `engine.html` `css/engine.css`：发动机单独一页
- `js/game.js`：规则和镜头；`js/faults.js`：十二种故障；`js/mission.js`：整场流程
- `js/engine-bite.js`：每种故障咬住时镜头推多近、工具多大朝哪边、用哪种手势；`js/grip.js`：把手指的动作换算到零件旁边，两台机器共用
- `js/hud.js` `css/hud.css`：操作界面，两台机器共用，用法写在文件开头
- `js/stage.js`：标题画面的手术室，开修时退场
- `js/engine.js`：装配和运动，先 `await Engine.load()` 再 `new Engine()`；`js/sky.js`：天空和反射环境；`js/light.js`：主灯和影子；`js/fx.js`：粒子和后期
- `js/show.js`：约一分钟的演示，每个镜头横屏、竖屏各有机位（`f` 和 `v`），`G.show.start()` 开始，`G.show.stop()` 停，`G.show.active` 表示正在演，`G.show.onend` 是演完的回调
- `js/ui.js`：把发动机的状态接到 `hud.js`，画点火环和零件旁边的圈；`js/audio.js`：声音；`js/feel.js`：每种手势的声音和手机震动
- `home.html` `css/home.css` `js/home.js`：主界面，也是选关：左边色板，右边机器，机器页在后台载入，消息约定写在 `js/home.js` 开头；`js/machines.js`：机器清单，加一台机器在这里加一项
- `js/mate.js`：助手；`js/words.js`：游戏名和评分用词，改名只改这里
- `js/tools.js`：前两台用的六件工具的模型；`js/hand.js`：拿工具的姿势、会动的零件和作业痕迹，按工具表里的手势（`by`）认，换一套工具也能直接引用
- `assets/cards/<id>-wide.webp`：主界面右边的静态图，1600×740，和机器页的标题画面同一个取景
- `js/main.js`：启动、灯光和每帧的循环；`JH.sleep(true)` 停掉渲染循环，`JH.sleep(false)` 接着转，切到后台会自己停，显卡断线会自己接回来；`js/kit.js`：公用小工具
- `view.html`：单独看模型；`tools/bot.js`：自动试玩，走 `hud.js` 的点按，用来测难度。两个都只在本地用

## 重新生成模型和贴图

```bash
tools/blender/build.sh
```

要有 Blender 5.x 和 node，全部重来大约二十五分钟。只改了一部分时可以加图集编号，例如 `tools/blender/build.sh c`；`tools/blender/build.sh stills` 用同样的模型渲几张 Cycles 静帧，拿来和实时画面对比。

- `cylinder.py` `core.py` `tools.py`：气缸、机匣曲轴齿轮、六件工具的建模；`lib.py`：车削、扫掠、体素铸件等基本形
- `mats.py`：材质，磨亮的棱、缝里的油泥、烧蓝和划痕都在这里
- `bake.py` `textures.py` `pack.mjs`：展开和烘焙、转 WebP、减面压缩
- `card_stage.py` `card.py`：选关大图的灯光、相机和影棚，换机器时只换模型
- `assets/engine/`：`mesh.json` 是压缩后的模型；贴图每张四档，`_s` 先上场，之后换成 2048，电脑上气缸和曲轴齿轮再换 `_x`（4096），手机用 `_m`

## 深潜器

第二台机器。海沟里五个舱接连进水，船一直往下沉，你要在到达压溃深度之前堵住漏水，找到让它卡死的阀芯。工具、点按规则和操作界面跟发动机一样；右上的小图是五个舱的水位，点一个就看那个舱，救不过来的舱可以封掉。

- `sub.html#full-0` 直接开修，`#full-1` 是严苛，`#title` 是主界面用的标题画面；不带后缀会回到 `index.html`
- `js/sub/` 是它自己的规则、故障、流程、船、水、声音和演示，`css/sub.css` 只管载入和断线两块提示
- `assets/sub/` 是模型和贴图，手机用 `m/` 里的一套，4.1 MB；`tools/blender/sub/build.py` 一条命令全部重来
- `tools/bot-sub.js`：自动试玩，用来测难度，只在本地用
- 设计、数值、怎么重新生成，写在 `docs/sub.md`

## 手机的预算

下载 8 MB、可见三角面约 30 万、绘制调用约 150 次、贴图显存约 64 MB、渲染像素约 120 万。靠这几样做到：

- `mesh_s.json` 里每个零件有两档，`kit.js` 的 `lod()` 和 `part()` 按画面上的大小挑，影子永远用粗的那档
- 九个缸上重复的零件由 `Engine.herd(cam, 画面高度)` 合成一批画，每帧调一次；原件只是不画，位置和材质照旧，“看穿”也照常
- `main.js` 里的自动降分辨率

模型存成 `.json` 而不是 `.glb`，因为网页版放在 claude.ai 上时，公开链接的访客取不到 `.glb`。

## 加一台机器

整套流程、标准和派活模板在 `.claude/skills/add-machine/`，在这个仓库里用 Claude Code 时说“加一台某某机器”就会照着走。

```bash
python3 tools/new.py crane 起重机
```

这一条从样板 `tools/starter/` 生成一台新机器的空架子：一根越转越慢的主轴，六处故障，六种手势各一处。不改一行就能从主界面进去玩，再从 `js/<id>/` 里的 `layout.js`、`tools.js`、`faults.js`、`mission.js` 改起。工具四到六件，名字、模型和顺序随意，每件写明用哪种手势。

`tools/test/` 用一根拇指把机器从头玩一遍，看手有没有挡住零件和提示、误操作会不会出错，任何一台都能跑。开着 `tools/serve.py 8808`，打开 <http://localhost:8808/tools/test/?id=sub> 点“开始测”，用法写在 `tools/test/index.html` 开头。

`python3 tools/check.py <id>` 查文件、大图、用词和接口；`tools/probe.js` 量性能；`tools/android/build.sh` 打安卓包。

# 机械急诊室

在浏览器里玩的 3D 机械急救游戏，手机竖屏优先。第一台机器：飞机在雷雨里往下掉，九缸星形发动机不能停，你得在它转着的时候把它修好。

发动机和工具由 `tools/blender/` 里的脚本建模、烘焙，再压成网页用的模型和贴图；天空和声音由代码实时生成，没有外部素材。3D 用 three.js 0.170，从 jsDelivr 加载；字体来自 Google Fonts，所以第一次打开需要联网。

## 运行

```bash
python3 tools/serve.py 8797
```

然后打开 <http://localhost:8797>。不用安装依赖，也没有构建步骤。

## 操作

六件工具：扳手画圈拧，钳子夹住拖，焊枪沿缝慢走，冷却按住喷，油壶跟着轴心滴，铁锤踩准节奏敲。

| 按键 | 作用 |
|---|---|
| 1–6 | 换工具 |
| ← → | 换相邻的缸 |
| Q / 右键 | 看全机 |
| 空格 | 看穿（攒满后可用） |
| P / Esc | 暂停 |

手机可以触屏玩。

## 代码

- `js/game.js`：规则、镜头、故障和整场流程
- `js/engine.js`：装配和运动，先 `await Engine.load()` 再 `new Engine()`；`js/sky.js`：天空和反射环境；`js/light.js`：主灯和影子；`js/fx.js`：粒子和后期
- `js/show.js`：约一分钟的演示，每个镜头横屏、竖屏各有机位（`f` 和 `v`），`G.show.start()` 开始，`G.show.stop()` 停，`G.show.active` 表示正在演，`G.show.onend` 是演完的回调
- `js/ui.js`：界面、提示牌和指路；`js/audio.js`：声音；`js/feel.js`：六件工具的声音和手机震动
- `js/title.js` `js/theatre.js`：主界面的标题和无影灯；`js/ward.js`：选关页；`js/machines.js`：机器清单，加一台机器在这里加一项
- `js/mate.js`：助手；`js/words.js`：游戏名和评分用词，改名只改这里
- `js/tools.js`：六件工具的模型，所有机器共用；`js/hand.js`：拿工具的姿势、会动的零件和作业痕迹，不认识发动机，别的机器直接引用
- `assets/cards/`：选关大图，1080×1440
- `js/main.js`：启动、灯光和输入；`JH.sleep(true)` 停掉渲染循环，`JH.sleep(false)` 接着转，切到后台会自己停，显卡断线会自己接回来；`js/kit.js`：公用小工具
- `view.html`：单独看模型；`tools/bot.js`：自动试玩，用来测难度。两个都只在本地用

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

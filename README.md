# 不停机

在浏览器里玩的 3D 机械急救游戏：飞机在雷雨里往下掉，九缸星形发动机不能停，你得在它转着的时候把它修好。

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
- `js/show.js`：约一分钟的演示，`G.show.start()` 开始，`G.show.stop()` 停，`G.show.active` 表示正在演，`G.show.onend` 是演完的回调
- `js/ui.js`：界面、提示牌和指路；`js/tools.js`：手里的工具；`js/audio.js`：声音
- `js/main.js`：启动、灯光和输入；`js/kit.js`：公用小工具
- `view.html`：单独看模型；`tools/bot.js`：自动试玩，用来测难度。两个都只在本地用

## 重新生成模型和贴图

```bash
tools/blender/build.sh
```

要有 Blender 5.x 和 node，全部重来大约二十五分钟。只改了一部分时可以加图集编号，例如 `tools/blender/build.sh c`；`tools/blender/build.sh stills` 用同样的模型渲几张 Cycles 静帧，拿来和实时画面对比。

- `cylinder.py` `core.py` `tools.py`：气缸、机匣曲轴齿轮、六件工具的建模；`lib.py`：车削、扫掠、体素铸件等基本形
- `mats.py`：材质，磨亮的棱、缝里的油泥、烧蓝和划痕都在这里
- `bake.py` `textures.py` `pack.mjs`：展开和烘焙、转 WebP、减面压缩
- `assets/engine/`：`mesh.json` 是压缩后的模型；贴图每张四档，`_s` 先上场，之后换成 2048，电脑上气缸和曲轴齿轮再换 `_x`（4096），手机用 `_m`

模型存成 `.json` 而不是 `.glb`，因为网页版放在 claude.ai 上时，公开链接的访客取不到 `.glb`。

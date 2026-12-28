# 机械急诊室

八个互不依赖的短篇，八位主角，33 场横屏机械急救。渡鸦集团在每个故事里都设了一个局。阿岚得救活一台只剩一缸点火的旧邮机，老周却要让深潜器主动进水，小野要在有人动过手脚的赛道上赢回父亲的清白。

## 试玩

从「选关」进入任一机器，点「开始」选择场次。每章四场，第三章 V8 有五场。想感受压力，先打「03 V8 发动机 → 04 移动维修站」。想试一把违反直觉的操作，先打「02 深潜器 → 02 压低船头」。见[八章的故事和玩法](docs/story.md)、[V8 驾驶和计分](docs/v8-five-races.md)和[0903 版首玩复核](docs/playtests/first-play-0903.md)。

安卓独立试玩包显示为 **机械急诊室·试**，包名 `game.jijiu.eight`。它与老包 `game.jijiu.app` 可以并存，各有自己的本地存档。包内含三维库、模型、纹理、四首原创循环配乐与实时机械音效，主线可以离线玩。发给玩家的版本不包含设备测量入口。

电脑上在项目根目录执行

```sh
python3 tools/serve.py 8810
```

浏览器打开 [本地游戏](http://127.0.0.1:8810/)。需要支持 WebGL 2 的浏览器。无需安装网页运行依赖。换端口或从 `localhost` 换成 `127.0.0.1` 会换用另一份浏览器存档。完整体验以手机横屏为准。

## 一分钟上手

1. 从“开始游戏”进入第一章。“选关”里八台机器都能直接玩。新手可以在主界面点“练手”，试过拧、敲、拔、装、焊、加热、冷却、探测、吸入和打入再出发。
2. 指令键固定在左下角。按钮写着点下去会做的动作。V8 在弯道减速降温，出弯再加速。盾构机还可以直接点土压表的“推进”或“排土”。航海钟这关由船自己前进，偏到虚线右边就点左舵，偏到左边就点右舵，长按可以连续转向。
3. **先选工具，再点故障位置**。咬住后可以把手指挪到旁边操作，露出零件。换工具保留近景，点中的第一敲就算数。要换件时，选抓钳。机器人会把零件递到**画面右侧偏中**。可以直接拖到安装孔，也可以先点一下接住，再顺着虚线装回。
4. 拿 X 光探针，按住滑动查看机壳里面。找到异常就停稳，等黄色进度条走满。看到“继续扫”就移动，看到“居中”就把异常挪到镜框中央。
5. 液氮枪按覆盖面积判定，长按不动无法完成。焊割枪加热仍需按住。连修时先看该换哪件工具，选中后看手势。
6. 趁工具栏底部的青线还在，换对下一件工具可以连修。V8 的连修不会直接奖励距离。标准档会提醒第一次见的故障。严苛档弱化提示，对时机要求更高。卡住时点暂停，看眼下的目标和下一步。“看懂仪表”会解释当前这场的读数。“练习工具”能单独试动作，回来后继续原局。

| 工具 | 动作 | 用在哪 |
| --- | --- | --- |
| 冲击扳手 | 画圈或跟准落点敲 | 锁紧、破冰、接回机械节拍 |
| 机械抓钳 | 夹住拖动 | 取出断件、接件、压回原位 |
| 焊割枪 | 沿线拖或定点加热 | 修缝、切开、把锈件烧热 |
| 液氮枪 | 来回涂抹虚线内的区域，露出暖色的地方再补一遍 | 降温、灭火、冻脆后敲碎 |
| X 光探针 | 按住扫，看到异常停稳 | 隔着机壳定位故障 |
| 气压枪 | 向右下拉吸走，向左上推打入 | 清雾、换油、使用应急针 |

全景选中气压枪时，橙色加号是应急针的注入口。误点就选「收回应急针」或直接换工具，不会消耗针。注入后可以争取五秒时间。车还在跑，船还在走，停机的飞机仍会往下掉。清雾和换油不耗针。关卡中的物理规则只用于游戏。

键盘支持 `1–6` 换工具，`F` 指挥搭档，航海钟用 `←` / `→` 或 `A` / `D` 转向，`E` 接件，`Q` 或 `↓` 退回，`P` 或 `Esc` 暂停，`M` 静音。游戏内也能直接点击按钮。

第一章第三场，看水平仪的气泡。气泡跑向哪边，就用抓钳从哪边的绿框里借一只火花塞，装到另一边。第四场先停机排障，快掉到警戒高度就点「点火爬升」。跑道亮绿灯时再着陆。

## 预览与配乐

主界面只留标题、操作按钮和声音开关。点右侧运转的机器就能看它的演出。也可以点“选关”，选一台后点海报右侧机身。预览中点屏幕返回，开始游戏依旧从“开始”进入。

第 04–08 关的预览分别有 8、9、8、9、14 个实时镜头。镜头跟着滚刀、叶片、连杆、擒纵和泵组动作，使用 `js/cinema.js` 提供的景别变化、跟随标注和光影控制。进入实战恢复互动机位。

在“设置”中关闭“背景音乐”可保留操作音和机械节拍。总声音开关同时控制配乐和音效。浏览器可能需要一次点击才能出声，安卓使用离线曲目。`js/score.js` 管理切换、续播，探测或需要听拍时会压低配乐。

## 八章与进度

| 章节 | 主角 | 最值得试的一次选择 |
| --- | --- | --- |
| 01 星形发动机 · 山谷邮路 | 阿岚 | 从仍能工作的气缸借一只火花塞 |
| 02 深潜器 · 沉默的证人 | 老周 | 借进水让船头下沉，卡准高度取样 |
| 03 V8 发动机 · 八号车的申诉 | 小野 | 选择第几圈挂上维修车，边被牵引边拆盖 |
| 04 盾构机 · 空白地层 | 陆禾 | 土压表和地面互相矛盾时，决定相信哪个 |
| 05 涡扇发动机 · 穿过封锁 | 林姐 | 借发动机余热化冰，利用热迹诱开追兵 |
| 06 蒸汽机车 · 火线专列 | 石叔 | 放空锅炉借坡滑行，带着乘客拆掉锁 |
| 07 航海钟 · 不灭的灯塔 | 阿澈 | 认出空拍，转舵跟随漂移的标门 |
| 08 火箭发动机 · 最后的频段 | 唐工 | 交替熄火发信和点火保高 |

「档案 → 现场手记」可以翻看已赢场次的个人记录。两种难度都能解锁手记。每章的纪念章要求在同一难度完成全章。选场没有解锁限制，退出未完场次后从该场开头重试，已赢的单场分别存档。V8 以决赛最佳冲线差给第三章评级，其他章分别记录四场最佳成绩，按四场最好评级的平均档位取整。

旧单局成绩仍保留，档案里标注“旧版”。1713 已赢的 V8 场次继承胜场，原来的米数不计入新赛制纪录。卸载、清空应用数据或换应用包名会影响本地存档。

## 代码与验证

- `index.html` 和 `js/shell.js` 管理横屏、全屏与安全距离。`home.html`、`js/home.js`、`js/desk.js` 管理标题、选关、设置和档案。每次只激活一台机器。
- `js/hud.js`、`js/gear.js`、`js/grip.js`、`js/hand.js`、`js/feel.js` 管输入、模型、手势、动作和声音。`js/chain.js`、`js/frost.js`、`js/xray.js`、`js/instrument.js`、`js/fog.js` 串联故障、探针显示与清雾。`js/practice.js` 用同一套手势实现练手。`js/delivery.js` 与 `js/mate.js` 负责托盘的落点、机器人关节和手指命中。
- `js/shift.js` 和 `js/debrief.js` 管角色、连修、成就与结算。`js/stories.js`、`js/episode.js`、`js/chapter-picker.js` 和 `js/field-notes.js` 管四场任务、选场、存档和手记。`js/pace.js` 控制空闲场景的绘制频率，并根据设备帧时间调整复杂场景的三维像素数。
- 第一关入口在 `js/main.js`，其余入口在 `js/<id>/main.js`。各章按场次选择对应任务逻辑。
- `tools/android/preview.sh` 构建独立试玩包。`tools/android/build.sh` 保留原版包名与签名流程。原签名不随代码提供。独立试玩版更新必须沿用先前的试玩签名。
- [章节与线索](docs/story.md) · [2237 试车记录](docs/playtests/raven-2237.md) · [真人试玩观察单](docs/playtests/raven-first-play.md) · [1206 试玩验收](docs/review-1206.md) · [0944 历史记录](docs/review-0944.md) · [0157 历史真机记录](docs/eight-checks.md)

```sh
npm test
# 运行浏览器测试需另装 Python Playwright 及本机 Chrome，保持上面的服务开启。
python3 tools/check-stories.py --campaign --out /tmp/butingji-touch --size 750x270
python3 tools/check-desk.py --full --out /tmp/butingji-menu
python3 tools/check-handoff.py --out /tmp/butingji-handoff
python3 tools/check-transitions.py --out /tmp/butingji-steps
python3 tools/check-audio.py --out /tmp/butingji-score
python3 tools/check-cutouts.py --out /tmp/butingji-cutouts
python3 tools/check-practice.py --out /tmp/butingji-practice
python3 tools/check-probe.py --out /tmp/butingji-probe
python3 tools/steer-touch.py --base http://127.0.0.1:8810 --out /tmp/butingji-steer
# 本机需有 Android SDK 与 JDK，详见 tools/android/preview.sh。
tools/android/preview.sh
# 用实际生成的 APK 路径替换下例的变量。
python3 tools/check-stories.py --apk "$APK" --out /tmp/butingji-notes --archive --shots
python3 tools/check-stories.py --apk "$APK" --out /tmp/butingji-play --campaign --shots
python3 tools/check-probe-entry.py --apk "$APK" --size 750x270 --out /tmp/butingji-pick
python3 tools/check-package.py "$APK" --out /tmp/butingji-apk --detour --cornering
python3 tools/check-package.py "$APK" --out /tmp/butingji-teach --lessons --size 750x270
python3 tools/check-v8.py --apk "$APK" --dual --hands RL --out /tmp/butingji-v8
python3 tools/check-v8-journey.py --apk "$APK" --out /tmp/butingji-v8-journey
```

各关文档保留了不同时期的设计、建模和调参记录。当前八关规则与数字以代码、测试报告所标明的版本为准。

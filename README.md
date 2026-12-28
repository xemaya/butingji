# 飓风急修 · TORNADO FIX

八台机器，八个独立故事，每章四场。维修时机器还在动。玩家决定什么时候继续赶路，什么时候让机器慢下来，腾出手把眼前的麻烦处理掉。

## 试玩

在首页左右滑动或点箭头切换章节，在 01 到 04 中点选一场。难度开关一点就能切换「标准」和「严苛」。点「开始游戏」或「继续游戏」直接进入。点右侧画面或放大图标全屏看演示，左上箭头返回。

想先试操作取舍，可以从 **03–03 赛道急修** 开始。预约拖车、减速接驳。十七号继续跑。只换气门尽早脱钩，还是等链条一起换好，就看能不能把时间追回来。

[本轮验收](docs/ideas/tornado/playable-review.md) · [八章玩法和目标](docs/ideas/tornado/README.md) · [32 场故事](docs/ideas/tornado/story-draft.md) · [试玩时看什么](docs/ideas/tornado/playtest.md) · [1347 旧版记录](docs/playtests/tornado-1347.md)

安卓独立试玩包显示为 **飓风急修·试**，包名 `game.jijiu.eight`。它与老包 `game.jijiu.app` 可以并存，各有自己的本地存档。包内含三维库、模型、纹理、四首原创循环配乐与实时机械音效，主线可以离线玩。发给玩家的版本不包含设备测量入口。

电脑上在项目根目录执行

```sh
python3 tools/serve.py 8810
```

浏览器打开 [本地游戏](http://127.0.0.1:8810/)。需要支持 WebGL 2 的浏览器。无需安装网页运行依赖。换端口或从 `localhost` 换成 `127.0.0.1` 会换用另一份浏览器存档。完整体验以手机横屏为准。

## 一分钟上手

1. 主界面的「练手」可以单练六件工具。游戏内点暂停也能练，回去时原局还在。
2. 左下角头像旁写着当前状态，下方按钮写着点按后的动作。右上角预告风险。比如深潜器推进时，绿线表示还能走多远。悬停更方便接人和取样。机甲抬脚时，看另外三条腿还能撑多久。
3. **先选工具，再点故障位置**。咬住后可以把手指挪到旁边操作，露出零件。换工具保留近景，点中的第一敲就算数。要换件时，选抓钳。机器人会把零件递到**画面右侧偏中**。可以直接拖到安装孔，也可以先点一下接住，再顺着虚线装回。
4. 拿 X 光探针，按住滑动查看机壳里面。找到异常就停稳，等黄色进度条走满。看到“继续扫”就移动，看到“居中”就把异常挪到镜框中央。
5. 液氮枪按覆盖面积判定，长按不动无法完成。焊割枪加热仍需按住。连修时先看该换哪件工具，选中后看手势。
6. 趁工具栏底部的青线还在，换对下一件工具可以连修。V8 的连修不会直接奖励距离。标准档会提醒第一次见的故障。严苛档弱化提示，对时机要求更高。卡住时点暂停，看眼下的目标和下一步。“看懂仪表”会解释当前这场的读数。“练习工具”能单独试动作，回来后继续原局。

| 工具 | 动作 | 用在哪 |
| --- | --- | --- |
| 冲击扳手 | 画圈或跟准落点敲 | 锁紧、破冰、接回机械节拍 |
| 机械抓钳 | 夹住拖动 | 取出断件、接件、压回原位 |
| 焊割枪 | 沿线拖或定点加热 | 修缝、切开、把锈件烧热 |
| 液氮枪 | 沿着发热的零件来回扫，哪里还发亮就补哪里 | 降温、灭火、冻脆后敲碎 |
| X 光探针 | 按住扫，看到异常停稳 | 隔着机壳定位故障 |
| 气压枪 | 握住把手，向右下拉吸走，向左上推打入 | 清雾、换油、使用应急针 |

有应急针的场次，在全景选中气压枪时，橙色加号是应急针的注入口。误点就选「收回应急针」或直接换工具，不会消耗针。注入后可以争取五秒时间。车还在跑，船还在走，停机的飞机仍会往下掉。清雾和换油不耗针。关卡中的物理规则只用于游戏。

键盘支持 `1–6` 换工具，`F` 指挥搭档，`E` 接件，`Q` 或 `↓` 退回，`P` 或 `Esc` 暂停，`M` 静音。游戏内也能直接点击按钮。

第一章第三场，看水平仪的气泡。气泡往哪边跑，就从那边绿框里借一只火花塞，给另一边装上。第四场先攒高度，再拉检修把手停机。剩余时间不够再修一件时，点「爬升」重新点火。着陆时看跑道白线，点「滑翔」降下去。轮子落地后，向下拉刹车杆，再夹起药箱交给医生。

## 预览与配乐

每次打开都会播放片头，螺栓在风眼里咬紧后停在片名。随时点屏幕都能进入首页。设置在右上角。打开「精简动效」后只显示片名和静态章图。

在「设置」里分别调音乐和音效的音量。默认音乐 90%，音效 75%。听节拍、听回声时，配乐会暂时放轻。网页需要先有一次点按才能出声。安卓包内置音乐和模型。

## 八章与进度

| 章节 | 主角 | 最值得试的一次选择 |
| --- | --- | --- |
| 01 星形发动机 · 飞越雪山送药 | 阿岚 | 七缸冲出雨带或点亮九缸。停桨检修，白线着陆，拉住刹车，把药箱交给医生。 |
| 02 深潜器 · 沉船里的证人 | 老周 | 借进水让船头下沉，卡准高度取样 |
| 03 V8 发动机 · 八号车的复仇 | 小野 | 弯里收油换时间，直道给油抢位置。也可以不挂维修车，带伤冲线 |
| 04 盾构机 · 地底的求救声 | 陆禾 | 看出土口辨空洞，撑楼、听回声找人，抢在积水前打穿岩壁。 |
| 05 涡扇发动机 · 雪原紧急空投 | 林姐 | 看第一顶伞的方向和风袋，决定第二辆车何时离舱 |
| 06 四足救援机甲 · 火海上的断桥 | 石叔 | 看清梁有没有在下沉，选就地卸腿或先修好再走 |
| 07 核聚变堆 · 停电的寒夜 | 叶宁 | 先分流再剪黑缆，还是稳住反弹的光环直接剪 |
| 08 火箭发动机 · 坠落的空间站 | 唐工 | 先调平支座一口气长推，还是分几次短推给锁钩卸力 |

「档案 → 现场手记」可以翻看已赢场次的个人记录。两种难度都能解锁手记。每章的纪念章要求在同一难度完成全章。选场没有解锁限制，退出未完场次后从该场开头重试，已赢的单场分别存档。V8 以决赛评级为章评级。每场拿 S 都要同时达到车距线和该场的技巧要求，其他章分别记录四场最佳成绩，按四场最好评级的平均档位取整。

旧单局成绩仍保留，档案里标注“旧版”。V8 旧赛制的头两场合成一场，后三场依次前移。旧胜场可以继承，旧米数只在「往期手记」回看。原有蒸汽机车和航海钟手记同样可以回看，机甲和聚变堆从头计分。卸载、清空应用数据或换应用包名会影响本地存档。

## 代码与验证

- `index.html` 和 `js/shell.js` 管理横屏、全屏与安全距离。`home.html`、`js/home.js`、`js/desk.js` 管理标题、选关、设置和档案。每次只激活一台机器。
- `js/hud.js`、`js/gear.js`、`js/workpiece.js`、`js/grip.js`、`js/hand.js`、`js/feel.js` 管输入、模型、手势、动作和声音。`js/chain.js`、`js/frost.js`、`js/xray.js`、`js/instrument.js`、`js/fog.js` 串联故障、探针显示与清雾。`js/practice.js` 用同一套手势实现练手。`js/delivery.js` 与 `js/mate.js` 负责托盘的落点、机器人关节和手指命中。
- `js/shift.js` 和 `js/debrief.js` 管角色、连修、成就与结算。`js/stories.js`、`js/episode.js`、`js/chapter-picker.js` 和 `js/field-notes.js` 管四场任务、选场、存档和手记。`js/pace.js` 控制空闲场景的绘制频率，并根据设备帧时间调整复杂场景的三维像素数。
- 第一关入口在 `js/main.js`，其余入口在 `js/<id>/main.js`。各章按场次选择对应任务逻辑。
- `tools/android/preview.sh` 构建独立试玩包。`tools/android/build.sh` 保留原版包名与签名流程。原签名不随代码提供。独立试玩版更新必须沿用先前的试玩签名。
- [0903 版故事存档](docs/story.md) · [2237 试车记录](docs/playtests/raven-2237.md) · [真人试玩观察单](docs/playtests/raven-first-play.md) · [1206 试玩验收](docs/review-1206.md) · [0944 历史记录](docs/review-0944.md) · [0157 历史真机记录](docs/eight-checks.md)

```sh
npm test
# 运行浏览器测试需另装 Python Playwright 及本机 Chrome，保持上面的服务开启。
python3 tools/check-stories.py --campaign --out /tmp/butingji-touch --size 750x270
python3 tools/check-desk.py --full --out /tmp/butingji-menu
python3 tools/check-desk.py --gestures --full --sizes 844x390,750x270 --out /tmp/butingji-swipe
python3 tools/check-audio.py --out /tmp/butingji-score
python3 tools/check-practice.py --out /tmp/butingji-practice
python3 tools/check-tornado.py --ids engine sub v8 --moves --out /tmp/butingji-moves
# 本机需有 Android SDK 与 JDK，详见 tools/android/preview.sh。
tools/android/preview.sh
# 将 APK 设为上一步输出的安装包路径。测试用 Chrome 打开包内的网页资源，存档与手机隔离。
python3 tools/check-stories.py --apk "$APK" --out /tmp/butingji-notes --archive --shots
python3 tools/check-stories.py --apk "$APK" --out /tmp/butingji-play --campaign --shots
python3 tools/check-tornado.py --apk "$APK" --idle --out /tmp/butingji-idle
python3 tools/check-tornado.py --apk "$APK" --hard --left --size 764x353 --out /tmp/butingji-hard
python3 tools/check-tornado.py --apk "$APK" --touch --ids fusion rocket --out /tmp/butingji-touch78
python3 tools/check-tornado.py --apk "$APK" --ids engine --episodes 4 --double-tap --out /tmp/butingji-restart
python3 tools/check-tornado.py --apk "$APK" --ids fusion --episodes 4 --strategy send --expect-loss --out /tmp/butingji-supply
```

自动打法能核对场次、操作、成绩和重来。它知道看什么，也能按帧响应。判断初见时是否看懂、两指是否顺手和压力是否合适，还要亲自试玩。

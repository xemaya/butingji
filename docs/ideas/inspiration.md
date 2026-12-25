# 别人用 Claude 做的精密机械，能学什么

2026-12-25 看的。标“看过”的是在电脑上打开过，都没有在手机上试。只学想法，不搬代码和造型。

| 作品 | 值得学的 | |
|---|---|---|
| [陀飞轮计时码表](https://www.airsup.ai/lab/mechanical-watch) | 时间能放慢到千分之一；“弄坏它”三个按钮：拆摆轮、磁化、走到没劲。拆掉摆轮，整只表立刻停，仪表跟着归零 | 看过 |
| [运转中的 V8](https://tomreilly.dev/v8/) | 1,297 个零件，拖一下就能在任意位置切开，切开了还在转；每个缸现在在吸、压、爆、排哪一步，底部一排颜色就说清了 | 看过 |
| [剖开的挂锁](https://tomreilly.dev/lock/) | 只剖一刀，五根弹子的高低一眼看懂，不用任何说明 | 看过 |
| [全流量火箭发动机](https://airsup.ai/lab/skill/rocket-engine) | 一个大数字、一根滑杆、一个“切断冷却” | 看过 |
| [涡扇发动机](https://chris.towles.dev/demos/turbofan-explorer) | 从整架飞机一路推到叶片；用脚本查零件穿插，从约 4,900 处降到不足 100 处 | 看过开头 |
| [Watch3D](https://github.com/harukaappscreate/Watch3D) | 约 90 个零件炸开以后照样走时，再一件件装回去 | 只读了说明，网页没载入成功 |
| [teardown](https://github.com/elvarofficial/teardown)、[machine](https://github.com/AirsupHQ/machine-skill) | 两个“一句话做一台机器”的开源技能，MIT 许可。画面和仪表读同一份计算；坏了的后果必须算出来，不能是动画 | 只读了说明 |

## 用到我们这里

1. **看穿时把机器切开、放慢**：现在是时间停住、写两行字。改成切开外壳、放慢还在动，病根自己就看得见，字可以更少。还没做，要先问用户。
2. **演示里炸开以后继续运转**，比静止的爆炸图好看得多。
3. **精密机械单独一条线**：航海钟、起落架，见技能里 design.md 的候选表。

## 代码上的坑（teardown 的说明里记的，没有逐条验证）

- `smoothstep(a, b, x)` 里 a 比 b 大时，Windows 上会得到 0，写成 `1.0 - smoothstep(b, a, x)`。
- 一个像素算出 NaN，泛光会把整帧变黑；`pow()` 的底数要先夹住。
- 切开的模型要给环境遮蔽那一遍也设同样的切面，不然被切掉的一半会留下灰影。

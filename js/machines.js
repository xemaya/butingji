// 机器清单：每台机器是一章。加一台，在这里加一项，再放上它自己的页面和静态图，主界面的代码不用改
//   id     小写字母和数字，成绩按它存，也是和机器页说话时的 from
//   name   机器名，二到五个字最好看；六个字起会自动排成两行
//   line   章节海报要说清玩家能救谁、要做什么，二十个字以内
//   color  左边色板的颜色，要亮一点，上面压黑字
//   still  静态图，1600×740，机器在画面宽 46%–100% 之间，和机器页的标题画面同一个取景
//   page   机器页，用 <iframe src="page#title"> 打开，消息约定见 js/home.js 开头
//   best   成绩的存档键，可不写，默认 best.<id>。发动机沿用最早的键，玩家以前的成绩还在
//   顺序就是故事的顺序，见 docs/story.md
//   act    机器自己特有的临时按钮用的词，没有就不写；主界面不用它，tools/check.py 查用词时认这里
export const MACHINES = [
  { id: 'engine', name: '星形发动机', line: '飞过雪山，把药送到诊所。', act: ['爬升','滑翔'], color: '#b4bd49', still: 'assets/cards/engine-wide.webp', page: 'engine.html', best: ['best'] },
  { id: 'sub', name: '深潜器', line: '救出两个人，把证据带上来。', color: '#eab243', still: 'assets/cards/sub-wide.webp', page: 'sub.html', act: ['推进','悬停'], best: ['best.sub', 'sub.best'] }, // 后一个是它单独试玩时存的
  { id: 'v8', name: 'V8发动机', line: '追上十七号，赢回冠军。', color: '#e2683f', still: 'assets/cards/v8-wide.webp', page: 'v8.html', act: ['加速', '减速'] },
  { id: 'tbm', name: '盾构机', line: '挖通隧道，带工友回家。', color: '#e2ad43', still: 'assets/cards/tbm-wide.webp', page: 'tbm.html', act: ['推进','停推'] },
  { id: 'fan', name: '涡扇发动机', line: '甩掉追兵，空投两辆救援车。', color: '#62bcd4', still: 'assets/cards/fan-wide.webp', page: 'fan.html', act: ['加速','减速'] },
  { id: 'mech', name: '救援机甲', line: '踩着横梁，把十二人背过断桥。', color: '#ff8849', still: 'assets/cards/mech-wide.webp', page: 'mech.html', act: ['迈步','撑住','落脚'] },
  { id: 'fusion', name: '核聚变堆', line: '让全城八个区的暖气热起来。', color: '#8ecbff', still: 'assets/cards/fusion-wide.webp', page: 'fusion.html', act: ['送电','稳环'] },
  { id: 'rocket', name: '火箭发动机', line: '把六个人推回安全轨道。', color: '#8cc4dc', still: 'assets/cards/rocket-wide.webp', page: 'rocket.html', act: ['点火','关火'] },
];

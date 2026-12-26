// 机器清单：一台机器就是一关。加一台，在这里加一项，再放上它自己的页面和静态图，主界面的代码不用改
//   id     小写字母和数字，成绩按它存，也是和机器页说话时的 from
//   name   机器名，二到五个字最好看；六个字起会自动排成两行
//   line   主诉：送来时哪里不对，一句话，二十个字以内
//   color  左边色板的颜色，要亮一点，上面压黑字
//   still  静态图，1600×740，机器在画面宽 46%–100% 之间，和机器页的标题画面同一个取景
//   page   机器页，用 <iframe src="page#title"> 打开，消息约定见 js/home.js 开头
//   best   成绩的存档键，可不写，默认 best.<id>。发动机沿用最早的键，玩家以前的成绩还在
//   顺序就是故事的顺序，见 docs/story.md
//   act    机器自己特有的临时按钮用的词，没有就不写；主界面不用它，tools/check.py 查用词时认这里
export const MACHINES = [
  { id: 'engine', name: '星形发动机', line: '雷雨里气缸接连熄火，再停就要坠机。', color: '#b4bd49', still: 'assets/cards/engine-wide.webp', page: 'engine.html', best: ['best'] },
  { id: 'sub', name: '深潜器', line: '五个舱接连进水，还在往下沉。', color: '#eab243', still: 'assets/cards/sub-wide.webp', page: 'sub.html', act: ['封舱'], best: ['best.sub', 'sub.best'] }, // 后一个是它单独试玩时存的
  { id: 'v8', name: 'V8发动机', line: '渡鸦追上来了，水温压不住。', color: '#e2683f', still: 'assets/cards/v8-wide.webp', page: 'v8.html', act: ['加速', '减速'] },
  { id: 'vault', name: '金库门', line: '小野被锁在金库里，气不多了。', color: '#8fc48a', still: 'assets/cards/vault-wide.webp', page: 'vault.html', act: ['省气', '别抖'] },
  { id: 'cipher', name: '密码破译机', line: '天亮密码就换了，它不能停。', color: '#a9a4dc', still: 'assets/cards/cipher-wide.webp', page: 'cipher.html', act: ['快转', '慢转'] },
  { id: 'loco', name: '蒸汽机车', line: '汽压要爆表，山火紧追车尾。', color: '#e4904f', still: 'assets/cards/loco-wide.webp', page: 'loco.html', act: ['蓄汽','放汽'] },
  { id: 'clock', name: '航海钟', line: '钟差了一拍，船正冲向暗礁。', color: '#68c2b5', still: 'assets/cards/clock-wide.webp', page: 'clock.html', act: ['稳舵','放舵'] },
  { id: 'rocket', name: '火箭发动机', line: '点着了就不能关，喷管快烧穿了。', color: '#8cc4dc', still: 'assets/cards/rocket-wide.webp', page: 'rocket.html', act: ['降温', '省油', '关火'] },
];

// 机器清单：一台机器就是一关。加一台，在这里加一项，再放上它自己的文件夹，界面代码不用改
//   id         小写字母和数字，成绩按它存
//   name       机器名
//   complaint  主诉：送来时哪里不对，一句话
//   level      紧急程度 1–3，数字越大越急
//   minutes    大约几分钟
//   card       大图路径，竖幅 3:4。整张都会露出来，下面五分之一会叠上文字，机器别画到那里
//   page       独立页面，会用 <iframe src="page#full-0 或 #full-1"> 打开，1 是严苛；没有 page 的就是主页面里的发动机
export const MACHINES = [
  { id: 'engine', name: '星形发动机', complaint: '雷雨里气缸接连熄火，再停就要坠机。', level: 2, minutes: 3, card: 'assets/cards/engine.webp' },
  { id: 'sub', name: '深潜器', complaint: '海沟里五个舱接连进水，还在往下沉。', level: 3, minutes: 3, card: 'assets/cards/sub.webp', page: 'sub.html' },
];

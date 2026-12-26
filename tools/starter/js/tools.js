// 工具表：四到六件，每件用一种手势（by），六种手势见 ../grip.js 开头。故障按手势找工具，所以这里删掉一件，用它的故障就不会出现
import { TAU, box, cyl, at, mg, mesh, grp } from '../kit.js';
import { HM } from '../tools.js';
export const TOOLS = [
  { name: '摇把', by: 'turn' }, { name: '拉钩', by: 'drag' }, { name: '胶枪', by: 'trace' },
  { name: '气枪', by: 'hold' }, { name: '油枪', by: 'fill' }, { name: '木槌', by: 'tap' },
];
export const toolFor = by => TOOLS.findIndex(t => t.by === by); // 这种手势是第几件，没有就是 -1

// 模型：工作点在原点，手柄朝 +x，长约 1.8。会动的部件放进 userData.mv，名字见 ../hand.js 开头
const X = (r, l, x) => at(cyl(r, l, 20), x, 0, 0, 0, 0, TAU / 4); // 顺着手柄的圆柱
const MAKE = {
  turn: M => grp(mesh(mg([at(cyl(.20, .22, 6), 0, 0, 0, TAU / 4), at(box(1.3, .13, .10), .75, 0, 0)]), M.steel), mesh(at(cyl(.10, .42, 16), 1.40, 0, .16, TAU / 4), M.red)),
  drag(M) { const jaw = s => { const g = grp(mesh(mg([at(box(.62, .09, .12), -.30, s * .06, 0), at(box(.10, .16, .12), -.58, s * .02, 0)]), M.steel)); g.position.x = .60; return g; }, a = jaw(1), b = jaw(-1), g = grp(a, b, mesh(X(.10, 1.2, 1.20), M.red)); g.userData.mv = { a, b }; return g; },
  trace: M => grp(mesh(mg([X(.05, .4, .20), at(box(.75, .24, .20), .75, 0, 0)]), M.steel), mesh(X(.11, .8, 1.45), M.red)),
  hold(M) { const t = mesh(at(box(.10, .26, .08), 0, -.18, 0), M.brass); t.position.x = .82; const g = grp(mesh(mg([X(.05, .5, .30), at(box(.55, .22, .20), .80, 0, 0)]), M.steel), mesh(X(.17, .75, 1.42), M.copper), t); g.userData.mv = { t }; return g; },
  fill(M) { const t = mesh(at(box(.80, .07, .10), .45, .10, 0), M.steel); t.position.set(.75, .12, 0); const g = grp(mesh(X(.035, .6, .32), M.brass), mesh(X(.17, 1.0, 1.10), M.red), t); g.userData.mv = { t }; return g; },
  tap: M => grp(mesh(at(cyl(.24, .50, 24), 0, 0, .25, TAU / 4), M.wood), mesh(at(box(1.7, .11, .11), .95, 0, .28), M.brass)),
};
export const buildTools = M => TOOLS.map(t => { const g = MAKE[t.by](M); if (t.by === 'tap') g.userData.i = HM; return g; }); // 标成锤子，图标才会侧着放

// V8 的六件工具。编号就是手势：0 画圈 1 拖 2 描线 3 按住到完 4 按到刻度线 5 踩点。钳子和油壶用共用的，其余四件先用简单形状
// 工作点在原点，手柄朝 +x，和 ../tools.js 一致
import { TAU, box, cyl, tube, at, mg, lathe, mesh, grp } from '../kit.js';
import { buildTools } from '../tools.js';
export const SK = 0, PL = 1, GL = 2, WA = 3, OI = 4, TL = 5;
export const TOOLS = [{ name: '套筒' }, { name: '钳子' }, { name: '胶枪' }, { name: '水枪' }, { name: '油壶' }, { name: '正时灯' }];
const X = (g, x, y, z = 0) => at(g, x, y, z, 0, 0, TAU / 4);
export function makeTools(M) {
  const L = buildTools(M), put = (i, ...m) => { const g = grp(...m); g.userData.i = 9; g.traverse(o => { if (o.isMesh) o.castShadow = false; }); L[i] = g; };
  put(SK, mesh(mg([at(cyl(.20, .30, 6), 0, 0, .10, TAU / 4), at(cyl(.12, .22, 20), 0, 0, .34, TAU / 4)]), M.bright), mesh(mg([at(cyl(.20, .13, 24), 0, 0, .50, TAU / 4), at(box(.52, .13, .10, .04), .32, 0, .50)]), M.steel), mesh(X(cyl(.085, .62, 16), .86, 0, .50), M.red));
  put(GL, mesh(X(cyl(.10, .52, 14, .02), .26, 0, 0), M.yellow), mesh(X(cyl(.17, .92, 24), .98, 0, 0), M.ceramic), mesh(mg([X(cyl(.185, .07, 24), .54, 0, 0), X(cyl(.185, .07, 24), 1.46, 0, 0), X(cyl(.03, .7, 10), 1.8, 0, 0), at(box(.10, .42, .10, .03), 1.62, -.26, 0, 0, 0, -.25)]), M.red));
  put(WA, mesh(mg([X(cyl(.17, .34, 18, .10), .17, 0, 0), X(cyl(.085, .56, 14), .58, 0, 0)]), M.brass), mesh(mg([X(cyl(.20, .50, 18), 1.08, 0, 0), at(box(.24, .62, .22, .06), 1.22, -.38, 0, 0, 0, -.28)]), M.ceramic), mesh(tube([[1.34, -.66, 0], [1.50, -.92, .05], [1.86, -.94, .12], [2.15, -.70, .2]], .10, 20, 10), M.red));
  put(TL, mesh(mg([X(cyl(.34, .36, 24, .20), .18, 0, 0), X(cyl(.22, .66, 20), .68, 0, 0), at(box(.26, .66, .22, .06), .88, -.42, 0, 0, 0, -.2)]), M.steel), mesh(X(cyl(.29, .04, 24), -.01, 0, 0), M.glow || M.ceramic), mesh(mg([X(cyl(.235, .10, 20), .98, 0, 0), X(cyl(.345, .06, 24), .32, 0, 0)]), M.black));
  return L;
}

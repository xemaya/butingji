// 这台机器的六件工具。编号就是手势：0 画圈 1 拖 2 描线 3 按住到完 4 按到刻度线 5 踩点敲
// 扳手、钳子、焊枪、铁锤用共用的模型；热风和气瓶是新的，灰盒先用简单形状拼，工作点在原点，手柄朝 +x
import { TAU, box, cyl, lathe, tube, at, mg, mesh, grp } from '../kit.js';
import { buildTools, TOOLS as BASE } from '../tools.js';
export { WR, PL, WD, HM } from '../tools.js';
export const HA = 3, GB = 4;
export const TOOLS = BASE.map((t, i) => i === HA ? { name: '热风' } : i === GB ? { name: '气瓶' } : { name: t.name });
const X = (g, x = 0, y = 0, z = 0) => at(g, x, y, z, 0, 0, TAU / 4);
export function rocketTools(M) {
  const T = buildTools(M), or = M.red.clone(), bl = M.enamel.clone(); or.color.set(0xe0672a); bl.color.set(0x3f86a8);
  // 热风：粗短的枪筒，前面一截烧蓝的钢嘴，手柄往下
  T[HA] = grp(mesh(mg([X(cyl(.17, .34, 28, .13), .30, 0, 0), X(cyl(.185, .05, 28), .14, 0, 0)]), M.exhaust), mesh(mg([X(cyl(.25, .80, 32), .86, 0, 0), X(cyl(.21, .10, 32, .25), 1.31, 0, 0), at(box(.30, .74, .24, .08), 1.02, -.50, 0, 0, 0, .22)]), or), mesh(mg([X(cyl(.262, .07, 32), .58, 0, 0), at(box(.10, .20, .12, .03), .80, -.32, 0, 0, 0, .2)]), M.black));
  // 气瓶：小钢瓶横放，瓶口一只表，前面接一根硬管和快接头
  T[GB] = grp(mesh(X(lathe([[0, 0], [.20, 0], [.27, .07], [.27, .86], [.22, 1.0], [.10, 1.08], [0, 1.08]], 36), 1.95, 0, 0), bl), mesh(mg([X(cyl(.085, .20, 20), .82, 0, 0), X(cyl(.12, .16, 6), .10, 0, 0), at(cyl(.17, .09, 28), .80, .24, .02, TAU / 4)]), M.brass), mesh(at(cyl(.14, .02, 28), .80, .24, .075, TAU / 4), M.ceramic), mesh(mg([tube([[.12, 0, 0], [.40, .02, 0], [.75, 0, 0]], .045, 14, 10), at(box(.02, .13, .015, .004), .82, .28, .09, 0, 0, -.6)]), M.steel));
  T.forEach((g, i) => { g.userData.i = i; g.traverse(o => { if (o.isMesh) o.castShadow = false; }); }); return T;
}

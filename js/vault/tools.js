// 工具表：每件用一种手势（by），六种手势见 ../grip.js 开头。灰盒里模型用简单形状
import { THREE, TAU, box, cyl, at, tube, lathe, mg, mesh, grp } from '../kit.js';
import { HM } from '../tools.js';
export const TOOLS = [
  { name: '摇把', by: 'turn' }, { name: '拉钩', by: 'drag' }, { name: '胶笔', by: 'trace' },
  { name: '听筒', by: 'hold' }, { name: '油壶', by: 'fill' }, { name: '木槌', by: 'tap' },
];
export const toolFor = by => TOOLS.findIndex(t => t.by === by);

// 模型：工作点在原点，手柄朝 +x，长约 1.8。会动的部件放进 userData.mv，名字见 ../hand.js 开头
const X = (r, l, x, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z, 0, 0, TAU / 4); // 顺着手柄的圆柱
const MAKE = {
  turn: M => grp(mesh(mg([at(cyl(.20, .26, 28), 0, 0, 0, TAU / 4), at(box(1.35, .15, .10, .04), .72, 0, .06), at(cyl(.13, .12, 24), 1.36, 0, .08, TAU / 4)]), M.bright), mesh(at(lathe([[0, 0], [.09, 0], [.13, .10], [.12, .36], [.07, .46], [0, .46]], 24), 1.36, 0, .14, TAU / 4), M.wood)),
  drag: M => grp(mesh(mg([tube([[.10, -.20, 0], [-.06, -.16, 0], [-.10, 0, 0], [.02, .10, 0], [.22, .04, 0], [.5, 0, 0], [1.15, 0, 0]], .052, 40, 12)]), M.bright), mesh(mg([X(.075, .10, 1.12)]), M.brass), mesh(at(lathe([[0, 0], [.09, 0], [.13, .14], [.12, .46], [.14, .58], [.08, .64], [0, .64]], 24), 1.16, 0, 0, 0, 0, -TAU / 4), M.wood)),
  trace: M => grp(mesh(at(cyl(.075, .30, 20, .02), .13, 0, 0, 0, 0, TAU / 4), M.brass), mesh(X(.125, .80, .68), M.glass2 || M.ceramic), mesh(mg([X(.14, .10, .32), X(.14, .10, 1.06), X(.05, .42, 1.30), X(.13, .05, 1.52)]), M.steel)),
  hold: M => grp(mesh(mg([at(lathe([[0, .0], [.25, .0], [.27, .05], [.22, .12], [.09, .20], [.07, .30], [0, .30]], 36), 0, 0, 0, TAU / 4)]), M.bright), mesh(tube([[0, 0, .26], [.10, .02, .40], [.45, .10, .36], [.90, .0, .20], [1.25, .05, .12]], .055, 40, 12), M.rubber), mesh(mg([tube([[1.22, .05, .12], [1.45, .26, .10], [1.80, .30, .06]], .035, 20, 10), tube([[1.22, .05, .12], [1.45, -.16, .10], [1.80, -.20, .06]], .035, 20, 10)]), M.steel)),
  fill(M) { const t = mesh(at(box(.55, .06, .12, .02), .30, .05, 0), M.steel); t.position.set(1.05, .12, 0); const g = grp(mesh(tube([[0, 0, 0], [.25, .06, 0], [.60, .02, 0], [.92, -.06, 0]], .032, 28, 10), M.brass), mesh(at(lathe([[0, 0], [.30, 0], [.32, .05], [.29, .20], [.12, .42], [.08, .52], [0, .52]], 40), 1.28, -.34, 0, 0, 0, .30), M.copper), t); g.userData.mv = { t }; return g; },
  tap: M => grp(mesh(mg([at(lathe([[0, 0], [.21, 0], [.25, .05], [.27, .30], [.25, .55], [.21, .60], [0, .60]], 32), 0, 0, 0, TAU / 4)]), M.wood), mesh(at(cyl(.255, .05, 32), 0, 0, .12, TAU / 4), M.brass), mesh(X(.062, 1.7, .95, 0, .30), M.tan || M.wood)),
};
export const buildTools = M => { M.tan = new THREE.MeshStandardMaterial({ color: 0xc08a4e, roughness: .5 }); M.glass2 = new THREE.MeshStandardMaterial({ color: 0x9fe3cf, roughness: .15, metalness: .1, emissive: 0x12382c }); return TOOLS.map(t => { const g = MAKE[t.by](M); if (t.by === 'tap') g.userData.i = HM; g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g; }); }; // 标成锤子，图标才会侧着放

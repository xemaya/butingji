// 工具表：六件，每件一种手势（by），六种手势见 ../grip.js 开头。故障按手势找工具
import { THREE, TAU, box, cyl, at, mg, mesh, grp, tube } from '../kit.js';
import { HM } from '../tools.js';
export const TOOLS = [
  { name: '起子', by: 'turn' }, { name: '镊子', by: 'drag' }, { name: '烙铁', by: 'trace' },
  { name: '试灯', by: 'hold' }, { name: '油针', by: 'fill' }, { name: '拨针', by: 'tap' },
];
export const toolFor = by => TOOLS.findIndex(t => t.by === by);

// 模型：工作点在原点，手柄朝 +x，长约 1.8。会动的部件放进 userData.mv，名字见 ../hand.js 开头
const X = (r, l, x, r2) => at(cyl(r, l, 20, r2), x, 0, 0, 0, 0, TAU / 4), Z = (r, l, x, z, n = 20) => at(cyl(r, l, n), x, 0, z, TAU / 4); // 顺着手柄的圆柱、朝玩家的圆柱
const MAKE = {
  turn: M => grp(mesh(mg([Z(.055, .42, 0, .22), X(.055, 1.15, .60).translate(0, 0, .42), at(box(.30, .17, .05, .012), -.10, 0, .42)]), M.bright), mesh(at(box(.16, .04, .05, .005), 0, 0, .02), M.dark), mesh(mg([X(.135, .74, 1.42).translate(0, 0, .42), X(.155, .08, 1.10).translate(0, 0, .42)]), M.wood)), // 弯柄起子，像摇把一样转
  drag(M) { const leg = s => { const g = grp(mesh(mg([at(box(1.0, .055, .10, .015), -.46, s * .06, 0), at(box(.16, .05, .05, .012), -1.0, s * .012, 0)]), M.bright)); g.position.x = 1.06; return g; }, a = leg(1), b = leg(-1), g = grp(a, b, mesh(mg([at(box(.78, .05, .15, .02), 1.38, .075, 0), at(box(.78, .05, .15, .02), 1.38, -.075, 0), at(box(.10, .20, .16, .03), 1.78, 0, 0)]), M.steel)); g.userData.mv = { a, b }; return g; },
  trace(M) { const tip = new THREE.MeshStandardMaterial({ color: 0x8a3a1c, emissive: 0xff5a14, emissiveIntensity: .9, roughness: .5, metalness: .6 }); return grp(mesh(X(.05, .26, .13, .012), tip), mesh(mg([X(.06, .46, .46), X(.10, .30, .80), X(.13, .05, .97)]), M.steel), mesh(mg([X(.12, .66, 1.32), X(.14, .10, 1.62)]), M.wood), mesh(tube([[1.66, 0, 0], [1.86, .04, 0], [2.0, .16, 0]], .035, 12, 8), M.black)); },
  hold(M) { const bulb = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffa830, emissiveIntensity: .2, roughness: .2 }), t = mesh(at(box(.12, .05, .10, .01), 0, .13, 0), M.brass); t.position.x = 1.05; const g = grp(mesh(X(.028, .60, .30, .010), M.bright), mesh(mg([X(.09, .10, .62), X(.12, .16, .92)]), M.brass), mesh(at(new THREE.SphereGeometry(.13, 18, 12), .76, 0, 0), bulb), mesh(X(.115, .78, 1.38), M.red), t); g.userData.mv = { t }; g.userData.bulb = bulb; return g; },
  fill(M) { const t = mesh(mg([at(cyl(.03, .42, 10), .20, 0, 0, 0, 0, TAU / 4), at(cyl(.13, .05, 20), .42, 0, 0, 0, 0, TAU / 4)]), M.steel); t.position.set(1.36, 0, 0); const g = grp(mesh(X(.022, .60, .30), M.bright), mesh(mg([X(.09, .10, .62), X(.15, .05, 1.34)]), M.brass), mesh(X(.12, .66, 1.0), new THREE.MeshStandardMaterial({ color: 0xc98a2a, roughness: .15, metalness: .1, transparent: true, opacity: .85 })), t); g.userData.mv = { t }; return g; },
  tap: M => grp(mesh(tube([[.02, 0, -.04], [0, 0, .06], [.10, 0, .16], [.34, 0, .20], [.80, 0, .20]], .032, 24, 10), M.bright), mesh(mg([at(cyl(.075, .10, 16), .82, 0, .20, 0, 0, TAU / 4), at(cyl(.095, .84, 16), 1.28, 0, .20, 0, 0, TAU / 4)]), M.brass)),
};
export const buildTools = M => TOOLS.map(t => { const g = MAKE[t.by](M); if (t.by === 'tap') g.userData.i = HM; return g; });

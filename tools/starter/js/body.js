// 机器的样子。灰盒用方盒子拼；做精细模型时只换这个文件，名字和方法留着，别处就不用改
import { THREE, V, TAU, box, cyl, at, mg, mesh } from '../kit.js';
import { L } from './layout.js';
const Z = (r, h, n, z = 0) => at(cyl(r, h, n), 0, 0, z, TAU / 4), X = (r, h, x) => at(cyl(r, h, 28), x, 0, 0, 0, 0, TAU / 4); // 朝玩家的圆柱、横着的圆柱

export class Body {
  constructor(M) {
    const root = this.root = new THREE.Group(), S = L.shaft, [w, h, d] = L.body;
    const add = (geo, m) => { const o = mesh(geo, m); root.add(o); return o; }, part = (name, geo, m) => { const o = this[name] = add(geo, m.clone()); o.position.set(...L[name]); }; // 会坏的零件各用一份材质，才能单独发红
    add(box(w, h, d, .08), M.enamel); add(mg([-2.2, 0, 2.2].flatMap(x => [.72, -.72].map(y => at(box(1.5, .92, .10, .04), x, y, d / 2)))), M.alu); // 机身和六块面板
    this.shaft = add(mg([X(S.r, S.x * 2, 0), ...[-S.x, S.x].map(x => X(S.wheel, .22, x)), ...[-S.x, -1.1, 1.1, S.x].flatMap(x => [0, 1, 2, 3].map(i => { const a = i * TAU / 4, r = Math.abs(x) > 3 ? S.wheel : S.r; return at(box(.26, .14, .14, .02), x, Math.cos(a) * r, Math.sin(a) * r); }))]), M.steel); this.shaft.position.z = S.z; // 主轴、两头的轮子，外加能看出在转的凸块
    part('Nut', Z(.20, .16, 6), M.brass); part('Cart', mg([Z(.20, .34, 24, .05), Z(.10, .12, 16, .26)]), M.copper); part('Block', mg([-2, -1, 0, 1, 2].map(i => at(box(.07, .44, .26, .01), i * .12, 0, .08))), M.alu); part('Pin', Z(.15, .40, 20, .08), M.bright);
    part('Cup', at(box(.34, .46, .16, .03), 0, 0, 0), M.dark); this.fill = add(at(box(.22, .36, .06, .01), 0, .18, 0), M.brass); this.fill.position.set(L.Cup[0], L.Cup[1] - .18, L.Cup[2] + .08);
    // 裂缝和焊上去的一道：沿同一串点排小球，按进度露出来
    const P = L.Seam.flatMap((q, j, A) => j ? Array.from({ length: 14 }, (_, n) => V(...A[j - 1]).lerp(V(...q), (n + 1) / 14)) : []), line = (r, m) => add(mg(P.map(p => at(new THREE.SphereGeometry(r, 8, 6), p.x, p.y, p.z))), m);
    this.Seam = line(.020, new THREE.MeshStandardMaterial({ color: 0x140a06 })); this.weld = line(.034, M.steel); this.reset();
  }
  seam(p) { const g = this.weld.geometry; g.setDrawRange(0, Math.floor(p * L.Seam.length * 14 - p * 14) * g.attributes.position.count / ((L.Seam.length - 1) * 14)); } // 补到几成
  oil(p) { this.fill.scale.y = Math.max(.03, Math.min(1, p)); }
  reset() { for (const k of ['Nut', 'Cart', 'Block', 'Cup', 'Pin']) { this[k].position.set(...L[k]); this[k].material.emissive.setRGB(0, 0, 0); } this.Seam.material.emissive.setRGB(0, 0, 0); this.seam(0); this.oil(1); }
  frame(G) { // 每帧：主轴在转，坏掉的顶杆跟着它一顶一顶
    this.shaft.rotation.x = G.turn * TAU; const f = G.faults.find(f => f.phase); if (f) this.Pin.position.z = L.Pin[2] + .10 * Math.max(0, Math.cos(f.phase() * TAU)); if (!G.faults.some(f => f.by === 'fill')) this.oil(1);
  }
}

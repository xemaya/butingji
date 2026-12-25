// 发动机的故障。每一种只管自己：坏的时候冒什么、要哪件工具、手上动多少算修好、修得好不好。x、y 是换算以后的虚拟指针，见 grip.js
import { THREE, V, TAU, clamp, lerp, rnd, mod } from './kit.js';
import { T, P } from './engine.js';
import { A } from './audio.js';
import { WR, PL, WD, CO, OI, HM } from './tools.js';
import { G, quick } from './game.js';
const hyp = Math.hypot, cr = (x, y, z) => { const f = -G.e.ang; return V(x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z); }, qt = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1, D2 = (a, x, y) => hyp(x - a.x, y - a.y);
// name 故障牌上写的：在哪、怎么了；label 不带位置，还说不准在哪时用；cause 看穿以后写的病根；drain 每秒掉几米；fix 大约几秒修好
class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, drain: 0, done: false, dead: false, idle: 0 }, o); }
  get name() { return typeof this.view === 'number' ? `${this.view + 1} 号${this.on_}` : this.label; }
  upd(dt) { this.t += dt; if (this.touched) this.tw += dt; if (this.done) this.dead = true; }
  finish(q, w = 1) { if (this.done) return; this.done = true; if (G.held === this) G.held = null; G.weld = null; G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a(), { w }); }
  // 画圈：dir=1 顺时针拧紧，-1 逆时针拧松；n 圈拧完
  turn0(x, y) { const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.ac = this.wr = 0; A.click(); }
  turn(x, y, dir, n) { const s = G.scr(this.a()); if (D2(s, x, y) < 12) return 0; const a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ta = a; d = clamp(d, -1, 1) * dir; this.idle = 0; if (d < 0) { this.wr -= d; if (this.wr > 2.2) { this.wr = 0; G.note('反了', this.a(), 1); A.slip(); } } else this.wr = 0; const p0 = this.p; this.p = clamp(this.p + d * quick() / TAU / n); this.ac += Math.abs(this.p - p0) * n * 12; if (this.ac > 1) { this.ac = 0; A.click(.6 + this.p * .4); } return (this.p - p0) * n * TAU; }
}
export class Plug extends Fault { // 火花塞击穿：拧松 → 拔掉 → 换新 → 拧紧
  constructor(k) { super({ k, view: k, drain: 4.6, fix: 8, label: '气缸熄火', on_: '缸熄火', cause: '火花塞击穿' }); this.c = G.e.cyls[k]; }
  born() { this.c.plugOk = false; this.c.plug.children[1].material = G.e.M.black; G.fx.spark(P(this.k, 0, 3.5, .8), 14, 4); G.fx.smoke(P(this.k, 0, 3.5, .8), 4); }
  need() { return [WR, PL, PL, WR][this.st]; } hole() { return P(this.k, 0, 3.5, .62); } a() { return this.hole(); }
  hint() { return ['逆时针画圈', '往外拖', '拖进孔里', '顺时针画圈'][this.st]; } part() { return this.c.plug; }
  puff() { if (this.st === 1 || this.st === 2) { G.fx.fire(this.hole(), 5, 1.1); A.nz(.12, 900, .7, .3, 300); } else G.fx.smoke(P(this.k, -.2, 3.3, -1), 2, .02); }
  put() { this.c.plug.position.copy(this.c.g.worldToLocal(this.jaw.clone())); }
  down(x, y) { if (this.st === 0 || this.st === 3) { this.turn0(x, y); if (!this.st) this.c.wire.visible = false; } else A.grab(); }
  move(x, y) {
    const c = this.c, pl = c.plug; this.idle = 0; if (this.st === 0 || this.st === 3) { const d = this.turn(x, y, this.st ? 1 : -1, this.st ? 1.6 : 1.4); pl.rotation.z += this.st ? -d : d; pl.position.z = .49 + (this.st ? 1 - this.p : this.p) * .26; if (this.p >= 1) { if (this.st) { c.plugOk = true; c.wire.visible = true; A.seat(); A.zap(); G.fx.spark(this.hole(), 16, 3, [2, 4, 7]); this.finish(qt(this.tw, 11, 17, 26), 2); } else { this.st = 1; this.p = 0; A.clink(); } } return; }
    const h = G.scr(this.hole()), D = D2(h, x, y); pl.position.copy(c.g.worldToLocal(G.wld(x, y, h.d - .3))); if (this.st === 1) { this.q = D / (96 * Math.min(1.2, G.fz)); if (this.q > 1) { this.st = 2; this.q = 0; A.pull(); G.fx.smoke(G.wld(x, y, h.d - .5), 3); pl.children[1].material = G.e.M.ceramic; pl.rotation.z = 0; this.jaw = G.wld(x, y, h.d - .3); } } else if (D < 34 * G.fz) { this.st = 3; this.p = 0; pl.position.set(0, 3.5, .75); A.seat(); }
  }
  up() { if (this.st === 1) { this.q = 0; this.c.plug.position.set(0, 3.5, .75); } }
  draw(o) { const s = o.at(this); if (this.st === 0 || this.st === 3) o.turn(s, this); else if (this.st === 1) o.pull(s, this, this.q || 0); else o.home(s, this); }
}
export class Union extends Fault { // 油管接头松脱
  constructor(k) { super({ k, view: k, drain: 2.2, fix: 3, label: '油压在掉', on_: '缸漏油', cause: '油管接头松脱' }); } a() { return P(this.k, .72, 2.05, .62); } need() { return WR; } hint() { return '顺时针画圈'; } part() { return G.e.cyls[this.k].nut; }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 34 * (1 - this.p * .7)) G.fx.oil(this.a(), 2, T(this.k).multiplyScalar(-1.4).add(V(0, .3, .8)), 2.2); }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, 1, 2); G.e.cyls[this.k].nut.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 5, 9, 15), 1.5); } } draw(o) { o.turn(o.at(this), this); }
}
class Trace extends Fault { // 沿缝走焊：焊点按自己的速度追着焊枪，走太快就断弧
  init(pts) { const L = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / .035)); for (let j = 0; j < n; j++) L.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); } L.push(pts[pts.length - 1]); this.L = L; this.i = 0; this.dev = this.dn = 0; this.cut = 0; }
  need() { return WD; } hint() { return '沿缝走，别断'; } a() { return this.at(Math.min(this.L.length - 1, Math.floor(this.i))); }
  down() { A.zap(); G.weld = this; }
  hold(dt, x, y, rd) {
    if (G.weld !== this) return; this.idle = 0; const s = G.scr(this.a()), d = D2(s, x, y); if (d > 88 * G.fz) { this.cut += .7; A.slip(); G.note('断弧', this.a(), 1); G.drop(); return; } let best = this.i, bd = d; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 14); j++) { const e = D2(G.scr(this.at(j)), x, y); if (e < bd) { bd = e; best = j; } } this.dev += Math.min(40, bd) * rd; this.dn += rd; const i0 = Math.floor(this.i); this.i = Math.min(this.L.length - 1, this.i + clamp(best - this.i, 0, 28 * rd * quick())); for (let j = i0; j < Math.floor(this.i); j++) G.bead(this, j); const w = this.a(); if (Math.random() < rd * 50) G.fx.spark(w, 2, 3.4, [5, 5.5, 7]); if (Math.random() < rd * 12) G.fx.smoke(w, 1, .12, { a: .25 }); if (Math.random() < rd * 30) G.fx.pop(w, .16, [1.6, 2.2, 3]);
    if (this.i >= this.L.length - 1.01) { const m = this.dev / (this.dn || 1) / G.fz; this.end && this.end(); A.seat(); this.finish((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, this.cut), 2); }
  }
  up() { G.weld = null; } draw(o) { o.seam(this); }
}
export class Seam extends Trace { // 观察窗密封裂开，往外喷火；缸太烫焊不住，要先喷凉
  constructor(k) { super({ k, view: k, drain: 4.6, fix: 6, label: '窗缝喷火', on_: '缸喷火', cause: '窗缝开裂', bz: .565 }); this.init([[-.285, 1.95], [-.285, 3.2], [.285, 3.2], [.285, 2.35]]); } par() { return G.e.cyls[this.k].g; } at(i) { const p = this.L[i]; return P(this.k, p[0], p[1], .6); }
  need() { return this.hot ? CO : WD; } get wet() { return G.e.cyls[this.k].temp > .52 || G.faults.some(f => f instanceof Fire && !f.done && f.k === this.k); } /* 还烫着、还烧着，拿冷却也咬得住；凉了就松开，换焊枪 */ hint() { return this.hot ? '按住' : super.hint(); }
  upd(dt) { super.upd(dt); const t = G.e.cyls[this.k].temp; if (t < .52) this.hot = false; else if (t > .82 && G.weld !== this) this.hot = true; if (!this.done && Math.random() < dt * 26) G.fx.fire(this.at(Math.floor(lerp(this.i, this.L.length - 1, Math.random()))), 1, .7); }
}
export class Crack extends Trace { // 曲柄臂裂纹，镜头跟着曲轴一起转
  constructor(pts) { super({ view: 'crank', fix: 5, label: '曲柄臂开裂', cause: '曲柄臂开裂', bz: .262 }); this.init(pts); this.m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], .262)), false, 'catmullrom', .1), 50, .011, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .8, .08) })); this.m.userData.keep = 1; G.e.crank.add(this.m); } par() { return G.e.crank; } at(i) { const p = this.L[i]; return cr(p[0], p[1], .27); }
  end() { G.e.crank.remove(this.m); } upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 8) G.fx.spark(this.at(Math.floor(rnd(this.i, this.L.length - 1))), 2, 1.5, [5, 1.6, .3]); }
}
export class Valve extends Fault { // 气门卡死：等摇臂到点，踩着节奏敲三下
  constructor(k, s) { super({ k, s, view: k, drain: 4.2, fix: 3, beat: 1, label: '气缸回火', on_: '缸回火', cause: '气门卡死' }); this.n = this.er = 0; } born() { G.e.cyls[this.k].stuck = this.s; } a() { return P(this.k, this.s ? .34 : -.34, 3.96, .66); } need() { return HM; } hint() { return '红圈缩到底时敲'; } part() { return G.e.cyls[this.k].rock[this.s]; }
  puff() { G.fx.fire(P(this.k, -.3, 3.3, -1.1), 6, 1.6); A.nz(.18, 500, .7, .5, 120); } phase() { return mod(G.e.cyls[this.k].ph - (this.s ? .25 : .75), 1); }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) / Math.max(.2, G.rps * G.slow), p = this.a(); G.swing = 1; if (e < .20 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(e < .1 ? 1 : .7); G.fx.spark(p, 18, 4.5); G.shake = 6; if (this.n >= 3) { G.e.cyls[this.k].stuck = null; const m = this.er / 3; this.finish(m < .075 ? 4 : m < .125 ? 3 : 2, 1.5); } else G.note(e < .1 ? '准' : '稍偏', p, e < .1 ? 4 : 2); } else { this.bad += .34; A.slip(); G.combo = 0; G.note(f < .5 ? '晚了' : '早了', p, 1); G.sink(8); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, 3, Math.min(f, 1 - f) / Math.max(.2, G.rps) < .13); }
}
export class Fire extends Fault { // 起火：冷却喷雾
  constructor(k) { super({ k, view: k, drain: 5, fix: 2, label: '气缸起火', on_: '缸起火', cause: '起火' }); this.hp = 1; } a() { return P(this.k, 0, 3.15, .8); } need() { return CO; } hint() { return '按住'; } down() { return false; }
  wet(dt) { this.idle = 0; this.touched = 1; this.hp -= dt * .8 * quick(); if (Math.random() < .4) G.fx.steam(this.a(), 2, { s1: 1.1, a: .5 }); if (this.hp <= 0) { G.e.cyls[this.k].over = 0; this.finish(qt(this.t, 8, 14, 24)); A.nz(.5, 3000, .6, .5, 700, 'highpass'); } }
  upd(dt) { super.upd(dt); if (this.done) return; this.hp = Math.min(1, this.hp + dt * .06); for (let i = 0; i < 2; i++) if (Math.random() < dt * 34 * (.4 + this.hp)) G.fx.fire(P(this.k, rnd(-.4, .4), rnd(2.2, 3.7), rnd(.5, .8)), 1, .9 + this.hp * .7); if (Math.random() < dt * 9) G.fx.smoke(P(this.k, rnd(-.3, .3), 3.7, .6), 1, .03); } draw(o) { o.gauge(o.at(this), 1 - this.hp, this); }
}
export class Heat { // 发烫的缸：没坏，也可以先喷凉。不算故障，不评分
  constructor(k) { Object.assign(this, { k, view: k, idle: 0, st: 0 }); this.t0 = G.e.cyls[k].temp; } a() { return P(this.k, 0, 2.95, .7); } need() { return CO; } hint() { return '按住'; } upd() { if (G.e.cyls[this.k].temp < .24) this.done = true; } draw(o) { o.gauge(o.at(this), clamp((this.t0 - G.e.cyls[this.k].temp) / (this.t0 - .24)), this); }
}
export class Bolt extends Fault { // 盖板螺栓
  constructor(i, out) { super({ i, out, row: 1, view: 'front', label: out ? '拆开前盖' : '装回前盖' }); this.b = G.e.bolts[i]; if (!out) { this.b.visible = true; this.b.position.z = this.b.userData.z + .3; } } a() { const a = this.b.userData.a; return V(Math.cos(a) * 1.29, Math.sin(a) * 1.29, .8); } need() { return WR; } hint() { return this.out ? '逆时针画圈' : '顺时针画圈'; } part() { return this.b; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, this.out ? -1 : 1, 1.15); this.b.rotation.z += this.out ? d : -d; this.b.position.z = this.b.userData.z + (this.out ? this.p : 1 - this.p) * .3; if (this.p < 1) return; const ok = G.boltN % 2 === 0 || mod(this.i - G.lastBolt, 6) === 3; G.boltN++; G.lastBolt = this.i; if (this.out) { this.b.visible = false; A.clink(); G.fx.spark(this.a(), 6, 2); } else A.seat(); this.finish(ok ? 4 : 3, .5); } draw(o) { o.turn(o.at(this), this); }
}
export class Door extends Fault { // 前盖像舱门一样开合
  constructor(out) { super({ out, view: 'front', label: out ? '拆开前盖' : '装回前盖' }); } a() { return G.e.door.localToWorld(V(2.45, 0, .15)); } need() { return PL; } hint() { return this.out ? '往左拉' : '往右合'; } part() { return this.out ? G.e.knob : null; } down(x) { this.x0 = x; this.o0 = G.e.open; A.creak(); }
  move(x) { this.idle = 0; const k = G.scr(V(0, 0, .6)).k * 1.9, v = clamp(this.o0 + (this.x0 - x) / k); G.e.open = v; if (this.out ? v > .82 : v < .1) { G.tween(G.e, 'open', this.out ? 1 : 0, .25); A.clang(.6); G.shake = 6; this.finish(qt(this.tw, 2.5, 5, 9)); } } up() { if (!this.done) G.tween(G.e, 'open', this.out ? 0 : 1, .4); } draw(o) { o.pull(o.at(this), this, this.out ? G.e.open : 1 - G.e.open); }
}
export class Shard extends Fault { // 齿间的碎片跟着行星架转，夹住往外拉
  constructor(i) { super({ i, row: 1, view: 'front', drain: 2, fix: 2, label: '齿间有碎片', cause: '碎片卡在齿间' }); this.f = i * TAU / 3; this.m = new THREE.Mesh(new THREE.TetrahedronGeometry(.13), new THREE.MeshStandardMaterial({ color: 0xffb070, metalness: 1, roughness: .3, emissive: 0xff3a08, emissiveIntensity: .8 })); this.m.scale.set(1.5, .6, .9); this.m.position.set(Math.cos(this.f) * .97, Math.sin(this.f) * .97, .15); this.m.castShadow = true; this.m.userData.keep = 1; G.e.carrier.add(this.m); }
  a() { return G.e.carrier.localToWorld(V(Math.cos(this.f) * .97, Math.sin(this.f) * .97, .2)); } need() { return PL; } hint() { return '往外拖'; } down() { this.hd = true; this.ht = this.q = 0; A.grab(); }
  hold(dt, x, y) { if (!this.hd) return; this.idle = 0; this.ht += dt; this.q = D2(G.scr(this.a()), x, y) / (92 * Math.min(1.2, G.fz)); if (this.q >= 1) { A.pull(); A.clink(); G.fx.spark(this.a(), 26, 5); G.shake = 6; this.finish(qt(this.t, 14, 24, 40), 1.5); G.e.carrier.remove(this.m); } else if (this.ht > 2.4) { G.drop(); this.hd = false; this.q = 0; this.bad += .5; A.slip(); G.note('滑脱', this.a(), 1); } } up() { this.hd = false; this.q = 0; }
  upd(dt) { super.upd(dt); if (this.done) return; if (Math.random() < dt * 16) G.fx.spark(this.a(), 2, 2.6); if ((this.ck = (this.ck || 0) + dt) > .42) { this.ck = 0; A.nz(.03, 2100, 4, .22); } } draw(o) { o.pull(o.at(this), this, this.q || 0); }
}
export class Dry extends Fault { // 轴承干磨：油嘴对着轴心，一口气加满最好
  constructor(i) { super({ i, row: 1, view: 'front', drain: 1.2, fix: 2.5, label: '轴承干磨', cause: '轴承缺油' }); this.pm = G.e.planets[i].userData.mt; this.n = 0; } a() { const f = this.i * TAU / 3; return G.e.carrier.localToWorld(V(Math.cos(f) * .66, Math.sin(f) * .66, .24)); } need() { return OI; } hint() { return '按住，加满为止'; } part() { return G.e.planets[this.i]; } down() { this.n++; }
  hold(dt, x, y, rd) { this.idle = 0; this.ok = true; this.p = Math.min(1, this.p + rd * quick() / 1.25); if (Math.random() < rd * 26) G.fx.oil(this.a(), 1, V(0, -.2, .5), 1); if (this.p >= 1) { this.pm.emissive.setRGB(0, 0, 0); A.seat(); this.ok = false; this.finish(this.n < 2 ? 4 : this.n < 3 ? 3 : 2); } } up() { this.ok = false; }
  upd(dt) { super.upd(dt); if (this.done) return; if (!this.ok) this.p = Math.max(0, this.p - dt * .1); this.pm.emissive.setRGB(.34 * (1 - this.p), .035 * (1 - this.p), 0); if (Math.random() < dt * 9 * (1 - this.p)) G.fx.smoke(this.a(), 1, .06, { s1: .4, a: .35 }); } draw(o) { o.gauge(o.at(this), this.p, this); }
}
export class Cap extends Fault { // 拔掉铜帽，齿轮组整个抽出来
  constructor() { super({ view: 'front', label: '拆下齿轮组' }); this.q = 0; } a() { return V(0, 0, .72); } need() { return PL; } hint() { return '往外拖'; } part() { return G.e.cap; } down() { A.grab(); } move(x, y) { this.idle = 0; this.q = D2(G.scr(this.a()), x, y) / (130 * Math.min(1.2, G.fz)); if (this.q >= 1) { G.tween(G.e, 'gearOut', 1, 1.1); A.pull(); A.creak(); this.finish(4); } } up() { this.q = 0; } draw(o) { o.pull(o.at(this), this, this.q); }
}
export class Gate extends Fault { // 对正时：曲轴黄点转到正上方时敲两下
  constructor() { super({ view: 'front', beat: 1, label: '装回齿轮组' }); this.n = this.er = 0; } a() { return V(0, 1.17, G.e.gears.position.z + .2); } need() { return HM; } hint() { return '黄点到正上方时敲'; } f() { return mod(G.e.ang - Math.PI, TAU) / TAU; }
  down() { const f = this.f(), e = Math.min(f, 1 - f) / Math.max(.2, G.rps * G.slow); G.swing = 1; if (e < .22 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(1); G.shake = 12; G.fx.spark(this.a(), 30, 5); G.tween(G.e, 'gearOut', this.n > 1 ? 0 : .17, .16); if (this.n > 1) this.finish(this.er / 2 < .09 ? 4 : this.er / 2 < .15 ? 3 : 2, 2); else G.note('再敲一下', this.a(), 3); } else { this.bad += .34; A.slip(); G.note(f < .5 ? '晚了' : '早了', this.a(), 1); G.sink(12); } return false; }
  draw(o) { const z = this.a().z, c = G.scr(V(0, 0, z)), s = o.at(this), q = this.f(); o.orbit(c, D2(c, s.x, s.y), TAU / 4 - G.e.ang + Math.PI, s, Math.min(q, 1 - q) / Math.max(.2, G.rps) < .13); o.pips(s, this.n, 2); }
}

// 发动机的故障。每种写清：看见的（label）、对整台机器的影响（fx）、一步一步怎么修（steps）
// 手势怎么算、一步接一步怎么走、焊完吹凉、冻脆了敲，都是公用的 chain.js；这里只管零件长什么样、影响什么
import { THREE, V, TAU, clamp, lerp, rnd, mod } from './kit.js';
import { P, N } from './engine.js';
import { IW, GR, TO, LN, XR, PU } from './gear.js';
import { Fault, Weld, Hot, WELD, CHILL, qt } from './chain.js';
import { Xray } from './xray.js';
import { Ring } from './engine-probe.js';
import { COST, side } from './engine-sim.js';
import { SX, CRACKS, DRAIN } from './engine-parts.js';
import { A } from './engine-audio.js';
import { G } from './game.js';

const cyl = k => G.e.cyls[k], name = f => f.constructor.name, open = f => G.faults.some(x => !x.done && x !== f && x.k === f.k && x.constructor === f.constructor);
const turn = (n, dir, t) => ({ k: IW, m: 'turn', n, dir, t, h: dir < 0 ? '逆时针画圈' : '顺时针画圈' });
// 坏在哪个缸，就记在哪半边头上：掉多少、烫得快几倍
const hurt = (f, e, heat = 1, c = COST[name(f)]) => { e.d += c; const s = f.k == null ? -1 : side(f.k); if (s >= 0) e.m[s] *= heat; };
const HOT = 1.5, COLD = .6; // 漏油、喷火、着火的那半边烫得快一半；熄了火的缸反而凉

// ================= 一步 =================
export class Union extends Fault { // 油管接头没拧紧
  constructor(k) { super({ k, label: `${k + 1} 号缸漏油`, pos: P(k, .72, 2.05, .62), steps: [turn(2, 1, [3, 5.5, 10])] }); } fx(e) { hurt(this, e, HOT); } part() { return cyl(this.k).nut; }
  upd(dt) { super.upd(dt); if (this.done) return; if (Math.random() < dt * 34 * (1 - this.p * .8)) G.fx.oil(this.hole(), 2, P(this.k, .9, .5, 0).sub(P(this.k, 0, 0, 0)).setZ(1.5), 2.2); if (this.t > 20 && !this.ran && !this.touched) { this.ran = 1; G.flow(); } } // 拖太久，油流到最底下的缸
}
export class Wet extends Fault { // 迎风那边进了水，火花塞打不着
  constructor(k) { super({ k, label: `${k + 1} 号缸进水`, pos: P(k, 0, 3.5, .72), steps: [{ k: PU, m: 'pump', dir: -1, oil: 'air', h: '往左上推，吹干' }] }); } fx(e) { hurt(this, e, COLD); }
  born() { cyl(this.k).wet = 1; cyl(this.k).out = 1; G.fx.steam(this.hole(), 5, { a: .3, s1: .8 }); } gone() { const c = cyl(this.k); c.wet = 0; c.fly = 0; c.out = 0; A.zap(); G.fx.spark(this.hole(), 12, 3, [2, 4, 7]); }
  on(dk) { const c = cyl(this.k); c.wet = 1 - this.p * .9; c.fly = this.p * .5; for (let i = 0; i < dk * 40; i++) G.fx.steam(this.hole(), 1, { a: .3, s0: .08, s1: .5, life: .4, vx: rnd(-2.4, 2.4), vy: rnd(-1.6, 2.4), vz: 2 }); }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 7) { G.fx.spark(this.hole().add(V(rnd(-.2, .2), rnd(-.2, .2), 0)), 4, 1.6, [1.4, 3, 7]); A.nz(.02, 5200, 3, .10); } }
}
export class Fire extends Fault { // 太烫，着了。液氮枪涂满；或者换边，让风吹三秒
  constructor(k) { super({ k, label: `${k + 1} 号缸起火`, pos: P(k, 0, 3.05, .8), steps: [{ k: LN, m:'paint', v: .72, h: '涂满火区，灭火', hot: 1, t: [2, 3.6, 7] }], blow: 0 }); } fx(e) { hurt(this, e, HOT); const s = side(this.k); if (s >= 0) e.fire[s] += 1; }
  born() { cyl(this.k).burn = 1; A.whoosh(); G.fx.pop(this.hole(), 1.3, [4, 1.6, .3]); } gone() { const c = cyl(this.k); c.burn = 0; c.soot = 1; A.ice(); for (let i = 0; i < 6; i++) G.fx.smoke(this.hole().add(V(rnd(-.3, .3), rnd(-.4, .4), 0)), 1, .05, { s0: .15, s1: .9, life: 1.1, a: .5 }); }
  on() { cyl(this.k).frost = Math.min(1, this.p); if (Math.random() < .4) G.fx.steam(this.hole(), 1, { s1: 1, a: .4 }); }
  upd(dt) {
    super.upd(dt); if (this.done) return; if (G.held !== this) this.p = Math.max(0, this.p - dt * .10); const q = 1 - Math.max(this.p, this.blow / 3); for (let i = 0; i < 2; i++) if (Math.random() < dt * 34 * (.35 + q)) G.fx.fire(P(this.k, rnd(-.4, .4), rnd(2.2, 3.7), rnd(.5, .8)), 1, .8 + q * .7); if (Math.random() < dt * 9) G.fx.smoke(P(this.k, rnd(-.3, .3), 3.7, .6), 1, .03);
    if (G.sim.blows(this.k) && this.t > 1) { this.blow += dt; if (this.blow > 3 && G.held !== this) { this.next(this.t < 12 ? 4 : 3); return; } } else this.blow = 0;
    if (G.hard && this.t > 12 && !this.ran) { this.ran = 1; G.spread(this.k); } // 严苛里会窜到旁边的缸
  }
}

// ================= 两三步 =================
const OFF = V(.62, -.46, .3); // 新零件递过来时离原位多远
export class Plug extends Fault { // 火花塞炸了：拧下来，装新的，拧紧
  constructor(k) { super({ k, label: `${k + 1} 号缸熄火`, pos: P(k, 0, 3.5, .66), off: OFF, steps: [turn(1.4, -1, [2.4, 4.4, 8]), { k: GR, m: 'fit', want: 'plug', h: '拖进孔里' }, turn(1.5, 1, [2.4, 4.4, 8])] }); this.c = cyl(k); } fx(e) { hurt(this, e, COLD); } part() { return this.c.plug; }
  born() { const c = this.c; c.out = 1; c.plug.children[1].material = G.e.M.black; G.fx.spark(this.hole(), 14, 4); G.fx.smoke(this.hole(), 4); A.burst(); } gone() { const c = this.c; c.out = 0; c.plug.visible = c.wire.visible = true; c.plug.position.set(0, 3.5, .49); c.plug.children[1].material = G.e.M.ceramic; if (this.done) { A.zap(); G.fx.spark(this.hole(), 16, 3, [2, 4, 7]); } }
  on() { this.c.wire.visible = false; if (this.st !== 1) this.c.plug.position.z = .49 + (this.st ? 1 - this.p : this.p) * .26; }
  left(i) { const p = this.c.plug; if (!i) { A.clink(); G.parts.toss(p); p.visible = false; p.children[1].material = G.e.M.ceramic; } else if (i === 1) { p.visible = true; p.position.set(0, 3.5, .75); p.rotation.z = 0; } }
  put(q) { const p = this.c.plug; if (this.st !== 1) return; p.visible = !!q; if (q) p.position.copy(this.c.g.worldToLocal(q.clone())); }
  puff() { if (this.st === 1) { G.fx.fire(this.hole(), 6, 1.1); A.nz(.12, 900, .7, .3, 300); } else if (this.st) G.fx.fire(this.hole(), 2, .5); else G.fx.smoke(this.hole(), 2, .05, { s0: .08, s1: .5, life: .7, a: .5, vz: 1.6, c: [.5, .52, .52] }); }
}
export class Seam extends Weld { // 观察窗的缝烧裂了，往外喷火。焊上，趁红吹凉；迎着风自己会凉
  constructor(k) { super({ k, label: `${k + 1} 号缸喷火`, steps: [{ ...WELD, h: '沿着缝拖' }, { ...CHILL, t: [2, 4, 8] }] }, [[-.285, 1.95], [-.285, 3.2], [.285, 3.2], [.285, 2.35]].map(([x, y]) => P(k, x, y, .60)), 0, .035); this.secs = G.hard ? 5 : 8; } fx(e) { hurt(this, e, this.st ? 1 : HOT, this.st ? .8 : COST.Seam); }
  born() { this.split(); A.burst(); } gone() { super.gone(); cyl(this.k).glow = 0; }
  upd(dt) {
    if (this.red && !this.done && G.held !== this && G.sim.blows(this.k)) { this.hot += dt; this.p += dt * .24; G.seams.glow(1 - this.p, this.id); if (Math.random() < dt * 9) G.fx.steam(this.mid(rnd()), 1, { a: .22, s1: .5, life: .5 }); if (this.p >= 1) { this.next(3); return; } }
    super.upd(dt); if (!this.done && !this.st && Math.random() < dt * 30 * (1.1 - this.p)) G.fx.fire(this.at(lerp(this.i, this.L.length - 1, Math.random())), 1, .7);
  }
}
export class Flood extends Fault { // 漏的油都流到最低的缸里，活塞顶不动。先吸出来，再拧紧底下的塞子
  constructor(k) { super({ k, label: `${k + 1} 号缸灌油`, pos: DRAIN(k), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'old', h: '往右下拉，吸油', t: [1.6, 3, 6] }, turn(1.6, 1, [2.6, 4.8, 9])], v: 0 }); } fx(e) { hurt(this, e, COLD); e.shake += .5; } part() { return G.parts.drain[this.k]; }
  born() { cyl(this.k).out = 1; } gone() { cyl(this.k).out = 0; G.parts.lv[this.k] = 0; G.parts.drain[this.k].position.z = .60; } on() { if (this.st) G.parts.drain[this.k].position.z = .66 - .06 * this.p; else this.v = 1 - this.p; }
  get smoky() { return !this.st && this.w > .6; }
  upd(dt) { super.upd(dt); if (this.done) return; this.w = (this.w || 0) + dt; if (!this.st) { if (!this.p) this.v = Math.min(1, this.v + dt * .8); } else this.v = 0; G.parts.lv[this.k] = this.v; if (Math.random() < dt * (this.st ? 9 * (1 - this.p) : 16)) G.fx.oil(this.hole(), 1, V(0, -1, .4), .8); }
}
export class Valve extends Hot { // 气门烧粘了。冻一下，一敲就开；不冻也能硬敲，要九下
  constructor(k, s = Math.random() < .5 ? 0 : 1) { super({ k, i: s, label: `${k + 1} 号缸回火`, pos: P(k, s ? .34 : -.34, 3.96, .70), secs: 5, late: '化了', steps: [{ k: LN, m:'paint', v: .66, h: '来回喷满，再敲三下', or: { k: IW, m: 'tap', n: 9, t: [6, 9, 14], h: '不冻就敲九下' } }, { k: IW, m: 'tap', n: 3, h: '敲三下', t: [2, 3.4, 5] }] }); } fx(e) { hurt(this, e, COLD); }
  born() { cyl(this.k).stuck = this.i; A.slip(); } gone() { cyl(this.k).stuck = null; G.parts.ice.visible = false; if (this.done) { A.clang(1); G.fx.spark(this.hole(), 22, 4.5); } } tint() { const v = this.warm ? .35 + .65 * clamp(this.hot / this.secs) : .58 * this.heat ** 1.65, m = G.parts.ice; if (this.owner() !== this) return; m.visible = v > .03; m.position.copy(this.hole()); m.material.opacity = v * .92; }
  owner() { return G.faults.filter(f => f instanceof Valve && !f.done && (f.heat > 0 || f.warm)).sort((a, b) => (b === G.cur) - (a === G.cur))[0] || this; } // 同时粘住两处，霜画在手上那处
  on(n) { super.on(n); if (this.s.m === 'tap') { A.clang(.6); G.fx.spark(this.hole(), 9, 3.5); G.shake = Math.max(G.shake, 5); if (this.warm) for (let i = 0; i < 6; i++) G.fx.steam(this.hole(), 1, { a: .3, s0: .05, s1: .3, life: .4, vx: rnd(-2, 2), vy: rnd(-1, 2) }); } } left(i) { super.left(i); if (!i && !this.force) A.ice(); } strain() { }
  puff() { G.fx.fire(P(this.k, -.3, 3.3, -1.1), 6, 1.6); A.nz(.18, 500, .7, .5, 120); }
}

// ================= 找：推杆弯了 =================
export class Rod extends Fault { // 九个缸都响，就是没劲。拿探针绕一圈，找出弯的那根；切开套管，换新的
  constructor(k, s) { const x = (s ? 1 : -1) * SX; super({ k, x0: x, blind: 1, w: 2.4, label: '劲不够', pos: P(k, x, 2.82, .68), off: V(.7, -.35, .3), steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'trace', v: 30, fire: 1, h: '沿着套管切开' }, { k: GR, m: 'fit', want: 'rod', h: '拖进去，顶出弯的' }], view: 'rods' }); this.x = new Ring(this, k, { hint: '外面看不出，拿X光探针找。', hint2: '绕着圈找，看哪根是弯的。', beat: v => A.tick(v) }); this.cutline([P(k, x, 3.62, .68), P(k, x, 2.02, .68)], .035); }
  fx(e) { e.d += this.blind ? COST.Rod : 1.6; } born() { G.parts.bend(this.k, this.x0 > 0 ? 1 : 0); } gone() { } put(p) { if (this.st === 2) G.parts.put(p); }
  a() { return this.st === 1 ? this.at(this.i) : super.a(); } on() { if (this.st === 1 && Math.random() < .6) { G.fx.spark(this.at(this.i), 5, 3.2); G.fx.pop(this.at(this.i), .16, [3, 1.6, .5]); } }
  left(i) { if (i === 1) { G.parts.open(); A.clink(); G.fx.smoke(this.hole(), 3, .06); } else if (i === 2) { G.parts.fit(); A.clang(.8); } }
  find() { this.blind = 0; this.view = 'all'; this.t = 1; this.label = `${this.k + 1} 号缸推杆弯了`; this.next(qt(this.x.tw, [7, 12, 19])); A.burst(); G.mark(); G.view = 'all'; G.aim(this); }
  upd(dt) { if (this.x.upd(dt)) this.find(); super.upd(dt); }
}
// ================= 最险的一段 =================
const CZ = .30, spot = x => V(x, -.46, CZ), cr = (x, y, z) => { const f = -G.e.ang; return V(x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z); };
export class Core extends Fault { // 还在抖，外面看不出。前盖关着，拿探针找曲轴裂在哪
  constructor(i = Math.floor(Math.random() * 3)) { const x = [-.50, 0, .50][i]; super({ i, blind: 1, boss: 1, w: 2, view: 'front', label: '查前盖里的裂缝', pos: spot(x), steps: [{ k: XR, m: 'scan', h: '' }] }); this.x = new Xray(this, { view: 'front', kind: 'core', a: spot(-.95), b: spot(.95), pos: spot(x), half: .50, hint: '九缸都响了，拿探针照前盖。', hint2: '横着扫，找一张一合的裂缝。', beat: v => A.knock(v) }); }
  fx(e) { e.d += COST.Core; e.shake += 1; } born() { G.parts.where = this.i; } upd(dt) { if (this.x.upd(dt)) this.next(qt(this.x.tw, [6, 10, 16])); super.upd(dt); }
}
export class Gears extends Fault { // 抽出整组齿轮：一抽，九个缸全停。哪一刻抽由玩家定
  constructor() { super({ boss: 1, w: 1, view: 'open', label: '曲轴裂了', pos: V(0, 0, .78), steps: [{ k: GR, m: 'pull', d: 118, k2: .5, way: -.35, h: '往外拖' }] }); } fx(e) { e.d += COST.Core; e.shake += 1; e.wait = true; }
  down(x, y) { if (G.sim.alt < 350 && !this.warn) { this.warn = 1; G.yell('太低了，先把高度拉起来！', 'panic'); return false; } return super.down(x, y); }
  put(p) { G.e.gearOut = p ? .16 * Math.min(1, this.q || 0) : this.done ? G.e.gearOut : 0; } gone() { if (this.done) G.stall(); }
}
export class Hoop extends Fault { // 齿轮后面套着一只不该有的铜圈，正顶着裂纹
  constructor() { super({ boss: 1, w: 1, view: 'crank', label: '有东西顶着', steps: [{ k: GR, m: 'pull', d: 92, k2: .55, way: -.5, h: '夹出来', t: [4, 8, 14] }] }); } hole() { return V(0, 0, .36); }
  put(p) { const r = G.parts.ring; r.position.copy(p ? G.e.crank.worldToLocal(p.clone()) : V(.03, -.01, .31)); } gone() { if (this.done) G.reveal(); }
}
export class Crack extends Fault { // 镜头跟着曲轴一起转，裂纹在画面里是稳的
  constructor(i) { const L = CRACKS[i]; super({ i, boss: 1, w: 2, view: 'crank', label: '曲轴裂了', steps: [{ k: TO, m: 'trace', v: 24, h: '沿着裂纹拖' }] }); this.cutline(L.map(p => V(p[0], p[1], .27)), .02); this.C = this.L; this.m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => V(p[0], p[1], .262)), false, 'catmullrom', .1), 50, .013, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .8, .08) })); this.m.userData.keep = 1; G.e.crank.add(this.m); }
  at(i) { const p = this.C[clamp(Math.floor(i), 0, this.C.length - 1)]; return cr(p.x, p.y, .27); } get L() { return this.C ? this.C.map(p => cr(p.x, p.y, .27)) : this.L_; } set L(v) { this.L_ = v; } hole() { return this.at(this.C.length * .5); } a() { return this.at(this.i); }
  on(j) { G.bead(this, j); const w = this.at(j); G.fx.spark(w, 2, 3, [5, 5.5, 7]); } gone() { if (this.m) { G.bin(this.m); this.m.material.dispose(); this.m = null; } } upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 7) G.fx.spark(this.at(rnd(this.i, this.C.length - 1)), 2, 1.5, [5, 1.6, .3]); }
}
export class Gate extends Fault { // 黄点转到正上方时敲两下，把齿轮组敲回去。全场只有这两下要踩点
  constructor() { super({ boss: 1, w: 2, view: 'open', beat: 1, label: '装回齿轮', n: 0, er: 0, steps: [{ k: IW, m: 'tap', n: 2, h: '黄点到顶上时敲' }] }); } hole() { return V(0, 1.17, G.e.gears.position.z + .2); } get off() { const q = mod(G.e.ang - Math.PI, TAU) / TAU; return Math.min(q, 1 - q) / Math.max(.2, G.rps * G.slow); } set off(v) { } get late() { return mod(G.e.ang - Math.PI, TAU) < Math.PI; } // 离正上方还差几秒
  down() {
    this.touched = 1; const e = this.off; G.knock(); if (e < (G.hard ? .24 : .32)) { this.n++; this.er += e; this.hit = this.n; this.p = this.n / 2; A.clang(1); G.shake = 12; G.hud.buzz([20, 30, 50]); G.fx.spark(this.hole(), 30, 5); G.tween(G.e, 'gearOut', this.n > 1 ? 0 : .17, .16); if (this.n > 1) this.next(this.er / 2 < .11 ? 4 : this.er / 2 < .20 ? 3 : 2); else G.note('再敲一下', this.hole(), 3); }
    else { this.bad += .34; A.slip(); G.note(this.late ? '晚了' : '早了', this.hole(), 1); G.sink(12); } return false;
  }
  draw(o) { const z = this.hole().z, c = G.scr(V(0, 0, z)), s = o.at(this), p = o.p, g = p.g, R = o.R(s, this), r = Math.hypot(s.x - c.x, s.y - c.y), a = TAU / 4 - G.e.ang + Math.PI, hot = this.off < (G.hard ? .24 : .32); p.arc(c.x, c.y, r); p.ink(2, '#fff4d2', .4); if (hot) { p.arc(s.x, s.y, R); g.fillStyle = 'rgba(255,75,43,.45)'; g.fill(); } o.mark(s, this); p.hot = hot; p.arc(c.x + Math.cos(a) * r, c.y - Math.sin(a) * r, 12); g.fillStyle = '#ffd21f'; g.fill(); p.ink(3, '#101816'); for (let i = 0; i < 2; i++) { p.arc(c.x + (i - .5) * 24, c.y + r * .42, 7); g.fillStyle = i < this.n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); p.ink(2, '#fff4d2'); } } // 黄点绕着机匣走，走到顶上那一圈里就敲
}
export const KIND = { Union, Wet, Fire, Plug, Seam, Flood, Valve };

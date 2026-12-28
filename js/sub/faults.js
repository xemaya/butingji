// 故障。每种写清：牌子上写的（label）、坏在哪个舱（k）、对全船的影响（fx）、一步一步怎么修（steps）
// 手势怎么算、一步接一步怎么走、X 光怎么找，都是公用的 ../chain.js 和 ../xray.js；这里只管零件长什么样、影响什么
import { V, clamp, lerp, rnd } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Fault, qt, stepped } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { G, P, NAME, COMPS, CORE, wall } from './game.js';
import { flat } from './bite.js';

const TURN = '顺时针画圈', FROST = '涂满，冻住水柱', SEAM = '顺着虚线拖，别快';
const PULL = { k: PU, m: 'pump', dir: 1, h: '往回拉，吸掉' }, PUSH = { k: PU, m: 'pump', dir: -1, h: '往前推，打进去' };
// 拔下来的零件夹在钳口：点换算到零件自己的坐标，null 是放回原处
const seat = (n, p) => { if (n) n.position.copy(p ? n.parent.worldToLocal(p.clone()) : n.userData.p0); };

// ================= 漏水 =================
class Leak extends Fault { // q0 漏多快，舱/秒
  constructor(k, o) { super({ k, ice: 0, ft: 0, label: `${NAME[k]}进水`, ...o }); } flow() { return this.q0; } fx(e) { e.leak[this.k] += this.flow(); }
  get uw() { return this.hole().y < G.surf(this.k); } // 坏处泡在水里，冻和焊都慢
}
export class Flange extends Leak { // 接头松了：拧紧
  constructor(k, alt = Math.random() < .5, o) { const [x, y] = (alt ? L.flange2 : L.flange)[k]; super(k, { alt, q0: .045, cause: '水压把接头顶松了', key: (alt ? 'flangeB' : 'flangeA') + k, pos: P(k, x, y, wall(k, x, y) + .20), dir: V(-x, -y, 0).normalize().multiplyScalar(.75).add(V(0, .12, .75)).normalize(), steps: [{ k: IW, m: 'turn', n: 2, h: TURN }], ...o }); }
  flow() { return this.q0 * (1 - this.p * .75); } part() { return G.boat.n[this.key]; } jet() { return { p: this.hole(), n: this.dir, q: this.flow() / .036 }; }
}
const ICE = 9, HARD = 3; // 冰撑几秒；不冻硬焊慢几倍
export class Rift extends Leak { // 耐压壳裂了：冻住水柱，趁冰没断焊上。冰断了，焊好的那一截还在。不冻也能顶着水柱硬焊，慢三倍，最多算合格
  constructor(k, alt = Math.random() < .5) {
    super(k, { q0: .340, cause: '船壳擦到岩壁，裂了', w: 2, steps: [{ k: LN, m:'paint', v: .66, h: FROST }, { k: TO, m: 'trace', v: 25, h: SEAM }], raw: 0 }); const [a, r] = (alt ? L.rift2 : L.rift)[k];
    this.cutline(a.map((q, i) => { const x = Math.cos(q * Math.PI / 180) * r[i], y = Math.sin(q * Math.PI / 180) * r[i], z = wall(k, x, y); return P(k, x, y, z).addScaledVector(V(x, y, z).normalize(), -.03); }), .0125);
  }
  born() { this.mesh = G.boat.crack(this.L); A.burst(); G.jolt(9); } gone() { this.mesh && this.mesh.removeFromParent(); this.ice = this.ft = 0; if (G.state === 'play') { G.fx.shards(this.mid(), 14); A.crackle(); } }
  get wd() { return this.i / (this.L.length - 1); } flow() { return this.q0 * (1 - .7 * this.wd) * (this.ft > 0 ? .12 : 1 - .3 * this.ice); }
  mid() { return this.at(lerp(this.i, this.L.length - 1, .4)); } hole() { return this.L ? this.mid() : this.pos; } a() { return this.st || this.force ? this.at(this.i) : this.mid(); }
  jet() { const c = COMPS[this.k].c, p = this.mid(), n = V(c[0] - p.x, c[1] - p.y, 0).normalize().multiplyScalar(.8).add(V(0, .05, .8)).normalize(); return { p, n, q: this.flow() / .20, len: this.L.length * .0125 * (1 - this.wd) }; }
  get s() { const s = this.steps[this.force ? 1 : this.st], z = (this.uw ? .7 : 1) * (this.force ? 1 / HARD : 1); return z === 1 ? s : { ...s, v: s.v * z, ...(this.force && { h: '硬焊，要焊很久' }) }; } need() { return this.st ? TO : [LN, TO]; }
  use(k) { this.force = !this.st && k === TO; this.touched = 1; if (this.force) this.p = this.wd; else if (!this.st) this.p = this.ice; }
  on(j) { if (!this.st && !this.force) { this.ice = this.p; if (Math.random() < .25) A.crackle(); return; } G.bead(this, j); if (this.force) this.raw++; }
  left(i) { if (!i) { this.ft = ICE * (G.hard ? .85 : 1); this.ice = 1; A.ice(); G.fx.shards(this.mid(), 10); } }
  upd(dt) {
    super.upd(dt); if (this.done) return; if (G.weld === this) G.fx.arc(this.a(), dt, this.uw); if (!this.st) { if (G.held !== this && this.ice > 0) { this.ice = Math.max(0, this.ice - dt * .4); if (!this.force) this.p = this.ice; } return; }
    this.ft -= dt; this.ice = clamp(this.ft / 2.5); if (this.ft < 2.5 && Math.random() < dt * 7) A.crackle(); if (this.ft > 0) return; // 冰断了：手里正焊着就变成硬焊，不用重新点
    const on = G.held === this; this.st = 0; this.qs.length = 0; this.ft = this.ice = 0; this.force = on; this.p = on ? this.wd : 0; this.tw = 0; this.touched = +on; this.bad += .3; A.crackle(); A.burst(); G.fx.shards(this.mid(), 14); G.note('冰断了', this.mid(), 1); G.redo(this);
  }
  next(q) { const f = this.force; if (f) { this.st = 1; this.qs.length = 0; this.force = false; } super.next(this.st && (f || this.raw > this.L.length * .4) ? Math.min(q, 2) : q); }
}
export class Crack extends Rift { // 玻璃先爬出裂纹，过一会儿才喷水：看得见要裂在哪，抢得到先手
  constructor(k, alt, wait = 1.3) { super(k, alt); this.q0 *= .76; this.wait = wait; this.label = `${NAME[k]}裂了`; }
  born() { this.mesh = G.boat.crack(this.L); A.crackle(); G.jolt(4); } get dry() { return this.t < this.wait; } flow() { return this.dry ? 0 : super.flow(); }
  upd(dt) { const was = this.dry; super.upd(dt); if (this.done) return; if (this.dry) { if (Math.random() < dt * 14) { A.crackle(); G.fx.shards(this.mid(), 2); } } else if (was) { A.burst(); G.jolt(9); G.fx.shards(this.mid(), 14); } }
}
export class Pane extends Leak { // 观察窗边上的三个压块：拧完一个自动接下一个
  constructor() { super(CREW, { q0: .065, label: '观察窗渗水', cause: '往上走，压差变小，压圈松了', w: 1.6, steps: [0, 1, 2].map(() => ({ k: IW, m: 'turn', n: 1.3, h: TURN })) }); }
  at3(i) { return P(CREW, ...L.pane[i]); } hole() { return this.at3(this.st); } part() { return G.boat.n['pane' + this.st]; } flow() { return this.q0 * (1 - (this.st + this.p) / 3); }
  upd(dt) { super.upd(dt); if (this.look && this.st < 3) this.look.lerp(this.at3(this.st).lerp(this.at3(Math.min(2, this.st + 1)), .62 * clamp((this.p - .35) / .5)), 1 - Math.exp(-9 * dt)); } // 三颗上下排开，快拧紧时镜头就往下一颗平移
  jet() { const o = []; for (let i = this.st; i < 3; i++) o.push({ p: this.at3(i), n: V(-.95, .16 - i * .06, -.02 - .05 * i).normalize(), q: (i === this.st ? 1 - this.p * .8 : 1) * .62, len: .05 }); return o; }
}

// ================= 四场短篇自己的坏处 =================
export class Rent extends Rift { // 压载铁砸裂的口子：留着排水。真要焊也焊得上
  constructor(k, alt) { super(k, alt); this.keep = 1; this.q0 = .10; this.cause = '压载铁砸的'; }
}
const BACK = '逆时针画圈';
export class Keep extends Flange { // 留着别堵的漏口：不闪、不催。手快拧上了，再反着拧开（Loose）
  constructor(k, alt, o) { super(k, alt, { keep: 1, cause: '留着压船头', steps: [{ k: IW, m: 'turn', n: 1.6, h: TURN }], ...o }); }
}
export class Loose extends Fault { // 拧紧的要反着拧松，放水进来
  constructor(k, alt, o) { const f = new Flange(k, alt); super({ k, alt, back: 1, label: `${NAME[k]}要放水`, cause: '接头拧死了', w: 1, pos: f.pos, dir: f.dir, key: f.key, steps: [{ k: IW, m: 'turn', dir: -1, n: 1.3, h: BACK }], ...o }); }
  fx() { } part() { return G.boat.n[this.key]; } upd(dt) { super.upd(dt); if (this.p > .1 && Math.random() < dt * 20 * this.p) G.fx.steam(this.hole(), 1, { s1: .3, a: .3 }); }
}
export class Wheel extends Leak { // 撞歪的舱门：手轮拧动了门才开得了，门缝一直在进水
  constructor(k, pos, node, o) { super(k, { q0: .14, label: '舱门卡住了', cause: '船被撞歪了', w: 1.4, pos, dir: V(-.6, .1, .75).normalize(), steps: [{ k: IW, m: 'turn', n: 3, h: TURN }], ...o }); this.node = node; }
  flow() { return this.q0 * (1 - this.p * .8); } part() { return this.node; } jet() { return { p: this.hole().add(V(.10, -.16, .02)), n: this.dir, q: this.flow() / .06 }; }
}
export class Rack extends Fault { // 倒下来的架子压着人：气压枪往前推顶起来，抓钳拖开
  constructor(k, pos, node) { super({ k, label: '架子压住人了', cause: '撞倒的架子', w: 1.6, pos, steps: [{ ...PUSH, oil: 'air', h: '往前推，顶起来' }, { k: GR, m: 'pull', d: 100, way: 0, h: '往右拖开' }] }); this.node = node; this.n0 = node.position.clone(); this.r0 = node.rotation.z; } // 公用手势会写 p0，原位另起名字
  fx() { } on() { if (!this.st) { this.node.rotation.z = this.r0 * (1 - .75 * this.p); this.node.position.y = this.n0.y + .15 * this.p; } }
  put(p) { if (this.st) this.node.position.copy(p ? this.node.parent.worldToLocal(p.clone()) : V(this.n0.x, this.n0.y + .15, this.n0.z)); } gone() { this.node.visible = false; }
}
export class Grab extends Fault { // 爪子够着了：夹住往上提。船头一翘就够不着，得重来
  constructor(o) { super({ k: -1, w: 1.4, pri: 30, ...o }); } fx() { } get blind() { return !this.reach() && G.cur !== this; } get free() { return this.reach(); }
}

export class Cut extends Fault { // 钩子咬住了样本箱：焊割枪把缆绳割断。缆绳在晃，割口跟着它走
  constructor(e) { const p = e.along(.42); super({ k: -1, label: '箱子被钩住', cause: '黑艇放的钩子', w: 1.6, pri: 60, quiet: 1, pos: p, steps: [{ k: TO, m: 'trace', v: 20, h: '横着割断' }] }); this.e = e; this.at0 = p.clone(); this.cutline([p.clone().add(V(-.15, 0, .05)), p.clone().add(V(.15, 0, .05))], .0075); }
  at(i) { return super.at(i).add(this.e.along(.42)).sub(this.at0); } fx() { } a() { return this.at(this.i); } hole() { return this.e.along(.42); } on() { G.fx.spark(this.a(), 2, 1.6); }
}
export class Hang extends Fault { // 最后那回：把钩子从箱子上摘下来，拖到旧锚上
  constructor(e) { super({ k: -1, label: '把钩子挂到锚上', cause: '黑艇放的钩子', w: 1.6, pri: 60, quiet: 1, pos: e.box.top, steps: [] }); this.e = e; const f = this; this.steps = [{ k: GR, m: 'pull', h: '拖到锚上', t: [3, 5, 8], get d() { const v = f.way_(); return Math.hypot(v.x, v.y) * .94; }, get way() { const v = f.way_(); return Math.atan2(v.y, v.x); } }]; }
  way_() { return flat(this, this.e.anchor.eye().sub(this.hole())); } fx() { } hole() { return this.e.box.top; } looks() { return this.hole().lerp(this.e.anchor.eye(), .5); }
  move(x, y) { this.idle = 0; const h = G.scr(this.hole()), e = G.scr(this.e.anchor.eye()), D = Math.hypot(e.x - h.x, e.y - h.y), l = Math.hypot(e.x - x, e.y - y); this.q = clamp(1 - l / D); this.jaw = G.wld(x, y, h.d - .2); this.put(this.jaw); if (l < 36) { this.hd = false; this.jaw = null; this.next(qt(this.tw, this.s.t)); } } // 要真拖到锚边上才算
  put(p) { const h = this.e.hk; if (this.e.snag) this.e.snag.hold = !!p; h.position.copy(p || this.hole()); }
}

// ================= 配电舱 =================
export class Fuse extends Fault { // 接线盒里有水，保险烧了：吸干，拔旧的，插新的。先拔也行，但没吸干之前不给新的
  constructor() { super({ k: ELEC, label: '灯灭了', cause: '水泡进接线盒，保险烧了', w: 2, pos: P(ELEC, ...L.fuse), off: V(...L.fuseNew).sub(V(...L.fuse)), wet: 1, out: 0, steps: [{ ...PULL, oil: 'old' }, { k: GR, m: 'pull', d: 84, h: '拔掉旧的' }, { k: GR, m: 'fit', want: 'fuse', h: '拖回去插上' }] }); }
  fx(e) { e.fuse = true; } part() { return G.boat.n.fuse; } born() { this.dry = 0; G.boat.burnt(this.part(), true); G.bits.box = 1; this.pop(); } pop() { G.fx.spark(this.hole(), 22, 4); G.fx.smoke(this.hole(), 5); A.zap(); }
  gone() { G.boat.burnt(this.part(), false); this.part().visible = true; seat(this.part()); G.bits.box = 0; if (G.state === 'play') { A.zap(); G.fx.spark(this.hole(), 18, 3, [2, 4, 7]); } }
  get s() { return this.wet && (this.out || G.hud.tool !== GR) ? this.steps[0] : this.steps[this.out ? 2 : 1]; } need() { return this.wet ? this.out ? PU : [PU, GR] : GR; } use(k) { if (k === PU) this.p = this.dry; }
  on() { if (this.s === this.steps[0]) { this.dry = this.p; G.bits.box = 1 - this.p; } } put(p) { const n = this.part(); n.visible = !this.out || !!p; seat(n, p); }
  next(q) {
    const s = this.s, i = this.steps.indexOf(s);
    if (!i) { this.wet = 0; G.bits.box = 0; } if (i === 1) { this.out = 1; G.boat.burnt(this.part(), false); this.part().visible = false; } this.st = i; if (!i && this.out) this.st = 1; super.next(q); if (i === 1 && this.wet) G.note('盒里还有水', this.hole(), 1);
  }
  upd(dt) { super.upd(dt); if (!this.done && !this.out && Math.random() < dt * 3) { G.fx.spark(this.hole(), 4, 1.6, [2, 4, 7]); A.nz(.02, 5200, 3, .10); } }
}
export class Cell extends Fault { // 电池起火：压住火，吸走黑烟
  constructor() { super({ k: ELEC, label: '起火了', cause: '泡过水的电池短路', w: 1.6, pos: P(ELEC, ...L.cell), steps: [{ k: LN, m:'paint', v: .55, h: '涂满火区，灭火' }, { ...PULL, oil: 'mud' }], hp: 1 }); }
  fx(e) { e.fire = this.st ? .5 * G.bits.soot : 1; } part() { return G.boat.n.cell; } born() { A.whoomp(); G.bits.soot = 1; } gone() { G.bits.soot = 0; } on(dk) { if (!this.st) { this.hp = 1 - this.p; if (Math.random() < .4) G.fx.steam(this.hole(), 1, { s1: .5, a: .4 }); } else { G.bits.soot = 1 - this.p; } } left(i) { if (!i) { this.label = '一舱黑烟'; A.ice(); } }
  upd(dt) { super.upd(dt); if (this.done || this.st) return; if (G.held !== this) { this.hp = Math.min(1, this.hp + dt * .06); this.p = 1 - this.hp; } if (Math.random() < dt * 34 * (.4 + this.hp)) G.fx.flame(this.hole().add(V(rnd(-.32, .32), rnd(.06, .16), rnd(-.05, .14))), .5 + this.hp * .7); if (Math.random() < dt * 16) G.fx.smoke(this.hole().add(V(rnd(-.3, .3), .45, 0)), 1, .03, { s0: .10, s1: .55, vy: rnd(.5, 1), a: .6 }); }
}

// ================= 泵舱 =================
export class Rope extends Fault { // 尼龙绳缠住曲轴：冻脆，敲碎，夹走
  constructor() { super({ k: PUMP, label: '主泵快停了', cause: '吸进一截拖网的尼龙绳', w: 1.8, pos: P(PUMP, ...L.crank), steps: [{ k: LN, m:'paint', v: .60, h: '涂满，冻脆' }, { k: IW, m: 'tap', n: 3, h: '敲碎' }, { k: GR, m: 'pull', d: 96, h: '夹走' }] }); }
  fx(e) { e.pump *= .25; } born() { this.v = G.bits.rope = { frost: 0, hit: 0, at: null }; A.groan(); } gone() { G.bits.rope = null; } put(p) { this.v.at = p; } left(i) { if (!i) { this.v.frost = 1; A.ice(); } }
  on(n) { if (!this.st) { this.v.frost = this.p; return; } if (this.st === 1) { this.v.hit = n; G.fx.shards(this.hole(), 12); G.fx.spark(this.hole(), 8, 2.4, [2.4, 3.4, 4.2]); G.jolt(4); A.hit(n); } }
}
export class Mud extends Fault { // 海泥糊住滤网：吸走
  constructor() { super({ k: PUMP, label: '泵里堵了泥', cause: '漫过来的水带着海泥', pos: P(PUMP, L.drum[0], L.drum[1], L.drum[2] + .16), steps: [{ ...PULL, oil: 'mud', h:'向右下拉，吸出海泥' }] }); } fx(e) { e.pump *= lerp(.5, 1, this.p * .8); } born() { G.bits.mud = 1; } gone() { G.bits.mud = 0; } on() { G.bits.mud = 1 - this.p; }
}

// ================= 推进舱、气舱 =================
export class Bearing extends Fault { // 轴承进了海水：吸出脏油，打进新油
  constructor() { super({ k: MOTOR, label: '推力在掉', cause: '轴承进了海水', w: 1.6, pos: P(MOTOR, L.bear[0], L.bear[1], L.bear[2] + .06), steps: [{ ...PULL, oil: 'old' }, { ...PUSH, oil: 'new' }] }); } fx(e) { e.motor *= this.st ? .55 : .40; }
  born() { G.bits.bear = { dirt: 1, dry: 1 }; } gone() { G.bits.bear = { dirt: 0, dry: 0 }; } on() { if (this.st) G.bits.bear.dry = 1 - this.p; else G.bits.bear.dirt = 1 - this.p; }
  upd(dt) { super.upd(dt); if (this.done) return; if (Math.random() < dt * (this.st ? 2 : 6)) G.fx.smoke(this.hole(), 1, .05, { s0: .05, s1: .3, a: .35 }); if (Math.random() < dt * 9 * G.sim.motorEff * 2) G.fx.spark(this.hole(), 2, 1.6); }
}
export class Can extends Fault { // 吸收罐用满了：拔旧，装新，拧紧
  constructor() { super({ k: GAS, label: '气越来越闷', cause: '吸收罐用满了', w: 2, pos: P(GAS, ...L.can), off: V(...L.canNew).sub(V(...L.can)), steps: [{ k: GR, m: 'pull', h: '拔掉旧的' }, { k: GR, m: 'fit', want: 'can', h: '拖回去装上' }, { k: IW, m: 'turn', n: 1.5, h: TURN }] }); }
  fx(e) { e.can = true; } part() { return G.boat.n.can; } born() { G.boat.burnt(this.part(), true); } gone() { G.boat.burnt(this.part(), false); this.part().visible = true; seat(this.part()); } put(p) { const n = this.part(); if (this.st > 1) return; n.visible = !this.st || !!p; seat(n, p); } left(i) { if (!i) { G.boat.burnt(this.part(), false); this.part().visible = false; } else if (i === 1) { this.part().visible = true; seat(this.part()); } }
}

// ================= 外面看不见的三处 =================
// 藏着的坏处共用的：找到了镜头推过去接着修，全修好屏才合上
const Hidden = B => class extends B {
  upd(dt) { if (this.x.upd(dt)) { this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [5, 9, 15])); this.seen && this.seen(); G.view = 'all'; G.aim(this); G.redo(this); } if (this.done) { this.t += dt; if (this.x.o <= 0 || !this.x.shut) this.dead = true; return; } super.upd(dt); }
};
const pick = (n, last) => { let i; do i = Math.floor(rnd(n)); while (i === last); return i; }; let foam0 = -1, wall0 = -1, spool0 = -1; // 不和上一次同一处
const WX = L.wall.x, WY = L.wall.y, WC = [3, 2], TILE = .115; // 内壁那块面分成几格，每格里随机
export class Wall extends Hidden(Fault) { // 气舱的内层裂了：找到往里吸气泡的那条缝，切开内衬板，打进密封胶
  constructor() {
    const i = wall0 = pick(WC[0] * WC[1], wall0), x = lerp(...WX, (i % WC[0] + rnd(.25, .75)) / WC[0]), y = lerp(...WY, (Math.floor(i / WC[0]) + rnd(.3, .7)) / WC[1]), at = (u, v) => P(GAS, u, v, L.wall.z), pos = at(x, y);
    super({ k: GAS, blind: 1, view: 'wall', label: '舱压在掉', cause: '气舱的内层裂了', w: 2.4, pos, steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'trace', v: 34, h: '顺着虚线切开' }, { ...PUSH, oil: 'mud' }] });
    this.x = new Xray(this, { view: 'wall', kind: 'wall', a: at(WX[0], WY[1]), b: at(WX[1], WY[1]), c: at(WX[0], WY[0]), pos, half: .25, keep: .19, hint: '外面看不见，拿X光探针照气舱。', hint2: '气泡往哪儿走，就往哪儿找。', beat: v => A.nz(.05, 2400 + 1500 * v, 1.4, .05 + .4 * v, 900) });
    const q = (u, v) => at(x + u * TILE, y + v * TILE).add(V(0, 0, .04)); this.cutline([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), q(-1, 1)], .0125);
  }
  fx(e) { e.thin = true; } a() { return this.st === 1 ? this.at(this.i) : this.pos.clone(); } hole() { return this.pos.clone(); }
  born() { this.v = G.bits.wall = { p: this.pos, q: 1, cut: 0, off: 0, glue: 0 }; } gone() { this.x.shut = 1; this.v.q = 0; this.v.glue = 1; } on() { if (this.st === 1) { this.v.cut = this.p; G.fx.spark(this.a(), 2, 1.2); } else if (this.st === 2) { this.v.glue = this.p; this.v.q = 1 - this.p; } } left(i) { if (i === 1) { this.v.cut = 1; G.tween(this.v, 'off', 1, .5); A.clink(); } }
}
export class Foam extends Hidden(Fault) { // 浮力块进了水：找到里面有水在晃的那块，切个口，抽干
  constructor() {
    const i = foam0 = pick(L.foam.length, foam0), at = j => V(...L.foam[j], .03), pos = at(i); super({ k: -1, i0: i, blind: 1, view: 'foam', label: '船往一头歪', cause: '一块浮力块进了水', w: 2.4, pos, steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'trace', v: 22, h: '顺着虚线切开' }, { ...PULL, oil: 'mud' }] });
    this.x = new Xray(this, { view: 'foam', kind: 'foam', a: at(0), b: at(L.foam.length - 1), pos, half: .30, near: .8, keep: .22, hint: '外面看不见，拿X光探针照浮力块。', hint2: '船往低的那头歪，看哪块里有水。', beat: v => A.drip(.1 + .8 * v) }); this.cutline([pos.clone().add(V(-.13, -.09, .02)), pos.clone().add(V(.13, -.09, .02))], .0065);
  }
  get low() { return this.i0 < L.foam.length / 2 ? -1 : 1; } // 船往哪头低：-1 是船尾
  fx(e) { e.heavy += 1.1 * (this.st === 2 ? 1 - this.p * .8 : 1); } a() { return this.st === 1 ? this.at(this.i) : this.pos.clone(); } hole() { return this.pos.clone(); }
  born() { this.v = G.bits.foam = { p: this.pos, lv: 1, cut: 0 }; G.jolt(6); A.groan(); } gone() { this.x.shut = 1; this.v.lv = 0; } on() { if (this.st === 1) { this.v.cut = this.p; if (Math.random() < .3) G.fx.smoke(this.a(), 1, .16, { s0: .03, s1: .18, a: .3 }); } else if (this.st === 2) this.v.lv = 1 - this.p; }
}
const COLD = 8, BEAT = 2; // 钢球冻缩以后几秒里要夹出来；老周多久推一次抛载
// 阀芯是单排。探针和手指保持同一横坐标，向上偏移只用来让开手指。
class ValveRow extends Xray {
  get look(){return {...super.look,hint:'左右扫，看到橙色钢球就停住，别松手。'};}
  wrong(p){
    super.wrong(p);
    const {a,b}=this.span;
    const j=3*(p.x-a.x)/(b.x-a.x);
    // 只说明刚照过的这只阀。空隙和边缘不算阀芯，不提示目标在哪边。
    if(!G.hard && !this.explained && j>-.25 && j<3.25 && Math.abs(j-Math.round(j))<.25){
      this.explained=true;
      G.say('这只没卡住。找里面有钢球的。','alert','',()=>this.on&&!this.aligned);
    }
  }
  tip(){
    const q=super.tip(), y=this.row(q.x);
    if(Math.abs(G.hud.p.y-y)<this.h+this.gap())q.y=y;
    return q;
  }
}
export class Core extends Hidden(Fault) { // 主阀：找出哪只阀芯不到底，拧开盖子（老周拉总闸），冻缩里面的钢球，夹出来
  constructor() {
    const S = L.spools, i = spool0 = pick(4, spool0), at = j => V(CORE.x + S.x[j], CORE.y + S.y, S.z + .06), pos = at(i); super({ k: -1, i0: i, boss: 1, blind: 1, view: 'core', label: '先点 X 光探针', cause: '主阀的阀芯被顶住了', w: 4, cold: 0, pos, steps: [{ k: XR, m: 'scan', h: '' }, { k: IW, m: 'turn', dir: -1, n: 2, h: '逆时针画圈' }, { k: LN, m:'paint', v: .42, h: '来回喷，把钢球冻小' }, { k: GR, m: 'pull', d: 110, k2: .7, t: [3, 5, 8], h: '往外拖，拔出钢球' }] });
    this.x = new ValveRow(this, { view: 'core', kind: 'core', a: at(0), b: at(3), pos, half: .151, near: .16, keep: .105, hint: '先点下方的探针，再照黄盖。', hint2: '钢球顶住阀芯了。看到橙色就停住。', beat: v => { this.loud = v; } });
  }
  fx(e) { if (this.st < 2) e.seep = .030; else { e.sea = true; e.black = true; } }
  a() { return this.jaw && this.st === 3 ? this.jaw.clone() : this.hole(); } hole() { return this.pos.clone().add(V(0, 0, this.st > 1 ? -.05 : 0)); } part() { return G.boat.n['lid' + this.i0]; }
  born() { this.v = G.bits.core = { i: this.i0, beat: 0, stuck: 1, frost: 0, at: null, in: 1 }; } gone() { const n = this.part(); n.visible = true; n.position.copy(n.userData.p0); this.x.shut = 1; this.v.in = this.v.stuck = this.v.frost = 0; if (G.state === 'play') G.freed(); }
  seen() { this.label='拧开阀盖'; G.tween(G.m, 'open', 1, .5); A.creak(); this.x.shut = 1; G.found(); } put(p) { this.v.at = p; }
  on() { if (this.st === 1) { const n = this.part(); n.position.z = n.userData.p0.z + this.p * .09; } else if (this.st === 2) { this.v.frost = this.p; if (Math.random() < .2) A.crackle(); } }
  left(i) { if (i === 1) { this.label='用液氮冻住钢球';this.part().visible = false; A.clink(); G.blackout(); } else if (i === 2) { this.label='用抓钳拔出钢球';this.cold = COLD; this.v.frost = 1; A.ice(); G.fx.shards(this.hole(), 10); } }
  upd(dt) { super.upd(dt); if (this.done) return; if (this.st < 3) { if (this.st === 2 && G.held !== this) { this.p = Math.max(0, this.p - dt * .12); this.v.frost = this.p; } return; } this.v.frost = clamp(this.cold / COLD); if ((this.cold -= dt) > 0 || G.held === this && this.q > .3) return; this.st = 2; this.qs.length = 2; this.p = this.tw = 0; this.touched = 0; this.bad += .5; this.v.frost = 0; this.put(null); this.label='再冻一次'; G.note('钢球又胀住了', this.hole(), 1); A.slip(); stepped(this); } // 已经拽出来一截就不再胀住
}

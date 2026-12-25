// 故障：六种手势各一处最简单的。每一种只管自己：在哪、坏了多掉多少、手上动多少算修好、修得好不好
// x、y 是换算以后的虚拟指针（见 ../grip.js），一直在零件旁边，手指其实在屏幕别处
import { V, TAU, clamp, lerp, mod } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { toolFor } from './tools.js';
import { G } from './game.js';

const byTime = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1; // 按用了几秒打分，0 到 4 对应失手、勉强、合格、到位、精准

class Fault {
  // by 用哪种手势；label 故障牌上写的：在哪、怎么了；cause 看穿时写的病根；load 每秒多掉多少；secs 大约几秒修好
  constructor(o) { Object.assign(this, { p: 0, st: 0, t: 0, used: 0, bad: 0, done: false }, o); }
  a() { return V(...L[this.constructor.name]); }
  get part() { return G.body[this.constructor.name]; }
  need() { return toolFor(this.by); }
  upd(dt) { this.t += dt; if (G.held === this) this.used += dt; this.part.material.emissive.setRGB(.55 + .25 * Math.sin(G.now * 7), .04, 0).multiplyScalar(1 - this.p * .8); } // 坏着的零件发红
  finish(q) { if (this.done) return; this.done = true; this.part.material.emissive.setRGB(0, 0, 0); A.seat(); G.rate(clamp(q - this.bad, 1, 4), this.a()); }
  slip(text) { this.bad = Math.min(2, this.bad + 1); A.slip(); G.note(text, this.a()); }
  draw(pen, s, r) { this.p > 0 ? (pen.mark(s.x, s.y, r, true), pen.gauge(s.x, s.y, r, this.p)) : pen.mark(s.x, s.y, r, true); } // 圈和完成了几成。r 是圈的半径
}

// 画圈：顺时针两圈拧紧
export class Nut extends Fault {
  constructor() { super({ by: 'turn', label: '左上松了', cause: '螺母松脱', load: 6, secs: 3, text: '顺时针画圈', way: 1 }); }
  down(x, y) { this.ang = this.look(x, y); A.click(); }
  look(x, y) { const s = G.scr(this.a()); return Math.atan2(y - s.y, x - s.x); }
  move(x, y) {
    const b = this.look(x, y), d = mod(b - this.ang + Math.PI, TAU) - Math.PI, was = this.p; this.ang = b;
    this.p = clamp(this.p + d * this.way / TAU / 2); if (this.p > was) this.part.rotation.z -= d; if (Math.floor(this.p * 24) !== Math.floor(was * 24)) A.click();
    if (this.p >= 1) this.finish(byTime(this.used, 4, 7, 12));
  }
  draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.turn(s.x, s.y, r, this.way); }
}

// 拖，拔旧换新：往外拖出来，换上新的，再拖回去
export class Cart extends Fault {
  constructor() { super({ by: 'drag', label: '上面堵了', cause: '滤芯堵死', load: 8, secs: 4 }); }
  get text() { return this.st ? '往回拖' : '往外拖'; }
  get way() { return this.st ? Math.PI : 0; } // 往哪边拖，屏幕角度，箭头和示范的手指用
  down() { A.grab(); }
  put() { const g = G.hud.grip, s = G.scr(this.a()); if (!this.done) this.part.position.copy(G.wld(s.x + g.dx, s.y + g.dy, s.d - (g.dx || g.dy ? .3 : 0))); } // 零件跟着钳口走
  move() {
    const g = G.hud.grip, far = Math.hypot(g.dx, g.dy); this.p = this.st ? .5 : clamp(far / 96) * .5; this.put();
    if (!this.st && far > 96) { this.st = 1; this.off = { x: g.dx, y: g.dy }; A.pull(); } // off：第二步从这里接着拖
    else if (this.st && far < 34) { this.part.position.copy(this.a()); this.finish(byTime(this.used, 4, 7, 12)); }
  }
  gone() { if (!this.done && !this.st) this.part.position.copy(this.a()); }
  draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.arrow(s.x, s.y, r, this.way); }
}

// 描线：顺着缝走，走太快就断
export class Seam extends Fault {
  constructor() {
    super({ by: 'trace', label: '右上裂了', cause: '外壳开裂', load: 8, secs: 6, text: '顺着虚线拖，别快', i: 0, dn: 0, dev: 0 });
    this.L = L.Seam.flatMap((q, j, S) => j ? Array.from({ length: 20 }, (_, n) => V(...S[j - 1]).lerp(V(...q), (n + 1) / 20)) : [V(...q)]);
  }
  at(i) { return this.L[clamp(Math.floor(i), 0, this.L.length - 1)].clone(); }
  a() { return this.at(this.i); } mid() { return V(...L.Seam[0]).lerp(V(...L.Seam[3]), .5); }
  down() { G.weld = this; A.zap(); } up() { G.weld = null; }
  hold(dt, x, y) {
    const far = i => { const s = G.scr(this.at(i)); return Math.hypot(s.x - x, s.y - y); }, off = far(this.i); if (off > 110) { G.drop(.4); this.slip('太快'); return; }
    let to = this.i; for (let j = this.i; j < Math.min(this.L.length, this.i + 14); j++) if (far(j) < far(to)) to = j; // 离指针最近的一点
    this.dn += dt; this.dev += off * dt; this.i = Math.min(this.L.length - 1, this.i + clamp(to - this.i, 0, 16 * dt)); this.p = this.i / (this.L.length - 1); G.body.seam(this.p);
    if (this.p > .99) { const m = this.dev / this.dn; this.finish(m < 22 ? 4 : m < 34 ? 3 : 2); }
  }
  draw(pen) { const P = [G.scr(this.a())]; for (let j = Math.ceil(this.i) + 2; j < this.L.length; j += 3) P.push(G.scr(this.L[j])); P.push(G.scr(this.L[this.L.length - 1])); pen.path(P, true, G.weld === this); }
}

// 按住到完：一直喷到不红
export class Block extends Fault {
  constructor() { super({ by: 'hold', label: '左下过热', cause: '散热块过热', load: 7, secs: 3, text: '按住' }); }
  hold(dt) { this.p = clamp(this.p + dt / 2.2); if (this.p >= 1) this.finish(byTime(this.t, 8, 14, 24)); }
  upd(dt) { super.upd(dt); if (G.held !== this) this.p = Math.max(0, this.p - dt * .1); }
}

// 按到刻度线：到线松手，过头就溢出来
export class Cup extends Fault {
  constructor() { super({ by: 'fill', label: '下面缺油', cause: '油杯见底', load: 6, secs: 3, text: '按住，到线松手', line: .78 }); }
  hold(dt) { this.p += dt * .55; G.body.oil(this.p); if (this.p > 1) { this.slip('溢出'); this.finish(2); } }
  up() { const e = Math.abs(this.p - this.line); if (!this.done && e < .18) this.finish(e < .04 ? 4 : e < .09 ? 3 : 2); } // 不够就留着，再按接着加
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); pen.level(s.x - r - 64, s.y, this.p, this.line); }
}

// 踩点敲：主轴每转一圈到一次点，敲准三下
export class Pin extends Fault {
  constructor() { super({ by: 'tap', label: '右下卡住', cause: '顶杆卡死', load: 7, secs: 4, text: '红圈缩到底时点', n: 0, err: 0 }); }
  phase() { return mod(G.turn, 1); } // 0 就是到点
  late() { const f = this.phase(); return (f > .5 ? f - 1 : f) / G.pace(); } // 离到点差几秒，负数是还没到
  down() {
    const e = Math.abs(this.late()); G.swing = 1; if (e > .22) { this.slip(this.late() < 0 ? '早了' : '晚了'); return false; }
    this.n++; this.err += e; this.p = this.n / 3; A.clang(e < .1 ? 1 : .7); if (this.n > 2) this.finish(this.err / 3 < .08 ? 4 : this.err / 3 < .13 ? 3 : 2); return false; // 返回 false：这一下已经办完
  }
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); pen.beat(s.x, s.y, r, 1 - this.phase(), this.n, 3, Math.abs(this.late()) < .12); }
}

export const FAULTS = [Nut, Block, Cart, Cup, Seam, Pin]; // 教的顺序，从容易到难

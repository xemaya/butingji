// 故障：在哪、坏了会怎样、手上动多少算修好、修得好不好
// 手有多急都从这里报给 G.stir，震动怎么涨在 sim.js。x、y 是换算以后的虚拟指针（见 ../grip.js），一直在零件旁边，手指其实在屏幕别处
import { THREE, V, TAU, clamp, lerp, mod, at, mg, mesh } from '../kit.js';
import { S as A } from './audio.js';
import { L, N, polar } from './layout.js';
import { toolFor } from './tools.js';
import { G, BEAT } from './game.js';

const TURN = 1.5, DRAG = 420, PEN = 150; // 平常的手速：画圈一秒几圈，拖一秒几像素，描线一秒几像素
const RED = '#ff5a3a', AMB = '#ffb84a', BONE = '#fff4d2';
// 圈会抖：门越震，圈抖得越厉害、越红。这就是看着震动干活时看的东西
export function tremor(pen, x, y, r) {
  const g = pen.g, q = G.tense(), k = clamp((q - .22) / .78), a = 1 + 12 * k * k, t = G.now; g.beginPath(); for (let i = 0; i <= 96; i++) { const h = i / 96 * TAU, R = r + a * Math.sin(h * 11 + t * 47) * Math.sin(h * 4 - t * 31); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(h) * R, y + Math.sin(h) * R); } g.closePath(); pen.ink(4 + 2 * k, q > .8 ? RED : q > .52 ? AMB : BONE);
}

class Fault {
  // by 用哪种手势；label 故障牌：在哪、怎么了；cause 看穿时写的病根；fx 有什么坏处；loud 这活有多震；secs 大约几秒修好
  constructor(o) { Object.assign(this, { p: 0, st: 0, t: 0, used: 0, bad: 0, hi: 0, done: false, loud: 1, secs: 6, slow: 9 }, o); }
  a() { return V(...L[this.constructor.name]); }
  need() { return toolFor(this.by); }
  upd(dt) { this.t += dt; if (G.held === this) this.used += dt; this.glow && this.glow(.45 + .28 * Math.sin(G.now * 7)); }
  red(o, v) { o.material.emissive.setRGB(v, v * .07, 0); }
  // 打分只看手稳不稳：最震的时候离出事还差多少；磨蹭太久扣一档
  finish(at) { if (this.done) return; this.done = true; this.glow && this.glow(0); A.seat(); const h = this.hi, q = h < .62 ? 4 : h < .86 ? 3 : h < 1.01 ? 2 : 1; G.rate(clamp(q - this.bad - (this.used > this.slow ? 1 : 0), 1, 4), at || this.a()); }
  kill() { this.done = true; this.glow && this.glow(0); this.gone && this.gone(); }
  slip(text) { this.bad = Math.min(2, this.bad + 1); A.slip(); G.note(text, this.a()); }
  draw(pen, s, r) { tremor(pen, s.x, s.y, r); pen.gauge(s.x, s.y, r - 8, this.p); }
}

// ================= 画圈 =================
class Turn extends Fault {
  constructor(o) { super({ by: 'turn', text: '顺时针画圈', way: 1, n: 2.5, ...o }); }
  down(x, y) { this.ang = this.look(x, y); A.click(); }
  look(x, y) { const s = G.scr(this.a()); return Math.atan2(y - s.y, x - s.x); }
  move(x, y) { const b = this.look(x, y), d = mod(b - this.ang + Math.PI, TAU) - Math.PI, r = d / TAU * this.way; this.ang = b; G.stir(r / TURN); if (r > 0) this.wind(r); }
  wind(r) { const was = this.p; this.p = clamp(this.p + r / this.n); if (Math.floor(this.p * this.n * 10) !== Math.floor(was * this.n * 10)) A.click(); if (this.p >= 1) this.full(); }
  full() { this.finish(); }
  draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.turn(s.x, s.y, r, this.way); }
}
// 摇齿环退锁栓，全场的正事。to 退到第几根算这一段做完
export class Ring extends Turn {
  constructor(to) {
    super({ label: '锁栓没退完', cause: '发条没上满', text: '顺时针摇，圈亮时松手', main: true, to, from: G.sim.out, secs: 5, slow: 99, k: 0 });
    this.flash = -1; this.touching = false; this.surge = null;
  }
  hid() { return !!G.e.jam || G.e.stop > 2; }
  glow(v) { this.lit = v; }
  wind(r) {
    if (this.done || this.surge) return;
    const s = G.sim, was = s.out; G.revs += r;
    s.turn(r, G.e);
    if (s.out >= G.stop) {
      s.out = G.stop; this.flash = -1;
      if (G.push <= .1) { A.creak(); G.hud.buzz([20, 26, 40]); }
      G.push = .11; return;
    }
    if ((this.k += r) > .12) { this.k = 0; A.click(); }
    const next = Math.floor(s.out + .06);
    if (Math.floor(was + .06) !== next) {
      this.flash = G.now + (G.hard ? .25 : .38); this.target = next + 1;
      A.bolt(next); G.hud.buzz(30);
      s.q *= .73;
    }
    if (s.out >= this.goal() - .06) { s.out = this.goal(); this.finish(); }
  }
  goal() { return this.to >= N ? G.sim.all : this.to; }
  upd(dt) {
    super.upd(dt);
    const s = G.sim, g = G.hud.grip, held = g.t === this && g.touch;
    // 棘爪响后松手，飞轮接力一根。持续摇也能过，只是更费力。
    if (g.t === this && this.touching && !held && G.now <= this.flash && this.target <= G.stop && !G.e.jam && s.out >= this.target - 1.1) {
      this.surge = { from: s.out, to: Math.min(this.goal(), this.target), t: 0 };
      this.flash = -1; s.q *= .38; G.coasts++; G.breathe(1.5); G.score += 180;
    }
    this.touching = held;
    const f = this.surge;
    if (f) {
      const t = clamp((f.t += dt) / .44);
      s.out = lerp(f.from, f.to, 1 - (1 - t) ** 2);
      if (t >= 1) {
        A.bolt(f.to); G.hud.buzz([18, 28, 24]); this.surge = null;
        if (s.out >= this.goal()) this.finish();
        G.note('连退 +1', this.a(), 4);
      }
    }
    this.p = clamp((s.out - this.from) / Math.max(.1, this.goal() - this.from));
  }
  draw(pen, s, r) {
    super.draw(pen, s, r);
    if (this.target <= G.stop && this.flash > G.now) {
      pen.arc(s.x, s.y, r + 11); pen.ink(6, '#7effcc');
    } else {
      const rel = G.sim.out % 1;
      pen.arc(s.x, s.y, r + 10, -TAU / 4, TAU * (rel - .25)); pen.ink(3, '#ffde84', .9);
    }
  }
}
// 定时钟：停一只，齿环沉一分；放着不管，旁边的跟着停；三只全停，齿环锁死
export class Clock extends Turn {
  constructor(k0 = 0) { super({ label: '定时钟停了', cause: '发条走完', loud: .8, secs: 6, slow: 12, n: 1.5, order: k0 ? [2, 1, 0] : [0, 1, 2], m: 1, age: 0 }); }
  a() { const [x, y] = L.clocks[this.order[Math.min(this.st, 2)]]; return V(x, y, .22); }
  off(k) { const i = this.order.indexOf(k); return i >= this.st && i < this.m; }
  fx(e) { e.stop = this.m - this.st; }
  upd(dt) { super.upd(dt); if ((this.age += dt) > 14 && this.m < 3) { this.age = 0; this.m++; A.stop(); if (this.m > 2 && G.cur && G.cur.main) G.host.loose(false); } }
  glow(v) { for (let k = 0; k < 3; k++) this.red(G.body.clocks[k].face, this.off(k) && v ? v * .8 : 0); }
  full() { G.body.clocks[this.order[this.st]].face.material.emissive.setRGB(0, 0, 0); if (this.st + 1 >= this.m) { this.finish(); this.st++; } else { this.st++; this.p = 0; A.seat(); G.go(.3); } }
}
// 风扇松了：排风一开就抖，玻璃补好又裂的真正原因
export class Fan extends Turn {
  constructor() { super({ label: '风扇松了', cause: '风扇松动', loud: .8, n: 1.65, secs: 6 }); }
  fx(e) { e.blade = 1; } glow(v) { this.red(G.body.fan.children[1], v); }
}

// ================= 拖 =================
class Pull extends Fault {
  constructor(o) { super({ by: 'drag', loud: 1.65, D: 100, gain: .84, secs: 5, ...o }); } // D 零件要走多少像素，gain 有多沉
  down() { A.grab(); this.lx = G.hud.grip.dx; this.ly = G.hud.grip.dy; } grab() { this.p = 0; }
  move() { const g = G.hud.grip; G.stir(Math.hypot(g.dx - this.lx, g.dy - this.ly) / this.gain / DRAG); this.lx = g.dx; this.ly = g.dy; this.p = clamp((g.dx * Math.cos(this.way) + g.dy * Math.sin(this.way)) / this.D); if (this.p >= 1) { A.pull(); this.finish(); this.end && this.end(); } }
  put() { if (!this.done) this.show(this.p); }
  loose() { if (!this.done) { this.p = 0; this.show(0); } }
  draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.arrow(s.x, s.y, r, this.way); }
}
// 三只钟里逆走的那只。先看穿，再用拉钩把铜圈带出来。
export class Copper extends Pull {
  constructor(k) { super({ label: '铜圈卡住了', cause: '压住发条', text: '向上拖，取出铜圈', way: -TAU / 4, k, D: 92, gain: .91, loud: .8 }); }
  a() { return V(...L.clocks[this.k], .27); }
  show(p) { G.body.copper.position.copy(this.a()).add(V(0, .43 * p, .10 + .30 * p)); }
  tip() { return G.body.copper.position.clone(); }
  end() { G.hasRing = true; G.body.copper.visible = false; G.breathe(3); }
}
// 棘爪的弹簧掉了：每隔几秒弹回去一根
export class Pawl extends Pull {
  constructor() { super({ label: '棘爪松了', cause: '弹簧脱钩', text: '往上拖，挂回去', way: -TAU * .22, ha: -.5 }); this.lo = V(L.Pawl[0] - .14, L.Pawl[1] - .36, .10); }
  born() { this.show(0); A.creak(); } fx(e) { e.pawl = 1; } glow(v) { this.red(G.body.pawl.children[0], v); }
  show(p) { const b = G.body; b.spring.position.copy(this.lo).lerp(b.hook, p); b.spring.rotation.z = lerp(-1.1, 0, p); }
  tip() { return G.body.spring.position.clone(); } gone() { this.show(1); } end() { this.show(1); }
}
// 一沓钞票吸在风口上，排风不顶用
export class Vent extends Pull {
  constructor() { super({ label: '风口堵了', cause: '钞票堵住风口', text: '往下拖，拽出来', way: TAU * .30 }); }
  born() { G.body.cash.visible = true; this.show(0); } fx(e) { e.vent = 1; } glow(v) { this.red(G.body.cash.children[0], v * .5); }
  show(p) { const c = G.body.cash; c.position.set(L.Vent[0] - .20 * p, L.Vent[1] - .62 * p, L.Vent[2] + .30 * p); c.rotation.z = -.5 * p; }
  tip() { return G.body.cash.position.clone(); } gone() { G.body.cash.visible = false; } end() { G.body.cash.visible = false; }
}
// 玻璃片：取下来才够得着后面的拨齿。取下来以后备用栓只靠细线拽着，线浅得多
export class Pane extends Pull {
  constructor() { super({ label: '玻璃片挡着', cause: '拨齿在它后面', text: '往右下拖，别快', way: TAU * .125, D: 105, gain: .82, loud: 1.85, secs: 6 }); }
  fx(e) { e.jam = 1; } glow(v) { this.red(G.body.glass, v * .35); }
  show(p) { const a = L.Pane, b = L.aside, h = clamp(p * 3); G.body.pane.position.set(lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], h)); }
  tip() { return G.body.pane.position.clone().add(V(.36, .28, .05)); } end() { this.show(1); G.bare = true; G.add(new Tooth()); G.once('bare', '备用栓只剩细线拽着，别震。', 'panic'); }
}
// 装回去：可以不装，直接摇，那就一点都震不得
export class Back extends Pull {
  constructor() { super({ label: '玻璃片没装', cause: '备用栓没人拽', text: '往左上拖，装回去', way: -TAU * .375, D: 105, gain: .82, loud: 1.85, secs: 6 }); }
  a() { return V(...L.aside); } glow(v) { this.red(G.body.glass, v * .35); } show(p) { const a = L.aside, b = L.Pane, h = clamp((p - .66) * 3); G.body.pane.position.set(lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], h)); }
  tip() { return G.body.pane.position.clone().add(V(-.36, -.28, .05)); } end() { this.show(1); G.bare = false; G.glass(); }
}

// ================= 描线 =================
// 胶笔沿着裂口走。走得越快补得越快，笔尖也越抖
class Trace extends Fault {
  constructor(o, P, host) {
    super({ by: 'trace', loud: 1, secs: 6, text: '顺着虚线拖', i: 0, host, ...o }); this.set(P);
  }
  set(P) { const S = P.map(p => V(...p)); this.L = S.flatMap((q, j) => j ? Array.from({ length: 16 }, (_, n) => S[j - 1].clone().lerp(q, (n + 1) / 16)) : [q]); this.i = 0; const ball = (r, m) => { const o = mesh(mg(this.L.map(p => at(new THREE.SphereGeometry(r, 6, 5), p.x, p.y, p.z))), m, false); this.host.add(o); return o; }; this.dark = ball(.017, INK); this.glue = ball(.027, GLUE); this.fill(0); }
  fill(p) { const g = this.glue.geometry, n = this.L.length, e = g.attributes.position.count / n; g.setDrawRange(0, Math.round(p * n) * e); }
  at(i) { return this.L[clamp(Math.floor(i), 0, this.L.length - 1)].clone().add(this.host.getWorldPosition(V())); }
  a() { return this.at(this.i); } mid() { return this.at(this.L.length / 2); }
  down(x, y) { G.weld = this; this.lx = x; this.ly = y; A.zap(); } up() { G.weld = null; }
  move(x, y) { G.stir(Math.hypot(x - this.lx, y - this.ly) / PEN); this.lx = x; this.ly = y; }
  hold(dt, x, y) {
    const far = i => { const s = G.scr(this.at(i)); return Math.hypot(s.x - x, s.y - y); }; if (far(this.i) > 120) { G.drop(.4); G.weld = null; this.slip('太快'); return; }
    let to = this.i; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 16); j++) if (far(j) < far(to)) to = j; // 离指针最近的一点
    this.i = Math.min(this.L.length - 1, this.i + clamp(to - this.i, 0, 60 * dt)); this.p = this.i / (this.L.length - 1); this.fill(this.p); if (this.p > .985) { this.fill(1); this.full(); }
  }
  full() { this.finish(); }
  draw(pen, s, r) { tremor(pen, s.x, s.y, 24); const P = [G.scr(this.a())]; for (let j = Math.ceil(this.i) + 2; j < this.L.length; j += 3) P.push(G.scr(this.at(j))); P.push(G.scr(this.at(this.L.length - 1))); pen.path(P, true, G.weld === this); }
}
const INK = new THREE.MeshStandardMaterial({ color: 0x140a06, roughness: .9 }), GLUE = new THREE.MeshStandardMaterial({ color: 0xc9fff0, roughness: .12, metalness: 0, emissive: 0x1d5a4a });
const CR = [[[-.33, .20, .03], [-.12, .06, .03], [-.02, .18, .03], [.14, -.04, .03], [.34, -.14, .03]], [[-.30, -.22, .03], [-.14, -.06, .03], [.06, -.18, .03], [.16, .06, .03], [.32, .22, .03]]];
// 玻璃裂了：裂一道，能容的震动就少一截；裂透了，备用栓弹出来
export class Crack extends Trace {
  constructor() { super({ label: '玻璃裂了', cause: '震裂的', secs: 6 }, CR[0], G.body.lines); }
  glow(v) { this.red(G.body.glass, v * .3); } heal(s) { s.cracks = 0; return s; }
  full() { const s = G.sim; if (s.cracks > 1) { s.cracks = 1; this.dark.visible = false; this.st++; this.set(CR[1]); this.p = 0; A.seat(); return; } s.cracks = 0; this.dark.visible = false; this.finish(); }
  gone() { G.body.clear(G.body.lines); }
}
export class Leak extends Trace {
  constructor() { const [x, y, z] = L.Leak; super({ label: '气管漏气', cause: '气管开裂', secs: 6 }, [[-.02, .40, .086], [.03, .22, .083], [-.03, .06, .083], [.03, -.12, .083], [-.02, -.38, .086]].map(p => [p[0] + x, p[1] + y, p[2] + z]), G.body.split); }
  fx(e) { e.leak = 1; } full() { this.dark.visible = false; this.finish(); } gone() { G.body.clear(G.body.split); }
}

// ================= 按住听 =================
// 看得见的在这里，病根在别处。门越静听得越快；听完才知道该修哪
export class Jam extends Fault {
  constructor(kind) {
    const [label, cause] = { rod: ['齿环不动', '对面连杆弯了'], echo: ['门内有敲击声', '小野在敲门'], fan: ['玻璃又裂了', '风扇在抖'] }[kind];
    super({ by: 'hold', kind, label, cause, text: '按住听', secs: 6, slow: 14 });
  }
  a() { return this.kind === 'rod' ? V(...polar(L.ang[3], 2.2, .1)) : this.kind === 'echo' ? V(0, -.10, .10) : V(...L.Pane); }
  fx(e) { if (this.kind === 'rod') e.jam = 1; else if (this.kind === 'fan') e.blade = 1; }
  heal(s) { if (this.kind === 'fan') s.cracks = 0; return s; }
  still() { return clamp(1.12 - G.sim.q * 2.3, .43, 1); }
  hold(dt) {
    const clarity = this.still();
    this.p = clamp(this.p + dt / 1.96 * clarity);
    if (this.tk !== Math.floor(G.tk * 2)) {
      this.tk = Math.floor(G.tk * 2);
      A.scope(clarity, this.p); G.hud.buzz(7 + Math.round(clarity * 7));
    }
    if (this.p >= 1) {
      this.finish();
      if (this.kind === 'echo') { G.add(new Echo()); return; }
      G.add(this.kind === 'rod' ? new Rod(10) : new Fan());
      G.once(this.kind, this.kind === 'rod' ? '敲对面，跟着钟声！' : '原来是风扇在抖！', 'alert');
    }
  }
  upd(dt) {
    super.upd(dt);
    this.text = this.still() < .66 && G.sim.fan ? '松开排风，按住听' : '按住，听清敲击声';
  }
  draw(pen, s, r) { // 听到的声音画成一条线：门静的时候，只剩一下一下的敲击
    super.draw(pen, s, r); const g = pen.g, w = Math.min(150, G.w * .2), q = 1 - this.still(), t = G.now, y0 = s.y + r + 30; g.beginPath(); for (let i = 0; i <= 90; i++) { const u = i / 90, ph = mod(u * 2.2 - t * 1.1, 1), k = Math.exp(-(((ph - .5) / .035) ** 2)) * Math.sin((ph - .5) * 120) * 17 * (.35 + .65 * (1 - q)), n = q * 11 * Math.sin(u * 97 + t * 61) * Math.sin(u * 41 - t * 37); g[i ? 'lineTo' : 'moveTo'](s.x + (u - .5) * w * 2, y0 + k + n); } pen.ink(3, q > .6 ? RED : '#bff2ff');
  }
}

// ================= 按到刻度线 =================
class Fill extends Fault {
  constructor(o) { super({ by: 'fill', loud: 0, secs: 5, text: '按住，到线松手', line: .78, ...o }); }
  hold(dt) { this.p += dt * .5; G.body[this.key] = .04 + this.p * .96; if (this.p > 1) { this.bad = 1; this.slip('溢出'); this.finish(); } }
  up() { const e = Math.abs(this.p - this.line); if (!this.done && e < .18) { this.bad = e < .04 ? 0 : e < .09 ? 1 : 2; this.finish(); } } // 不够就留着，再按接着加
  born() { G.body[this.key] = .04; } gone() { G.body[this.key] = 1; } glow(v) { this.red(G.body[this.key === 'oilV' ? 'oil' : 'damp'], v || .28); }
  draw(pen, s, r) { tremor(pen, s.x, s.y, r); pen.gauge(s.x, s.y, r, 0); pen.level(s.x - r - 64, s.y, this.p, this.line); }
}
export class Damper extends Fill { constructor() { super({ label: '缓冲没油', cause: '缓冲缸漏干', key: 'dampV' }); } fx(e) { e.damp = 1; } } // 门震起来静得慢
export class Dry extends Fill { constructor() { super({ label: '齿环缺油', cause: '油杯见底', key: 'oilV' }); } a() { return V(...L.Oil); } fx(e) { e.dry = 1; } } // 摇起来震得凶

// ================= 踩点敲 =================
// 跟着钟的滴答敲：敲在点上，震动被滴答盖住大半；敲偏了震得最凶
class Tap extends Fault {
  constructor(o) { super({ by: 'tap', loud: 0, secs: 7, text: '红圈缩到底时点', n: 0, m: 3, err: 0, soft: .16, hard: .42, ...o }); }
  phase() { return mod(G.tk, 1); } late() { const f = this.phase(); return (f > .5 ? f - 1 : f) * BEAT; } // 离到点差几秒，负数是还没到
  down() {
    if (this.lastBeat === Math.round(G.tk)) return false;
    const e = Math.abs(this.late()); G.swing = 1; if (e > .20) { G.bump(this.hard); this.slip(this.late() < 0 ? '早了' : '晚了'); return false; }
    this.lastBeat = Math.round(G.tk);
    this.n++; this.err += e; this.p = this.n / this.m; G.bump(this.soft * (1 + e * 4)); A.clang(e < .1 ? 1 : .7); this.hit && this.hit(this.p); if (this.n >= this.m) this.finish(); return false; // 返回 false：这一下已经办完
  }
  draw(pen, s, r) { tremor(pen, s.x, s.y, r); pen.gauge(s.x, s.y, r, 0); pen.beat(s.x, s.y, r, 1 - this.phase(), this.n, this.m, Math.abs(this.late()) < .12); }
}
export class Rod extends Tap { // 连杆弯了：齿环顶不过去
  constructor(k) { super({ label: '连杆弯了', cause: '连杆弯了', k }); } a() { return V(...polar(L.ang[this.k] - .1, 1.98, 0)); }
  born() { G.body.bend = this.k; G.body.bendK = 1; } fx(e) { e.jam = 1; }
  hit(p) {
    G.body.bendK = 1 - p; G.runTo(3 + this.n);
    if (Math.abs(this.late()) < .09) { G.breathe(1); G.sim.q *= .6; }
    if (p >= 1) {
      G.stop = 1e9; G.push = 0;
      const ring = G.faults.find(f => f.main && !f.done);
      if (ring) ring.kill();
      G.once('sent', '连退三根！', 'joy');
    }
  }
  gone() { G.body.bendK = 0; G.body.bend = -1; }
}
export class Tooth extends Tap { // 玻璃片后面那只齿：要用力才拨得动，偏偏这时候震不得，每一下都得等门静下来
  constructor() { super({ label: '拨齿卡住', cause: '拨齿卡死', soft: .25, hard: .50, slow: 14 }); } a() { return V(L.Pane[0], L.Pane[1], -.10); }
  fx(e) { e.jam = 1; } hit(p) { G.body.tooth.rotation.z = -1.1 * p; } glow(v) { this.red(G.body.tooth.children[0], v); }
}

// 一人在里，一人在外。间隔短、短、长，门上最后一拍是玩家的。
export class Echo extends Tap {
  constructor() {
    super({ label: '门心松动', cause: '回敲稳住门心', text: '跟着敲门声点', m: 6, soft: .13, hard: .31, slow: 16 });
    this.pulses = [.80, .80, 1.25]; this.elapsed = 0; this.pulse = 0; this.ping = 0;
  }
  a() { return V(0, -.10, .10); }
  get interval() { return this.pulses[this.pulse % 3]; }
  phase() { return this.elapsed / this.interval; }
  late() { return this.elapsed < this.interval / 2 ? this.elapsed : this.elapsed - this.interval; }
  upd(dt) {
    super.upd(dt);
    if (G.cur !== this || G.fl < 1) return;
    this.elapsed += dt;
    if (this.elapsed >= this.interval) {
      this.elapsed -= this.interval; this.pulse++;
      this.ping = .16; A.reply(this.pulse % 3 === 0);
      G.hud.buzz(8);
    }
    this.ping = Math.max(0, this.ping - dt);
  }
  glow(v) { G.body.boss.material.emissive.setRGB(v ? .32 + this.ping * 3 : 0, v * .15, 0); }
  down() {
    const beat = this.pulse + Math.round(this.phase());
    if (beat < 1 || this.lastBeat === beat) return false;
    const e = Math.abs(this.late());
    G.swing = 1;
    if (e > (G.hard ? .16 : .21)) { G.bump(this.hard); this.slip(this.late() < 0 ? '早了' : '晚了'); return false; }
    this.lastBeat = beat; this.n++; this.p = this.n / this.m; this.err += e;
    G.bump(this.soft); A.clang(e < .1 ? 1 : .72);
    if (e < .10) { G.sim.q *= .5; G.breathe(.50); }
    if (this.n === this.m) { this.bad += this.err / this.m > .12 ? 1 : 0; this.finish(); G.sim.breath *= .4; }
    return false;
  }
}
export const FAULTS = { Ring, Clock, Fan, Pawl, Vent, Pane, Back, Crack, Leak, Jam, Damper, Dry, Rod, Tooth, Copper, Echo };

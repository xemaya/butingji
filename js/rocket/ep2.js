// 第二场　截住共振
// 上泵里被塞了一只振子。震动沿着管子一节一节走，走到哪，哪一节就坏。追着修没用：要抢到前面，把还好着的那一节夹住，它撞上夹座就掉头
// 两边都夹住，它就困在上泵这边了，这时候才找得出振子。切开泵壳去夹，振子从钳口里滑掉，一口咬住下泵：冻退它，抢到前面夹；它掉头又咬一口，再冻退，夹住身后，两头都堵死了才拔得掉
// 喷管一直在热，点「降温」能凉下来，可是水一快，它也跑得快
import { V, TAU, clamp, rnd, damp, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { IW, GR, TO, LN } from './tools.js';
import { Fault, Weld, WELD, qt } from '../chain.js';
import { grip } from './bite.js';
import { Ep, any, THREE, A, brackets, line, word, fuse, keep, fit, GO, COLD } from './ep.js';
import { U } from './glsl.js';
import * as F from './faults.js';
import { raven } from './ship.js';
import { G as M } from './game.js';
import L from './layout.js';

const N = 9, UP = 0, DOWN = 6, K = {
  hop: 4.9, crawl: .42, cool: 1.8, run: .92, dash: 16, // 一节走几秒；标准里头一次夹之前慢几成；降温时快几倍；振子自己跑的时候快几倍，刚蹿出来那一下快几倍
  heat: [.0175, .023], down: .085, start: .46, extra: .14, force: 5, line: .78, cold: .48, // 每秒热多少、降温每秒凉多少；坏一节多热几成；烧到头强制降温几秒；多热该降温，多凉该换回来
  pump: [.085, .13], chomp: [.17, .10], bite: [.155, .17], back: [.022, .013], knock: .14, wear: [24, 16], hold: [15, 10], // 下泵每秒掉多少；振子一口咬掉多少、咬着每秒掉多少；不震了每秒缓回来多少；夹座挨一下掉多少；困住以后夹座撑几秒；夹着振子撑几秒
  need: [8, 6], ice: 2.4,                      // 赶得及夹，至少要早几秒；来不及夹就冻，至少早几秒
};
// 一圈九节，往右数：0 上泵，6 下泵。p 夹在哪，r 夹座多大，v 竖着的管子，bad 坏了叫什么
const NODE = [
  { name: '上泵', p: [-1.35, .86, .34], r: .30 }, { name: '冷却阀', p: [.10, .86, .10], r: .19, bad: '冷却阀震歪了', valve: 2 }, { name: '上接头', p: [1.92, .86, .08], r: .17, bad: '上接头震松了', fl: 'K' },
  { name: '粗环', p: [2.06, -.06, .60], r: .15, v: 1, bad: '粗环震裂了' }, { name: '细管', p: [1.00, -.91, .10], r: .13, bad: '细管震裂了' }, { name: '下接头', p: [-.01, -.90, .08], r: .18, bad: '下接头震松了', fl: 'H' },
  { name: '下泵', p: [-1.35, -.88, .34], r: .30 }, { name: '下阀', p: [-2.64, -.89, .10], r: .22, bad: '下阀震歪了', valve: 1 }, { name: '上阀', p: [-2.6, .86, .10], r: .22, bad: '上阀震歪了', valve: 0 }];
const WAY = [[[-1.35, .86], [-1.18, 1.23], [-.83, 1.21], [-.565, .98], [-.236, .81], [.10, .86]], [[.10, .86], [1.92, .86]], [[1.92, .86], [2.04, .58], [2.10, -.06]], [[2.10, -.06], [2.04, -.60], [1.90, -.67], [1.54, -.92], [1.0, -.91]], [[1.0, -.91], [.62, -.90], [.57, -.64], [.40, -.76], [-.01, -.90]],
  [[-.01, -.90], [-.50, -1.0], [-.83, -1.23], [-1.16, -1.26], [-1.35, -.88]], [[-1.35, -.88], [-2.6, -.88]], [[-2.6, -.88], [-3.9, -.90], [-4.36, -.80], [-4.36, .74], [-3.8, .90], [-2.6, .86]], [[-2.6, .86], [-1.35, .86]]].map(P => P.map(([x, y]) => V(x, y, .12)));
const LEN = WAY.map(P => { let s = 0; return P.map((p, i) => i ? s += p.distanceTo(P[i - 1]) : 0); }), mod = i => (i % N + N) % N;
// 圈上第 x 节在哪，x 不必是整数
const at_ = (x, o = V()) => { const q = (x % N + N) % N, h = Math.min(N - 1, Math.floor(q)), S = LEN[h], d = (q - h) * S[S.length - 1]; let i = 1; while (i < S.length - 1 && S[i] < d) i++; return o.copy(WAY[h][i - 1]).lerp(WAY[h][i], (d - S[i - 1]) / (S[i] - S[i - 1] || 1)); };

// ---- 夹住：把夹座拖过去，再拧紧。这一节还是好的 ----
class Seat extends Fault {
  get kin() { return 'Seat'; }
  constructor(E, i) { const n = NODE[i], y = n.p[1]; super({ E, nd: i, pr: 30, w: .9, t: 1, label: '夹住' + n.name, pos: V(...n.p), off: V(i === 3 ? -.60 : .58, y > .3 ? -.30 : .30, .34), steps: [{ k: GR, m: 'fit', h: '拖过去夹上' }, { k: IW, m: 'turn', n: 2, dir: 1, h: '顺时针，拧紧' }] }); }
  a() { return this.st ? this.hole() : this.jaw ? this.jaw.clone() : grip.t === this ? this.hole().add(this.off) : this.hole(); }
  left(i) { if (!i) { A.clang(.7); this.E.G.shake = Math.max(this.E.G.shake, 4); } } gone() { this.E.clamped(this.nd); }
}
class Tight extends Fault { // 夹座快震松了，补拧一下
  get kin() { return 'Seat'; } constructor(E, i) { const n = NODE[i]; super({ E, nd: i, pr: 26, w: .5, t: 1, label: '夹座松了', pos: V(...n.p), steps: [{ k: IW, m: 'turn', n: 1.2, dir: 1, h: '顺时针，拧紧' }] }); } gone() { const c = this.E.node[this.nd].clamp; if (c) c.life = 1; }
}
class Frost extends Fault { // 冻住：快，只挡一次
  get kin() { return 'Frost'; } constructor(E, i) { const n = NODE[i]; super({ E, nd: i, pr: 30, w: .6, t: 1, label: '冻住' + n.name, pos: V(n.p[0], n.p[1] + (i === DOWN ? .10 : 0), n.p[2]), steps: [{ k: LN, m: 'paint', v: .95, h: '涂满，冻住' }] }); }
  get s() { const s = this.steps[0], w = this.E.w; return w && w.bug && this.nd === DOWN ? this.thick ||= { ...s, v: .60 } : s; } // 振子咬着的时候，要多喷一层
  gone() { this.E.iced(this.nd); } on() { if (Math.random() < .1) A.crackle(); }
}
// ---- 震坏的几样 ----
const by = (f, E, i) => Object.assign(f, { E, nd: i, label: NODE[i].bad, w: .8, ready: () => 1 });
class Bent extends Fault { // 阀震歪了，敲回来
  get kin() { return 'Bent'; } constructor(E, i) { super({ pos: V(...NODE[i].p).setZ(.22), steps: [{ k: IW, m: 'tap', n: 3, h: '敲三下，敲正' }] }); by(this, E, i); this.k = NODE[i].valve; } part() { return M.body.n['valve' + this.k]; } born() { this.on(0); }
  on(n) { this.part().rotation.z = .62 * (1 - n / 3); if (n) { A.hit(n); M.fx.spark(this.pos, 8, 2); } } gone() { this.part().rotation.z = 0; this.E.mended(this.nd); } jet() { return { p: this.hole(), n: V(.2, .8, .6).normalize(), q: .6 * (1 - this.p) }; }
}
class Loose extends F.Leak { get kin() { return 'Leak'; } constructor(E, i) { super(NODE[i].fl); by(this, E, i); this.steps = [{ ...this.steps[0], n: 1.7 }]; } fx() { } gone() { this.E.mended(this.nd); } }
class Split extends Weld { // 管子震裂了，焊上
  get kin() { return 'Seam'; } constructor(E, i) { const [x, y, z] = NODE[i].p, v = NODE[i].v, r = v ? .075 : .055; super({ w: .8, steps: [{ ...WELD, v: 21 }] }, [-.16, -.09, -.02, .06, .16].map((s, j) => v ? V(x + (j % 2 ? .02 : -.02), y + s, z + r) : V(x + s, y + (j % 2 ? .02 : -.02), z + r)), 0, .016); by(this, E, i); }
  born() { this.split(); } gone() { super.gone(); this.E.mended(this.nd); } jet() { return { p: this.mid(), n: V(.1, .6, .8).normalize(), q: .7 * (1 - this.p) }; }
}
// ---- 振子：探针找到，切开泵壳，夹出来。夹出来的那一下它滑掉、跑了 ----
class Shaker extends F.Pump {
  get kin() { return 'Pump'; } get pr() { return this.E.trapped ? 40 : 1; } // 困住了它的牌排第一；没困住，先去挡
  constructor(E) { super(0, [0, 4, 5, 6, 7][Math.floor(Math.random() * 5)]); /* 不放在上半边：那里的圈会被故障牌盖住 */ this.E = E; this.alien = 1; this.w = 2; this.label = '上泵藏了黑盒'; this.x.hint = '用探针照上面的泵，找黑盒子。'; this.x.hint2 = '找叶片中间那只盒子。'; this.steps[1].h = '顺着虚线切开'; this.steps[2].h = '夹出来'; any(this.steps[2], E.G); }
  fx() { } born() { } put(p) { this.jaw_ = p || null; } left(i) { super.left(i); M.body.bits.half.visible = false; if (i === 1) this.E.wake = 1; } gone() { super.gone(); if (this.done) M.body.bits.flap(this, 1); } // 壳子切开就一直开着
}
class Grab extends Fault { // 夹座夹着它：冻僵，拔下来
  get kin() { return 'Bent'; } constructor(E, i) { super({ E, nd: i, pr: 60, w: 1.6, t: 1, label: '拔掉振子', pos: V(...NODE[i].p).setZ(NODE[i].p[2] + .16), steps: [{ k: LN, m: 'paint', v: .95, h: '先把它冻住' }, any({ k: GR, m: 'pull', d: 96, h: '夹住，拔下来' }, E.G)] }); }
  put(p) { this.jaw_ = p || null; if (p) this.jl = p.clone(); } gone() { if (this.done) { this.E.out = true; this.E.toss(this.jl || this.hole()); } } jet() { return null; }
}

export class Ep2 extends Ep {
  constructor(G, id) {
    super(G, id); const h = +this.hard; Object.assign(this, { keys: ['减震', '降温'], h, on: false, forced: 0, heat: K.start, pump: 1, low: 1, w: null, amp: 0, ask: 'fix', again: false, bites: 0, hits: 0, wins: 0, n: 0, tq: 0, rec: null, more: '早点把它堵在管子里', wait: 4.8 });
    this.node = NODE.map((n, i) => ({ i, bad: null, clamp: null, ice: 0, seat: null, frost: null, tight: null })); const s = this.s; s.fuel = 176; this.goal_ = '守住下泵';
    // 夹座：两片半圆的抱箍，张开的时候中间有一条缝
    const m = this.cm = new THREE.MeshStandardMaterial({ color: 0x35c08c, metalness: .25, roughness: .42, emissive: 0x1d8f63, emissiveIntensity: .35, side: THREE.DoubleSide }), d = new THREE.MeshStandardMaterial({ color: 0x2a3234, metalness: .9, roughness: .4 });
    const shell = new THREE.CylinderGeometry(1, 1, 1.15, 20, 1, true, 0, Math.PI * .96); shell.rotateY(-TAU / 4); shell.rotateZ(TAU / 4); const lip = [-.46, .46].map(x => at(new THREE.TorusGeometry(1.03, .10, 5, 16, Math.PI * .96), 0, 0, 0, 0, TAU / 4, 0).translate(x, 0, 0));
    this.cs = NODE.map((n, i) => { if (i === UP || i === DOWN) return null; const half = k => { const g = grp(mesh(shell, m, false), ...lip.map(l => mesh(l, m, false)), mesh(at(new THREE.BoxGeometry(.95, .24, .30), 0, .16, 1.10), m, false), mesh(at(cyl(.13, .20, 6), 0, .34, 1.12), d, false)); g.scale.y = k; return g; }, u = half(1), v = half(-1), o = grp(u, v); o.userData = { u, v, open: 1 }; o.scale.setScalar(n.r); if (n.v) o.rotation.z = TAU / 4; o.visible = false; this.root.add(o); return o; });
    this.im = new THREE.MeshStandardMaterial({ color: 0xcfeeff, metalness: 0, roughness: .16, transparent: true, opacity: .82, envMapIntensity: 1.6, emissive: 0x2a6a88, emissiveIntensity: .4, flatShading: true });
    this.is = NODE.map(n => { const o = grp(...Array.from({ length: 8 }, (_, j) => { const a = j / 8 * TAU, q = mesh(new THREE.IcosahedronGeometry(rnd(.10, .17), 0), this.im, false); q.position.set(Math.cos(a) * n.r * 1.05, Math.sin(a) * n.r * 1.05, rnd(-.02, .16)); q.rotation.set(rnd(TAU), rnd(TAU), 0); return q; })); o.position.set(...n.p); o.visible = false; this.root.add(o); return o; });
    const bk = new THREE.MeshStandardMaterial({ color: 0x14181b, metalness: .6, roughness: .35 }), legs = [-1, 1].flatMap(s => [-.13, 0, .13].map(x => { const l = mesh(at(box(.035, .17, .035, .008), x, s * .15, -.03, 0, 0, s * x * 2.4), bk, false); l.userData.s = s; return l; })); // 振子：黑盒子，一只红眼，六条腿
    this.legs = legs; this.bug = grp(mesh(box(.36, .22, .16, .03), bk, false), mesh(at(box(.12, .10, .03, .01), .10, 0, .09), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2a10, emissiveIntensity: 5 }), false), ...legs); this.bug.visible = false; this.root.add(this.bug);
  }

  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G; yield .5; this.bot('唐工，有个黑盒子在震！', 'alert'); yield 1.55; this.yell('别让那东西钻进下面的泵！', 'panic', () => !!G.cur); this.w = { x: .62, d: 1, at: false }; A.alarm();
    yield () => this.node.some(n => n.bad); this.crawl = !this.hard; this.goal_ = '夹住前面'; yield .5; this.yell('夹住它前面的管子，别在后面追！', 'alert', () => !!G.cur);
    yield () => this.n > 0; this.crawl = false; this.say('这头夹好了，它撞上来就会掉头。', 'alert', () => this.hits > 0 || !!G.cur);
    yield () => this.hits > 0; if (!this.trapped) { yield .5; const p = this.plan(); if (this.rec instanceof Seat && !G.cur) this.yell(p.left ? '它往左绕了，那头也夹住！' : '它掉头了，那头也夹住！', 'alert', () => !!G.cur || !(this.rec instanceof Seat)); }
    yield () => this.trapped; this.goal_ = '找出振子'; yield .5; this.yell('困住它了！用探针找黑盒子。', 'alert', () => G.view !== 'all' || !!G.cur); const f = this.shaker = this.add(new Shaker(this));
    yield () => f.done; this.tag('它溜了！', V(.75, .1, .3), 0, -1); /* 放中间，别盖住下泵的圈 */ A.slip(); yield .25; this.wake = 0; this.leap(); this.goal_ = '冻住下泵'; const h = this.hits; yield .5; this.yell('它在咬下泵，先冻住！', 'panic', () => !!G.cur || this.hits > h); yield () => this.hits > h || this.out;
    this.goal_ = '夹住它'; const go = () => !!G.cur || !(this.rec instanceof Seat); yield .8; if (!go()) this.say('它会掉头，两头都得夹！', 'alert', go);
    yield () => this.again || this.out; if (!this.out) { yield () => this.out || !this.dash && !this.w.at; yield .8; if (!this.out && !go()) this.say('还差一头，快夹住！', 'alert', go); }
    yield () => this.out; this.w = null; this.goal_ = '稳住'; this.clean(); A.kill && A.kill(); G.flash = .3; this.yell('停了！这下耳朵总算清静了。', 'joy', () => false); yield 1.3; this.end = 'win'; // 收尾在 after() 里：盒子飞进尾焰烧掉，洞盖回去，火退红，一道亮沿着整圈管子走一遍
  }

  // ================= 震动怎么走 =================
  get speed() {
    // 夹子已在路径上、这一程没有可抢的目标。振子顺管加速撞上夹子；
    // 玩家仍要瞄准或准备冻泵时，绝不缩短反应时间。
    const returning=this.w?.bug && !this.again && !this.dash && !this.w.at && !this.w.stop && this.ahead;
    return (returning ? 2.15 : 1) * (this.crawl ? K.crawl : 1) * (this.on ? K.cool : 1) * (this.w && this.w.bug ? this.trapped_ ? 1.9 : K.run : 1) * (this.dash ? K.dash : 1) / K.hop; } // 一秒走几节
  // 照现在的样子往前推：先后碰到哪些还好着的节、几秒后到；几秒后震到下泵（困住了就是没有）。给了 clamp、ice，就当那一节已经夹上、冻上了
  plan(clamp_ = -1, ice_ = -1, from = 0) { // from：几秒以后才夹得上
    const w = this.w; if (!w || w.stop) return { list: [], bad: [], hit: Infinity }; if (w.at) return { list: [], bad: [], hit: 0 }; let d = w.d, x = w.x, t = 0, i = d > 0 ? Math.floor(x + 1e-6) + 1 : Math.ceil(x - 1e-6) - 1; const v = this.speed, ice = new Set(this.node.filter(n => n.ice || n.i === ice_).map(n => n.i)), out = [], bad = []; t = Math.abs(i - x) / v; const left = d < 0 || !!this.node[mod(i)].clamp;
    for (let k = 0; k < 40; k++) { const j = mod(i), n = this.node[j]; if (n.clamp || j === clamp_ && t >= from) d = -d; else if (ice.has(j)) { ice.delete(j); d = -d; } else if (j === DOWN) return { list: out, bad, hit: t, left }; else if (j !== UP) { const L = n.bad ? bad : out; if (w.bug || !L.some(o => o.j === j)) L.push({ j, t }); } i += d; t += 1 / v; } return { list: out, bad, hit: Infinity, left };
  }
  get trapped() { return !!this.w && !this.w.at && this.plan_.hit === Infinity; } get plan_() { return this.pl && this.pt === this.t ? this.pl : (this.pt = this.t, this.pl = this.plan()); }
  eta(i) { const L = this.plan_.list, o = this.w && this.w.bug ? L.findLast(o => o.j === i) : L.find(o => o.j === i); /* 振子不震坏管子，来回过几趟都行，算最后一趟 */ return o ? o.t : i === DOWN ? this.plan_.hit : Infinity; }
  // 该动哪：前面第一个赶得及夹的；没有好的了，就先把远处坏的修好再夹；都赶不及，就冻一下；再不行，冻下泵
  pick() {
    if (this.wake) return null;     if (this.G.cur && (this.G.cur instanceof Seat || this.G.cur instanceof Frost) && !this.G.cur.done) return this.G.cur; const P = this.plan_, r = this.rec; if (P.hit === Infinity) return null; if (this.w.at) return this.frost(DOWN); if (this.w.bug) return this.chase(P, r);
    if (r instanceof Seat && !r.done && !this.node[r.nd].bad && this.eta(r.nd) > (r.st ? 1.2 : 3.2) && this.eta(r.nd) < Infinity) return r; const need = K.need[this.h], a = P.list.find(o => o.t >= need && this.plan(o.j).hit > P.hit + 1); if (a) return this.seat(a.j);
    const m = P.bad.filter(o => o.t >= need + 4).pop(); if (m) return this.node[m.j].bad; /* 冻了真能晚一点到，才叫人去冻：它已经过了这一节、正往回走的时候，冻住反而把它弹向下泵 */ const b = P.list.filter(o => o.t >= K.ice && !this.node[o.j].ice).map(o => ({ j: o.j, h: this.plan(-1, o.j).hit })).filter(o => o.h > P.hit + 1).sort((x, y) => y.h - x.h)[0]; if (b) return this.frost(b.j); if (!this.node[DOWN].ice) return this.frost(DOWN); const z = P.bad[P.bad.length - 1]; return z ? this.node[z.j].bad : null;
  }
  // 追振子：先夹它前面；它掉过头以后，夹它身后，两头堵死
  chase(P, r) {
    if (this.dash && this.to !== Infinity) return null;
    const ok = (j, d) => this.plan(j, -1, d).hit === Infinity; if (!this.again && this.node.some(n => n.clamp)) return null; /* 前面夹好了，等它撞 */ if (this.dash) return this.node[DOWN].ice ? null : this.frost(DOWN); if (r instanceof Seat && !r.done && !this.node[r.nd].bad && this.eta(r.nd) > (r.st ? .8 : 2.4) && this.eta(r.nd) < Infinity && (!this.again || ok(r.nd, r.st ? 1.2 : 3))) return r;
    const C = [...new Set(P.list.map(o => o.j))].map(j => ({ j, t: this.eta(j), ok: ok(j, 4.2) })).filter(o => o.t >= K.need[this.h]).sort((a, b) => a.t - b.t), c = C.find(o => o.ok) || !this.again && C[0]; return c ? this.seat(c.j) : this.node[DOWN].ice ? null : this.frost(DOWN);
  }
  seat(i) { const n = this.node[i]; return n.seat && !n.seat.done ? n.seat : n.seat = new Seat(this, i); } frost(i) { const n = this.node[i]; return n.frost && !n.frost.done ? n.frost : n.frost = new Frost(this, i); }
  get ahead() { const w = this.w; for (let i = w.d > 0 ? Math.floor(w.x + 1e-6) + 1 : Math.ceil(w.x - 1e-6) - 1, k = 0; k < N; k++, i += w.d) { const j = mod(i); if (this.node[j].clamp) return true; if (j === DOWN) return false; } return false; } // 它往前走，是先撞上夹座，还是先到下泵
  clamped(i) { // 夹晚了，振子已经过了这一节：别叫人干等，马上去夹它前面
    this.node[i].clamp = { life: 1 }; this.node[i].ice = 0; this.n++; A.clang(1); this.dirty(); if (this.w && this.w.bug && !this.w.at && !this.again && !this.ahead) { this.again = true; this.yell('它跑过去了，夹它前面！', 'panic', () => !!this.G.cur || !this.w || this.w.at); }
  }
  iced(i) { this.node[i].ice = 1; A.ice(); if (i === DOWN && this.w && this.w.at) { this.w.at = false; this.crack(i); this.turn(i); if (this.w.bug) this.back();  this.tag('退回去了', V(...NODE[i].p), 3); } this.dirty(); } mended(i) { this.node[i].bad = null; this.dirty(); } dirty() { this.pt = -1; }
  crack(i) { this.node[i].ice = 0; A.shatter(); const p = V(...NODE[i].p); for (let k = 0; k < 14; k++) this.G.fx.spark(p.clone().add(V(rnd(-.2, .2), rnd(-.2, .2), .2)), 1, 1.8, [1.2, 1.7, 2.0]); }
  turn(i) { const w = this.w; w.d = -w.d; w.x = Math.round(w.x) + w.d * .02; this.hits++; this.G.jolt(.7); this.dirty(); }
  fly(i, brk) { this.grab = null; const n = this.node[i], o = this.cs[i]; if (!n.clamp) return; n.clamp = null; if (n.tight && this.G.cur === n.tight) this.G.go('all', .35); n.tight = n.seat = null; o.userData.fly = { t: 0, v: V(rnd(-1, 1), rnd(1.5, 2.5), 3) }; A.burst(); this.G.jolt(1); if (brk) this.break_(i); this.dirty(); }
  break_(i) {
    const n = this.node[i], G = this.G; if (n.bad) return; if (G.cur && (G.cur === n.seat || G.cur === n.frost)) { G.go('all', .35); G.note('震飞了', V(...NODE[i].p), 1); A.slip(); } n.seat = n.frost = null; const T = i === 3 || i === 4 ? Split : NODE[i].fl ? Loose : Bent; n.bad = this.add(new T(this, i)); A.burst(); G.shake = Math.max(G.shake, 8); G.fx.spark(V(...NODE[i].p), 14, 3); this.dirty();
  }
  leap() { // 壳子一切开，振子震飞所有夹座，沿着管子一口气跑到下泵，咬住
    if (this.G.cur) this.G.go('all', .4); for (const n of this.node) { if (n.clamp) this.fly(n.i); n.ice = 0; } this.w = { x: .1, d: 1, at: false, bug: true, stop: false }; this.dash = true; this.to = Infinity; this.G.flash = .3; this.G.jolt(1.2); A.alarm(); this.dirty();
  }
  catch_(j, life) { const w = this.w; w.stop = true; w.x = Math.round(w.x); this.held_ = { j, t: life, all: life }; this.grab = this.add(new Grab(this, j)); this.tag('夹住了', V(...NODE[j].p), 3); A.clang(1.2); this.G.jolt(.5); this.dirty(); }
  back() { const w = this.w; this.dash = true; this.to = w.x + w.d * 1.6; this.dirty(); } // 从下泵上冻下来，一下子退开一节半
  slip() { const w = this.w, h = this.held_, n = this.node[h.j], g = this.grab; if (g) { g.dead = true; if (this.G.cur === g) this.G.go('all', .35); } this.grab = this.held_ = null; if (n.clamp) this.fly(h.j); n.ice = 0; w.stop = false; w.x += w.d * .02; this.yell('它挣开了，再夹！', 'panic', () => !!this.G.cur); this.dirty(); } // 夹着不拔，它会挣开
  arrive(i) {
    const j = mod(i), n = this.node[j], G = this.G, p = V(...NODE[j].p), bug = this.w.bug; if (bug && n.clamp) { G.fx.spark(p, 18, 3, [2, 4, 3]); if (this.trapped) { this.catch_(j, K.hold[this.h]); return; } n.clamp.life -= .45; this.turn(i); if (n.clamp.life <= 0) this.fly(j); if (!this.again) { this.again = this.dash = true; this.to = Infinity; this.yell('它掉头了，还差一头！', 'panic', () => !!G.cur || this.w && this.w.at); } return; } if (n.clamp) { n.clamp.life -= K.knock; G.fx.spark(p, 18, 3, [2, 4, 3]); A.clang(1.2); this.tag('挡住了', p, 3); this.turn(i); if (n.clamp.life <= 0) this.fly(j); return; }
    if (n.ice) { this.crack(j); this.tag('挡住一次', p, 2); this.turn(i); if (bug && j === DOWN) this.back(); return; } if (j === UP) { G.shake = Math.max(G.shake, 5); return; } if (j === DOWN) { if (bug) { this.pump = Math.max(.05, this.pump - K.chomp[this.h]); this.bites++; } this.w.at = true; this.w.x = i; this.dirty(); G.jolt(1.2); A.alarm(); this.yell(bug ? this.bites > 1 ? '又咬上了，冻住！' : '它咬住下泵了，冻住！' : '震到下泵了，冻住它！', 'panic', () => !!G.cur || !this.w || !this.w.at); return; }
    if (this.trapped || this.dash || bug) G.fx.spark(p, 5, 2); else this.break_(j); // 困住了就只磨夹座，不再震坏管子：不然修不完，腾不出手去找振子
  }
  press(on) { if (this.forced > 0) return on; this.on = on; A.valve(on); this.dirty(); return true; }

  step(dt) {
    const G = this.G, s = this.s, w = this.w; if (!dt) return; const bad = this.node.filter(n => n.bad).length;
    // 热：减震时涨，坏得越多涨得越快；烧到头就自己降温
    this.heat = this.out ? damp(this.heat, .30, 1.4, dt) : clamp(this.heat + (this.on ? -K.down : K.heat[this.h] * (1 + K.extra * bad) * (w && w.bug ? .5 : 1)) * dt, .30, 1); /* 振子离开了上泵，喷管热得慢一半：追它的时候不用管降温 */ s.T = [this.heat * .86, this.heat, this.heat * .92]; s.cool = +this.on; s.fuel = Math.max(60, s.fuel - dt * (this.on ? 1.2 : .4));
    if (this.heat >= 1 && !this.forced) { this.forced = K.force; this.on = true; G.hud.hold(true); this.yell('喷管快烧穿了！我来降温！', 'panic', () => !this.forced); A.alarm(); this.dirty(); } if (this.forced > 0 && (this.forced -= dt) <= 0) { this.forced = 0; this.on = false; G.hud.hold(false); this.dirty(); }
    if (this.dash && (!w || w.at || (w.x - (this.to === Infinity ? w.d * Infinity : this.to)) * w.d >= 0)) { this.dash = false; this.dirty(); }
    if (w && !w.at && !w.stop) { const x0 = w.x, x1 = x0 + w.d * this.speed * dt, i = w.d > 0 ? Math.floor(x0 + 1e-6) + 1 : Math.ceil(x0 - 1e-6) - 1; w.x = x1; /* 差一点点也算到了：不然正好停在边上，这一节就被跳过去 */ if ((x1 - i) * w.d >= -1e-6) { w.x = i; this.arrive(i); if (this.w && !w.at && Math.abs(w.x - i) < 1e-6) w.x = i + w.d * 1e-4; } }
    if (w && w.at) { this.pump = Math.max(0, this.pump - (w.bug ? K.bite[this.h] * (.3 + .7 * this.pump) : K.pump[this.h]) * dt * (this.on ? 1.3 : 1)); G.shake = Math.max(G.shake, 7); if (this.pump <= (w.bug ? .08 : 0)) { G.fx.fire(V(...L.pumps[1]), 16, 1.4); A.burst(); this.end = '下泵被震坏了'; return; } }
    else this.pump = Math.min(1, this.pump + K.back[this.h] * dt); // 不震了，泵自己慢慢缓回来
    if (this.held_ && !this.out && (this.held_.t -= dt * (this.grab && this.grab.st ? .5 : 1) * (G.cur === this.grab && G.held ? .25 : 1)) <= 0) this.slip();
    // 困住以后，它一直在撞两边的夹座
    if (this.trapped && !(w && w.bug) && !this.wake) for (const n of this.node) if (n.clamp) { n.clamp.life -= dt / K.wear[this.h] * (this.on ? 1.4 : 1) * (G.cur === n.tight && n.tight ? .3 : 1); if (n.clamp.life <= 0) { this.fly(n.i); this.yell('夹座震掉了，再夹！', 'panic', () => !!G.cur); } else if (n.clamp.life < .45 && !(n.tight && !n.tight.done)) n.tight = new Tight(this, n.i); }
    this.trapped_ = this.trapped; this.rec = this.w ? this.pick() : null; this.judge(); this.amp = damp(this.amp, w ? w.at ? 1.5 : 1 : 0, 6, dt); s.spd[0] = damp(s.spd[0], w ? .8 + .3 * Math.sin(this.t * 9) : 1, 4, dt); s.spd[1] = damp(s.spd[1], .35 + .65 * this.pump, 3, dt);
    if (w && (this.tq -= dt) <= 0) { const P = this.plan_, near = P.hit === Infinity ? .2 : clamp(1 - P.hit / 30); this.tq = .52 - .3 * near; A.tn(52 + 46 * near, .13, .34 + .4 * near, 'sine', 36, 0, 0, 1); }
    this.low = Math.min(this.low, this.pump); this.score = .55 * clamp((this.low - .15) / .45) + .45 * clamp((112 + 15 * this.h - this.t) / 45); this.tail = `下泵还剩 ${Math.round(this.pump * 100)}%`; this.more = this.low < .5 ? '早点把它堵在管子里' : '再快些';
  }
  // 现在催哪一件：'fix' 请你去夹、去冻、去修；'key' 请你换档。只催一件，另一件先不说
  judge() {
    const r = this.rec, w = this.w, far = !r || r instanceof Seat && this.eta(r.nd) - K.need[this.h] > 1.5; this.ask = 'fix'; if (this.forced > 0 || this.G.cur || this.G.close) return;
    if (w && w.bug && (r || this.grab || w.at || this.dash || this.on === false)) return; /* 振子跑出来了：眼前只有堵它这一件事，换档的事等它撞上夹座的空当再说 */
    if (this.on ? this.heat < K.cold : this.heat >= K.line && far && !(w && w.at) && !this.loose && !this.grab) this.ask = 'key';
  }
  get loose() { const c = this.trapped && !this.wake ? this.node.filter(n => n.clamp && n.clamp.life < .30 && n.tight && !n.tight.done).sort((a, b) => a.clamp.life - b.clamp.life)[0] : null; return c ? c.tight : null; }
  acts() { if (!this.w || this.wake || !this.crawl && !this.n && !this.node.some(n => n.bad)) return []; const o = []; for (const n of this.node) { if (n.tight && n.clamp && !n.tight.done) o.push(n.tight); if (n.i === UP || n.bad || n.clamp) continue; if (n.i !== DOWN) o.push(this.seat(n.i)); if (!n.ice) o.push(this.frost(n.i)); } return o; }
  top() { const f = this.shaker; if (!this.w || !this.goal_ || this.goal_ === '守住下泵' && !this.w.at) return undefined; if (this.ask === 'key') return null; if (this.w.bug) return this.grab || (this.trapped ? null : this.rec); if (this.trapped) return this.loose || (f && !f.blind && !f.done ? f : null); return this.rec; }
  get tight() { return !!this.w && this.w.at && this.pump < .6; }

  // ================= 给界面 =================
  eye(v) { // 九节都离工具栏和故障牌远一点，震起来也压不住
    const h = this.G.hud, id = h.box && h.box.id; if (v === 'done' && id) { const t = this.G.wt || 0, s = Math.min(h.H / 3.5, h.W / 8.0) * (1 + .012 * t); return { s, look: [.95, .02, 0], x: h.W * (.5 - .09 * sm(2.2, 3.8, t)), y: h.H * (.5 + .05 * sm(2.2, 3.8, t)), n: [.20 - .015 * t, .10, 1] }; } if (!id || v !== 'all') return null; /* 赢了：两只泵、燃烧室、尾焰一起看 */ if (this.eid !== id) { this.eid = id; const low = h.H < 330, b = { ...h.box, solid: h.box.solid.map((q, i) => i === 1 && low ? { ...q, b: q.b + 10 } : q) }; /* 矮屏上再离故障牌远一点：牌子底下看不见的可点范围不压着上排的圈 */ this.ea = { ...fit({ box: b }, NODE.map(q => [q.p[0], q.p[1], q.r, q.p[2]]), [-.3, 0], low ? 25 : 38), look: [-.3, 0, 0] }; } return this.ea;
  }
  get gauge() { return { v: Math.round(this.pump * 100), name: '下泵完好', unit: '%', bar: this.pump, low: this.pump < .5 || !!this.w && this.w.at }; } get goal() { const r = this.rec, g = this.goal_; return this.ask === 'key' && !(this.w && this.w.bug) ? this.on ? '减慢震动' : '给喷管降温' : g === '夹住前面' || g === '夹住它' || g === '冻住下泵' ? this.grab ? '拔掉振子' : this.trapped || this.w && this.w.bug && !r && !this.dash ? '守住夹子' : r instanceof Frost ? '冻住' + NODE[r.nd].name : r instanceof Seat ? this.verb + NODE[r.nd].name : g : g; }
  get verb() { return this.w && this.w.bug ? this.again && this.node.some(n => n.clamp) ? '再夹' : '先夹' : '夹住'; } // 振子要两头都夹：先夹、再夹
  get progress() { const f = this.shaker, g = this.grab, v = this.out ? 1 : (this.n ? .15 : 0) + (f ? .15 + .08 * Math.min(3, f.st) : 0) + (f && f.done ? .11 + (this.again ? .1 : 0) + (this.trapped ? .1 : 0) + (g ? .05 + .05 * (g.st + g.p) : 0) : 0); return this.pm = Math.max(this.pm || 0, Math.min(1, v)); } // 只往前走，拔掉才满
  act() { return { v: Math.min(1, this.heat), line: K.line, on: this.on, busy: this.forced > 0 ? '太烫了' : '', stuck: '', advice: this.ask === 'key' ? this.on ? '可以减震' : '喷管发烫' : '' }; }
  // 右上小图：一圈九节，亮点是震动到哪、往哪走
  get mini() {
    return g => {
      g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, 118, 78, 6); g.fill(); const P = x => { const p = at_(x); return [16 + (p.x + 4.4) / 6.5 * 88, 39 - p.y * 22]; }, now = this.G.now; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 90; i++) { const [x, y] = P(i / 10); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = 'rgba(236,232,214,.45)'; g.lineWidth = 3; g.stroke();
      for (const n of this.node) { const [x, y] = P(n.i), big = n.i === UP || n.i === DOWN; if (n.clamp) { g.fillStyle = n.clamp.life < .3 && Math.sin(now * 12) > 0 ? '#ffb45a' : GO; g.fillRect(x - 5, y - 5, 10, 10); } else { g.beginPath(); g.arc(x, y, big ? 6 : 3.4, 0, TAU); g.fillStyle = n.bad ? '#ff5a3a' : n.ice ? COLD : big ? '#8fa6a4' : '#ece8d6'; g.fill(); } } { const [x, y] = P(DOWN); g.beginPath(); g.arc(x, y, 9, 0, TAU); g.strokeStyle = '#ff5a3a'; g.lineWidth = 2; g.stroke(); }
      if (this.rec && this.ask !== 'key') { const [x, y] = P(this.rec.nd); g.strokeStyle = GO; g.lineWidth = 2; const r = 8 + Math.sin(now * 6); g.strokeRect(x - r, y - r, r * 2, r * 2); }
      if (this.w) { const [x, y] = P(this.w.x), [a, b] = P(this.w.x + this.w.d * .3), q = Math.atan2(b - y, a - x), k = 1 + .2 * Math.sin(now * 20); g.save(); g.translate(x, y); g.rotate(q); g.beginPath(); g.moveTo(10, 0); g.lineTo(-5, 7 * k); g.lineTo(-5, -7 * k); g.closePath(); g.fillStyle = '#ffd23a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0c1413'; g.stroke(); g.restore(); }
    };
  }
  draw(p) { // 盖在画面上：震动到哪了、往哪走；请你去夹的那一节用绿方框，外面一圈是还有几秒到
    if (!this.w || this.G.view !== 'all') return; keep(p); this.trail(p); p.g.restore();
  }
  trail(p) {
    const G = this.G, w = this.w, now = G.now; const S = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => G.scr(at_(a + (b - a) * i / n)));
    if (!w.at && !w.stop) { const T = this.trapped, e = T && !w.bug ? .7 : 1.15, W = S(w.x, w.x + w.d * e, 12); if (!this.hard) { line(p, W, '#0c1413', .55, 9); line(p, W, '#ffd23a', .95, 4.5, [11, 13], -now * 60 * (this.on ? 1.8 : 1)); } }
    const B = S(w.x - .20, w.x + .20, 14).map((q, i) => ({ x: q.x + Math.sin(now * 61 + i * 2.1) * 3, y: q.y + (i % 2 ? 1 : -1) * (5 + 3 * Math.sin(now * 47 + i)) * Math.sin(Math.PI * i / 14) })); if (!w.bug) { line(p, B, '#0c1413', .8, 10); line(p, B, w.at ? '#ff5a3a' : '#ffd23a', 1, 5); } if (this.held_ && !this.out && (!G.cur || G.cur === this.grab)) { const s = G.scr(V(...NODE[this.held_.j].p)), k = this.held_.t / this.held_.all; fuse(p, s.x, s.y, G.cur ? 62 : 34, k, k < .4); } if (this.hard || this.ask === 'key') return;
    const r = this.rec; if ((r instanceof Seat || r instanceof Frost) && !r.done && (!G.cur || G.cur === r)) { const s = G.scr(G.cur === r ? r.hole() : r.a()), z = G.cur ? 46 : 26, ice = r instanceof Frost, c = ice ? COLD : GO, t = this.eta(r.nd); if (!G.cur) { brackets(p, s.x, s.y, z + 2.5 * Math.sin(now * 6), c, 1); word(p, s.x, s.y + (NODE[r.nd].p[1] > .3 || r.nd === 3 ? 50 : -48), ice ? '冻住' : this.verb === '夹住' ? '夹住' : this.verb === '先夹' ? '先夹这头' : '再夹这头', c); } if (t < 12) fuse(p, s.x, s.y, z + (G.cur ? 12 : 11), t / 12, t < 4); }
    const lo = this.loose; if (!G.cur && !this.wake) for (const n of this.node) if (n.clamp && this.trapped && !w.bug) { const s = G.scr(V(...NODE[n.i].p)); fuse(p, s.x, s.y, 22, n.clamp.life, n.clamp.life < .3); if (lo && lo.nd === n.i) word(p, s.x, s.y + (NODE[n.i].p[1] > .3 ? 38 : -34), '拧紧', '#ffb45a'); }
  }
  // ================= 拔掉以后 =================
  toss(p) { this.fling_ = { p: p.clone(), t: 0 }; this.bug.position.copy(p); }
  tossed(dt) { // 盒子翻着跟头飞进尾焰，烧掉
    const T = 1.7, b = this.bug, f = this.fling_; b.visible = f.t < T; if (!b.visible) return; const k = f.t += dt, u = Math.min(1, k / T), e = V(4.05, .02, .5); b.position.copy(f.p).lerp(e, u); b.position.y += 1.9 * u * (1 - u); b.position.z += .5 * Math.sin(Math.PI * u); b.rotation.set(k * 5, k * 3, -k * 9); if (f.t >= T) { const X = this.G.fx; X.fire(e, 22, 1.5); X.spark(e, 30, 5); this.G.flash = .25; this.G.shake = Math.max(this.G.shake, 8); A.burst(); }
  }
  get last() { return 'done'; }
  after(dt, t) {
    const G = this.G, s = this.s; if (G.state !== 'win') return; this.chase_(t); this.heat = damp(this.heat, .24, 2.2, dt); s.T = [this.heat * .86, this.heat, this.heat * .92]; s.cool = 0; for (const k of [0, 1]) s.spd[k] = damp(s.spd[k], 1, 3, dt); this.amp = 0;
    if (t > .75 && !this.lid) { this.lid = 1; const f = this.shaker; G.body.bits.flap(f, 0); A.clang(1); G.shake = Math.max(G.shake, 5); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.fx.spark(f.pos.clone().add(V(x * .14, y * .10, .06)), 5, 1.8); }
    const q = (t - 1.25) / 1.5; if (q > 0 && q < 1) { const x = q * N, p = at_(x).add(V(0, 0, .22)); G.fx.pop(p, .30, [1.0, 3.6, 2.4]); G.fx.spark(p, 2, .9, [.7, 3.0, 2.0]); const i = Math.floor(x); if (i !== this.li) { this.li = i; A.tn(392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][i] / 12), .22, .10, 'triangle', 0, 0, 0, 1); } } // 一道亮从上泵出发，走完整圈，没有哪一节再抖
  }
  chase_(t) { // 收尾最后两秒：渡鸦的回收船从远处追上来，红灯一明一暗
    if (t < 2.6) return; if (!this.ship) { this.ship = raven(); this.ship.traverse(o => { if (o.material && o.material.emissiveIntensity > 3) this.eyes = o.material; }); this.root.add(this.ship); A.alarm(); }
    const G = this.G, k = clamp((t - 2.6) / 2.2), u = 1 - (1 - k) ** 2, s = this.ship, now = G.now, m = (a, b) => a + (b - a) * u; s.position.copy(G.wld(G.w * m(1.02, .80), G.h * (m(.06, .23) + .008 * Math.sin(now * 2.3)), 1 / m(1 / 40, 1 / 12.5))); /* 照画面上的位置走：哪种屏幕都整只看得见 */ s.rotation.set(.10, .30 * (1 - u) + .10, .10 * (1 - u) + .02 * Math.sin(now * 1.7)); this.eyes.emissiveIntensity = 4 + 3.4 * Math.sin(now * 9);
    if (Math.random() < .5) G.fx.fire(s.localToWorld(V(2.2, .12, .70)), 1, .10 + .26 * u);
  }
  // ================= 画面和声音 =================
  frame(dt) {
    const G = this.G, w = this.w, now = G.now, p = w ? at_(w.x) : null; if (this.fling_) this.tossed(G.state === 'play' || G.state === 'win' ? dt : 0); else this.crawl_(dt); if (p) U.uWv.value.set(p.x, p.y, .030 * this.amp, 0); else U.uWv.value.z = damp(U.uWv.value.z, 0, 5, dt);
    for (const n of this.node) {
      const o = this.cs[n.i], ice = this.is[n.i]; if (ice) { const f = n.frost && G.cur === n.frost ? n.frost.p : 0, k = n.ice ? 1 : f; ice.visible = k > .03; ice.scale.setScalar(.35 + .65 * k); } if (!o) continue; const q = o.userData, f = n.seat, live = f && !f.done && !n.bad && (this.rec === f || G.cur === f || f.st);
      if (q.fly) { q.fly.t += dt; o.visible = q.fly.t < .9; q.fly.v.y -= 9 * dt; o.position.addScaledVector(q.fly.v, dt); o.rotation.x += dt * 9; if (q.fly.t >= .9) { q.fly = null; o.rotation.set(0, 0, NODE[n.i].v ? TAU / 4 : 0); } continue; }
      o.visible = !!n.clamp || !!live; if (!o.visible) continue; if (n.clamp || !f) o.position.set(...NODE[n.i].p); else o.position.copy(f.st || G.cur !== f ? f.pos : f.a()); const gap = n.clamp ? .06 + .16 * clamp(1 - n.clamp.life) : f.st ? .5 - .44 * f.p : .62 + .10 * Math.sin(now * 5); q.open = damp(q.open, gap, 14, dt); q.u.position.y = q.open; q.v.position.y = -q.open;
      if (n.clamp && w) { const d = o.position.distanceTo(p), a = .02 * Math.exp(-d * d * 4) + (this.trapped ? .012 * (1 - n.clamp.life) : 0); o.position.x += Math.sin(now * 71) * a; o.position.y += Math.cos(now * 63) * a; }
    }
    this.cm.emissiveIntensity = .35 + .25 * Math.sin(now * 6);
  }
  // 振子自己在管子上跑：朝着走的方向，腿在动；夹着的时候跟着抓钳走
  crawl_(dt) {
    const b = this.bug, w = this.w, g = this.grab, now = this.G.now; b.visible = !!w && !!w.bug || !!this.wake; if (!b.visible) return; if (this.wake) { const u = V(...NODE[UP].p), f = this.shaker; b.position.copy(f.jaw_ || f.pos.clone().lerp(u, .3).setZ(u.z + .16)); b.rotation.set(0, 0, (f.jaw_ ? .9 : .4) * Math.sin(now * (f.jaw_ ? 40 : 9))); this.legs.forEach((l, i) => l.rotation.x = .7 * Math.sin(now * 34 + i * 2.1)); return; } const p = at_(w.x), q = at_(w.x + w.d * .08), run = !w.stop && !w.at; b.position.copy(p).setZ(p.z + .26 + (run ? .02 * Math.abs(Math.sin(now * 22)) : 0)); b.rotation.set(0, 0, Math.atan2(q.y - p.y, q.x - p.x) + (run ? .08 * Math.sin(now * 25) : 0));
    if (w.at) b.position.add(V(rnd(-.02, .02), rnd(-.02, .02), .10)); const ice = g ? g.st ? 1 : g.p : 0; if (w.stop) { b.position.x += .016 * (1 - ice) * Math.sin(now * 50); if (g && g.jaw_) b.position.copy(g.jaw_); } this.legs.forEach((l, i) => l.rotation.x = run || w.stop ? .5 * (1 - ice) * Math.sin(now * 30 + i * 2.1) : 0);
  }
  flows(gd) { const w = this.w; if (!w || w.stop) return; const p = at_(w.x); if (Math.random() < gd * 26) this.G.fx.spark(p.clone().add(V(rnd(-.1, .1), rnd(-.1, .1), .15)), 1, 1.6, [3.4, 2.5, .6]); }
  sound(live) { const w = this.w; A.loop('quake', live && w ? .30 + .5 * (w.at ? 1 : clamp(1 - this.plan_.hit / 26)) : 0); }
  log() { if (this.w && this.w.bug) return `振子${this.w.x.toFixed(1)}${this.w.at ? '咬' : this.w.stop ? '停' : ''} 泵${(this.pump * 100).toFixed(0)} 热${this.heat.toFixed(2)}${this.on ? '降' : ''} 请${this.rec ? this.rec.label : ''} 催${this.ask}`; const w = this.w, P = this.plan_; return `震${w ? w.x.toFixed(1) + (w.d > 0 ? '→' : '←') + (w.at ? '停' : '') : '无'} 到下泵${P.hit === Infinity ? '困' : P.hit.toFixed(0)} 泵${(this.pump * 100).toFixed(0)} 热${this.heat.toFixed(2)}${this.on ? '降' : ''} 夹${this.node.filter(n => n.clamp).map(n => n.i + ':' + n.clamp.life.toFixed(2))} 坏${this.node.filter(n => n.bad).map(n => n.i)} 请${this.rec ? this.rec.label : ''}`; }
  sum() { return `泵${Math.round(this.low * 100)}→${Math.round(this.pump * 100)}`; }
  gone() { if (this.shaker) this.G.body.bits.flap(this.shaker, 0); U.uWv.value.set(0, 0, 0, 0); for (const k of [0, 1, 2]) this.G.body.n['valve' + k].rotation.z = 0; }
}

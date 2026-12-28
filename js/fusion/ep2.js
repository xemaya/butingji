// 第二场　热浪
// 一段白热的光沿着环转。送电它跑得快，稳环它跑得慢。裂砖怕它停得久，歪磁靴怕它冲得猛：看它下一处要经过什么，提前换档
// 裂砖：夹走、装新砖、压紧，三步。来不及就先喷凉，顶一圈。歪磁靴：一把拉回来
// 都弄好了，拧松排热口的卡箍。稳环的时候线圈压着盖子，气越憋越足；憋满了，一送电盖子就弹开。热斑正好在白刻痕里，就把它冲出去；开早了，光从口子漏出来
import { THREE, V, TAU, clamp, lerp, damp, at, cyl, mg, lathe, tube } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { GR, IW, LN } from '../gear.js';
import { Shoe } from './faults.js';
import { chip } from './body.js';
import { LOT, R, FACE, axes, polar, deg, angle } from './layout.js';
import { Ep, track, wrap, A } from './ep.js';
import { U } from './glsl.js';
import { G } from './game.js';
const TILE = deg(154.5), PORT = deg(342.3), SEG = deg(40), SHOE = angle(1), TR = R + FACE + .012;
const K = { fast: deg(30), slow: deg(17), burn: .62, cool: .045, melt: 5, fling: [20.5, 8], press: 1.6, spill: 3.5, wild: .9, feed: .55 };
const glowM = (c, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), ...o });

// ---- 裂砖 ----
class Tile extends Fault {
  constructor(E) {
    const x = axes(TILE); super({ E, label: '左后裂砖', x3: x, pos: x.at(TR - .04, .02), off: x.t.clone().multiplyScalar(-.62).addScaledVector(x.n, .42).add(V(0, .30, 0)), size: .24, heat: E.th || 0, melt: 0, w: 1.6, fix: 9,
      steps: [{ k: GR, m: 'pull', d: 82, way: Math.PI / 2, h: '夹住裂砖，往外拖' }, { k: GR, m: 'fit', want: 'tile', h: '把新砖拖进空位' }, { k: IW, m: 'turn', n: 2.4, h: '顺时针画圈，压紧' }] });
  }
  get s() { return this.sp ? { k: LN, m: 'paint', v: .95, h: '来回涂，喷凉', hot: 1 } : this.steps[this.st]; }
  need() { return this.st ? this.steps[this.st].k : this.heat > .62 || this.melt > 0 ? [LN, GR] : [GR, LN]; }
  use(k) { const on = this.st === 0 && k === LN; if (on !== !!this.sp) { this.sp = on; this.p = 0; this.coat = null; } }
  get safe() { return this.st > 1 || this.done; }
  hole() { return this.st === 2 ? this.x3.at(TR - .02, .475) : this.pos.clone(); } a() { return this.st === 2 ? this.hole() : super.a(); }
  part() { return this.E.bolt; } look() { return near(TILE, 1.18, .80, .10); }
  put(p) { const m = this.E.slab, b = this.E.bad; if (this.st === 0) { b.visible = true; p ? b.position.copy(p) : b.position.set(0, 0, 0).add(this.pos); } else { b.visible = false; if (this.st === 1) { m.visible = !!p; if (p) m.position.copy(p); } } }
  next(q) {
    if (this.sp) { this.sp = false; this.coat = null; this.heat = -.45; this.melt = 0; this.p = this.tw = 0; this.touched = 0; A.toolDone && A.toolDone(3, 3); G.fx.steam(this.pos, 12, { s1: .6 }); G.note('凉了', this.pos, 3); G.free(); return; }
    super.next(q);
  }
  left(i) { const E = this.E; if (i === 0) { E.bad.visible = false; this.melt = 0; this.heat = Math.min(this.heat, .4); A.clang(.7); G.fx.spark(this.pos, 14, 2.6); } else if (i === 1) { E.slab.visible = true; E.slab.position.copy(this.pos); this.heat = 0; this.melt = 0; A.clang(1); } }
  gone() { A.clang(1); G.hud.buzz([30, 20, 40]); }
  // 热斑正压在上面
  scorch(dt) { if (this.safe) return; const was = this.heat; this.heat += K.burn * dt * (this.st === 1 ? 1.5 : 1) * (this.heat < 0 ? .75 : 1) * (G.hard ? 1.12 : 1); if (this.E.demo) this.heat = Math.min(.8, this.heat); if (Math.random() < dt * 22) G.fx.spark(this.pos, 3, 2.4, [7, 3, 1]); if (was < 1 && this.heat >= 1 && !(this.melt > 0)) { this.melt = K.melt; A.alarm(); G.hud.buzz([40, 30, 40]); this.E.yell('砖要烧穿了，快喷凉！', 'panic', () => !(this.melt > 0)); } }
  upd(dt) {
    super.upd(dt); if (this.done || this.safe) return; if (!(this.melt > 0)) this.heat += this.heat > 0 ? -K.cool * dt : K.cool * .5 * dt; this.haste = this.melt > 0 ? 5 : 1 + Math.max(0, this.heat);
    if (this.melt > 0) { const t = this.melt -= dt * (G.held === this && this.sp ? .25 : 1); if (Math.random() < dt * 14) G.fx.smoke(this.pos, 1, .06, { vy: 1 }); if (t <= 0) G.lose('tile'); }
  }
  hint() { return this.sp || this.st === 0 && G.hud.tool === LN ? [LN, '来回涂，喷凉'] : this.st === 0 && [].concat(this.need())[0] === LN ? [LN, '先喷凉'] : [this.s.k, this.s.h]; }
}
// ---- 排热口的卡箍 ----
class Clamp extends Fault {
  constructor(E) { super({ E, label: '排热口锁着', pos: E.boltP.clone(), size: .15, w: 1, steps: [{ k: IW, m: 'turn', n: 2.6, dir: -1, h: '逆时针画圈，拧松' }] }); }
  part() { return this.E.nut; } look() { return { ...near(PORT, 1.25, .82, .42), at: polar(PORT, 4.0, .46) }; }
  on() { this.E.band.scale.setScalar(1 + .10 * this.p); } gone() { A.clang(.9); }
}
const near = (a, w, h, y) => ({ at: polar(a, 3.60, y), w, h, n: V(-Math.cos(a) * .78, .66, Math.sin(a) * .78) });

export class Ep2 extends Ep {
  constructor(G) {
    super(G, 2); const s = this.s; this.all = 3; this.th = 0; s.plan([{ id: LOT.SOUTH, name: '街口', v: 1, old: 1 }, { id: LOT.EAST2, name: '后街', v: 1, old: 1 }, { id: LOT.SOUTH2, name: '医院', v: 1, old: 1 }, { id: LOT.WEST2, name: '河西' }, { id: LOT.WEST, name: '城西' }, { id: LOT.EAST, name: '城东' }, { id: LOT.NORTH, name: '江北' }]);
    s.feed = K.feed; s.spot = { a: deg(186), cm: 2.2, w: .30, hot: 1 }; s.peek = S => this.peek(S); this.press = 0; this.v = K.fast; this.passed = 0; this.grace = 0; this.open = 0; this.jet = 0; this.demo = 1; this.where = { TILE, SHOE, PORT, SEG }; this.build();
    this.film = track([[0, V(0, 6.2, 12.6), V(0, .1, -.2)], [1.3, V(-2.6, 4.6, 10.4), V(3.8, 3.2, .2)], [2.6, V(-2.4, 5.6, 6.2), V(2.6, 4.0, -8)], [4.2, V(-1.0, 6.4, -5), V(-3, -3.5, -40)], [6.4, V(-1.5, 5.6, -13.5), V(-5, -10, -58)]]); this.filmT = 6.2;
    this.end = [{ text: '江那边也亮了。', mood: 'joy' }];
  }
  *flow() {
    const G = this.G, s = this.s, p = s.spot, H = G.hud; this.goal = '看热斑往哪跑';
    if (this.first('open')) {
      H.call([{text:'那团白光刚绕过去，江对岸就黑了！',mood:'alert'}],()=>{});
      yield .15;
    }
    this.goal = '换掉裂砖';
    yield () => wrap(p.a - TILE) < .16; this.tile = this.add(new Tile(this)); A.arc(1); G.fx.spark(this.tile.pos, 30, 3.4, [7, 3, 1]); G.kickCam = 1; if (this.first('one')) this.yell('砖裂了，快换掉！', 'alert', () => this.tile.st > 0);
    yield () => wrap(p.a - SHOE) < .22; this.shoe = this.add(new Shoe(1, { cm: 4.6, g: .22, keep: 4.4, label: '右后磁靴歪了' })); this.goal = '换砖，扶正磁靴'; if (this.first('two')) this.yell('热斑太快会撞墙！', 'alert', () => this.shoe.done);
    yield () => wrap(p.a - SHOE) < -.45; this.demo = 0; const both = () => { this.done = this.tile.done + this.shoe.done; return this.done > 1; }, free = () => !H.grip.touch && !H.grip.t && G.ct >= 1;
    // 头一回：砖换好了，手空着，热斑正要到歪磁靴，才停下来教稳环；等它过去，再教送电
    if (!this.hard && !this.told('tight')) { yield () => both() || s.tight || this.tile.done && free() && this.ahead(SHOE) < deg(64) && this.ahead(SHOE) > deg(12); if (!both()) { const lap = this.passed; yield* this.teach('tight', true, '点「稳环」，热斑慢点过，撞不到墙'); this.grace = lap + 1; } } // 刚教完的这一趟撞不到墙，手快切回送电也不罚
    if (!this.hard && !this.told('cool')) { yield () => both() || !s.tight || this.ahead(SHOE) > TAU - 2 && this.ahead(SHOE) < TAU - .42 && (free() || s.heat > .55); if (!both() && s.tight) yield* this.teach('cool', false, '热斑过去了，点「送电」，线圈才会凉'); }
    yield both; yield .4;
    this.goal = '拧松排热口'; this.calm = this.t; const c = this.add(new Clamp(this)); if (this.first('three')) this.yell('把热斑放出去，先拧松排热口。', 'calm', () => c.done);
    yield () => c.done; this.done = 3; this.loose = 1; this.goal = '等热斑进白线'; if (this.first('four')) this.yell('先稳环憋气，热斑进了白线再送电！', 'alert', () => this.jet > 0);
    yield () => !s.spot; yield 1.0; G.win();
  }
  speed(k = this.s.tk) { return lerp(K.fast, K.slow, k) * (this.hard ? 1.12 : 1) * (this.loose ? lerp(1.5, this.ahead(PORT) > SEG ? 1.9 : 1.15, k) : this.calm ? 1.2 : 1); }
  // 卡箍松了以后，热斑离白线还远就先跑一段，不让人憋满了气干等
  get run() { const k = this.s.tk; return this.loose && !this.go && this.ahead(PORT) > deg(118) ? lerp(deg(150), deg(110), k) : this.speed(k); }
  fling(k) { const f = this.shoe; return f && !f.done ? f.sk * lerp(...K.fling, k) : 0; }
  get base() { return 2.2 + (this.calm ? Math.max(0, this.t - this.calm - 11) * K.wild : 0) + (this.spilt || 0); }
  // 五秒里热斑要是经过歪磁靴，虚线就画它会被甩到哪；不经过，就画它跑到哪
  peek(S) { const p = this.s.spot, k = this.s.tight ? 1 : 0; if (!p) return; const v = this.speed(k) * 5, d = (p.a - SHOE) % TAU, m = (d + TAU) % TAU, on = this.shoe && !this.shoe.done && (m < v || m > TAU - .25); S.spot = on ? { a: SHOE, cm: this.base + this.fling(k), w: .30 } : { a: p.a - v, cm: this.base, w: .30 }; }
  ahead(a) { const p = this.s.spot; return p ? ((p.a - a) % TAU + TAU) % TAU : 9; } // 热斑还有多远才到 a
  step(dt) {
    const s = this.s, p = s.spot; if (this.jet > 0) this.jet -= dt; const op = this.go || this.lk ? 1 : 0; this.open = damp(this.open, op, op ? 14 : 9, dt); s.feed = s.spot ? this.lk ? .16 : K.feed : 2.6; if (!p) return;
    this.v = damp(this.v, this.run, 7, dt); p.a -= this.v * dt; if (this.shoe && this.ahead(SHOE) > Math.PI && this.ahead(SHOE) < TAU - .7 && !this.by) { this.by = 1; this.passed++; } else if (this.ahead(SHOE) < Math.PI) this.by = 0; const d = wrap(p.a - TILE); if (Math.abs(d) < .28) { if (this.tile) this.tile.scorch(dt); else this.th = Math.min(.3, (this.th || 0) + dt * .5); }
    const x = wrap(p.a - SHOE); let to = this.base + (this.demo ? .62 : 1) * this.fling(s.tk) * Math.exp(-x * x / .09); if (this.demo) to = Math.min(to, 11); else if (!this.hard && (!this.told('tight') && this.passed < 3 || this.passed < this.grace)) to = Math.min(to, 16 - (this.shoe && s.bump(1) ? s.bump(1).cm : 0)); p.cm = s.safe > .2 ? damp(p.cm, 1, 9, dt) : damp(p.cm, to, 9, dt);
    if (Math.random() < dt * 16) G.fx.spark(polar(p.a, R + .1, .1), 2, 1.8, [6, 4, 2]);
    if (this.loose) { if (s.tight) this.press = Math.min(1, this.press + dt / K.press); if (this.go && this.ahead(PORT) > TAU - .5) this.eject(); }
  }
  // 换档的那一下：盖子靠线圈压着，一送电就开
  flip(on) {
    if (!this.loose || !this.s.spot) return; if (on) { this.leak(0); this.go = 0; return; } const d = this.ahead(PORT), full = this.press > .94; this.tries = (this.tries || 0) + 1;
    if (!full) { if (this.press > .3) G.note('气没憋够', this.boltP, 1); this.press = 0; return; } this.press = 0; if (d < SEG) { this.go = 1; A.nz(.5, 900, .7, .5, 2600); return; }
    this.leak(1); this.spilt = (this.spilt || 0) + K.spill; G.note(d < Math.PI ? '开早了' : '晚了一步', this.boltP, 1); this.yell('光漏出去了！先稳环，把盖子合上。', 'alert', () => !this.lk);
  }
  leak(on) { if (on && !this.lk) { this.lk = this.s.open('port', 2.5, 1.35, 0); this.lk.a = PORT; A.nz(.7, 2600, .7, .5, 700); } else if (!on && this.lk) { this.lk.off = 0; this.lk = null; } }
  eject() { const s = this.s; this.go = 1; s.spot = null; this.jet = 4.4; this.goal = '亮起来了'; G.kickCam = 3; G.hud.buzz([60, 30, 120]); A.burst(); A.nz(2.4, 1500, .5, .8, 260); G.fx.spark(polar(PORT, 4.2, .7), 60, 6, [7, 5, 3]); G.fx.pop(polar(PORT, 4.2, .7), 3, [5, 4, 2.6]); }
  onGraze() { if (this.shoe && !this.shoe.done && Math.abs(wrap(this.s.at - SHOE)) < .5) this.bub2 = 1; }
  why(w) { return { tile: '裂砖烧穿了，光漏了出去' }[w]; } reading(w) { return { coil: '稳环太久，线圈会烧断；热斑过去就送电。', wall: this.shoe && !this.shoe.done ? '热斑快到歪磁靴时，先稳环。' : '热斑进了白线再送电，别开早。', tile: '热斑到裂砖就送电，让它快点过。' }[w]; }
  adv() { const s = this.s, p = s.spot; if (!p || s.heat > .9) return null; if (!s.tight && this.shoe && !this.shoe.done && this.shoe.sk > .3 && this.ahead(SHOE) < deg(26) && s.hits) return { t: '快碰墙', want: 1 }; return this.loose && s.tight ? { t: '', want: 0 } : null; }
  // ---- 画 ----
  tag(p, v, t, on) { const g = p.g, s = G.scr(v); g.font = '900 14px "Noto Sans SC",sans-serif'; const w = g.measureText(t).width; g.globalAlpha = on ? 1 : .55; g.fillStyle = on ? '#fff1c9' : 'rgba(10,18,24,.86)'; g.beginPath(); g.roundRect(s.x - w / 2 - 8, s.y - 13, w + 16, 25, 5); g.fill(); g.fillStyle = on ? '#1a1206' : '#e6ddc2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, s.x, s.y + 1); g.textBaseline = 'alphabetic'; g.globalAlpha = 1; }
  draw(p) {
    const s = this.s; if (G.hard || !s.spot) return; const T = this.tile, H = this.shoe, wide = !G.cur, a = T && !T.safe ? this.ahead(TILE) : 9, b = H && !H.done ? this.ahead(SHOE) : 9;
    if (wide && G.ct >= .7) { if (a < 9) this.tag(p, polar(TILE, 4.0, 1.52), '热斑要快过', a < b); if (b < 9) this.tag(p, polar(SHOE, 4.0, 1.52), '热斑要慢过', b < a); }
    if (T && T.melt > 0) { const q = G.scr(T.pos), k = T.melt / K.melt; p.arc(q.x, q.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * k); p.ink(6, '#ff5a3a'); }
    if (this.loose && !this.go && G.ct >= .7) { const q = G.scr(polar(PORT, 4.45, .78)), r = 22; p.arc(q.x, q.y, r); p.ink(3, '#ece8d6', .4); p.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * this.press); p.ink(6, this.press > .94 ? '#8dffcf' : '#ffcf6b'); if (wide) this.tag(p, polar(PORT, 4.45, .30), this.press > .94 ? '气满了' : this.lk ? '漏光了' : '气不够', this.press > .94); }
  }
  miniOver(g, ui) {
    const s = this.s, p = s.spot, X = 33, Y = 33, P = (a, r) => [X + Math.cos(a) * r, Y - Math.sin(a) * r], T = this.tile;
    if (T && !T.safe) { g.beginPath(); g.arc(X, Y, 28.5, -TILE - .16, -TILE + .16); g.strokeStyle = T.heat > .62 || T.melt > 0 ? '#ff5a3a' : '#f3ead2'; g.lineWidth = 5; g.stroke(); g.beginPath(); for (let i = 0; i < 4; i++) g[i ? 'lineTo' : 'moveTo'](...P(TILE + (i - 1.5) * .07, 28.5 + (i % 2 ? 2 : -2))); g.strokeStyle = '#1a0f08'; g.lineWidth = 1.4; g.stroke(); }
    if (this.loose || this.calm) { for (let i = 0; i < 6; i++) { const a = PORT + SEG * (i + .5) / 6; g.beginPath(); g.moveTo(...P(a, 26)); g.lineTo(...P(a, 31)); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke(); } g.beginPath(); g.arc(...P(PORT, 28.5), 3.6, 0, TAU); g.fillStyle = this.open > .5 ? '#8dffcf' : '#0b1218'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    if (p) this.dot = () => { const r = ui.rr(s.out(p.a)); g.beginPath(); for (let i = -6; i <= 6; i++) { const a = p.a + i * .05; g[i > -6 ? 'lineTo' : 'moveTo'](...P(a, ui.rr(s.out(a)))); } g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); const a = p.a - .52, q = P(a, r), d = a - Math.PI / 2; g.save(); g.translate(...q); g.rotate(-d); g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -4.4); g.lineTo(-3, 4.4); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore(); }; else this.dot = null;
  }
  miniTop() { this.dot && this.dot(); }
  // ---- 模型 ----
  build() {
    const K_ = G.body.K, add = (g, m, o = this.root) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); o.add(q); return q; }, set = (x, r, y) => { const m = new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n); m.setPosition(x.at(r, y)); return m; };
    // 砖：后面是空槽，前面一块白瓷护板，顶上一只压板和螺栓
    const X = axes(TILE), face = (m, r, y) => { m.applyMatrix4(set(X, r, y)); return m; }; face(add(mg([chip(.92, .90, .05, .01), at(chip(.92, .05, .16, .01), 0, -.44, .06)]), K_.iron), TR + .02, .02); const pipes = [-.24, 0, .24].map(y => at(cyl(.035, .78, 12), 0, y, .035, 0, 0, TAU / 4)); face(add(mg(pipes), K_.lead), TR + .01, .02);
    const slab = () => { const g = new THREE.Group(), cells = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cells.push(at(chip(.248, .232, .055, .012), (i - 1) * .256, (j - 1) * .240, .02)); g.add(new THREE.Mesh(mg([chip(.78, .73, .035, .01).translate(0, 0, -.02)]), K_.steel), new THREE.Mesh(mg(cells), K_.white)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X.t.clone().negate(), V(0, 1, 0), X.n)); return g; };
    const pos = X.at(TR - .04, .02); this.bad = slab(); this.bad.position.copy(pos); this.slab = slab(); this.slab.visible = false; this.root.add(this.bad, this.slab); this.iconTile = this.slab;
    // 裂纹：黑缝里透着亮，压上热斑就烧白
    this.crackM = glowM([.02, .01, .01]); const L = [[[-.34, .30], [-.20, .16], [-.05, .20], [.06, .02], [.22, -.02], [.34, -.20]], [[-.05, .20], [.02, .36]], [[.06, .02], [-.08, -.18], [-.02, -.35]], [[-.20, .16], [-.36, .02]]]; const ck = L.map(q => tube(q.map(([x, y]) => [x, y, .052]), .011, 20, 5)); this.bad.add(new THREE.Mesh(mg(ck), this.crackM)); this.heatM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0 }); const hz = new THREE.Mesh(new THREE.PlaneGeometry(.80, .75), this.heatM); hz.position.z = .062; this.bad.add(hz);
    this.frostM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: new THREE.Color(.75, .92, 1.05), opacity: 0 }); const fz = new THREE.Mesh(new THREE.PlaneGeometry(.80, .75), this.frostM); fz.position.z = .060; this.bad.add(fz);
    face(add(mg([chip(.40, .07, .16, .012), at(chip(.40, .16, .03, .008), 0, -.09, .085)]), K_.iron), TR - .05, .455); this.bolt = add(mg([at(new THREE.CylinderGeometry(.062, .066, .05, 6), 0, 0, 0, TAU / 4), at(cyl(.085, .016, 20), 0, 0, -.026, TAU / 4)]), K_.bright); face(this.bolt, TR - .15, .475); this.bolt.matrix.decompose(this.bolt.position, this.bolt.quaternion, this.bolt.scale);
    // 排热口：外墙顶上一只铸铁壳，斜盖朝着环，一道卡箍，粗管往外走，顶上冒汽
    const Y = axes(PORT), box = new THREE.Group(); box.applyMatrix4(set(Y, 4.42, .50)); this.root.add(box); const M = (g, m, o = box) => { const q = new THREE.Mesh(g, m); o.add(q); return q; };
    M(mg([chip(.96, .40, .50, .03).translate(0, .16, -.10), chip(1.10, .06, .62, .015).translate(0, .0, -.06), ...[-.46, .46].map(x => chip(.08, .30, .56, .012).translate(x, .14, -.07))]), K_.iron); M(mg([-.42, -.14, .14, .42].map(x => at(cyl(.028, .03, 6), x, .045, .22))), K_.bright);
    const throat = new THREE.Group(); throat.position.set(0, .30, .10); throat.rotation.x = -.62; box.add(throat); M(at(lathe([[.24, -.05], [.33, -.05], [.33, .10], [.29, .10], [.27, .08], [.24, .08]].reverse(), 40), 0, 0, 0, TAU / 4), K_.steel, throat); this.mouthM = glowM([.01, .012, .016]); M(at(cyl(.25, .01, 36), 0, 0, -.02, TAU / 4), this.mouthM, throat);
    const lid = this.lid = new THREE.Group(); lid.position.set(0, .30, .10); throat.add(lid); M(mg([at(lathe([[0, .02], [.27, .02], [.31, .05], [.31, .09], [.20, .13], [0, .15]].reverse(), 40), 0, -.30, -.02, TAU / 4), chip(.12, .10, .08, .01).translate(0, .02, 0)]), K_.steel, lid); M(mg([0, 1, 2].map(i => at(chip(.30, .035, .02, .005), 0, -.30, .125, 0, 0, i * TAU / 6))), K_.amber, lid);
    const band = this.band = new THREE.Group(); throat.add(band); M(at(new THREE.TorusGeometry(.335, .030, 8, 48), 0, 0, .10), K_.lead, band); M(mg([chip(.09, .12, .09, .012).translate(-.05, -.36, .10), chip(.09, .12, .09, .012).translate(.07, -.36, .10)]), K_.iron, band); this.nut = M(mg([at(new THREE.CylinderGeometry(.052, .056, .06, 6), 0, 0, 0, TAU / 4)]), K_.bright, band); this.nut.position.set(.01, -.37, .19);
    const duct = add(tube([[4.72, .62, 0], [5.4, .66, 0], [6.4, .60, 0], [7.6, .62, 0], [8.3, 1.2, 0], [8.4, 2.6, 0], [8.4, 4.6, 0]], .20, 60, 18), K_.pipe); duct.rotation.y = PORT; const cowl = add(at(lathe([[.20, -.3], [.30, 0], [.42, .16], [.42, .22], [.34, .20], [.22, 0], [.16, -.3]].reverse(), 32), 8.4, 4.7, 0), K_.steel); cowl.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(PORT)); this.vent = polar(PORT, 8.4, 4.9); const fl = add(mg([5.1, 6.1, 7.1].map(r => at(cyl(.25, .07, 24), r, .64, 0, 0, 0, TAU / 4))), K_.iron); fl.rotation.y = PORT;
    this.root.updateMatrixWorld(true); this.boltP = this.nut.getWorldPosition(V()); this.mouth = throat.getWorldPosition(V()); this.out = axes(PORT).n.clone().multiplyScalar(.6).add(V(0, .85, 0)).normalize();
    // 白刻痕：排热口前面四十度，刻在墙顶上。热斑进来，一格一格点亮
    this.ticks = []; for (let i = 0; i < 13; i++) { const a = PORT + .06 + (SEG - .06) * i / 12, m = add(chip(i % 3 ? .10 : .17, .014, .045, .004), glowM([.8, .8, .76])); m.position.copy(polar(a, R + 1.0, .515)); m.rotation.y = a; m.userData.a = a; this.ticks.push(m); }
  }
  frame(dt) {
    const s = this.s, p = s.spot, T = this.tile, h = T ? T.heat : 0, on = p && Math.abs(wrap(p.a - TILE)) < .30 ? 1 : 0, t = U.uT.value, hot = clamp(Math.max(h, 0)), m = T && T.melt > 0 ? .7 + .3 * Math.sin(t * 18) : 0; this.flare = damp(this.flare || 0, on, 8, dt);
    this.crackM.color.setRGB(.02 + hot * hot * 3.2 + this.flare * 4 + m * 3, .01 + hot * hot * .55 + this.flare * 2.2 + m * .7, .01 + hot * .05 + this.flare * .9); this.heatM.color.setRGB(hot * hot * .55 + m * .9, hot * hot * .08 + m * .13, .01 * hot); this.frostM.opacity = h < 0 ? .5 * clamp(-h * 3) : 0;
    this.lid.rotation.x = -1.9 * this.open; this.band.visible = true; if (this.loose) this.band.position.z = damp(this.band.position.z, -.06, 6, dt); const j = this.jet > 0 ? clamp(this.jet) : 0, l = this.lk ? .5 : 0; this.mouthM.color.setRGB(.01 + l * .6 + j * 5, .012 + l * 1.2 + j * 4.4, .016 + l * 2.4 + j * 3.6);
    const seg = this.loose && p ? this.ahead(PORT) : 9; for (const q of this.ticks) { const lit = this.loose ? seg < SEG && this.ahead(q.userData.a) > TAU - SEG ? 1 : .32 : this.calm ? .3 : .16; q.material.color.setRGB(.9 * (.4 + lit * 2.6), .9 * (.4 + lit * 2.6), .85 * (.4 + lit * 2.4)); }
    if (G.paused) return; const J = this.mouth, d = this.out; if (this.lk && Math.random() < dt * 40) G.fx.add({ ty: 1, x: J.x, y: J.y, z: J.z, vx: d.x * 3, vy: d.y * 3, vz: d.z * 3, s0: .22, s1: .06, life: .4, c: [.5, 1.3, 3], a: .8 });
    if (this.loose && s.tight && Math.random() < dt * 12 * this.press) G.fx.steam(J, 1, { vx: d.x, vy: d.y * 1.2, vz: d.z, s0: .05, s1: .25, a: .22 });
    if (this.jet > 0) { // 口子里一股白气，管子顶上再冲出一大团
      const w = clamp(this.jet / 1.2), hot = clamp((this.jet - 3.3) / .7); for (let i = 0; i < 3; i++) { const v = 3 + Math.random() * 5; G.fx.add({ x: J.x, y: J.y, z: J.z, vx: d.x * v * .5 + (Math.random() - .5) * .9, vy: v * .8, vz: d.z * v * .5 + (Math.random() - .5) * .9, s0: .14, s1: 1.0, life: .9, dr: 1.6, c: [.62 + hot * 3, .70 + hot * 2.2, .76 + hot * 1.2], a: .34 * w }); }
      if (this.jet < 3.8) for (let i = 0; i < 3; i++) { const q = this.vent, v = 2.6 + Math.random() * 4.2; G.fx.add({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - .5) * 1.5 - .5, vy: v, vz: (Math.random() - .5) * 1.5, s0: .35, s1: 2.9, life: 2.2, dr: .9, c: [.78, .80, .82], a: .42 * w }); }
    }
  }
  after(t, dt) { this.jet -= dt; const s = this.s; s.feed = 2.6; }
}

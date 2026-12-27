// 规则：镜头、咬住、换边、油雾、每帧推进。点按规则在 hud.js，它要问的事在下面的 host；数值在 engine-sim.js，故障在 faults.js，流程在 mission.js，咬住的细节在 engine-bite.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from './kit.js';
import { why } from './hud.js';
import { N, U, P } from './engine.js';
import { A } from './engine-audio.js';
import { LN, XR, PU } from './gear.js';
import { Sim, START, TOP, WARN, TUNE, blank, side } from './engine-sim.js';
import { grip, close, size, buzz, flat, cr, PUMP } from './engine-bite.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit, HALT } from './chain.js';
import { open, make, worse, CRY } from './mission.js';
import { OILER } from './engine-parts.js';
export { P };
const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), FACE = V(.08, .07, 1), UP = V(0, 1, 0), SHOTS = 2, HEAL = [0, 40, 120, 240, 400];
export const ALT = START;
const anchor = k => { const p = P(k, 0, 2.75, .9); return { hole: () => p.clone(), a: () => p, done: false }; }, MIST = [[5.5, 7.4].map(anchor), [1.6, 3.5].map(anchor)]; // 油雾从哪冒：左半边两团，右半边两团

export const G = {
  state: 'title', now: 0, faults: [], view: 'title', ct: 1, az: 0, el: 0, rps: 1.1, sim: new Sim(false), env: blank(), dawn: 0, flash: 0, vib: 0, vibT: 0, shake: 0, gearsIn: true, tweens: [], beads: [], hard: false, w: 1, h: 1, stepN: 0, slow: 1, spray: 0, sayT: 9, count: {}, at: {}, cap: 1,
  vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, got: null, tip: null, fl: 1, bk: null, endT: 0, ox: 0, oy: 0, near: 0, rv: null, calm: false, fire: false, whirl: 0, kick: 0, mo: 0, sput: -1, ridge: 0, rush: 0, ep: null, // ep 这一场的规则和状态，见 engine-ep.js。cur 镜头正对着的那处；held 手上正在动的那处；got 抓钳上夹着的新零件；vp 换算以后的虚拟指针；fl 工具飞过去的进度；bk 弹开；whirl 套筒转了多少；kick 敲那一下往后顿；sput 来电时一闪一灭的那个缸
  get tool() { return this.hud.tool; }, get alt() { return this.sim.alt; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get dark() { return !!this.rv; }, // 手指比鼠标粗，判定放宽一点
  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头 ----
  // 把一圈点整个摆进屏幕上的一块地方 B。朝向不变，只算离多远、at 该落在屏幕哪一点（sx, sy）
  place(pts, at, n, up, B) {
    const z = n.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x), K = this.h / 2 / TN, L = pts.map(p => { const q = p.clone().sub(at); return [q.dot(x), q.dot(y), q.dot(z)]; }), W = B.r - B.l, H = B.b - B.t; let d = 8, l, r, t, b;
    for (let i = 0; i < 9; i++) { l = t = 1e9; r = b = -1e9; for (const [a, c, e] of L) { const k = K / Math.max(.4, d - e); l = Math.min(l, a * k); r = Math.max(r, a * k); t = Math.min(t, -c * k); b = Math.max(b, -c * k); } if (i < 8) d *= Math.max((r - l) / W, (b - t) / H); }
    return { pos: at.clone().addScaledVector(z, d), q: this.face(at, z, up), d, at, n: z, up, sx: (B.l + B.r - l - r) / 2, sy: (B.t + B.b - t - b) / 2 };
  },
  face(at, n, up) { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at.clone().add(n), at, up)); },
  // 各个视角要看全的东西。摆进仪表和工具栏让出来的空处；每种屏幕只算一次，镜头才不会晃
  frame(v) {
    const B = v === 'title' ? this.ui.stage() : this.ui.free(), k = [v, this.w, this.h, B.l, B.t, B.r, B.b].map(q => typeof q === 'number' ? Math.round(q) : q).join(), C = this.frames ||= {}; if (C[k]) return C[k]; let L, at, n = V(0, .14, 1);
    if (v === 'title' || v === 'all') { L = []; for (let i = 0; i < 24; i++) L.push(V(Math.cos(i * TAU / 24) * 4.25, Math.sin(i * TAU / 24) * (v === 'all' && i > 12 ? 4.6 : 4.25), .4)); at = V(0, 0, 0); n = v === 'title' ? V(-.14, -.10, 1) : FACE.clone(); }
    else if (v === 'front') { at = V(0, -.4, .6); n = V(0, 0, 1); L = [V(-1.3, 0, .6), V(1.3, 0, .6), V(0, .45, .6), V(0, -1.6, .6)]; } // 拿探针照前盖：要找的那一条放高一点，手指在下面
    else { at = V(0, 0, .3); n = V(.12, .12, 1); L = [V(-1.75, 0, .7), V(1.75, 0, .7), V(0, 1.7, .7), V(0, -1.7, .7)]; }
    return C[k] = this.place(L, at, n, UP, B);
  },
  target(v) {
    if (v === 'crank') return this.place([cr(-1.1, -.5, .27), cr(1.1, -.5, .27), cr(0, .32, .27), cr(0, -1.3, .27)], cr(0, -.5, .2), V(0, 0, 1), this.calm ? UP : cr(0, 1, 0), this.ui.free());
    if (v === 'rods') { const x = this.scan && this.scan.x; if (x && x.shot) this.rs = x.shot(); const s = this.rs; if (s) return { pos: s.at.clone().add(V(0, 0, s.d)), q: this.face(s.at, V(0, 0, 1), UP), d: s.d, sx: s.sx, sy: s.sy }; v = 'all'; }
    const F = this.frame(v), n = F.n.clone(), m = v === 'all' ? 1 : .5, p = this.hud.p, t = this.now; if (v === 'title') { n.x += Math.sin(t * .13) * .10; n.y += Math.sin(t * .19) * .03; } else if (v !== 'front') { const st = this.hud.touch || !p.seen; n.applyAxisAngle(UP, this.az * m + (st ? 0 : (p.x / this.w - .5) * -.10)); n.applyAxisAngle(V(1, 0, 0), this.el * m + (st ? 0 : (p.y / this.h - .5) * .07)); }
    n.normalize(); return { ...F, pos: F.at.clone().addScaledVector(n, F.d), q: this.face(F.at, n, F.up) };
  },
  mark() { this.from = { pos: this.cam.position.clone(), q: this.quat ? this.quat.clone() : this.cam.quaternion.clone(), ox: this.ox, oy: this.oy }; this.ct = 0; }, // 镜头从现在的位置出发
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.mark(); this.view = v; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play' && dur > .4) A.whoosh(); },
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam, tx = this.w / 2 - t.sx, ty = this.h / 2 - t.sy; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); const k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct), a = this.from; c.position.lerpVectors(a.pos, t.pos, k); c.quaternion.slerpQuaternions(a.q, t.q, k); this.ox = lerp(a.ox, tx, k); this.oy = lerp(a.oy, ty, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); this.ox = tx; this.oy = ty; } this.quat = c.quaternion.clone();
    // 飞机在晃，往吹着的那边侧着；咬住以后镜头跟稳零件，只留一点点
    this.near = damp(this.near, f ? 1 : 0, 9, dt); const z = this.still = damp(this.still ?? 1, f || this.view === 'rods' || this.view === 'front' ? .10 : 1, 8, dt), play = this.state === 'play'; this.lean = damp(this.lean || 0, play && this.gearsIn ? this.sim.side ? -1 : 1 : 0, 2.6, dt);
    const roll = Math.sin(this.now * .43) * .022 + Math.sin(this.now * 1.1) * .008 + this.lean * .060, s = (this.shake * .0016 + this.vibT * .0016) * z; c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .7) * .003 * z, rnd(-s, s), roll * z * (this.view === 'crank' ? .2 : 1)))); this.shake = Math.max(0, this.shake - dt * 14);
    c.aspect = this.w / this.h; c.fov = FOV; c.setViewOffset(this.w, this.h, this.ox, this.oy, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm', who) { this.sayT = 0; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert') { this.say(s, m, 'partner'); }, // say 是小机器人，yell 是开飞机的阿岚
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { this.faults.push(f); f.born && f.born(); return f; },
  all_() { return this.faults.filter(f => !f.done); }, open_() { return this.faults.filter(f => !f.done && !f.quiet && !f.shut); }, // quiet：故意留着的，点得中，不催人修；shut：眼下点不了的
  get scan() { return this.faults.find(f => f.blind && !f.done) || null; }, get close() { return this.view === 'rods' || this.view === 'front'; },
  sink(m) { this.sim.alt = Math.max(0, this.sim.alt - m); this.shake = Math.max(this.shake, 5); buzz(m > 20 ? 45 : 25); },
  rate(q, p, o = {}) {
    const w = o.w || 1, h = +this.hard; this.tally[q]++; this.qs.push([q, w]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); } else if (q < 2) { this.combo = 0; this.sink(TUNE.dip[q]); }
    this.sim.bank += TUNE.fix[q] * TUNE.back[h]; this.score += HEAL[q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); this.score += this.hud.pop(this.pin(p), q, q >= 3 ? this.combo : 0); const z = this.hud.pops.pop(); if (z) this.word(z.s, z.q, p);
  },
  note(s, p, q = 1) { this.word(s, q, p); }, word(s, q, p) { this.words = [{ s: String(s), q, t: 0, at: p && q < 2 && grip.t ? this.pin(p) : null }]; },
  // 蹦出来的字：小一号，放在机器右边的空处，不盖坏处。只有手上做错了（反了、太快）才写在零件旁边
  floats(g) {
    const t = this.now, dt = Math.min(.1, t - (this.wt0 ?? t)); this.wt0 = t; for (const w of this.words = (this.words || []).filter(w => (w.t += dt) < 1.25)) {
      const fs = this.h < 330 ? 18 : 21, z = w.t < .1 ? 1.5 - w.t * 5 : 1, m = this.hud.box.solid[2]; g.save(); g.font = `900 ${fs}px "Noto Sans SC",sans-serif`; const hw = g.measureText(w.s).width / 2 + 8, e = this.cur ? this.w * .68 : this.scr(V(4.6, 0, 0)).x + hw, x = clamp(w.at ? w.at.x : e, hw, this.w - hw - 4), y = (w.at ? w.at.y - 40 : Math.max(this.h * .3, this.cur ? 0 : m.b + fs + 6)) - w.t * 9;
      g.globalAlpha = w.t > .85 ? clamp(1 - (w.t - .85) / .4) : 1; g.translate(x, y); g.scale(z, z); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,16,15,.9)'; g.strokeText(w.s, 0, 0); g.fillStyle = ['#ff8a70', '#f2a98c', '#d8ece4', '#ffd98a', '#ffd35c'][w.q] || '#fff'; g.fillText(w.s, 0, 0); g.restore();
    }
  }, pin(p) { const s = this.scr(p), f = this.cur; return f && this.ct >= 1 ? { x: s.x - Math.max(22, size(f) * s.k * 1.2 + 7) - 64, y: s.y + 68 } : { x: s.x, y: s.y }; }, // 字钉在屏幕上蹦出来的地方，镜头转去下一处也不跟着跑；咬着的时候放在零件左边，上面是提示牌，右边是工具
  strike() { this.flash = 1; this.sky.u.bx.value = rnd(-.9, .9); A.thunder(); this.shake = 14; },
  bin(m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }, // 用完的零件连显存一起还掉
  works(k) { if (this.ep && this.ep.works) return this.gearsIn && this.ep.works(k); const c = this.e.cyls[k]; return this.gearsIn && !c.out && c.stuck == null && !(k === this.sput && Math.sin(this.now * 5.2) > -.2); },
  flow() { if (!(this.count.Flood > 2) && this.open_().length < this.cap && !this.hush) { if (make('Flood') && this.sayT > 2) this.yell(CRY.Flood, 'panic'); } }, // 漏的油流到底下
  spread(k) { if (this.open_().length >= this.cap) return; for (const d of [1, 8]) { const n = (k + d) % N; if (side(n) === side(k) && !this.open_().some(f => f.k === n) && make('Fire', [n])) { this.yell('火窜过去了！', 'panic'); return; } } },

  // ---- 停机：前盖和螺栓由小机器人动手 ----
  *lid(on) {
    const e = this.e; if (on) { for (const b of e.bolts) { this.tween(b.position, 'z', b.userData.z + .42, .34, () => { b.visible = false; }); this.tween(b.rotation, 'z', b.rotation.z + 9, .34); A.click(.9); yield .09; } yield .2; A.creak(); this.tween(e, 'open', 1, .8, () => { A.clang(.6); this.shake = 6; }); yield .7; return; }
    A.creak(); this.tween(e, 'open', 0, .55); yield .5; A.clang(.7); for (const b of e.bolts) { b.visible = true; b.position.z = b.userData.z + .4; this.tween(b.position, 'z', b.userData.z, .22); this.tween(b.rotation, 'z', b.rotation.z - 9, .22); A.click(.9); yield .06; }
  },
  stall() { this.gearsIn = false; this.tween(this.e, 'gearOut', 1, 1.1); A.pull(); A.creak(); A.dead(); this.shake = 14; this.mute = 2.4; this.fog.clear(); this.a0 = this.sim.alt; },
  revive() { this.gearsIn = true; this.e.cyls.forEach(c => { c.frost = 0; }); this.sim.T = this.sim.T.map(t => Math.min(t, .45)); this.sim.wind = 0; this.flash = .7; this.shake = 16; this.rps = 1.3; A.alive(); this.deep = this.a0 - this.sim.alt; },

  reset(ep = null) {
    this.proofSeconds=0;this.ep?.dispose?.();
    const e = this.e; this.ep = ep; this.flame.show(false); this.crest.m.visible = false; Object.assign(this, { gauge: null, goal: '', progress: null, failText: '', miniMark: null, mini: null, act: null, noCards: false }); // 界面钩子每场自己填，开局先清空
    this.cancel(); this.faults.forEach(f => f.gone && f.gone()); this.beads.forEach(m => this.bin(m)); this.fx.a.length = 0; this.fog.clear(); this.seams.clear();
    Object.assign(this, { faults: [], tweens: [], beads: [], sim: new Sim(this.hard, ep ? ep.tune : {}), env: blank(), dawn: 0, vib: 0, gearsIn: true, loss: {}, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, wait: null, sayT: 9, low: ep && ep.tune.start || START, warned: 0, shown: 0, bk: null, fl: 1, endT: 0, run: null, count: {}, at: {}, last: null, cap: 1, hush: true, shy: false, rv: null, calm: false, got: null, fire: false, kick: 0, mo: 0, sput: -1, ridge: 0, rush: 0, mute: 0, near: 0, rs: null, deep: 0, words: [] });
    e.open = 0; e.gearOut = 0; e.cyls.forEach(c => { Object.assign(c, { temp: .35, out: 0, stuck: null, shake: 0, frost: 0, burn: 0, soot: 0, wet: 0, fly: 0, keep: 0, dim: 0 }); c.plug.visible = c.wire.visible = true; c.plug.position.set(0, 3.5, .49); c.plug.children[1].material = e.M.ceramic; }); e.bolts.forEach(b => { b.visible = true; b.position.z = b.userData.z; }); this.parts.reset(); this.parts.ring.visible = false; if (ep) ep.start();
  },
  start(hard) { const fresh = this.state !== 'title'; this.hard = !!hard; this.state = 'title'; this.reset(open()); Object.assign(this, { state: 'play', rps: 1.15 }); shots.start(OILER.clone(), SHOTS); this.run = this.ep.run(); if (fresh) { this.view = 'title'; this.ct = 1; } this.ui.play(); this.go('all', 1.5); }, // 镜头从标题的右半边移到正中
  title() { this.state = 'title'; this.reset(); const was = this.view; A.quiet(); if (was === 'title') { this.ct = 1; return; } this.go('title', 1.2); },

  // ---- 咬住：点中一处，镜头推近，工具飞过去；松开之前，手在屏幕哪里动都算数 ----
  aim(f) { if (this.cur === f && !this.endT) return; const all = !this.cur && this.view === 'all'; this.free(); this.mark(); this.cd = all ? .5 : .32; this.far = all; this.cur = f; this.az = this.el = 0; this.view = f.view; if (all) A.whoosh(); },
  bite(f) { begin(f); if (grip.mode === 'turn') grip.ang = .55; this.fl = this.far ? -1.4 : -.3; this.far = false; },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s?.x && s.view != null && !s.done) this.go(s.view); } else if (this.close) this.go('all'); }, // 拿起探针，镜头自己靠近藏着毛病的那一片；换别的工具就退回去
  suck(v) { A.suck(v); }, knock() { this.kick = 1; this.whirl += 1.4; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.sink(12); }, // 标准里头一回不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.endT = 0; }, cancel() { this.free(); this.hud && this.hud.cancel(); },
  drop(t) { this.held = this.weld = null; if (grip.on) grip.broke(t || (grip.mode === 'trace' ? .5 : .25)); }, // 故障自己说“这一下断了”，工具还咬着
  grips(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.g0 != null) { let d = a - this.g0; d -= TAU * Math.round(d / TAU); this.whirl += d; } this.g0 = a; }
    if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null; const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go(this.view); } return; }
    if (f.done) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : f.boss ? .30 : .42; if (f.aid) shots.again(); return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  get offer() { return offer(); }, get aid() { return this.gearsIn && !this.ep?.film && this.e.open < .05 ? shots.aid : null; }, // 前盖开着时没有注油嘴，打不了
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算；正好要用手里这件的优先一点
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of shots.open(this.tool) && this.aid ? [...this.faults, this.aid] : this.faults) { if (f.done || f.blind || f.shut || f.observe || f.view !== this.view) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 20)) continue; d -= fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },
  // 新坏的一处离已经坏的有多远，看全机时的像素
  apart(k, n) { const F = this.frame('all'), q = this.h / 2 / TN / F.d, p = P(k, n === 'Union' ? .72 : 0, { Union: 2.05, Flood: 4.02, Seam: 2.6, Fire: 3.05, Valve: 3.96 }[n] || 3.5, .6); return Math.min(999, ...this.all_().filter(f => f.view === 'all' && !f.blind).map(f => p.distanceTo(f.hole()) * q)); },

  gather() { const e = blank(); e.shake = 0; e.dead = !this.gearsIn; e.calm = this.calm || !!this.rv; for (const f of this.faults) if (!f.done && f.fx) { const d0 = e.d; f.fx(e); f.cost = e.d - d0; } for (const i of [0, 1]) e.m[i] = clamp(e.m[i], .4, 2.2); if (this.ep) this.ep.env(e); return e; },
  gain(f) { return f.boss ? 9 : ((f.cost || .1) + (f.red ? 8 : f.warm ? 6 : 0) + (f.k != null && side(f.k) === this.sim.lee && this.env.m[this.sim.lee] > 1 ? .8 : 0)) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先修；还红着的、冻住的先做完

  step(dt) {
    const H = this.hud, e = this.e, s = this.sim, play = this.state === 'play', talk = H.calling, ice = play && !talk && H.frozen; this.now += dt; const sl = this.slow = ice ? .05 : this.rv || this.calm || this.mo > 0 ? .3 : 1, gd = dt * sl; this.sayT += dt; this.mo = Math.max(0, this.mo - dt); this.fire = lit(); this.mute = Math.max(0, this.mute - dt);
    this.flash *= Math.exp(-dt * 5.5); this.vibT = damp(this.vibT, this.env.shake || 0, 3, dt); for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + (ice ? 0 : dt) / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    let on = 0; for (let k = 0; k < N; k++) on += this.works(k); this.on = on; this.rps = damp(this.rps, this.state === 'win' ? 1.5 : this.gearsIn ? .62 + .58 * on / 9 : .33, this.gearsIn ? 1.6 : .9, gd); this.spin(this.rps * (1 + .16 * this.vibT * Math.sin(this.now * 17)) * TAU * gd); this.camera(dt); this.spray = 0; if (this.rv) this.show_(dt);
    if (!play) { if (this.state === 'win') this.won(dt, gd); this.mist(dt); this.loops(); return; }
    if (this.over) { this.ot += dt; this.shake = Math.max(this.shake, 9 * (1 - this.ot / 2)); this.mist(dt); if (this.ot > 2.6 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (talk || ice) { if (ice && !this.paused) this.ep.thaw(dt); H.step(dt); this.loops(); return; } // 说话的时候、教学还没点的时候，飞机停在原地
    this.time += gd; while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } if (this.state !== 'play') return; // 产出数字就等几秒，产出函数就等到它为真
    for (const f of this.faults.slice()) f.upd(shots.lag(f, gd)); this.faults = this.faults.filter(f => !f.dead); this.ep.thaw(this.ep.stop && !this.cur ? dt : 0); this.ep.step(gd, dt); this.ep.hushed(); this.gauge = this.ep.meter?.() ?? { v: s.alt, bar: s.alt / s.U.start, low: s.alt < this.ep.warn * 1.3, drop: false }; // 针打下去的五秒，坏处都停在原地
    const v = this.env = this.gather(), nr = s.alt < TUNE.low ? TUNE.near[+this.hard] : 1; if (!(s.still > 0) && this.gearsIn) for (const f of this.faults) if (f.cost) this.loss[f.label] = (this.loss[f.label] || 0) + f.cost * TUNE.drain[+this.hard] * nr * gd; if (s.heat > WARN) this.loss.hot = (this.loss.hot || 0) + (s.heat - WARN) * TUNE.red * gd;
    if (this.rush) s.T[s.lee] += this.rush * gd; if (this.shy) s.T[0] = Math.min(s.T[0], .4); s.breed = s.breed && true; s.step(gd, v); shots.step(gd); if (s.ev) this.event(s.ev); this.low = Math.min(this.low, s.alt); this.warm(gd);
    this.grips(dt); this.fogs(dt, gd); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt); if (s.alt <= 0) { this.lose(); return; }
    this.hints(); this.loops();
  },
  hints() {
    const T = this.ui.told, s = this.sim, all = this.view === 'all' && !this.cur && !grip.t; if (!this.hard && !T.shot && this.time > 25 && shots.n === SHOTS && this.sayT > 2.5 && !this.hush && all && (s.heat > .93 || s.alt < s.U.start * .4)) { this.ui.tell('shot'); this.say('撑不住，往正中间打一针。', 'alert'); this.hud.flash(PU, 'ask'); } // 头一回快撑不住的时候，指一下注油嘴
    if (!this.hard && !this.cur && s.heat > WARN + .06 && this.sayT > 3 && this.gearsIn && !this.hush && (this.nag = (this.nag || 0) + 1) < 4) this.yell(s.lee ? '右边烫了，换边！' : '左边烫了，换边！', 'alert');
    const lo = this.ep.warn; if (s.alt < lo && !this.warned) { this.warned = 1; this.ep.yell(this.ep.sinking || '要撞山了！', 'panic', () => s.alt < lo * 1.5, true); A.alarm(); } if (s.alt > lo * 1.5) this.warned = 0;
  },
  event(ev) { if (this.ep.event) { this.ep.event(ev); return; } if (this.hush || this.calm || this.rv || !this.gearsIn || this.open_().length >= this.cap) return; if (ev === 'fire' && this.faults.some(f => !f.done && f.constructor.name === 'Fire' && side(f.k) === this.sim.lee)) return; const f = worse(ev); if (!f) return; if (this.sayT > 1.5) this.yell(ev === 'fire' ? this.sim.lee ? '右边着火了！' : '左边着火了！' : this.count[f.constructor.name] > 1 ? CRY[f.constructor.name] : { Union: '接头松了！', Wet: '雨打进来了！', Seam: '窗缝烧裂了！', Valve: '气门粘住了！' }[f.constructor.name], 'panic'); },
  // 每个缸多烫：跟着自己那半边走，正上方那个取平均；着火的更烫
  warm(gd) { const T = this.sim.T; for (const c of this.e.cyls) { const s = side(c.k), t0 = s < 0 ? (T[0] + T[1]) / 2 : T[s], t = (t0 < .5 ? t0 : .5 + (t0 - .5) * 1.25) + (c.burn ? .28 : 0); c.temp += (t - c.temp) * (1 - Math.exp(-gd * 3)); c.shake = t0 > .9 || c.stuck != null ? .012 : 0; if (!c.burn) c.frost = Math.max(0, c.frost - gd * .25); } },
  won(dt, gd) {
    const before=this.wt;
    this.wt+=dt;
    if(this.proofSeconds && !this.shown){
      if(this.ep.id===1 && before<1.66 && this.wt>=1.66){A.clink();A.radio();}
      if(this.ep.id===2){
        for(const k of [.46,2.17,2.64])if(before<k&&this.wt>=k){A.click(.74);A.radio();}
      }
    }
    this.dawn = sm(.4, 5, this.wt); this.sim.alt += dt * 60; this.sim.T = this.sim.T.map(t => damp(t, .35, .6, dt)); this.warm(gd); this.az = Math.sin(this.wt * .13) * .55; if (this.wt < (this.proofSeconds||2.4) || this.shown) return; this.shown = 1; this.ui.result(this.res);
  },
  loops() {
    if(this.ep?.film && this.state!=='title'){this.ep.film.sound(this.paused);return;}
    const s = this.sim, p = this.state === 'play' && !this.over && !this.paused, quiet = this.rv || this.calm, F = p ? this.open_() : [], n = c => F.filter(f => c.includes(f.constructor.name)).length; if (this.hud.calling && this.state === 'play') { for (const k of ['spray', 'weld', 'oil', 'leak', 'fire']) A.loop(k, 0); A.loop('wind', .2, 500); A.loop('hum', .25, 100); return; }
    A.loop('wind', this.state === 'title' ? .35 : quiet ? .30 : clamp(.4 + (this.gearsIn ? 0 : .6) + (1 - s.alt / START) * .3), 320 + this.rps * 200 + (this.gearsIn ? 0 : 500)); A.loop('hum', this.gearsIn ? .5 * this.rps : 0, 70 + this.rps * 40); A.loop('spray', p && this.spray ? 1 : 0); A.loop('weld', p && this.weld ? 1 : 0); A.loop('oil', 0); A.loop('leak', quiet ? 0 : clamp(n(['Union', 'Seam', 'Flood']) * .5)); A.loop('fire', quiet ? 0 : clamp(n(['Fire', 'Seam']) * .5));
  },
  // 转动曲轴，触发每个缸的点火
  spin(da) {
    const e = this.e, q0 = Math.floor(e.ang / (TAU / 4)), pr = e.cyls.map(c => c.ph); e.ang += da; e.pose(); const q1 = Math.floor(e.ang / (TAU / 4)), play = this.state === 'play'; if (q1 !== q0 && !(play && (!this.gearsIn && this.mute > 0 || this.rv || this.calm))) A.step(++this.stepN, play ? clamp((this.faults.length ? 1 : .6) + (1 - this.alt / START) * 1.4, 0, 2.4) : .5, !this.gearsIn);
    e.cyls.forEach((c, k) => { if (c.ph < pr[k] - 1) { if (this.works(k)) { A.bang(k, this.state === 'title' ? .35 : this.hud && this.hud.calling ? .4 : 1); this.lit = k; this.litT = 1; c.beat = 1; } else if (this.gearsIn) { const f0 = play && this.faults.some(f => f.k === k && !f.done); if (f0 || !play) A.miss(); const f = this.faults.find(f => f.k === k && f.puff && !f.done); f && f.puff(); } } c.beat = Math.max(0, (c.beat || 0) - da * .28); }); this.litT = Math.max(0, (this.litT || 0) - da * .9);
  },

  // ---- 没风那边过了红线漫出来的油雾：拿着气压枪，在哪都行，往回一拉，整片吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  mist(dt) { // 没风那边过了红线会漫油雾；底下的缸漏出来的油滴在排气管上，也冒烟
    const s = this.sim, on = this.state === 'play' && !this.over && !this.calm && !this.rv && this.gearsIn && !this.hush, L = []; if (on) { for (const i of [0, 1]) if (s.heat > WARN && i === s.lee || this.faults.some(f => !f.done && f.smoky && side(f.k) === i)) L.push(...MIST[i]); } this.fog.step(s.still > 0 ? 0 : dt, L.length > 0, L); },
  whoosh(k) { this.fog.whoosh(MIST[side(k)]); A.gust && A.gust(); this.shake = Math.max(this.shake, 4); },
  fogs(dt, gd) { const F = this.fog; this.mist(gd); F.pull(dt, !this.close); if (this.held && this.tool === PU) { const q = this.scr(this.held.a()); F.wipe(q.x, q.y, dt); } if (F.thick(this.lead()) && !this.ui.told.fog && this.sayT > 1.5) { this.ui.tell('fog'); this.say('看不见了，气压枪往回拉。', 'alert'); } },

  // ---- 点按规则要问的事，规则本身在 hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.ep && G.ep.busy) && !(G.endT > 0) && !G.rv, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f), near: f => G.cur === f,
    close(f) { G.aim(f); }, bite(f) { G.aim(f); if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, // 手里夹的是别处要的零件，先还回去
    loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart,
    home() { if (G.rv || G.close) return; if (G.cur) G.go(G.view); }, see(f) { if (G.rv) return; if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (G.hud.canInspect(f)) G.aim(f); },
    at(x, y) {
      const mark=G.ep?.kept;
      if (mark?.observe && !mark.shut && !G.cur && G.view==='all'){
        const p=G.scr(mark.a());
        if (Math.hypot(x-p.x,y-p.y-11)<43) { G.ep.observe(); return true; }
      }
      if (G.close) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; },
    orbit(dx, dy) { if (G.cur || G.air || G.airy || G.close) return; G.az = clamp(G.az - dx / G.w * 2.4, -.6, .6); G.el = clamp(G.el - dy / G.h * 1.5, -.35, .45); }, dial() { G.host.home(); },
    act(on) { const s = G.sim; if (!G.gearsIn) { s.side = +on; return; } if (+on === s.side) return; s.set(on); G.ep.act(on); A.gust(on); G.shake = Math.max(G.shake, 7); G.note(G.ep.id===1?`换边 −${s.cost} 米`:`-${s.cost} 米`, V(0, 0, 1), G.ep.id===1?2:1); if (G.weld) { A.slip(); G.drop(.6); } }, // 换边：掉一截高度；手上正在焊的话断一下
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if(on) G.ep?.film?.cancel(); if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice(s, m, who), again: () => G.start(G.hard), quit: () => G.ui.quit(), next: null,
  },
  // ---- 里面夹出来的东西，飞到镜头前转一圈，看清上面有什么。说什么由那一场的 found 定 ----
  reveal() { const n = this.parts.ring; this.e.root.attach(n); this.rv = { t: 0, p: n.position.clone(), q: n.quaternion.clone() }; this.strike(); A.ringOut(); },
  show_(dt) {
    const r = this.rv, n = this.parts.ring, c = this.cam, D = 1.3; r.t += dt; this.hud.pops = []; if (r.t > 1.5 && !r.said) { r.said = 1; this.hud.call(this.ep.found || [{ who: 'mate', text: '里面塞了东西！', mood: 'alert' }], () => { r.end = r.t; }); }
    const a = sm(0, 1, clamp(r.t / 1.1)), z = r.end ? sm(0, 1, clamp((r.t - r.end) / .45)) : 0, p = this.wld(this.w / 2, this.h * lerp(.39, -.6, z), D), q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16 + Math.sin(r.t * .9) * .10, (1 - a) * -TAU - .17 + .09 * Math.sin(r.t * 1.25), 0))); n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, 2 * D * TN * .315 / .33, a)); if (z >= 1) { n.visible = false; this.rv = null; }
  },

  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done || this.cur.aid ? null : this.cur; const L = this.shown_(), q = this.ep && this.ep.lead && this.ep.lead(L); if (q !== undefined) return q; return L.length ? L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处
  shown_() { return this.open_().filter(f => !f.blind && f.t > .5 && f.view === this.view); }, // 画面里看得到的坏处
  lose() { this.over = true; this.ot = 0; this.shown = 0; this.calm = false; this.rv = this.got = null; this.flash = 1; this.cancel(); A.quiet(); A.fail(); this.shake = 20; this.go('all', .5); this.yell('我跳伞了！', 'panic'); for (let i = 0; i < 26; i++) this.fx.smoke(V(rnd(-4, 4), rnd(-4, 4), rnd(1, 3)), 1, .04, { s1: 3, life: 2.4 }); },
  win() {
    this.cancel(); this.rv = this.got = null; this.state = 'win';
    // 判分在切镜前完成。前两场各保留一次实物取证，之后仍走同一结算。
    const id=this.ep?.id;
    this.proofSeconds=!this.hud.log.reduced && (id===1 || (id===2 && this.ep.recording?.length===2)) ? (id===1?3.73:4.92) : 0;
    this.wt = 0; this.shown = 0; this.fog.clear(); A.win(); this.go('all', 2.6); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim, h = this.hard, [ga, gl] = this.ep.good;
    const v = a * .50 + clamp(s.alt / (h ? ga * .6 : ga)) * .25 + clamp(this.low / (h ? gl * .5 : gl)) * .25; this.score += Math.round(s.alt) * 4; this.res = { rank: v >= .93 ? 'S' : v >= .80 ? 'A' : v >= .62 ? 'B' : 'C', note: why(this.qs, v, .50, [.93, .80, .62], `最低 ${Math.round(this.low)} 米`, '再飞高些'), v, alt: s.alt, low: this.low, flips: s.flips, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ep?.gradeFlight?.(this.res); this.ui.win(); this.hud.over();
  },
};
// 公用的连招、探针、雾、续命针从这里问发动机的事。game 和 engine-bite 互相引用，等都载完了由 main.js 调一次
export const hook = () => wire(G, A, { grip, size, flat, pump: PUMP, seams: () => G.seams, stepped() { }, knock() { G.knock(); buzz([12, 18, 26]); }, shot() { G.sim.still = HALT; G.flash = .3; }, say: (s, m) => G.say(s, m) });

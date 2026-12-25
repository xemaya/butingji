// 规则：镜头、点按和咬住、故障联动、看穿。故障在 faults.js，流程在 mission.js，咬住的细节在 engine-bite.js；界面和声音通过 G.ui / A 调用
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp, mod } from './kit.js';
import { N, U, P } from './engine.js';
import { A } from './audio.js';
import { WR, CO, HM, TOOLS } from './tools.js';
import { WORD } from './words.js';
import { grip, spec, close, size, buzz } from './engine-bite.js';
import { Bolt, Door, Union, Seam, Fire, Dry, Heat } from './faults.js';
import { mission } from './mission.js';
export { P };
const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), FRONT = V(0, 0, .5);
export const ALT = 1500, EYE = 6, FAST = 8;
export const quick = () => G.fastT > 0 ? 1.7 : 1;

export const G = {
  state: 'title', now: 0, tool: WR, ptr: { x: 0, y: 0, down: false, touch: false, seen: false, mv: 0, t: 0 }, faults: [], view: 'title', ct: 1, az: 0, el: 0, rps: 1.1, alt: ALT, oil: 1, dark: 0, darkT: 0, dawn: 0, flash: 0, vib: 0, vibT: 0, shake: 0, xT: 0, fastT: 0, loss: {}, gauge: .7, gearsIn: true, floats: [], tweens: [], beads: [], hard: false, w: 1, h: 1, fz: 1, stepN: 0, slow: 1, spray: 0, sayT: 9, seen: {}, nth: 0,
  vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, endT: 0, pads: {}, ox: 0, oy: 0, // cur 镜头正对着的那处；held 手上正在动的那处；vp 换算以后的虚拟指针；fl 工具飞过去的进度；bk 弹开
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
    if (v === 'title' || v === 'all') { L = []; for (let i = 0; i < 24; i++) L.push(V(Math.cos(i * TAU / 24) * 4.25, Math.sin(i * TAU / 24) * 4.25, .4)); at = V(0, 0, 0); n = v === 'title' ? V(-.14, -.10, 1) : V(.08, .07, 1); }
    else if (v === 'front') { at = V(0, 0, .3); n = V(.12, .12, 1); L = [V(-1.75, 0, .7), V(1.75, 0, .7), V(0, 1.7, .7), V(0, -1.7, .7)]; }
    else { at = U(v).multiplyScalar(2.8).add(V(0, 0, .3)); L = []; for (const [a, b] of [[-.78, 1.55], [.95, 1.55], [-.78, 4.3], [.78, 4.3]]) L.push(P(v, a, b, .6)); }
    return C[k] = this.place(L, at, n, V(0, 1, 0), B);
  },
  target(v) {
    if (v === 'crank') { const f = -this.e.ang, r = (x, y, z) => V(x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z); return this.place([r(-1.1, -.5, .27), r(1.1, -.5, .27), r(0, .32, .27), r(0, -1.3, .27)], r(0, -.5, .2), V(0, 0, 1), r(0, 1, 0), this.ui.free()); }
    const F = this.frame(v), n = F.n.clone(), m = v === 'all' ? 1 : .5, p = this.ptr, t = this.now; if (v === 'title') { n.x += Math.sin(t * .13) * .10; n.y += Math.sin(t * .19) * .03; } else { const st = p.touch || !p.seen; n.applyAxisAngle(V(0, 1, 0), this.az * m + (st ? 0 : (p.x / this.w - .5) * -.10)); n.applyAxisAngle(V(1, 0, 0), this.el * m + (st ? 0 : (p.y / this.h - .5) * .07)); }
    n.normalize(); return { ...F, pos: F.at.clone().addScaledVector(n, F.d), q: this.face(F.at, n, F.up) };
  },
  from_() { return { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), ox: this.ox, oy: this.oy }; },
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.from = this.from_(); this.view = v; this.ct = 0; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play') A.whoosh(); },
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam, tx = this.w / 2 - t.sx, ty = this.h / 2 - t.sy; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); const k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct), a = this.from; c.position.lerpVectors(a.pos, t.pos, k); c.quaternion.slerpQuaternions(a.q, t.q, k); this.ox = lerp(a.ox, tx, k); this.oy = lerp(a.oy, ty, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); this.ox = tx; this.oy = ty; }
    // 飞机在晃；咬住以后镜头跟稳零件，只留一点点
    const z = this.calm = damp(this.calm ?? 1, f ? .12 : 1, 8, dt), roll = Math.sin(this.now * .43) * .022 + Math.sin(this.now * 1.1) * .008, s = (this.shake * .0016 + this.vibT * .0016) * z; c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .7) * .003 * z, rnd(-s, s), roll * z * (this.view === 'crank' ? .2 : 1)))); this.shake = Math.max(0, this.shake - dt * 14);
    c.aspect = this.w / this.h; c.fov = FOV; c.setViewOffset(this.w, this.h, this.ox, this.oy, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm') { this.sayT = 0; this.ui.say(s, m); A.radio(); if (m === 'panic') A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { if (this.faults.every(x => x.done)) this.nth++; this.faults.push(f); f.born && f.born(); return f; },
  sink(m) { this.alt = Math.max(0, this.alt - m); this.shake = Math.max(this.shake, 5); buzz(m > 20 ? 45 : 25); },
  rate(q, p, o = {}) { this.tally[q]++; this.qs.push([q, o.w || 1]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .08 : .055) * (o.w || 1) * (this.hard ? 1.4 : 1)); } else if (q < 2) { this.combo = 0; this.sink(q ? 15 : 30); } this.score += [0, 40, 120, 240, 400][q] * (o.w || 1) * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); this.floats.push({ s: WORD[q], q, n: q >= 3 && this.combo > 1 ? this.combo : 0, p: p.clone(), t: 0 }); },
  note(s, p, q = 1) { this.floats.push({ s, q, p: p.clone(), t: 0 }); },
  strike() { this.flash = 1; this.sky.u.bx.value = rnd(-.9, .9); A.thunder(); this.shake = 14; },
  reset() {
    const e = this.e; this.cancel(); e.xray(false); this.faults.forEach(f => f.m && f.m.parent && f.m.parent.remove(f.m)); this.beads.forEach(m => m.parent && m.parent.remove(m)); e.planets.forEach(p => p.userData.mt.emissive.setRGB(0, 0, 0));
    Object.assign(this, { faults: [], floats: [], tweens: [], beads: [], alt: ALT, vs: 0, oil: 1, dark: 0, dawn: 0, vib: 0, gearsIn: true, gauge: .7, xT: 0, fastT: 0, seen: {}, nth: 0, loss: {}, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, wait: null, sayT: 9, lastBolt: null, boltN: 0, used: 0, low: ALT, warned: 0, shown: 0, bk: null, fl: 1, pads: {}, last: null, heat: [], run: null });
    e.open = 0; e.gearOut = 0; e.cyls.forEach(c => { Object.assign(c, { temp: .35, over: 0, plugOk: true, stuck: null, shake: 0, frost: 0 }); c.plug.position.set(0, 3.5, .49); c.wire.visible = true; c.plug.children[1].material = e.M.ceramic; }); e.bolts.forEach(b => { b.visible = true; b.position.z = b.userData.z; });
  },
  start(hard) { const fresh = this.state !== 'title'; this.reset(); Object.assign(this, { state: 'play', hard: !!hard, rps: 1.15 }); this.run = mission(); if (fresh) { this.view = 'title'; this.ct = 1; } this.pick(WR); this.ui.play(); this.go('all', 1.5); }, // 镜头从标题的右半边移到正中
  title() { this.reset(); const was = this.view; this.state = 'title'; A.quiet(); if (was === 'title') { this.ct = 1; return; } this.go('title', 1.2); },
  works(k) { const c = this.e.cyls[k]; return this.gearsIn && c.plugOk && c.stuck == null; },

  // ---- 咬住：先拿工具，再点坏的地方。镜头推近，工具飞过去咬在零件上；松开之前，手在屏幕哪里动都算 ----
  pick(k) { if (k === this.tool && this.state === 'play') return; grip.free(); this.held = this.weld = null; this.tool = k; this.ui.pick(k); if (this.state === 'play') A.sel(); }, // 只是拿起来。正咬着就松开，镜头不动，等下一次点
  fits(f, k = this.tool) { return f.need() === k || k === CO && !!f.wet; },
  aim(f) { // 镜头推到这一处
    if (this.cur === f && !this.endT) return; this.far = this.view === 'all'; this.free(); this.from = this.from_(); this.ct = 0; this.cd = this.far ? .5 : .32; this.cur = f; this.az = this.el = 0; this.view = f.view; if (this.far) A.whoosh();
  },
  bite(f) { grip.take(f, spec(f, this.tool)); if (grip.mode === 'turn' && !this.relay) grip.ang = .55; this.fl = this.far ? -1.4 : -.3; this.far = false; f.idle = 0; },
  snap() { A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); buzz([14, 40, 14]); this.ui.wrong(this.tool, this.hard ? null : f.need()); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.sink(12); }, // 标准里头一回不罚
  touch(f) { if (this.xT > 0) this.open(); if (!this.fits(f)) { this.bounce(f); return; } this.aim(f); this.bite(f); },
  look(v) { if (this.state !== 'play' || this.over || this.paused || this.view === 'crank') return; this.go(v); }, // 点故障牌、点火环：只把镜头移过去
  free() { grip.free(); this.held = this.weld = this.cur = null; this.spr = this.relay = false; this.endT = 0; },
  cancel() { this.free(); this.ptr.down = false; },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, // 故障自己说“这一下断了”，工具还咬着
  // 同一组、同一件工具的下一处自动接着咬。螺栓走对角
  after(f) { if (this.over || !f.row) return null; const L = this.faults.filter(x => !x.done && x.constructor === f.constructor); return L.length ? f instanceof Bolt ? this.bolt(L) : L[0] : null; },
  bolt(L) { return L.find(f => f.p > 0) || this.boltN % 2 && L.find(f => f.i === mod(this.lastBolt + 3, 6)) || L[0]; },
  rest() { const v = this.view; return v === 'crank' || v === 'front' && (this.e.open > .05 || this.last instanceof Bolt && this.last.out || this.last instanceof Door) || this.faults.some(f => !f.done && f.view === v) ? v : 'all'; }, // 修完退到哪：这里还有活就留在近处，没有就回全景
  grips(dt) {
    grip.step(dt); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null; const f = this.cur; if (!f) { const n = this.view === 'crank' && this.ct >= 1 && !this.ptr.down && this.last && this.faults.find(x => !x.done && x.view === 'crank' && x.constructor === this.last.constructor); if (n && this.fits(n)) { this.aim(n); this.bite(n); } return; }
    if (this.endT > 0) { if ((this.endT -= dt) <= 0) this.go(this.rest()); return; }
    if (f.st === 2 && f.put && grip.t && !f.done) { const h = this.scr(f.hole()); f.jaw = this.wld(h.x + grip.dx, h.y + grip.dy, h.d - .3); f.put(); } // 新件一直在钳口上
    if (f.done) { this.last = f; const m = grip.mode, n = this.after(f); if (m) this.pads[m] = (this.pads[m] || 0) + 1; if (n && this.fits(n)) { const a = grip.ang; grip.t = grip.v = null; this.held = this.weld = null; this.cur = null; this.aim(n); this.cd = .26; this.relay = true; this.bite(n); this.fl = .2; grip.ang = a; buzz(24); } else { grip.free(); this.held = this.weld = null; this.spr = false; buzz(24); this.endT = .42; } return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; this.spr = false; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (grip.spec.co) return this.spr = true; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.spr || this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done && grip.t === f && this.fits(f)) { grip.take(f, spec(f, this.tool)); grip.cool = .3; } },
  lift(f) { this.spr = false; const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  // 点到哪一处：最近的算。拿着冷却时，发烫的缸也能点
  near(x, y, skip) {
    let b = null, bd = 1e9; for (const f of this.faults) { if (f.done || f === skip || (this.view === 'crank') !== (f.view === 'crank')) continue; const s = this.scr(f.a()); let d = hyp(s.x - x, s.y - y); if (f.L) for (let j = Math.floor(f.i); j < f.L.length; j += 4) { const q = this.scr(f.at(j)); d = Math.min(d, hyp(q.x - x, q.y - y)); } if (d > Math.max(30, size(f) * s.k + 16)) continue; d -= f.need() === this.tool ? 24 : this.fits(f) ? 8 : 0; if (d < bd) { bd = d; b = f; } }
    if (!b && this.tool === CO) { const k = this.cyl(x, y, 0); if (k >= 0 && this.e.cyls[k].temp > .5) b = this.heat[k] = new Heat(k); } return b;
  },
  cyl(x, y, m) { let b = -1, bd = m; for (let k = 0; k < N; k++) { const d = this.cdist(k, x, y); if (d <= bd) { bd = d; b = k; } } return b; },
  cdist(k, x, y) { const a = this.scr(P(k, 0, 1.75, .5)), b = this.scr(P(k, 0, 4, .4)), dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)); return hyp(x - a.x - dx * t, y - a.y - dy * t) - Math.max(24, a.k * .62); }, // 指针离缸体多远，不大于 0 算点中

  step(dt) {
    this.now += dt; const e = this.e, sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl, p = this.ptr; this.sayT += dt; this.swing = Math.max(0, (this.swing || 0) - dt * 6);
    this.flash *= Math.exp(-dt * 5.5); this.darkT = damp(this.darkT, this.dark, this.dark ? 14 : 5, dt); this.vibT = damp(this.vibT, this.vib, 3, dt); this.floats = this.floats.filter(f => (f.t += dt) < 1.15);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    let on = 0; for (let k = 0; k < N; k++) on += this.works(k); this.on = on; const tr = this.state === 'win' ? 1.5 : this.gearsIn ? .62 + .58 * on / 9 : .30; this.rps = damp(this.rps, tr, 1.6, gd); const v = 1 + .16 * this.vibT * Math.sin(this.now * 17); this.spin(this.rps * v * TAU * gd); this.camera(dt);
    if (this.state !== 'play') { if (this.state === 'win') { this.wt += dt; this.dawn = sm(.4, 5, this.wt); this.alt = Math.min(2200, this.alt + dt * 130); this.az += dt * .07; if (this.wt > 5.2 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } this.loops(); return; }
    if (this.over) { this.ot += dt; this.shake = Math.max(this.shake, 9 * (1 - this.ot / 2)); if (this.ot > 1.5 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (this.xT > 0) { p.t += dt; this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } this.loops(); return; }
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt);
    // 流程脚本：产出数字就等几秒，产出函数就等到它为真
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; }
    if (this.state !== 'play') return;
    // 联动：漏油 → 油压低 → 全体升温；漏的那个缸和邻居升得最快；太烫就起火
    const leak = this.faults.filter(f => f instanceof Union && !f.done); this.oil = clamp(this.oil + (leak.length ? -.035 * leak.length : .06) * gd); let hot = 0;
    for (const c of e.cyls) { let t = .36 + (1 - this.oil) * .30 + (this.hard ? .06 : 0); for (const f of leak) { const d = Math.min(mod(f.k - c.k, N), mod(c.k - f.k, N)); t += d === 0 ? .85 : d === 1 ? .55 : 0; } if (c.stuck != null) t += .22; const fi = this.faults.some(f => f instanceof Fire && f.k === c.k && !f.done); if (fi) t += .55; c.temp += (t - c.temp) * gd * .13; if (c.temp > .8) hot++; if (c.temp > 1.02) { c.over = (c.over || 0) + gd; if (c.over > 5 && !fi) { c.over = -4; this.add(new Fire(c.k)); this.say(`${c.k + 1} 号缸起火了！`, 'panic'); } } else c.over = Math.min(0, c.over || 0); c.shake = c.temp > .95 ? .012 : 0; }
    let dr = 0; for (const f of this.faults.slice()) { f.upd(gd); if (!f.done) { dr += f.drain; if (f.drain) this.loss[f.label] = (this.loss[f.label] || 0) + f.drain * gd * (this.hard ? 1.7 : 1); } } this.faults = this.faults.filter(f => !f.dead);
    const want = (this.gearsIn ? 2.2 : -13) - dr - this.vib * 2.5 - hot * .5; this.vs = damp(this.vs, want * (want < 0 ? this.hard ? 1.7 : 1.2 : 1), 2, gd); this.alt = clamp(this.alt + this.vs * gd, 0, ALT * 1.05); this.low = Math.min(this.low, this.alt);
    // 手上的活
    p.t += dt; this.spray = 0; this.grips(dt); if (this.spr && grip.t) this.cool(grip.t, gd, dt); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt);
    for (const f of this.faults) if (f.view === this.view && !f.done) f.idle += dt;
    if (this.alt <= 0) { this.over = true; this.ot = 0; this.shown = 0; this.flash = 1; this.cancel(); A.quiet(); A.fail(); this.shake = 20; for (let i = 0; i < 26; i++) this.fx.smoke(V(rnd(-4, 4), rnd(-4, 4), rnd(1, 3)), 1, .04, { s1: 3, life: 2.4 }); }
    if (this.alt < 400 && !this.warned) { this.warned = 1; this.say('离山脊不到 400 米！', 'panic'); A.alarm(); } if (this.alt > 600) this.warned = 0; this.loops();
  },
  loops() { if (this.xT > 0) { for (const k of ['wind', 'hum', 'spray', 'weld', 'oil', 'leak', 'fire']) A.loop(k, k === 'wind' ? .06 : 0, 200); return; } const p = this.state === 'play' && !this.over && !this.paused, n = f => this.faults.filter(x => f.some(c => x instanceof c)).length; A.loop('wind', this.state === 'title' ? .35 : clamp(.4 + (this.gearsIn ? 0 : .6) + (1 - this.alt / ALT) * .3), 320 + this.rps * 200); A.loop('hum', this.gearsIn ? .5 * this.rps : .1, 70 + this.rps * 40); A.loop('spray', p && this.spray ? 1 : 0); A.loop('weld', p && this.weld ? 1 : 0); A.loop('oil', p && this.held instanceof Dry && this.held.ok ? .8 : 0); A.loop('leak', p ? clamp(n([Union, Seam]) * .5) : 0); A.loop('fire', p ? clamp(n([Fire, Seam]) * .5) : 0); },
  // 转动曲轴，触发每个缸的点火
  spin(da) {
    const e = this.e, q0 = Math.floor(e.ang / (TAU / 4)), pr = e.cyls.map(c => c.ph); e.ang += da; e.pose(); const q1 = Math.floor(e.ang / (TAU / 4)); if (q1 !== q0) A.step(++this.stepN, this.state === 'play' ? clamp((this.faults.length ? 1 : .6) + (1 - this.alt / ALT) * 1.4 + (this.dark ? .4 : 0), 0, 2.4) : .5, !this.gearsIn);
    e.cyls.forEach((c, k) => { if (c.ph < pr[k] - 1) { if (this.works(k)) { A.bang(k, this.state === 'title' ? .35 : 1); this.lit = k; this.litT = 1; c.beat = 1; } else if (this.gearsIn) { A.miss(); const f = this.faults.find(f => f.k === k && f.puff && !f.done); f && f.puff(); } } c.beat = Math.max(0, (c.beat || 0) - da * .28); }); this.litT = Math.max(0, (this.litT || 0) - da * .9);
  },
  // 冷却：咬在哪个缸上就喷哪个缸，火一起灭
  cool(f, gd, dt) { const c = this.e.cyls[f.k], hit = c.temp > .5; this.spray = 1; f.idle = 0; c.temp = Math.max(Math.min(c.temp, .18), c.temp - gd * .62 * quick()); c.over = Math.min(0, c.over || 0); for (const x of this.faults) if (x instanceof Fire && !x.done && x.k === f.k) x.wet(gd); if (f instanceof Heat) f.upd(gd); if (Math.random() < dt * (hit ? 34 : 12)) this.fx.steam(f.a().add(V(rnd(-.3, .3), rnd(-.3, .3), .15)), 1, hit ? { a: .4, s1: rnd(.5, .9) } : { s1: .4 }); },

  // ---- 指针 ----
  down(x, y) {
    const p = this.ptr, on = grip.t; Object.assign(p, { x, y, down: true, t: 0, mv: 0, seen: true, nav: false, orb: false, bit: false }); if (this.state !== 'play' || this.over || this.paused) return; this.fz = p.touch ? 1.3 : 1;
    grip.down(x, y, !on); if (on || this.ct < .6 || this.endT) return; // 已经咬住：这一下就是手上的动作
    const b = this.near(x, y); if (b) { p.bit = true; this.touch(b); if (grip.t) grip.wait = true; } else { p.nav = true; p.orb = !this.cur; }
  },
  move(x, y) {
    const p = this.ptr, dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; p.seen = true; if (!p.down) return; p.mv += hyp(dx, dy); grip.move(x, y); if (this.state === 'play' && p.orb && p.mv > 8 && !this.over && !this.cur) { this.az = clamp(this.az - dx / this.w * 2.4, -.95, .95); this.el = clamp(this.el - dy / this.h * 1.5, -.6, .6); }
  },
  up() {
    const p = this.ptr, m = grip.mode, tap = grip.up(); if (!p.down) return; p.down = false; if (this.state !== 'play' || this.over || this.paused || p.bit) return;
    if (m) { if (!tap || m === 'tap' || m === 'hold' || !grip.t) return; const s = this.scr(grip.t.a()); if (hyp(s.x - p.x, s.y - p.y) < size(grip.t) * s.k + 24) return; const b = this.near(p.x, p.y, grip.t); if (b) this.touch(b); else this.go(this.rest()); return; } // 点别的坏处就换过去，点空白处就松开；敲和按住的时候点哪都是手上的动作
    if (p.nav && p.mv <= 10 && p.t <= .35) this.tap(p.x, p.y);
  },
  tap(x, y) { // 点在没坏的地方：先松开，再回全景；全景里点到缸或机匣就靠近看
    if (this.view === 'crank') { if (this.cur) this.go('crank'); return; } if (this.cur) { this.go(this.rest()); return; } const c = this.scr(FRONT), v = hyp(x - c.x, y - c.y) < c.k * 1.4 ? 'front' : this.cyl(x, y, 20); this.go(v !== -1 && v !== this.view ? v : 'all');
  },
  back() { if (this.state !== 'play' || this.over || this.paused) return; if (this.cur) this.go(this.rest()); else if (this.view !== 'crank') this.go('all'); },
  side(d) { if (this.state !== 'play' || this.view === 'crank') return; this.go(typeof this.view === 'number' ? mod(this.view + d, N) : d > 0 ? 0 : 8, .55); },

  // ---- 看穿 ----
  focus() { if (this.state !== 'play' || this.over || this.paused) return; if (this.xT > 0) { this.open(); return; } if (this.gauge < 1) return; if (this.view === 'crank') { if (this.cur) this.go('crank'); } else { this.cancel(); this.go('all', .5); } this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .5; this.e.xray(true, this.faults.filter(f => !f.done).map(f => f.part && f.part())); A.focus(); },
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = FAST; this.e.xray(false); this.flash = .35; A.unfocus(); }, // 一动手，时间就接着走

  // ---- 提示 ----
  gain(f) { return f.drain / (f.fix || 3); }, // 每花一秒能止住多少下坠，越大越该先修
  live() { return this.faults.filter(f => !f.done && (this.view === 'crank') === (f.view === 'crank')); },
  lead() { // 一次只管一处：镜头对着的那处，不然就是眼前最该先修的
    if (this.hard || this.xT > 0 || this.over || this.endT) return null; if (this.cur) return this.cur.done || this.cur instanceof Heat ? null : this.cur; let L = this.live().filter(f => this.told(f)); const H = L.filter(f => f.view === this.view); if (H.length) L = H; if (!L.length) return null;
    return L.every(f => f instanceof Bolt) ? this.bolt(L) : L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a);
  },
  // 手势提示只在咬住以后给；同一种活前两次直接给，之后停手三秒再给
  hint() { const f = this.lead(); if (!f || grip.t !== f) return null; const s = this.tool === CO ? '按住' : f.hint(), k = f.constructor.name + s; f.hs = f.hs || {}; if (!f.hs[k]) { this.seen[k] = (this.seen[k] || 0) + 1; f.hs[k] = this.seen[k]; } return f.hs[k] < 3 || f.idle > 3 ? s : null; },
  told(f) { return !this.hard && f.t > (this.nth < 2 ? 2 : 5); }, // 这处故障的位置能不能说破
  win() { this.cancel(); this.e.xray(false); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; this.dark = 0; A.win(); this.go('all', 2.6); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const v = a * .66 + clamp(this.alt / (ALT * (this.hard ? .42 : .72))) * .34; this.score += Math.round(this.alt) * 4; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, alt: this.alt, low: this.low, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); },
};

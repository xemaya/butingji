// 规则：镜头、手势、故障联动、整场流程。界面和声音通过 G.ui / A 调用
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp, mod } from './kit.js';
import { N, th, U, T } from './engine.js';
import { A } from './audio.js';
import { WR, PL, WD, CO, OI, HM, TOOLS } from './tools.js';
import { WORD } from './words.js';
export { WORD };
const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180);
export const ALT = 1500, EYE = 6, FAST = 8;
// 单个气缸上要用到的地方（缸体坐标），后面是手指和提示圈要占的像素、有多要紧：新火花塞、火花塞孔、油管接头、两个气门、窗缝四角、着火处；最后是缸体轮廓和缸心
const SPOTS = [[-1.25, 2.6, 1, 42, 1], [0, 3.5, .62, 36, 1], [.72, 2.05, .62, 40, 1], [-.34, 3.96, .66, 32, 1], [.34, 3.96, .66, 32, 1], [-.285, 1.95, .6, 16, 1], [-.285, 3.2, .6, 16, 1], [.285, 3.2, .6, 16, 1], [.285, 2.35, .6, 16, 1], [0, 3.15, .8, 40, 1], [-.6, 1.7, .5, 0, .2], [.6, 1.7, .5, 0, .2], [-.7, 4.2, .5, 0, .2], [.7, 4.2, .5, 0, .2], [0, 2.95, .5, 0, 0]];
export const G = {
  state: 'menu', now: 0, tool: WR, ptr: { x: 0, y: 0, down: false, sp: 0, touch: false, seen: false }, faults: [], view: 'menu', ct: 1, az: 0, el: 0, rps: 1.1, alt: ALT, oil: 1, dark: 0, darkT: 0, dawn: 0, flash: 0, vib: 0, vibT: 0, shake: 0, xT: 0, fastT: 0, seen: {}, nth: 0, loss: {}, gauge: .7, gearsIn: true, floats: [], tweens: [], beads: [], hard: false, w: 1, h: 1, fz: 1, stepN: 0, grip: null, slow: 1, known: {}, weld: null, spray: 0, sayT: 9,
  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },
  // ---- 镜头 ----
  fit(rw, rh) { const uh = this.port ? 1 - 330 / this.h : 1 - (this.h < 480 ? 96 : 210) / this.h; return Math.max(rh / TN / uh, rw / TN / (this.w / this.h) / .94); },
  // 竖屏修单个气缸：仪表、助手、工具栏占了大半屏，把 SPOTS 这些地方都摆进剩下的空处。朝向不变，只平移；实在摆不下才退远一点。每个缸在每种屏幕上只算一次
  aim(v, look, n, d0) {
    const key = [v, this.w, this.h].join(), C = this.aims || (this.aims = {}); if (C[key]) return C[key]; const z = n.clone().normalize(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), K = this.h / 2 / TN, H = this.ui.holes(), mx = this.w / 2, my = (H.top + H.low) / 2, S = SPOTS.map(([a, b, c, r, w]) => { const p = P(v, a, b, c).sub(look); return [p.dot(x), p.dot(y), p.dot(z), r, w]; });
    const cost = (d, dx, dy) => { let s = 2500 * (d / d0 - 1) ** 2, cx = 0, cy = 0; for (const [a, b, c, r, w] of S) { const k = K / (d - c), X = mx + a * k + dx, Y = this.h / 2 - 52 - b * k + dy; if (!w) { cx = X; cy = Y; continue; } for (const h of H) { const o = Math.min(X + r - h[0], h[2] + r - X, Y + r - h[1], h[3] + r - Y); if (o > 0) s += o * o * w; } } return s + .004 * ((cx - mx) ** 2 + (cy - my) ** 2); };
    let B = [1e9]; const go = (d, x0, y0, n, e) => { for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const s = cost(d, x0 + i * e, y0 + j * e); if (s < B[0]) B = [s, d, x0 + i * e, y0 + j * e]; } }; for (let f = 1; f < 1.6; f += .04) go(d0 * f, 0, 0, 12, 16); go(B[1], B[2], B[3], 5, 3); return C[key] = { d: B[1], by: x.multiplyScalar(-B[2] * B[1] / K).addScaledVector(y, B[3] * B[1] / K) };
  },
  target(v) {
    let look, n, up = V(0, 1, 0), d, m = 1;
    if (v === 'menu') { const q = this.ui.poster(), a = this.w / this.h, p = this.ptr, on = p.seen && !p.touch; d = q.hh / TN; this.mx = lerp(this.mx || 0, on ? p.x / this.w - .5 : 0, .05); this.my = lerp(this.my || 0, on ? p.y / this.h - .5 : 0, .05); look = V(-(q.cx - .5) * 2 * q.hh * a, (q.cy - .5) * 2 * q.hh, 0); n = V(Math.sin(this.now * .13) * .10 - .14 + this.mx * .14, -.10 + Math.sin(this.now * .19) * .03 - this.my * .06, 1); }
    else if (v === 'all') { d = this.fit(4.25, 4.2); look = V(0, 0, 0); n = V(.08, .07, 1); }
    else if (v === 'front') { d = this.fit(1.95, 1.85); look = V(0, 0, .3); n = V(.12, .12, 1); m = .5; }
    else if (v === 'crank') { const f = -this.e.ang, r = (x, y, z) => V(x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z); d = this.port ? this.fit(1.02, .95) : this.fit(1.25, .95); look = r(0, -.5, .2); n = V(0, 0, 1); up = r(0, 1, 0); m = 0; }
    else { const u = U(v), t = T(v); d = Math.max(4.3, this.fit(Math.abs(u.x) * 1.5 + Math.abs(u.y) * 1.1, Math.abs(u.y) * 1.5 + Math.abs(u.x) * 1.1)); look = u.multiplyScalar(2.75).add(V(0, 0, .3)); n = V(0, .14, 1).addScaledVector(t, -.30); m = .5; if (this.port) { const q = this.aim(v, look, n, d); d = q.d; look.add(q.by); } }
    const st = this.ptr.touch || !this.ptr.seen || this.state !== 'play', px = st ? 0 : (this.ptr.x / this.w - .5) * -.12, py = st ? 0 : (this.ptr.y / this.h - .5) * .08; n.normalize(); if (v !== 'crank') { n.applyAxisAngle(V(0, 1, 0), this.az * m + px); n.applyAxisAngle(V(1, 0, 0), this.el * m + py); }
    const pos = look.clone().addScaledVector(n, d), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, up)); return { pos, q, d };
  },
  go(v, dur = .75) { if (v === this.view && this.ct >= 1) return; this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone() }; this.view = v; this.ct = 0; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play') A.whoosh(); this.ui.view(v); },
  camera(dt) {
    const t = this.target(this.view), c = this.cam; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); }
    const roll = Math.sin(this.now * .43) * .022 + Math.sin(this.now * 1.1) * .008, s = this.shake * .0016 + this.vibT * .0016; c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .7) * .003, rnd(-s, s), roll * (this.view === 'crank' ? .2 : 1)))); this.shake = Math.max(0, this.shake - dt * 14);
    c.aspect = this.w / this.h; c.fov = FOV; const off = this.state === 'play' ? this.port ? 52 : this.h < 480 ? 14 : 22 : 0; this.vo = damp(this.vo || 0, off, 5, dt); c.setViewOffset(this.w, this.h, 0, this.vo, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },
  // ---- 过程 ----
  say(s, m) { this.sayT = 0; this.ui.say(s, m); A.radio(); if (m === 'panic') A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { if (this.faults.every(x => x.done)) this.nth++; this.faults.push(f); f.born && f.born(); this.ui.tickets(this.faults); return f; },
  sink(m) { this.alt = Math.max(0, this.alt - m); this.ui.drop(m); this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) { this.tally[q]++; this.qs.push([q, o.w || 1]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .08 : .055) * (o.w || 1) * (this.hard ? 1.4 : 1)); } else if (q < 2) { this.combo = 0; this.sink(q ? 15 : 30); } this.score += [0, 40, 120, 240, 400][q] * (o.w || 1) * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); this.floats.push({ s: o.txt || WORD[q], q, p: p.clone(), t: 0 }); this.ui.score(); },
  note(s, p, q = 1) { this.floats.push({ s, q, p: p.clone(), t: 0 }); },
  strike() { this.flash = 1; this.sky.u.bx.value = rnd(-.9, .9); A.thunder(); this.shake = 14; },
  bead(f, j) { if (j % 2) return; const p = f.L[j], m = new THREE.Mesh(this.beadG, this.beadM); m.position.set(p[0], p[1], f.bz); m.scale.set(1, 1, .5); m.rotation.z = rnd(TAU); f.par().add(m); this.beads.push(m); },
  start(hard) {
    const e = this.e; e.xray(false); this.faults.forEach(f => f.m && f.m.parent && f.m.parent.remove(f.m)); this.beads.forEach(m => m.parent && m.parent.remove(m)); e.planets.forEach(p => p.userData.mt.emissive.setRGB(0, 0, 0));
    Object.assign(this, { state: 'play', hard: !!hard, faults: [], floats: [], tweens: [], beads: [], alt: ALT, vs: 0, oil: 1, rps: 1.15, dark: 0, darkT: 0, dawn: 0, vib: 0, gearsIn: true, gauge: .7, xT: 0, fastT: 0, seen: {}, nth: 0, loss: {}, full: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], known: {}, time: 0, over: false, paused: false, wait: null, sayT: 9, grip: null, held: null, weld: null, lastBolt: null, boltN: 0, used: 0, low: ALT, warned: 0, shown: 0 });
    e.open = 0; e.gearOut = 0; e.cyls.forEach(c => { Object.assign(c, { temp: .35, over: 0, plugOk: true, stuck: null, shake: 0 }); c.plug.position.set(0, 3.5, .49); c.wire.visible = true; c.plug.children[1].material = e.M.ceramic; }); e.bolts.forEach(b => { b.visible = true; b.position.z = b.userData.z; }); this.run = mission(); this.view = 'menu'; this.go('all', 1.6); this.pick(WR); this.ui.play();
  },
  menu() { this.start(false); this.state = 'menu'; this.view = 'menu'; this.ct = 1; this.run = null; A.quiet(); },
  works(k) { const c = this.e.cyls[k]; return this.gearsIn && c.plugOk && c.stuck == null; },
  pick(k) { if (this.held) this.cancel(); this.tool = k; this.swap = 1; this.ui.pick(k); if (this.state === 'play') A.sel(); },
  step(dt) {
    this.now += dt; const e = this.e, sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl; this.sayT += dt; this.swap = Math.max(0, (this.swap || 0) - dt * 5); this.swing = Math.max(0, (this.swing || 0) - dt * 6);
    this.flash *= Math.exp(-dt * 5.5); this.darkT = damp(this.darkT, this.dark, this.dark ? 14 : 5, dt); this.vibT = damp(this.vibT, this.vib, 3, dt); this.floats = this.floats.filter(f => (f.t += dt) < 1.15);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    let on = 0; for (let k = 0; k < N; k++) on += this.works(k); this.on = on; const tr = this.state === 'win' ? 1.5 : this.gearsIn ? .62 + .58 * on / 9 : .30; this.rps = damp(this.rps, tr, 1.6, gd); const v = 1 + .16 * this.vibT * Math.sin(this.now * 17); this.spin(this.rps * v * TAU * gd); this.camera(dt);
    if (this.state !== 'play') { if (this.state === 'win') { this.wt += dt; this.dawn = sm(.4, 5, this.wt); this.alt = Math.min(2200, this.alt + dt * 130); this.az += dt * .07; if (this.wt > 5.2 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } this.loops(); return; }
    if (this.over) { this.ot += dt; this.shake = Math.max(this.shake, 9 * (1 - this.ot / 2)); if (this.ot > 1.5 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (this.xT > 0) { const p = this.ptr; p.t += dt; this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } else if (p.down && !this.held && this.tool === CO && p.t > .2 && p.mv < 8) this.open(); this.loops(); return; }
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt); if (this.gauge >= 1 && !this.full && this.sayT > 2.4 && this.faults.filter(f => !f.done && f.drain).length > 1) { this.full = 1; this.say(`故障多时用“看穿”，${this.ptr.touch ? '点右下角' : '按空格'}。时间会停住，故障位置和先后一眼看清。`, 'alert'); }
    // 流程脚本：产出数字就等几秒，产出函数就等到它为真
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; }
    if (this.state !== 'play') return;
    // 联动：漏油 → 油压低 → 全体升温；漏的那个缸和邻居升得最快；太烫就起火
    const leak = this.faults.filter(f => f instanceof Union && !f.done); this.oil = clamp(this.oil + (leak.length ? -.035 * leak.length : .06) * gd); let hot = 0;
    for (const c of e.cyls) { let t = .36 + (1 - this.oil) * .30 + (this.hard ? .06 : 0); for (const f of leak) { const d = Math.min(mod(f.k - c.k, N), mod(c.k - f.k, N)); t += d === 0 ? .85 : d === 1 ? .55 : 0; } if (c.stuck != null) t += .22; const fi = this.faults.some(f => f instanceof Fire && f.k === c.k && !f.done); if (fi) t += .55; c.temp += (t - c.temp) * gd * .13; if (c.temp > .8) hot++; if (c.temp > 1.02) { c.over = (c.over || 0) + gd; if (c.over > 5 && !fi) { c.over = -4; this.add(new Fire(c.k)); this.say(`${c.k + 1} 号缸起火！`, 'panic'); } } else c.over = Math.min(0, c.over || 0); c.shake = c.temp > .95 ? .012 : 0; }
    let dr = 0; for (const f of this.faults.slice()) { f.upd(gd); if (!f.done) { dr += f.drain; if (f.drain) this.loss[f.label] = (this.loss[f.label] || 0) + f.drain * gd * (this.hard ? 1.7 : 1); } } const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.ui.tickets(this.faults);
    const want = (this.gearsIn ? 2.2 : -13) - dr - this.vib * 2.5 - hot * .5; this.vs = damp(this.vs, want * (want < 0 ? this.hard ? 1.7 : 1.2 : 1), 2, gd); this.alt = clamp(this.alt + this.vs * gd, 0, ALT * 1.05); this.low = Math.min(this.low, this.alt);
    // 按住类手势
    const p = this.ptr; p.t += dt; this.spray = 0; if (p.down && !this.held && this.tool === CO && (p.t > .12 || p.mv > 8)) this.cool(gd, dt); if (this.held && this.held.hold) this.held.hold(gd, p.x, p.y, dt);
    for (const f of this.faults) if (f.view === this.view && !f.done) f.idle += dt;
    if (this.sayT > 2.4 && !this.hard && this.ct >= 1) for (const f of this.faults) if (f.view === this.view && !f.done && f.tip) { const t = f.tip(); if (t && !this.known[t[0]]) { this.known[t[0]] = 1; this.say(t[1], 'calm'); break; } }
    if (this.alt <= 0) { this.over = true; this.ot = 0; this.shown = 0; this.flash = 1; this.cancel(); A.quiet(); A.fail(); this.shake = 20; for (let i = 0; i < 26; i++) this.fx.smoke(V(rnd(-4, 4), rnd(-4, 4), rnd(1, 3)), 1, .04, { s1: 3, life: 2.4 }); this.ui.mood('panic'); }
    if (this.alt < 400 && !this.warned) { this.warned = 1; this.say('离山脊只剩 400 米！', 'panic'); A.alarm(); } if (this.alt > 600) this.warned = 0; this.loops();
  },
  loops() { if (this.xT > 0) { for (const k of ['wind', 'hum', 'spray', 'weld', 'oil', 'leak', 'fire']) A.loop(k, k === 'wind' ? .06 : 0, 200); return; } const p = this.state === 'play' && !this.over && !this.paused, n = f => this.faults.filter(x => f.some(c => x instanceof c)).length; A.loop('wind', this.state === 'menu' ? .35 : clamp(.4 + (this.gearsIn ? 0 : .6) + (1 - this.alt / ALT) * .3), 320 + this.rps * 200); A.loop('hum', this.gearsIn ? .5 * this.rps : .1, 70 + this.rps * 40); A.loop('spray', p && this.spray ? 1 : 0); A.loop('weld', p && this.weld ? 1 : 0); A.loop('oil', p && this.held instanceof Dry && this.held.ok ? .8 : 0); A.loop('leak', p ? clamp(n([Union, Seam]) * .5) : 0); A.loop('fire', p ? clamp(n([Fire, Seam]) * .5) : 0); },
  // 转动曲轴，触发每个缸的点火
  spin(da) {
    const e = this.e, q0 = Math.floor(e.ang / (TAU / 4)), pr = e.cyls.map(c => c.ph); e.ang += da; e.pose(); const q1 = Math.floor(e.ang / (TAU / 4)); if (q1 !== q0) A.step(++this.stepN, this.state === 'play' ? clamp((this.faults.length ? 1 : .6) + (1 - this.alt / ALT) * 1.4 + (this.dark ? .4 : 0), 0, 2.4) : .5, !this.gearsIn);
    e.cyls.forEach((c, k) => { if (c.ph < pr[k] - 1) { if (this.works(k)) { A.bang(k, this.state === 'menu' ? .35 : 1); this.lit = k; this.litT = 1; c.beat = 1; } else if (this.gearsIn) { A.miss(); const f = this.faults.find(f => f.k === k && f.puff && !f.done); f && f.puff(); } } c.beat = Math.max(0, (c.beat || 0) - da * .28); }); this.litT = Math.max(0, (this.litT || 0) - da * .9);
  },
  cool(gd, dt) { const p = this.ptr; this.spray = 1; let hit = false; for (const c of this.e.cyls) if (this.cdist(c.k, p.x, p.y) <= 0) { hit = hit || c.temp > .5; c.temp = Math.max(Math.min(c.temp, .18), c.temp - gd * .62 * quick()); c.over = Math.min(0, c.over || 0); } for (const f of this.faults) if (f instanceof Fire && !f.done) { const s = this.scr(f.a()); if (hyp(s.x - p.x, s.y - p.y) < Math.max(60 * this.fz, s.k * .75)) f.wet(gd); } if (Math.random() < dt * (hit ? 40 : 14)) this.fx.steam(this.wld(p.x, p.y, this.dist * .86), 1, hit ? { a: .5, s1: rnd(.6, 1.2) } : {}); },
  cdist(k, x, y) { const a = this.scr(P(k, 0, 1.75, .5)), b = this.scr(P(k, 0, 4, .4)), dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)); return hyp(x - a.x - dx * t, y - a.y - dy * t) - Math.max(24, a.k * .62); }, // 指针离缸体多远，不大于 0 算点中
  drop() { this.held = null; this.grip = null; this.weld = null; }, cancel() { const f = this.held; this.drop(); if (f && f.up) f.up(); this.ptr.down = false; },
  // ---- 指针 ----
  down(x, y) {
    const p = this.ptr; Object.assign(p, { x, y, down: true, t: 0, mv: 0, seen: true, nav: false, orb: false }); if (this.state !== 'play' || this.over || this.paused) return; if (this.ct < .75) return; this.fz = p.touch ? 1.3 : 1;
    let b = null, bd = 1e9; for (const f of this.faults) { if (f.done || f.view !== this.view) continue; const d = f.hit(x, y) - (f.need() === this.tool ? 18 : 0); if (d < bd && d < 9e8) { bd = d; b = f; } }
    if (b && b.need() === this.tool) { if (this.xT > 0) { this.open(); if (b.beat) return; } b.idle = 0; b.touched = 1; if (b.down(x, y) !== false && !b.done && p.down) this.held = b; } else if (b && this.tool !== CO) { b.bad++; this.combo = 0; this.sink(12); A.wrong(); this.note(this.hard ? '工具不对' : `要用${TOOLS[b.hint()[0]].name}`, b.a(), 0); b.idle = 9; } else { p.nav = !this.faults.some(f => !f.done && f.view === this.view && D2(this.scr(f.a()), x, y) < f.rad * this.fz * 2); p.orb = this.tool !== CO; }
  },
  move(x, y) {
    const p = this.ptr, dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; p.seen = true; if (!p.down) return; p.mv += hyp(dx, dy); if (this.held) { this.held.move && this.held.move(x, y, dx, dy); return; }
    if (this.state === 'play' && p.orb && p.mv > 8 && !this.over) { this.az = clamp(this.az - dx / this.w * 2.4, -.95, .95); this.el = clamp(this.el - dy / this.h * 1.5, -.6, .6); }
  },
  up() { const p = this.ptr; if (!p.down) return; p.down = false; if (this.held) { const f = this.held; this.drop(); f.up && f.up(); return; } if (this.state !== 'play' || this.over || !p.nav || p.mv > 10 || p.t > .35) return; this.tap(p.x, p.y); },
  tap(x, y) { if (this.view === 'crank') return; const mk = this.ui.mark(x, y); if (mk != null) { this.go(mk); return; } const c = this.scr(V(0, 0, .5)); if (hyp(x - c.x, y - c.y) < c.k * 1.4) { if (this.view !== 'front') this.go('front'); return; } let b = -1, bd = 26; for (let k = 0; k < N; k++) { const d = this.cdist(k, x, y); if (d < bd) { bd = d; b = k; } } if (b >= 0 && b !== this.view) this.go(b); },
  back() { if (this.state === 'play' && this.view !== 'all' && this.view !== 'crank' && !this.over) this.go('all'); }, side(d) { if (this.state !== 'play' || this.view === 'crank') return; this.go(typeof this.view === 'number' ? mod(this.view + d, N) : d > 0 ? 0 : 8, .55); },
  // ---- 看穿 ----
  focus() { if (this.state !== 'play' || this.over || this.paused) return; if (this.xT > 0) { this.open(); return; } if (this.gauge < 1) { A.wrong(); this.say('“看穿”还没攒满。修得越精准，攒得越快。', 'calm'); return; } this.cancel(); this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .5; this.e.xray(true, this.faults.filter(f => !f.done).map(f => f.part && f.part())); A.focus(); this.ui.toast('时间已停住，先看清再动手'); },
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = FAST; this.e.xray(false); this.flash = .35; A.unfocus(); this.ui.toast('8 秒内修得更快'); }, // 一动手，时间就接着走
  // ---- 提示 ----
  gain(f) { return f.drain / (f.fix || 3); }, // 每花一秒能止住多少下坠，越大越该先修
  lead() { if (this.hard || this.xT > 0 || this.held || this.ct < .8 || this.over) return null; const L = this.faults.filter(f => !f.done && f.view === this.view); if (!L.length) return null; if (L.every(f => f instanceof Bolt)) return L.find(f => f.p > 0) || (this.boltN % 2 && L.find(f => f.i === mod(this.lastBolt + 3, 6))) || L[0]; return L.find(f => f.touched) || L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a); },
  hint() { const f = this.lead(); if (!f) return null; const h = f.hint(), k = f.constructor.name + h[1]; f.hs = f.hs || {}; if (!f.hs[k]) { this.seen[k] = (this.seen[k] || 0) + 1; f.hs[k] = this.seen[k]; } return f.hs[k] < 3 || f.idle > 3 ? { f, tool: h[0], text: h[1] } : null; }, // 前两次直接给，之后停手三秒再给
  where(f) { return typeof f.view === 'number' ? P(f.view, 0, 2.95, .5) : V(0, 0, .5); }, told(f) { return !this.hard && f.t > (this.nth < 2 ? 2 : 5); }, // 这处故障的位置能不能说破
  win() { this.cancel(); this.e.xray(false); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; this.dark = 0; A.win(); this.go('all', 2.6); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const v = a * .66 + clamp(this.alt / (ALT * (this.hard ? .42 : .72))) * .34; this.score += Math.round(this.alt) * 4; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, alt: this.alt, low: this.low, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); },
};

// ================= 故障 =================
export const P = (k, x, y, z) => { const u = U(k), t = T(k); return V(u.x * y - t.x * x, u.y * y - t.y * x, z); }; // 缸体坐标 → 世界
const quick = () => G.fastT > 0 ? 1.7 : 1;
const cr = (x, y, z) => { const f = -G.e.ang; return V(x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z); }, qt = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1, D2 = (a, x, y) => hyp(x - a.x, y - a.y);
class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, drain: 0, done: false, dead: false, rad: 54, idle: 0 }, o); }
  hit(x, y) { const s = G.scr(this.a()), d = D2(s, x, y); return d < Math.max(this.rad * G.fz, s.k * .26) ? d : 1e9; }
  upd(dt) { this.t += dt; if (this.touched) this.tw += dt; if (this.done) this.dead = true; }
  finish(q, w = 1) { if (this.done) return; this.done = true; if (G.held === this || G.weld === this) G.drop(); G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a(), { w }); }
  // 画圈：dir=1 顺时针拧紧，-1 逆时针拧松；n 圈拧完
  turn0(x, y) { const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.ac = this.wr = 0; G.grip = { turn: this }; A.click(); }
  turn(x, y, dir, n) { const s = G.scr(this.a()); if (D2(s, x, y) < 12) return 0; const a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ta = a; d = clamp(d, -1, 1) * dir; this.idle = 0; if (d < 0) { this.wr -= d; if (this.wr > 2.2) { this.wr = 0; G.note(dir > 0 ? '反了，要顺时针' : '反了，要逆时针', this.a(), 1); A.slip(); } } else this.wr = 0; const p0 = this.p; this.p = clamp(this.p + d * quick() / TAU / n); this.ac += Math.abs(this.p - p0) * n * 12; if (this.ac > 1) { this.ac = 0; A.click(.6 + this.p * .4); } return (this.p - p0) * n * TAU; }
}
export class Plug extends Fault { // 火花塞击穿：拧松 → 拔掉 → 换新 → 拧紧
  constructor(k) { super({ k, view: k, drain: 4.6, fix: 8, label: '单缸熄火', cause: '火花塞击穿' }); this.c = G.e.cyls[k]; }
  born() { this.c.plugOk = false; this.c.plug.children[1].material = G.e.M.black; G.fx.spark(P(this.k, 0, 3.5, .8), 14, 4); G.fx.smoke(P(this.k, 0, 3.5, .8), 4); }
  need() { return [WR, PL, PL, WR][this.st]; } hole() { return P(this.k, 0, 3.5, .62); } a() { return this.st === 2 && !this.hold_ ? P(this.k, -1.25, 2.6, 1) : this.hole(); }
  tip() { return this.st ? null : ['p0', '火花塞击穿了，要换新的。换好就能重新点火。']; } hint() { return [[WR, '逆时针画圈，拧松'], [PL, '夹住旧的，往外拖'], [PL, '夹新的，装进孔里'], [WR, '顺时针画圈，拧紧']][this.st]; } part() { return this.c.plug; }
  puff() { if (this.st === 1 || this.st === 2) { G.fx.fire(this.hole(), 5, 1.1); A.nz(.12, 900, .7, .3, 300); } else G.fx.smoke(P(this.k, -.2, 3.3, -1), 2, .02); }
  down(x, y) { if (this.st === 0 || this.st === 3) { this.turn0(x, y); if (!this.st) this.c.wire.visible = false; } else { this.hold_ = true; A.grab(); G.grip = { pull: 1 }; } }
  move(x, y) {
    const c = this.c, pl = c.plug; this.idle = 0; if (this.st === 0 || this.st === 3) { const d = this.turn(x, y, this.st ? 1 : -1, this.st ? 1.6 : 1.4); pl.rotation.z += this.st ? -d : d; pl.position.z = .49 + (this.st ? 1 - this.p : this.p) * .26; if (this.p >= 1) { if (this.st) { c.plugOk = true; c.wire.visible = true; A.seat(); A.zap(); G.fx.spark(this.hole(), 16, 3, [2, 4, 7]); this.finish(qt(this.tw, 11, 17, 26), 2); } else { this.st = 1; this.p = 0; A.clink(); G.drop(); } } return; }
    const h = G.scr(this.hole()), D = D2(h, x, y); pl.position.copy(c.g.worldToLocal(G.wld(x, y, h.d - .35))); if (this.st === 1) { if (D > 96 * Math.min(1.2, G.fz)) { this.st = 2; this.hold_ = false; G.drop(); A.pull(); G.fx.smoke(G.wld(x, y, h.d - .5), 3); pl.children[1].material = G.e.M.ceramic; pl.position.set(-1.25, 2.6, 1); pl.rotation.z = 0; } } else if (D < 34 * G.fz) { this.st = 3; this.p = 0; this.hold_ = false; G.drop(); pl.position.set(0, 3.5, .75); A.seat(); }
  }
  up() { this.hold_ = false; if (this.st === 1) this.c.plug.position.set(0, 3.5, .75); if (this.st === 2) this.c.plug.position.set(-1.25, 2.6, 1); }
  draw(o) { const s = o.at(this); if (this.st === 0 || this.st === 3) o.turn(s, this, this.st ? 1 : -1); else if (this.st === 1) { o.ring(s, 30); if (this.hold_) o.gauge(s, D2(s, G.ptr.x, G.ptr.y) / 96); else o.out(s, G.scr(V(0, 0, .6))); } else { const h = G.scr(this.hole()); o.ring(h, 24, this.hold_); if (!this.hold_) { o.ring(s, 34, 1); o.link(s, h); o.text(s, '新的', 50); } } }
}
export class Union extends Fault { // 油管接头松脱
  constructor(k) { super({ k, view: k, drain: 2.2, fix: 3, label: '油压下降', cause: '油管接头松脱' }); } a() { return P(this.k, .72, 2.05, .62); } need() { return WR; } tip() { return ['u', '接头松了，油在往外喷。不拧紧，附近的缸会越来越热。']; } hint() { return [WR, '顺时针画圈，拧紧']; } part() { return G.e.cyls[this.k].nut; }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 34 * (1 - this.p * .7)) G.fx.oil(this.a(), 2, T(this.k).multiplyScalar(-1.4).add(V(0, .3, .8)), 2.2); }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, 1, 2); G.e.cyls[this.k].nut.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 5, 9, 15), 1.5); } } draw(o) { o.turn(o.at(this), this, 1); }
}
class Trace extends Fault { // 沿缝走焊：焊点按自己的速度追着焊枪，走太快就断弧
  init(pts) { const L = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / .035)); for (let j = 0; j < n; j++) L.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); } L.push(pts[pts.length - 1]); this.L = L; this.i = 0; this.dev = this.dn = 0; this.cut = 0; }
  need() { return WD; } a() { return this.at(Math.min(this.L.length - 1, Math.floor(this.i))); }
  down() { if (this.block && this.block()) { this.cut += .4; A.slip(); G.fx.spark(this.a(), 14, 4); return false; } A.zap(); G.weld = this; }
  hold(dt, x, y, rd) {
    this.idle = 0; const s = G.scr(this.a()), d = D2(s, x, y); if (d > 88 * G.fz) { this.cut += .7; A.slip(); G.note('断弧', this.a(), 1); G.drop(); return; } let best = this.i, bd = d; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 14); j++) { const e = D2(G.scr(this.at(j)), x, y); if (e < bd) { bd = e; best = j; } } this.dev += Math.min(40, bd) * rd; this.dn += rd; const i0 = Math.floor(this.i); this.i = Math.min(this.L.length - 1, this.i + clamp(best - this.i, 0, 28 * rd * quick())); for (let j = i0; j < Math.floor(this.i); j++) G.bead(this, j); const w = this.a(); if (Math.random() < rd * 50) G.fx.spark(w, 2, 3.4, [5, 5.5, 7]); if (Math.random() < rd * 12) G.fx.smoke(w, 1, .12, { a: .25 }); if (Math.random() < rd * 30) G.fx.pop(w, .16, [1.6, 2.2, 3]);
    if (this.i >= this.L.length - 1.01) { const m = this.dev / (this.dn || 1) / G.fz; this.end && this.end(); A.seat(); this.finish((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, this.cut), 2); }
  }
  up() { G.weld = null; } draw(o) { o.path(this); if (!G.weld) o.ring(o.at(this), 26, 1); }
}
export class Seam extends Trace { // 观察窗密封裂开，往外喷火；缸太烫焊不住
  constructor(k) { super({ k, view: k, drain: 4.6, fix: 6, label: '窗缝喷火', cause: '窗缝开裂', bz: .565 }); this.init([[-.285, 1.95], [-.285, 3.2], [.285, 3.2], [.285, 2.35]]); } par() { return G.e.cyls[this.k].g; } at(i) { const p = this.L[i]; return P(this.k, p[0], p[1], .6); } hotNow() { return G.e.cyls[this.k].temp > .82; }
  block() { if (this.hotNow()) { G.note('过热，焊不上', this.a(), 0); if (!G.hard) G.say('缸体过热，焊不上。得先喷冷却降温。', 'alert'); return true; } } tip() { return ['s', '窗缝裂了，要补焊。缸体过热时焊不上。']; } hint() { return this.hotNow() ? [CO, '过热焊不上，先降温'] : [WD, '沿虚线慢慢走，别断']; }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 26) G.fx.fire(this.at(Math.floor(lerp(this.i, this.L.length - 1, Math.random()))), 1, .7); }
}
export class Crack extends Trace { // 曲柄臂裂纹，镜头跟着曲轴一起转
  constructor(pts) { super({ view: 'crank', fix: 5, label: '曲柄臂开裂', cause: '曲柄臂开裂', bz: .262 }); this.init(pts); this.m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], .262)), false, 'catmullrom', .1), 50, .011, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .8, .08) })); this.m.userData.keep = 1; G.e.crank.add(this.m); } par() { return G.e.crank; } at(i) { const p = this.L[i]; return cr(p[0], p[1], .27); }
  tip() { return ['c', '画面跟住曲轴了，裂缝看着不动。']; } hint() { return [WD, '沿虚线慢慢走，别断']; } end() { G.e.crank.remove(this.m); } upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 8) G.fx.spark(this.at(Math.floor(rnd(this.i, this.L.length - 1))), 2, 1.5, [5, 1.6, .3]); }
}
export class Valve extends Fault { // 气门卡死：等摇臂到点，踩着节奏敲三下
  constructor(k, s) { super({ k, s, view: k, drain: 4.2, fix: 3, beat: 1, label: '单缸回火', cause: '气门卡死' }); this.n = this.er = 0; } born() { G.e.cyls[this.k].stuck = this.s; } a() { return P(this.k, this.s ? .34 : -.34, 3.96, .66); } need() { return HM; } tip() { return ['v', '摇臂卡死了，要跟着它的节奏敲三下。']; } hint() { return [HM, `红圈缩到底时敲，还差${['三', '两', '一'][this.n] || '一'}下`]; } part() { return G.e.cyls[this.k].rock[this.s]; }
  puff() { G.fx.fire(P(this.k, -.3, 3.3, -1.1), 6, 1.6); A.nz(.18, 500, .7, .5, 120); } phase() { return mod(G.e.cyls[this.k].ph - (this.s ? .25 : .75), 1); }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) / Math.max(.2, G.rps * G.slow), p = this.a(); G.swing = 1; if (e < .20 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(e < .1 ? 1 : .7); G.fx.spark(p, 18, 4.5); G.shake = 6; if (this.n >= 3) { G.e.cyls[this.k].stuck = null; const m = this.er / 3; this.finish(m < .075 ? 4 : m < .125 ? 3 : 2, 1.5); } else G.note(e < .1 ? '准' : '稍偏', p, e < .1 ? 4 : 2); } else { this.bad += .34; A.slip(); G.combo = 0; G.note(f < .5 ? '晚了' : '早了', p, 1); G.sink(8); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, 3, Math.min(f, 1 - f) / Math.max(.2, G.rps) < .13); }
}
export class Fire extends Fault { // 起火：冷却喷雾，远近都能喷
  constructor(k) { super({ k, view: k, drain: 5, fix: 2, label: '起火', cause: '起火' }); this.hp = 1; } a() { return P(this.k, 0, 3.15, .8); } need() { return CO; } hit(x, y) { return super.hit(x, y) + 30; } down() { return false; } tip() { return ['f', '起火了，要先灭。离远些也喷得到。']; } hint() { return [CO, '按住，喷到火灭']; }
  wet(dt) { this.idle = 0; this.touched = 1; this.hp -= dt * .8 * quick(); if (Math.random() < .4) G.fx.steam(this.a(), 2, { s1: 1.1, a: .5 }); if (this.hp <= 0) { G.e.cyls[this.k].over = 0; this.finish(qt(this.t, 8, 14, 24)); A.nz(.5, 3000, .6, .5, 700, 'highpass'); } }
  upd(dt) { super.upd(dt); if (this.done) return; this.hp = Math.min(1, this.hp + dt * .06); for (let i = 0; i < 2; i++) if (Math.random() < dt * 34 * (.4 + this.hp)) G.fx.fire(P(this.k, rnd(-.4, .4), rnd(2.2, 3.7), rnd(.5, .8)), 1, .9 + this.hp * .7); if (Math.random() < dt * 9) G.fx.smoke(P(this.k, rnd(-.3, .3), 3.7, .6), 1, .03); } draw(o) { if (this.touched) o.gauge(o.at(this), 1 - this.hp, 44); else o.ring(o.at(this), 40, 1); }
}
export class Bolt extends Fault { // 盖板螺栓：对角拆装评价更高
  constructor(i, out) { super({ i, out, view: 'front', label: out ? '拆开前盖' : '装回前盖', rad: 54 }); this.b = G.e.bolts[i]; if (!out) { this.b.visible = true; this.b.position.z = this.b.userData.z + .3; } } a() { const a = this.b.userData.a; return V(Math.cos(a) * 1.29, Math.sin(a) * 1.29, .8); } need() { return WR; } tip() { return this.out ? ['b0', '六颗螺栓，按对角顺序拆，前盖受力才均匀。'] : ['b1', '还是按对角拧，前盖才压得平。']; } hint() { return [WR, this.out ? '逆时针画圈，拧下来' : '顺时针画圈，拧紧']; } part() { return this.b; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, this.out ? -1 : 1, 1.15); this.b.rotation.z += this.out ? d : -d; this.b.position.z = this.b.userData.z + (this.out ? this.p : 1 - this.p) * .3; if (this.p < 1) return; const ok = G.boltN % 2 === 0 || mod(this.i - G.lastBolt, 6) === 3; G.boltN++; G.lastBolt = this.i; if (this.out) { this.b.visible = false; A.clink(); G.fx.spark(this.a(), 6, 2); } else A.seat(); this.finish(ok ? 4 : 3, .5); } draw(o) { o.turn(o.at(this), this, this.out ? -1 : 1, 24); }
}
export class Door extends Fault { // 前盖像舱门一样开合
  constructor(out) { super({ out, view: 'front', label: out ? '拆开前盖' : '装回前盖', rad: 60 }); } a() { return this.out ? V(1.0, 0, .9) : V(-1.55, 0, 1.0); } need() { return PL; } tip() { return null; } hint() { return [PL, this.out ? '夹住把手，往左拉开' : '夹住盖沿，往右合上']; } part() { return this.out ? G.e.knob : null; } down(x) { this.x0 = x; this.o0 = G.e.open; A.creak(); G.grip = { pull: 1 }; }
  move(x) { this.idle = 0; const k = G.scr(V(0, 0, .6)).k * 1.9, v = clamp(this.o0 + (this.x0 - x) / k); G.e.open = v; if (this.out ? v > .82 : v < .1) { G.tween(G.e, 'open', this.out ? 1 : 0, .25); A.clang(.6); G.shake = 6; this.finish(qt(this.tw, 2.5, 5, 9)); } } up() { if (!this.done) G.tween(G.e, 'open', this.out ? 0 : 1, .4); } draw(o) { const s = o.at(this); o.ring(s, 34, 1); if (G.held !== this) o.arrow(s, this.out ? Math.PI : 0, 90); }
}
export class Shard extends Fault { // 齿间的碎片跟着行星架转，瞅准了夹出来
  constructor(i) { super({ i, view: 'front', drain: 2, fix: 2, label: '齿间有碎片', cause: '碎片卡在齿间', rad: 56 }); this.f = i * TAU / 3; this.m = new THREE.Mesh(new THREE.TetrahedronGeometry(.13), new THREE.MeshStandardMaterial({ color: 0xffb070, metalness: 1, roughness: .3, emissive: 0xff3a08, emissiveIntensity: .8 })); this.m.scale.set(1.5, .6, .9); this.m.position.set(Math.cos(this.f) * .97, Math.sin(this.f) * .97, .15); this.m.castShadow = true; this.m.userData.keep = 1; G.e.carrier.add(this.m); }
  a() { return G.e.carrier.localToWorld(V(Math.cos(this.f) * .97, Math.sin(this.f) * .97, .2)); } need() { return PL; } tip() { return ['g', '碎片卡在齿间，跟着齿轮转，一直打火星。']; } hint() { return [PL, '跟上夹住，往外拉']; } down() { this.hd = true; this.ht = this.q = 0; A.grab(); G.grip = { pull: 1 }; }
  hold(dt, x, y) { this.idle = 0; this.ht += dt; this.q = D2(G.scr(this.a()), x, y) / (92 * Math.min(1.2, G.fz)); if (this.q >= 1) { A.pull(); A.clink(); G.fx.spark(this.a(), 26, 5); G.shake = 6; this.finish(qt(this.t, 14, 24, 40), 1.5); G.e.carrier.remove(this.m); } else if (this.ht > 2.4) { G.drop(); this.hd = false; this.bad += .5; A.slip(); G.note('滑脱', this.a(), 1); } } up() { this.hd = false; }
  upd(dt) { super.upd(dt); if (this.done) return; if (Math.random() < dt * 16) G.fx.spark(this.a(), 2, 2.6); if ((this.ck = (this.ck || 0) + dt) > .42) { this.ck = 0; A.nz(.03, 2100, 4, .22); } } draw(o) { const s = o.at(this); if (this.hd) o.gauge(s, this.q); else { o.ring(s, 30, 1); o.out(s, G.scr(V(0, 0, .5))); } }
}
export class Dry extends Fault { // 轴承干磨：油嘴跟着轴心走
  constructor(i) { super({ i, view: 'front', drain: 1.2, fix: 2.5, label: '轴承干磨', cause: '轴承缺油', rad: 48 }); this.pm = G.e.planets[i].userData.mt; this.on = this.al = 0; } a() { const f = this.i * TAU / 3; return G.e.carrier.localToWorld(V(Math.cos(f) * .66, Math.sin(f) * .66, .24)); } need() { return OI; } tip() { return ['o', '轴承缺油，在冒烟。']; } hint() { return [OI, '按住，跟着轴心走']; } part() { return G.e.planets[this.i]; } down() { }
  hold(dt, x, y, rd) { this.idle = 0; this.ok = D2(G.scr(this.a()), x, y) < 46 * G.fz; this.al += rd; if (this.ok) { this.on += rd; this.p = Math.min(1, this.p + rd * quick() / 1.25); if (Math.random() < rd * 26) G.fx.oil(this.a(), 1, V(0, -.2, .5), 1); } else this.p = Math.max(0, this.p - rd * .15); if (this.p >= 1) { this.pm.emissive.setRGB(0, 0, 0); A.seat(); const k = this.on / this.al; this.finish(k > .86 ? 4 : k > .62 ? 3 : 2); } } up() { this.ok = false; }
  upd(dt) { super.upd(dt); if (this.done) return; this.pm.emissive.setRGB(.34 * (1 - this.p), .035 * (1 - this.p), 0); if (Math.random() < dt * 9 * (1 - this.p)) G.fx.smoke(this.a(), 1, .06, { s1: .4, a: .35 }); } draw(o) { const s = o.at(this); if (G.held === this) o.gauge(s, this.p); else o.ring(s, 26, 1); }
}
export class Cap extends Fault { // 拔掉铜帽，齿轮组整个抽出来
  constructor() { super({ view: 'front', label: '拆下齿轮组', rad: 60 }); this.q = 0; } a() { return V(0, 0, .72); } need() { return PL; } tip() { return null; } hint() { return [PL, '夹住铜帽，往外拉']; } part() { return G.e.cap; } down() { A.grab(); G.grip = { pull: 1 }; } move(x, y) { this.idle = 0; this.q = D2(G.scr(this.a()), x, y) / (130 * Math.min(1.2, G.fz)); if (this.q >= 1) { G.tween(G.e, 'gearOut', 1, 1.1); A.pull(); A.creak(); this.finish(4); } } draw(o) { const s = o.at(this); if (G.held === this) o.gauge(s, this.q, 44); else o.ring(s, 40, 1); }
}
export class Gate extends Fault { // 对正时：曲轴黄点转到正上方时敲两下
  constructor() { super({ view: 'front', beat: 1, label: '装回齿轮组', rad: 74 }); this.n = this.er = 0; } a() { return V(0, 1.17, G.e.gears.position.z + .2); } need() { return HM; } hint() { return [HM, `黄点到正上方时敲，还差${this.n ? '一' : '两'}下`]; } f() { return mod(G.e.ang - Math.PI, TAU) / TAU; }
  down() { const f = this.f(), e = Math.min(f, 1 - f) / Math.max(.2, G.rps * G.slow); G.swing = 1; if (e < .22 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(1); G.shake = 12; G.fx.spark(this.a(), 30, 5); G.tween(G.e, 'gearOut', this.n > 1 ? 0 : .17, .16); if (this.n > 1) this.finish(this.er / 2 < .09 ? 4 : this.er / 2 < .15 ? 3 : 2, 2); else G.note('到位一半，再敲', this.a(), 3); } else { this.bad += .34; A.slip(); G.note(f < .5 ? '晚了' : '早了', this.a(), 1); G.sink(12); } return false; }
  draw(o) { const z = this.a().z, c = G.scr(V(0, 0, z)), s = o.at(this); const q = this.f(); o.orbit(c, D2(c, s.x, s.y), TAU / 4 - G.e.ang + Math.PI, s, Math.min(q, 1 - q) / Math.max(.2, G.rps) < .13); o.pips(s, this.n, 2); }
}

// ================= 一趟飞行 =================
const over = f => () => f.done, clear = (...a) => () => (a.length ? a : G.faults).every(f => f.done), pickK = (...a) => a[Math.floor(Math.random() * a.length)];
function* mission() {
  const e = G.e, H = G.hard; yield 2.4; G.say('九缸运转正常。前面是雷雨区，翻过山脊就能降落。', 'calm'); yield 4.2;
  // 一、单缸熄火
  G.strike(); yield .15; const a = G.add(new Plug(pickK(1, 2, 7, 8))); yield 1.4; G.say(H ? '一个缸熄火了。' : '有个缸熄火了！点右上角点火环上灭掉的那个。', 'alert'); if (H) { yield 2; G.add(new Union(mod(a.k + 4, 9))); } yield clear(); yield .6; G.say('恢复点火，九缸齐。', 'joy'); yield 3;
  // 二、降温没用，要找漏油
  const k2 = pickK(3, 6), b = G.add(new Union(k2)); e.cyls[k2].temp = Math.max(e.cyls[k2].temp, .72); yield 4.5; A.alarm(); G.say('油压在掉，有一片缸开始发红。', 'alert'); let t = 0; yield d => (t += d) > 9 || b.done; if (!b.done && !H) G.say('只降温还会再热。附近有个油管接头在漏，得拧紧它。', 'alert'); yield d => (t += d) > 13 || b.done; G.add(new Valve(mod(k2 + 5, 9), 0)); if (H) G.add(new Plug(mod(k2 + 2, 9))); yield 1; G.say(H ? '又一个缸熄火。' : '又一个缸熄火，还在回火。是气门卡死了。', 'alert'); yield clear(); yield 2.2;
  // 三、三处一起坏
  G.strike(); const k3 = pickK(0, 1, 8); e.cyls[k3].temp = 1.12; G.add(new Seam(k3)); G.add(new Fire(k3)); yield 1.2; G.say('被雷击中！窗缝裂了，还在烧！', 'panic'); A.alarm(); yield 5; G.strike(); G.add(new Plug(mod(k3 + 3, 9))); yield 3; G.add(new Union(mod(k3 + 6, 9))); if (H) { yield 2; G.add(new Valve(mod(k3 + 5, 9), 1)); } yield 1; G.say('又坏了两处。先修哪个，听你的。', 'alert'); yield clear(); G.say('外面的都修好了。', 'joy'); yield 2.6;
  // 四、故障在内部
  G.vib = 1; A.burst(); G.shake = 12; yield 1.2; G.lastBolt = null; G.boltN = 0; e.bolts.forEach((_, i) => G.add(new Bolt(i, true))); G.say('转速还在抖，故障在内部。点中间靠近，得拆前盖。', 'alert'); yield clear(); yield over(G.add(new Door(true))); yield .5; [new Shard(0), new Shard(1), new Dry(2), new Dry(0)].forEach(x => G.add(x)); yield 5; G.strike(); G.dark = 1; yield .7; G.say('工作灯灭了，只剩头灯。', 'panic'); G.add(new Valve(pickK(2, 4, 6), 1)); yield clear(); G.dark = 0; A.zap(); yield 1.4;
  // 五、停机的十几秒
  G.say('还在抖……是曲柄臂裂了。得拆齿轮组，一拆九个缸全停。', 'panic'); A.alarm(); yield 3; const c = G.add(new Cap()); if (!H) G.say('你准备好了，就拔中间的铜帽。', 'alert'); yield over(c); yield .5; G.gearsIn = false; A.dead(); G.shake = 14; yield .9; G.go('crank', 1.3); G.say('九缸全停。现在只靠风推着螺旋桨，要快！', 'panic');
  yield over(G.add(new Crack([[-.86, -.36], [-.62, -.30], [-.52, -.46], [-.24, -.34], [-.10, -.54], [.02, -.52]]))); G.say('还有一条裂纹！', 'panic'); yield over(G.add(new Crack([[.12, -.98], [.20, -.76], [.06, -.62], [.30, -.44], [.52, -.52], [.80, -.36]]))); G.vib = 0; yield .4; G.go('front', .9); G.tween(e, 'gearOut', .44, .9); yield .9; const g = G.add(new Gate()); G.say('齿轮组要对正才装得回去。黄点转到正上方时，用铁锤敲。', 'alert'); yield over(g); yield .25; G.gearsIn = true; e.cyls.forEach(q => q.temp = Math.min(q.temp, .5)); G.flash = .7; A.burst(); G.shake = 16; G.rps = 1.3; G.say('点火了！九个缸全部恢复！', 'joy'); yield 2.4;
  // 六、翻山
  G.say('山脊就在前面。前盖还没装回去！', 'alert'); yield over(G.add(new Door(false))); yield .3; G.lastBolt = null; G.boltN = 0; e.bolts.forEach((_, i) => G.add(new Bolt(i, false))); yield 4; const k6 = pickK(3, 5); G.strike(); e.cyls[k6].temp = 1.1; G.add(new Fire(k6)); G.add(new Union(k6)); if (H) G.add(new Plug(mod(k6 + 4, 9))); yield 1; G.say(`${k6 + 1} 号缸又起火了！`, 'panic'); yield clear(); yield 1; G.say('翻过去了！山脊在我们下面！', 'joy'); G.win();
}

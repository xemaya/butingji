// 演示：约五十八秒，用正在转的真模型演一遍。start() 开始，stop() 停，active 表示正在演；点一下或按任意键提前结束
import { V, TAU, clamp, lerp, sm, rnd, damp } from '../kit.js';
import L from './layout.js';
import { U } from './glsl.js';
import { SILL } from './sim.js';
import { S as A } from './audio.js';
const E = (k, p = 2) => k < .5 ? Math.pow(2 * k, p) / 2 : 1 - Math.pow(2 - 2 * k, p) / 2, pt = (P, k) => { const n = P.length - 1, x = clamp(k) * n, i = Math.min(n - 1, x | 0), t = x - i, g = j => P[clamp(j, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return V(...[0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); };
const Q = L.comps.map(c => c.c), DARK = [0, 0, 0, 0, 0, 0], ALL = [1, 1, 1, 1, 1, 1], up = (T, t) => T.map(a => +(t > a)), hit = (S, k, on) => on && !S.did[k] && (S.did[k] = 1);
// 配电舱右上方那条裂缝，和游戏里的同一处
const [AN, RR] = L.rift[0], CK = AN.map((a, i) => { const x = Math.cos(a * Math.PI / 180) * RR[i], y = Math.sin(a * Math.PI / 180) * RR[i], z = -Math.sqrt(L.comps[0].ri ** 2 - x * x - y * y), n = V(x, y, z).normalize().multiplyScalar(-.03); return [Q[0][0] + x + n.x, Q[0][1] + y + n.y, z + n.z]; }), at = k => pt(CK, k), MID = at(.5);
const spray = (q, len) => ({ p: MID.clone(), n: V(Q[0][0] - MID.x, Q[0][1] - MID.y, 0).normalize().multiplyScalar(.8).add(V(0, .05, .8)).normalize(), q, len: 24 * .0125 * len });
// 每个镜头：时长 d，f(k 进度 0–1, s 画面状态, t 秒, S) 每帧改 s；v 是竖屏的机位，接在 f 后面改
const REEL = [
  { d: 7.4, f(k, s, t, S) { // 一片黑，先亮一盏探照灯
      s.pos = pt([[10.2, -.9, 6.4], [9.2, -.1, 8.2], [7.2, .7, 10.2]], E(k, 1.5)); s.look = pt([[5.3, 1.7, 0], [4.7, 1.4, 0], [3.6, .7, 0]], E(k, 1.5)); s.fov = 38; s.on = DARK; s.run = .15; s.ex = lerp(.015, .14, sm(.45, 1, k)); s.q = [1.0, 2.9, 3.5, 4.1, 4.9].map(a => sm(a, a + .05, t) * (t < a + .55 ? Math.sin(t * 61 + a * 9) > -.2 ? 1 : .25 : 1)); s.fade = 1 - sm(0, .9, t); s.lv = [.03, .02, .04, .12, 0]; for (const [i, a] of [[0, 1.0], [1, 2.9], [2, 3.5], [3, 4.1], [4, 4.9]]) if (hit(S, 'f' + i, t > a)) A.lamp(true); if (hit(S, 'g', t > .2)) A.groan(.7); },
    v(k, s) { s.pos = pt([[8.6, 1.2, 12.8], [7.9, 1.0, 14.4], [6.0, .6, 16.4]], k); s.look = pt([[5.2, 1.1, 0], [4.8, .8, 0], [3.6, .3, 0]], k); } },
  { d: 7.8, f(k, s, t) { // 一舱一舱亮起来
      const q = E(k, 1.5); s.pos = pt([[-4.7, 2.0, 5.0], [-2.6, .9, 6.4], [.9, -.1, 9.0], [.75, .7, 15.6]], q); s.look = pt([[-3.0, 1.25, 0], [-1.8, .4, 0], [.6, -.05, 0], [.35, -.05, 0]], q); s.on = up([.4, 1.35, 2.2, 3.1, 4.2, 4.9], t); s.run = lerp(.2, 1, sm(.2, .8, k)); s.ex = lerp(.10, .62, sm(.15, 1, k)); s.lv = [.03, .02, .04, .12, 0]; },
    v(k, s) { const q = E(k, 1.6); s.pos = pt([[-3.4, .6, 9.4], [-1.6, .3, 9.4], [1.4, .1, 11.5], [.5, .5, 25]], q); s.look = pt([[-3.0, .1, 0], [-1.4, 0, 0], [1.6, 0, 0], [.2, .1, 0]], q); }, tags: [[.8, 2.6, '配电舱', [Q[0][0] + .86, Q[0][1] - .72, .3], 1], [1.8, 3.6, '气舱', [-.3, 2.05, .5], 1], [2.7, 4.6, '推进舱', [-3.0, -2.0, .5], 0], [3.6, 5.6, '泵舱', [-.3, -2.0, .5], 0], [4.7, 7.0, '载人球', [2.78, 1.1, .5], 1]] },
  { d: 6.4, f(k, s, t, S) { // 主阀：四颗螺栓退出来，护板转开，里面的分配盘在走
      s.pos = pt([[-.35, .75, 3.1], [-1.0, .45, 2.75], [-1.45, .12, 2.15]], E(k, 1.6)); s.look = pt([[-1.7, 0, .55], [-1.6, 0, .45], [-1.62, -.02, .35]], k); s.fov = 34; s.un = sm(.3, 1.5, t); s.open = E(clamp((t - 1.35) / 1.7), 2.4); s.disc = 1.0; s.ex = .62; s.torch = V(-1.62, -.02, .3); s.hi = 1.35 * sm(1.7, 2.6, t) * (1 - .45 * sm(2.8, 5, t)); s.R = .8; s.lv = [.03, .02, .04, .14, 0]; if (hit(S, 'o', t > 1.4)) A.groan(.35); if (hit(S, 'p', t > 3.0)) A.bang(.4); },
    v(k, s) { s.pos = pt([[-.7, .7, 5.0], [-1.2, .4, 4.7], [-1.5, .1, 4.2]], k); }, tags: [[3.1, 6.1, '分配盘', [-1.36, .29, .42], 1]] },
  { d: 6.0, f(k, s, t) { // 贴着泵舱的玻璃走一段
      s.pos = pt([[1.05, -.50, 2.75], [.35, -.72, 2.85], [-.45, -1.05, 3.0]], E(k, 1.3)); s.look = pt([[-.05, -.86, -.1], [-.08, -1.02, -.1], [-.20, -1.28, -.1]], k); s.fov = 36; s.ex = .5; s.run = 1.15; s.lv = [.03, .02, .06, lerp(.30, .36, k), 0]; s.slosh = .10; },
    v(k, s) { s.pos = pt([[.5, -.4, 5.2], [.0, -.9, 5.0], [-.5, -1.4, 5.0]], k); s.look = pt([[-.2, -1.0, 0], [-.2, -1.25, 0], [-.25, -1.4, 0]], k); }, tags: [[1.0, 4.6, '三缸柱塞泵', [.28, -.62, -.10], 1]] },
  { d: 9.0, f(k, s, t, S) { // 裂了：水涨起来，漫过门槛，流进隔壁
      const l = t < .9 ? .03 : lerp(.05, .63, Math.pow(clamp((t - .9) / 7.0), .85)); s.pos = pt([[-3.5, 1.7, 4.3], [-2.9, 1.65, 3.6], [-2.1, 1.55, 3.7], [-1.45, 1.35, 4.5]], E(k, 1.5)); s.look = pt([[-2.95, 1.4, 0], [-2.8, 1.35, 0], [-2.0, 1.25, 0], [-1.6, 1.2, 0]], E(k, 1.5)); s.ex = .42; s.run = 1 - .35 * k; s.lv = [l, .02 + .16 * sm(6.0, 9, t), .05, .3, 0]; s.jet = t > .9 ? clamp((t - .9) * 5) * 1.15 : 0; s.pour = l > SILL ? Math.min(.10, (l - SILL) * 1.4) : 0; s.shake = t > .9 ? 2.5 * Math.exp(-(t - .9) * 1.1) + .4 : 0; if (hit(S, 'b', t > .9)) { S.crack(); A.burst(); A.buckle(); S.G.m.slosh = 1; S.G.rv = .5; S.G.flash = .25; } },
    v(k, s) { s.pos = pt([[-3.3, 1.9, 8.6], [-2.9, 1.7, 7.6], [-2.1, 1.5, 7.8], [-1.6, 1.3, 9.4]], k); s.look = pt([[-3.0, 1.35, 0], [-2.8, 1.3, 0], [-1.95, 1.25, 0], [-1.6, 1.2, 0]], k); }, tags: [[1.5, 4.0, '耐压壳裂缝', () => MID, 1], [5.6, 8.6, '门槛', [-1.30, 1.36, .10], 0]] },
  { d: 6.8, f(k, s, t, S) { // 短路，断电。只剩应急灯和一束手电
      const T = [.35, .62, .95, 1.15, 1.75, .8]; s.on = T.map(a => +(t < a)); s.red = sm(1.9, 3.2, t); s.run = lerp(1, .06, sm(.3, 1.6, t)); s.ex = lerp(.38, .05, sm(.3, 1.9, t)); s.q = [0, 1, 2, 3, 4].map(i => +(t < 1.9 + i * .10)); s.pos = pt([[.9, .5, 15.2], [.3, .5, 13.6], [-1.1, .8, 9.6], [-2.1, 1.3, 6.4]], E(k, 1.7)); s.look = pt([[.35, -.05, 0], [.1, .0, 0], [-1.5, .4, 0], [-2.6, 1.2, 0]], E(k, 1.7)); s.torch = pt([[4.6, -.8, 0], [3.1, .3, 0], [.6, -1.1, 0], [-1.4, .2, .4], [-2.7, 1.5, 0]], sm(2.5, 6.6, t)); s.hi = 1.7 * sm(2.5, 2.9, t); s.R = 1.5; s.lv = [.64, .20, .05, .3, 0]; s.jet = .8; s.pour = .06; if (hit(S, 'z', t > .33)) { A.blackout(); S.G.flash = .55; S.G.fx.spark(V(-2.55, 1.55, .1), 46, 3.2, [6, 6, 7]); } if (hit(S, 'n', t > 1.95)) A.groan(1.1); },
    v(k, s) { s.pos = pt([[.6, .5, 25], [.2, .5, 22], [-1.4, .6, 15], [-2.5, 1.2, 10]], E(k, 1.6)); } },
  { d: 5.8, f(k, s, t, S) { // 摸黑补焊，水一点点止住
      const w = clamp((t - .7) / 4.0); s.on = DARK; s.red = 1; s.run = .05; s.ex = .05; s.q = DARK; s.pos = pt([[-3.5, 1.95, 3.6], [-3.05, 1.95, 3.0], [-2.75, 1.9, 2.75]], E(k, 1.4)); s.look = pt([[-2.55, 1.75, -.1], [-2.45, 1.75, -.1], [-2.40, 1.78, -.1]], k); s.fov = 34; s.torch = at(w).add(V(-.1, -.05, 0)); s.hi = .55; s.R = .8; s.lv = [.62, .22, .05, .3, 0]; s.jet = .75 * (1 - w); s.weld = t > .7 && t < 4.7 ? w : null; },
    v(k, s) { s.pos = pt([[-3.2, 2.0, 6.0], [-2.9, 1.95, 5.4], [-2.7, 1.9, 5.1]], k); } },
  { d: 10.2, f(k, s, t, S) { // 灯一舱一舱回来，抛掉压载，往亮处浮
      s.on = up([.35, .75, 1.15, 1.55, 2.1, 1.35], t); s.red = 1 - sm(.2, 1.6, t); s.run = sm(.4, 2.6, t) * 1.25; s.q = [1.1, 1.3, 1.5, 1.7, 1.9].map(a => +(t > a)); s.dy = .80 * sm(3.4, 9.0, t); s.vy = lerp(.1, -2.6, sm(3.2, 6.0, t)); s.ex = lerp(.08, 1, sm(.6, 4.5, t)); s.iron = clamp((t - 2.9) / 2.3); s.lv = [.62, .22, .05, .3, 0].map(v => lerp(v, .015, sm(.8, 7.5, t))); s.pos = pt([[-3.4, -2.4, 9.4], [-2.5, -3.3, 9.6], [-.6, -2.4, 12.8], [.9, -1.0, 16.0]], E(k, 1.7)); s.look = pt([[-2.0, -.9, 0], [-1.3, -1.9, 0], [-.1, -.6, 0], [.35, .0, 0]], E(k, 1.7)); s.fade = sm(9.2, 10.1, t); if (hit(S, 'l', t > .33)) A.lamp(true); if (hit(S, 'i', t > 2.85)) { A.release(); S.G.m.slosh = .8; } if (hit(S, 'w', t > 4.6)) A.win(); },
    v(k, s) { s.pos = pt([[-2.9, -1.6, 13.5], [-2.4, -2.2, 15.5], [2.2, -2.4, 21], [12.5, -1.8, 31]], E(k, 1.6)); s.look = pt([[-1.9, -.6, 0], [-1.5, -.9, 0], [-.4, -.3, 0], [-.15, -.1, 0]], E(k, 1.6)); }, tags: [[1.7, 3.6, '压载铁', [-.12, -3.1, .3], 1]] },
];
export class Show {
  constructor(c) { this.c = c; this.G = c.G; this.active = false; this.dur = REEL.reduce((a, r) => a + r.d, 0); this.did = {}; }
  start() {
    const { G, view, ui } = this.c; if (this.active) return; A.start(); G.menu(); ui.st('show'); this.active = true; this.t = 0; this.i = -1; this.did = {}; this.lb = 0; this.pr = 0; this.cv = document.getElementById('ov'); const b = G.boat; b.fo = { on: DARK, red: 0, run: 0 }; b.pw.fill(0); view.ov = { vy: .2, dy: 0 }; view.S.uDy.value = 0; G.fx.a.length = 0; U.uRd.value.fill(0); b.hinge.attach(b.n.floodw);
  }
  stop() {
    if (!this.active) return; const { G, view, ui, cam } = this.c, b = G.boat; this.active = false; b.fo = view.ov = null; b.root.attach(b.n.floodw); b.pw.fill(1); view.u.lb.value = view.u.bl.value = 0; view.S.uDy.value = 0; U.uFq.value.fill(1); U.uHi.value = 0; U.uAp.value[0].w = 0; G.sim.lv.fill(0); G.shake = G.flash = 0; A.quiet(); G.fx.a.length = 0; cam.up.set(0, 1, 0); G.menu(); ui.st('menu'); this.cv.getContext('2d').clearRect(0, 0, this.cv.width, this.cv.height); this.onend && this.onend();
  }
  crack() { this.G.boat.crack(Array.from({ length: 24 }, (_, i) => at(i / 23))); this.bi = 0; }
  step(dt) {
    const { G, view, cam, beam, pour } = this.c, b = G.boat, m = G.m; this.t += dt; G.now += dt; let i = 0, t = this.t; while (i < REEL.length && t >= REEL[i].d) t -= REEL[i++].d; if (i >= REEL.length) { this.stop(); return; }
    const R = REEL[i], k = t / R.d, cut = i !== this.i; this.i = i; const s = { fov: 36, on: ALL, red: 0, run: 1, ex: .6, q: [1, 1, 1, 1, 1], lv: DARK, jet: 0, pour: 0, torch: null, hi: 0, R: 1, weld: null, open: 0, un: 0, disc: .35, iron: 0, vy: .22, dy: 0, fade: 0, shake: 0, slosh: 0 }; R.f(k, s, t, this); const as = G.w / G.h, tall = as < 1 && R.v; if (tall) R.v(k, s, t, this);
    // 机器：转速跟着供电走，声音跟着柱塞走
    const r = this.pr = cut ? s.run : damp(this.pr, s.run, 3, dt), a0 = m.pump; m.pump += r * dt * .9; m.motor += r * dt * 2.4; m.disc += r * s.disc * dt * .32; G.mr = r; G.pr = r * .9; m.open = s.open; m.iron = s.iron; m.slosh = Math.max(m.slosh * Math.exp(-dt * .5), s.slosh); G.rv = (G.rv || 0) + (-m.roll * 5 - (G.rv || 0) * .9) * dt; m.roll += G.rv * dt * .12; for (let j = 0; j < 3; j++) if (Math.floor(a0 - j / 3) !== Math.floor(m.pump - j / 3) && r > .2) A.thump(j, .5 + .3 * r); G.flash *= Math.exp(-dt * 5.5);
    for (let j = 0; j < 4; j++) { const o = b.n['bolt' + j], q = clamp(s.un * 1.9 - j * .28); o.visible = q < 1; o.position.z = o.userData.p0.z + q * .30; o.rotation.z = -q * 11; } if (cut) for (let j = 0; j < 6; j++) b.pw[j] = s.on[j]; b.fo.on = s.on; b.fo.red = s.red; b.fo.run = r; for (let j = 0; j < 5; j++) G.sim.lv[j] = s.lv[j];
    // 水：裂缝喷出来的，漫过门槛的
    if (s.jet > .02) { const j = spray(s.jet, clamp(s.jet)); G.fx.jet(j, dt, view.jet('show', j, 0, G, dt), U.uSy.value[0]); } if (s.pour) pour(0, s.pour, dt); view.ov.vy = s.vy; view.ov.dy = s.dy; if (cut) view.S.uDy.value = s.dy; G.fx.step(dt); view.water(G, dt);
    // 镜头：竖屏有自己的机位；方一点的窗口往后退；轻微手持感
    const mu = !tall && as < 1.5 ? 1.5 / as : 1, p = s.pos.clone().sub(s.look).multiplyScalar(mu).add(s.look), T = this.t, hs = .0016 * s.pos.distanceTo(s.look); p.x += Math.sin(T * .9) * hs; p.y += Math.sin(T * 1.27 + 1) * hs; const j = s.shake * .004; p.x += rnd(-j, j); p.y += rnd(-j, j); cam.position.copy(p); cam.clearViewOffset(); cam.fov = s.fov; cam.aspect = as; cam.updateProjectionMatrix(); cam.lookAt(s.look); cam.updateMatrixWorld(); const D = G.dist = p.distanceTo(s.look); b.frame(G, dt);
    // 灯：外面的天光、五盏探照灯、手电、焊弧
    U.uEx.value = cut ? s.ex : damp(U.uEx.value, s.ex, 6, dt); for (let j = 0; j < 5; j++) U.uFq.value[j] = s.q[j] * Math.max(.75, s.ex); U.uHi.value = s.hi; if (s.torch) beam(s.torch, p.distanceTo(s.torch), s.R, cut ? 9 : dt); const a = U.uAp.value[0]; if (s.weld != null) { const w = at(s.weld); a.set(w.x, w.y, w.z + .10, rnd(.35, 1.0)); G.fx.arc(w, dt, false); const n = s.weld * 46 | 0; while (this.bi <= n) b.bead(at(this.bi++ / 46), G.now); } else a.w = a.w < .01 ? 0 : a.w * Math.exp(-dt * 22); U.uAp.value[1].w = 0;
    A.loop('sea', .5, 110); A.loop('jet', clamp(s.jet)); A.loop('jetlow', s.jet * .4); A.loop('fall', s.pour * 9); A.loop('weld', s.weld != null ? 1 : 0); A.loop('fan', s.on[1] * .5 * r); A.motor(r * .9, 0);
    const z = view.u; this.lb = damp(this.lb, as > 1.35 ? Math.min(.115, Math.max(0, .5 * (1 - as / 2.35))) : 0, 3, dt); z.lb.value = this.lb; z.bl.value = s.fade; z.t.value = G.now; z.fc.value = 0; z.dg.value = 0; z.fl.value = G.flash * G.flash * .16; z.hx.value = damp(z.hx.value, 1 - s.ex, 5, dt); this.s = s; this.R = R; this.lt = t;
  }
  // 叠字：零件名，一根细线指过去
  draw() {
    if (!this.active || !this.s) return; const G = this.G, g = this.cv.getContext('2d'), d = this.cv.width / G.w, z = Math.max(13, Math.min(17, G.h * .021)), t = this.lt; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, G.w, G.h); g.textBaseline = 'middle'; g.font = `500 ${z}px "Noto Sans SC",sans-serif`;
    for (const [a, b, s, w, side] of this.R.tags || []) {
      const o = sm(a, a + .5, t) * (1 - sm(b - .4, b, t)); if (o < .01) continue; const p = G.scr(typeof w === 'function' ? w(this) : V(...w)), l = Math.min(G.w * .08, 84), W = g.measureText(s).width, ok = x => x > 0 ? p.x + l * 1.25 + W < G.w - 20 : p.x - l * 1.25 - W > 20, w0 = side ? 1 : -1, x = ok(w0) ? w0 : ok(-w0) ? -w0 : 0, hy = G.h * this.lb + z * 1.6; if (p.x < 0 || p.x > G.w || p.y < hy - z || p.y > G.h - hy + z) continue;
      const q = sm(a, a + .7, t), y = clamp(p.y - l * (x ? .5 : 1.7), hy, G.h - hy), ax = x ? p.x + x * l * 1.25 : clamp(p.x, 20 + W / 2, G.w - 20 - W / 2), mx = lerp(p.x, x ? ax - x * 22 : p.x, q), my = lerp(p.y, x ? y : y + z, q); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 7; g.strokeStyle = `rgba(233,238,228,${o * .8})`; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y, 3, 0, TAU); g.moveTo(p.x + (mx - p.x) * .04, p.y + (my - p.y) * .04); g.lineTo(mx, my); if (x && q > .9) g.lineTo(ax, y); g.stroke(); g.textAlign = x > 0 ? 'left' : x ? 'right' : 'center'; g.fillStyle = `rgba(242,245,237,${o * sm(.5, 1, q)})`; g.fillText(s, ax + x * 8, y); g.shadowBlur = 0;
    }
  }
}

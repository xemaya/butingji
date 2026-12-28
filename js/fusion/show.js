// 演示：约二十八秒，用正在转的真模型演一遍。start() 开始，stop() 停，active 表示正在演；点一下或按任意键提前结束
// 只演第 1 场里有的东西：磁靴歪了又拉回来，光点出窗，街区一片片亮。黑缆、老城那扇窗都不出现
import { V, clamp, lerp, damp, sm } from '../kit.js';
import { GR } from '../gear.js';
import { Sim } from './sim.js';
import { Shoe } from './faults.js';
import { pose } from './bite.js';
import { polar } from './layout.js';
import { U } from './glsl.js';
import { track } from './ep.js';
import { S as A } from './audio.js';
// ---- 能单独取用的机位 ----
// eye 镜头在哪，at 看哪，fov 上下张开几度；lit 八片灯各亮几成，tight 稳环几成（0 是送电），heat 线圈多烫，off 左后那只磁靴歪出几成
// 用法：G.show.still(POSES.RING)，画面停在这个机位上；G.show.unstill() 放开。w、h 随画布走，窄画布会自己往后退
const ON = [1, 1, 1, 1, 1, 1, 1, 1], SOME = [.1, .75, 1, .35, .3, 1, .6, .1];
export const POSE_WHOLE = { eye: [0, 5.6, 11.1], at: [0, .05, -.5], fov: 36, lit: SOME, tight: 0, heat: .12, off: 0 };             // 整机：十六只线圈、光环、后面半亮的城
export const POSE_RING = { eye: [-.55, 1.62, 1.15], at: [-2.62, .10, -2.35], fov: 40, lit: SOME, tight: .9, heat: .62, off: 1 };    // 光环近景：左后磁靴歪着，光鼓向墙，线圈发红
export const POSE_CABLE = { eye: [-.6, 2.35, -1.6], at: [1.9, .55, -7.2], fov: 40, lit: SOME, tight: 0, heat: .1, off: 0 };          // 电缆：光点翻过栏杆出窗
export const POSE_CITY = { eye: [1.0, 2.4, -13.6], at: [2.2, -6.6, -50], fov: 40, lit: ON, tight: 0, heat: .1, off: 0 };               // 窗外的城：大街、江、桥，八片都亮
export const POSES = { WHOLE: POSE_WHOLE, RING: POSE_RING, CABLE: POSE_CABLE, CITY: POSE_CITY };

const DARK = [.05, .05, .05, .05, .05, .05, .05, .05], SH = 3;                       // SH：演的是左后那只磁靴
const path = track, p = (a, r, y) => polar(a, r, y), D = Math.PI / 180;
// 每个镜头：时长 d，cam(t) 镜头，f(k 进度 0–1, s 画面状态, t 秒, S) 每帧改 s
const REEL = [
  { d: 4.6, cam: path([[0, p(268 * D, 2.98, 1.05), p(222 * D, 3.02, -.02)], [2.4, p(238 * D, 2.96, .72), p(192 * D, 3.04, -.02)], [4.6, p(206 * D, 2.86, .86), p(158 * D, 3.08, .02)]]), f(k, s, t) { s.fade = 1 - sm(0, .9, t); s.lit = DARK; s.fov = 42; } },            // 贴着光环走
  { d: 7.6, cam: path([[0, p(-42 * D, .72, 1.70), p(135 * D, 3.55, .16)], [4.0, p(-40 * D, .30, 1.52), p(135 * D, 3.62, .20)], [7.6, p(-48 * D, .62, 1.66), p(134 * D, 3.60, .14)]]), f(k, s, t, S) {                                                               // 磁靴歪了，光鼓过去；稳环，光退开；拉回座里
      s.lit = DARK; s.fov = 31; s.near = 1; const b = sm(.35, 1.1, t); s.off = t < .35 ? 0 : 1 - Math.pow(sm(3.0, 5.9, t), .9); s.tight = t > 2.0 && t < 6.5 ? 1 : 0; s.heat = .10 + .52 * sm(2.0, 6.2, t) - .2 * sm(6.5, 7.6, t); s.cm = 15.5 * b * (1 - .62 * sm(2.05, 3.0, t)) * (1 - sm(3.2, 5.8, t)); s.grip = t > 2.5 && t < 6.35 ? sm(2.5, 2.95, t) * (1 - sm(6.05, 6.35, t)) : 0;
      if (S.hit('jolt', t > .35)) { A.clang(.8); S.G.fx.spark(S.shoe.hole(), 26, 3.2, [6, 3, 1.2]); S.jog = 1; } if (S.hit('tight', t > 2.0)) { A.coil(true); U.uKick.value = 1; } if (S.hit('grab', t > 2.95)) A.grab(); if (S.hit('seat', t > 5.9)) { A.clang(1); S.G.fx.spark(S.shoe.hole(), 24, 3, [2.2, 4, 7]); } if (S.hit('send', t > 6.5)) { A.coil(false); U.uKick.value = 1; } } },
  { d: 4.4, cam: path([[0, V(-1.1, 2.5, 1.2), V(.9, .62, -5.0)], [2.0, V(-.6, 2.45, -1.2), V(1.7, .62, -7.0)], [4.4, V(.9, 2.35, -4.6), V(2.3, .35, -13.5)]]), f(k, s, t) { s.lit = DARK.map((v, i) => i === 2 ? lerp(v, .9, sm(2.6, 4.2, t)) : v); s.fov = 42; } },   // 光点沿母线跑，翻过栏杆出窗
  { d: 6.6, cam: path([[0, V(1.0, 2.0, -8.4), V(1.0, -5.2, -36)], [3.2, V(1.03, 1.9, -12.0), V(1.8, -6.2, -46)], [6.6, V(.9, 2.6, -15.2), V(2.4, -6.4, -56)]]), f(k, s, t, S) {                                                                                            // 街区一片一片亮
      const T = [3.3, 2.1, -1, 4.9, 4.3, .5, 1.3, 2.7]; s.lit = T.map((a, i) => a < 0 ? 1 : lerp(DARK[i], t < a + .5 ? 1.55 : 1, sm(a, a + .35, t))); s.fov = 42; T.forEach((a, i) => { if (a > 0 && S.hit('l' + i, t > a)) A.light(Math.min(4, Math.round(a))); }); } },
  { d: 4.6, cam: path([[0, V(1.6, 3.9, 7.4), V(.1, .5, -1.6)], [4.6, V(-.2, 5.7, 11.6), V(0, .15, -.9)]]), f(k, s, t) { s.fov = 38; s.fade = sm(3.7, 4.5, t); } },                                                                                                    // 回到整机，城在后面亮着
];
const base = () => ({ fov: 40, lit: ON, tight: 0, heat: .1, off: 0, cm: 0, fade: 0, near: 0, grip: 0 });
export class Show {
  constructor(c) { this.c = c; this.G = c.G; this.active = false; this.t = 0; this.dur = REEL.reduce((a, r) => a + r.d, 0); this.did = {}; }
  hit(k, on) { return on && !this.did[k] && (this.did[k] = 1); }
  // 换上自己的一份电和光，这一场的模型先收起来
  open() {
    const { G } = this; G.menu(); G.sim = new Sim(); G.sim.show.set(DARK); if (G.E) G.E.root.visible = false; G.fx.a.length = 0; this.did = {}; this.jog = 0; this.fade = 0; this.near = 0; this.shoe = new Shoe(SH, {}); this.bmp = G.sim.open(SH, 0, 0, 0); G.sim.paint(1);
  }
  close() { const { G, post, tools } = this.c; tools.forEach(t => t.visible = false); G.cam.clearViewOffset(); G.cam.fov = 36; G.cam.updateProjectionMatrix(); G.cam.up.set(0, 1, 0); post.u.bl.value = 0; U.uKick.value = 0; G.near = 0; G.kickCam = G.shake = 0; this.fade = this.near = 0; G.fx.a.length = 0; this.shoe = this.bmp = null; A.quiet(); G.menu(); }
  start() { if (this.active || this.G.state !== 'menu') return; this.unstill(); if (!window.JH_BOT) A.start(); this.open(); this.active = true; this.t = 0; this.i = -1; }
  stop() { if (!this.active) return; this.active = false; this.close(); this.onend && this.onend(); }
  // 停在一个机位上，给首页截小图。再给别的机位就换过去
  off() { this.stop(); this.unstill(); } get busy() { return this.active || !!this.pic; }
  still(P) { if (this.active) this.stop(); if (this.G.state !== 'menu') this.G.menu(); if (!this.pic) this.open(); this.pic = P; this.set(P, 1); }
  unstill() { if (!this.pic) return; this.pic = null; this.close(); }
  set(P, dt) { const s = { ...base(), ...P, near: P === POSE_RING ? .6 : 0, cm: 11 * P.off }; this.put(s, dt); for (let i = 0; i < 8; i++) this.G.sim.show[i] = s.lit[i]; this.look(V(...P.eye), V(...P.at), P.fov, 0); }
  // 把一帧的状态写进规则那边，机器、城、电缆自己照着画
  put(s, dt) {
    const { G } = this, m = G.sim, on = s.tight > .5; m.tight = on; m.tk = damp(m.tk, s.tight, 7, dt); m.flow = damp(m.flow, on ? -1 : 1, 9, dt); m.heat = s.heat; m.power = 1; const b = this.bmp; b.cm = s.cm; b.off = Math.max(.001, s.off); G.body.slide(SH, s.off); this.shoe.sk = s.off;
    let sum = 0; for (let i = 0; i < 8; i++) { m.show[i] = damp(m.show[i], s.lit[i], 5, dt); sum += Math.min(1, m.show[i]); } m.city = damp(m.city, .26 + .74 * sum / 8, 3, dt); m.slosh *= Math.exp(-dt * 1.6); this.fade = s.fade; this.near = s.near; m.paint(dt);
  }
  look(eye, at, fov, t) {
    const { G } = this, c = G.cam, as = G.w / G.h, k = Math.max(1, 1.7 / as), e = eye.clone().sub(at).multiplyScalar(k).add(at), d = e.distanceTo(at), j = (this.jog || 0) * .02; e.x += d * .0011 * Math.sin(t * .9) + j * Math.sin(t * 61); e.y += d * .0011 * Math.sin(t * 1.27 + 1) + j * Math.sin(t * 47); c.clearViewOffset(); c.fov = fov; c.aspect = as; c.position.copy(e); c.up.set(0, 1, 0); c.updateProjectionMatrix(); c.lookAt(at); c.updateMatrixWorld(); G.dist = d;
  }
  step(dt) {
    const { G } = this; G.now += dt; if (this.pic) { this.set(this.pic, dt); return; } this.t += dt; let i = 0, t = this.t; while (i < REEL.length && t >= REEL[i].d) t -= REEL[i++].d; if (i >= REEL.length) { this.stop(); return; }
    const R = REEL[i], s = this.s = base(), q = R.cam(t); if (i !== this.i) { this.i = i; G.fx.a.length = 0; } this.lt = t; this.jog = Math.max(0, (this.jog || 0) - dt * 3); R.f(t / R.d, s, t, this); this.put(s, dt); this.look(q.at.clone().addScaledVector(q.n, q.d), q.at, s.fov, this.t); G.fx.step(dt);
    if (s.cm > 13 && Math.random() < dt * 14) { G.fx.spark(polar(135 * D, 3.80, .02), 3, 2.2, [2.4, 4.4, 8]); A.arc(.5); }
    A.loop('hum', .34 + .3 * G.sim.tk, 62 + 26 * G.sim.tk); A.loop('wind', .16);
  }
  // 画之前补上：灯跟着近景走，抓钳，黑场
  after(dt) { const { G, post, torch } = this.c; torch.intensity = this.near * 2.6; if (this.near) { const p = this.shoe.hole(), l = Math.hypot(p.x, p.z); torch.position.set(p.x * (1 - .9 / l), p.y + .95, p.z * (1 - .9 / l)); } G.near = this.near; this.hand(dt); post.u.bl.value = this.fade; }
  // 抓钳：和游戏里同一只，夹着黄把手一起走
  hand(dt) {
    const { G, tools } = this.c, s = this.s, t = tools[GR]; tools.forEach(q => q.visible = false); if (!this.active || !s || !(s.grip > 0)) return; const q = pose(this.shoe, GR), k = s.grip, z = Math.max(.5, q.p.d - .10), TN = Math.tan(G.cam.fov * Math.PI / 360), u = 1 - (1 - k) ** 3, x = q.p.x + (1 - u) * G.w * .34, y = q.p.y - (1 - u) * G.h * .5; const w = V(x / G.w * 2 - 1, 1 - y / G.h * 2, .5).unproject(G.cam).sub(G.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(G.cam.quaternion); w.multiplyScalar(z / w.dot(f)).add(G.cam.position);
    this.c.place(t, w, q.a, q.s * z / q.p.d * TN / .3249, k > .9, dt); G.tip = t.position;
  }
}

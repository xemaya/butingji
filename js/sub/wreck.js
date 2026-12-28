// 第一场船外的东西：岩檐、滚石、救援队的沉船、对接管。全用几何体和代码画
import { THREE, V, TAU, clamp, lerp, damp, rnd, mg, at, cyl, cvTex, sm } from '../kit.js';
import { stone, block } from './stone.js';
import { G } from './game.js';

const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: .9, ...o }), glow = (r, g, b, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), ...o }), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const add = (p, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; p.add(o); return o; };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
// ---------- 岩檐：头顶一块大石头探出来，后面靠着崖壁 ----------
export function eave(root, w = 4.6) {
  const o = new THREE.Group(), m = stone({ tone: [1.05, 1.08, 1.02] }); root.add(o); for (const [p, s, k] of [[[0, 4.15, -1.3], [w * 1.12, 1.3, 2.3], 2], [[-w * .55, 3.75, -.2], [w * .42, .8, 1.3], 3], [[w * .52, 3.85, -.4], [w * .5, .95, 1.5], 4], [[.6, 1.2, -5.6], [w * 1.05, 5.4, 1.5], 6], [[w * .85, -2.6, -4.2], [w * .42, 1.7, 1.3], 5]]) block(o, m, V(...p), s, k, 16); return o;
}
// ---------- 滚石：一阵一阵从坡上砸下来 ----------
export class Slide {
  constructor(root) { this.o = new THREE.Group(); root.add(this.o); const m = stone({ tone: [1.7, 1.75, 1.65], sc: .3 }); this.r = Array.from({ length: 10 }, (_, i) => { const s = .42 + .62 * hash(i, 5), q = block(this.o, m, V(), [s, s * .85, s], 1 + i % 5, 8); q.userData = { x: (((i * 4) % 10) / 9 - .5) * 3.4 + rnd(-.2, .2), d: hash(i, 2) * .8, z: i % 3 === 0 ? rnd(.6, 1.2) : rnd(-2.4, -.9), w: rnd(-5, 5) }; q.visible = false; return q; }); }
  // k 从砸下来那一刻起过了几秒，cx 落点正中在画面里的横坐标
  show(k, cx) { for (const q of this.r) { const u = q.userData, t = k - u.d + .45, on = t > 0 && t < 2.1; q.visible = on; if (!on) { u.hit = 0; continue; } const y = 7.5 - 4 * t - 7.5 * t * t, f = -3.3; q.position.set(cx + u.x, Math.max(f, y) + (y < f ? .5 * Math.sin(Math.min(Math.PI, (t - .75) * 4)) * u.d : 0), u.z); q.rotation.z = u.w * t; if (y < f && !u.hit) { u.hit = 1; G.fx.smoke(V(cx + u.x, f + .1, u.z), 4, .10, { s0: .3, s1: 1.5, a: .4, vy: .5 }); } } }
}
// ---------- 救援队的沉船：横着剖开一半，看得见里面两只救生胶囊。原点在左头的舱口 ----------
export class Wreck {
  constructor(root) {
    const o = this.o = new THREE.Group(), H = 6.2, R = 1.28, or = std(0xf2611a, .1, .5, { emissive: 0x3c1200, emissiveIntensity: .5 }), wh = std(0xe9e4d2, .1, .5), dk = std(0x20282a, .3, .7, { side: THREE.DoubleSide }), st = std(0x8d989b, .85, .35), rim = std(0xd9c79c, .5, .45); root.add(o);
    const shell = (r, m) => { const g = new THREE.CylinderGeometry(r, r, H, 30, 1, true, Math.PI * .5, Math.PI * 1.0); g.rotateZ(Math.PI / 2); g.translate(.45 + H / 2, 0, 0); return add(o, g, m); }; shell(R, std(0xf2611a, .1, .55, { side: THREE.DoubleSide })); shell(R - .07, dk);
    add(o, mg([at(bx(H, .15, .30), .45 + H / 2, R - .02, 0), at(bx(H, .15, .30), .45 + H / 2, -R + .02, 0), at(bx(.12, R * 2, .24), .47, 0, -.02), at(bx(.12, R * 2, .24), .45 + H, 0, -.02), at(bx(.09, R * 2, .2), 4.35, 0, -.25)]), rim); add(o, mg([at(bx(H * .94, .06, .5), .5 + H / 2, -.86, -.28), at(bx(1.5, .05, .4), 5.4, -.05, -.4)]), st);
    add(o, mg([at(bx(1.9, .95, 1.2), 4.7, 1.72, -.1), at(bx(1.0, .30, .8), 4.8, 2.30, -.1)]), wh); add(o, mg([at(bx(1.95, .16, 1.24), 4.7, 1.38, -.1), at(cyl(.05, 1.3, 8), 5.3, 2.9, -.1, 0, 0, -.5)]), or); add(o, mg([0, 1, 2].map(i => at(bx(.36, .34, .04), 4.12 + i * .56, 1.85, .51))), std(0x0e1a1e, .2, .2));
    const c = document.createElement('canvas'); c.width = 320; c.height = 72; const g = c.getContext('2d'); g.fillStyle = '#f2611a'; g.fillRect(0, 0, 320, 72); g.fillStyle = '#f7f2e4'; g.font = '900 58px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('救援 07', 160, 40); add(o, new THREE.PlaneGeometry(1.62, .37), new THREE.MeshBasicMaterial({ map: cvTex(c, 1, true), color: 0xb8b8b8 })).position.set(3.1, R + .02, .17);
    // 左头的舱口：一圈法兰，盖子上一只手轮，拧开就掀到一边
    add(o, mg([at(new THREE.TorusGeometry(.50, .09, 8, 26), .36, 0, .1, 0, Math.PI / 2, 0), at(new THREE.CylinderGeometry(.50, .50, .42, 24, 1, true), .56, 0, .1, 0, 0, Math.PI / 2)]), st); const lid = this.lid = new THREE.Group(); lid.position.set(.30, 0, .12); o.add(lid); add(lid, at(cyl(.47, .09, 26), 0, 0, 0, 0, 0, Math.PI / 2), wh); const w = this.wheel = new THREE.Group(); w.position.set(-.02, 0, .52); lid.add(w); add(w, mg([new THREE.TorusGeometry(.20, .035, 8, 26), ...[0, 1, 2].map(i => at(cyl(.02, .38, 6), 0, 0, 0, 0, 0, i * Math.PI / 3)), at(cyl(.055, .12, 12), 0, 0, -.03, Math.PI / 2, 0, 0)]), std(0xd0240f, .1, .4, { emissive: 0x5a0a00, emissiveIntensity: .8 }));
    // 远处先看见的是两点橙光
    this.eyes = [1.35, 2.75].map(x => { const m = add(o, new THREE.SphereGeometry(.10, 10, 8), glow(8, 2.6, .5)); m.position.set(x, .25, .35); return m; }); this.open = 0; this.roll = 0;
  }
  to(v) { this.o.updateWorldMatrix(true, false); return this.o.localToWorld(v.clone()); }
  // 离得越远越往水色里沉：k 0 就在眼前，1 只剩一个影子
  dim(k) { if (!this.ms) { this.ms = []; this.o.traverse(m => { if (m.isMesh && !this.eyes.includes(m)) this.ms.push([m.material, m.material.color.clone(), m.material.emissive?.clone()]); }); } if (Math.abs(k - (this.dk ?? -1)) < .004) return; this.dk = k; const f = 1 - .80 * k; for (const [m, c, e] of this.ms) { m.color.copy(c).multiplyScalar(f); if (e) m.emissive.copy(e).multiplyScalar(f).add(HAZE.clone().multiplyScalar(k * .8)); if (m.envMapIntensity != null) m.envMapIntensity = .9 * f; } }
  step(dt) { this.lid.rotation.y = -this.open * 2.1; this.lid.position.z = .12 - this.open * .5; this.lid.visible = this.open < .98; }
}
// ---------- 对接管：一节一节的波纹管。松的时候褶子挤在一起往下坠，扯紧了褶子拉平、发白 ----------
const N = 26, HAZE = new THREE.Color(.010, .040, .052);
export class Hose {
  constructor(root) {
    this.o = new THREE.Group(); root.add(this.o); const ring = mg([new THREE.TorusGeometry(.46, .062, 8, 26), at(new THREE.TorusGeometry(.42, .04, 6, 24), 0, 0, .06)]); ring.rotateY(Math.PI / 2); // 一节：外圈一道棱，里圈一道
    this.m = std(0xffffff, .1, .6); this.i = new THREE.InstancedMesh(ring, this.m, N); this.i.frustumCulled = false; for (let k = 0; k < N; k++) this.i.setColorAt(k, new THREE.Color(1, 1, 1)); this.o.add(this.i);
    const skin = new THREE.CylinderGeometry(.44, .44, 1, 24, 1, true, Math.PI * .42, Math.PI * 1.16); skin.rotateZ(Math.PI / 2); this.s = new THREE.InstancedMesh(skin, std(0x8a5614, 0, .7, { side: THREE.DoubleSide, emissive: 0x1c1004, emissiveIntensity: 1 }), N); this.s.frustumCulled = false; this.o.add(this.s); // 靠里那半边的皮，前面敞着，看得见胶囊
    this.X = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.c = new THREE.Color(); this.k = 0; this.a = V(); this.b = V(); this.broken = 0; this.white = 0;
  }
  // 管子上的一点，k 从自己船这头 0 到沉船那头 1
  at(k) { const s = this.sag; return this.a.clone().lerp(this.b, k).add(V(0, -s * 4 * k * (1 - k), 0)); }
  // tight 松紧 0–1，1 就要断
  lay(a, b, tight, dt) {
    this.a.copy(a); this.b.copy(b); const w = this.white = damp(this.white, sm(.62, .97, tight), 6, dt), L = a.distanceTo(b); this.sag = Math.max(0, .62 * (1 - tight) ** 1.4 * Math.min(1, L / 2) ** 2) + (tight > .9 ? .012 * Math.sin(G.now * 46) : 0); const n = this.i.count = this.s.count = Math.round(clamp(L * 11, 6, N));
    for (let k = 0; k < n; k++) { const u = (k + .5) / n, p = this.at(u), d = this.at(Math.min(1, u + .01)).sub(this.at(Math.max(0, u - .01))).normalize(), step = L / n, fat = lerp(1.06, .90, tight) + (k % 2 ? .035 : -.02) * (1 - tight); this.Q.setFromUnitVectors(X_, d); this.X.compose(p, this.Q, V(step * 1.0, fat, fat)); this.i.setMatrixAt(k, this.X); this.X.compose(p, this.Q, V(step * 1.04, fat, fat)); this.s.setMatrixAt(k, this.X); this.c.setRGB(lerp(.62, 1.5, w), lerp(.40, 1.45, w), lerp(.10, 1.35, w)); this.i.setColorAt(k, this.c); }
    this.i.instanceMatrix.needsUpdate = this.s.instanceMatrix.needsUpdate = this.i.instanceColor.needsUpdate = true;
  }
}
const X_ = V(1, 0, 0);

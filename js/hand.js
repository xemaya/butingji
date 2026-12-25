// 手里的工具：怎么拿、怎么转、夹、压、敲，和焊缝、油滴这些留下的痕迹。
// 不认识任何机器，只吃一份状态。两台机器的 G 长得一样，用 read(G) 直接读出来；别的机器自己拼一份也行。
// 只管画出来的样子：点没点中、拧了多少、焊没焊上，都由游戏那边按指针的真实位置算
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { WR, PL, WD, CO, OI, HM } from './tools.js';
const wrap = a => a - TAU * Math.round(a / TAU), ss = k => (k = clamp(k), k * k * (3 - 2 * k));

// ok 该不该有工具；on 现在拿着（手指要按着才算）；tip 工具头指定画在哪，tip.w 钳口该张多大（弧度）；beat 0–1，离下一个该敲的点有多近
export function read(G, o = {}) {
  const p = G.ptr, b = G.grip, f = G.held, ok = G.state === 'play' && p.seen && !G.over && !G.paused && !(G.xT > 0) && G.ct > .5; let beat = 0;
  if (ok && G.tool === HM) for (const q of G.faults) if (q.beat && !q.done && q.view === G.view) { const h = q.phase ? q.phase() : q.f ? q.f() : 0; beat = Math.max(beat, h); }
  return { ok, on: ok && (!p.touch || p.down), tool: G.tool, x: p.x, y: p.y, touch: p.touch, down: p.down, D: Math.min(G.dist * (o.k || .8), 9), port: G.port, w: G.w, swap: G.swap || 0, swing: G.swing || 0, spray: !!G.spray, held: !!f, pull: b && b.pull ? 1 : 0, turn: b && b.turn ? G.scr(b.turn.a()) : null, p: b && b.turn ? b.turn.p : 0, weld: G.weld ? G.scr(G.weld.a()) : null, beat, ...o };
}

export class Hand {
  // wld(x, y, 离镜头多远) 把屏幕上的点变成空间里的点；on.drop / on.spray / on.strike 是可选的回调，参数是工具头的位置
  constructor({ tools, cam, wld, on = {} }) {
    Object.assign(this, { tools, cam, wld, on, a: -.95, rel: 0, jaw: .24, ht: 0, pr: 1, trg: 0, oc: 0, dr: 0, r: .6, rv: 0, ring: 9, sw: 0, lg: 0, inn: 0, vx: 0, t: 0, tool: -1, x: 0, y: 0, lp: 0, la: 0, tn: 0 }); this.tip = V(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    if (tools[WD].userData.mv) tools[WD].add(this.fl = flame()); if (tools[OI].userData.mv) { this.dp = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), oilM()); this.dp.visible = false; tools[OI].add(this.dp); }
  }
  step(dt, s) {
    const T = this.tools; this.t += dt; this.idle(dt, s); if (s.on) this.lg = s.tool === HM ? .5 : .28; else this.lg -= dt; const show = s.on || (s.ok && s.touch && this.lg > 0 && s.tool === this.tool);
    for (let i = 0; i < T.length; i++) T[i].visible = show && i === s.tool; if (!show) { this.inn = 0; this.tool = -1; return; } const t = T[s.tool], first = this.tool !== s.tool, z = s.touch; if (first) { this.inn = z ? 0 : 1; this.r = .6; this.rv = 0; if (z) this.a = .95; } this.tool = s.tool; this.inn = Math.min(1, this.inn + dt * 9);
    // 手指按着的时候，工具头在指尖上方，手柄朝上，不挡作业点；鼠标就跟着指针
    let x = this.x, y = this.y, a = (z ? .95 : -.95) + s.swap * .7, tilt = .28, snap = 0; const up = 50 * ss(this.inn);
    if (s.on) { x = s.x; y = s.y; if (z && s.tool !== HM) { x += up * .22; y -= up; } }
    if (s.turn && s.on) { x = s.turn.x; y = s.turn.y; a = Math.atan2(-(s.y - y), s.x - x); tilt = .1; snap = 1; } else if (s.weld) { const k = z ? 1 : .6; x = lerp(s.x, s.weld.x, k); y = lerp(s.y, s.weld.y, k); } else if (s.tip && s.on) { x = s.tip.x; y = s.tip.y; }
    this.vx = damp(this.vx, dt > 0 && !first ? clamp((x - this.x) / dt, -1500, 1500) : 0, 9, dt); if (s.on || !z) { this.x = x; this.y = y; }
    if (s.tool === OI) { a = z ? .92 + .62 * ss(x / (s.w || 1e9) * 2.6 - 1.15) : s.held ? -.6 : a; } // 靠近屏幕右边就竖起来，壶身留在画面里
    if (snap) { this.ratchet(a, s); this.a = a; } else { const back = this.tn > 0 ? .5 * this.dir : 0; this.tn -= dt; this.a = damp(this.a, wrap(a - back - this.a) + this.a, 15, dt); this.lp = -1; }
    let ang = this.a - (snap ? 0 : clamp(this.vx * .00022, -.22, .22)), r = 0; if (s.pull && s.on) { x += rnd(-.7, .7); y += rnd(-.7, .7); } if (s.spray) { x += rnd(-1, 1); y += rnd(-1, 1); }
    if (s.tool === HM) { r = this.r; tilt = .15; ang += Math.sin(this.ring * 120) * .035 * Math.exp(-this.ring * 14); }
    const k = s.D * .155 * (s.port ? .72 : 1) * (.86 + .14 * this.inn); t.position.copy(this.wld(x, y, s.D)); this.tip.copy(t.position); t.quaternion.copy(this.cam.quaternion).multiply(this.q.setFromEuler(this.e.set(0, 0, ang)));
    if (r) t.position.add(V(1.75 * (1 - Math.cos(r)) - .41 * Math.sin(r), 0, 1.75 * Math.sin(r) + .41 * (1 - Math.cos(r))).multiplyScalar(k).applyQuaternion(t.quaternion)); // 锤子绕着手腕抬，不是绕着锤头转
    t.quaternion.multiply(this.q.setFromEuler(this.e.set(0, r - tilt, 0))); t.scale.setScalar(k);
    if (s.tool === CO && s.spray && this.on.spray) this.on.spray(this.tip, dt); if (s.tool === OI && this.shot) { this.shot = 0; this.on.drop && this.on.drop(this.tip); }
  }
  // 棘轮：往使劲的方向走，芯子咬着螺栓一起转；往回走，只有手柄空摆，芯子一格一格地打滑
  ratchet(a, s) { if (this.lp >= 0) { const d = wrap(a - this.la); if (s.p > this.lp + 1e-6) this.dir = Math.sign(d) || this.dir; else if (Math.abs(d) > 1e-4) this.rel -= d; } else this.rel = 0; this.lp = s.p; this.la = a; this.tn = .22; }
  // 每件工具自己会动的部分。手里没拿着也继续走，喷嘴慢慢凉、表针慢慢回
  idle(dt, s) {
    const T = this.tools, g = i => T[i].userData.mv || {}, use = i => s.on && s.tool === i; let m = g(WR); if (m.h) m.h.rotation.z = Math.round(this.rel / (TAU / 48)) * (TAU / 48);
    m = g(PL); this.jaw = damp(this.jaw, use(PL) && s.pull ? (s.tip && s.tip.w) || .06 : use(PL) && s.down ? .03 : .24, s.pull ? 30 : 16, dt); if (m.a) { m.a.rotation.z = -this.jaw; m.b.rotation.z = this.jaw; }
    const w = s.weld ? 1 : 0; this.ht = clamp(this.ht + (w ? dt / 1.1 : -dt / 3.6)); m = g(WD); if (m.glow) { const h = this.ht; m.glow.setRGB(3.4 * h * h, 1.15 * h * h * h, .22 * h ** 5); } if (this.fl) { const u = this.fl.material.uniforms; u.t.value = this.t % 60; u.on.value = damp(u.on.value, w ? 1 : .42, 14, dt); u.len.value = damp(u.len.value, w ? .15 : .13, 12, dt); }
    const sp = use(CO) && s.spray ? 1 : 0; this.pr = clamp(this.pr + (sp ? -dt * .13 : dt * .18), .10, 1); this.trg = damp(this.trg, sp, 22, dt); m = g(CO); if (m.n) { m.n.rotation.z = lerp(1.92, -1.92, this.pr) + (sp ? rnd(-.05, .05) : 0); m.t.rotation.z = this.trg * .15; }
    m = g(OI); if (use(OI) && s.held) { const o = this.oc; this.oc += dt / .40; if (Math.floor(this.oc + .5) > Math.floor(o + .5)) this.shot = 1; } else this.oc = this.oc % 1 > .04 ? this.oc + dt / .4 : 0; if (m.t) { const h = this.oc % 1; m.t.rotation.z = -.17 * Math.sin(Math.PI * ss(h)); if (this.dp) { const q = h < .5 ? h * 2 : 0; this.dp.visible = q > .05; this.dp.scale.set(q, q * (1 + q * .5), q); this.dp.position.set(0, -.022 * q, 0); } }
    // 锤子：等点的时候慢慢抬高蓄力，落下去弹回来
    this.ring += dt; if (s.swing > this.sw + .3 && use(HM)) { this.r = 0; this.rv = 9; this.ring = 0; this.on.strike && this.on.strike(this.tip); } else { const R = .34 + .46 * s.beat ** 2, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.rv += ((R - this.r) * 170 - this.rv * 13) * h; this.r += this.rv * h; if (this.r < .02) { this.r = .02; this.rv = Math.abs(this.rv) * .35; } } } this.sw = s.swing;
  }
}

// 焊枪的火苗：一层蓝的外焰，一根白的内芯
function flame() {
  const P = [], N = [], K = [], I = [], m = 10; for (const [k, L] of [[0, [[0, .030], [.12, .052], [.35, .050], [.7, .026], [1, 0]]], [1, [[0, .022], [.12, .024], [.34, .014], [.52, 0]]]]) { const b = P.length / 3; for (const [x, r] of L) for (let i = 0; i <= m; i++) { const a = i / m * TAU; P.push(x, Math.cos(a) * r, Math.sin(a) * r); N.push(.15, Math.cos(a), Math.sin(a)); K.push(k); } for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < m; i++) { const q = b + j * (m + 1) + i; I.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: .4 }, len: { value: .13 } }, vertexShader: 'attribute float k;varying float K,F,X;uniform float t,len;void main(){vec3 p=position;X=p.x;K=k;float w=(sin(t*47.+p.x*9.)+sin(t*31.-p.x*6.))*.5;p.yz*=1.+.14*w*p.x;p.x*=len*(1.+.08*w)*1.6;vec4 m=modelViewMatrix*vec4(p,1.);F=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float K,F,X;uniform float on;void main(){vec3 c=K<.5?vec3(.03,.34,.95)*pow(max(F,0.),1.5)*(1.-X)*(1.-X)*1.8:vec3(2.6,4.4,5.6)*max(F,0.)*smoothstep(.54,.26,X);gl_FragColor=vec4(c*on,1.);}' }));
  f.position.set(.074, .004, .012); f.rotation.set(0, -.16, Math.PI + .05, 'ZYX'); f.renderOrder = 7; f.frustumCulled = false; return f;
}
let om; const oilM = () => om || (om = new THREE.MeshStandardMaterial({ color: 0x2a1405, roughness: .07, metalness: 0, envMapIntensity: 1.5 }));

// 油滴挂在壁上：先停住，再慢慢往下淌，越淌越小。跟着自己贴的那个零件走
export class Drops {
  constructor(scene, n = 40) { this.L = []; this.n = n; const m = this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), oilM(), n); m.frustumCulled = false; m.visible = false; m.userData.keep = 1; scene.add(m); this.o = new THREE.Object3D(); }
  add(on, p, s = .028) { if (this.L.length >= this.n) this.L.shift(); this.L.push({ on, p: on.worldToLocal(p.clone()), s, t: 0, w: rnd(.15, .6), v: rnd(.10, .26), life: rnd(2.2, 4) }); }
  step(dt) { const L = this.L, o = this.o, w = V(); for (let i = L.length; i--;) { const d = L[i]; d.t += dt; if (d.t > d.life || !d.on.parent) L.splice(i, 1); } this.m.visible = L.length > 0; this.m.count = L.length; L.forEach((d, i) => { const g = d.t > d.w ? d.v * (.55 + .45 * Math.sin(d.t * 5 + d.w * 20)) : 0; w.copy(d.p); d.on.localToWorld(w); w.y -= g * dt; o.position.copy(w); d.on.worldToLocal(w); d.p.copy(w); const k = d.s * Math.min(1, d.t * 14) * (1 - .75 * (d.t / d.life) ** 2); o.scale.set(k * .8, k * (1 + g * 3.2), k * .55); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
  clear() { this.L.length = 0; this.m.visible = false; }
}

// 焊缝：刚落下的焊点白亮，几秒里从黄到暗红，凉透了留一层回火色。一道缝一次绘制
export class Beads {
  constructor(r = .036) { this.t = { value: 0 }; this.g = new THREE.SphereGeometry(r, 8, 6); this.m = new THREE.MeshStandardMaterial({ color: 0x9aa2a6, metalness: 1, roughness: .34 }); const t = this.t; this.m.onBeforeCompile = s => { s.uniforms.uT = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB;varying float vA;uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=uT-aB;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat hB=exp(-max(vA,0.)*.75),cB=smoothstep(.45,.02,hB);diffuseColor.rgb*=mix(vec3(.28,.20,.17),mix(vec3(.95,.72,.42),vec3(.52,.58,.86),smoothstep(.02,.0,hB)),cB);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(7.,3.4*hB,1.5*hB*hB*hB)*hB*hB;'); }; }
  // 开一道新缝：on 贴在哪个零件上，n 最多多少个焊点
  open(on, n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', this.g.attributes.position); g.setAttribute('normal', this.g.attributes.normal); g.setIndex(this.g.index); const b = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aB', b); const m = new THREE.InstancedMesh(g, this.m, n); m.count = 0; m.frustumCulled = false; m.userData.keep = 1; on.add(m); return m; }
  add(m, x, y, z) { const i = m.count; if (i >= m.instanceMatrix.count) return; const o = this.o || (this.o = new THREE.Object3D()); o.position.set(x, y, z); o.rotation.z = rnd(TAU); o.scale.set(rnd(.95, 1.15), rnd(.85, 1), rnd(.42, .56)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.count = i + 1; m.geometry.attributes.aB.setX(i, this.t.value); m.geometry.attributes.aB.needsUpdate = m.instanceMatrix.needsUpdate = true; }
  step(dt) { this.t.value += dt; }
}

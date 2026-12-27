// 不在图集里的小零件：探针屏里的推杆和曲轴、切开的套管、底下两个缸的放油塞和里面的油、注油嘴、水珠、气门上的霜、铜圈。全用代码做
// 探针屏不去切开外壳：先铺一块底板，把屏里的远近清空，再把里面的零件画上去。外壳的材质不用改，平时不多花一点
import { THREE, V, TAU, clamp, lerp, damp, rnd, sm, cyl, lathe, at, mesh, grp, mg, pbr, part, lod, mod } from './kit.js';
import { N, P, U, th } from './engine.js';
import { inner, plate } from './xray.js';
import { makeRing } from './ring.js';

export const SX = .465, SY = [1.84, 3.80], SZ = .60, LOWER = [4, 5]; // 推杆套管在缸里的位置；最低的两个缸（5、6 号）
export const DRAIN = k => P(k, 0, 4.02, .64), OILER = V(0, 0, 1.02);
// 曲柄臂上可能裂开的三个地方，曲轴自己的坐标
export const CRACKS = [[[-.86, -.36], [-.62, -.30], [-.52, -.46], [-.24, -.34], [-.10, -.50]], [[-.34, -.70], [-.20, -.46], [-.02, -.52], [.10, -.30], [.30, -.40]], [[.10, -.52], [.26, -.34], [.52, -.46], [.62, -.30], [.86, -.36]]];
const RODR = .036, BANDS = 9, S = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const over = (o, n) => { o.traverse(q => { if (!q.isMesh) return; q.renderOrder = n; q.castShadow = q.receiveShadow = false; q.material.transparent = true; q.userData.keep = 1; }); return o; }; // 屏里的东西排在整个场景后面画
const GHOST = () => inner(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,v;void main(){vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,v;void main(){float f=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),3.);gl_FragColor=vec4(vec3(.10,.36,.40)*(f*.34+.010),1.);}' }));
// 一根推杆：细长的钢杆，每隔一段一道箍，动起来才看得出在上下走
const rodGeo = (() => { const h = SY[1] - SY[0], L = [[0, 0]]; for (let i = 0; i <= BANDS; i++) { const y = h * i / BANDS; L.push([RODR, Math.max(0, y - .035)], [RODR * 1.75, y - .022 < 0 ? 0 : y - .022], [RODR * 1.75, Math.min(h, y + .022)], [RODR, Math.min(h, y + .035)]); } L.push([0, h]); return lathe(L, 14); })();

export class Parts {
  constructor(e, A) {
    this.e = e; const r = e.root, brass = this.brass = S(0xb98a3c, 1, .34), steel = inner(S(0xcfdcdf, .5, .42), [.16, .21, .23]);
    const back = (w, h) => { const p = plate(w, h); p.material.transparent = true; p.material.depthFunc = THREE.AlwaysDepth; p.renderOrder = 50; p.userData.keep = 1; return p; };
    // ---- 屏里的推杆 ----
    const R = this.rods = new THREE.Group(), ghost = GHOST(); const pl = back(16, 16); pl.position.z = -1.6; R.add(pl); this.gh = [0, 1, 2].map(() => { const g = grp(part(e.geo('cyl'), ghost, false)); over(g, 51); R.add(g); return g; });
    const I = this.sticks = new THREE.InstancedMesh(rodGeo, steel, N * 2); I.frustumCulled = false; over(I, 52); R.add(I); this.o = new THREE.Object3D();
    this.bn = 44; const bg = this.bg = new THREE.BufferGeometry(), nv = (this.bn + 1) * 9; bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); bg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); const ix = []; for (let i = 0; i < this.bn; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j, b = a + 9; ix.push(a, a + 1, b, b, a + 1, b + 1); } bg.setIndex(ix);
    this.bent = new THREE.Mesh(bg, steel); this.bent.frustumCulled = false; const bb = this.bb = grp(this.bent); over(bb, 52); R.add(bb); R.visible = false; r.add(R);
    // 切开以后真看得见的那根：同一根弯杆，换成普通的钢；套管剩下后面半边
    this.bare = new THREE.Mesh(bg, S(0x8f8a84, .9, .42)); this.bare.frustumCulled = false; this.bare.castShadow = true; this.half = mesh(new THREE.CylinderGeometry(.052, .052, SY[1] - SY[0], 14, 1, true, TAU * .25, TAU * .5), S(0x7f868a, 1, .32, { side: THREE.DoubleSide })); this.half.position.y = (SY[0] + SY[1]) / 2; this.neu = mesh(rodGeo, S(0xdfe3e6, 1, .22)); this.cutG = grp(this.half, this.bare, this.neu); this.cutG.traverse(o => o.userData.keep = 1); this.cutG.visible = false; r.add(this.cutG); this.drop = mesh(new THREE.BufferGeometry(), this.bare.material); this.drop.userData.keep = 1; this.drop.visible = false; r.add(this.drop);
    // ---- 屏里的曲轴 ----
    const C = this.core = new THREE.Group(), cm = this.cm = inner(pbr(A.c), [.05, .06, .065]), p2 = back(6, 6); p2.position.z = -.9; C.add(p2); const door = grp(part(e.geo('ring'), ghost, false)), dl = part(e.geo('door'), ghost, false); door.children[0].position.z = .3; dl.position.set(-1.45, 0, .62); door.add(dl); over(door, 51); C.add(door); const ck = grp(part(e.geo('crank'), cm, false)); over(ck, 52); C.add(ck);
    this.gap = CRACKS.map(L => { const c = new THREE.CatmullRomCurve3(L.map(p => V(p[0], p[1], .30)), false, 'catmullrom', .1), g = grp(new THREE.Mesh(new THREE.TubeGeometry(c, 60, .016, 6), inner(new THREE.MeshBasicMaterial({ color: 0x020202 })))); over(g, 54); C.add(g); return g; });
    const rg = this.rIn = grp(new THREE.Mesh(new THREE.TorusGeometry(.265, .062, 10, 48).scale(1, 1, .6), inner(S(0xe08a45, .6, .3), [.55, .26, .09]))); rg.position.z = .33; over(rg, 53); C.add(rg); C.visible = false; r.add(C); this.fl = 0;
    // ---- 铜圈：套在曲轴头上，抽开齿轮才看得见 ----
    this.ring = makeRing('T', .33); this.ring.traverse(o => o.userData.keep = 1); this.ring.position.set(.03, -.01, .31); this.ring.rotation.set(.05, -.06, .4); e.crank.add(this.ring);
    // ---- 注油嘴、放油塞、油、霜、水珠 ----
    const oil = this.oiler = grp(mesh(mg([at(cyl(.17, .06, 6), 0, 0, .03, TAU / 4), at(cyl(.09, .12, 20), 0, 0, .10, TAU / 4), at(new THREE.SphereGeometry(.075, 18, 12), 0, 0, .18)]), brass)); oil.traverse(o => o.userData.keep = 1); oil.position.set(1.45, 0, .27); e.door.add(oil);
    this.drain = {}; this.pool = {}; for (const k of LOWER) { const g = grp(mesh(at(cyl(.165, .05, 24), 0, 0, 0, TAU / 4), S(0x9aa3a6, 1, .3)), mesh(at(new THREE.TorusGeometry(.125, .018, 8, 28), 0, 0, .03), S(0xc77a48, 1, .32)), mesh(at(cyl(.098, .15, 6), 0, 0, .10, TAU / 4), brass), mesh(at(cyl(.045, .02, 6), 0, 0, .178, TAU / 4), S(0x15181a, .3, .6))); g.traverse(o => o.userData.keep = 1); g.position.set(0, 4.02, .60); e.cyls[k].g.add(g); this.drain[k] = g;
      const f = mesh(new THREE.CylinderGeometry(.40, .40, 1, 28).translate(0, -.5, 0), S(0x6b3a08, 0, .10, { emissive: 0x3a1c02, emissiveIntensity: .9, envMapIntensity: 1.6 }), false), w = mesh(new THREE.CylinderGeometry(.405, .405, .07, 28), S(0xe0a03c, 0, .35, { emissive: 0x7a4408, emissiveIntensity: .8 }), false); f.userData.keep = w.userData.keep = 1; f.position.y = 3.36; f.visible = w.visible = false; e.cyls[k].g.add(f, w); f.top = w; this.pool[k] = f; }
    this.ice = mesh(new THREE.IcosahedronGeometry(1, 3), S(0xe4f3f7, 0, .55, { transparent: true, opacity: 0, envMapIntensity: 1.2 }), false); this.ice.userData.keep = 1; { const p = this.ice.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const w = V().fromBufferAttribute(p, i), k = 1 + .10 * Math.sin(w.x * 9 + w.y * 5) * Math.sin(w.y * 11 + w.z * 7); p.setXYZ(i, w.x * k, w.y * k, w.z * k); } this.ice.geometry.computeVertexNormals(); } this.ice.scale.set(.25, .15, .12); this.ice.visible = false; r.add(this.ice);
    this.junk = grp(...e.cyls[0].plug.children.map((q, i) => new THREE.Mesh(q.geometry, i === 1 ? e.M.black : q.material))); this.junk.traverse(q => { q.userData.keep = 1; if (q.isMesh) lod(q); }); this.junk.visible = false; r.add(this.junk);
    const W = this.wet = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), S(0xbfd6da, .1, .04, { transparent: true, opacity: .62, envMapIntensity: 3 }), 90); W.userData.keep = 1; W.frustumCulled = false; W.count = 0; r.add(W); this.seed = Array.from({ length: 30 }, () => { const a = rnd(TAU), q = rnd(.10, .36); return [Math.cos(a) * q, Math.sin(a) * q * .8, rnd(-.02, .12), rnd(.012, .034)]; }); this.reset();
  }
  reset() { this.k = 0; this.s = 0; this.cut = 0; this.newY = null; this.state = 'ok'; this.where = 0; this.ring.visible = true; this.cutG.visible = this.drop.visible = this.ice.visible = false; this.dv = null; for (const k of LOWER) { this.pool[k].visible = this.pool[k].top.visible = false; this.drain[k].position.z = .60; } for (const c of this.e.cyls) { c.push[0].visible = c.push[1].visible = true; c.wet = 0; c.dn = null; } if (this.ring.parent !== this.e.crank) this.e.crank.add(this.ring); this.ring.position.set(.03, -.01, .31); this.ring.rotation.set(.05, -.06, .4); this.ring.scale.setScalar(1); this.junk.visible = false; this.jv = null; this.lv = {}; }
  // 弯的是哪一根：k 哪个缸，s 是 0 左 1 右
  bend(k, s) { this.k = k; this.s = s; this.state = 'bent'; }
  get x() { return (this.s ? 1 : -1) * SX; } rodAt(y = 2.82) { return P(this.k, this.x, y, SZ + .06); }
  // 弯杆：底下一顶，弓更弯，上头几乎不动
  bow(v) { const p = this.bg.attributes.position, q = this.bg.attributes.normal, h = SY[1] - SY[0], n = this.bn, sg = this.s ? -1 : 1, A = .10 + .13 * v, f = t => [sg * A * Math.sin(Math.PI * t) ** 1.3, SY[0] + h * t + v * .13 * (1 - t) ** 2]; for (let i = 0; i <= n; i++) { const t = i / n, a = f(t), b = f(Math.min(1, t + .01)), c = f(Math.max(0, t - .01)), dx = b[0] - c[0], dy = b[1] - c[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, band = i % 5 === 0 ? 1.7 : 1; for (let j = 0; j < 9; j++) { const w = j / 8 * TAU, cs = Math.cos(w), sn = Math.sin(w), k = i * 9 + j; p.setXYZ(k, a[0] + nx * cs * RODR * band, a[1] + ny * cs * RODR * band, sn * RODR * band); q.setXYZ(k, nx * cs, ny * cs, sn); } } p.needsUpdate = q.needsUpdate = true; }
  // 切开套管，弯的露出来；shift 是新推杆现在在哪（世界坐标），null 是还没拿来
  open() { this.state = 'open'; this.e.cyls[this.k].push[this.s].visible = false; this.cutG.visible = true; this.neu.visible = false; this.bare.visible = true; }
  put(p) { this.neu.visible = !!p; if (!p) return; const c = this.e.cyls[this.k].g.worldToLocal(p.clone()); this.neu.position.set(c.x - this.x, SY[0] + c.y - 2.82, c.z - SZ); }
  fit() { this.state = 'new'; this.neu.position.set(0, SY[0], 0); this.neu.visible = true; this.bare.visible = false; const g = this.drop; g.geometry.dispose(); g.geometry = this.bg.clone(); const a = th(this.k) - TAU / 4; g.rotation.set(0, 0, a); g.position.copy(P(this.k, this.x, 0, SZ + .1)); g.visible = true; this.dv = { v: V(rnd(-.4, .4), .5, 2.6), w: rnd(-2, 2), t: 0 }; } // 弯的从另一头掉出来
  view(kind, on) { this.rods.visible = kind === 'rods' && on; this.core.visible = kind === 'core' && on; } // 给探针用
  step(dt, G) {
    const e = this.e, o = this.o; if (this.dv) { const d = this.dv, g = this.drop; d.t += dt; d.v.y -= 9 * dt; g.position.addScaledVector(d.v, dt); g.rotation.z += d.w * dt; g.rotation.x += 1.6 * dt; if (d.t > 1.6) { g.visible = false; this.dv = null; } }
    if (this.jv) { const d = this.jv, g = this.junk; d.t += dt; d.v.y -= 9 * dt; g.position.addScaledVector(d.v, dt); g.rotation.x += 5 * dt; g.rotation.z += 3 * dt; if (d.t > 1.5) { g.visible = false; this.jv = null; } }
    if (this.rods.visible || this.state !== 'ok') {
      const lift = (k, i) => .12 * e.cyls[k].lift[i], bad = this.state === 'bent' || this.state === 'open'; if (bad) this.bow(e.cyls[this.k].lift[this.s]); this.bb.visible = bad; if (bad || this.state === 'new') { const a = th(this.k) - TAU / 4; for (const g of [this.bb, this.cutG]) { g.position.copy(P(this.k, this.x, 0, SZ)); g.rotation.z = a; } if (this.state === 'new') this.neu.position.y = SY[0] + lift(this.k, this.s); }
      if (this.rods.visible) { let n = 0; o.scale.setScalar(1); for (let k = 0; k < N; k++) for (let i = 0; i < 2; i++) { if (bad && k === this.k && i === this.s) continue; o.position.copy(P(k, (i ? 1 : -1) * SX, SY[0] + lift(k, i), SZ)); o.rotation.set(0, 0, th(k) - TAU / 4); o.updateMatrix(); this.sticks.setMatrixAt(n++, o.matrix); } this.sticks.count = n; this.sticks.instanceMatrix.needsUpdate = true; const near = G.scan && G.scan.x.at != null ? G.scan.x.at : this.k; this.gh.forEach((g, i) => { g.rotation.z = th(mod(near + i - 1, N)) - TAU / 4; }); }
    }
    if (this.core.visible) { this.fl *= Math.exp(-dt * 7); const t = Math.floor(e.ang / (TAU / 2)); if (t !== this.ft) { this.ft = t; this.fl = 1; } const f = .20 + .95 * this.fl; this.cm.u.uTint.value.setRGB(f * .62, f * .90, f); this.cm.u.uGlow.value.setRGB(.05 * this.fl, .06 * this.fl, .06 * this.fl); this.gap.forEach((g, i) => { g.visible = i === this.where; }); const g = this.gap[this.where]; this.open_ = damp(this.open_ || 0, this.fl > .5 ? 1 : 0, 26, dt); g.position.z = .01 + .02 * this.open_; this.gape(this.open_); } // 跟着转速一闪一闪：转着的曲轴看着像停住了，闪一下裂纹张一下
    for (const k of LOWER) { const f = this.pool[k], v = this.lv?.[k] || 0; f.visible = f.top.visible = v > .01; f.scale.y = Math.max(.01, v * 1.32); f.top.position.y = 3.36 - f.scale.y; f.top.rotation.z = Math.sin(G.now * 7 + k) * .06; }
    let n = 0; for (const c of e.cyls) { if (!(c.wet > .02)) continue; this.seed.forEach(([x, y, z, s], i) => { if (n >= 90) return; const f = c.wet * 1.4 - i / 30 * .4; if (f <= 0) return; const q = P(c.k, x, 3.5 + y, .60 + z); o.position.copy(q); if (c.fly) o.position.addScaledVector(V(x * 5, y * 5 - c.fly * 2, 2.4), c.fly); o.rotation.set(0, 0, 0); o.scale.setScalar(s * Math.min(1, f * 2)); o.scale.y *= 1.25; o.updateMatrix(); this.wet.setMatrixAt(n++, o.matrix); }); } this.wet.count = n; this.wet.instanceMatrix.needsUpdate = true;
  }
  gape(v) { const g = this.gap[this.where].children[0]; g.material.color.setRGB(.01 + .5 * v * v, .01 + .05 * v, .01); }
  toss(o) { const g = this.junk; o.updateWorldMatrix(true, false); o.matrixWorld.decompose(g.position, g.quaternion, g.scale); g.visible = true; this.jv = { v: V(rnd(-.6, .6), 1.2, 3), t: 0 }; } // 拧下来的旧火花塞弹出来，掉下去
  // 给小机器人端着的图标
  icons(e) { const c = e.cyls[0].plug, pg = grp(...c.children.map(o => { const q = new THREE.Mesh(o.geometry, o.material); return q; })); pg.rotation.set(-.9, .3, 0); const r1 = mesh(rodGeo, this.neu.material); r1.geometry = rodGeo.clone().scale(2.6, 1, 2.6).translate(0, -.98, 0); return { plug: grp(pg), rod: grp(r1) }; }
}

// 九缸星形发动机。z 轴是曲轴，+z 朝向机械师；每个缸在自己的坐标里 y 向外、z 朝镜头
// 模型和贴图由 tools/blender 生成，这里只管装配和运动。用之前先 await Engine.load()
import { THREE, TAU, clamp, sm, mod, V, at, mesh, grp, cvTex, materials, loadMesh, nodeGeo, part, lod, Atlas, pbr, phone } from './kit.js';
export const N = 9, RC = .42, KN = .27, ROD = 2.16, th = k => TAU / 4 - k * TAU / N, U = k => V(Math.cos(th(k)), Math.sin(th(k)), 0), T = k => V(-Math.sin(th(k)), Math.cos(th(k)), 0);
export const fireAt = k => (k % 2 ? TAU : 0) + k * TAU / N; // 点火顺序 1 3 5 7 9 2 4 6 8
export const P = (k, x, y, z) => U(k).multiplyScalar(y).addScaledVector(T(k), -x).setZ(z); // 缸内坐标 → 世界坐标
const rs = .34, rp = .32, rr = .98, ro = .66;

export function heatColor(t, c) { const a = sm(.55, 1, t), b = sm(.95, 1.5, t); return c.setRGB(a * .42 + b * .95, a * a * .035 + b * .16, b * .012); }

// 看穿：所有外壳换成只有边缘发亮的冰蓝材质，坏掉的零件换成实心橙色
const XV = `varying vec3 n,v,w;void main(){vec4 p=vec4(position,1.);vec3 k=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;k=mat3(instanceMatrix)*k;
#endif
w=(modelMatrix*p).xyz;p=modelViewMatrix*p;v=-p.xyz;n=normalMatrix*k;gl_Position=projectionMatrix*p;}`;
const XM = (hot, t) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !hot, blending: THREE.AdditiveBlending, uniforms: { t }, vertexShader: XV, fragmentShader: hot ? 'varying vec3 n,v,w;uniform float t;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.5,.30,.05)*(.45+f)*(.8+.35*sin(t*7.)),1.);}' : 'varying vec3 n,v,w;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),3.2),r=length(w.xy)-mod(t*4.5,7.);gl_FragColor=vec4(vec3(.16,.50,.56)*(f*.115+.0035+exp(-r*r*9.)*.055),1.);}' });

// 缸里的火：上亮下暗，边上卷着火舌，根部带点蓝
const FV = 'varying vec3 p,n,v;void main(){p=position;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}';
const FF = `varying vec3 p,n,v;uniform vec3 color;uniform float t,g;float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}float s(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float y=p.y+1.,w=s(vec2(atan(p.x,p.z)*2.6+t*3.,p.y*g*5.-t*17.))*.65+s(vec2(atan(p.x,p.z)*6.,p.y*g*12.-t*31.))*.35,f=abs(dot(normalize(n),normalize(v)));float a=mix(.35,1.25,y)*smoothstep(.0,.16,y+w*.22)*(.45+.95*w)*mix(.5,1.,f);gl_FragColor=vec4(color*a+vec3(.05,.12,.5)*color.r*.06*(1.-y),1.);}`;

let A = null; // 装好的素材：m 网格、a/b/c 三套图集
export class Engine {
  // 先等低模和小贴图，返回后就能玩；高模和大贴图随后在后台一样样换上
  static async load(on) {
    if (A) return A; const d = 'assets/engine', a = new Atlas(d, 'a'), b = new Atlas(d, 'b'), c = new Atlas(d, 'c'), [m] = await Promise.all([loadMesh(d + '/mesh_s.json', on), a.put('_s', on), b.put('_s', on), c.put('_s', on)]); return A = { m, a, b, c, g: {}, k: {} };
  }
  static async sharpen(big = !phone && (navigator.deviceMemory || 8) >= 8) { // 气缸和曲轴齿轮近景要看，电脑上再换一档 4096
    if (!A || A.done) return; A.done = true; if (!phone) await loadMesh('assets/engine/mesh.json').then(m => { A.m = m; for (const k in A.g) { const [n, keep] = A.k[k]; nodeGeo(m, n, keep, A.g[k]); } }).catch(() => { }); const go = (k, t, L) => A[k].put(t, null, L).catch(() => { }); for (const k of ['a', 'c', 'b']) for (const x of ['nrm', 'base', 'orm']) { if (phone && k === 'b' && x !== 'base') continue; await go(k, phone ? '_m' : '', [x]); } A.hi = 1; if (big) for (const k of ['a', 'c']) for (const x of ['base', 'nrm']) await go(k, '_x', [x]);
  }
  static again() { const L = ['a', 'b', 'c'].map(k => A[k].again()); return Promise.all(L); } // 显存被收走以后重新上传
  xray(on, parts = []) {
    if (!!on === !!this.xr) return; this.xr = !!on; if (!this.xt) { this.xt = { value: 0 }; this.xc = XM(false, this.xt); this.xh = XM(true, this.xt); } const hot = new Set(); parts.forEach(p => p && p.traverse(o => hot.add(o)));
    this.root.traverse(o => { if (!o.isMesh || o.userData.keep) return; if (on) { o.userData.m0 = o.material; o.material = hot.has(o) ? this.xh : this.xc; } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } });
  }
  geo(n, keep, tag = '') { const k = n + tag; A.k[k] = [n, keep]; return A.g[k] || (A.g[k] = nodeGeo(A.m, n, keep)); }
  constructor() {
    if (!A) throw Error('先 await Engine.load()'); const M = this.M = materials(), root = this.root = new THREE.Group(); this.ang = 0; this.cyls = []; this.open = 0; this.gearOut = 0; this.v = []; this.ft = { value: 0 };
    this.mA = pbr(A.a); this.mC = pbr(A.c); this.mB = pbr(A.b); this.mV = pbr(A.b, { vary: 1 }); this.mP = pbr(A.a, { flash: 1 }); this.gG = at(new THREE.PlaneGeometry(.47, 1.4), 0, 2.45, .505); M.ceramic = pbr(A.a); M.glass = new THREE.MeshStandardMaterial({ color: 0, metalness: 0, roughness: .06, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.5 }); M.black = pbr(A.a, { mat: { envMapIntensity: .5 } }); M.black.u.uTint.value.setRGB(.045, .04, .036); this.staticB = []; this.boom = null; this.out = 0;
    for (let k = 0; k < N; k++) { const g = new THREE.Group(); g.rotation.z = th(k) - TAU / 4; g.add(part(this.geo('sector'), this.mV), part(this.geo('frame'), this.mV)); g.children.forEach(o => o.userData.I = [k * 1.37 + .2, 0, 0]); root.add(g); this.staticB.push(g); }
    this.fixed = part(this.geo('fixed'), this.mB); root.add(this.fixed);
    for (let k = 0; k < N; k++) this.cylinder(k);
    this.crankset(); this.gearset(); this.cover(); this.prop(); this.pose();
  }
  cylinder(k) {
    const M = this.M, g = new THREE.Group(), c = { k, g, temp: .35, flash: 0, lift: [0, 0], shake: 0 }, a = this.mA; g.rotation.z = th(k) - TAU / 4; c.u = U(k); const G = n => part(this.geo(n), a);
    c.mat = pbr(A.a, { heat: 1, flash: 1, vary: 1 }); c.mat.u.uSeed.value = k * .73 + .11; c.I = [0, 0, 0]; c.body = part(this.geo('cyl'), c.mat); c.body.userData.body = 1; g.add(c.body);
    const gl = c.glass = mesh(this.gG, M.glass, false); gl.renderOrder = 5; g.add(gl);
    c.rock = []; c.push = []; c.spring = []; for (let i = 0; i < 2; i++) { const p = G('push' + i), r = grp(G('rock' + i)), s = G('spring' + i); r.position.set((i ? 1 : -1) * .3, 3.9, .6); p.position.y = 2.82; g.add(p, r, s); c.push.push(p); c.rock.push(r); c.spring.push(s); }
    c.plug = grp(G('plug0'), part(this.geo('plug1'), M.ceramic), G('plug2')); c.plug.position.set(0, 3.5, .49); c.wire = grp(G('wire')); c.nut = grp(G('nut')); c.nut.position.set(.72, 2.05, .5); g.add(c.plug, c.wire, c.nut);
    c.piston = part(this.geo('piston'), this.mP); c.piston.userData.I = c.I; g.add(c.piston);
    c.fire = new THREE.Mesh(new THREE.CylinderGeometry(.40, .40, 1, 32, 6).translate(0, -.5, 0), new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(0) }, t: this.ft, g: { value: 1 } }, vertexShader: FV, fragmentShader: FF, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); c.fire.material.color = c.fire.material.uniforms.color.value; c.fire.position.y = 3.34; g.add(c.fire); this.root.add(g); this.cyls.push(c);
  }
  crankset() {
    const cr = this.crank = new THREE.Group(), m = this.mC; cr.add(part(this.geo('crank'), m)); this.mark = part(this.geo('mark'), m, false); cr.add(this.mark); this.hub = grp(part(this.geo('hub'), m)); this.rods = []; for (let k = 0; k < N; k++) this.rods.push(part(this.geo(k ? 'rod' : 'mrod'), m)); this.root.add(cr, this.hub, ...this.rods);
  }
  gearset() {
    const m = this.mC, G = this.gears = new THREE.Group(), g = n => part(this.geo(n), m); this.ring = g('ring'); this.tdc = g('tdc'); this.tdc.castShadow = false; this.sun = grp(g('sun')); this.carrier = new THREE.Group(); this.arm = g('carrier'); this.carrier.add(this.arm); this.planets = []; this.cap = g('cap');
    for (let i = 0; i < 3; i++) { const f = i * TAU / 3, mt = pbr(A.c); mt.emissive = mt.u.uGlow.value; const p = grp(part(this.geo('planet'), mt)); p.position.set(Math.cos(f) * ro, Math.sin(f) * ro, 0); p.userData = { mt, p0: f + Math.PI - TAU / 16 * (.5 - 17 * f / TAU) }; this.carrier.add(p); this.planets.push(p); }
    G.add(this.ring, this.tdc, this.sun, this.carrier, this.cap); G.position.z = .3; this.root.add(G);
  }
  cover() {
    const M = this.M, p = this.door = new THREE.Group(); p.position.set(-1.45, 0, .62); this.lid = part(this.geo('door'), this.mB); this.knob = part(this.geo('knob'), this.mB); p.add(this.lid, this.knob);
    const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 512; const h = pc.getContext('2d'); h.scale(2, 2); h.fillStyle = '#6e1710'; h.fillRect(0, 0, 512, 256); h.strokeStyle = h.fillStyle = '#d9c391'; h.lineWidth = 5; h.beginPath(); h.roundRect(13, 13, 486, 230, 14); h.stroke(); h.lineWidth = 1.5; h.beginPath(); h.roundRect(21, 21, 470, 214, 10); h.stroke(); h.textAlign = 'center'; h.font = '900 56px "Noto Sans SC",sans-serif'; h.fillText('星形九缸 九型', 256, 90); h.fillRect(60, 108, 392, 2); h.font = '700 28px B612,"Noto Sans SC",sans-serif'; h.fillText('点火顺序', 256, 144); h.font = '700 42px B612,sans-serif'; h.fillText('1 3 5 7 9 2 4 6 8', 256, 200);
    const w = document.createElement('canvas'); w.width = 1024; w.height = 512; const q = w.getContext('2d'); q.drawImage(pc, 0, 0); const im = q.getImageData(0, 0, 1024, 512), d = im.data; for (let i = 0; i < d.length; i += 4) { const br = d[i + 1] > 90 ? 1 : 0, n = Math.random() * 30; d[i] = 255; d[i + 1] = br ? 70 + n : 105 + n; d[i + 2] = br ? 255 : 20; } q.putImageData(im, 0, 0); const mr = cvTex(w); // 字和边框是露铜，底子是烤漆
    const s = new THREE.Shape(), a = .372, b = .19, r = .03; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const pg = new THREE.ExtrudeGeometry(s, { depth: .008, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 6 }), uv = pg.attributes.uv, ps = pg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / a / 2 + .5, ps.getY(i) / b / 2 + .5);
    this.plate = mesh(at(pg, 1.45, -.8, .101), new THREE.MeshStandardMaterial({ map: cvTex(pc, 1, true), metalness: 1, metalnessMap: mr, roughness: 1, roughnessMap: mr })); p.add(this.plate); this.root.add(p); const bm = pbr(A.c);
    this.bolts = []; for (let i = 0; i < 6; i++) { const a = TAU / 4 - i * TAU / 6 + TAU / 12, b = grp(part(this.geo('bolt6'), bm)); b.position.set(Math.cos(a) * 1.29, Math.sin(a) * 1.29, .69); b.userData = { a, z: .69 }; this.bolts.push(b); this.root.add(b); }
  }
  prop() { // 桨毂和桨叶是真的，外加一圈转出来的虚影
    this.propMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, v: { value: 1 }, l: { value: new THREE.Color(.3, .4, .42) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float a,v;uniform vec3 l;void main(){float r=length(p)/8.6,t=atan(p.y,p.x)-a,b=0.;for(int i=0;i<3;i++){float d=mod(t+float(i)*2.0944,6.28318);b+=exp(-d*mix(9.,1.5,v))*smoothstep(0.,.22,d)*.85;b+=smoothstep(.16,.0,min(d,6.28318-d))*.30;}float e=smoothstep(1.,.985,r)*smoothstep(.10,.18,r);float tip=smoothstep(.9,.91,r)*smoothstep(.985,.975,r);vec3 c=mix(vec3(.012,.018,.02),vec3(.55,.34,.04),tip*.6);gl_FragColor=vec4(c,clamp(b,0.,1.)*e*mix(.5,.3,tip)*v);}' });
    const m = this.disc = new THREE.Mesh(new THREE.CircleGeometry(8.6, 96), this.propMat); m.position.z = -3.6; this.root.add(m); const bl = q => q.m === 'blk' || q.m === 'mark'; this.screw = grp(part(this.geo('prop', q => !bl(q), 'h'), this.mB)); this.blades = part(this.geo('prop', bl, 'b'), this.mB, false); this.screw.add(this.blades); this.screw.position.z = -3.6; this.root.add(this.screw); this.still(0);
  }
  // 按曲轴转角摆好所有零件
  pose() {
    const a = this.ang, f = TAU / 4 - a, px = Math.cos(f) * RC, py = Math.sin(f) * RC, L0 = ROD + KN, d0 = py + Math.sqrt(L0 * L0 - px * px), rho = Math.atan2(d0 - py, -px) - TAU / 4; this.crank.rotation.z = -a; this.hub.position.set(px, py, 0); this.hub.rotation.z = rho;
    for (let k = 0; k < N; k++) {
      const t = th(k), ux = Math.cos(t), uy = Math.sin(t), kx = px + KN * Math.cos(t + rho), ky = py + KN * Math.sin(t + rho), s = kx * ux + ky * uy, q = -kx * uy + ky * ux, d = s + Math.sqrt(ROD * ROD - q * q), r = this.rods[k], c = this.cyls[k]; r.position.set(kx, ky, 0); r.rotation.z = Math.atan2(uy * d - ky, ux * d - kx) - TAU / 4; c.piston.position.y = d; c.d = d;
      const ph = c.ph = mod((a - fireAt(k)) / TAU, 2), lf = [ph > .5 && ph < 1 ? Math.sin((ph - .5) * TAU) : 0, ph > 1 && ph < 1.5 ? Math.sin((ph - 1) * TAU) : 0]; for (let i = 0; i < 2; i++) { const v = c.stuck === i ? .35 + .08 * Math.sin(a * 23) : lf[i], x = i ? 1 : -1, y = 1 - v * .36; c.lift[i] = v; c.rock[i].rotation.z = x * v * .34; c.push[i].position.y = 2.82 + v * .058; c.spring[i].scale.y = y; c.spring[i].position.y = 3.687 * (1 - y); }
    }
    const wc = a * rs / (rs + rr); this.sun.rotation.z = -a; this.carrier.rotation.z = -wc; this.planets.forEach(p => p.rotation.z = p.userData.p0 + wc * (rr / rp)); this.carA = -wc; this.propMat.uniforms.a.value = -a * 1.0; this.screw.rotation.z = -a;
    // 盖板像舱门一样向左打开；齿轮组往外抽，停在右边
    this.door.rotation.y = -this.open * 2.25; const o = this.gearOut, z = sm(0, .45, o), x = sm(.4, 1, o); this.gears.position.set(x * 3.5, -x * 1.1, .3 + z * 1.5 + x * .4); this.gears.rotation.y = -x * .6;
  }
  // 点火闪光和发热；work(k) 表示这个缸能不能点着
  glow(dt, work) {
    if (this.xr) return; this.ft.value = (this.ft.value + dt) % 60;
    for (const c of this.cyls) { const on = work(c.k), p = c.ph, e = on && p < .55 ? Math.exp(-p * 7.5) : 0; c.flash = Math.max(e, 0); const gap = Math.max(.02, 3.34 - c.d - .24); c.fire.visible = e > .004; c.fire.scale.set(1, gap, 1); c.fire.material.uniforms.g.value = gap; const q = Math.pow(e, 1.7); c.fire.material.color.setRGB(q * 6.5, q * (.9 + 1.1 * e), q * .36 * e); heatColor(c.temp, c.mat.u.uHeat.value); c.mat.u.uFrost.value = c.frost || 0; c.mat.u.uFlash.value = c.I[1] = q; c.I[2] = c.d; c.g.position.set(rndS(c.shake), rndS(c.shake), 0); if (this.out) { c.g.position.addScaledVector(c.u, this.out); c.fire.visible = false; } }
  }
  // 每帧渲染前调一次。九份一样的零件合成一次绘制（细模一次、粗模一次），看不见的不画；手机上隔远了或者在画面边上的用粗模。H 是画面有多少像素高
  herd(cam, H) {
    const h0 = this.hd || (this.hd = this.flock()), base = this.xr ? this.xc : null; this.root.updateMatrixWorld(); cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const F = cam.projectionMatrix.elements[5] * H * .5, ax = Math.min(1, cam.aspect * 1.4);
    const far = (e = .42) => { if (!phone) return false; const d = bs.center.distanceTo(cam.position); bs.center.project(cam); return F / Math.max(.5, d) * (Math.max(Math.abs(bs.center.x) * ax, Math.abs(bs.center.y)) > e ? e * .6 : 1) < 120; }, put = o => bs.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    for (const h of h0.H) {
      const n = [0, 0]; for (const o of h.L) { let on = o.material === (base || h.mat); for (let q = o; on && q && q !== this.root; q = q.parent) on = q.visible; o.layers.mask = on ? 0 : 1; if (!on) { if (o.userData.pt) { put(o); o.userData.far = far(); } continue; } put(o); bs.radius += .5; if (!fr.intersectsSphere(bs)) continue; const i = h.m[1] && far() ? 1 : 0, m = h.m[i]; o.matrixWorld.toArray(m.instanceMatrix.array, n[i] * 16); if (o.userData.I) m.instanceColor.array.set(o.userData.I, n[i] * 3); n[i]++; }
      h.m.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    }
    for (const o of h0.S) { put(o); o.userData.far = far(o.userData.body ? .30 : .6); }
  }
  flock() {
    const by = new Map(), S = [], H = []; this.root.traverse(o => { if (!o.isMesh || o.userData.keep || !(o.geometry.userData.hi || o.geometry === this.gG)) return; const k = o.geometry.uuid; by.has(k) ? by.get(k).push(o) : by.set(k, [o]); });
    for (const L of by.values()) {
      const g = L[0].geometry, pl = g === A.g.plug1, M = o => o.userData.m0 || o.material, mat = pl ? this.M.ceramic : M(L[0]); if (L.length < 3 || (!pl && L.some(o => M(o) !== mat))) { S.push(...L); continue; }
      if (!g.boundingSphere) g.computeBoundingSphere(); const two = g.userData.hi, mk = i => { const q = new THREE.InstancedMesh(g, mat, L.length); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3), 3); if (two) { lod(q); q.userData.far = !!i; } q.castShadow = L[0].castShadow; q.receiveShadow = L[0].receiveShadow; q.renderOrder = L[0].renderOrder; q.frustumCulled = q.matrixWorldAutoUpdate = false; this.root.add(q); if (this.xr) { q.userData.m0 = mat; q.material = this.xc; } return q; };
      if (two) L.forEach(o => o.userData.pt = 1); H.push({ g, mat, L, m: two && phone ? [mk(0), mk(1)] : [mk(0)] });
    } return { H, S };
  }
  still(k) { this.blades.visible = k > .02; this.propMat.uniforms.v.value = 1 - k; } // 0 转成虚影，1 看得清桨叶
  // 演示用：在 pose() 之后调用，把整机一层一层拉开。d 前盖 g 齿轮 c 气缸 p 缸上小件 s 机匣 f 机架，都是距离；不传就全部归位
  blow(o) {
    const { d = 0, g = 0, c = 0, p = 0, s = 0, f = 0 } = o || {}; this.out = c; this.door.position.set(-1.45 - d * .25, d * .10, .62 + d); this.bolts.forEach(b => { b.position.z = b.userData.z + d * 1.35; b.position.x = Math.cos(b.userData.a) * (1.29 + d * .16); b.position.y = Math.sin(b.userData.a) * (1.29 + d * .16); }); this.gears.position.z += g;
    for (const q of this.cyls) { q.piston.position.y = q.d - c; q.plug.position.z = .49 + p * .85; q.wire.position.z = p * 1.25; q.nut.position.z = .5 + p * .6; q.glass.position.z = p * .30; q.rock.forEach((r, i) => { r.position.z = .6 + p * .45; q.push[i].position.z = p * .25; }); }
    for (const b of this.staticB) { b.children[0].position.z = -s; b.children[1].position.z = -f; } this.fixed.position.z = -s; this.screw.position.z = this.disc.position.z = -3.6 - s * 1.1;
  }
}
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), bs = new THREE.Sphere();
const rndS = s => s ? (Math.random() - .5) * s : 0;

// 九缸星形发动机。z 轴是曲轴，+z 朝向机械师；每个缸在自己的坐标里 y 向外、z 朝镜头
import { THREE, TAU, clamp, lerp, sm, mod, V, box, cyl, tube, at, mg, ext, lathe, mesh, grp, gearPts, hole, disc, cvTex, materials } from './kit.js';
export const N = 9, RC = .42, KN = .27, ROD = 2.16, th = k => TAU / 4 - k * TAU / N, U = k => V(Math.cos(th(k)), Math.sin(th(k)), 0), T = k => V(-Math.sin(th(k)), Math.cos(th(k)), 0);
export const fireAt = k => (k % 2 ? TAU : 0) + k * TAU / N; // 点火顺序 1 3 5 7 9 2 4 6 8
const rs = .34, rp = .32, rr = .98, ro = .66;

export function heatColor(t, c) { const a = sm(.55, 1, t), b = sm(.95, 1.5, t); return c.setRGB(a * .42 + b * .95, a * a * .035 + b * .16, b * .012); }

// 看穿：所有外壳换成只有边缘发亮的冰蓝材质，坏掉的零件换成实心橙色
const XV = `varying vec3 n,v,w;void main(){vec4 p=vec4(position,1.);vec3 k=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;k=mat3(instanceMatrix)*k;
#endif
w=(modelMatrix*p).xyz;p=modelViewMatrix*p;v=-p.xyz;n=normalMatrix*k;gl_Position=projectionMatrix*p;}`;
const XM = (hot, t) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !hot, blending: THREE.AdditiveBlending, uniforms: { t }, vertexShader: XV, fragmentShader: hot ? 'varying vec3 n,v,w;uniform float t;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.5,.30,.05)*(.45+f)*(.8+.35*sin(t*7.)),1.);}' : 'varying vec3 n,v,w;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4),r=length(w.xy)-mod(t*4.5,7.);gl_FragColor=vec4(vec3(.16,.50,.56)*(f*.30+.010+exp(-r*r*9.)*.16),1.);}' });

export class Engine {
  xray(on, parts = []) {
    if (!!on === !!this.xr) return; this.xr = !!on; if (!this.xt) { this.xt = { value: 0 }; this.xc = XM(false, this.xt); this.xh = XM(true, this.xt); } const hot = new Set(); parts.forEach(p => p && p.traverse(o => hot.add(o)));
    this.root.traverse(o => { if (!o.isMesh || o.userData.keep) return; if (on) { o.userData.m0 = o.material; o.material = hot.has(o) ? this.xh : this.xc; } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } });
  }
  constructor() {
    const M = this.M = materials(), root = this.root = new THREE.Group(); this.ang = 0; this.cyls = []; this.open = 0; this.gearOut = 0; this.v = [];
    // 机匣：九边形鼓，正面敞开
    const s = new THREE.Shape(); for (let i = 0; i < N; i++) { const a = th(i) + TAU / 18, q = 1.5 / Math.cos(TAU / 18); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); hole(s, 0, 0, 1.33);
    root.add(mesh(at(ext(s, 1.2, .03), 0, 0, -.74), M.enamel), mesh(at(cyl(1.36, .1, 64), 0, 0, -.74, TAU / 4), M.dark), mesh(at(new THREE.TorusGeometry(1.36, .05, 12, 80), 0, 0, .5), M.steel));
    root.add(mesh(at(new THREE.CylinderGeometry(1.34, 1.34, 1.2, 72, 1, true), 0, 0, -.13, TAU / 4), Object.assign(M.dark.clone(), { side: THREE.BackSide, color: new THREE.Color(0x4a5654) }), false)); const ribs = []; for (let i = 0; i < 18; i++) ribs.push(at(box(.05, .85, .16, .02), 0, .86, -.64, 0, 0, i * TAU / 18)); root.add(mesh(mg(ribs), M.cast), mesh(at(cyl(.46, .3, 40), 0, 0, -.62, TAU / 4), M.steel));
    // 点火线总成
    root.add(mesh(new THREE.TorusGeometry(1.83, .075, 14, 120).translate(0, 0, .86), M.brass)); const cl = []; for (let i = 0; i < N; i++) { const a = th(i) + TAU / 18; cl.push(at(box(.2, .2, .22, .03), Math.cos(a) * 1.83, Math.sin(a) * 1.83, .86, 0, 0, a), at(cyl(.035, .5, 10), Math.cos(a) * 1.74, Math.sin(a) * 1.74, .62, TAU / 4)); } root.add(mesh(mg(cl), M.dark));
    // 排气总管、机架
    root.add(mesh(new THREE.TorusGeometry(3.15, .23, 18, 120).translate(0, 0, -1.42), M.exhaust));
    const fr = []; for (const z of [-2.6, .2]) fr.push(new THREE.TorusGeometry(5.05, .07, 8, 96).translate(0, 0, z)); fr.push(new THREE.TorusGeometry(5.3, .14, 10, 96).translate(0, 0, 3.4)); const rv = [];
    for (let i = 0; i < N; i++) { const a = th(i) + TAU / 18, c = Math.cos(a), q = Math.sin(a); fr.push(tube([[c * 5.05, q * 5.05, -2.6], [c * 5.1, q * 5.1, .2], [c * 5.3, q * 5.3, 3.4]], .055, 12, 8), tube([[c * 2.5, q * 2.5, -1], [c * 5.28, q * 5.28, 3.3]], .085, 6, 12)); }
    for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; rv.push(at(new THREE.SphereGeometry(.035, 8, 6), Math.cos(a) * 5.24, Math.sin(a) * 5.24, 3.54)); } root.add(mesh(mg(fr), M.zinc), mesh(mg(rv), M.steel, false));
    for (let k = 0; k < N; k++) this.cylinder(k);
    this.crankset(); this.gearset(); this.cover(); this.prop(); this.pose();
  }
  cylinder(k) {
    const M = this.M, g = new THREE.Group(); g.rotation.z = th(k) - TAU / 4; const c = { k, g, temp: .35, flash: 0, lift: [0, 0], shake: 0 }; const hot = c.hot = M.dark.clone(), hotH = c.hotH = M.cast.clone(); hot.emissive = new THREE.Color(0); hotH.emissive = new THREE.Color(0);
    const F = []; for (let i = 0; i < 17; i++) { const y = 1.78 + i * .092, R = .50 + .13 * sm(0, 1, i / 16), a = .56, h = new THREE.Shape(); h.absarc(0, 0, R, -TAU / 4 + a, TAU * .75 - a, false); h.absarc(0, 0, .40, TAU * .75 - a, -TAU / 4 + a, true); h.closePath(); F.push(at(ext(h, .026, .006, 22), 0, y, 0, -TAU / 4)); }
    g.add(mesh(mg(F), hot)); const lin = mesh(new THREE.CylinderGeometry(.42, .42, 1.8, 40, 1, true, .54, TAU - 1.08).translate(0, 2.45, 0), M.linerMat || (M.linerMat = Object.assign(M.steel.clone(), { side: THREE.DoubleSide, color: new THREE.Color(0x8b9496) }))); g.add(lin);
    // 观察窗
    const w = new THREE.Shape(); w.moveTo(-.33, -.8); w.lineTo(.33, -.8); w.lineTo(.33, .8); w.lineTo(-.33, .8); w.closePath(); const wh = new THREE.Path(); wh.moveTo(-.235, -.7); wh.lineTo(-.235, .7); wh.lineTo(.235, .7); wh.lineTo(.235, -.7); wh.closePath(); w.holes.push(wh);
    const wb = []; for (let i = 0; i < 5; i++) for (const x of [-.285, .285]) wb.push(at(cyl(.022, .03, 6), x, 1.78 + i * .335, .575, TAU / 4)); g.add(mesh(at(ext(w, .07, .012), 0, 2.45, .47), M.brass), mesh(mg(wb), M.dark, false)); const gl = mesh(at(new THREE.PlaneGeometry(.47, 1.4), 0, 2.45, .5), M.glass, false); gl.renderOrder = 5; g.add(gl);
    // 底座与缸头
    const nut = [at(box(1.0, .09, 1.0, .02), 0, 1.57, 0)]; for (const [x, z] of [[-.42, .42], [.42, .42], [-.42, -.42], [.42, -.42]]) nut.push(at(cyl(.055, .08, 6), x, 1.65, z)); g.add(mesh(mg(nut), M.steel));
    const H = [at(box(1.06, .42, .94, .09), 0, 3.5, 0)]; for (let i = 0; i < 9; i++) H.push(at(box(.028, .5 + .1 * Math.sin(i / 8 * 3.14), 1.06, .01), -.48 + i * .12, 3.66, 0)); g.add(mesh(mg(H), hotH));
    const rb = []; for (const x of [-1, 1]) { rb.push(at(box(.31, .26, .72, .07), x * .4, 3.96, -.06, 0, 0, -x * .35), at(box(.2, .06, .5, .02), x * .45, 4.11, -.06, 0, 0, -x * .35)); } g.add(mesh(mg(rb), M.black));
    // 推杆与摇臂
    c.rock = []; c.push = []; const gu = []; for (const x of [-1, 1]) { gu.push(at(cyl(.075, .3, 14), x * .45, 1.72, .62)); const p = mesh(at(cyl(.036, 2.05, 12), x * .46, 2.82, .66), M.bright); g.add(p); c.push.push(p); const r = grp(mesh(mg([at(box(.46, .1, .12, .04), 0, 0, 0), at(cyl(.075, .17, 16), 0, 0, 0, TAU / 4), at(cyl(.05, .12, 6), x * .18, .07, 0)]), M.steel)); r.position.set(x * .3, 3.9, .6); g.add(r); c.rock.push(r); } g.add(mesh(mg(gu), M.brass));
    // 火花塞与高压线
    const pl = c.plug = grp(mesh(at(cyl(.125, .1, 6), 0, 0, .05, TAU / 4), M.steel), mesh(mg([at(cyl(.07, .2, 16, .055), 0, 0, .2, TAU / 4)]), M.ceramic), mesh(mg([at(cyl(.03, .1, 10), 0, 0, .33, TAU / 4), at(cyl(.06, .3, 14), 0, 0, -.13, TAU / 4)]), M.steel)); pl.position.set(0, 3.5, .49); g.add(pl);
    const bw = c.wire = grp(mesh(mg([at(cyl(.08, .16, 14), 0, 3.5, .86, TAU / 4), tube([[0, 3.5, .92], [.02, 3.42, 1.05], [.16, 3.0, 1.04], [.35, 2.3, .98], [.42, 1.95, .92], [.36, 1.78, .86]], .042, 40, 10)]), M.red)); g.add(bw);
    // 油管接头（右侧）
    c.nut = grp(mesh(mg([at(cyl(.135, .15, 6), 0, 0, 0, TAU / 4), at(cyl(.09, .28, 16), 0, 0, 0, TAU / 4)]), M.brass)); c.nut.position.set(.72, 2.05, .5); g.add(c.nut, mesh(mg([tube([[.72, 2.05, .44], [.74, 2.05, .2], [.66, 2.5, .05], [.62, 3.1, .1], [.5, 3.38, .2]], .05, 30, 10), tube([[.72, 2.05, .56], [.72, 2.03, .72], [.68, 1.8, .74], [.56, 1.55, .5]], .05, 24, 10)]), M.copper));
    g.add(mesh(tube([[-.3, 3.45, -.4], [-.34, 3.5, -.85], [-.3, 3.32, -1.25], [-.2, 3.15, -1.42]], .15, 20, 14), M.exhaust), mesh(tube([[.3, 3.45, -.4], [.34, 3.35, -.8], [.32, 2.4, -.86], [.3, 1.5, -.7]], .12, 24, 12), M.black));
    // 活塞与燃烧
    c.piston = mesh(mg([lathe([[0, .24], [.36, .24], [.385, .215], [.385, .17], [.36, .165], [.36, .14], [.385, .135], [.385, .09], [.36, .085], [.36, .06], [.385, .055], [.385, -.2], [.33, -.2], [.33, -.1]], 40), at(cyl(.07, .6, 16), 0, 0, 0, TAU / 4)]), M.alu); g.add(c.piston);
    c.fire = new THREE.Mesh(new THREE.CylinderGeometry(.37, .37, 1, 28, 1).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); c.fire.position.y = 3.32; g.add(c.fire);
    this.root.add(g); this.cyls.push(c);
  }
  crankset() {
    const M = this.M, cr = this.crank = new THREE.Group(), web = () => { const s = new THREE.Shape(); s.absarc(0, RC, .25, 0, Math.PI, false); s.lineTo(-.3, -.1); s.absarc(0, 0, 1.06, Math.PI + .42, TAU - .42, false); s.lineTo(.3, -.1); s.closePath(); return s; };
    const w1 = web(); hole(w1, -.38, -.72, .09); hole(w1, .38, -.72, .09); this.webMat = M.steel.clone(); cr.add(mesh(at(ext(web(), .14, .02), 0, 0, -.42), M.steel), mesh(at(ext(w1, .11, .018), 0, 0, .13), this.webMat), mesh(mg([at(cyl(.2, .7, 32), 0, RC, -.02, TAU / 4), at(cyl(.24, .5, 32), 0, 0, -.5, TAU / 4), at(cyl(.17, .5, 32), 0, 0, .5, TAU / 4)]), M.bright));
    this.mark = mesh(at(cyl(.06, .03, 20), 0, 1.02 - 1.7, .345, TAU / 4), M.yellow, false); this.mark.position.set(0, 0, 0); cr.add(this.mark); this.root.add(cr);
    const hb = [], hs = disc(.4); for (let k = 0; k < N; k++) hole(hs, Math.cos(th(k)) * KN, Math.sin(th(k)) * KN, .045); hole(hs, 0, 0, .19); hb.push(at(ext(hs, .2, .015), 0, 0, -.1)); this.hub = grp(mesh(mg(hb), M.steel)); const kp = []; for (let k = 0; k < N; k++) kp.push(at(cyl(.05, .3, 14), Math.cos(th(k)) * KN, Math.sin(th(k)) * KN, 0, TAU / 4)); this.hub.add(mesh(mg(kp), M.brass)); this.root.add(this.hub);
    const rg = mg([at(box(.17, ROD - .16, .12, .04), 0, ROD / 2, 0), at(cyl(.1, .14, 20), 0, .02, 0, TAU / 4), at(cyl(.12, .16, 20), 0, ROD, 0, TAU / 4)]); this.rods = []; for (let k = 0; k < N; k++) { const r = mesh(rg, M.steel); this.rods.push(r); this.root.add(r); }
  }
  gearset() {
    const M = this.M, G = this.gears = new THREE.Group(); const ring = disc(1.3); ring.holes.push(new THREE.Path(gearPts(rr, 49, -.036).reverse())); this.ring = mesh(at(ext(ring, .12, .012), 0, 0, 0), M.brass); G.add(this.ring);
    const lug = []; for (let i = 0; i < 12; i++) lug.push(at(cyl(.04, .04, 6), Math.cos(i * TAU / 12) * 1.17, Math.sin(i * TAU / 12) * 1.17, .15, TAU / 4)); G.add(mesh(mg(lug), M.dark)); this.tdc = mesh(at(cyl(.055, .03, 20), 0, 1.17, .145, TAU / 4), M.yellow, false); G.add(this.tdc);
    const ss = new THREE.Shape(gearPts(rs, 17)); hole(ss, 0, 0, .1); this.sun = grp(mesh(ext(ss, .12, .01), M.steel)); G.add(this.sun); this.carrier = new THREE.Group(); this.planets = [];
    for (let i = 0; i < 3; i++) { const f = i * TAU / 3, s = new THREE.Shape(gearPts(rp, 16)); hole(s, 0, 0, .07); for (let j = 0; j < 5; j++) hole(s, Math.cos(j * TAU / 5) * .185, Math.sin(j * TAU / 5) * .185, .052); const mt = M.steel.clone(); mt.emissive = new THREE.Color(0); const p = grp(mesh(ext(s, .12, .01), mt)); p.position.set(Math.cos(f) * ro, Math.sin(f) * ro, 0); p.userData = { mt, p0: f + Math.PI - TAU / 16 * (.5 - 17 * f / TAU) }; this.carrier.add(p); this.planets.push(p); }
    const arm = []; for (let i = 0; i < 3; i++) { const f = i * TAU / 3; arm.push(at(box(ro, .17, .07, .03), Math.cos(f) * ro / 2, Math.sin(f) * ro / 2, .165, 0, 0, f), at(cyl(.13, .08, 24), Math.cos(f) * ro, Math.sin(f) * ro, .165, TAU / 4)); } arm.push(at(cyl(.24, .08, 32), 0, 0, .165, TAU / 4)); this.carrier.add(mesh(mg(arm), M.dark)); const caps = []; for (let i = 0; i < 3; i++) caps.push(at(cyl(.06, .06, 16), Math.cos(i * TAU / 3) * ro, Math.sin(i * TAU / 3) * ro, .21, TAU / 4)); this.carrier.add(mesh(mg(caps), M.brass)); G.add(this.carrier);
    this.cap = mesh(at(lathe([[0, .2], [.05, .2], [.09, .17], [.09, .08], [.15, .06], [.15, 0]], 32), 0, 0, .2, TAU / 4), M.copper); G.add(this.cap); this.ring.rotation.z = (16 * -this.planets[0].userData.p0 / TAU + .5) / 49 * TAU; G.position.z = .3; this.root.add(G);
  }
  cover() {
    const M = this.M, p = this.door = new THREE.Group(); p.position.set(-1.45, 0, .62); const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#c4cac6'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512);
    for (let r = 4; r < 512; r += 1.5) { const v = 170 + Math.random() * 70 | 0; g.strokeStyle = `rgba(${v},${v + 4},${v},.55)`; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); } const m = cvTex(c, 1, true); const plate = new THREE.MeshStandardMaterial({ map: m, metalness: 1, roughness: .36, bumpMap: m, bumpScale: .4 });
    const lt = mesh(lathe([[0, .3], [.2, .3], [.26, .27], [.3, .2], [.56, .15], [.62, .1], [1.02, .08], [1.06, .13], [1.12, .13], [1.15, .08], [1.42, .06], [1.44, .03], [1.44, -.06], [0, -.06]], 96), plate); const u = lt.geometry.attributes.uv, q = lt.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, .5 + q.getX(i) / 3, .5 + q.getZ(i) / 3); lt.rotation.x = TAU / 4; lt.position.x = 1.45; p.add(lt);
    const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256; const h = pc.getContext('2d'); h.fillStyle = '#7d1c14'; h.fillRect(0, 0, 512, 256); h.strokeStyle = '#e9ddc0'; h.lineWidth = 6; h.strokeRect(14, 14, 484, 228); h.fillStyle = '#e9ddc0'; h.textAlign = 'center'; h.font = '900 62px "Noto Sans SC",sans-serif'; h.fillText('不停机九型', 256, 88); h.font = '700 34px B612,"Noto Sans SC",sans-serif'; h.fillText('点火顺序', 256, 144); h.font = '700 42px B612,sans-serif'; h.fillText('1 3 5 7 9 2 4 6 8', 256, 206);
    const pt = cvTex(pc, 1, true); this.plate = mesh(at(new THREE.BoxGeometry(.72, .36, .02), 1.45, -.8, .11), [M.brass, M.brass, M.brass, M.brass, new THREE.MeshStandardMaterial({ map: pt, metalness: .2, roughness: .45 }), M.brass]); p.add(this.plate);
    this.knob = mesh(mg([at(tube([[0, -.2, 0], [.05, -.2, .16], [.05, .2, .16], [0, .2, 0]], .035, 24, 10), 2.55, 0, .08)]), M.brass); p.add(this.knob, mesh(at(cyl(.07, .7, 16), 0, 0, 0), M.dark)); this.root.add(p);
    this.bolts = []; for (let i = 0; i < 6; i++) { const a = TAU / 4 - i * TAU / 6 + TAU / 12, b = grp(mesh(mg([at(cyl(.115, .1, 6), 0, 0, .06, TAU / 4), at(cyl(.15, .02, 24), 0, 0, 0, TAU / 4), at(cyl(.055, .34, 12), 0, 0, -.16, TAU / 4)]), M.dark)); b.position.set(Math.cos(a) * 1.29, Math.sin(a) * 1.29, .69); b.userData = { a, z: .69 }; this.bolts.push(b); this.root.add(b); }
  }
  prop() { // 桨叶转得快，画成一圈虚影
    this.propMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, v: { value: 1 }, l: { value: new THREE.Color(.3, .4, .42) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float a,v;uniform vec3 l;void main(){float r=length(p)/8.6,t=atan(p.y,p.x)-a,b=0.;for(int i=0;i<3;i++){float d=mod(t+float(i)*2.0944,6.28318);b+=exp(-d*mix(9.,1.5,v))*smoothstep(0.,.22,d)*.85;b+=smoothstep(.16,.0,min(d,6.28318-d))*.30;}float e=smoothstep(1.,.985,r)*smoothstep(.16,.2,r);float tip=smoothstep(.9,.91,r)*smoothstep(.97,.96,r);vec3 c=mix(vec3(.012,.018,.02),vec3(.55,.42,.08),tip*.6);gl_FragColor=vec4(c,clamp(b,0.,1.)*e*mix(.5,.3,tip));}' });
    const m = new THREE.Mesh(new THREE.CircleGeometry(8.6, 72), this.propMat); m.position.z = -3.6; this.root.add(m); const sp = mesh(at(lathe([[0, -1.3], [.3, -1.2], [.6, -.8], [.75, -.2], [.75, .3], [.3, .6], [.24, 2.4]], 48), 0, 0, -3.6, TAU / 4), this.M.steel); this.root.add(sp);
  }
  // 按曲轴转角摆好所有零件
  pose() {
    const a = this.ang, f = TAU / 4 - a, px = Math.cos(f) * RC, py = Math.sin(f) * RC, L0 = ROD + KN, d0 = py + Math.sqrt(L0 * L0 - px * px), rho = Math.atan2(d0 - py, -px) - TAU / 4; this.crank.rotation.z = -a; this.hub.position.set(px, py, 0); this.hub.rotation.z = rho;
    for (let k = 0; k < N; k++) {
      const t = th(k), ux = Math.cos(t), uy = Math.sin(t), kx = px + KN * Math.cos(t + rho), ky = py + KN * Math.sin(t + rho), s = kx * ux + ky * uy, q = -kx * uy + ky * ux, d = s + Math.sqrt(ROD * ROD - q * q), r = this.rods[k], c = this.cyls[k]; r.position.set(kx, ky, 0); r.rotation.z = Math.atan2(uy * d - ky, ux * d - kx) - TAU / 4; c.piston.position.y = d; c.d = d;
      const ph = c.ph = mod((a - fireAt(k)) / TAU, 2), lf = [ph > .5 && ph < 1 ? Math.sin((ph - .5) * TAU) : 0, ph > 1 && ph < 1.5 ? Math.sin((ph - 1) * TAU) : 0]; for (let i = 0; i < 2; i++) { const v = c.stuck === i ? .35 + .08 * Math.sin(a * 23) : lf[i], x = i ? 1 : -1; c.rock[i].rotation.z = x * (.16 - v * .34); c.push[i].position.y = v * .085; }
    }
    const wc = a * rs / (rs + rr); this.sun.rotation.z = -a; this.carrier.rotation.z = -wc; this.planets.forEach(p => p.rotation.z = p.userData.p0 + wc * (rr / rp)); this.carA = -wc; this.propMat.uniforms.a.value = -a * 1.0;
    // 盖板像舱门一样向左打开；齿轮组往外抽，停在右边
    this.door.rotation.y = -this.open * 2.25; const o = this.gearOut, z = sm(0, .45, o), x = sm(.4, 1, o); this.gears.position.set(x * 3.5, -x * 1.1, .3 + z * 1.5 + x * .4); this.gears.rotation.y = -x * .6;
  }
  // 点火闪光和发热；work(k) 表示这个缸能不能点着
  glow(dt, work) {
    if (this.xr) return;
    for (const c of this.cyls) { const on = work(c.k), p = c.ph, e = on && p < .55 ? Math.exp(-p * 7.5) : 0; c.flash = Math.max(e, 0); const gap = Math.max(.02, 3.32 - c.d - .24); c.fire.scale.set(1, gap, 1); c.fire.material.color.setRGB(e * 9, e * 3.6, e * .9); heatColor(c.temp, c.hot.emissive); heatColor(c.temp - .12, c.hotH.emissive); c.g.position.set(rndS(c.shake), rndS(c.shake), 0); }
  }
}
const rndS = s => s ? (Math.random() - .5) * s : 0;

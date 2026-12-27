// 助手：跟着玩家到处修机器的小机器人。一体的蛋形身子，玻璃脸，两只夹子，身下四个小轮。
// 只依赖 three，不引用任何一台机器的代码，哪台机器的页面都能直接用：
//   const m = mountMate(el); m.mood('calm' | 'alert' | 'panic' | 'joy'); m.talk(秒);
//   m.look(x, y, 秒)：转头看一边，x -1 左 1 右；m.cheer(秒, 等几毫秒)：高兴一会儿再平静下来
// el 有多大就画多大；el 看不见时不渲染。多处挂载共用一个 WebGL 画布。
// 分两层：Actor 算神情、眼神、说话、小动作和进场，Look 是造型。定稿图在 docs/mate，尺寸和 tools/blender/mate/bot.py 的 buildD() 一致。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 触屏设备算手机
const lite = typeof matchMedia === 'function' && (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches);
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, near = (r, dt) => 1 - Math.exp(-dt * r);
// 自己的随机数，不碰 Math.random，免得影响游戏那边可复现的测试
let seed = 20261; const rnd = (a = 0, b = 1) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ================= 几何小工具 =================
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const mesh = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = o.recv !== false; return q; };
const grp = (...c) => { const g = new THREE.Group(); c.forEach(x => g.add(x)); return g; };
const tint = (g, c) => { c = new THREE.Color(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// 一圈一圈的网：每圈 n 个点首尾相接，共 m 圈，f(第几个 0–1, 第几圈) 给出位置
function net(n, m, f) {
  const p = [], ix = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = f(i / n, j); p.push(v.x, v.y, v.z); }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, b + n, a, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const spin = (pr, n = 48, w) => net(n, pr.length, (u, j) => { const [r, y] = pr[j], a = u * TAU, k = w ? w(u, r, y) : r; return V(Math.sin(a) * k, y, Math.cos(a) * k); }); // 母线绕 y 轴转一圈
const puck = (R, a, b, r, n = 36) => { const p = [[0, a]]; for (let i = 0; i <= 5; i++) { const t = i / 5 * TAU / 4; p.push([R - r + r * Math.sin(t), a + r - r * Math.cos(t)]); } for (let i = 0; i <= 5; i++) { const t = i / 5 * TAU / 4; p.push([R - r + r * Math.cos(t), b - r + r * Math.sin(t)]); } p.push([0, b]); return spin(p, n); }; // 圆角圆柱
// 圆头的弯管，P 是平面 z = 0 上的点，r 是粗细
function finger(P, r, n = 12) {
  const T = P.map((_, i) => P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize()), L = []; for (let i = 0; i < 4; i++) { const a = (1 - i / 4) * TAU / 4; L.push([0, -Math.sin(a), Math.cos(a)]); } P.forEach((_, i) => L.push([i, 0, 1])); for (let i = 1; i <= 4; i++) { const a = i / 4 * TAU / 4; L.push([P.length - 1, Math.sin(a), Math.cos(a)]); }
  const Z = V(0, 0, 1); return net(n, L.length, (u, j) => { const [i, d, k] = L[j], t = T[i], B = t.clone().cross(Z), R = r(i / (P.length - 1)), a = u * TAU; return P[i].clone().addScaledVector(t, d * R).addScaledVector(Z, Math.cos(a) * k * R).addScaledVector(B, Math.sin(a) * k * R); });
}

// ================= 身子的曲面 =================
// |x/.98|^2.45 + |y/1.10|^2.45 + |z/.86|^2.45 = 1，中心高 1.215
const EA = .98, EB = .86, EC = 1.10, EP = 2.45, EY = 1.215, pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
const onEgg = (x, y, off = 0) => { const z = EB * Math.max(1e-6, 1 - Math.abs(x / EA) ** EP - Math.abs(y / EC) ** EP) ** (1 / EP); return V(x, y + EY, z).addScaledVector(V(pw(x / EA, EP - 1) / EA, pw(y / EC, EP - 1) / EC, pw(z / EB, EP - 1) / EB).normalize(), off); };
const ringEgg = (rows, n) => net(n, rows.length, (u, j) => { const [y, e] = rows[j], a = u * TAU, s = Math.sin(a), c = Math.cos(a), r = (Math.max(0, 1 - Math.abs(y / EC) ** EP) / (Math.abs(s / EA) ** EP + Math.abs(c / EB) ** EP)) ** (1 / EP) + e; return V(s * r, y + EY, c * r); });
const rowsEgg = (y0, y1, m, e = 0) => { const f = y => Math.asin(pw(y / EC, EP / 2)), a = f(y0), b = f(y1); return Array.from({ length: m + 1 }, (_, i) => [EC * pw(Math.sin(lerp(a, b, i / m)), 2 / EP), e]); };
// 贴着身子的一块圆角片：半宽 w、半高 h，中间鼓起 bulge，边上往里折。q 记下每个点在正面上的坐标，画脸要用
function plate(w, h, cy, off, bulge, k0, m, n) {
  const q = [], g = net(n, m + 3, (u, j) => { const a = -u * TAU, k = lerp(k0, 1, Math.min(1, j / m)), x = w * pw(Math.cos(a), 2 / 2.8) * k, y = cy + h * pw(Math.sin(a), 2 / 2.8) * k; q.push(x, y); return onEgg(x, y, j > m ? off - (j - m) * .025 : off + bulge * (1 - k ** 3)); });
  g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); return g;
}

// ================= 颜色和材质 =================
const WHITE = 0xf1eee2, GREEN = 0x2f9f8f, DARK = 0x263231, TYRE = 0x1b2322, GLASS = 0x0b1214;
const GLOW = { calm: 0x74e4f2, alert: 0xffc24a, panic: 0xff4b2b, joy: 0xc9f26a }, FACE = Object.keys(GLOW), LIGHT = FACE.map(k => new THREE.Color(GLOW[k]));
const SDF = `float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float oval(vec2 p,vec2 r,float q){vec2 a=abs(p)/r+1e-4;float f=pow(pow(a.x,q)+pow(a.y,q),1./q);return (f-1.)/max(length(pow(a,vec2(q-1.))/r*pow(f,1.-q)),1e-3);}
`;
// 脸：眼睛和嘴按离边缘的远近画在玻璃上，四种神情之间能连着变。uF 是四种神情各占多少，uE 是眨眼、张嘴和眼神
const FACEFN = SDF + `varying vec2 vQ; uniform vec4 uF,uE; uniform vec3 uG;
float face(vec2 p){
  float lid=mix(1.,.09,uE.x),S=uE.y,e=0.,m=0.; vec2 g=p-uE.zw*vec2(.050,.034)-vec2(0.,.25),s=vec2(abs(g.x)-.30,g.y),q=p-uE.zw*vec2(.036,.024)-vec2(0.,-.0458);
  if(uF.x>.004){ e+=uF.x*oval(s,vec2(.1173,.1785*lid),2.5); float d=1e3; for(int i=0;i<6;i++){float a=float(i)/3.-1.,b=a+1./3.;d=min(d,seg(q,vec2(.0765*a,.0286*a*a),vec2(.0765*b,.0286*b*b)));} m+=uF.x*mix(d-.0184,oval(q+vec2(0.,.012),vec2(.070,.014+.062*S),2.),smoothstep(.02,.30,S)); }
  if(uF.y>.004){ e+=uF.y*min(oval(s-vec2(0.,.01),vec2(.153,.1989*lid),2.2),seg(s,vec2(-.153,.3417),vec2(.153,.2703))-.0224); m+=uF.y*oval(q,vec2(.0459+.012*S,.0459+.045*S),2.); }
  if(uF.z>.004){ vec2 t=vec2(s.x,abs(s.y)); e+=uF.z*(seg(t,vec2(.1224,.153),vec2(-.102,0.))-.0388); float d=1e3,A=.0306*(1.+1.1*S); for(int i=0;i<18;i++){float a=float(i)/9.-1.,b=a+1./9.;d=min(d,seg(q,vec2(.1428*a,A*sin(a*9.)),vec2(.1428*b,A*sin(b*9.))));} m+=uF.z*(d-.0204); }
  if(uF.w>.004){ float d=1e3; for(int i=0;i<10;i++){float a=float(i)/5.-1.,b=a+.2;d=min(d,seg(s,vec2(.1734*a,-.0612+.153*(1.-a*a)),vec2(.1734*b,-.0612+.153*(1.-b*b))));} e+=uF.w*(d-.0408); vec2 r=q-vec2(0.,.0306); m+=uF.w*oval(r,vec2(.1326,r.y>0.?.0306:.102+.05*S),2.); }
  return min(e,m);
}
`;
const mats = u => {
  // 亮面漆：颜色写在顶点上，全身共用一种。肚子上的心电图也在这里画，只落在正面那一小块
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0, roughness: .31, clearcoat: .65, clearcoatRoughness: .06 });
  paint.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uB: u.uB, uG: u.uG }); s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = SDF + 'varying vec3 vP; uniform vec3 uB,uG;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 w=vec2(vP.x,vP.y-.585); float ww=length(fwidth(w))*.7; if(vP.z>.3&&abs(w.y)<.34&&abs(w.x)<.36){ float A=uB.x,d=min(min(min(seg(w,vec2(-.30,0.),vec2(-.13,0.)),seg(w,vec2(-.13,0.),vec2(-.06,.12*A))),min(seg(w,vec2(-.06,.12*A),vec2(.035,-.14*A)),seg(w,vec2(.035,-.14*A),vec2(.10,0.)))),seg(w,vec2(.10,0.),vec2(.30,0.)))-.021,b=(w.x-uB.y)*8.;
        float a=smoothstep(.5,-.5,d/ww); diffuseColor.rgb*=1.-a; totalEmissiveRadiance+=uG*(a*(2.8+uB.z*2.4*exp(-b*b))+.02*exp(-max(d,0.)*20.)); }`);
  }; paint.customProgramCacheKey = () => 'mate-paint';
  // 玻璃：脸画在上面，再加一个主光的圆形倒影
  const glass = new THREE.MeshStandardMaterial({ color: GLASS, metalness: 0, roughness: .05, envMapIntensity: 1.7 });
  glass.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uF: u.uF, uE: u.uE, uG: u.uG }); s.vertexShader = 'attribute vec2 q; varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=q;');
    s.fragmentShader = FACEFN + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fd=face(vQ); totalEmissiveRadiance+=uG*(3.*smoothstep(.5,-.5,fd/(length(fwidth(vQ))*.7))+.025*exp(-max(fd,0.)*24.));
      float kd=dot(reflect(-normalize(vViewPosition),normal),directionalLights[0].direction),kw=fwidth(kd); totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(1.05,.98,.90),smoothstep(.9828-kw,.9828+kw,kd));`);
  }; glass.customProgramCacheKey = () => 'mate-glass';
  return { paint, glass, rub: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0, roughness: .5 }) };
};

// ================= 神情 =================
// L / R 两只手的位置（身子的坐标）；px 往前倾，rz 左右晃，op 夹子张开多少
const MOOD = {
  calm: { px: 0, rz: 0, op: 0, L: [-1.30, .675, .14], R: [1.30, .675, .14] },
  alert: { px: .035, rz: 0, op: .06, L: [-1.30, .675, .14], R: [1.30, 1.455, .14] },
  panic: { px: -.03, rz: 0, op: .16, L: [-1.30, 1.455, .14], R: [1.30, 1.455, .14] },
  joy: { px: -.05, rz: .055, op: .05, L: [-1.30, 1.455, .14], R: [1.30, 1.455, .14] },
};
const NUM = ['px', 'rz', 'op'];

// ================= 造型 =================
// 换模型就换这个类，外面不用动。约定：
//   脚底在 y = 0，面朝 +z；scene 里自带灯光；size 是取景：半宽 w、半高 h、脚底离画面下沿多远 foot
//   pose(p) 每一小步调一次，把这一刻的样子摆到自己的零件上，用不到的可以不管：
//     t 时间  dt 这一步多久  cm 动作幅度（系统设了减弱动态时变小）  s 数值，见 MOOD  f 四种神情各占多少，按 FACE 的顺序
//     tk 在不在说话 0–1  syl 这个音节张多大 0–1  pan 慌  joy 高兴  gx gy 往哪看 -1–1  bk 眨眼 0–1
//     hop 跳多高  sq 落地压扁  kick 刚变神情时的一颤  hands 左右两只手的位置  amp 平时晃动的幅度，手机上睡着前会降到 0
//     run 进场时横着走多快  base 平时面朝哪边  tw 原地转圈还剩多少  tight 地方窄不窄（样式里的 --tight），窄就把手收近、少挪动  is(名字) 小动作做到几成：look 张望 tilt 歪头 hand 抬手看 roll 滑开一小段再回来 snap 夹两下  side 往哪边
const PV = .16, WR = .105, SH = V(.98, 1.055, 0), _x = V(), _y = V(), _z = V(), _p = V(), _o = V(), _c1 = V(), _c2 = V(), _d = V(), _n = V(), _b = V(), _a = V(), _t = V(), _m = new THREE.Matrix4();
class Look {
  constructor() {
    this.size = { w: 1.66, h: 1.30, foot: .15 }; const s = this.scene = new THREE.Scene(), root = this.root = new THREE.Group(); s.add(root); const N = lite ? .7 : 1, k = n => Math.round(n * N);
    this.u = { uF: { value: new THREE.Vector4(1, 0, 0, 0) }, uE: { value: new THREE.Vector4() }, uG: { value: new THREE.Color(GLOW.calm) }, uB: { value: V(1, 0, 0) } }; const M = mats(this.u);
    // ---- 身子：白壳、绿底、中间一道细缝；绿框、两侧圆座、背后的插口 ----
    const side = q => at(q, 0, 0, 0, 0, 0, -TAU / 4), belly = [...rowsEgg(-1.09, -.408, k(16), .012), [-.399, .010], [-.394, .004], [-.392, -.006]];
    const shoulder = [-1, 1].map(k => at(puck(.20, -.06, .075, .045), k * .955, SH.y, 0, 0, 0, -k * TAU / 4)), hull = mesh(mergeGeometries([tint(ringEgg(rowsEgg(-.41, EC, k(34)), k(80)), WHITE), tint(ringEgg(belly, k(80)), GREEN), ...[plate(.80, .55, .20, .010, .015, .78, 5, k(110)), ...shoulder, at(puck(.24, -.05, .05, .03), 0, 1.395, -.84, -TAU / 4)].map(g => { g.deleteAttribute('q'); return tint(g, GREEN); })]), M.paint);
    const seam = mesh(mergeGeometries([ringEgg([[-.394, -.004], [-.392, .002], [-.383, .002], [-.381, -.004]], k(80)), at(puck(.15, .02, .07, .02, 28), 0, 1.395, -.84, -TAU / 4)].map(g => tint(g, DARK))), M.rub), glass = mesh(plate(.70, .45, .20, .030, .03, 0, k(16), k(110)), M.glass, { cast: false });
    const turn = this.turn = grp(hull, seam, glass); turn.position.y = -PV; this.yawer = grp(turn); this.lean = grp(this.yawer); this.lean.position.y = PV; root.add(this.lean);
    // ---- 胳膊：一根软管；手：绿袖口、两瓣圆头夹子 ----
    const fp = Array.from({ length: k(16) }, (_, i, L) => { const t = i / (k(16) - 1); return V(.125 * (Math.sin(Math.PI * (.06 + .80 * t)) - Math.sin(Math.PI * .06)), .27 * t, 0); }), fin = [-1, 1].map(q => { const g = finger(fp.map(p => V(p.x * q, p.y, 0)), t => .0535 - .006 * t, k(14)); return tint(g, WHITE); });
    const cuff = mergeGeometries([tint(puck(.128, -.075, .075, .045, k(32)), GREEN), tint(puck(.075, .06, .125, .02, 20), DARK)]), base = .030 + .125 * Math.sin(Math.PI * .06), an = this.an = k(12), am = this.am = 14;
    this.arms = [-1, 1].map(q => { const f = fin.map((g, i) => { const m = mesh(g, M.paint); m.position.set((i ? 1 : -1) * base, .115, 0); return m; }), hose = mesh(tint(net(an, am, (u, j) => V(Math.sin(u * TAU), j, Math.cos(u * TAU))), DARK), M.rub), hand = grp(mesh(cuff, M.paint), ...f); hose.frustumCulled = false; hose.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage); turn.add(hose, hand); return { k: q, hose, hand, f, op: 0 }; });
    // ---- 底盘和四个小轮：收在身下，只露一点边。底盘不跟着身子前后倾 ----
    const deck = net(k(40), 9, (u, j) => { const f = lerp(-1, 1, j / 8) * TAU / 4, r = Math.max(1e-3, Math.cos(f)) ** (2 / 2.8), a = u * TAU, x = Math.sin(a), z = Math.cos(a), q = r / ((Math.abs(x) / .47) ** 2.8 + (Math.abs(z) / .42) ** 2.8) ** (1 / 2.8); return V(x * q, .175 + .085 * pw(Math.sin(f), 2 / 2.8), z * q); });
    const tyre = mergeGeometries([tint(at(puck(WR, -.055, .055, .035, 24), 0, 0, 0, 0, 0, -TAU / 4), TYRE), tint(at(puck(.050, -.062, .062, .012, 14), 0, 0, 0, 0, 0, -TAU / 4), GREEN)]), W = this.wheels = new THREE.InstancedMesh(tyre, M.rub, 4); W.castShadow = W.receiveShadow = true; W.frustumCulled = false;
    this.feet = [[-.31, .27], [.31, .27], [-.31, -.27], [.31, -.27]].map(([x, z]) => ({ x, z, a: 0 })); this.cart = grp(mesh(tint(deck, DARK), M.rub), W); root.add(this.cart);
    // ---- 脚下的影子 ----
    const c = document.createElement('canvas'); c.width = c.height = 64; { const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.4, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
    const sh = this.shade = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .85, depthWrite: false })); sh.rotation.x = -TAU / 4; sh.position.y = .004; s.add(sh);
    // ---- 灯光：主光一半在这里（带影子），补光只管漫反射；主光的另一半和其余三盏在反射环境里 ----
    const key = new THREE.DirectionalLight(0xfff4e4, 1.45), fill = new THREE.HemisphereLight(0xcfe9ea, 0, .85); fill.position.set(4.8, 1.1, 2.1); key.position.set(-1.62, 5.4, 5.49); key.target.position.set(0, 1.2, 0); key.castShadow = true; key.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 1.9, bottom: -1.9, near: 2, far: 11 }); key.shadow.bias = -.0008; key.shadow.normalBias = .03; key.shadow.radius = 5; s.add(key, key.target, fill);
    this.x = this.z = this.ax = this.az = 0; this.yw = null; this.vy = 0; this.rx = this.rz = this.vrx = this.vrz = 0; this.pw = 0; this.hb = 0; this.Y = null;
  }
  pose({ t, dt, cm, s, f, tk, syl, pan, joy, gx, gy, bk, hop, sq, kick, hands, amp, run, base, tw, tight, is, side }) {
    // 走位：平时稳稳停着，偶尔滑开一小段再回来；慌的时候来回小跑，进场时横着滑
    const P = this.pw = lerp(this.pw, pan * cm, near(6, dt)), w = 5.6, go = is('roll') ** 3.3, x = P * .21 * Math.sin(t * w) + go * (.20 - .15 * tight) * side, z = go * .16, vx = (x - this.x) / dt + run, vz = (z - this.z) / dt; this.x = x; this.z = z;
    // 身子转向带一点惯性，横着走时往那边侧过去
    const to = clamp(run * .5, -1, 1), ty = base * (1 - Math.abs(to)) + gx * .24 + P * .30 * Math.cos(t * w) + to * .95; if (this.yw == null) this.yw = ty; this.vy += ((ty - this.yw) * 70 - this.vy * 13) * dt; this.yw += this.vy * dt; const Y = this.yw + tw, dY = this.Y == null || Math.abs(Y - this.Y) > 1 ? 0 : (Y - this.Y) / dt; this.Y = Y;
    // 小轮像椅子的脚轮：各自朝自己那一点实际走的方向摆过去，原地转身时四个轮子绕成一圈
    const sy = Math.sin(Y), cy = Math.cos(Y), lx = vx * cy - vz * sy, lz = vx * sy + vz * cy; this.feet.forEach((q, i) => { const a = lx + dY * q.z, b = lz - dY * q.x, sp = Math.hypot(a, b); if (sp > .10) { let d = Math.atan2(a, b) - q.a; d -= Math.PI * Math.round(d / Math.PI); q.a += d * near(Math.min(16, sp * 24), dt); } this.wheels.setMatrixAt(i, _m.makeRotationY(q.a).setPosition(q.x, WR, q.z)); }); this.wheels.instanceMatrix.needsUpdate = true;
    this.root.position.set(x, hop * .55, z); this.root.scale.set(1 + sq * .5, 1 - sq, 1 + sq * .5); this.yawer.rotation.y = this.cart.rotation.y = Y; this.shade.position.set(x, .004, z); this.shade.scale.setScalar(1 - hop * .5);
    // 起步时身子往后仰一点，刹车时往前冲一点，稳下来就站直
    const k = near(5, dt); this.ax = lerp(this.ax, vx, k); this.az = lerp(this.az, vz, k); const tx = s.px - gy * .07 - clamp((vz - this.az) * .16, -.12, .12) + syl * .035 * cm + amp * cm * .007 * Math.sin(t * 1.7), tz = clamp((vx - this.ax) * .10, -.13, .13) + s.rz * Math.sin(t * 5.2) * cm - is('tilt') * .13 * side + tk * Math.sin(t * 3.1) * .02 * cm; this.vrx += ((tx - this.rx) * 95 - this.vrx * 13) * dt; this.rx += this.vrx * dt; this.vrz += ((tz - this.rz) * 95 - this.vrz * 13) * dt; this.rz += this.vrz * dt; this.lean.rotation.set(this.rx, 0, this.rz + kick * Math.sin(t * 34) * .03 * cm);
    // 脸和心电图
    const U = this.u, G = U.uG.value.setRGB(0, 0, 0); f.forEach((q, i) => { G.r += LIGHT[i].r * q; G.g += LIGHT[i].g * q; G.b += LIGHT[i].b * q; }); U.uF.value.fromArray(f); U.uE.value.set(bk, syl, gx, gy); this.hb = (this.hb + dt * (pan ? 2.4 : joy ? 1.1 : .62)) % 1; U.uB.value.set(1 + syl * .75 + pan * .12 * Math.sin(t * 19) * cm, -.55 + this.hb * 1.7, Math.max(amp, tk, pan, joy));
    // 手
    this.arms.forEach((a, i) => { const o = s.op + pan * .13 * Math.sin(t * 17 + i * 2) * cm + joy * .12 * Math.sin(t * 9.5 + i) * cm + tk * syl * .22 * (i ? 1 : .4) - is('snap') * .22 * Math.max(0, Math.sin(t * 13)) + is('hand') * i * .16 * Math.sin(t * 8) + amp * cm * .03 * Math.sin(t * 1.3 + i); a.op = lerp(a.op, clamp(o, -.13, .42), near(24, dt)); a.f[0].rotation.z = a.op; a.f[1].rotation.z = -a.op; this.arm(a, hands[i].p); });
  }
  // 从圆座到袖口的软管。手低的时候夹子朝下，抬起来朝上，经过中间时朝外
  arm(a, p) {
    const v = clamp((p.y - 1.065) / .39, -1, 1), d = _d.set(a.k * (.22 + .85 * (1 - Math.abs(v))), v, .22).normalize(); _z.set(0, 0, 1).addScaledVector(d, -d.z).normalize(); _x.crossVectors(d, _z); a.hand.position.copy(p); a.hand.quaternion.setFromRotationMatrix(_m.makeBasis(_x, d, _z));
    _p.set(a.k * SH.x, SH.y, 0); _c1.set(a.k * (SH.x + .22), SH.y, 0); _c2.copy(p).addScaledVector(d, -.26); const g = a.hose.geometry, A = g.attributes.position, B = g.attributes.normal, n = this.an, m = this.am;
    for (let j = 0; j < m; j++) { const u = j / (m - 1), w = 1 - u; _o.set(0, 0, 0).addScaledVector(_p, w * w * w).addScaledVector(_c1, 3 * w * w * u).addScaledVector(_c2, 3 * w * u * u).addScaledVector(p, u * u * u); _t.set(0, 0, 0).addScaledVector(_p, -w * w).addScaledVector(_c1, w * w - 2 * w * u).addScaledVector(_c2, 2 * w * u - u * u).addScaledVector(p, u * u).normalize(); _n.set(0, 0, 1).addScaledVector(_t, -_t.z).normalize(); _b.crossVectors(_t, _n); for (let i = 0; i < n; i++) { const q = i / n * TAU; _a.set(0, 0, 0).addScaledVector(_n, Math.cos(q)).addScaledVector(_b, Math.sin(q)); B.setXYZ(j * n + i, _a.x, _a.y, _a.z); A.setXYZ(j * n + i, _o.x + _a.x * .058, _o.y + _a.y * .058, _o.z + _a.z * .058); } } A.needsUpdate = B.needsUpdate = true;
  }
}

// ================= 共用画布 =================
const stage = {
  init() {
    if (this.r) return this.r; const c = document.createElement('canvas'), r = this.r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, powerPreference: 'low-power' }); r.setPixelRatio(1); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0, 0); this.c = c; this.w = this.h = 0;
    // 反射环境：暗绿的手术室，四盏圆灯。位置、大小、亮度按建模脚本里的灯换算，再跟着定稿图的机位转 20 度
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){gl_FragColor=vec4(mix(vec3(.030,.052,.048),vec3(.012,.022,.020),smoothstep(-.5,.4,p.y)),1.);}' })));
    const L = (x, y, z, r, col, k) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y - 1.2, z).applyAxisAngle(V(0, 1, 0), 20 * DEG); m.lookAt(0, 0, 0); s.add(m); }; L(-3.4, 5.4, 4.6, 1.3, 0xfff4e4, 13); L(3.4, 3.8, -3.2, .8, 0x8fe4ea, 52); L(-3.6, 3.0, -3.0, .7, 0xbfe9e4, 54); L(0, 7.5, -.2, 1.1, 0xeef8f6, 22);
    const g = new THREE.PMREMGenerator(r); this.env = g.fromScene(s, .005).texture; g.dispose(); return r;
  },
  // 画到左下角一块，再拷给各自的 2D 画布
  draw(m, w, h, cv) { const r = this.r; if (w > this.w || h > this.h) { this.w = Math.max(w, this.w); this.h = Math.max(h, this.h); r.setSize(this.w, this.h, false); } r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.render(m.scene, m.cam); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(this.c, 0, this.h - h, w, h, 0, 0, w, h); },
};

// ================= 动作 =================
const WIDE = 1.24; // 画布比 el 宽出这么多，跑动、伸手不会被边切掉
const ptr = { x: 0, y: 0, t: -99 }, calmMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
class Actor {
  constructor() {
    this.look = new Look(); this.scene = this.look.scene; this.scene.environment = stage.env; this.cam = new THREE.PerspectiveCamera(20, 1, 1, 40); this.m = 'calm'; this.s = {}; this.v = {}; for (const k of NUM) { this.s[k] = MOOD.calm[k]; this.v[k] = 0; } this.f = FACE.map(k => +(k === 'calm')); this.t = rnd(0, 9); this.talk = 0; this.talkN = 0; this.bl = 0; this.nb = 1.5; this.gz = { x: 0, y: 0, tx: 0, ty: 0, n: 0 }; this.act = null; this.na = 5; this.hop = 0; this.hv = 0; this.kick = 0; this.sq = 0; this.amp = 1; this.base = .35; this.tight = 0; this.tw = 0; this.en = null; this.ox = 0; this.eye = null; this.tn = 0; this.hands = [-1, 1].map(k => ({ k, p: V(...MOOD.calm[k < 0 ? 'L' : 'R']), v: V() }));
  }
  setMood(m) { if (!MOOD[m]) return; if (m !== this.m) { this.m = m; this.bl = Math.max(this.bl, .16); this.kick = 1; this.act = null; this.na = rnd(4, 8); if (m === 'joy' || m === 'panic') this.hv = m === 'joy' ? 2.7 : 1.9; if (m === 'joy' && !calmMotion && rnd() < .5) this.tw = TAU * (this.base > 0 ? -1 : 1); } }
  // 从旁边滑进来：x 是起点离站位多远
  enter(x) { this.en = { x, t: -.12, d: 1.15 }; this.ox = x; }
  step(dt) {
    this.t += dt; const t = this.t, s = this.s, v = this.v, T = MOOD[this.m], cm = calmMotion ? .25 : 1; this.talk = Math.max(0, this.talk - dt); const tk = this.talkN = lerp(this.talkN, this.talk > 0 ? 1 : 0, near(14, dt));
    for (const k of NUM) { v[k] += ((T[k] - s[k]) * 120 - v[k] * 17) * dt; s[k] += v[k] * dt; } let sum = 0; this.f = this.f.map((q, i) => { q = lerp(q, +(FACE[i] === this.m), near(16, dt)); sum += q; return q; }).map(q => q / sum); this.kick *= Math.exp(-dt * 5);
    // 说话的节奏：每秒七八个音节，中间有停顿
    const syl = tk * clamp(.5 + .55 * Math.sin(t * 23) * Math.sin(t * 7.1 + 1) + .35 * Math.sin(t * 41)), pan = this.m === 'panic' ? 1 : 0, joy = this.m === 'joy' ? 1 : 0;
    // 小动作：张望、歪头、抬手看看、滑开一小段、夹两下
    if (this.act) { this.act.t += dt; if (this.act.t > this.act.d) this.act = null; } else if (this.m === 'calm' && !calmMotion && !this.en && (this.na -= dt) < 0) { this.na = rnd(4, 9); const k = ['look', 'tilt', 'hand', 'roll', 'snap'][Math.floor(rnd(0, 5))]; this.act = { k, t: 0, d: k === 'hand' ? 2.6 : 1.8, s: rnd() < .5 ? -1 : 1 }; } const A = this.act, ak = A ? Math.sin(clamp(A.t / A.d) * Math.PI) ** .6 : 0, is = k => A && A.k === k ? ak : 0;
    // 跳一下，落地有弹性；原地转圈
    this.hv -= 13 * dt; this.hop += this.hv * dt; if (this.hop <= 0) { if (this.hv < -1) this.sq = Math.min(.12, -this.hv * .04); this.hop = 0; this.hv = joy && this.t % 1.6 < dt && !calmMotion ? 2.1 : 0; } this.sq *= Math.exp(-dt * 9); if (this.tw) { this.tw -= this.tw * near(4.2, dt); if (Math.abs(this.tw) < .02) this.tw = 0; }
    // 眼神：手边有动静就看过去，没有就自己四处看
    const g = this.gz; if (this.eye && (this.eye.t -= dt) < 0) this.eye = null; const E = this.eye; this.tn = lerp(this.tn, E ? E.x * .5 - this.base * .6 : 0, near(9, dt)); if (E) { g.tx = E.x; g.ty = E.y; g.n = .5; } else if (performance.now() / 1000 - ptr.t < 3 && this.rect) { const b = this.rect, dx = ptr.x - (b.left + b.width / 2), dy = ptr.y - (b.top + b.height * .45), L = Math.hypot(dx, dy) || 1, k = Math.min(1, L / 260); g.tx = dx / L * k; g.ty = -dy / L * k; g.n = .6; } else if ((g.n -= dt) < 0) { g.n = pan ? rnd(.12, .4) : rnd(.7, 2.6); const f = rnd() < .45 ? 0 : 1; g.tx = rnd(-1, 1) * f * .8; g.ty = rnd(-.7, .6) * f * .7; } if (is('look')) { g.tx = A.s * (A.t < A.d / 2 ? 1 : -1); g.ty = .1; } if (is('hand')) { g.tx = .8; g.ty = -.1; } const gk = near(20, dt); g.x = lerp(g.x, g.tx, gk); g.y = lerp(g.y, g.ty, gk);
    // 眨眼
    if (this.bl > 0) this.bl -= dt; else if ((this.nb -= dt) < 0) { this.bl = .16; this.nb = rnd() < .18 ? .22 : pan ? rnd(.6, 1.6) : rnd(2, 5.2); } const bk = this.bl > 0 ? Math.sin(clamp(1 - this.bl / .16) * Math.PI) : 0;
    // 两只手要去的地方，带一点弹性
    for (const a of this.hands) { const q = a.k < 0 ? T.L : T.R; _t.set(...q); if (is('hand') && a.k > 0) _t.lerp(_a.set(1.22, 1.315, .52), ak); _t.x *= 1 - .24 * this.tight; if (joy) { _t.y += Math.sin(t * 9.5 + a.k) * .09 * cm; _t.x += Math.cos(t * 9.5 + a.k) * .04 * cm; } if (pan) { _t.x += Math.sin(t * 21 + a.k) * .03 * cm; _t.y += Math.cos(t * 25) * .03 * cm; } if (this.m === 'calm') _t.y += Math.sin(t * 2.1 + a.k * .6) * .02 * this.amp * cm; if (tk > .01 && this.m === 'calm') { _t.y += tk * (.10 * (a.k > 0 ? 1.5 : .6) + Math.sin(t * 6.3 + a.k) * .04); _t.z += tk * .14 * (1 - .8 * this.tight); } a.v.addScaledVector(_a.copy(_t).sub(a.p), 95 * dt).multiplyScalar(Math.exp(-dt * 13)); a.p.addScaledVector(a.v, dt); }
    // 进场
    let run = 0; if (this.en) { const e = this.en; e.t += dt; const u = clamp(e.t / e.d); this.ox = e.x * (1 - u) ** 3; run = e.t > 0 ? -3 * e.x * (1 - u) ** 2 / e.d : 0; if (u >= 1) { this.en = null; this.ox = 0; } }
    this.look.pose({ t, dt, cm, s, f: this.f, tk, syl, pan, joy, gx: g.x, gy: g.y, bk, hop: this.hop, sq: this.sq, kick: this.kick, hands: this.hands, amp: this.amp, run, base: this.base + this.tn, tw: this.tw, tight: this.tight, is, side: A ? A.s : 1 });
  }
  frame(w, h) { const c = this.cam, a = w / h; c.aspect = a; const T = Math.tan(c.fov * DEG / 2), z = this.look.size, d = Math.max(z.h / T, z.w * WIDE / T / a), y = d * T - z.foot; this.px = 2 * d * T / h; c.position.set(0, y + .049 * d, d); c.lookAt(0, y, 0); c.updateProjectionMatrix(); }
  draw() { this.frame(this.w, this.h); stage.draw(this, this.w, this.h, this.cv); }
}

// ================= 对外接口 =================
const actors = []; let last = 0;
// 手机上省电：开口说话、神情刚变时每秒画 20 帧；平时停着不画，隔几秒醒来眨眨眼、动一动，停之前先站稳；慌的时候一直在跑，每秒 10 帧
const wake = (a, ms) => { a.up = Math.max(a.up || 0, performance.now() + ms); };
function asleep(a, now) { if (now < a.up || a.hop > .002 || a.en || a.tw) return false; if (a.m === 'panic') return a.sk = !a.sk; if (!a.nap) a.nap = now + rnd(1400, 2900); if (now < a.nap) return true; a.nap = 0; a.nb = .12; a.up = now + 1300; return false; }
// 刚露面或者换了地方：贴着屏幕边的从屏幕外滑进来，不然从旁边一小段路外滑过来
function arrive(a, b) { const w = b.width, R = innerWidth - b.right, L = b.left, near = Math.min(L, R) < w * 1.3; a.base = b.left + w / 2 > innerWidth / 2 ? -.35 : .35; a.tight = +getComputedStyle(a.el).getPropertyValue('--tight') || 0; if (a.el.closest('.h-part')) {
    // 零件已经出现，助手应同时在场，不能再从屏幕边走进来。
    a.ox=0; a.en=null; a.tw=0; a.base=-.1; wake(a,600); return;
  }
  if (calmMotion) return; a.far = !near; a.frame(a.w, a.h); const F = parseFloat(getComputedStyle(a.el).getPropertyValue('--from')), px = F ? F * w : near ? (L < R ? -(L + w) : R + w) : w * 1.1; /* 样式里的 --from：从几个身位外滚进来，负的是左边 */ a.enter(px * a.px * (a.h / a.el.clientHeight)); wake(a, 2200); }
function tick(now) {
  requestAnimationFrame(tick); if (now - last < (lite ? 48 : 30)) return; last = now;
  for (const a of actors) {
    if (now - (a.ck || -999) > 160) { a.ck = now; const e = a.el, was = a.vis && a.home === e.parentNode; a.vis = e.isConnected && e.clientWidth > 0 && (!e.checkVisibility || e.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })); if (a.vis) { a.rect = e.getBoundingClientRect(); const d = Math.min(lite ? 1.5 : 2, globalThis.devicePixelRatio || 1), w = Math.max(2, Math.round(e.clientWidth * WIDE * d)), h = Math.max(2, Math.round(e.clientHeight * d)); if (w !== a.w || h !== a.h) { a.w = w; a.h = h; wake(a, 400); } if (!was) { a.home = e.parentNode; arrive(a, a.rect); } } }
    if (!a.vis || (lite && asleep(a, now))) continue; const dt = Math.min(lite ? .1 : .05, (now - (a.at || now)) / 1000), n = Math.max(2, Math.ceil(dt / .025)); a.at = now; if (dt <= 0) continue; a.amp = lerp(a.amp, !lite || a.up - now > 450 ? 1 : 0, near(6, dt)); for (let i = 0; i < n; i++) a.step(dt / n); a.draw();
    const st = a.cv.style, o = a.ox / (a.px * a.h / a.el.clientHeight); if (o || a.moved) { a.moved = !!o; st.transform = o ? `translateX(${o.toFixed(1)}px)` : ''; st.opacity = a.en && a.far ? clamp((a.en.t + .05) / .3) : ''; }
  }
}
export function mountMate(el) {
  let a = null; try {
    stage.init(); a = new Actor(); a.el = el; a.cv = document.createElement('canvas'); a.cv.style.cssText = `display:block;width:${WIDE * 100}%;height:100%;margin-left:${(1 - WIDE) * 50}%`; a.cv.setAttribute('role', 'img'); a.cv.setAttribute('aria-label', '助手'); el.replaceChildren(a.cv); if (!actors.length) { requestAnimationFrame(tick); addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now() / 1000; }, { passive: true, capture: true }); } actors.push(a);
  } catch (e) { console.warn('助手没画出来', e); } // 画不出来也不影响游戏
  return { name: '助手', mood(m) { if (!a) return; if (m !== a.m) wake(a, 2600); a.setMood(m); }, talk(s) { if (!a) return; a.talk = Math.max(0, s || 0); wake(a, a.talk * 1000 + 700); },
    look(x, y = 0, s = 1.5) { if (!a) return; a.eye = { x, y, t: s }; wake(a, s * 1000 + 500); }, cheer(s = 1.7, ms = 0) { if (!a) return; clearTimeout(a.ch); a.ch = setTimeout(() => { this.mood('joy'); a.ch = setTimeout(() => this.mood('calm'), s * 1000); }, ms); }, actor: a };
}

// 递件时复用同一套机器人、脸和夹爪。身体稍向零件倾斜，前臂、上臂各绕销轴旋转。
// 正交相机的单位由托盘位置给定。夹爪在屏幕上的落点与可接取的金属柄使用同一个坐标。
function armLink(m){
  const g=grp();
  const rod=mesh(tint(new THREE.CylinderGeometry(.088,.088,1,12),DARK),m.rub);
  const shell=mesh(tint(new THREE.CylinderGeometry(.122,.122,1,16),WHITE),m.paint);
  const band=mesh(tint(puck(.133,-.044,.044,.012,16),GREEN),m.paint);
  g.add(rod,shell,band);
  return {g,set(a,b){
    // 连杆长度由屏幕决定，伸手过程中保持恒定。肩肘角变化使腕部向外移动。
    const d=b.clone().sub(a),len=d.length();
    rod.scale.y=len;rod.position.y=len*.5;
    shell.scale.y=len*.54;shell.position.y=len*.49;
    band.position.y=len*.682;
    g.position.copy(a);g.quaternion.setFromUnitVectors(_y.set(0,1,0),d.normalize());
  }};
}
function pin(m){
  const parts=[[.194,-.101,.095,DARK],[.158,.073,.137,GREEN],[.096,.125,.168,WHITE],[.05,.155,.179,DARK]];
  return mesh(mergeGeometries(parts.map(([r,l,h,c])=>tint(puck(r,l,h,.011,18).rotateX(TAU/4),c))),m.paint);
}
export function mountCourier(cv){
  let a;
  try{
    stage.init();a=new Actor();
  }catch(e){
    // 取件事件由按钮独立处理，设备没有额外的 WebGL 上下文仍能继续。
    console.warn('递件助手没有载好',e);return null;
  }
  const model=a.look,m=mats(model.u),arm=model.arms[0];
  const l=armLink(m),r=armLink(m),pivot=pin(m),elbow=pin(m),hand=arm.hand;
  arm.hose.visible=false;
  a.scene.add(l.g,r.g,pivot,elbow,hand);
  hand.scale.setScalar(1.68);
  const cam=a.cam=new THREE.OrthographicCamera(-1,1,1,-1,1,40);
  cam.position.set(0,0,10);a.cv=cv;a.base=-.38;a.na=Infinity;a.amp=0;a.tight=.6;
  const shoulder=V(),wrist=V(),hinge=V(),delta=V();
  const actor={actor:a,arm,l:l.g,r:r.g,pivot,elbow,hand};
  actor.pose=({width,height,unit,bodyX,bodyY,wristX,wristY,reach,release,length,dt,reduced})=>{
    const dpr=clamp(devicePixelRatio||1,1.5,2);
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    // 原演员负责眨眼和滚轮。手臂用两根定长连杆单独求解，不能把托盘拉离爪子。
    a.eye={x:-.82,y:.06,t:.27};
    a.step(clamp(dt,.001,.041));
    model.lean.rotation.z=(reduced?0:.074)*reach;
    model.yawer.rotation.y=-.36-.12*reach;
    model.root.updateMatrixWorld(true);
    shoulder.set(-SH.x,SH.y,0).applyMatrix4(model.turn.matrixWorld);shoulder.z=.04;
    wrist.set((wristX-bodyX)/unit,EY+(bodyY-wristY)/unit,.04);
    const span=delta.copy(wrist).sub(shoulder).length();
    const distance=Math.sqrt(Math.max(0,(length/unit)**2-span*span*.25));
    hinge.copy(shoulder).lerp(wrist,.5).addScaledVector(_x.set(-delta.y,delta.x,0),distance/Math.max(span,.01));
    pivot.position.copy(shoulder);elbow.position.copy(hinge);l.set(shoulder,hinge);r.set(hinge,wrist);
    hand.position.copy(wrist);hand.rotation.set(0,0,TAU/4+.24*release);
    arm.f[0].rotation.z=.226+.37*release;arm.f[1].rotation.z=-.226-.37*release;
    cam.left=-bodyX/unit;cam.right=(width-bodyX)/unit;
    cam.top=EY+bodyY/unit;cam.bottom=cam.top-height/unit;
    cam.updateProjectionMatrix();
    stage.draw(a,w,h,cv);
  };
  return actor;
}

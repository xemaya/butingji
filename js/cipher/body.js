// 机器的样子。灰盒用简单形状拼；做精细模型时只换这个文件，名字和方法留着，别处就不用改
// 省着画：二十四个鼓是实例化的，一种零件一次画完；不动的东西按材质并成几份；会动的每样一份
import { THREE, V, TAU, clamp, lerp, sm, rnd, box, cyl, at, ext, lathe, tube, gearPts, disc, hole, cvTex } from '../kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Seams } from '../chain.js';
import { shell, inner, plate } from '../xray.js';
import { L, colx, drumAt } from './layout.js';
const N = L.col.n, C = new THREE.Color();
export const ROW = [0x8e1f17, 0x865c12, 0x1a5c38]; // 暗红、暗黄铜、暗绿：一排鼓连成一条颜色带
export const ABC = 'TAKEPORNJU'; // 鼓边上的一圈字母，找到的那几个也从这里来，两边才对得上。字母自己排的，不照抄真机

// 每块几何自己带颜色，这样不同颜色的零件也能并成一份
const dye = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const put = L => mergeGeometries(L.map(([g, c]) => dye(g, c)));
const X = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z, 0, 0, TAU / 4), Y = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z), Z = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z, TAU / 4);
const STEEL = 0x737e7e, DARK = 0x262c2f, BRASS = 0x9c7237, CREAM = 0x9a937f, WOOD = 0x5c3420, BLACK = 0x15181a, RED = 0x4d1411;
// 伞齿轮：往 +z 收窄，齿一圈
function bevel(r, n, d) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(gearPts(r, n, .022)), { depth: d, bevelEnabled: false }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .62 * p.getZ(i) / d * (d / r); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } g.computeVertexNormals(); return g; }
function wood() { // 木纹
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#b08a70'; g.fillRect(0, 0, 512, 128); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const y = R() * 128, a = 1 + R() * 5, f = .006 + R() * .012, p = R() * 6; g.strokeStyle = `rgba(${R() < .7 ? '70,34,14' : '240,206,170'},${.02 + R() * .05})`; g.lineWidth = 1 + R() * 3; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke(); } const t = cvTex(c, 1, true); t.repeat.set(.32, .9); return t;
}
const AZ = ABC.length; // 一圈只印十个，少一点才印得大
function band() { // 鼓边斜面上那圈字母，跟着鼓转。白的是字，颜色在 live 里上
  const c = document.createElement('canvas'); c.width = 1280; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px "B612","Arial",sans-serif';
  for (let i = 0; i < AZ; i++) { g.save(); g.translate((i + .5) * 128, 68); g.scale(1, -1); g.scale(-.94, 1); g.fillText(ABC[i], 0, 4); g.restore(); } const t = cvTex(c, 1); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// 鼓的三种样子，全在这里上色，不多画一次：平时一片暗色，字只比底色浅一点；小窗里那一格自己发光，白是好的，橙是这排坏了，黑是停了；坏掉的那一个鼓整个亮起来，凸块变白
// aS：x 小窗多亮，y 小窗多橙，z 这个鼓坏没坏
const uB = { value: 0 }; // 快转的时候字母糊成一条
const live = (m, kind) => { m.customProgramCacheKey = () => 'drum' + kind; m.onBeforeCompile = s => { s.uniforms.uB = uB;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS;varying vec3 vS,vP;varying float vLug;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;vP=mat3(instanceMatrix)*position;vLug=step(.42,length(position.xy));');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS,vP;varying float vLug;uniform float uB;float ink=0.,pane=0.;').replace('#include <map_fragment>', kind === 'dial' ? 'for(int i=-3;i<4;i++)ink+=texture2D(map,vMapUv+vec2(float(i)*.026*uB,0.)).r/7.;pane=(1.-smoothstep(.090,.096,abs(vP.x)))*smoothstep(.236,.244,vP.y);' : '')
    .replace('#include <color_fragment>', `#include <color_fragment>
vec3 rowC=diffuseColor.rgb;rowC=mix(vec3(dot(rowC,vec3(.3,.6,.1)))*.55,rowC,max(vS.x,vS.z));rowC*=1.+1.5*vS.z;
// 近景才看得到车削面的两道倒角。小于像素时衰减，远景三排仍连成色带。
float radial=length(vP.xy), pix=fwidth(radial), lip=1.-smoothstep(.005,.024,pix);
rowC*=1.+.25*lip*(1.-smoothstep(.002,.008,abs(radial-.188)));
rowC*=1.-.28*lip*(1.-smoothstep(.004,.020,abs(radial-.090)));
${kind === 'dial' ? 'rowC=mix(rowC,rowC*1.55+.012,ink)*(1.-pane);' : kind === 'hand' ? 'rowC=mix(rowC,vec3(.33,.21,.105),.46*(1.-vLug)); rowC=mix(rowC,vec3(.95,.92,.84),vLug*vS.z);' : ''}diffuseColor.rgb=rowC;`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${kind === 'dial' ? 'totalEmissiveRadiance+=pane*mix(vec3(.012),mix(vec3(1.25,1.12,.86),vec3(1.05,.17,.01),vS.y)*vS.x,1.-ink);' : ''}`); }; return m; };

// 铜圈的正面：上面一只乌鸦，下面一个字母，和前几关的四只一样
function face(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d08a5c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#6a3518'; g.lineWidth = 4; for (const r of [119, 58]) { g.beginPath(); g.arc(128, 128, r, 0, TAU); g.stroke(); } g.fillStyle = '#3a1a0c'; for (let i = -6; i <= 6; i++) for (const s of [0, Math.PI]) { const a = s + i * .085; g.beginPath(); g.arc(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92, 2.6, 0, TAU); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 58px Georgia,"Times New Roman",serif'; g.fillText(ch, 128, 214); g.beginPath(); for (const [x, y] of [[96, 46], [108, 34], [122, 32], [134, 40], [152, 44], [170, 60], [150, 58], [138, 62], [122, 60], [108, 50]]) g.lineTo(x, y); g.closePath(); g.fill(); g.fillRect(126, 58, 3, 12); g.fillRect(136, 58, 3, 12); return cvTex(c, 1, true);
}
const RING = .15, hoopGeo = () => { const s = disc(RING); hole(s, 0, 0, .058); const g = ext(s, .026, .006, 40); g.translate(0, 0, -.013); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / RING * .47 + .5, p.getY(i) / RING * .47 + .5); return g; };

export const coin = ch => new THREE.Mesh(hoopGeo(), new THREE.MeshStandardMaterial({ map: face(ch), metalness: .75, roughness: .34, envMapIntensity: 1.5 })); // 一只铜圈，刻着字母 ch

export class Body {
  constructor(M) {
    const root = this.root = new THREE.Group(), B = L.box, K = L.cut, D = L.drum, S = L.shaft; this.o = new THREE.Object3D(); this.V = V();
    const mat = (o, cls = THREE.MeshStandardMaterial) => new cls({ vertexColors: true, ...o }), paint = mat({ roughness: .92, metalness: 0, envMapIntensity: .6 }), dull = mat({ roughness: .52, metalness: .68, envMapIntensity: .98 }), shine = mat({ roughness: .36, metalness: .9, roughnessMap: M.steel.roughnessMap }), timber = new THREE.MeshStandardMaterial({ color: WOOD, map: wood(), roughness: .8, metalness: 0 }); this.gl = Array.from({ length: 7 }, () => dull.clone()); this.glk = this.gl.map(() => 0); // 哪一组正坏着就亮哪一组：红黄绿三排的轴、电机、继电器、主离合、插头
    const add = (g, m, o = root, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; o.add(q); return q; }, metal = dull; this.metal = shine; this.dull = dull; this.paintM = paint; this.add = add; // 金属分两档：平时一律哑光，会坏的小零件和正在坏的那一排才亮（见 lit）

    // ---- 壳：木柜、钢面板、黄铜压条 ----
    const W = B.r - B.l, H = B.t - B.b, cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, th = .20, pw = K.l - B.l - th, px = (B.l + th + K.l) / 2, T = [];
    T.push(at(box(W, th, B.d, .04), cx, B.t - th / 2, -B.d / 2), at(box(W, th, B.d, .04), cx, B.b + th / 2, -B.d / 2), at(box(th, H, B.d, .04), B.l + th / 2, cy, -B.d / 2), at(box(th, H, B.d, .04), B.r - th / 2, cy, -B.d / 2), at(box(W + .34, .11, B.d + .26, .04), cx, B.t + .045, -B.d / 2), at(box(W + .20, .17, B.d + .16, .03), cx, B.b - .075, -B.d / 2));
    add(put(T.map(g => [g, 0xffffff])), Object.assign(timber, { vertexColors: true }));
    const F = [[at(box(pw, H - th * 2, .10, .01), px, cy, -.05), 0x1c2224], [at(box(W - .3, H - .3, .06, .01), cx, cy, -B.d + .05), 0x28322f]], P = []; // 面板、背板
    for (let r = 0; r < 3; r++) F.push([at(box(pw - .06, .84, .02, .008), px, L.row[r], .004), C.set(ROW[r]).multiplyScalar(.30).getHex()]); // 每排鼓后面垫一条同色的底，三排连成三条带子
    for (let c = 0; c < N; c++) F.push([at(box(.44, .285, .03, .01), colx(c), L.small, .002), 0x2b2a24]);
    F.push([at(box(.60, .30, .10, .03), L.plug[0], L.plug[1], .05), 0x30383a], [at(box(.22, .25, .24, .03), L.plug[0] + .17, L.plug[1], .19), 0x3a4446]); // 电机插座
    // 剖开的口子：黄边是切面，里面是空腔
    const fr = new THREE.Shape(), rr = (s, l, r, b, t, q) => { s.moveTo(l + q, b); s.lineTo(r - q, b); s.quadraticCurveTo(r, b, r, b + q); s.lineTo(r, t - q); s.quadraticCurveTo(r, t, r - q, t); s.lineTo(l + q, t); s.quadraticCurveTo(l, t, l, t - q); s.lineTo(l, b + q); s.quadraticCurveTo(l, b, l + q, b); return s; };
    rr(fr, K.l, K.r, K.b, K.t, .10); fr.holes.push(rr(new THREE.Path(), K.l + K.w, K.r - K.w, K.b + K.w, K.t - K.w, .06)); add(new THREE.ExtrudeGeometry(fr, { depth: .16, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x6b5428, roughness: .9 })).position.z = -.10;
    F.push([at(box(.05, K.t - K.b, B.d - .2, .01), K.l + .02, (K.t + K.b) / 2, -B.d / 2 - .05), 0x303a3b]); // 鼓那边和空腔之间的隔板

    // ---- 三根横轴、竖轴的支架，电机座，继电器，铜条，油杯和油管 ----
    for (const y of L.row) for (const x of [2.40, 4.22]) { P.push([at(ext(hole(disc(.19), 0, 0, .095), .12, .012, 22), x, y, S.z, 0, TAU / 4), BRASS], [at(box(.09, .10, .62, .01), x + .05, y - .12, S.z - .36), DARK]); } // 轴承座
    for (const y of [1.50, .84, -.16]) P.push([at(box(.26, .10, .26, .03), L.post.x, y, S.z), DARK], [at(box(.10, .08, .60, .01), L.post.x, y, S.z - .36), DARK]);
    { const [x, y, r] = L.motor, z = S.z, Q = [[X(r, .80, x, y, z, 32), 0x2b3638], [X(r * .8, .16, x - .46, y, z), DARK], [X(r * .72, .14, x + .46, y, z), DARK], [X(.055, 1.10, x + .95, y, z), STEEL], [at(box(.76, .08, .50, .02), x, y - r + .02, z), DARK]]; for (let i = 0; i < 4; i++) Q.push([X(r + .03, .06, x - .27 + i * .18, y, z, 32), 0x242e30]); const [bx, by, bz] = L.brush; Q.push([at(box(.26, .15, .20, .02), bx, by - .09, bz + .01), BRASS], [at(box(.17, .03, .13, .01), bx, by - .008, bz + .01), 0x0c0d0e]); add(put(Q), this.gl[3]); } // 刷握：方铜套，中间一个黑口
    { const [x, y, z] = L.relay, Q = [[at(box(1.00, .52, .08, .02), x, y, z - .16), 0x1b2123], [at(box(.80, .05, .10, .01), x, y - .20, z - .08), 0x4a3a20]]; for (let i = 0; i < 3; i++) Q.push([Y(.075, .20, x - .30 + i * .30, y - .06, z - .04, 16), i === 1 ? 0x5a3018 : 0x3a2c1c]); for (const s of [-1, 1]) Q.push([at(box(.20, .035, .10, .008), x + s * .14, y + .07 + s * .01, z + .08), BRASS]); add(put(Q), this.gl[4]); } // 三只线圈，中间那只上面两片触点
    { const [a, b, c] = L.bar, z = L.bz, bar = new THREE.CatmullRomCurve3([V(3.30, a[1], z), V(a[0], a[1], z), V(b[0], b[1], z), V(c[0], c[1], z), V(4.72, c[1], z)]), g = new THREE.TubeGeometry(bar, 30, .05, 8); g.translate(0, -a[1], 0); g.scale(1, 1.25, 1); g.translate(0, a[1], 0); P.push([g, 0x7a4a26]); for (const x of [3.30, 4.72]) P.push([at(box(.12, .20, .12, .02), x, a[1], z), 0x2a2f31], [at(box(.06, .06, .60, .01), x, a[1], z - .34), DARK]); }
    { const [x, y, z] = L.cup, [p0, p1, p2, p3] = L.pipe, q = L.pz; P.push([at(lathe([[0, -.16], [.075, -.16], [.085, -.10], [.15, -.05], [.16, .08], [.145, .10], [.10, .10], [.10, .04], [0, .04]], 28), x, y, z), 0x9a6a2c], [Y(.055, .10, x, y - .19, z, 14), BRASS]); P.push([tube([[x, y - .20, z], [x - .16, 1.18, q - .02], [3.3, 1.245, q], [2.80, 1.245, q], [p0[0] + .06, 1.235, q], [p0[0], p0[1] - .06, q], [p1[0], p1[1], q], [p2[0], p2[1], q], [p3[0], p3[1], q], [p3[0], p3[1] - .12, q - .04]], .048, 70, 10), 0x6e4a24], [Y(.07, .07, p3[0], p3[1] - .13, q - .04, 14), BRASS]); for (const xx of [3.35, 2.85]) P.push([at(box(.07, .14, .10, .01), xx, 1.245, q), DARK]); } // 铜油杯，一根铜管绕到黄排离合上面
    { const Q = L.lampwire, pts = [[L.lamp[0] + .02, B.t - .16, -.20], [Q[0][0] - .16, Q[0][1] + .02, L.lz]]; for (const p of Q) pts.push([...p, L.lz]); pts.push([4.2, 1.56, L.lz - .04], [5.2, 1.60, L.lz - .2], [L.wire.x - .1, 1.62, L.wire.z - .2]); P.push([tube(pts, .030, 60, 8), 0x33261c]); } // 大灯的线
    add(put(F), paint); add(put(P), metal);
    // 一把红线：并排几根，从顶上下来，到每排分出一股。线皮单独一份，探针照得穿
    { const w = L.wire, R = []; for (let i = 0; i < w.n; i++) { const x = w.x + (i - (w.n - 1) / 2) * w.d; R.push([tube([[x * .4 + w.x * .6, K.t - .02, w.z - .25], [x, 1.25, w.z - .02], [x, w.t, w.z], [x, 0, w.z], [x, w.b, w.z], [x - .02, -1.15, w.z - .06], [x * .5 + w.x * .5 - .25, K.b + .16, w.z - .35]], .038, 44, 8), i % 2 ? 0x4d1411 : 0x5c1a15]); } this.sheath = shell(mat({ roughness: .85, metalness: 0, envMapIntensity: .5 })); add(put(R), this.sheath); const Q = []; for (const y of [w.t + .10, w.b - .10]) Q.push([at(box(w.n * w.d + .06, .09, .13, .02), w.x, y, w.z), 0x2a2f31]); add(put(Q), metal); }

    // ---- 转鼓：一个个往外凸的厚鼓，字母印在鼓边斜面上跟着转；细黑框的小窗钉在面板上不动，框住转到顶上的那个字母，只有这一格亮。鼓壳探针照得穿 ----
    const h1 = D.h * .52, rim = lathe([[0, D.h], [.19, D.h], [.215, D.h - .012], [.222, D.h - .04]].reverse(), 36).rotateX(TAU / 4), side = lathe([[D.r - .045, h1 + .034], [D.r - .040, h1 + .012], [D.r - .012, h1 + .010], [D.r, h1 - .012], [D.r, h1 - .10], [D.r - .035, h1 - .13], [D.r - .035, .09], [D.r, .07], [D.r, .02]].reverse(), 44).rotateX(TAU / 4), rib = [[rim, 0xffffff], [side, 0xffffff]];
    this.aS = new THREE.InstancedBufferAttribute(new Float32Array(N * 9).fill(0).map((_, i) => i % 3 ? 0 : 1), 3); const inst = (g, m) => { g.setAttribute('aS', this.aS); const q = new THREE.InstancedMesh(g, m, N * 3); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; root.add(q); return q; };
    this.rim = inst(put(rib), shell(live(mat({ roughness: .45, metalness: .21, envMapIntensity: .91 }), 'rim'))); this.dial = inst(lathe([[D.r - .045, h1 + .030], [.222, D.h - .04]], 40).rotateX(TAU / 4), shell(live(new THREE.MeshStandardMaterial({ map: band(), roughness: .59, metalness: .10, envMapIntensity: .79, side: THREE.DoubleSide }), 'dial')));
    this.hand = inst(put([[Z(.080, .07, 0, 0, D.h + .02, 18), 0xc8c8c8], [at(box(.014, .11, .012, .002), 0, 0, D.h + .056), 0x505050], [at(box(.13, .095, .13, .014), 0, D.r + .016, h1 - .06), 0xe0e0e0]]), shell(live(mat({ roughness: .40, metalness: .51, envMapIntensity: .95 }), 'hand'))); // 轴帽、外圈上的凸块。凸块平时和鼓一个颜色，坏的那个鼓上才是白的
    { const f = [], y = .325, z = (h1 + D.h) / 2 + .030, q = (w, h, x, v) => at(box(w, h, .030, .006), x, v, 0); for (const g of [q(.216, .016, 0, .112), q(.216, .016, 0, -.112), q(.016, .226, .108, 0), q(.016, .226, -.108, 0)]) f.push([at(g, 0, y, z, -.80), 0x1a1712]); f.push([at(box(.05, .040, h1 + .10, .006), 0, D.r + .066, h1 / 2 + .05), 0x1a1712]); this.win = inst(put(f), shell(dull.clone())); } // 小窗和它的支架
    this.ang = [0, 0, 0]; this.off = Array.from({ length: N * 3 }, (_, i) => (i * 7 % AZ) / AZ * TAU + TAU / AZ / 2); this.skew = new Float32Array(N * 3); this.wob = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { for (const q of [this.rim, this.dial, this.hand]) q.setColorAt(i, C.set(ROW[i / N | 0])); const [x, y] = drumAt(i / N | 0, i % N); this.o.position.set(x, y, D.z); this.o.rotation.set(0, 0, 0); this.o.updateMatrix(); this.win.setMatrixAt(i, this.o.matrix); } this.place();

    // ---- 一排小窗：找到一个字母亮一个；正在找的那格一直在跳。顶上一盏大灯 ----
    { const c = document.createElement('canvas'); c.width = N * 128; c.height = 80; this.sg = c.getContext('2d'); this.st = cvTex(c, 1, true); const w = N * L.col.d; add(at(new THREE.PlaneGeometry(w, w * 80 / c.width), (colx(0) + colx(N - 1)) / 2, L.small, .022), new THREE.MeshBasicMaterial({ map: this.st, transparent: true, toneMapped: false }), root, false).receiveShadow = false; this.sk = ''; }
    { const [x, y] = L.lamp, z = -.35; add(put([[Y(.15, .08, x, y + .13, z, 24), BRASS], [Y(.09, .05, x, y + .36, z, 20), BRASS], ...[0, 1, 2, 3].map(i => [at(box(.014, .24, .014, .004), x + Math.cos(i * TAU / 4 + .7) * .13, y + .24, z + Math.sin(i * TAU / 4 + .7) * .13), BRASS])]), metal); this.big = add(at(new THREE.SphereGeometry(.105, 20, 14), x, y + .24, z), new THREE.MeshBasicMaterial({ color: 0x3a2c18, toneMapped: false }), root, false); this.glow = new THREE.PointLight(0xffc060, 0, 9, 1.6); this.glow.position.set(x, y + .35, .6); root.add(this.glow); }

    // ---- 会转的：横轴、离合片、竖轴 ----
    this.sx = []; this.dr = []; this.nut = []; this.oilT = [];
    for (let r = 0; r < 3; r++) {
      const y = L.row[r], g = new THREE.Group(), h = new THREE.Group(); g.position.set(0, y, S.z); h.position.set(0, y, S.z); root.add(g, h);
      add(put([[X(S.r, L.disc - .10 - K.l + .3, (L.disc - .10 + K.l - .3) / 2, 0, 0, 20), STEEL], [X(.35, .085, L.disc - .085, 0, 0, 36), ROW[r]], ...[0, 1, 2].map(i => [at(box(.090, .09, .09, .01), L.disc - .085, Math.cos(i * TAU / 3) * .27, Math.sin(i * TAU / 3) * .27), CREAM])]), this.gl[r], g); // 鼓那一半
      const spring = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 3.5; spring.push([L.disc + .24 + i / 60 * .42, Math.cos(a) * .165, Math.sin(a) * .165]); }
      add(put([[X(S.r, S.end - L.disc - .02, (S.end + L.disc + .02) / 2, 0, 0, 20), STEEL], [X(.35, .085, L.disc + .04, 0, 0, 36), DARK], [X(.19, .12, L.disc + .14, 0, 0, 24), STEEL], [tube(spring, .040, 80, 7), 0x525a5d], [at(bevel(L.gear, 20, .16), S.end - .03, 0, 0, 0, TAU / 4), BRASS], [X(.13, .12, S.end - .10, 0, 0, 20), BRASS]]), this.gl[r], h); // 电机那一半
      const oil = add(put([[X(.352, .11, L.disc + .04, 0, 0, 36), 0xffffff], [X(.20, .10, L.disc + .15, 0, 0, 24), 0xffffff]]), new THREE.MeshStandardMaterial({ color: 0x2a1604, roughness: .06, metalness: .2, transparent: true, opacity: 0, envMapIntensity: 2.2 }), h, false); oil.visible = false; this.oilT.push(oil); // 离合片上糊的油
      const nut = add(put([[X(.20, .15, 0, 0, 0, 6), BRASS], [X(.135, .06, .10, 0, 0, 20), STEEL], [at(box(.16, .055, .415, .008), 0, 0, 0), 0x4a3818]]), this.gl[r]); nut.position.set(L.nut, y, S.z); this.nut.push(nut); this.sx.push(h); this.dr.push(g);
    }
    { const P = L.post, g = this.post = new THREE.Group(); g.position.set(P.x, 0, S.z); root.add(g); const p = [[Y(.10, P.t - P.b, 0, (P.t + P.b) / 2, 0), STEEL], [at(bevel(.20, 16, .11), 0, L.motor[1] + .19, 0, TAU / 4), BRASS]]; for (const y of L.row) p.push([at(bevel(L.gear, 20, .16), 0, y + L.gear + .02, 0, TAU / 4), BRASS], [Y(.14, .11, 0, y + L.gear + .05, 0), BRASS]); add(put(p), metal, g); }
    // 主离合：下盘、摩擦片、压环。片子单独一份，会烧红、结霜、碎
    { const [x, y] = L.clutch, g = this.clutch = new THREE.Group(), E = this.gl[5]; g.position.set(x, y, S.z); root.add(g); add(put([[Y(.33, .06, 0, -.075, 0, 36), DARK]]), E, g); this.old = [0, 1, 2].map(i => { const s = new THREE.Shape(), a = i * TAU / 3 + .3; s.moveTo(Math.cos(a) * .10, Math.sin(a) * .10); s.absarc(0, 0, .31, a, a + TAU / 3 - .012, false); s.absarc(0, 0, .10, a + TAU / 3 - .012, a, true); const q = add(put([[at(ext(s, .05, .004, 16), 0, -.03, 0, TAU / 4), 0x8a5a35]]), dull.clone(), g); q.userData.a = -(a + TAU / 6); return q; });
      this.ring2 = add(put([[Y(.33, .055, 0, .062, 0, 36), DARK], ...Array.from({ length: 8 }, (_, i) => [at(cyl(.030, .09, 6), Math.cos(i * TAU / 8) * .27, .105, Math.sin(i * TAU / 8) * .27), BRASS])]), E, g); this.fresh_ = add(put([[Y(.31, .05, 0, 0, 0, 36), 0xc79a5a]]), dull.clone(), g); this.fresh_.visible = false; }
    this.work = new THREE.PointLight(0xfff0d6, 20, 9, 1.3); this.work.position.set((K.l + K.r) / 2 + .7, .15, 2.1); root.add(this.work); // 照亮剖面的灯
    this.parts(); this.xray(); this.seams = new Seams(root, { r: .026 }); this.reset();
  }
  parts() { // 会坏的小零件，坏的时候才露出来
    const root = this.root, M = this.metal, add = this.add, S = L.shaft;
    this.sock = new THREE.Group(); const pl = new THREE.Mesh(put([[at(box(.24, .19, .15, .03), -.10, 0, 0), 0x6a3a1e], [at(box(.05, .23, .19, .02), -.22, 0, 0), BRASS], [at(box(.10, .03, .03, .004), .06, .045, 0), 0xb8a070], [at(box(.10, .03, .03, .004), .06, -.045, 0), 0xb8a070], [at(tube([[-.24, 0, 0], [-.44, .02, .02], [-.62, -.10, .02], [-.74, -.26, 0]], .035, 18, 8), 0, 0, 0), 0x3a2a20]]), this.gl[6]); pl.castShadow = true; this.sock.add(pl); root.add(this.sock);
    const drop = this.dropM = new THREE.InstancedMesh(new THREE.SphereGeometry(.036, 10, 8), new THREE.MeshStandardMaterial({ color: 0xa8641a, roughness: .15 }), 4); drop.frustumCulled = false; drop.visible = false; root.add(drop);
    // 粘住的触点：两片铜中间一团熔了的铜疙瘩
    this.lump = add(new THREE.IcosahedronGeometry(.10, 1), new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: .5, metalness: .5, flatShading: true, emissive: 0xff5a18, emissiveIntensity: .5 })); this.lump.position.set(L.relay[0], L.relay[1] + .075, L.relay[2] + .12); this.lump.scale.set(1.25, .75, .9);
    // 碳刷：黑炭块，头上一片铜。旧的磨得只剩一点
    const coal = (h, c) => put([[at(box(.12, h, .09, .01), 0, h / 2 - .10, 0), 0x2b3034], [at(box(.15, .045, .115, .01), 0, h - .09, 0), c], [at(tube([[0, h - .07, 0], [.03, h + .02, 0], [-.02, h + .08, 0], [.02, h + .13, 0]], .012, 14, 6), 0, 0, 0), 0xb87a40]]); this.coal = [add(coal(.10, 0x4a2e18), this.dull.clone()), add(coal(.26, 0xc88a4a), this.dull.clone())]; const heap = [[at(new THREE.SphereGeometry(.11, 14, 8), 0, 0, 0), 0x08090a]]; this.dust = add(put(heap), this.paintM.clone()); this.dust.scale.set(1.15, .35, .75); this.embers = add(put([0, 1, 2, 3, 4].map(i => [at(new THREE.SphereGeometry(.016, 6, 5), Math.cos(i * 2.4) * .07, .05, Math.sin(i * 2.4) * .045), 0xffffff])), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.0, .2), toneMapped: false }), this.dust, false);
    // 铜圈
    this.ring = coin('O'); root.add(this.ring); this.ring.visible = false; this.hoop = add(this.ring.geometry, this.ring.material.clone()); Object.assign(this.ring.material, { emissiveMap: this.ring.material.map, envMapIntensity: 4 }); this.ring.material.emissive.setRGB(.95, .85, .80); // 飞到镜头前的那只：外面暗下来，只有它亮 this.hoop.visible = false;
    // 碎渣
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x8fa4ad, roughness: .6, metalness: .2 }), 48); this.bits.frustumCulled = false; this.bits.count = 0; root.add(this.bits); this.B = [];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); this.halo = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xff4a1c, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 })); s.visible = false; s.renderOrder = 5; root.add(s); return s; }); this.tmp = new Set();
  }
  // ---- 只有探针照着才看得见的两处：黄排鼓里的齿轮、线皮里的铜芯 ----
  xray() {
    const root = this.root, std = (c, g = [.20, .19, .16], o = {}) => inner(new THREE.MeshStandardMaterial({ color: c, metalness: .5, roughness: .45, vertexColors: true, ...o }), g), I = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.visible = false; root.add(q); return q; };
    const cog = (r, n, flat) => { const s = new THREE.Shape(gearPts(r, n, .034).map((p, i) => flat && (i / 4 | 0) < flat ? p.setLength(r - .036) : p)); hole(s, 0, 0, .05); return ext(s, .10, .005, 10); }, outer = () => { const s = disc(.425), h = new THREE.Path(gearPts(.335, 26, .026).reverse()); s.holes.push(h); return ext(s, .09, .004, 30); };
    const tag = [at(box(.10, .10, .05, .01), 0, .385, .10), 0xffd070]; // 齿圈上一块亮的，看得出它在不在转
    this.gz = .22; this.sunG = cog(.17, 12); this.toothG = put([[this.sunG.clone(), 0xc89a50]]); this.gearN = I(put([[outer(), 0x9fb4b8], [at(box(.10, .075, .05, .01), 0, .385, .10), 0xffd070]]), std(0xffffff), 8); this.gearS = I(this.toothG, std(0xffffff, [.22, .17, .09]), 8); this.gearI = I(put([[cog(.095, 7), 0x7f9498]]), std(0xffffff), 8);
    this.badS = this.add(put([[cog(.17, 12, 5), 0xd06a3a]]), std(0xffffff, [.30, .12, .05])); this.newS = this.add(this.toothG.clone(), this.dull.clone()); this.capT = this.add(put([[Z(.080, .07, 0, 0, 0, 18), 0xc8c8c8], [Z(.055, .16, 0, 0, -.10, 14), 0x8a8a8a], [at(box(.014, .11, .012, .002), 0, 0, .036), 0x303030]]), this.metal);
    this.backR = plate(L.col.d * 6.2, .92); this.backR.position.set((colx(2) + colx(7)) / 2, 0, .07); const w = L.wire; this.backW = plate(w.n * w.d + 1.0, w.t - w.b + .5); this.backW.position.set(w.x, (w.t + w.b) / 2, w.z - .07);
    this.cores = I(put([[cyl(.021, 1, 10), 0xffffff]]), inner(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .6, roughness: .4, vertexColors: true }), [.18, .13, .07]), w.n + 1); this.dots = I(new THREE.SphereGeometry(.030, 10, 8), inner(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, .7), toneMapped: false })), w.n * 4); for (let i = 0; i <= w.n; i++) this.cores.setColorAt(i, C.set(0xd08a4a)); root.add(this.backR, this.backW); this.window(null);
  }
  window(k) { this.look = k; for (const m of [this.gearN, this.gearS, this.gearI, this.backR]) m.visible = k === 'row'; for (const m of [this.cores, this.dots, this.backW]) m.visible = k === 'wire'; } // 屏开着才画
  icons() { return { gear: new THREE.Group().add(new THREE.Mesh(this.toothG.clone(), this.metal)), brush: new THREE.Group().add(new THREE.Mesh(this.coal[1].geometry.clone(), this.metal)) }; }
  inside(G) { // 照见的东西怎么动
    const o = this.o, k = this.look, t = this.tooth; this.badS.visible = !!t && k === 'row' && t.st < 2 || !!t && t.st === 2 && t.fall > 0 && t.fall < 1; this.capT.visible = !!t && k === 'row' && (t.st < 2 && t.st > 0 || t.st === 3) || !!t && t.st === 2 && t.fall < 1; this.newS.visible = !!t && (t.st === 2 && !!t.at || t.st === 3);
    if (t) { const [x, y, z] = drumAt(1, t.c); if (t.fall > 0) t.fall += G.dt; const f = t.fall || 0, dy = -4.5 * f * f; this.badS.position.set(x + .1 * f, y + dy, this.gz + (f ? .5 + f * .6 : 0)); this.badS.rotation.z = G.now * (t.st ? .6 : 2.4) * (G.e.stop ? 0 : 1); this.capT.position.set(x + .25 * f, y + dy * .8, z + .02 + .14 * (t.turn || 0) * (t.st < 3) + f * .5); this.capT.rotation.z = (t.turn || 0) * TAU * 1.6 * (t.st < 3); if (t.at) this.newS.position.copy(t.at).add(this.V.set(0, 0, -.05)); if (t.st === 3) this.newS.position.set(x, y, this.gz + .16); this.newS.rotation.z = G.now * .4; }
    if (k === 'row') { const a = G.turn[1] * TAU; for (let c = 0; c < N; c++) { const [x, y] = drumAt(1, c), bad = t && t.c === c && t.st < 3, w = bad ? .16 * Math.sin(G.now * 5) + c : -(a * 1.2 + G.now * .5) + c; const set = (m, X, Y, Z, r, s = 1) => { o.position.set(X, Y, Z); o.rotation.set(0, 0, r); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(c, o.matrix); }; set(this.gearN, x, y, this.gz, w); set(this.gearS, x, y, this.gz, a * 2.4 + G.now + c, bad ? 0 : 1); set(this.gearI, x + .10, y - .23, this.gz + .02, -a * 4 - G.now * 2); } for (const m of [this.gearN, this.gearS, this.gearI]) m.instanceMatrix.needsUpdate = true; }
    if (k === 'wire') { const w = L.wire, u = this.cut, h = w.t - w.b, S = (i, x, a, b, dim) => { o.position.set(x, (a + b) / 2, w.z); o.rotation.set(0, 0, 0); o.scale.set(1, Math.max(.001, a - b), 1); o.updateMatrix(); this.cores.setMatrixAt(i, o.matrix); this.cores.setColorAt(i, C.set(dim ? 0x3a3f42 : 0xd08a4a)); }; o.scale.setScalar(1);
      for (let i = 0; i < w.n; i++) { const x = w.x + (i - (w.n - 1) / 2) * w.d, b = u && u.j === i; if (!b) { S(i, x, w.t + .1, w.b - .1); } else { const g = .055 * (1 - u.q); S(i, x, w.t + .1, u.y + g); S(w.n, x, u.y - g, w.b - .1, u.q < .97); } for (let j = 0; j < 4; j++) { const y = w.t - ((G.now * .42 + j / 4 + i * .37) % 1) * h; o.position.set(x, y, w.z + .012); o.scale.setScalar(b && u.q < .97 && y < u.y ? 0 : 1); o.updateMatrix(); this.dots.setMatrixAt(i * 4 + j, o.matrix); } } if (!u) S(w.n, w.x, w.b, w.b); this.cores.instanceMatrix.needsUpdate = this.dots.instanceMatrix.needsUpdate = true; this.cores.instanceColor.needsUpdate = true; } o.scale.setScalar(1);
  }

  // ---- 坏处的样子，给 faults.js 用 ----
  hold_(m) { this.root.add(m); this.tmp.add(m); return () => { m.removeFromParent(); m.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material && q.material.own) q.material.dispose(); }); this.tmp.delete(m); }; }
  tuft(p) { // 卡在鼓边的一撮断刷毛，上面一团烧红的碳粉
    const T = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .13; T.push([tube([[0, 0, 0], [Math.cos(a) * .10, -.05 + Math.sin(a) * .08, .03], [Math.cos(a) * .22, -.10 + Math.sin(a) * .20, .05 + (i % 3) * .02]], .009, 6, 5), 0xf0a050]); } T.push([at(box(.09, .06, .06, .01), -.01, 0, 0), 0x6b3a16]); const g = new THREE.Group(), m = new THREE.Mesh(put(T), this.metal), d = new THREE.Group(), s = new THREE.Mesh(put([[at(new THREE.SphereGeometry(.12, 12, 8), .04, -.02, .04), 0x0b0a0a], [at(new THREE.SphereGeometry(.08, 10, 7), -.05, .03, .05), 0x0b0a0a], [at(new THREE.SphereGeometry(.07, 10, 7), .12, -.08, .06), 0x0b0a0a]]), this.paintM), e = new THREE.Mesh(put([...Array(9)].map((_, i) => [at(new THREE.SphereGeometry(.014, 6, 5), .03 + Math.cos(i * 2.1) * .10, -.02 + Math.sin(i * 2.1) * .08, .13 - (i % 3) * .015), 0xffffff])), this.embers.material); d.add(s, e); g.add(m, d); g.position.copy(p); return { o: g, kill: this.hold_(g), coal: k => { d.visible = k > .02; d.scale.setScalar(.25 + .75 * k); } };
  }
  hub(p) { // 轴帽周围一圈黑泥；打进去的新油是亮的
    const g = new THREE.Group(), blob = [0, 1, 2, 3, 4, 5, 6].map(i => [at(new THREE.SphereGeometry(.062 + (i % 3) * .010, 10, 7), Math.cos(i * TAU / 7) * .115, Math.sin(i * TAU / 7) * .115, .012), 0x0e0a07]), a = new THREE.Mesh(put(blob), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, envMapIntensity: 1.2 })), b = new THREE.Mesh(new THREE.TorusGeometry(.115, .034, 10, 32), new THREE.MeshStandardMaterial({ color: 0xc98a1e, roughness: .08, metalness: .3, envMapIntensity: 2, transparent: true })); a.material.own = b.material.own = 1; g.add(a, b); g.position.copy(p); return { kill: this.hold_(g), set: (k, dry) => { a.visible = k > .02; a.scale.set(.6 + .4 * k, .6 + .4 * k, .2 + .8 * k); b.visible = dry < .98; b.material.opacity = 1 - dry; } };
  }
  drip(t) { const m = this.dropM; m.visible = t >= 0; if (t < 0) return; const [x, y] = L.pipe[2], z = L.pz + .06; for (let i = 0; i < 4; i++) { const u = (t * .9 + i / 4) % 1, e = u < .3 ? 0 : ((u - .3) / .7) ** 2; this.o.position.set(x + .24 * Math.min(1, e * 2.4), y - e * (y - .33), z); this.o.rotation.set(0, 0, 0); this.o.scale.set(1, u < .3 ? 1 : 1.5, 1).multiplyScalar(u < .3 ? u / .3 + .01 : 1); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); } this.o.scale.setScalar(1); m.instanceMatrix.needsUpdate = true; }
  smear(r, k) { const m = this.oilT[r]; m.visible = k > .02; m.material.opacity = .85 * k; }
  plug(p, k) { const s = this.sock; if (!p) { s.position.set(...L.plug); s.rotation.set(0, 0, 0); return; } s.position.copy(p); s.rotation.z = -.24 * (1 - k); }
  chip(p, n, s) { for (let i = 0; i < n; i++) { if (this.B.length > 47) this.B.shift(); this.B.push({ p: p.clone().add(V(rnd(-.06, .06), rnd(-.04, .06), rnd(.02, .08))), v: V(rnd(-1.4, 1.4), rnd(.4, 2.2), rnd(.3, 1.6)), r: rnd(TAU), w: rnd(-9, 9), s: s * rnd(.5, 1.1), t: 0 }); } }
  fresh(k) { this.plateIn = k; this.isNew = 1; }
  meshRow(r) { this.met[r] = 1; }
  reset() { for (const m of [...this.tmp]) { m.removeFromParent(); this.tmp.delete(m); } this.wob.fill(0); this.skew.fill(0); this.lax = [0, 0, 0]; this.met = [0, 0, 0]; this.gap = [0, 0, 0]; this.plateIn = 1; this.isNew = 0; this.tooth = this.cut = this.weldlump = this.carbon = this.boss = null; this.lampcut = 0; this.B.length = 0; this.grab = null; this.plug(null); this.drip(-1); for (let r = 0; r < 3; r++) { this.smear(r, 0); this.nut[r].rotation.x = 0; } this.seams.clear(); this.ring.visible = false; this.window(null); for (const h of this.halo) h.visible = false; }

  // 每个鼓摆在哪。wob 是松了以后晃多少，skew 是错开几格。慢转时一格一格地走，字停得住；快转连成一片
  // 正咬着的那个鼓单独算：凸块转到工具那里，正好就是把工具顶起来的那一下
  phase(i, to) { const A = this.ang[i / N | 0] + this.off[i]; return ((A - (TAU / 4 - to)) / TAU % 1 + 1) % 1; } // 凸块离工具还有多远，1 是正好碰上
  place() {
    const o = this.o, g = this.grab; if (g) this.off[g.ix] = TAU / 4 - g.to + (g.ph - 1) * TAU - this.ang[g.ix / N | 0];
    for (let i = 0; i < N * 3; i++) { const r = i / N | 0, [x, y] = drumAt(r, i % N), w = this.wob[i], a = -(this.ang[r] + this.off[i]) - this.skew[i] * TAU / AZ; o.position.set(x + w * Math.cos(this.ang[r] * 3) * .045, y + w * Math.sin(this.ang[r] * 3) * .045, L.drum.z); o.rotation.set(w * .24 * Math.sin(this.ang[r] * 3), w * .24 * Math.cos(this.ang[r] * 3), a); o.scale.setScalar(1); o.updateMatrix(); this.rim.setMatrixAt(i, o.matrix); this.dial.setMatrixAt(i, o.matrix); this.hand.setMatrixAt(i, o.matrix); } this.rim.instanceMatrix.needsUpdate = this.hand.instanceMatrix.needsUpdate = this.dial.instanceMatrix.needsUpdate = true;
  }
  letters(G) { // 那排小窗，变了才重画。前四格是铜圈上的字母，铜色
    let key = G.word + G.next_(), f = G.spin_(); for (let i = 0; i < N; i++) key += +G.on_(i); key += f; if (key === this.sk) return; this.sk = key; const g = this.sg, nx = G.next_(); g.clearRect(0, 0, N * 128, 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 40px "B612","Arial",sans-serif';
    for (let c = 0; c < N; c++) { const on = G.on_(c), t = on ? G.word[c] : c === nx ? f : ''; g.fillStyle = on ? (c < 4 || G.sim.half && c === 5) ? '#d9925a' : '#ffdf94' : '#15110c'; g.beginPath(); g.roundRect(c * 128 + 38, 23, 52, 35, 3); g.fill(); g.fillStyle = on ? '#2a1a08' : '#a8843e'; if (t) { g.save(); g.translate(c * 128 + 64, 42); g.fillText(t, 0, 0); g.restore(); } } this.st.needsUpdate = true;
  }
  lit(G) { // 哪一排好着、坏了、停了，一眼看得出：小窗白、橙、黑；坏的那个鼓和带动它的那根轴亮起来
    const on = G.state === 'play', F = on ? G.faults.filter(f => !f.done && !(f.mute > 0)) : [], k = G.dt > .3 ? 1 : 1 - Math.exp(-G.dt * 9), a = this.aS.array, e = G.e, s = G.sim, to = this.gl.map(() => 0), off = on && (e.stop || s.open || s.hold || s.trip > 0);
    for (const f of F) { const n = { Slip: f.r, Motor: 3, Relay: 4, Clutch: 5, Plug: 6 }[f.constructor.name]; if (n >= 0) to[n] = 1; }
    for (let r = 0; r < 3; r++) { const x = G.state === 'lost' && G.ot > .4 + r * .5 || off ? 0 : 1, y = on && e.row[r] * e.all < .92 ? 1 : 0; for (let c = 0; c < N; c++) { const i = (r * N + c) * 3, z = F.some(f => f.drum && !f.blind && f.r === r && f.c === c) ? 1 : 0; a[i] = lerp(a[i], x, k); a[i + 1] = lerp(a[i + 1], y, k); a[i + 2] = lerp(a[i + 2], z, k); } } this.aS.needsUpdate = true;
    this.gl.forEach((m, i) => { const u = this.glk[i] = lerp(this.glk[i], to[i], k); m.color.setScalar(1 + 2.2 * u); m.roughness = lerp(.52, .33, u); m.metalness = lerp(.68, .82, u); m.envMapIntensity = lerp(.98, 1.28, u); }); const h = on ? clamp((s.h - .55) / .45) * (this.boss ? 1 - this.boss.frost : 1) : 0; this.gl[5].emissive.setRGB(.9 * h * h, .16 * h * h, .02 * h); // 主离合越热越红
  }
  frame(G) {
    const dt = G.dt; this.lit(G); const o = this.o; uB.value = lerp(uB.value, G.state === 'play' ? clamp((Math.max(...G.vis) - .42) / .4) : .5, 1 - Math.exp(-dt * 6));
    for (let r = 0; r < 3; r++) { const u = G.turn[r] * AZ, i = Math.floor(u), f = u - i; this.ang[r] = (i + lerp(sm(.45, 1, f), f, clamp((G.vis[r] - .34) / .2))) / AZ * TAU; } this.grab = G.lug(); this.place(); const m = G.main * TAU;
    for (let r = 0; r < 3; r++) { const open = G.state === 'play' && G.sim.open && !this.met[r]; this.gap[r] = lerp(this.gap[r], open ? .13 : .05 * this.lax[r], 1 - Math.exp(-dt * 14)); this.dr[r].rotation.x = G.turn[r] * TAU * 2; this.sx[r].rotation.x = m; this.sx[r].position.x = this.gap[r]; this.nut[r].position.x = L.nut + this.gap[r] + .10 * this.lax[r]; } this.post.rotation.y = m;
    // 主离合
    const b = this.boss, still = !!b; this.clutch.rotation.y = still ? 0 : m; const op = b ? b.open : 0; this.ring2.position.y = .17 * op * (b && b.up != null ? b.up : 1); this.ring2.rotation.y = -op * TAU * .5; this.fresh_.visible = !!this.isNew; const pi = 1 - this.plateIn; this.fresh_.position.set(.5 * pi, .10 * Math.sin(pi * 3), .85 * pi); if (b && this.isNew) this.ring2.position.y = .17 * clamp(pi * 2);
    this.old.forEach((q, i) => { q.visible = !this.isNew && !(b && b.hit >= 1); const h = b ? b.hit : 0, a = q.userData.a, z = b ? b.frost : 0, r = b ? b.red * (1 - z) : 0; q.position.set(Math.cos(a) * .10 * h, .02 * h * (i + 1), -Math.sin(a) * .10 * h); q.rotation.z = .12 * h * (i - 1); q.material.color.setScalar(1 + .6 * z); q.material.emissive.setRGB(1.6 * r * (.4 + .6 * op) + .26 * z, .22 * r * (.4 + .6 * op) + .40 * z, .03 * r + .50 * z); q.material.roughness = lerp(.72, .9, z); });
    { const h = this.hoop, [x, y] = L.clutch; h.visible = !!b && !!b.hoop && b.open > .5; if (h.visible) { if (b.at) { h.position.copy(b.at); h.rotation.set(-.35, .25, 0); } else { h.position.set(x + .02, y + .045, L.shaft.z + .22); h.rotation.set(-TAU / 4 + .55, 0, .3); } } }
    // 触点、碳刷
    const w = this.weldlump; this.lump.visible = !!w; if (w) { const z = w.frost; this.lump.scale.set(1.25, .75, .9).multiplyScalar(1 - .45 * w.hit); this.lump.rotation.y = w.hit * 2; this.lump.material.color.setRGB(lerp(.30, .75, z), lerp(.08, .88, z), lerp(.02, .95, z)); this.lump.material.emissiveIntensity = (.35 + .25 * Math.sin(G.now * 7)) * (1 - z); }
    { const c = this.carbon, [x, y, z] = L.brush, [old, neu] = this.coal, st = c ? c.st : 3; old.visible = st === 0; neu.visible = st === 3 && !!c || !c || st === 2 && !!c.at; this.dust.visible = !!c && st < 2 && c.dust > .02; const seat = (q, up) => { q.position.set(x, y + up, z + .01); q.rotation.set(0, 0, 0); }; if (old.visible) { if (c.at) { old.position.copy(c.at); old.rotation.set(0, 0, .2); } else seat(old, .06); } if (neu.visible) { if (c && c.at) { neu.position.copy(c.at); neu.rotation.set(0, 0, -.15); } else seat(neu, 0); } if (this.dust.visible) { this.dust.position.set(x, y + .03, z + .06); this.dust.scale.set(1.15, .35, .75).multiplyScalar(.3 + .7 * c.dust); } }
    this.inside(G);
    for (let i = this.B.length; i--;) { const q = this.B[i]; q.t += dt; q.v.y -= 7 * dt; q.p.addScaledVector(q.v, dt); q.r += q.w * dt; if (q.t > .9) this.B.splice(i, 1); } this.B.forEach((q, i) => { o.position.copy(q.p); o.rotation.set(q.r, q.r * .7, 0); o.scale.setScalar(q.s * (1 - q.t / 1.1)); o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix); }); o.scale.setScalar(1); this.bits.count = this.B.length; this.bits.instanceMatrix.needsUpdate = true;
    const F = G.state === 'play' ? G.faults.filter(f => !f.done && !f.blind && !(f.mute > 0)) : []; this.halo.forEach((h, i) => { const f = F[i]; h.visible = !!f && !G.dark; if (!h.visible) return; h.position.copy(f.L ? f.mid() : f.hole()); h.position.z += .05; const on = G.cur === f; h.scale.setScalar(on ? .5 : .95); h.material.opacity = on ? .10 : .50 + .22 * Math.sin(G.now * 6 + i); });
    this.letters(G); const l = G.lamp || 0; this.big.material.color.setRGB(.13 + 3.2 * l, .10 + 2.2 * l, .06 + .85 * l); this.glow.intensity = 34 * l;
  }
}

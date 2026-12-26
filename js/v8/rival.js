// 渡鸦的车：老式长头的黑车，两只大圆灯，机盖上一只铜色的乌鸦（和那只铜圈上的是同一只）。只做得出轮廓，三个网格、两千来个三角形，不投影子
// 车头朝 -x，原点在车头正下方的地上；lamp 是大灯的亮度，0 是没开
import { THREE, V, TAU, clamp, lerp, cyl, lathe, mg, at, grp, mesh, cvTex } from '../kit.js';
import { CROW } from './parts.js';
const pick = T => x => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, b] = T[i], [c, d] = T[i + 1], k = clamp((x - a) / (c - a)); return lerp(b, d, k * k * (3 - 2 * k)); };
const W = pick([[0, .66], [.12, .80], [.40, .92], [1.1, .95], [2.2, .89], [3.4, .98], [4.3, .82]]), F = pick([[0, .54], [.10, .74], [.34, .86], [.9, .90], [1.8, .76], [2.6, .80], [3.4, .95], [4.3, .76]]), H = pick([[0, .46], [.12, .56], [.55, .68], [1.5, .83], [2.0, .86], [3.4, .88], [4.3, .74]]), LX = .10, LY = .60, LZ = .64; // 半宽、翼子板顶、机盖中线；大灯的位置
const geo = (p, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
const top = (x, z) => { const a = Math.abs(z) / W(x), h = H(x), f = F(x); return a < .30 ? h : lerp(h, f, (k => k * k * (3 - 2 * k))(clamp((a - .30) / .46))); }; // 机盖低，两边翼子板高
function shell() { // 一圈圈断面串起来
  const X = [0, .05, .12, .22, .34, .5, .7, .95, 1.25, 1.55, 1.9, 2.3, 2.7, 3.1, 3.4, 3.7, 4.0, 4.3], p = [], I = [], sec = x => { const w = W(x), f = F(x), b = x < .1 ? .26 : .17, h = [[.90, b], [.98, lerp(b, f, .35)], [1, lerp(b, f, .62)], [.955, lerp(b, f, .90)], [.88, f * .995], [.78, 0], [.66, 0], [.52, 0], [.38, 0], [.20, 0], [0, 0]].map(([k, y]) => [k * w, y || top(x, k * w)]); return [...h.map(([z, y]) => [-z, y]), ...h.slice(0, -1).reverse()]; }, n = sec(0).length;
  for (const x of X) for (const [z, y] of sec(x)) p.push(x, y, z); for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [i, s] of [[0, 1], [X.length - 1, 0]]) { const o = p.length / 3, q = sec(X[i]); for (const [z, y] of q) p.push(X[i], y, z); p.push(X[i] - (s ? .03 : -.03), .40, 0); for (let j = 0; j < n; j++) { const a = o + j, b = o + (j + 1) % n; s ? I.push(o + n, b, a) : I.push(o + n, a, b); } }
  return geo(p, I);
}
function cabin(top = 1.26) { // 前后玻璃、两侧玻璃一整块，顶另外一块
  const P = [[1.52, .80, .66], [2.12, top, .50], [2.86, top - .02, .49], [3.62, .84, .62]], q = (a, b, c, d) => { const p = [a, b, c, d].flat(); return geo(p, [0, 1, 2, 0, 2, 3]); }, m = ([x, y, z]) => [x, y, -z], [a, b, c, d] = P;
  return { glass: mg([q(m(a), a, b, m(b)), q(m(c), c, d, m(d)), q(a, d, c, b), q(m(b), m(c), m(d), m(a))]), roof: at(mg([at(new THREE.BoxGeometry(.86, .05, 1.02), 2.49, top, 0)]), 0, 0, 0) };
}
function crow() { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'); g.translate(12, 8); g.scale(1.82, 1.92); g.fillStyle = '#fff'; g.fill(new Path2D(CROW)); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 3.4; g.lineCap = 'round'; g.stroke(new Path2D('M47 34 C60 36 78 46 96 59')); g.beginPath(); g.arc(42, 17, 3.4, 0, TAU); g.fill(); return cvTex(c, 1, true); } // 实心剪影，留一只眼睛和一道翅膀边，远了也认得出
export class Rival {
  constructor() {
    const { glass, roof } = cabin(), X = 'x', wh = [], hub = [], rim = [], black = [.005, .005, .007], dark = [.004, .004, .005], sil = [.42, .44, .46];
    for (const x of [.86, 3.34]) for (const s of [-1, 1]) { wh.push(at(cyl(.35, .24, 28), x, .35, s * .86, TAU / 4)); hub.push(at(cyl(.20, .25, 20), x, .35, s * .865, TAU / 4)); }
    for (const s of [-1, 1]) rim.push(at(lathe([[.125, 0], [.178, 0], [.186, .02], [.178, .05], [.165, .30], [.10, .34]], 32), LX - .05, LY, s * LZ, 0, 0, -TAU / 4)); // 大灯外面一圈亮边，后面一截灯壳
    const mouth = at(new THREE.SphereGeometry(1, 24, 10), 0, 0, 0); mouth.scale(.03, .085, .40); mouth.translate(-.03, .38, 0);
    const L = [[shell(), black], [roof, black], [glass, [.010, .015, .019]], [mg(wh), dark], [mg(hub), [.10, .10, .11]], [mg(rim), sil], [mouth, dark]], n = L.map(([g]) => (g.index || g.attributes.position).count), g = mg(L.map(q => q[0])), C = []; L.forEach(([, c], i) => { for (let j = 0; j < n[i]; j++) C.push(...c); }); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .2, roughness: .26, envMapIntensity: .75 }); // 夜里黑车黑路，靠边上一道冷光把轮廓勾出来
    this.m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.15, .23, .33) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.4);'); };
    { const nx = 10, nz = 18, p = [], u = [], I = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = .34 + i / nx * .92, z = (j / nz - .5) * 1.44; p.push(x, top(x, z) + .012, z); u.push(j / nz, i / nx); if (i < nx && j < nz) { const a = i * (nz + 1) + j, b = a + nz + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } const q = geo(p, I); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); this.c = new THREE.MeshBasicMaterial({ map: crow(), transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.crow = new THREE.Mesh(q, this.c); }
    this.l = new THREE.MeshBasicMaterial(); const lens = new THREE.Mesh(mg([-1, 1].map(s => at(new THREE.SphereGeometry(.165, 24, 10, 0, TAU, 0, TAU / 4).scale(1, .35, 1), LX - .06, LY, s * LZ, 0, 0, TAU / 4))), this.l);
    const body = mesh(g, this.m, false); body.receiveShadow = false; this.root = grp(body, this.crow, lens); this.eyes = [-1, 1].map(s => V(LX - .14, LY, s * LZ)); this.root.visible = false;
  }
  light(k) { this.l.color.setRGB(.05 + 3.4 * k, .055 + 3.1 * k, .06 + 2.5 * k); this.c.color.setRGB(.55 + .45 * k, .27 + .23 * k, .13 + .11 * k); }
}

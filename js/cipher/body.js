// 机器的样子。灰盒用简单形状拼；做精细模型时只换这个文件，名字和方法留着，别处就不用改
// 省着画：二十七个鼓是实例化的，一种零件一次画完；不动的东西按材质并成几份；会动的每样一份
import { THREE, V, TAU, clamp, lerp, box, cyl, at, ext, lathe, tube, gearPts, disc, hole, cvTex } from '../kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { L, colx, drumAt } from './layout.js';
const N = L.col.n, C = new THREE.Color();
export const ROW = [0xa82a1e, 0xbd8a2c, 0x2a7048]; // 红、黄铜、绿
export const ABC = 'QETUOLJGDA'; // 鼓边上的一圈字母，找到的那几个也从这里来，两边才对得上。字母自己排的，不照抄真机

// 每块几何自己带颜色，这样不同颜色的零件也能并成一份
const dye = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const put = L => mergeGeometries(L.map(([g, c]) => dye(g, c)));
const X = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z, 0, 0, TAU / 4), Y = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z), Z = (r, l, x = 0, y = 0, z = 0, n = 24) => at(cyl(r, l, n), x, y, z, TAU / 4);
const STEEL = 0xa9b0b3, DARK = 0x3b4347, BRASS = 0xc79a45, CREAM = 0xe6dcc0, WOOD = 0x7a4526, BLACK = 0x191d1f, RED = 0xb3211a;
// 伞齿轮：往 +z 收窄，齿一圈
function bevel(r, n, d) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(gearPts(r, n, .022)), { depth: d, bevelEnabled: false }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .62 * p.getZ(i) / d * (d / r); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } g.computeVertexNormals(); return g; }
function wood() { // 木纹
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c9a184'; g.fillRect(0, 0, 512, 128); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const y = R() * 128, a = 1 + R() * 5, f = .006 + R() * .012, p = R() * 6; g.strokeStyle = `rgba(${R() < .7 ? '70,34,14' : '240,206,170'},${.05 + R() * .16})`; g.lineWidth = .6 + R() * 1.6; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke(); } const t = cvTex(c, 1, true); t.repeat.set(.32, .9); return t;
}
const AZ = ABC.length; // 一圈只印十个，少一点才印得大
function band() { // 鼓边斜面上那圈字母，跟着鼓转
  const c = document.createElement('canvas'); c.width = 1280; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#efe6cd'; g.fillRect(0, 0, 1280, 128); g.fillStyle = '#1d1813'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px "B612","Arial",sans-serif';
  for (let i = 0; i < AZ; i++) { g.save(); g.translate((i + .5) * 128, 68); g.scale(1, -1); g.scale(-.94, 1); g.fillText(ABC[i], 0, 4); g.restore(); g.fillRect(i * 128 - 2, 0, 4, 128); } const t = cvTex(c, 1, true); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export class Body {
  constructor(M) {
    const root = this.root = new THREE.Group(), B = L.box, K = L.cut, D = L.drum, S = L.shaft; this.o = new THREE.Object3D(); this.mats = {};
    const mat = (o, cls = THREE.MeshStandardMaterial) => new cls({ vertexColors: true, ...o }), paint = mat({ roughness: .52, metalness: .15, roughnessMap: M.enamel.roughnessMap }), metal = mat({ roughness: .36, metalness: .92, roughnessMap: M.steel.roughnessMap }), timber = new THREE.MeshStandardMaterial({ color: WOOD, map: wood(), roughness: .5, metalness: 0 });
    const add = (g, m, o = root, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; o.add(q); return q; }, own = m => m.clone(); this.metal = metal;

    // ---- 壳：木柜、钢面板、黄铜压条 ----
    const W = B.r - B.l, H = B.t - B.b, cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, th = .20, pw = K.l - B.l - th, px = (B.l + th + K.l) / 2, T = [];
    T.push(at(box(W, th, B.d, .04), cx, B.t - th / 2, -B.d / 2), at(box(W, th, B.d, .04), cx, B.b + th / 2, -B.d / 2), at(box(th, H, B.d, .04), B.l + th / 2, cy, -B.d / 2), at(box(th, H, B.d, .04), B.r - th / 2, cy, -B.d / 2), at(box(W + .34, .11, B.d + .26, .04), cx, B.t + .045, -B.d / 2), at(box(W + .20, .17, B.d + .16, .03), cx, B.b - .075, -B.d / 2));
    add(put(T.map(g => [g, 0xffffff])), Object.assign(timber, { vertexColors: true }));
    const F = [[at(box(pw, H - th * 2, .10, .01), px, cy, -.05), 0x2f3a3c], [at(box(W - .3, H - .3, .06, .01), cx, cy, -B.d + .05), 0x4b5854]], P = [], y0 = B.b + th, y1 = B.t - th; // 面板、背板
    for (const y of [.5, -.5, -1.5]) P.push([at(box(pw - .1, .045, .035, .01), px, y, .015), BRASS]); // 压条
    for (let c = 0; c < N; c++) { P.push([at(box(.36, .245, .03, .01), colx(c), L.small, .002), BRASS]); for (const y of [.5, -.5]) for (let i = 0; i < 4; i++) P.push([Z(.018, .03, colx(c) - .24 + i * .16, y, .04, 8), STEEL]); }
    for (let i = 0; i < 12; i++) for (const y of [y0 + .08, y1 - .06]) P.push([at(new THREE.SphereGeometry(.026, 8, 5), B.l + th + .1 + i * (pw - .2) / 11, y, .01), STEEL]);
    for (let i = 0; i < 7; i++) { const x = -4.7 + i * .62; F.push([Z(.115, .05, x, -1.73, .02, 20), 0x14191a]); P.push([Z(.03, .10, x, -1.73, .04, 10), BRASS]); } // 下沿一排插孔
    F.push([at(box(1.1, .20, .03, .02), -.10, -1.73, .02), CREAM], [at(box(.60, .30, .10, .03), L.plug[0], L.plug[1], .05), BLACK]); // 铭牌、电机插座
    // 剖开的口子：黄边是切面，里面是空腔
    const fr = new THREE.Shape(), rr = (s, l, r, b, t, q) => { s.moveTo(l + q, b); s.lineTo(r - q, b); s.quadraticCurveTo(r, b, r, b + q); s.lineTo(r, t - q); s.quadraticCurveTo(r, t, r - q, t); s.lineTo(l + q, t); s.quadraticCurveTo(l, t, l, t - q); s.lineTo(l, b + q); s.quadraticCurveTo(l, b, l + q, b); return s; };
    rr(fr, K.l, K.r, K.b, K.t, .10); fr.holes.push(rr(new THREE.Path(), K.l + K.w, K.r - K.w, K.b + K.w, K.t - K.w, .06)); add(new THREE.ExtrudeGeometry(fr, { depth: .16, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xf2b91d, roughness: .6, emissive: 0xd98a00, emissiveIntensity: .10 })).position.z = -.10;
    F.push([at(box(.05, K.t - K.b, B.d - .2, .01), K.l + .02, (K.t + K.b) / 2, -B.d / 2 - .05), 0x303a3b]); // 鼓那边和空腔之间的隔板
    for (const y of [1.45, .5, -.5, -1.3]) F.push([at(box(K.r - K.l - .1, .05, .05, .01), (K.l + K.r) / 2, y, -B.d + .11), 0x66736e]); // 背板的筋

    // ---- 三根横轴、竖轴的支架，电机座，继电器格子，铁架子 ----
    for (const y of L.row) for (const x of [2.40, 4.22]) { P.push([at(ext(hole(disc(.19), 0, 0, .095), .12, .012, 22), x, y, S.z, 0, TAU / 4), BRASS], [at(box(.09, .10, .62, .01), x + .05, y - .12, S.z - .36), DARK]); } // 轴承座
    for (const y of [1.50, .84, -.16]) P.push([at(box(.26, .10, .26, .03), L.post.x, y, S.z), DARK], [at(box(.10, .08, .60, .01), L.post.x, y, S.z - .36), DARK]);
    { const [x, y, r] = L.motor, z = S.z; F.push([X(r, .80, x, y, z, 32), 0x37474a]); for (let i = 0; i < 7; i++) F.push([X(r + .035, .035, x - .30 + i * .10, y, z, 32), 0x2d3b3e]); P.push([X(r * .8, .16, x - .46, y, z), DARK], [X(r * .72, .14, x + .46, y, z), DARK], [X(.055, 1.10, x + .95, y, z), STEEL], [at(box(.76, .08, .50, .02), x, y - r + .02, z), DARK], [Y(.045, .20, L.cup[0], y + r + .06, L.cup[2] - .1, 14), BRASS]); }
    { const [x, y, z] = L.relay; F.push([at(box(1.30, .40, .10, .02), x, y, z - .10), 0x20282a]); for (let i = 0; i < 6; i++) { const a = x - .52 + i * .21; P.push([at(box(.13, .20, .16, .02), a, y - .04, z), i % 2 ? 0x8a5a2c : BRASS]); } }
    // 成把的红线：从顶上下来，分到三排
    const wires = [], rnd = (i, k) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1 + 1) % 1; for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, x = 5.80 + Math.cos(a) * .075, z = -.34 + Math.sin(a) * .09, j = i % 3, pts = [[x - .1 + rnd(i, 1) * .1, K.t - .06, z - .3], [x, .95, z], [x + (rnd(i, 2) - .5) * .06, .2, z]]; if (i < 9) pts.push([x - .02, L.row[j] - .30, z], [x - .34, L.row[j] - .42, z - .25], [x - .60, L.row[j] - .40, z - .55]); else pts.push([x, -.9, z], [x - .12, -1.5, z - .2], [x - .5, K.b + .12, z - .4]); wires.push([tube(pts, .021, 26, 6), i % 4 === 3 ? 0x7e130f : i % 5 === 1 ? 0xd8452c : RED]); }
    for (const y of [1.12, .62, -.72]) P.push([at(new THREE.TorusGeometry(.125, .018, 8, 24), 5.80, y, -.34, TAU / 4), BLACK]); // 扎线的绳
    add(put(F), paint); add(put(P), metal); add(put(wires), mat({ roughness: .45, metalness: 0 }));

    // ---- 转鼓：一个个往外凸的厚鼓，字母印在鼓边斜面上跟着转；黄铜小窗钉在面板上不动，框住转到顶上的那个字母 ----
    const h1 = D.h * .52, rim = lathe([[0, D.h], [.19, D.h], [.215, D.h - .012], [.222, D.h - .04]].reverse(), 36).rotateX(TAU / 4), side = lathe([[D.r - .045, h1 + .034], [D.r - .040, h1 + .012], [D.r - .012, h1 + .010], [D.r, h1 - .012], [D.r, h1 - .10], [D.r - .035, h1 - .13], [D.r - .035, .09], [D.r, .07], [D.r, .02]].reverse(), 44).rotateX(TAU / 4), rib = [[rim, 0xffffff], [side, 0xffffff]]; for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, r = D.r - .022; rib.push([at(box(.030, .045, h1 - .24, .004), Math.cos(a) * r, Math.sin(a) * r, h1 / 2 - .02, 0, 0, a), 0xd8d8d8]); }
    const inst = (g, m) => { const q = new THREE.InstancedMesh(g, m, N * 3); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; root.add(q); return q; };
    this.rim = inst(put(rib), mat({ roughness: .38, metalness: .18 })); this.dial = inst(lathe([[D.r - .045, h1 + .030], [.222, D.h - .04]], 40).rotateX(TAU / 4), new THREE.MeshStandardMaterial({ map: band(), roughness: .55, metalness: 0, side: THREE.DoubleSide }));
    this.hand = inst(put([[Z(.080, .07, 0, 0, D.h + .02, 18), BRASS], [at(box(.014, .11, .012, .002), 0, 0, D.h + .056), 0x2a2014], [at(box(.026, .085, .012, .002), 0, .145, D.h + .002), 0xf6efdc], [at(box(.11, .075, .12, .012), 0, D.r + .012, h1 - .06), 0xfbf6ea]]), mat({ roughness: .4, metalness: .35 })); // 轴帽、一道短刻线、外圈上的凸块
    { const f = [], y = .325, z = (h1 + D.h) / 2 + .055, q = (w, h, x, v) => at(at(box(w, h, .030, .006), x, v, 0), 0, 0, 0); for (const g of [q(.225, .030, 0, .118), q(.225, .030, 0, -.118), q(.030, .236, .112, 0), q(.030, .236, -.112, 0)]) f.push([at(g, 0, y, z, -.80), BRASS]); f.push([at(box(.05, .040, h1 + .10, .006), 0, D.r + .058, h1 / 2 + .05), DARK]); this.win = inst(put(f), metal); } // 小窗和它的支架
    this.ang = [0, 0, 0]; this.off = Array.from({ length: N * 3 }, (_, i) => (i * 7 % 26) / 26 * TAU); this.skew = new Float32Array(N * 3); this.wob = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { this.rim.setColorAt(i, C.set(ROW[i / N | 0])); const [x, y] = drumAt(i / N | 0, i % N); this.o.position.set(x, y, D.z); this.o.rotation.set(0, 0, 0); this.o.updateMatrix(); this.win.setMatrixAt(i, this.o.matrix); } this.place();

    // ---- 一排小窗：找到一个字母亮一个；正在找的那格一直在跳。顶上一盏大灯 ----
    { const c = document.createElement('canvas'); c.width = N * 128; c.height = 80; this.sg = c.getContext('2d'); this.st = cvTex(c, 1, true); const w = N * L.col.d; add(at(new THREE.PlaneGeometry(w, w * 80 / c.width), (colx(0) + colx(N - 1)) / 2, L.small, .022), new THREE.MeshBasicMaterial({ map: this.st, transparent: true, toneMapped: false }), root, false).receiveShadow = false; this.deal(); this.sk = ''; }
    { const [x, y] = L.lamp, z = -.35; add(put([[Y(.15, .08, x, y + .13, z, 24), BRASS], [Y(.09, .05, x, y + .36, z, 20), BRASS], ...[0, 1, 2, 3].map(i => [at(box(.014, .24, .014, .004), x + Math.cos(i * TAU / 4 + .7) * .13, y + .24, z + Math.sin(i * TAU / 4 + .7) * .13), BRASS])]), metal); this.big = add(at(new THREE.SphereGeometry(.105, 20, 14), x, y + .24, z), new THREE.MeshBasicMaterial({ color: 0x3a2c18, toneMapped: false }), root, false); this.glow = new THREE.PointLight(0xffc060, 0, 9, 1.6); this.glow.position.set(x, y + .35, .6); root.add(this.glow); }

    // ---- 会转的：横轴、离合片、竖轴、主离合 ----
    this.sx = []; this.dr = []; this.nut = [];
    for (let r = 0; r < 3; r++) {
      const y = L.row[r], g = new THREE.Group(), h = new THREE.Group(); g.position.set(0, y, S.z); h.position.set(0, y, S.z); root.add(g, h);
      add(put([[X(S.r, L.disc - .10 - K.l + .3, (L.disc - .10 + K.l - .3) / 2, 0, 0, 20), STEEL], [X(.35, .085, L.disc - .085, 0, 0, 36), ROW[r]], ...[0, 1, 2].map(i => [at(box(.090, .09, .09, .01), L.disc - .085, Math.cos(i * TAU / 3) * .27, Math.sin(i * TAU / 3) * .27), CREAM])]), mat({ roughness: .4, metalness: .5 }), g); // 鼓那一半
      const spring = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 5; spring.push([L.disc + .24 + i / 60 * .56, Math.cos(a) * .165, Math.sin(a) * .165]); }
      add(put([[X(S.r, S.end - L.disc - .02, (S.end + L.disc + .02) / 2, 0, 0, 20), STEEL], [X(.35, .085, L.disc + .04, 0, 0, 36), DARK], [X(.19, .12, L.disc + .14, 0, 0, 24), STEEL], [tube(spring, .030, 90, 6), 0xd8dde0], [at(bevel(L.gear, 20, .16), S.end - .03, 0, 0, 0, TAU / 4), BRASS], [X(.13, .12, S.end - .10, 0, 0, 20), BRASS]]), metal, h); // 电机那一半
      const nut = add(put([[X(.20, .15, 0, 0, 0, 6), BRASS], [X(.135, .06, .10, 0, 0, 20), STEEL], [at(box(.16, .055, .415, .008), 0, 0, 0), 0x6d5220]]), own(metal)); nut.position.set(L.nut, y, S.z); this.nut.push(nut); this.sx.push(h); this.dr.push(g);
    }
    { const P = L.post, g = this.post = new THREE.Group(); g.position.set(P.x, 0, S.z); root.add(g); const p = [[Y(.10, P.t - P.b, 0, (P.t + P.b) / 2, 0), STEEL], [at(bevel(.20, 16, .11), 0, L.motor[1] + .19, 0, TAU / 4), BRASS]]; for (const y of L.row) p.push([at(bevel(L.gear, 20, .16), 0, y + L.gear + .02, 0, TAU / 4), BRASS], [Y(.14, .11, 0, y + L.gear + .05, 0), BRASS]); add(put(p), metal, g); }
    { const [x, y] = L.clutch, g = this.clutch = new THREE.Group(); g.position.set(x, y, S.z); root.add(g); this.plate = add(put([[Y(.30, .05, 0, 0, 0, 36), 0x8a5a35]]), own(metal), g); this.ring = add(put([[Y(.33, .055, 0, .062, 0, 36), DARK], ...Array.from({ length: 8 }, (_, i) => [at(cyl(.028, .08, 6), Math.cos(i * TAU / 8) * .27, .10, Math.sin(i * TAU / 8) * .27), BRASS])]), own(metal), g); add(put([[Y(.33, .055, 0, -.062, 0, 36), DARK]]), metal, g); }
    this.work = new THREE.PointLight(0xfff0d6, 26, 7, 1.5); this.work.position.set((K.l + K.r) / 2 - .1, .75, 1.55); root.add(this.work); // 照亮剖面的灯
    this.parts(); this.reset();
  }
  parts() { // 会坏的小零件，坏的时候才露出来
    const root = this.root, M = this.metal; this.lift = 0;
    this.sock = new THREE.Group(); const pl = new THREE.Mesh(put([[at(box(.24, .19, .15, .03), -.10, 0, 0), BLACK], [at(box(.05, .23, .19, .02), -.22, 0, 0), BRASS], [at(tube([[-.24, 0, 0], [-.44, .02, .02], [-.62, -.10, .02], [-.74, -.26, 0]], .035, 18, 8), 0, 0, 0), 0x2a2320]]), M); pl.castShadow = true; this.sock.add(pl); this.sock.position.set(...L.plug); root.add(this.sock);
    const drop = this.dropM = new THREE.InstancedMesh(new THREE.SphereGeometry(.034, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a1c06, roughness: .08 }), 4); drop.frustumCulled = false; drop.visible = false; root.add(drop);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); this.halo = Array.from({ length: 6 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xff4a1c, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 })); s.visible = false; s.renderOrder = 5; root.add(s); return s; }); this.lines = [];
  }
  tuft() { const L = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .13; L.push([tube([[0, 0, 0], [Math.cos(a) * .10, -.05 + Math.sin(a) * .08, .03], [Math.cos(a) * .22, -.10 + Math.sin(a) * .20, .05 + (i % 3) * .02]], .009, 6, 5), 0xf0a050]); } L.push([at(box(.09, .06, .06, .01), -.01, 0, 0), 0x6b3a16]); const m = new THREE.Mesh(put(L), this.metal); this.root.add(m); this.lines.push(m); return m; } // 一撮刷毛
  drip(t) { const m = this.dropM; m.visible = t >= 0; if (t < 0) return; const [x, y, z] = L.leak; for (let i = 0; i < 4; i++) { const u = (t * .9 + i / 4) % 1, e = u < .3 ? 0 : ((u - .3) / .7) ** 2; this.o.position.set(x + .13 * Math.min(1, e * 3), y - .14 - e * (y - .22), z + .02); this.o.rotation.set(0, 0, 0); this.o.scale.set(1, u < .3 ? u / .3 : 1.5, 1).multiplyScalar(u < .3 ? u / .3 + .01 : 1); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); } this.o.scale.setScalar(1); m.instanceMatrix.needsUpdate = true; }
  strand(P, color, lit) { // 断了的线：暗的一根，补过的地方盖上一道锡
    const g = new THREE.Group(), cur = new THREE.CatmullRomCurve3(P.filter((_, i) => i % 7 === 0 || i === P.length - 1)), n = 64, a = new THREE.Mesh(new THREE.TubeGeometry(cur, n, .026, 8), new THREE.MeshStandardMaterial({ color, roughness: .5, emissive: 0xff3010, emissiveIntensity: 0 })), b = new THREE.Mesh(new THREE.TubeGeometry(cur, n, .036, 8), new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: .22, metalness: 1 })); g.add(a, b); g.userData = { a, b, n: b.geometry.index.count }; this.root.add(g); this.lines.push(g); return g;
  }
  trail(g, p) { g.userData.b.geometry.setDrawRange(0, Math.floor(g.userData.n * p / 48) * 48); } hot(g) { g.userData.hot = 1; }
  plug(k) { this.sock.position.x = L.plug[0] - .34 * (1 - k); this.sock.rotation.z = -.22 * (1 - k); }
  slide(k) { this.plate.position.set(.62 * k, 0, .20 * k); } fresh() { this.plate.material.color.setRGB(1.25, 1.1, .9); this.plate.userData.new = 1; }
  deal() { const a = [...ABC]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } this.word = a.slice(0, N).join(''); } // 今晚的答案，每场不一样
  reset() { this.deal(); this.wob.fill(0); this.skew.fill(0); this.lift = 0; this.plug(1); this.drip(-1); this.slide(0); this.plate.material.color.setRGB(1, 1, 1); for (const l of this.lines) { l.removeFromParent(); l.traverse(q => q.geometry && q.geometry.dispose()); } this.lines = []; for (const h of this.halo) h.visible = false; }
  // 每个鼓的外圈和指针摆在哪。wob 是松了以后晃多少，skew 是错开几格
  place() { const o = this.o; for (let i = 0; i < N * 3; i++) { const r = i / N | 0, [x, y] = drumAt(r, i % N), w = this.wob[i], a = -(this.ang[r] + this.off[i]) - this.skew[i] * .42; o.position.set(x + w * Math.cos(this.ang[r] * 3) * .045, y + w * Math.sin(this.ang[r] * 3) * .045, L.drum.z); o.rotation.set(w * .24 * Math.sin(this.ang[r] * 3), w * .24 * Math.cos(this.ang[r] * 3), a); o.scale.setScalar(1); o.updateMatrix(); this.rim.setMatrixAt(i, o.matrix); this.dial.setMatrixAt(i, o.matrix); this.hand.setMatrixAt(i, o.matrix); } this.rim.instanceMatrix.needsUpdate = this.hand.instanceMatrix.needsUpdate = this.dial.instanceMatrix.needsUpdate = true; }
  letters(k, run) { // 那排小窗，变了才重画
    const f = k < N && run ? ABC[Math.floor(run * 9) % AZ] : '', key = k + f + this.word; if (key === this.sk) return; this.sk = key; const g = this.sg; g.clearRect(0, 0, N * 128, 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 32px "B612","Arial",sans-serif';
    for (let c = 0; c < N; c++) { g.fillStyle = c < k ? '#ffdf94' : '#15110c'; g.beginPath(); g.roundRect(c * 128 + 43, 26, 42, 28, 3); g.fill(); g.fillStyle = c < k ? '#2a1a08' : '#a8843e'; const t = c < k ? this.word[c] : c === k ? f : ''; if (t) { g.save(); g.translate(c * 128 + 64, 41); g.fillText(t, 0, 0); g.restore(); } } this.st.needsUpdate = true;
  }
  frame(G) {
    for (let r = 0; r < 3; r++) this.ang[r] = G.turn[r] * TAU; this.place(); const m = G.main * TAU;
    for (let r = 0; r < 3; r++) { this.dr[r].rotation.x = G.turn[r] * TAU * 2; this.sx[r].rotation.x = m; this.sx[r].position.x = .10 * (G.gapx ? G.gapx[r] : 0); this.nut[r].position.x = L.nut + this.sx[r].position.x; } this.post.rotation.y = m; this.ring.rotation.y = this.plate.rotation.y = m;
    this.ring.position.y = .16 * this.lift; const ot = G.faults.find(f => f.kind === 'Ring' && f.out); this.plate.material.emissive.setRGB(ot ? .5 + .3 * Math.sin(G.now * 8) : 0, ot ? .10 : 0, 0);
    for (const l of this.lines) if (l.userData.a) l.userData.a.material.emissiveIntensity = l.userData.done ? 0 : l.userData.hot ? .55 + .4 * Math.sin(G.now * 7) : 0;
    this.halo.forEach((h, i) => { const f = G.state === 'play' && G.faults[i]; h.visible = !!f && !f.done; if (!h.visible) return; h.position.copy(f.mid && f.by !== 'trace' ? f.mid() : f.a()); h.position.z += .05; const on = G.cur === f; h.scale.setScalar(on ? .5 : .95); h.material.opacity = (on ? .16 : .55 + .25 * Math.sin(G.now * 6 + i)) * (G.sim.off[f.r] ? .5 : 1); });
    this.letters(G.lit || 0, G.state === 'lost' ? 0 : G.now);
    const b = G.big || 0; this.big.material.color.setRGB(.13 + 3.2 * b, .10 + 2.2 * b, .06 + .85 * b); this.glow.intensity = 34 * b;
  }
}

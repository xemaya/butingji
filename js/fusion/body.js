// 聚变环的整机。切掉上半边的真空槽、十六只抱着槽的铜线圈、八只磁靴、中间的飞轮和铁芯。
// 静止的按材质拼成一份，重复的用实例；会动的只有：线圈（收紧时往里顶）、飞轮、被撬偏的那几只磁靴
import { THREE, V, TAU, cyl, tube, at, mg, lathe, mesh } from '../kit.js';
import { R, N, SEAT, OFF, SIDE, angle, frame } from './layout.js';
import { U, lit, plasma } from './glsl.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
// 切角方块：一圈小倒角，边上才有高光
export const chip = (w, h, d, c = .012) => { const s = new THREE.Shape(), x = w / 2 - c, y = h / 2 - c; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelSize: c, bevelThickness: c, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -d / 2 + c); return g; };
const bolt = (r = .028, h = .03) => { const g = new THREE.CylinderGeometry(r, r * 1.04, h, 6); return g; };
// 沿 U 形走的一条带子：里外两条圆角 U 线夹出来的面
const uband = (x0, x1, y0, top, rad, a, b) => {
  const s = new THREE.Shape(), go = (t, back) => { const X0 = x0 - t, X1 = x1 + t, Y0 = y0 - t, r = rad + t, P = [[X0, top], [X0, Y0 + r]]; for (let i = 1; i <= 7; i++) { const q = Math.PI + i / 7 * Math.PI / 2; P.push([X0 + r + Math.cos(q) * r, Y0 + r + Math.sin(q) * r]); } for (let i = 0; i <= 7; i++) { const q = -Math.PI / 2 + i / 7 * Math.PI / 2; P.push([X1 - r + Math.cos(q) * r, Y0 + r + Math.sin(q) * r]); } P.push([X1, top]); return back ? P.reverse() : P; };
  [...go(b), ...go(a, 1)].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return s;
};
const slab = (s, d, c = .008) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelSize: c, bevelThickness: c, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + c); return g; };

export class Body {
  constructor(M) {
    const root = this.root = new THREE.Group(), S = (o, w) => lit(new THREE.MeshStandardMaterial(o), w), copy = (m, o = {}, w) => { const q = m.clone(); q.setValues(o); return lit(q, w); };
    const K = this.K = {
      iron: copy(M.dark, { color: 0x39434a, roughness: .5, metalness: .92 }), deep: copy(M.dark, { color: 0x1a2126, roughness: .62, metalness: .8 }), steel: copy(M.steel, { color: 0xb4bcc2 }), bright: copy(M.bright, { color: 0xdfe5e8, roughness: .24 }),
      tile: copy(M.ceramic, { color: 0x596068, roughness: .38, metalness: .25 }, { wall: 1 }), white: copy(M.ceramic, { color: 0xe4ddcb, roughness: .34 }, { wall: 1 }), copper: copy(M.copper, { color: 0xe07a3a, roughness: .27, map: null, envMapIntensity: 1.5 }, { coil: 1 }), lead: copy(M.copper, { color: 0xc96f3c, roughness: .34, map: null }), hose: copy(M.black, { color: 0x1c2226, roughness: .5, bumpMap: null }), wind: copy(M.copper, { color: 0xe88542, roughness: .25, map: null, envMapIntensity: 1.6 }),
      black: copy(M.black, { color: 0x101417 }), amber: S({ color: 0xe8a21c, metalness: .1, roughness: .5 }), floor: copy(M.dark, { color: 0x1b2328, roughness: .30, metalness: .6 }), pipe: copy(M.enamel, { color: 0x5b6d74, metalness: .5, roughness: .38 }),
    };
    const P = this.P = {}, put = (k, ...g) => (P[k] = P[k] || []).push(...g), at2 = (g, a, r, y = 0) => { g.translate(r, y, 0); g.rotateY(a); return g; }; // at2：摆到角度 a、半径 r 的地方，零件自己的 +x 朝外
    this.trough(put); this.core(put); this.deck(put, at2); this.ports(put, at2);
    for (const k in P) root.add(mesh(mg(P[k]), K[k]));
    this.tiles(); this.coils(); this.shoes();
    this.ring = plasma(); root.add(this.ring);
    root.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial) { o.castShadow = false; o.receiveShadow = false; } });
  }
  reset() { for (let i = 0; i < N; i++) this.slide(i, 0); this.tight(0); }
  // 真空槽：里外两层，切口是一圈亮钢
  trough(put) {
    const X0 = -.92, X1 = 1.0, Y0 = -.80, T = .46, r = .42, arc = (t, a0, cx, cy, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const q = a0 + i / n * TAU / 4; return [R + cx + Math.cos(q) * (r + t), cy + Math.sin(q) * (r + t)]; });
    const inn = [[R + X0, T], ...arc(0, Math.PI, X0 + r, Y0 + r), ...arc(0, -TAU / 4, X1 - r, Y0 + r), [R + X1, T]], out = [[R + X0 - .10, T], ...arc(.10, Math.PI, X0 + r, Y0 + r), ...arc(.10, -TAU / 4, X1 - r, Y0 + r), [R + X1 + .10, T]];
    const a = lathe(inn, 160), b = lathe(out.slice().reverse(), 160); put('deep', a); put('iron', b);
    for (const [x0, x1] of [[X0 - .13, X0 + .02], [X1 - .02, X1 + .13]]) { put('steel', lathe([[R + x0, T - .03], [R + x0, T + .035], [R + x0 + .015, T + .05], [R + x1 - .015, T + .05], [R + x1, T + .035], [R + x1, T - .03]].reverse(), 160)); const n = 96, g = []; for (let i = 0; i < n; i++) g.push(at(bolt(.02, .025), 0, 0, 0).translate(R + (x0 + x1) / 2, T + .058, 0).rotateY(i / n * TAU)); put('bright', ...g); }
  }
  // 中间：飞轮、铜绕的铁芯、轴承座
  core(put) {
    put('iron', lathe([[0, -1.0], [2.02, -1.0], [2.02, -.72], [1.94, -.66], [1.86, -.66], [1.86, -.30], [1.80, -.26], [0, -.26]], 96));
    const g = []; for (let i = 0; i < 12; i++) { put('steel', at(bolt(.045, .05), 0, 0, 0).translate(1.92, -.64, 0).rotateY((i + .5) / 12 * TAU)); }
    const f = this.wheel = new THREE.Group(), rim = lathe([[1.16, .02], [1.18, -.16], [1.30, -.20], [1.66, -.20], [1.74, -.14], [1.74, .10], [1.68, .16], [1.32, .16], [1.20, .12]], 128), hub = lathe([[.52, -.16], [.74, -.16], [.80, -.08], [.80, .10], [.74, .15], [.52, .15]], 64), sp = [], w = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; sp.push(at(chip(.46, .10, .20, .015), 0, 0, 0).translate(.98, -.01, 0).rotateY(a)); }
    for (let i = 0; i < 36; i++) w.push(at(cyl(.045, .02, 14), 0, 0, 0).translate(1.55, .165, 0).rotateY(i / 36 * TAU)); const mk = []; for (let i = 0; i < 3; i++) mk.push(at(chip(.30, .012, .055, .004), 0, 0, 0).translate(1.42, .166, 0).rotateY(i / 3 * TAU + .1));
    f.add(mesh(mg([rim, hub, ...sp]), this.K.steel), mesh(mg(w), this.K.black), mesh(mg(mk), this.K.amber)); f.position.y = .02; this.root.add(f);
    // 铁芯：一匝一匝的铜，隔着白瓷环
    for (let i = 0; i < 6; i++) { put('copper', lathe([[.20, -.05], [.40, -.05], [.44, -.03], [.44, .03], [.40, .05], [.20, .05]], 64).translate(0, .06 + i * .135, 0)); if (i < 5) put('white', lathe([[.20, -.015], [.455, -.015], [.455, .015], [.20, .015]], 64).translate(0, .1275 + i * .135, 0)); }
    put('iron', lathe([[0, .82], [.42, .82], [.47, .86], [.47, .93], [.40, .99], [.16, 1.02], [.14, 1.10], [0, 1.10]].reverse(), 64)); for (let i = 0; i < 10; i++) put('bright', at(bolt(.028, .03), 0, 0, 0).translate(.35, .985, 0).rotateY(i / 10 * TAU)); void g;
  }
  // 外面：压紧环、走道、冷却管、铜排、栏杆、地面
  deck(put, at2) {
    put('iron', lathe([[4.98, -.22], [5.24, -.22], [5.28, -.18], [5.28, .14], [5.24, .18], [4.98, .18], [4.94, .14], [4.94, -.18], [4.98, -.22]].reverse(), 160));
    for (let i = 0; i < 64; i++) put('bright', at2(at(bolt(.03, .03), 0, 0, 0), (i + .5) / 64 * TAU, 5.11, .195)); for (let i = 0; i < 16; i++) if (i % 2) put('amber', at2(chip(.05, .16, .52, .006), (i + 1) / 16 * TAU, 5.285, -.02));
    for (const [r, y, w, k] of [[4.62, -1.02, .085, 'pipe'], [4.86, -1.10, .06, 'lead'], [4.40, -1.26, .11, 'pipe'], [1.72, -1.25, .09, 'pipe']]) put(k, at(new THREE.TorusGeometry(r, w, 12, 160), 0, y, 0, TAU / 4));
    // 走道
    put('floor', lathe([[5.42, -.42], [6.75, -.42], [6.80, -.46], [6.80, -.56], [5.42, -.56]].reverse(), 128)); const gr = []; for (let i = 0; i < 180; i++) gr.push(at2(chip(1.22, .012, .03, .003), i / 180 * TAU, 6.08, -.408)); put('iron', ...gr);
    for (const [r, y] of [[6.72, .52], [6.72, .10], [5.46, .06]]) put(y > .5 ? 'amber' : 'steel', at(new THREE.TorusGeometry(r, y > .5 ? .026 : .017, 8, 160), 0, y, 0, TAU / 4)); for (let i = 0; i < 40; i++) put('steel', at2(cyl(.018, .96, 8), i / 40 * TAU, 6.72, .06)); for (let i = 0; i < 32; i++) put('steel', at2(cyl(.014, .5, 6), i / 32 * TAU, 5.46, -.18));
    // 铜排从每只线圈往外引，配电箱立在走道外
    for (let i = 0; i < 8; i++) { const a = angle(i) + TAU / 16; for (const s of [-1, 1]) put('lead', at2(chip(1.5, .05, .10, .006), a, 5.95, -.72 + s * .06)); put('black', at2(chip(.52, .95, .86, .02), a, 7.25, -.05)); put('iron', at2(chip(.56, .08, .92, .015), a, 7.25, .46)); for (let j = 0; j < 5; j++) put('steel', at2(chip(.012, .05, .50, .003), a, 6.985, .22 - j * .09)); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; put('iron', at2(chip(.14, 1.0, .10, .012), a + TAU / 32, 5.9, -1.05), at2(chip(1.4, .10, .08, .01), a + TAU / 32, 5.95, -.62)); }
    put('floor', lathe([[0, -1.78], [12.5, -1.78], [12.7, -1.9]].reverse(), 96)); for (const r of [7.9, 8.02]) put('amber', at(new THREE.TorusGeometry(r, .02, 4, 160), 0, -1.775, 0, TAU / 4));
  }
  // 每只磁靴的座：两条弧形轨道、定位块、引线柱。磁靴拉回来就卡在这里
  ports(put) {
    for (let i = 0; i < N; i++) {
      const f = frame(i), k = SIDE[i], m = new THREE.Matrix4().makeBasis(f.t.clone().negate(), V(0, 1, 0), f.n).setPosition(f.o), X = (g, t, y, n) => { /* t 沿墙、往滑开的那边为正，n 朝光 */ g.translate(-t * k, y, n); g.applyMatrix4(m); return g; };
      put('deep', X(chip(1.34, .86, .06, .015), .22, 0, -.075));
      for (const y of [-.36, .36]) { put('bright', X(chip(2.02, .055, .10, .012), .33, y, .015)); for (const t of [-.56, .10, .56, 1.0, 1.26]) put('steel', X(at(bolt(.026, .03), 0, 0, 0, TAU / 4), t, y, .075)); }
      for (const t of [-.62, 1.34]) put('iron', X(chip(.10, .92, .20, .02), t, 0, .03)); // 轨道两头的挡块
      // 座：四块铜触点、一圈黄边。磁靴在的时候全盖住，滑开了才露出来
      for (const t of [-.24, .24]) for (const y of [-.13, .13]) put('lead', X(chip(.26, .17, .04, .01), t, y, -.035)); for (const t of [-.42, .42]) put('amber', X(chip(.022, .56, .02, .004), t, 0, -.04)); for (const y of [-.28, .28]) put('amber', X(chip(.84, .022, .02, .004), 0, y, -.04));
      for (const t of [-.30, .30]) put('amber', X(chip(.035, .035, .12, .005), t, .436, .03)); // 磁靴顶上的黄线对齐它
      for (const t of [-.36, .36]) { put('white', X(at(lathe([[0, 0], [.085, 0], [.085, .05], [.055, .06], [.055, .10], [.085, .11], [.085, .16], [.05, .17], [.05, .26], [0, .26]].reverse(), 20), 0, 0, 0), t, .52, -.22)); put('lead', X(at(cyl(.03, .16, 12), 0, 0, 0), t, .84, -.22)); }
    }
  }
  tiles() {
    const g = chip(1, 1, 1, .05), L = [], add = (a, x, y, tilt, w, h) => { const c = Math.cos(a), s = Math.sin(a), r = R + x; Q.setFromEuler(E.set(0, a, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt)); L.push(new THREE.Matrix4().compose(V(c * r, y, -s * r), Q, V(.045, h, w))); };
    for (let i = 0; i < 88; i++) { const a = (i + .5) / 88 * TAU, q = a / TAU * N, k = Math.abs(q - Math.round(q)); if (k > .235) for (const y of [-.24, .01, .26]) add(a, .985, y, 0, .262, .236); }
    for (let i = 0; i < 50; i++) for (const y of [-.24, .01, .26]) add((i + .5) / 50 * TAU, -.905, y, 0, .248, .236);
    const F = [[-.80, -.62, .72], [-.62, -.735, .36], [-.40, -.785, 0], [-.15, -.785, 0], [.10, -.785, 0], [.35, -.785, 0], [.60, -.785, 0]]; const fl = (x, y, t, n, h) => { for (let i = 0; i < n; i++) add((i + .5 * (Math.round(x * 4) & 1)) / n * TAU, x, y, t, (R + x) * TAU / n - .022, h); };
    for (const [x, , t] of F.slice(2)) fl(x, -.785, TAU / 4 + t, 72, .236); fl(-.74, -.66, TAU / 8 + TAU / 4, 56, .30); fl(.83, -.66, TAU / 8, 80, .32);
    const m = this.tl = new THREE.InstancedMesh(g, this.K.tile, L.length), c = new THREE.Color(); L.forEach((q, i) => { m.setMatrixAt(i, q); const v = .78 + .34 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; m.setColorAt(i, c.setRGB(v, v, v * 1.01)); }); m.frustumCulled = false; this.root.add(m);
  }
  // 十六只铜线圈。朝镜头这边的只留槽下面那半截，后面和两侧的往上翻成爪子，一收紧就一起往里抱
  coils() {
    const path = tall => { const P = [], r = .5, X0 = -1.06, X1 = 1.14, Y0 = -.94, arc = (cx, cy, q, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } }; P.push([X0, .60]); arc(X0 + r, Y0 + r, r, Math.PI, Math.PI * 1.5, 8); arc(X1 - r, Y0 + r, r, -Math.PI / 2, 0, 8); if (tall) arc(X1 - .72, .98, .72, 0, Math.PI * .44, 9); else P.push([X1, .60]); return P; };
    const nrm = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [y / l, -x / l]; };
    const band = (P, a, b, d) => { const s = new THREE.Shape(); P.forEach((p, i) => { const n = nrm(P, i); s[i ? 'lineTo' : 'moveTo'](p[0] + n[0] * a, p[1] + n[1] * a); }); for (let i = P.length; i--;) { const n = nrm(P, i); s.lineTo(P[i][0] + n[0] * b, P[i][1] + n[1] * b); } s.closePath(); return slab(s, d, .010); };
    const clampAt = (P, i, k, out) => { const p = P[i], q = P[Math.min(P.length - 1, i + 1)], n = nrm(P, i), x = p[0] + (q[0] - p[0]) * k + n[0] * .155, y = p[1] + (q[1] - p[1]) * k + n[1] * .155, a = Math.atan2(n[1], n[0]); out.st.push(at(chip(.38, .085, .35, .014), x, y, 0, 0, 0, a)); for (const z of [-1, 1]) for (const e of [-.13, .13]) out.br.push(at(at(bolt(.024, .025), 0, 0, 0, TAU / 4), x + Math.cos(a) * e, y + Math.sin(a) * e, z * .185)); };
    const make = tall => { const P = path(tall), o = { cu: [], st: [], br: [], wh: [], rod: [] }, L = P.length - 1; for (const [a, b] of [[.035, .098], [.112, .175], [.189, .252]]) o.cu.push(band(P, a, b, .26)); o.st.push(band(P, .262, .318, .32));
      clampAt(P, 0, .22, o); clampAt(P, 0, .85, o); clampAt(P, 5, .5, o); clampAt(P, 14, .5, o); clampAt(P, 17, tall ? .30 : .35, o); if (tall) { clampAt(P, 17, .80, o); clampAt(P, 21, .3, o); clampAt(P, 24, .5, o); } else clampAt(P, 17, .9, o);
      for (const i of [0, L]) { const p = P[i], n = nrm(P, i), a = Math.atan2(n[1], n[0]), d = i ? [-n[1], n[0]] : [n[1], -n[0]]; const m = (g, e) => at(g, p[0] + n[0] * .15 + d[0] * e, p[1] + n[1] * .15 + d[1] * e, 0, 0, 0, a); o.wh.push(m(chip(.31, .05, .32, .008), .018)); o.st.push(m(chip(.27, .045, .28, .01), .06)); if (i) o.tip = [p[0] + n[0] * .15 + d[0] * .09, p[1] + n[1] * .15 + d[1] * .09, a]; }
      o.st.push(at(chip(.09, .36, .30, .014), 1.49, 0, 0)); for (const y of [-.12, .12]) o.br.push(at(bolt(.03, .035), 1.545, y, .10, 0, 0, TAU / 4), at(bolt(.03, .035), 1.545, y, -.10, 0, 0, TAU / 4)); o.rod.push(at(cyl(.055, .42, 20), 1.72, 0, 0, 0, 0, TAU / 4)); return o; };
    const web = []; { const s = new THREE.Shape(); s.moveTo(-.55, -1.25); s.lineTo(.62, -1.25); s.lineTo(.42, -1.78); s.lineTo(-.36, -1.78); s.closePath(); const h = new THREE.Path(); h.absarc(.03, -1.50, .13, 0, TAU, true); s.holes.push(h); web.push(slab(s, .12, .01)); }
    const A = Array.from({ length: 16 }, (_, i) => (i + .5) / 16 * TAU), hi = A.filter(a => Math.sin(a) > -.3), lo = A.filter(a => Math.sin(a) <= -.3), I = (g, m, L) => { const o = new THREE.InstancedMesh(g, m, L.length); o.frustumCulled = false; o.userData.L = L; this.root.add(o); return o; }; this.cl = [];
    const led = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.led = { material: led };
    for (const [L, tall] of [[hi, 1], [lo, 0]]) { const o = make(tall); this.cl.push(I(mg(o.cu), this.K.copper, L), I(mg(o.st), this.K.iron, L), I(mg([...o.br, ...o.rod]), this.K.bright, L), I(mg(o.wh), this.K.white, L), I(at(chip(.13, .035, .13, .006), ...o.tip.slice(0, 2), 0, 0, 0, o.tip[2]), led, L)); }
    const f = I(mg(web), this.K.iron, A), jk = I(mg([at(cyl(.12, .46, 24), 2.02, 0, 0, 0, 0, TAU / 4), at(cyl(.15, .07, 24), 1.82, 0, 0, 0, 0, TAU / 4), at(cyl(.15, .07, 24), 2.20, 0, 0, 0, 0, TAU / 4)]), this.K.steel, A);
    A.forEach((a, i) => { M4.makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(R, 0, 0)); f.setMatrixAt(i, M4); jk.setMatrixAt(i, M4); }); this.tight(0);
  }
  tight(k) { if (this.tk === k) return; this.tk = k; for (const o of this.cl) { o.userData.L.forEach((a, i) => o.setMatrixAt(i, M4.makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(R + .02, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(.075 * k)))); o.instanceMatrix.needsUpdate = true; } }
  // 磁靴：铁轭上绕两道铜，正面是白瓷，顶上一根黄把手给抓钳夹
  shoes() {
    const K = this.K, iron = [chip(.86, .60, .15, .02).translate(0, 0, -.06), chip(.60, .36, .24, .015).translate(0, 0, .06), chip(.64, .40, .05, .012).translate(0, 0, .19), at(chip(.92, .10, .20, .015), 0, .33, -.03), at(chip(.92, .10, .20, .015), 0, -.33, -.03)];
    const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -TAU / 4, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, TAU / 4); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, TAU / 4, TAU / 2); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, TAU / 2, TAU * .75); return s; }, loop = (w, h, r, t, d, z) => { const s = rr(w, h, r), q = rr(w - t * 2, h - t * 2, Math.max(.01, r - t)); s.holes.push(new THREE.Path(q.getPoints(5).reverse())); const g = new THREE.ExtrudeGeometry(s, { depth: d - .016, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, z); return g; };
    const cu = [0, 1, 2, 3].map(i => loop(.84 - (i & 1) * .025, .58 - (i & 1) * .025, .10, .12, .036, .025 + i * .042)), face = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) face.push(chip(.138, .166, .06, .012).translate((i - 1.5) * .146, (j - .5) * .174, .235));
    const am = [at(tube([[-.17, .36, .02], [-.17, .50, .03], [-.12, .56, .035], [.12, .56, .035], [.17, .50, .03], [.17, .36, .02]], .030, 40, 10), 0, 0, 0), at(chip(.035, .02, .14, .004), -.30, .39, -.02), at(chip(.035, .02, .14, .004), .30, .39, -.02)], br = [-.36, .36].map(x => at(bolt(.034, .035), x, .395, .02)); br.push(...[-.09, .09].map(x => at(bolt(.026, .03), x, .39, .04)));
    const lead = [-.2, .2].map(x => at(cyl(.05, .07, 14), x, .40, -.09));
    const G = [[mg(iron), K.iron], [mg(cu), K.wind], [mg(face), K.white], [mg(am), K.amber], [mg([...br]), K.bright], [mg(lead), K.lead]]; this.sh = [];
    for (let i = 0; i < N; i++) { const o = new THREE.Group(); for (const [g, m] of G) o.add(new THREE.Mesh(g, m)); o.userData = { off: 0, i }; const l = o.userData.lamp = new THREE.Mesh(this.lampG ||= at(chip(.13, .03, .05, .005), 0, .40, -.10), new THREE.MeshBasicMaterial()); o.add(l); const f = frame(i); o.userData.f = f; o.userData.cable = [0, 1].map(j => { const m = new THREE.Mesh(new THREE.BufferGeometry(), K.hose); m.frustumCulled = false; this.root.add(m); void j; return m; }); this.root.add(o); this.sh.push(o); this.slide(i, 0, 1); }
  }
  // 第 i 只滑开几成。滑开时整块歪着；软铜线跟着走
  slide(i, k, force) {
    const o = this.sh[i], d = o.userData, z = SIDE[i]; if (d.off === k && !force) return; d.off = k; const f = d.f, w = Math.sin(Math.min(1, k * 1.15) * Math.PI / 2); o.position.copy(f.o).addScaledVector(f.t, k * OFF * z).addScaledVector(f.n, -.03 - w * .05); o.position.y = w * .025;
    M4.makeBasis(f.t.clone().negate(), V(0, 1, 0), f.n); o.quaternion.setFromRotationMatrix(M4).multiply(Q.setFromEuler(E.set(-w * .07, w * .20 * z, w * .075 * z)));
    d.lamp.material.color.setRGB(...(k > .02 ? [2.6, .30, .10] : [.10, 1.0, 1.15])); o.updateMatrixWorld(true);
    d.cable.forEach((m, j) => { const s = j ? .36 : -.36, a = V(j ? -.2 : .2, .44, -.09).applyMatrix4(o.matrixWorld), b = f.o.clone().addScaledVector(f.t, s).addScaledVector(f.n, -.22); b.y = .92; const h = .34 - Math.min(.10, a.distanceTo(b) * .1); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, a.clone().add(V(0, h, 0)), b.clone().add(V(0, h, 0)), b), 20, .034, 8); });
  }
  grab(i, v = V()) { return v.set(0, .555, .035).applyMatrix4(this.sh[i].matrixWorld); } // 黄把手在哪
  frame(dt, s) { // s：sim
    this.wheel.rotation.y -= dt * (s.spin ?? 1.1 + 2.2 * s.power); this.tight(Math.round(s.tk * 200) / 200); const c = !s.live ? [.05, .06, .07] : s.heat > .68 ? [2.4, .35, .08] : s.tk > .5 ? [1.9, 1.35, .35] : [.10, .75, .9]; this.led.material.color.setRGB(...c);
  }
}

// 四足重型救援机甲。全部用代码搭：机身、救生舱、四条腿、八对液压缸、油管。
// 姿态只由四个脚印和机身位移算出来，腿的弯折、活塞伸缩都跟着实际距离走。
import { THREE, V, TAU, box, cyl, tube, at, mg, ext, lathe, mesh, grp, cvTex, clamp, lerp, sm } from '../kit.js';
import { LEG, SIDE, HIP, FOOT, BODY, ANKLE, THIGH, SHIN, PIN, VEIN, PORT, TANK, VALVE, RING, STRAP } from './layout.js';

const S = (...p) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const slab = (pts, d, b = .035, z = 0) => { const g = ext(S(...pts), d - 2 * b, b, 8); g.translate(0, 0, z - d / 2 + b); return g; };
const drum = (r, d, x = 0, y = 0, z = 0, n = 28) => at(cyl(r, d, n), x, y, z, TAU / 4);
const bolts = (r, n, z, s = .035, x = 0, y = 0) => Array.from({ length: n }, (_, i) => at(cyl(s, .05, 6), x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU), z, TAU / 4));

function decal(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = cvTex(c, 1, true); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, metalness: .1, polygonOffset: true, polygonOffsetFactor: -2 });
}
const scuff = (g, w, h, n) => { g.globalCompositeOperation = 'destination-out'; let q = 9; const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { g.globalAlpha = .25 + R() * .6; g.beginPath(); g.ellipse(R() * w, R() * h, 1 + R() * 7, 1 + R() * 2.4, R() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
const stripes = () => decal(512, 64, (g, w, h) => { g.fillStyle = '#17191a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2b21d'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } scuff(g, w, h, 90); });
const text = (s, col = '#1b1d1d', n = 150) => decal(512, 192, (g, w, h) => { g.fillStyle = col; g.font = '900 ' + n + 'px "Arial Narrow","Noto Sans SC","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2 + 8, w - 20); scuff(g, w, h, 120); });

// 重机漆：大面干净，边角和下摆有细碎的掉漆和油泥
function coat() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); let q = 77; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const x = R() * n, y = R() * n, r = 20 + R() * 50, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(84,62,42,.34)'); d.addColorStop(1, 'rgba(120,98,70,0)'); g.fillStyle = d; for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) { g.setTransform(1, 0, 0, 1, a, b); g.fillRect(x - r, y - r, 2 * r, 2 * r); } } g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 170; i++) { g.fillStyle = R() < .6 ? 'rgba(66,52,42,.75)' : 'rgba(170,160,150,.7)'; g.beginPath(); g.ellipse(R() * n, R() * n, .5 + R() * 2.2, .4 + R() * 1.1, R() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(70,56,46,.4)'; for (let i = 0; i < 34; i++) { g.lineWidth = .5 + R(); const x = R() * n, y = R() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 26, y + (R() - .3) * 20); g.stroke(); }
  return cvTex(c, 1, true);
}
export function paints(M) { const map = coat();
  const c = (m, color, o = {}) => { const q = m.clone(); q.color.set(color); Object.assign(q, o); return q; };
  const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  return {
    skin: c(M.enamel, 0xd98c12, { roughness: .56, metalness: .22, map }), pod: c(M.enamel, 0xc9c4b4, { roughness: .58, metalness: .08, map }), orange: c(M.enamel, 0xb93c10, { roughness: .56, map }),
    dark: c(M.dark, 0x4a5152), frame: c(M.cast, 0x5c6463), steel: M.steel, rod: c(M.bright, 0xf2f5f6), rubber: M.rubber, black: M.black,
    lamp: glow(4.2, 3.5, 2.2), window: new THREE.MeshBasicMaterial({ color: 0xffc56a, toneMapped: false }), amber: glow(3.2, 1.15, .1), red: glow(3.4, .22, .06), teal: glow(.25, 1.7, 1.75), glass: new THREE.MeshPhysicalMaterial({ color: 0x1a2a2e, roughness: .08, metalness: .3, envMapIntensity: 2.6 }),
  };
}

const X = V(), Y = V(), Z = V(), MX = new THREE.Matrix4(), UP = V(0, 1, 0);
// 让物体的 +y 指向 dir，+z 尽量朝 face
function aimY(o, p, dir, face) { Y.copy(dir).normalize(); X.crossVectors(Y, face).normalize(); Z.crossVectors(X, Y); o.position.copy(p); o.quaternion.setFromRotationMatrix(MX.makeBasis(X, Y, Z)); }

export class Mech {
  constructor(M) {
    this.root = grp(); const P = this.P = paints(M); this.body = grp(); this.root.add(this.body);
    this.hull(P); this.legs = {}; for (const k of LEG) this.legs[k] = this.leg(k, P); this.rams = []; this.plumb(P); this.pins(P);
    this.pose({ shift: 0, lift: 0, feet: null });
  }
  put(o, list, m, cast = true) { const q = mesh(mg(list), m, cast); o.add(q); return q; }

  hull(P) {
    const B = this.body, side = z => [
      slab([[-2.02, 2.40], [-1.72, 2.12], [1.30, 2.12], [1.86, 2.36], [2.06, 2.74], [1.58, 3.12], [-1.82, 3.12], [-2.10, 2.86]], .16, .04, z)];
    // 主梁、侧甲、上甲板
    this.put(B, [box(3.7, .62, 1.36, .05).translate(0, 2.52, 0), box(3.1, .22, 1.74, .04).translate(-.1, 2.18, 0), ...[-1, 1].flatMap(s => [drum(.46, .34, HIP[0], BODY, s * .84), drum(.46, .34, -HIP[0], BODY, s * .84)]), box(3.3, .12, 1.9, .03).translate(-.14, 3.12, 0)], P.frame);
    this.put(B, [...side(.86), ...side(-.86), slab([[1.30, 3.12], [2.12, 2.76], [2.34, 2.98], [2.28, 3.52], [1.86, 3.86], [1.16, 3.86], [1.04, 3.46], [1.04, 3.12]], 1.36, .05), box(.62, .52, 1.5, .06).translate(-1.86, 3.36, 0)], P.skin);
    // 侧甲上的检修板、螺栓、把手
    this.put(B, [-1, 1].flatMap(s => [box(.92, .40, .05, .02).translate(-.42, 2.72, s * .955), box(.62, .34, .05, .02).translate(.56, 2.78, s * .955), ...[[-.82, 2.86], [-.02, 2.86], [-.82, 2.58], [-.02, 2.58], [.30, 2.90], [.82, 2.90], [.30, 2.66], [.82, 2.66]].map(([x, y]) => at(cyl(.024, .04, 6), x, y, s * .985, TAU / 4)), at(new THREE.TorusGeometry(.10, .016, 6, 14, TAU / 2), .56, 2.80, s * .985)]), P.dark);
    // 驾驶室：前窗、侧窗、护栏
    this.put(B, [slab([[1.52, 3.24], [2.16, 3.02], [2.235, 3.46], [1.86, 3.74], [1.36, 3.74]], 1.42, .02)], P.glass);
    this.put(B, [slab([[1.60, 3.30], [2.10, 3.10], [2.14, 3.34], [1.66, 3.52]], 1.435, .01)], P.amber).material = Object.assign(P.window.clone(), {}); B.children.at(-1).material.color.setRGB(.62, .30, .07);
    this.put(B, [...[-.52, 0, .52].map(z => tube([[2.36, 2.78, z], [2.45, 3.2, z], [2.32, 3.62, z], [1.96, 3.93, z]], .028, 14, 6)), ...[2.98, 3.44].map(y => at(cyl(.024, 1.2, 8), y < 3.2 ? 2.42 : 2.41, y, 0, TAU / 4)), box(.32, .34, 1.62, .05).translate(2.12, 2.50, 0), ...[-.7, .7].map(z => tube([[1.26, 3.88, z], [1.3, 4.08, z], [1.88, 4.08, z], [1.92, 3.86, z]], .024, 12, 6))], P.dark);
    this.put(B, [-.52, -.18, .18, .52].map(z => at(cyl(.095, .05, 20), 2.30, 2.52, z, 0, 0, TAU / 4)), P.lamp, false);
    this.put(B, [-.46, -.15, .15, .46].map(z => at(cyl(.075, .05, 18), 1.93, 4.08, z, 0, 0, TAU / 4)), P.lamp, false);
    // 救生舱：八边截面的承压舱，外面一圈护架，侧面有带亮窗的舱门、门把和踏梯
    const pod = this.pod = grp(); pod.position.set(-.42, 3.90, 0); B.add(pod); const sec = (w, h, c, y = 0) => [[-w, y - h + c], [-w + c, y - h], [w - c, y - h], [w, y - h + c], [w, y + h - c * 1.5], [w - c * 1.5, y + h], [-w + c * 1.5, y + h], [-w, y + h - c * 1.5]], run = (pts, x0, x1, b = .03) => { const g = ext(S(...pts), x1 - x0 - 2 * b, b, 4); g.rotateY(TAU / 4); g.translate(x0 + b, 0, 0); return g; };
    this.put(pod, [run(sec(.70, .62, .24), -1.18, 1.18), run(sec(.56, .50, .22), -1.34, 1.34, .06)], P.pod);
    this.put(pod, [run(sec(.722, .20, .17, -.42), -1.13, 1.13), ...[-1.06, 1.06].map(x => run(sec(.74, .655, .26), x - .05, x + .05, .015))], P.orange);
    this.put(pod, [-.80, .80].flatMap(x => [box(.24, .20, 1.36, .03).translate(x, -.72, 0), ...[-1, 1].map(s => box(.12, .30, .10, .02).translate(x, -.60, s * .74))]).concat([-1, 1].flatMap(s => [...[-1.22, -.40, .40, 1.22].map(x => tube([[x, -.70, s * .80], [x, .30, s * .86], [x, .72, s * .52], [x, .80, 0]], .030, 18, 7)), ...[.30, -.16].map(y => at(cyl(.024, 2.46, 7), 0, y, s * (y > 0 ? .86 : .832), 0, 0, TAU / 4)), at(cyl(.024, 2.46, 7), 0, .72, s * .52, 0, 0, TAU / 4), ...[0, 1, 2].map(i => box(.30, .025, .10, .008).translate(0, -.56 - i * .16, s * .80)), ...[-.15, .15].map(x => at(cyl(.014, .52, 6), x, -.74, s * .84))])), P.dark);
    const pane = [], rim = []; for (const s of [-1, 1]) { for (const x of [-.86, -.60, .60, .86]) { pane.push(box(.23, .27, .04, .02).translate(x, .13, s * .742)); rim.push(box(.30, .34, .04, .02).translate(x, .13, s * .734)); } pane.push(box(.24, .24, .04, .02).translate(0, .16, s * .768)); rim.push(box(.31, .31, .05, .02).translate(0, .16, s * .756)); }
    this.windows = this.put(pod, pane, P.window, false); this.put(pod, rim, P.black); this.put(pod, [-1, 1].flatMap(s => [box(.46, .98, .05, .03).translate(0, -.04, s * .725)]), P.orange); this.put(pod, [-1, 1].flatMap(s => [box(.39, .90, .06, .025).translate(0, -.04, s * .732)]), P.pod); this.put(pod, [-1, 1].flatMap(s => [at(new THREE.TorusGeometry(.065, .014, 7, 18), 0, -.16, s * .775), at(cyl(.012, .13, 6), 0, -.16, s * .775, 0, 0, TAU / 4), ...[-.30, .24].map(y => box(.05, .10, .05, .01).translate(-.20, y, s * .755))]), P.steel);
    for (const s of [-1, 1]) for (const [t, x, w] of [['RESCUE', -.70, .50], ['12人舱', .70, .46]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .375), text(t, '#f6efe0', 118)); q.position.set(s * x, -.40, s * .757); q.rotation.y = s < 0 ? TAU / 2 : 0; pod.add(q); }
    // 门两边各六盏座位灯。危桥上和上岸后可以数到同一排人。
    const lights = [];
    for (const face of [-1, 1]) for (const side of [-1, 1]) {
      lights.push(...Array.from({length: 6}, (_, i) => box(.071, .055, .021, .01)
        .translate((.49 + i * .098) * side, -.134, .768 * face)));
    }
    this.put(pod, lights, new THREE.MeshBasicMaterial({color: new THREE.Color(.30, 2.15, 1.02)}), false);
    // 机尾：动力箱、散热栅、排气管、警灯、绞盘
    this.put(B, [...Array.from({ length: 7 }, (_, i) => box(.03, .34, 1.1, .01).translate(-2.19, 3.36, 0).translate(0, 0, 0)), ...Array.from({ length: 6 }, (_, i) => box(.05, .30, .06, .01).translate(-2.18, 3.36, -.45 + i * .18)), ...[-.56, .56].flatMap(z => [at(cyl(.10, .92, 18), -1.84, 3.98, z), at(cyl(.125, .34, 18), -1.84, 3.92, z)]), box(.5, .26, .9, .05).translate(-1.5, 2.08, 0), drum(.20, .82, 2.16, 2.22, 0), ...[-.44, .44].map(z => box(.44, .34, .06, .02).translate(2.12, 2.26, z))], P.dark);
    this.put(B, [at(cyl(.09, .09, 16), 1.30, 4.02, 0)], P.dark); this.beacon = this.put(B, [at(cyl(.075, .13, 16), 1.30, 4.12, 0)], P.amber, false);
    this.put(B, [drum(.13, .05, PORT[0], PORT[1], PORT[2] - .02, 18)], P.orange); this.put(B, [drum(.07, .09, PORT[0], PORT[1], PORT[2], 14)], P.steel);
    this.hose = this.put(B, [tube([[-1.2, 3.16, .98], [-1.42, 3.30, 1.0], [-1.72, 3.30, .98], [-1.96, 3.12, .92]], .045, 24, 8), ...[-1.3, -1.86].map(x => drum(.075, .12, x, 3.23, .97, 14))], P.rubber.clone());
    // 管线
    this.put(B, [-1, 1].flatMap(s => [tube([[-1.3, 2.20, s * .92], [-.6, 2.06, s * .98], [.4, 2.08, s * .98], [1.2, 2.22, s * .92]], .034, 24, 7), tube([[-1.25, 2.28, s * .92], [-.5, 2.17, s * 1.0], [.4, 2.17, s * 1.0], [1.15, 2.30, s * .92]], .028, 24, 7)]), P.rubber);
    // 涂装
    const st = stripes(), num = text('06'), tag = text('重装救援', '#1b1d1d', 104); for (const s of [-1, 1]) { const f = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, s * z); o.rotation.y = s < 0 ? TAU / 2 : 0; o.receiveShadow = true; B.add(o); }; f(new THREE.PlaneGeometry(2.7, .13), st, -.2, 2.215, .947); f(new THREE.PlaneGeometry(.56, .30), num, 1.24, 2.62, .947); f(new THREE.PlaneGeometry(.86, .26), tag, -.66, 3.0, .947); }
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.58, .17), st); bar.position.set(2.289, 2.38, 0); bar.rotation.y = TAU / 4; B.add(bar);
  }

  leg(k, P) {
    const [sx, sz] = SIDE[k], L = { k, sx, sz, hip: V(sx * HIP[0], BODY, sz * HIP[1]), thigh: grp(), shin: grp(), foot: grp(), knee: V(), ank: V(), load: .25 }; this.root.add(L.thigh, L.shin, L.foot);
    // 大腿：两片厚甲夹着主缸，外侧黄甲，关节是大转盘
    const T = L.thigh, H = THIGH; this.put(T, [box(.40, H - .3, .44, .05).translate(0, H / 2, 0), drum(.40, .60, 0, 0, 0, 32), drum(.33, .74, 0, H, 0, 32), ...bolts(.30, 10, .325), ...bolts(.30, 10, -.325), ...bolts(.23, 8, .385, .03, 0, H), ...bolts(.23, 8, -.385, .03, 0, H)], P.frame);
    const out = s => slab([[-.30, .34], [.30, .34], [.36, .66], [.27, H - .36], [.05, H - .22], [-.22, H - .36], [-.35, .70]], .13, .035, s * .335);
    this.put(T, [out(1), out(-1)], P.skin); this.put(T, [-1, 1].flatMap(s => [drum(.17, .06, 0, 0, s * .32, 20), drum(.14, .06, 0, H, s * .39, 20), ...[[-.22, .48], [.22, .48], [-.17, H - .46], [.17, H - .46]].map(([x, y]) => at(cyl(.03, .05, 6), x, y, s * .41, TAU / 4))]), P.steel);
    // 小腿：上粗下细，前有护板，踝部套筒
    const N = L.shin, W = SHIN; this.put(N, [box(.34, W - .34, .36, .05).translate(0, W / 2 - .02, 0), drum(.30, .52, 0, 0, 0, 30), at(cyl(.17, .5, 24), 0, W - .22, 0), at(cyl(.21, .10, 24), 0, W - .44, 0), drum(.16, .46, 0, W, 0, 22)], P.frame);
    const J = L.slide = grp(); N.add(J); this.put(J, [slab([[-.27, .30], [.27, .30], [.31, .54], [.20, W - .74], [-.20, W - .74], [-.31, .54]], .54, .05)], P.skin); this.put(J, [box(.50, .10, .62, .02).translate(0, W - .72, 0)], P.dark);
    this.put(N, [-1, 1].flatMap(s => [at(cyl(.052, .62, 16), -.15, W - .46, s * .25), at(cyl(.052, .62, 16), .15, W - .46, s * .25)]), P.rod); this.put(N, [-1, 1].flatMap(s => [-.15, .15].map(x => at(cyl(.08, .12, 14), x, W - .17, s * .25))), P.dark);
    this.put(J, [slab([[-.13, .50], [.13, .50], [.10, W - .86], [-.10, W - .86]], .58, .02)], P.dark); this.put(N, [ ...bolts(.20, 8, .27, .026), ...bolts(.20, 8, -.27, .026)], P.dark);
    // 脚：踝叉、厚圆盘、四只抓趾，趾尖是磨亮的钢
    const F = L.foot, toe = a => { const g = slab([[.30, .02], [.66, .02], [.74, .09], [.62, .20], [.30, .27]], .30, .03); g.rotateY(a); return g; }; this.put(F, [-1, 1].map(s => slab([[-.20, .20], [.20, .20], [.13, ANKLE + .10], [-.13, ANKLE + .10]], .09, .02, s * .27)).concat([at(cyl(.40, .16, 36, .34), 0, .19, 0), at(cyl(.47, .10, 36), 0, .06, 0)]), P.dark);
    this.put(F, [0, 1, 2, 3].map(i => toe(i * TAU / 4 + TAU / 8)), P.skin); this.put(F, [0, 1, 2, 3].map(i => { const g = box(.10, .13, .27, .02).translate(.72, .075, 0); g.rotateY(i * TAU / 4 + TAU / 8); return g; }), P.steel);
    // 承重灯：贴在脚踝上，绿、橙、红
    L.lamp = new THREE.MeshBasicMaterial({ color: 0x20c090, toneMapped: false }); for (const s of [-1, 1]) { const o = new THREE.Mesh(box(.28, .075, .03, .01), L.lamp); o.position.set(0, .30, s * .33); F.add(o); } const ring = new THREE.Mesh(new THREE.TorusGeometry(.475, .018, 6, 48), L.lamp); ring.rotation.x = TAU / 4; ring.position.y = .125; F.add(ring);
    return L;
  }

  // 液压缸：a 在哪个骨节的哪一点，b 在哪个骨节的哪一点。缸筒长 l，活塞杆露出多少由两点距离决定
  ram(L, a, pa, b, pb, l, r) {
    const P = this.P, up = grp(), dn = grp(); this.root.add(up, dn); this.put(up, [at(cyl(r, l, 20), 0, l / 2 + .06, 0), at(cyl(r * 1.18, .07, 20), 0, l + .04, 0), at(cyl(r * 1.12, .06, 20), 0, .12, 0), drum(r * .92, r * 2.3, 0, 0, 0, 16)], P.dark); this.put(dn, [at(cyl(r * .56, l + .12, 18), 0, l / 2 + .06, 0), drum(r * .84, r * 2.2, 0, 0, 0, 16)], P.rod);
    const c = mesh(at(cyl(r * 1.05, .10, 20), 0, l * .62, 0), P.skin); up.add(c); this.rams.push({ L, a, b, pa: V(...pa), pb: V(...pb), up, dn });
  }
  plumb(P) {
    for (const k of LEG) { const L = this.legs[k], s = L.sz, f = L.sx; for (const z of [-.13, .13]) this.ram(L, 'body', [f * (HIP[0] - .62), 2.24, s * (HIP[1] - .02) + z], 'thigh', [0, .92, z], .62, .075); for (const e of [1, -1]) this.ram(L, 'thigh', [-f * .34, .42, s * e * .30], 'shin', [-f * .36, .66, s * e * .30], .74, .088);
      L.pipe = new THREE.Mesh(new THREE.BufferGeometry(), P.rubber); L.pipe.castShadow = true; L.pipe.frustumCulled = false; this.root.add(L.pipe); }
  }
  // 三只锁销和渡鸦的限重锁。销子拔出来以后，孔里是空的黑洞
  pins(P) {
    this.pin = {}; const red = new THREE.MeshStandardMaterial({ color: 0xb01f14, metalness: .5, roughness: .4, emissive: 0x300300 });
    for (const k in PIN) { const [seg, p, own = 'rf'] = PIN[k], o = grp(), m = red.clone(), q = mesh(mg([drum(.105, .30, 0, 0, -.06, 20), drum(.155, .07, 0, 0, .09, 6), at(new THREE.TorusGeometry(.11, .026, 8, 22), 0, 0, .19)]), m); o.add(q); const hub = grp(); hub.position.set(...p); hub.add(mesh(mg([drum(.20, .07, 0, 0, -.03, 26), ...bolts(.163, 6, .015, .02)]), P.steel), mesh(drum(.118, .02, 0, 0, .012, 22), P.black, false), o); this.legs[own][seg].add(hub); this.pin[k] = { hub, o, m, out: false }; o.visible = false; hub.visible = false; }
    const box0 = this.box = grp(); box0.add(mesh(mg([box(.34, .24, .12, .03), box(.42, .06, .06, .01), at(cyl(.012, .26, 6), .12, .22, 0)]), new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: .7, roughness: .34 })), new THREE.Mesh(box(.05, .05, .02, .008).translate(-.09, .05, .065), P.red)); const crow = new THREE.Mesh(new THREE.PlaneGeometry(.17, .13), decal(128, 96, (g, w, h) => { g.fillStyle = '#e8d9b0'; g.beginPath(); [[14, 50], [40, 34], [58, 40], [92, 18], [84, 44], [112, 52], [82, 60], [66, 78], [58, 62], [36, 62]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill(); })); crow.position.set(.05, -.02, .064); box0.add(crow); box0.visible = false; this.legs.rf.thigh.add(box0); box0.position.set(0, .86, .47);
    this.crack = grp(); this.legs.rr.thigh.add(this.crack);
    this.extra(P);
  }

  // 卸腿要拆的油管接头和螺栓圈，救生舱近侧的两条扣带
  extra(P) {
    const T = this.legs.rr.thigh, v = this.valve = grp(); v.position.set(...VALVE); v.add(mesh(mg([drum(.085, .10, 0, 0, 0, 6), drum(.055, .16, 0, 0, .02, 16)]), P.orange), mesh(mg([tube([[0, 0, .06], [-.16, -.10, .10], [-.24, -.34, .02]], .034, 14, 7)]), P.rubber)); T.add(v);
    const r = this.ring = grp(); r.position.set(...RING); r.add(mesh(mg([drum(.27, .05, 0, 0, 0, 32), ...bolts(.20, 6, .05, .042)]), P.steel), mesh(drum(.10, .09, 0, 0, .02, 6), P.dark)); T.add(r); v.visible = r.visible = false;
    const web = P.orange.clone(); web.color.set(0xd8541a); this.straps = STRAP.map(([x, y, z]) => { const anchor = V(x, y, z), eye = mesh(mg([at(new THREE.TorusGeometry(.085, .024, 8, 20), 0, 0, 0), box(.20, .07, .10, .01).translate(0, -.10, 0)]), P.steel), band = mesh(box(.13, 1, .028, .006).translate(0, .5, 0), web), reel = grp(); reel.add(mesh(mg([box(.26, .20, .10, .02), drum(.075, .16, 0, 0, .03, 20)]), P.dark), mesh(mg([drum(.05, .05, 0, 0, .13, 6), box(.24, .035, .03, .006).translate(0, 0, .12)]), P.steel)); eye.position.copy(anchor); this.body.add(eye, band, reel); return { anchor, eye, band, reel, top: V(x + .42, .34, .80), end: V(), slack: 0 }; });
    this.podHome = this.pod.position.clone(); this.shedT = -1; this.strapsOn(false);
  }
  strapsOn(on) { this.straps.forEach(s => { s.eye.visible = s.band.visible = s.reel.visible = on; }); }
  // pod 滑出多少格（往近侧为正）；t 每条带子收了多少，0 是断开垂着
  cargo(pod, t, now) {
    const o = this.pod; o.position.set(this.podHome.x, this.podHome.y - pod * .045, this.podHome.z + pod * .21); o.rotation.x = pod * .085; o.updateMatrix(); o.updateMatrixWorld();
    this.straps.forEach((s, i) => { const a = s.top.clone().applyMatrix4(o.matrix), k = clamp(t[i] * 4), hang = V(a.x - .08 + Math.sin(now * 3 + i) * .05, a.y - .62, a.z + .12); s.end.copy(hang).lerp(s.anchor, k); if (s.jaw) s.end.copy(s.jaw); const d = s.end.clone().sub(a), L = d.length(); aimY(s.band, a, d, V(0, 0, 1)); s.band.scale.set(1, L, 1); s.reel.position.copy(s.end); s.reel.rotation.z = s.jaw || k < 1 ? .3 : 0; });
  }
  // 右后腿整条掉下去
  dropLeg() { this.shedT = 0; } wholeLeg() { this.shedT = -1; const L = this.legs.rr; for (const o of [L.thigh, L.shin, L.foot, L.pipe]) o.visible = true; this.rams.forEach(r => { if (r.L === L) r.up.visible = r.dn.visible = true; }); }
  fallLeg(dt) { if (this.shedT < 0) return; this.shedT += dt; const L = this.legs.rr, t = this.shedT, y = -5 * t * t, S = [L.thigh, L.shin, L.foot]; this.rams.forEach(r => { if (r.L === L) S.push(r.up, r.dn); }); for (const o of S) { o.position.y += y; o.position.x -= t * .5; o.position.z += t * 1.6; o.rotation.z += t * .7; if (t > 2.2) o.visible = false; } L.pipe.visible = false; }

  // p: 机身位移 {x,y,z,roll,pitch}  feet: 四只脚的 {x,y,z,tilt}
  pose(p) {
    const B = this.body, q = p.body || {}; B.position.set(q.x || 0, q.y || 0, q.z || 0); B.rotation.set(q.roll || 0, 0, q.pitch || 0); B.updateMatrix(); B.updateMatrixWorld();
    for (const k of LEG) {
      const L = this.legs[k], f = p.feet?.[k] || { x: L.sx * FOOT[0], y: 0, z: L.sz * FOOT[1] }, hip = L.at = L.hip.clone().applyMatrix4(B.matrix), ank = L.ank.set(f.x, f.y + ANKLE, f.z), d = ank.clone().sub(hip); let D = d.length(); const max = THIGH + SHIN - .03; if (D > max) { D = max; }
      const u = d.normalize(), a = (THIGH ** 2 - SHIN ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, THIGH ** 2 - a * a)), pole = V(L.sx, .52, L.sz * .16); pole.addScaledVector(u, -pole.dot(u)).normalize(); L.knee.copy(hip).addScaledVector(u, a).addScaledVector(pole, h);
      const face = V(-L.sx * 0, .0, 1); aimY(L.thigh, hip, L.knee.clone().sub(hip), face); aimY(L.shin, L.knee, ank.clone().sub(L.knee), face); L.foot.position.set(f.x, f.y, f.z); L.foot.rotation.set(0, 0, f.tilt || 0);
      L.press = lerp(L.press ?? 0, p.press?.[k] ?? .5, p.soft ?? 1); L.slide.position.y = -.05 + L.press * .27; L.thigh.updateMatrixWorld(); L.shin.updateMatrixWorld(); L.foot.updateMatrixWorld();
    }
    const A = V(), C = V(), seg = (r, k) => k === 'body' ? this.body : r.L[k]; for (const r of this.rams) { A.copy(r.pa).applyMatrix4(seg(r, r.a).matrixWorld); C.copy(r.pb).applyMatrix4(seg(r, r.b).matrixWorld); const d = C.clone().sub(A); aimY(r.up, A, d, V(0, 0, 1)); aimY(r.dn, C, d.negate(), V(0, 0, 1)); }
  }
  // 油管走形开销大，姿态变了一截才重算
  pipes(force) {
    for (const k of LEG) { const L = this.legs[k], key = L.knee.x + L.knee.y * 7 + L.at.x * 3; if (!force && Math.abs(key - (L.key ?? 99)) < .03) continue; L.key = key; const z = L.sz, a = V(L.sx * (HIP[0] - .42), 2.44, z * (HIP[1] - .10)).applyMatrix4(this.body.matrixWorld), b = V(-L.sx * .22, .30, z * .36).applyMatrix4(L.thigh.matrixWorld), c = V(-L.sx * .24, THIGH - .30, z * .36).applyMatrix4(L.thigh.matrixWorld), d = V(-L.sx * .36, .22, z * .30).applyMatrix4(L.shin.matrixWorld), e = V(-L.sx * .20, .95, z * .31).applyMatrix4(L.shin.matrixWorld); L.pipe.geometry.dispose(); L.pipe.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, c, d, e]), 30, .036, 7); }
  }
  world(k, v) { return V(...v).applyMatrix4(k.matrixWorld); }
  // 承重灯和受力发热。v 0 是悬空，1 是到顶
  tint(k, v, now) { const c = this.legs[k].lamp.color, b = v > .82 ? 1 + .9 * Math.sin(now * 13) ** 2 : 1.3; if (v < .06) c.setRGB(.05, .26, .36); else if (v < .60) c.setRGB(.05, .55, .24); else if (v < .84) c.setRGB(1.0 * b, .36 * b, .015); else c.setRGB(1.5 * b, .05 * b, .01); }
}

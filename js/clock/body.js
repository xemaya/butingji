// 钟架、差动轮和擒纵机构。齿形、刻度、舷窗和材质都在本机生成。
import { THREE as T, TAU, V, box, cyl, at, mg, mesh, grp, lathe, hole, ext, gearPts, tube, clamp, cvTex } from '../kit.js';
import { L } from './layout.js';
import { Seams } from '../chain.js';
import { shell, inner, plate } from '../xray.js';
import { makeRing, CROW } from '../ring.js';
import { flashAt } from './passage.js';

const { cos, sin, PI } = Math;
const gold = 0xffca74,
  black = 0x0b1720;
const circle = (r, h, z = 0, n = 56) => at(cyl(r, h, n), 0, 0, z, PI / 2);
const boxG = (x, y, z) => new T.BoxGeometry(x, y, z);
const bezel = (r, w, h, z = 0, n = 72) => {
  const l = r - w,
    f = Math.min(0.016, w * 0.25, h * 0.25);
  return at(
    lathe(
      [
        [l, 0],
        [r, 0],
        [r, h - f],
        [r - f, h],
        [l + f, h],
        [l, h - f],
        [l, 0],
      ],
      n
    ),
    0,
    0,
    z,
    PI / 2
  );
};
function tor(r, w, z, n = 72) {
  return at(new T.TorusGeometry(r, w, 6, n), 0, 0, z);
}
function radial(n, r, z, fn, off = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (TAU * i) / n + off;
    return at(fn(i), r * cos(a), r * sin(a), z, 0, 0, a);
  });
}
function gear(r, teeth, depth, spokes, center = 0.22) {
  const s = new T.Shape(gearPts(r, teeth, (r * 1.25) / teeth));
  hole(s, 0, 0, r * 0.83);
  return mg([
    ext(s, depth, 0, 20),
    ...radial(spokes, 0.45 * r, depth / 2, () => boxG(0.84 * r, r * 0.105, depth)),
    circle(r * center, depth * 1.2, depth / 2, 24),
    tor(0.804 * r, r * 0.02, depth, 40),
  ]);
}

function painting(sz, fill) {
  const c = document.createElement('canvas');
  c.width = c.height = sz;
  const p = c.getContext('2d');
  p.scale(sz / 1024, sz / 1024);
  fill(p);
  return cvTex(c, 1, true);
}
// 同一枚鸦印和泊位号出现在假浮标的封铅与机芯内的干扰箍上。
const BERTH='17';
function sealFace() {
  const map = painting(256, g => {
    const ink = g.createLinearGradient(40,0,960,1024);
    ink.addColorStop(0,'#819ea8'); ink.addColorStop(.46,'#edf2df'); ink.addColorStop(1,'#8399a0');
    g.fillStyle=ink; g.fillRect(0,0,1024,1024);
    g.strokeStyle='#32424c'; g.lineWidth=14;
    g.beginPath(); g.arc(512,512,478,0,TAU); g.stroke();
    g.fillStyle='#172c38';
    g.save(); g.translate(274,109); g.scale(3.94,3.94); g.fill(new Path2D(CROW)); g.restore();
    g.textAlign='center'; g.textBaseline='middle'; g.font='900 412px Georgia,serif';
    g.fillText(BERTH,512,703);
  });
  return new T.MeshStandardMaterial({map, metalness:.36, roughness:.54});
}
function dialMap(small) {
  return painting(small ? 512 : 1024, c => {
    c.translate(512, 512);
    const grad = c.createRadialGradient(0, 0, 290, 0, 0, 512);
    grad.addColorStop(0, '#8d6546');
    grad.addColorStop(0.52, '#f0e7ce');
    grad.addColorStop(0.9, '#ddd1ae');
    grad.addColorStop(1, '#8a714c');
    c.fillStyle = grad;
    c.fillRect(-512, -512, 1024, 1024);
    const ring = (r, w) => {
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    };
    c.strokeStyle = '#3b3125';
    ring(489, 4);
    ring(386, 3);
    ring(375, 2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const a = (i * TAU) / 60,
        hour = !(i % 5);
      c.fillStyle = hour && !(i % 15) ? '#913813' : '#1b2429';
      c.save();
      c.rotate(a);
      c.fillRect(hour ? -5 : -3, -478, hour ? 10 : 6, hour ? 24 : 15);
      c.restore();
      if (!hour) continue;
      c.font = small ? 'bold 55px Georgia, serif' : 'bold 61px Georgia, serif';
      const v = small ? i : i / 5 || 12;
      c.fillText(String(v), 418 * sin(a), -418 * cos(a) + 2);
    }
  });
}
function dialSurface(r, inner) {
  const g = new T.RingGeometry(inner, r, 112),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2 / r + 0.5, p.getY(i) / 2 / r + 0.5);
  return g;
}
function seaMap() {
  return painting(512, c => {
    const sky = c.createLinearGradient(0, 0, 0, 1024);
    for (const [t, col] of [
      [0, '#031120'],
      [0.35, '#154161'],
      [0.53, '#7ab1ba'],
      [0.6, '#d9c0a0'],
      [0.605, '#42657b'],
      [0.7, '#1c3945'],
      [1, '#08121b'],
    ])
      sky.addColorStop(t, col);
    c.fillStyle = sky;
    c.fillRect(0, 0, 1024, 1024);
    let seed = 22;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 128; i++) {
      c.fillStyle = 'rgba(20,50,69,' + (0.02 + rand() * 0.1) + ')';
      c.beginPath();
      c.ellipse(rand() * 1024, 180 + rand() * 340, 50 + rand() * 180, 4 + rand() * 24, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#0b2433';
    c.beginPath();
    c.moveTo(0, 620);
    for (let i = 0; i <= 72; i++)
      c.lineTo((i * 1024) / 72, 610 - Math.max(0, Math.sin(i * 0.14) * 80 + Math.sin(i * 0.41) * 40 + (rand() - 0.5) * 28));
    c.lineTo(1024, 660);
    c.lineTo(0, 660);
    c.fill();
    for (let i = 0; i < 680; i++) {
      c.fillStyle = 'rgba(175,220,222,' + rand() * 0.35 + ')';
      c.fillRect(rand() * 1024, 635 + rand() * 390, rand() * 34, rand() * 5);
    }
    for (const [x, y] of [
      [210, 575],
      [208, 607],
      [875, 612],
    ]) {
      c.fillStyle = '#ea7854';
      c.fillRect(x, y, 4, 12);
    }
  });
}
function navigationBackdrop(root, M) {
  const add = (geo, m) => {
    const obj = mesh(geo, m, false);
    root.add(obj);
    return obj;
  };
  const m = new T.MeshBasicMaterial({ map: seaMap(), toneMapped: false });
  m.map.repeat.x = 3.2;
  const sea = add(at(new T.PlaneGeometry(82, 19), 0, 4.7, -9), m);
  const navy = M.enamel.clone();
  navy.color.set(0x123747);
  navy.roughness = 0.83;
  navy.metalness = 0.48;
  const polys = [at(boxG(78, 12, 0.18), 0, -4.63, -2.1), at(boxG(78, 7, 0.18), 0, 7.05, -2.1)];
  for (let i = -2; i <= 2; i++) polys.push(at(boxG(0.19, 4, 0.23), i * 5.9, 2.25, -2.1, 0, 0, 0.17));
  // 长焦分层时极斜视线会落到舱室另一端，沿原窗框补远侧壁。
  sea.userData.wall = navy;
  add(mg(polys), navy);
  add(
    mg([at(boxG(78, 0.04, 0.16), 0, 1.34, -1.9), at(boxG(78, 0.12, 0.14), 0, 1.24, -1.9), at(boxG(78, 0.1, 0.08), 0, 3.55, -1.9)]),
    M.dark
  );
  const wood = M.wood.clone();
  wood.color.set(0x5f311e);
  wood.metalness = 0.22;
  wood.roughness = 0.91;
  wood.bumpScale = 0.018;
  wood.bumpMap = M.black.bumpMap;
  const shell = mg([
    at(box(7.35, 3.67, 0.38, 0.14), 0, 0, -0.61),
    ...[-1, 1].flatMap(i => [at(box(7.26, 0.23, 0.74, 0.07), 0, 1.77 * i, -0.3), at(box(0.24, 3.4, 0.75, 0.07), 3.57 * i, 0, -0.28)]),
  ]);
  add(shell, wood);
  // 侧悬臂插入仪表台；下面两条滑轨承受木箱重量。背板既是底座，也把窗框遮回内衬里。
  add(
    mg([
      at(box(8.3, 4.32, 0.54, 0.12), 0, -0.17, -1.18),
      ...[-1, 1].flatMap(i => [
        at(box(0.34, 3.6, 0.62, 0.065), i * 2.88, -0.13, -0.78),
        at(box(1.06, 0.28, 0.67, 0.08), i * 2.88, -1.91, -0.43),
        at(box(1.28, 0.16, 0.29, 0.025), i * 2.88, -2.024, -0.22),
        at(box(1.8, 0.55, 0.78, 0.08), i * 3.11, -0.78, -1.63),
      ]),
    ]),
    navy
  );
  add(
    mg([at(box(6.88, 3.31, 0.15, 0.12), 0, 0, -0.37), ...[-1, 1].map(i => at(box(1.42, 2.84, 0.4, 0.15), i * 2.64, 0, -0.16))]),
    navy
  );
  const goldEdge = M.brass.clone();
  goldEdge.color.set(0x936334);
  goldEdge.roughness = 0.72;
  add(
    mg(
      [-1, 1].flatMap(i => [
        at(boxG(7.1, 0.025, 0.026), 0, 1.705 * i, 0.073),
        ...[-1, 1].flatMap(j => [
          at(box(0.38, 0.32, 0.1, 0.04), 3.5 * i, 1.67 * j, 0.06),
          at(box(0.1, 0.41, 0.23, 0.02), i * 3.64, 1.48 * j, 0),
        ]),
      ])
    ),
    goldEdge
  );
  return sea;
}
// 铜件和钢件共用一张由同心车纹组成的低频反射贴图。把颜色留在局部空间，轮子转动时车纹会跟着转。
function turnedMap() {
  return painting(512, c => {
    c.translate(512, 512);
    c.fillStyle = '#baac9c';
    c.fillRect(-512, -512, 1024, 1024);
    for (let i = 0; i < 1024; i++) {
      const a = (i * TAU) / 1024;
      const q = 0.47 + 0.22 * cos(2 * a + 0.42) + 0.16 * sin(4 * a - 0.36) + 0.1 * cos(8 * a) + 0.03 * sin(11 * a);
      const r = Math.round(125 + q * 126);
      c.fillStyle = 'rgb(' + r + ',' + r + ',' + r + ')';
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 750, a, a + TAU / 1024 + 0.003);
      c.fill();
    }
    for (let i = 4; i < 511; i += 3) {
      c.strokeStyle = 'rgba(255,244,230,' + (0.07 + 0.045 * cos(i * 3)) + ')';
      c.lineWidth = 1.25;
      c.beginPath();
      c.arc(0, 0, i, 0, TAU);
      c.stroke();
    }
    const wash = c.createRadialGradient(0, 0, 9, 0, 0, 510);
    wash.addColorStop(0, 'rgba(32,19,14,.48)');
    wash.addColorStop(0.36, 'rgba(28,18,12,0)');
    wash.addColorStop(0.89, 'rgba(28,18,12,0)');
    wash.addColorStop(0.97, 'rgba(255,248,224,.37)');
    wash.addColorStop(1, 'rgba(125,123,110,.32)');
    c.fillStyle = wash;
    c.fillRect(-512, -512, 1024, 1024);
  });
}
function turnUV(g) {
  const p = g.attributes.position,
    uv = g.attributes.uv;
  let R = 0.001;
  for (let i = 0; i < p.count; i++) R = Math.max(R, Math.hypot(p.getX(i), p.getY(i)));
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, p.getY(i) / (2 * R) + 0.5);
}
const relief = (color, m = 0.7, r = 0.52) => new T.MeshStandardMaterial({ color, metalness: m, roughness: r, envMapIntensity: 0.92 });
export class Body {
  constructor(M) {
    const root = (this.root = grp()),
      ship = (this.ship = grp());
    root.add(ship);
    this.sea = navigationBackdrop(ship, M);
    const goldM = relief(gold, 0.86, 0.34),
      bronze = relief(0xd9904c, 0.77, 0.47),
      navy = relief(black, 0.52, 0.45),
      aged = relief(0xbb7840, 0.79, 0.49),
      steel = relief(0xd8e6e8, 0.82, 0.31),
      blue = relief(0x21506f, 0.6, 0.36),
      cherry = relief(0x9d241c, 0.32, 0.38),
      noir = relief(0x091219, 0.35, 0.68);
    const turn = turnedMap();
    for (const m of [goldM, bronze, steel, aged]) {
      m.map = turn;
      m.envMapIntensity = 1.21;
    }
    const add = (geo, m, parent = root, cast = false) => {
      if (m.map === turn) turnUV(geo);
      const o = mesh(geo, m, cast);
      parent.add(o);
      return o;
    };
    const put = (geo, m, x, y, z, parent = root, cast = false) => {
      const o = add(geo, m, parent, cast);
      o.position.set(x, y, z);
      return o;
    };
    const pivot = (name, geo, m) => {
      const o = (this[name] = add(geo, m.clone(), root, true));
      o.position.set(...L[name]);
      return o;
    };
    // 万向环与侧轴。内环始终保持水平，外环和舱壁一起摇。
    const frame = (this.frameG = grp());
    root.add(frame);
    add(
      mg([
        bezel(1.66, 0.088, 0.16, 0.05, 96),
        tor(1.635, 0.015, 0.212, 96),
        ...[-1, 1].map(i => at(cyl(0.13, 0.47, 24), i * 1.61, 0, 0.16, 0, 0, PI / 2)),
      ]),
      bronze,
      frame,
      true
    );
    add(mg([-1, 1].map(i => at(cyl(0.07, 0.38, 24), 0, i * 1.58, 0.16))), steel, frame, true);
    add(mg([-1, 1].map(i => at(box(0.34, 0.34, 0.42, 0.055), i * 1.62, 0, 0.14))), aged);
    for (const name of ['Nut', 'Stop']) {
      const nut = pivot(name, mg([circle(0.157, 0.09, -0.04, 24), circle(0.113, 0.052, 0.023, 10)]), steel);
      add(at(boxG(0.2, 0.033, 0.018), 0, 0, 0.05), navy, nut);
      add(mg([tor(0.115, 0.008, 0.044, 36), tor(0.146, 0.007, 0.007, 36)]), goldM, nut);
    }
    const face = (this.face = grp());
    root.add(face);
    add(mg([circle(1.45, 0.38, -0.09, 96), bezel(1.48, 0.16, 0.48, 0.08, 96)]), aged, face, true);
    add(
      mg([
        bezel(1.48, 0.028, 0.032, 0.53, 112),
        bezel(1.415, 0.033, 0.052, 0.53, 112),
        bezel(1.04, 0.037, 0.034, 0.57, 96),
        tor(1.014, 0.012, 0.61),
        tor(1.45, 0.011, 0.57),
      ]),
      goldM,
      face
    );
    add(mg([circle(1.104, 0.08, 0.139), bezel(1.008, 0.049, 0.2, 0.177, 96), tor(1.392, 0.014, 0.552)]), navy, face);
    const ivory = new T.MeshStandardMaterial({ map: dialMap(false), metalness: 0.14, roughness: 0.73 });
    add(mg(radial(12, 1.435, 0.574, () => circle(0.018, 0.013, 0, 12))), steel, face);
    add(at(dialSurface(1.385, 1.025), 0, 0, 0.54), ivory, face);
    // 拨出一颗齿时，轮系同一拍前进，摆轮在两边的回摆点切换方向。
    this.wheels = [];
    // 相邻轮的一只齿始终对着下一只的齿隙。齿数不同，角速度按齿数之比反转。
    const chain = [], trainStart = face.children.length;
    for (const [x, y, r, n, dir] of [
      [-0.49, 0.42, 0.342, 24, 1],
      [0.115, 0.53, 0.27, 19, -1],
      [0.533, 0.165, 0.287, 20, 1],
      [-0.48, -0.219, 0.295, 21, -1],
      [0.445, -0.415, 0.3, 21, -1],
      [-0.14, -0.603, 0.219, 15, 1],
    ]) {
      const g = put(gear(r, n, 0.065, 5), bronze, x, y, 0.24, face, true);
      const parent = [-1, 0, 1, 0, 2, 3][chain.length];
      let zero = 0;
      if (parent >= 0) {
        const prev = chain[parent],
          axis = Math.atan2(y - prev.y, x - prev.x);
        zero = axis + PI + ((axis - prev.zero) * prev.n - PI) / n;
      }
      chain.push({ x, y, zero, n });
      this.wheels.push({ g, dir, n, zero });
      put(circle(0.042, 0.13), steel, x, y, 0.307, face);
    }
    const train = face.children.slice(trainStart);
    const bal = (this.balance = grp());
    bal.position.set(...L.pivot);
    face.add(bal);
    add(
      mg([bezel(0.63, 0.064, 0.064, 0, 72), ...radial(3, 0.34, 0.024, () => boxG(0.5, 0.055, 0.054)), circle(0.135, 0.093, 0.039, 28)]),
      goldM,
      bal,
      true
    );
    add(mg([...radial(12, 0.589, 0.076, () => circle(0.033, 0.038, 0, 8)), tor(0.616, 0.012, 0.065)]), steel, bal);
    // 游丝螺旋。回摆时弹性呼吸，托板在更前面盖住发条轴。
    this.spring = add(
      tube(
        Array.from({ length: 111 }, (_, i) => {
          const a = (TAU * i) / 24,
            r = 0.12 + i * 0.00374;
          return [r * cos(a), r * sin(a), -0.089];
        }),
        0.012,
        138,
        5
      ),
      blue,
      bal
    );
    const bar = put(mg([at(box(1.16, 0.107, 0.056, 0.018), -0.44, 0, 0), circle(0.19, 0.072, 0, 32)]), steel, 0, -0.13, 0.665, face, true);
    this.Pin = pivot('Pin', mg([circle(0.135, 0.095, -0.075, 24), circle(0.074, 0.05, -0.008, 16)]), cherry);
    this.Catch = pivot(
      'Catch',
      mg([
        tor(0.205, 0.032, 0.055, 40),
        at(box(0.11, 0.063, 0.05, 0.022), 0.178, 0.072, 0.073),
        at(box(0.11, 0.063, 0.05, 0.022), 0.178, -0.072, 0.073),
      ]),
      bronze
    );
    this.Catch.visible = false;
    // 假浮标上的封铅。铅片跟随卡钩本体移动，脱钩后两者一起从镜头中取走。
    const seal = this.seal = grp();
    this.Catch.add(seal);
    seal.position.z=.088;
    add(mg([circle(.16,.035),tor(.149,.012,.013)]), steel, seal);
    add(at(new T.CircleGeometry(.142,48),0,0,.021), sealFace(), seal);
    this.receipt = seal.clone();
    root.add(this.receipt);
    seal.visible = this.receipt.visible = false;
    const cannon = grp();
    cannon.position.set(0, 0, 0.85);
    face.add(cannon);
    this.hands = cannon;
    add(
      mg([
        at(boxG(0.043, 0.704, 0.04), 0.19, 0.287, 0.035, 0, 0, -0.59),
        at(boxG(0.028, 0.892, 0.044), -0.31, 0.33, 0.055, 0, 0, 0.75),
        circle(0.088, 0.09, 0.061, 28),
      ]),
      blue,
      cannon,
      true
    );
    this.seconds = add(
      mg([at(boxG(0.016, 1.64, 0.014), 0, 0.49, 0), at(tor(0.074, 0.018, 0, 24), 0, -0.29, 0), circle(0.071, 0.028, 0, 16)]),
      cherry,
      cannon
    );
    this.seconds.position.z = 0.114;
    const innerRim = add(tor(0.73, 0.014, 0.39), bronze, face);
    add(
      mg([
        tor(0.089, 0.01, 0.13, 32),
        at(boxG(0.008, 0.506, 0.005), 0.19, 0.285, 0.062, 0, 0, -0.59),
        at(boxG(0.007, 0.717, 0.005), -0.31, 0.33, 0.085, 0, 0, 0.75),
      ]),
      goldM,
      cannon
    );
    add(mg([tor(0.128, 0.013, -0.022, 36), tor(0.076, 0.009, 0.017, 28)]), goldM, this.Pin);
    // 一颗圆弧宝石，反射出舷窗的亮边。
    const jewel = relief(0xb61925, 0.24, 0.13);
    add(at(new T.SphereGeometry(0.06, 20, 10).scale(1, 1, 0.48), 0, 0, 0.021), jewel, this.Pin);
    const bridge = mg([
      at(box(0.76, 0.015, 0.008, 0.003), -0.57, -0.15, 0.696),
      at(box(0.76, 0.009, 0.008, 0.003), -0.57, -0.108, 0.696),
    ]);
    const stripe = add(bridge, blue, face);
    // 总注油口放在外刻度上，不和三处并发故障争位置。
    const cap = put(bezel(0.103, 0.042, 0.053, -0.045, 32), goldM, ...L.oil);
    add(circle(0.061, 0.029, 0, 18), blue, cap);
    add(mg([boxG(0.076, 0.018, 0.04), boxG(0.018, 0.076, 0.04)]), M.ceramic, cap);
    // 油封沿差分盘下沿绕过半圈。焊道始终落在金属座上，不跨过表针。
    put(at(new T.TorusGeometry(0.382, 0.043, 8, 44, PI), 0, 0, 0, 0, 0, PI), aged, L.aux, -0.03, 0.586);
    put(mg([-1, 1].map(k => at(cyl(0.057, 0.115, 16), k * 0.382, 0, 0))), goldM, L.aux, -0.03, 0.586);
    this.spill = put(new T.SphereGeometry(0.37, 28, 14).scale(1.12, 0.64, 0.13), relief(0x271106, 0.19, 0.18), 2.36, -0.32, 0.644);
    this.spill.visible = false;

    // 左边是裸露发条盒，右边是航向差分盘。
    for (const side of [-1, 1]) {
      const x = L.aux * side,
        y = -0.03;
      put(mg([circle(0.779, 0.39), bezel(0.75, 0.075, 0.18, 0.2), tor(0.685, 0.025, 0.382)]), aged, x, y, 0.0, root, true);
      put(circle(0.676, 0.08), noir, x, y, 0.211);
      put(mg([...radial(8, 0.714, 0.38, () => circle(0.029, 0.014, 0, 8), PI / 8), tor(0.77, 0.021, 0.18)]), steel, x, y, 0);
      const g = put(gear(0.574, 40, 0.067, 6), side < 0 ? bronze : steel, x, y, 0.31, root, true);
      this.wheels.push({ g, dir: side, n: 40 });
      if (side < 0) {
        const Lf = grp();
        Lf.position.set(x, y, 0.3);
        root.add(Lf);
        this.coil = Lf;
        add(
          tube(
            Array.from({ length: 173 }, (_, i) => {
              const a = (TAU * i) / 23,
                r = 0.118 + i * 0.00198;
              return [r * cos(a), r * sin(a), 0];
            }),
            0.014,
            196,
            4
          ),
          steel,
          Lf
        );
        const key = pivot('Cart', mg([circle(0.152, 0.163, -0.071, 28), at(box(0.09, 0.43, 0.071, 0.026), 0, 0, 0.009)]), goldM);
        this.Prime = key;
        add(mg([tor(0.149, 0.014, 0.011, 36), tor(0.126, 0.008, 0.016, 36)]), bronze, key);
      } else {
        const enamel = new T.MeshStandardMaterial({ map: dialMap(true), metalness: 0.22, roughness: 0.68 });
        put(dialSurface(0.655, 0.46), enamel, x, y, 0.46);
        this.needle = put(mg([at(boxG(0.034, 0.67, 0.038), 0, 0.215, 0.03), circle(0.088, 0.062, 0, 24)]), cherry, x, y, 0.46);
        this.Cup = pivot('Cup', bezel(0.156, 0.046, 0.085, -0.079, 32), goldM);
        this.fill = put(circle(0.112, 0.033, 0, 24), blue.clone(), x, y, 0.59);
      }
      // 两只副盘由四根黄铜螺钉压在护桥上，不随船体滚动。
      const mount = mg([-1, 1].flatMap(i => [-1, 1].map(j => at(circle(0.052, 0.073, 0, 18), x + i * 0.47, j * 1.18, 0.079))));
      add(mount, aged);
      add(mg([-1, 1].map(i => at(box(0.91, 0.026, 0.022, 0.005), x, i * 0.951, 0.06))), bronze);
      const key = side < 0 ? 'Dust' : 'Block',
        beads = Array.from({ length: 36 }, (_, i) => {
          const a = i * 2.4,
            r = 0.1 + Math.sqrt(i / 36) * 0.32;
          return at(new T.IcosahedronGeometry(0.018 + (0.5 + 0.5 * cos(i * 17)) * 0.024), r * cos(a), r * sin(a), 0);
        });
      pivot(key, mg(beads), side < 0 ? relief(0xa3e3fa, 0.2, 0.14) : M.ceramic).visible = false;
    }
    // 看穿时才看得到的反向离合轮。在正常速度下挡在刻度盘下。
    const inside = (this.inside = grp());
    root.add(inside);
    add(at(box(2.61, 0.71, 0.14, 0.065), 0, 0, 0.14), noir, inside);
    add(
      mg(
        [-1, 1].flatMap(k => [
          at(box(2.72, 0.05, 0.16, 0.012), 0, k * 0.363, 0.13),
          ...L.clutch.map(([x]) => at(box(0.094, 0.285, 0.1, 0.018), x, k * 0.251, 0.2)),
        ])
      ),
      bronze,
      inside
    );
    add(
      mg(
        L.clutch.flatMap(([x, y]) => [
          at(bezel(0.294, 0.026, 0.088, 0.198, 42), x, y, 0),
          ...[-1, 1].map(i => at(circle(0.019, 0.017, 0, 8), x, i * 0.362, 0.227)),
        ])
      ),
      steel,
      inside
    );
    this.guides = L.clutch.map(([x, y, z]) => {
      const arm = put(gear(0.254, 18, 0.063, 4, 0.24), goldM, x, y, z, inside, true);
      add(at(boxG(0.029, 0.16, 0.019), 0, 0.13, 0.065), M.ceramic, arm);
      add(circle(0.05, 0.07, 0.07, 18), cherry, arm);
      return arm;
    });
    this.Ring = makeRing(BERTH, 0.153);
    inside.add(this.Ring);
    this.award = this.Ring.clone();
    root.add(this.award);
    this.award.visible = false;
    this.latch = put(
      mg([bezel(0.179, 0.053, 0.047, -0.015, 40), at(box(0.254, 0.064, 0.046), 0, 0, 0.031)]),
      steel.clone(),
      0,
      0,
      0.452,
      inside
    );
    this.pinBar = put(at(box(0.408, 0.09, 0.044, 0.012), 0, 0.105, 0.012), bronze.clone(), 0, 0, 0.432, inside);
    this.Jam = put(
      mg([
        at(box(0.19, 0.056, 0.03, 0.014), 0.08, 0.104, 0, 0, 0, 0.62),
        at(box(0.041, 0.068, 0.03, 0.006), 0.143, 0.118, 0, 0, 0, 0.62),
      ]),
      cherry.clone(),
      0,
      0,
      0.43,
      inside,
      true
    );
    const lens = add(at(boxG(2.74, 0.84, 0.009), 0, 0, 0.405), M.glass.clone(), inside);
    lens.material.opacity = 0.05;
    this.pulses = [-1, 1].map((sign, i) =>
      put(
        mg([at(box(0.103, 0.033, 0.034, 0.012), 0, 0, 0), at(box(0.028, 0.104, 0.031, 0.011), sign * 0.043, 0, 0)]),
        relief(i ? 0xcef4fc : 0xffca65, 0.17, 0.34),
        sign * 0.872,
        -0.13,
        0.608,
        face
      )
    );
    this.highlight = put(tor(0.197, 0.009, 0, 48), relief(0xa9815b), 0, -0.13, 0.714, face);
    // 观摩按实体分层。保留轴心和原始父子关系，退出观摩可原位归还。
    this.layers = { train, regulator: [bal, bar, this.Pin, innerRim, stripe, ...this.pulses, this.highlight], hands: [cannon] };
    // 只有探针方屏里的材料开窗。共享的材质先克隆，避免一件零件同时被内外裁剪。
    const coupe = new Set();
    for (const node of [this.face, this.Pin]) {
      node.traverse(o => {
        if (!o.material || coupe.has(o.material)) return;
        coupe.add(o.material);
        shell(o.material);
      });
    }
    inside.traverse(o => {
      if (o.material) o.material = inner(o.material.clone(), [0.078, 0.145, 0.19]);
    });
    const back = plate(3.12, 1.12);
    back.position.z = 0.05;
    inside.add(back);
    this.seams = new Seams(root, { r: 0.019, max: 300 });
    shell(this.seams.b.material);
    this.reset();
  }
  // 给工具脚本重拍发条轴图标。运行时直接使用已生成的 WebP。
  icons() {
    return { arbor: this.Cart.clone() };
  }
  cover(f, on) {
    const p = f.hole();
    for (const key of ['Jam', 'Ring', 'latch', 'pinBar']) {
      const m = this[key];
      m.visible = on && ((f.key === 'Jam' && key === 'Jam') || (f.key === 'Ring' && key === 'latch'));
      m.position.copy(p);
      m.rotation.z = 0;
      m.scale.setScalar(1);
    }
    if (f.key === 'Jam') this.Jam.material.color.set(0x951710);
  }
  window(on) {
    this.inside.visible = on;
  }
  oil(p, dirty = false) {
    this.fill.scale.setScalar(0.22 + 0.76 * clamp(p));
    this.fill.material.color.set(dirty ? 0x130b09 : p < 0.08 ? 0x514539 : 0x087393);
  }
  reset() {
    for (const key of ['Nut', 'Stop', 'Pin', 'Cup', 'Cart', 'Dust', 'Block']) {
      const o = this[key];
      o.position.set(...L[key]);
      o.scale.setScalar(1);
      o.rotation.z = 0;
      o.material.emissive.set(0);
      o.visible = !['Dust', 'Block'].includes(key);
    }
    this.inside.visible = this.award.visible = this.spill.visible = this.Catch.visible = this.seal.visible = this.receipt.visible = false;
    this.seams.clear();
    this.oil(1);
  }
  frame(G) {
    const t = G.now,
      u = G.silent ? G.lastTurn : G.turn,
      phase = u * TAU,
      r = G.sim,
      scale = G.state === 'lost' ? 0.22 : 1;
    const j = Math.floor(u * 2),
      step = j + Math.min(1, (u * 2 - j) * 5);
    this.sea.material.map.offset.x = t * 0.003;
    this.sea.material.map.offset.y = 0.012 * sin(t * 0.71);
    const roll = (sin(t * 0.87) * 0.026 + sin(t * 1.6) * 0.01) * (1 + r.err * 0.55) + r.wave * 0.046 * sin(t * 8);
    this.ship.rotation.z = roll;
    this.frameG.rotation.y = roll * 1.65;
    this.frameG.rotation.x = roll;
    this.balance.rotation.z = cos(phase) * 1.22 * scale;
    this.spring.scale.setScalar(1 - 0.046 * cos(phase));
    this.coil.rotation.z = -u * 0.14 - (G.wind || 0) * TAU;
    this.seconds.rotation.z = -(0.227 + step / 120) * TAU;
    this.needle.rotation.z = -clamp(r.delta || 0, -1, 1) * 2.64;
    const signal = r.nav.light ? flashAt(u) : null;
    const pulse = signal ? Math.pow(Math.max(0, 1 - Math.abs(signal.late) / (r.pace * r.tapWindow)), .71)
      : Math.pow(Math.abs(cos(phase)),16);
    for (const [i, lamp] of this.pulses.entries()) {
      const lit = (signal ? i===signal.slot : i === 0 ? cos(phase) > 0 : cos(phase) < 0) && !G.silent;
      lamp.material.emissive.setRGB(...(i ? [0.34, 1.38, 1.66] : [1.83, 0.74, 0.17])).multiplyScalar(lit ? pulse : 0);
      lamp.scale.setScalar(lit ? 1 + pulse * 0.55 : 1);
    }
    const glow = this.highlight.material.emissive;
    if (r.panic > 0) glow.setRGB(1.22, 0.067, 0.01).multiplyScalar(r.panic / 0.34);
    else glow.setRGB(0.085, 0.82, 0.62).multiplyScalar(Math.min(1, r.rebound / 6));
    this.wheels.forEach(({ g, n, dir, zero = 0.42 }) => (g.rotation.z = zero + (dir * step * TAU) / n));
    const occ = G.faults.find(f => f.slot != null);
    if (occ) {
      this.guides.forEach((arm, i) => {
        const odd = i === occ.slot;
        arm.rotation.z = odd && occ.key === 'Jam' ? 0 : (odd ? -1 : 1) * u * 2.34;
      });
    }
  }
}

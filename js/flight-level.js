// 机械航空水平仪（Canvas2D，无依赖）
//   import { drawLevel } from './flight-level.js'
//   drawLevel(g, { x, y, width, height, tilt, danger, t, compact })
// 外壳、管子、刻线、灯光都按“尺寸 + 像素比”烘焙进一张离屏图；每帧只贴图，再画气泡。

const BOW = -1;           // 1：管子中间最低（侧滑仪的样子）；-1：中间最高（真气泡水平仪的弯法）
const PAD = 3;            // 四周留给投影的边，CSS 像素
const MAX_ENTRIES = 6;    // 缓存上限，超出时丢掉最久没用的
const MAX_SCALE = 4;
const MAX_SIDE = 4096;
const TAU = Math.PI * 2;

const cache = [];         // 最近用的排在最后
const NO_DASH = [];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, fallback) => (typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity ? v : fallback);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const bell = (v, c, w) => { const k = (v - c) / w; return Math.exp(-k * k); };

// ---------------------------------------------------------------- 尺寸

function geometry(w, h, compact) {
  const u = Math.min(h, w * 0.3);
  const hw = w / 2 - 0.4, hh = h / 2 - 0.4;
  const rr = u * 0.325;                      // 凹槽半径
  const rt = u * 0.282;                      // 玻璃管外半径
  const ri = u * 0.246;                      // 液体半径
  const lc = Math.max(u * 0.05, hw - u * 0.36 - rr);
  const sag = Math.min(u * 0.1, lc * 0.1) * BOW;
  const a = u * 0.335, b = ri * 0.86;         // 气泡半长、半高
  const end = lc + ri;
  return {
    w, h, u, hw, hh, rr, rt, ri, lc, sag, a, b, end, compact,
    corner: Math.min(hh, hw) * 0.46,
    reach: Math.max(0, end - a - u * 0.035),
    gate: a + u * 0.085,                     // 对准线离中心的距离
    red: end * 0.64,                         // 红区从这里开始
    px: u / 42,                              // 小尺寸为 1 的“一笔”
  };
}

const arcY = (o, x) => { const k = clamp(x / o.lc, -1, 1); return o.sag * (0.5 - k * k); };
const arcSlope = (o, x) => (-2 * o.sag * clamp(x, -o.lc, o.lc)) / (o.lc * o.lc);

// ---------------------------------------------------------------- 烘焙

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

function hash(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const p = hash(ix, iy, seed), q = hash(ix + 1, iy, seed);
  const r = hash(ix, iy + 1, seed), s = hash(ix + 1, iy + 1, seed);
  return p + (q - p) * fx + (r - p) * fy + (p - q - r + s) * fx * fy;
}

function boxDistance(o, x, y) {
  const qx = Math.abs(x) - (o.hw - o.corner), qy = Math.abs(y) - (o.hh - o.corner);
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - o.corner;
}

// 逐像素算光：外壳漆面、凹槽、玻璃管；另外两层是玻璃反光和红灯
function shade(o, s, cw, ch, base, glass, lamp) {
  const { u, hw, hh, corner, rr, rt, ri, lc, end, red } = o;
  const bevel = u * 0.075, lip = u * 0.05;
  const B = base.data, G = glass.data, R = lamp.data;
  // 漆面起伏先铺成一张高度图，法线取相邻差
  const relief = new Float32Array((cw + 1) * (ch + 1));
  for (let j = 0; j <= ch; j++) for (let i = 0; i <= cw; i++) {
    const x = i / s, y = j / s;
    relief[j * (cw + 1) + i] = noise(x / 1.4, y / 1.4, 1) * 0.15 + noise(x / 10, y / 8, 2) * 0.7;
  }
  for (let j = 0; j < ch; j++) {
    const y = (j + 0.5) / s - PAD - o.h / 2;
    for (let i = 0; i < cw; i++) {
      const x = (i + 0.5) / s - PAD - o.w / 2;
      const p = (j * cw + i) * 4;
      const dS = boxDistance(o, x, y);
      const cover = clamp(0.5 - dS * s, 0, 1);
      const shadow = 0.55 * smooth(1.9, -1.6, boxDistance(o, x, y - 1.1));
      if (cover <= 0) { B[p + 3] = shadow * 255; continue; }

      const ax = Math.abs(x);
      const cx = clamp(x, -lc, lc), off = y - arcY(o, x);
      const ex = x - cx;
      const dist = Math.sqrt(ex * ex + off * off) || 1e-6;
      const tx = ex / dist, ty = off / dist;     // 从管子轴线向外
      const dR = dist - rr, dT = dist - rt, dL = dist - ri;
      let r, gr, b;

      // 外壳
      const qx = ax - (hw - corner), qy = Math.abs(y) - (hh - corner);
      let ox, oy;
      if (qx > 0 && qy > 0) { const l = Math.sqrt(qx * qx + qy * qy) || 1; ox = qx / l; oy = qy / l; }
      else if (qx > qy) { ox = 1; oy = 0; } else { ox = 0; oy = 1; }
      if (x < 0) ox = -ox;
      if (y < 0) oy = -oy;
      const k = j * (cw + 1) + i;
      const e = clamp(1 + dS / bevel, 0, 1), l2 = clamp(1 - dR / lip, 0, 1);
      let nx = (x / hw) * 0.08 + ox * e * 1.25 - tx * l2 * 1.3 - (relief[k + 1] - relief[k]) * s * 0.16;
      let ny = (y / hh) * 0.2 + oy * e * 1.25 - ty * l2 * 1.3 - (relief[k + cw + 1] - relief[k]) * s * 0.16;
      const nl = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      nx *= nl; ny *= nl;
      const nz = nl;
      const lit = Math.max(0, nx * -0.16 + ny * -0.7 + nz * 0.69);
      const up = -2 * nz * ny;                    // 反射方向朝上的程度
      const sky = smooth(0.2, 1, up);
      const under = smooth(0.35, 1, -up);
      // 漆只在棱上磨薄：一条细线，时断时续，拐角处重一点
      const rub = noise(x / 13 + 40, y / 13 + 9, 3) * 0.8 + noise(x / 3.2 + 7, y / 3.2, 4) * 0.2;
      const turn = 0.14 * smooth(0, corner * 0.35, Math.min(qx, qy));
      const ridge = bell(-dS, bevel * 0.5, bevel * 0.2) + 0.55 * bell(dR, lip * 0.8, lip * 0.3);
      const worn = clamp(ridge * (0.16 + 0.8 * smooth(0.36, 0.8, rub + turn)), 0, 1);
      const pd = 0.3 + 1.0 * lit, md = 0.25 + 0.75 * lit;
      const pr = 0.188 * pd + sky * 0.39 + under * 0.030;
      const pg = 0.208 * pd + sky * 0.42 + under * 0.027;
      const pb = 0.211 * pd + sky * 0.45 + under * 0.022;
      r = pr + (0.60 * md + sky * 0.24 - pr) * worn;
      gr = pg + (0.575 * md + sky * 0.24 - pg) * worn;
      b = pb + (0.53 * md + sky * 0.23 - pb) * worn;

      // 凹槽
      const inSlot = clamp(0.5 - dR * s, 0, 1);
      if (inSlot > 0) {
        const c = 0.022 + 0.06 * smooth(0.2, 1, ty);
        r += (c - r) * inSlot; gr += (c * 0.98 - gr) * inSlot; b += (c * 0.92 - b) * inSlot;
      }
      // 玻璃壁
      const inTube = clamp(0.5 - dT * s, 0, 1);
      const v = off / ri, rho = dist / ri;
      const inRed = clamp((ax - red) * s + 0.5, 0, 1);
      if (inTube > 0) {
        const wall = 0.10 + 0.42 * Math.pow(Math.max(0, ty), 4) + 0.10 * Math.pow(Math.max(0, -ty), 6);
        r += (wall - r) * inTube; gr += (wall * 0.97 - gr) * inTube; b += (wall * 0.86 - b) * inTube;
      }
      // 液体：上沿吃壳的影子，下三分之一有一条被圆管聚起来的光
      const inLiquid = clamp(0.5 - dL * s, 0, 1);
      if (inLiquid > 0) {
        const thick = Math.min(rho, 1);
        let L = 0.27 + 0.27 * smooth(-0.1, 0.45, v) * smooth(0.94, 0.6, v) + 0.06 * bell(v, -0.3, 0.25);
        L *= 0.34 + 0.66 * smooth(-1.05, -0.3, v);
        L *= 1 - 0.62 * Math.pow(thick, 7);
        L *= 1.47 - 0.23 * (ax / end) * (ax / end);
        const deep = thick * thick * thick;       // 越靠管壁液层越厚，颜色越黄
        const lr = L * (inRed * .96 + (1 - inRed) * (.31 - .04 * deep));
        const lg = L * (inRed * .229 + (1 - inRed) * (.90 - .19 * deep));
        const lb = L * (inRed * .07 + (1 - inRed) * (.97 - .26 * deep));
        r += (lr - r) * inLiquid; gr += (lg - gr) * inLiquid; b += (lb - b) * inLiquid;
      }
      // 壳盖在投影上
      const alpha = cover + shadow * (1 - cover), m = (cover / alpha) * 255;
      B[p] = r * m; B[p + 1] = gr * m; B[p + 2] = b * m; B[p + 3] = alpha * 255;

      // 玻璃正面：一条窄反光、一道下沿亮线、上沿的遮挡影
      if (inTube > 0) {
        const fade = smooth(1, 0.8, ax / end) * (0.62 + 0.38 * noise(x / (u * 0.6) + 3, 0.5, 6));
        const streak = smooth(0.10, 0.045, Math.abs(v + 0.62)) * 0.5 * fade;
        const low = bell(v, 0.93, 0.05) * 0.2 * fade;
        const white = Math.max(streak, low) * inTube;
        const dark = 0.34 * smooth(-0.72, -1.08, v) * inTube;
        const al = white + dark * (1 - white);
        if (al > 0.002) {
          const c = (white / al) * 255;
          G[p] = c; G[p + 1] = c * 0.985; G[p + 2] = c * 0.94; G[p + 3] = al * 255;
        }
      }

      // 右端红灯（左端镜像使用）
      if (x > 0) {
        const along = (x - red) / (end - red);
        const near = Math.exp(-Math.max(0, red - x) / (u * 0.16));
        let q = 0, hot = 0;
        if (inLiquid > 0) {
          hot = (0.35 + 0.72 * bell(along, 0.62, 0.5)) * (0.5 + 0.5 * bell(v, 0.25, 0.6));
          hot *= 1 - 0.4 * Math.pow(Math.min(rho, 1), 6);
          q = inRed * 0.96 + (1 - inRed) * near * 0.3;
        } else if (inTube > 0) { q = 0.62 * near; hot = 0.35; }
        else if (inSlot > 0) { q = 0.6 * near; hot = 0.12; }
        else { q = 0.5 * near * Math.exp(-dR / (u * 0.075)); hot = 0.18; }
        q *= cover;
        if (q > 0.003) {
          R[p] = (0.60 + 0.40 * hot) * 255;
          R[p + 1] = (0.03 + 0.34 * hot * hot) * 255;
          R[p + 2] = (0.02 + 0.10 * hot * hot) * 255;
          R[p + 3] = q * 255;
        }
      }
    }
  }
}

function screw(c, o, x, y, angle) {
  const r = o.u * 0.098;
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.62)';
  c.beginPath(); c.arc(0, r * 0.12, r * 1.24, 0, TAU); c.fill();
  let f = c.createLinearGradient(0, -r, 0, r);
  f.addColorStop(0, '#f6e3bd'); f.addColorStop(0.45, '#a48053'); f.addColorStop(1, '#33322f');
  c.fillStyle = f;
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  f = c.createLinearGradient(0, -r, 0, r);
  f.addColorStop(0, '#d2bc95'); f.addColorStop(1, '#725436');
  c.fillStyle = f;
  c.beginPath(); c.arc(0, 0, r * 0.78, 0, TAU); c.fill();
  c.rotate(angle);
  c.fillStyle = 'rgba(205,200,188,.5)';
  c.fillRect(-r * 0.86, r * 0.02, r * 1.72, r * 0.3);
  c.fillStyle = '#0d0c0b';
  c.fillRect(-r * 0.86, -r * 0.2, r * 1.72, r * 0.36);
  c.restore();
}

// 横跨管子的一道漆线
function band(c, o, x, from, to, width, style) {
  c.save();
  c.translate(x, arcY(o, x));
  c.rotate(Math.atan(arcSlope(o, x)));
  c.fillStyle = style;
  c.fillRect(-width / 2, from * o.ri, width, (to - from) * o.ri);
  c.restore();
}

function paintShellDetails(c, o) {
  const top=-o.hh+2*o.px,bot=o.hh-2*o.px;
  const edge=c.createLinearGradient(0,top,0,bot);
  for(const [v,col] of [[0,'#b3b3a6'],[.14,'#4e5855'],[.45,'#393731'],[.79,'#6e736a'],[.96,'#bab0a0'],[1,'#353434']])
    edge.addColorStop(v,col);
  c.strokeStyle=edge;c.lineWidth=.7*o.px;
  c.beginPath();c.roundRect(-o.hw+1.3*o.px,top,o.w-3.4*o.px,bot-top,o.corner*.86);c.stroke();
  for(const i of [-1,1]){
    for(let j=0;j<3;j++){
      const tx=i*(o.red-j*4*o.px);
      c.strokeStyle='rgba(232,176,106,.72)';c.lineWidth=1.46*o.px;
      c.beginPath();c.moveTo(tx-2*o.px,top+.65*o.px);c.lineTo(tx,top+3.46*o.px);c.stroke();
    }
  }
  const sx = o.hw - o.u * 0.2;
  screw(c, o, -sx, 0, -0.5);
  screw(c, o, sx, 0, 0.95);
  // 壳上与对准线对齐的两道象牙白刻线，刻在管子让出空当的那一边
  const len = o.u * 0.085;
  for (const side of [-1, 1]) {
    const x = side * o.gate, near = o.rr + o.u * 0.045;
    const y = BOW > 0 ? arcY(o, x) - near - len : arcY(o, x) + near;
    c.fillStyle = 'rgba(0,0,0,.55)';
    c.fillRect(x - 0.9 * o.px, y - 0.4 * o.px, 1.8 * o.px, len);
    c.fillStyle = '#c9c2ad';
    c.fillRect(x - 0.7 * o.px, y, 1.4 * o.px, len);
  }
}

// 管子背面的细刻线和红区边界：气泡会盖住它们
function paintScale(c, o) {
  const count = o.compact ? 4 : 6, span = o.red - o.gate;
  for (const side of [-1, 1]) {
    for (let n = 1; n <= count; n++) {
      band(c, o, side * (o.gate + (span * n) / (count + 1)), n%2?.45:.19, .90, (n%2?.83:1.05)*o.px, 'rgba(237,241,217,.91)');
    }
    band(c, o, side * o.red, -0.98, 0.98, 0.9 * o.px, 'rgba(10,6,4,.75)');
  }
}

// 玻璃正面的两道对准线：气泡从它们后面过
function paintGate(c, o) {
  for (const side of [-1, 1]) {
    band(c, o, side * o.gate, -1.02, 1.02, 2.05 * o.px, '#ffdf91');
    band(c, o, side * (o.gate + 1.35 * o.px), -0.95, 0.95, 0.74 * o.px, 'rgba(29,22,14,.88)');
  }
}

// 气泡的几层渐变，坐标都在单位圆里
function bubblePaints(c) {
  const body = c.createLinearGradient(0, -1, 0, 1);
  body.addColorStop(0, '#f6f3e6'); body.addColorStop(0.42, '#f1eee0'); body.addColorStop(0.53, '#cdc8b0');
  body.addColorStop(0.68, '#d9d4bd'); body.addColorStop(0.83, '#fffcec'); body.addColorStop(1, '#fff6d6');
  const ends = c.createLinearGradient(-1, 0, 1, 0);   // 两头弯得急，折射得更暗
  ends.addColorStop(0, 'rgba(30,24,12,.75)'); ends.addColorStop(0.09, 'rgba(48,40,22,.42)'); ends.addColorStop(0.24, 'rgba(90,78,48,0)');
  ends.addColorStop(0.76, 'rgba(90,78,48,0)'); ends.addColorStop(0.91, 'rgba(48,40,22,.42)'); ends.addColorStop(1, 'rgba(30,24,12,.75)');
  const rim = c.createRadialGradient(0, 0, 0.6, 0, 0, 1);
  rim.addColorStop(0, 'rgba(92,80,50,0)'); rim.addColorStop(0.5, 'rgba(92,80,50,.10)');
  rim.addColorStop(0.7, 'rgba(70,59,34,.42)'); rim.addColorStop(0.84, 'rgba(26,21,12,.90)');
  rim.addColorStop(1, 'rgba(12,10,6,.98)');
  const red = c.createRadialGradient(0, 0, 0.55, 0, 0, 1);
  red.addColorStop(0, 'rgba(255,70,30,0)'); red.addColorStop(0.7, 'rgba(255,64,26,.5)'); red.addColorStop(1, 'rgba(150,20,8,.6)');
  const gleam = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  gleam.addColorStop(0, 'rgba(255,240,196,.34)'); gleam.addColorStop(1, 'rgba(255,240,196,0)');
  return { body, ends, rim, red, gleam };
}

function bake(o, scale) {
  const cw = Math.ceil((o.w + PAD * 2) * scale), ch = Math.ceil((o.h + PAD * 2) * scale);
  const row = ch + 2;                             // 三层竖着叠在一张画布里，中间隔开
  const atlas = makeCanvas(cw, row * 3);
  const c = atlas && atlas.getContext('2d');
  if (!c) return null;
  const layers = [c.createImageData(cw, ch), c.createImageData(cw, ch), c.createImageData(cw, ch)];
  shade(o, scale, cw, ch, layers[0], layers[1], layers[2]);
  for (let n = 0; n < 3; n++) c.putImageData(layers[n], 0, row * n);
  // 细节用矢量补上，坐标原点放到各层的仪表中心
  const ox = (PAD + o.w / 2) * scale, oy = (PAD + o.h / 2) * scale;
  c.setTransform(scale, 0, 0, scale, ox, oy);
  paintShellDetails(c, o);
  paintScale(c, o);
  c.setTransform(scale, 0, 0, scale, ox, oy + row);
  paintGate(c, o);
  // 红灯层只有右头有东西，玻璃层只有管子那几行有东西：每帧只贴这两块
  const lampX = clamp(Math.floor((PAD + o.w / 2 + o.red - o.u * 0.9) * scale), 0, cw - 1);
  const tubeY = clamp(Math.floor((PAD + o.h / 2 - o.rt - Math.abs(o.sag) / 2 - 1) * scale), 0, ch - 1);
  const tubeH = Math.min(ch - tubeY, Math.ceil((o.rt * 2 + Math.abs(o.sag) + 2) * scale) + 1);
  return { key: '', o, scale, cw, ch, row, lampX, tubeY, tubeH, atlas, paints: bubblePaints(c), wantKey: '', wantCount: 0 };
}

// 尺寸或像素比在连续变化（缩放动画）时先拉伸相近的旧图，稳定两帧后再重做
function lookup(w, h, scale, compact) {
  const key = w + '|' + h + '|' + scale + '|' + (compact ? 1 : 0);
  let near = null;
  for (let i = cache.length - 1; i >= 0; i--) {
    const e = cache[i];
    if (e.key === key) {
      if (i !== cache.length - 1) { cache.splice(i, 1); cache.push(e); }
      return e;
    }
    if (!near && e.o.compact === compact && Math.abs(e.o.w / w - 1) < 0.2 && Math.abs(e.o.h / h - 1) < 0.2
      && Math.abs(e.scale / scale - 1) < 0.25) near = e;
  }
  if (near) {
    if (near.wantKey === key) near.wantCount++; else { near.wantKey = key; near.wantCount = 1; }
    if (near.wantCount < 3) return near;
    near.wantCount = 0;
  }
  const made = bake(geometry(w, h, compact), scale);
  if (!made) return near;
  made.key = key;
  cache.push(made);
  while (cache.length > MAX_ENTRIES) {
    const old = cache.shift();
    old.atlas.width = old.atlas.height = 0;     // iOS 上及时归还画布内存
  }
  return made;
}

// ---------------------------------------------------------------- 气泡

// 单位坐标下的泡形：上沿被管壁压平，拖在后面的一头被液体拉细
function bubblePath(g, pullL, pullR) {
  const mid = -0.06;
  g.beginPath();
  g.moveTo(0, -1);
  g.bezierCurveTo(0.74 - pullR * 0.16, -1, 1, mid - 0.56 + pullR * 0.13, 1, mid);
  g.bezierCurveTo(1, mid + 0.6 - pullR * 0.15, 0.6 - pullR * 0.12, 1, 0, 1);
  g.bezierCurveTo(-0.6 + pullL * 0.12, 1, -1, mid + 0.6 - pullL * 0.15, -1, mid);
  g.bezierCurveTo(-1, mid - 0.56 + pullL * 0.13, -0.74 + pullL * 0.16, -1, 0, -1);
  g.closePath();
}

function drawBubble(g, e, tilt, danger, t, glow, ga) {
  const o = e.o, P = e.paints, u = o.u;
  const mag = Math.abs(tilt), dir = tilt < 0 ? -1 : 1;
  const shake = (Math.sin(t * 1.7) * 0.5 + Math.sin(t * 2.9 + 1) * 0.3) * u * 0.006
    + (Math.sin(t * 41) + Math.sin(t * 29 + 2) * 0.7) * danger * u * 0.006;
  const x = clamp(tilt * o.reach + shake, -o.reach, o.reach);
  const slope = arcSlope(o, x), cos = 1 / Math.sqrt(1 + slope * slope), sin = slope * cos;
  const breathe = Math.sin(t * 2.3) * 0.012 + Math.sin(t * 13) * 0.018 * danger;
  // 歪得越多，朝中间的一头拖得越长
  const pull = smooth(0.05, 0.9, mag);
  const pl = dir > 0 ? pull : 0, pr = dir > 0 ? 0 : pull;
  const half = o.a * (1 + 0.075 * pull + breathe), b = o.b * (1 - 0.03 * pull - breathe);

  g.transform(cos, sin, -sin, cos, x - dir * o.a * 0.075 * pull, arcY(o, x) - o.ri * 0.05);
  // 外面一圈淡影，把气泡从液体里托出来
  const halo = 0.7 * o.px;
  g.save();
  g.scale(half + halo, b + halo);
  g.globalAlpha = ga * 0.34;
  g.fillStyle = '#0d0a05';
  bubblePath(g, pl, pr); g.fill();
  g.restore();
  // 泡身亮，折射暗边由里向外收紧
  g.scale(half, b);
  g.globalAlpha = ga;
  bubblePath(g, pl, pr);
  g.fillStyle = P.body; g.fill();
  g.fillStyle = P.ends; g.fill();
  g.fillStyle = P.rim; g.fill();
  if (glow > 0.01) { g.globalAlpha = ga * glow; g.fillStyle = P.red; g.fill(); }
  // 上面一块窗形高光，下面一弯透过来的光
  g.globalAlpha = ga;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(-0.66, -0.3);
  g.bezierCurveTo(-0.62, -0.66, -0.42, -0.8, -0.05, -0.81);
  g.lineTo(0.36, -0.78);
  g.bezierCurveTo(0.5, -0.74, 0.5, -0.46, 0.36, -0.4);
  g.bezierCurveTo(0, -0.36, -0.3, -0.34, -0.56, -0.2);
  g.closePath(); g.fill();
  g.globalAlpha = ga * 0.85;
  g.fillStyle = '#fff8dc';
  g.beginPath();
  g.moveTo(-0.42, 0.6);
  g.quadraticCurveTo(0.12, 0.96, 0.6, 0.44);
  g.quadraticCurveTo(0.14, 0.72, -0.42, 0.6);
  g.fill();
}

// ---------------------------------------------------------------- 入口

function drawLamp(g, e, left, top, dh) {
  const n = e.cw - e.lampX;
  g.drawImage(e.atlas, e.lampX, e.row * 2, n, e.ch, left + e.lampX / e.scale, top, n / e.scale, dh);
}

export function drawLevel(g, state) {
  if (!g || !state) return;
  const w = num(state.width, 0), h = num(state.height, 0);
  if (w < 4 || h < 3) return;                     // 小到画不出东西
  const x = num(state.x, 0), y = num(state.y, 0), t = num(state.t, 0) % 10000;
  const tilt = clamp(num(state.tilt, 0), -1, 1), danger = clamp(num(state.danger, 0), 0, 1);

  const m = g.getTransform ? g.getTransform() : null;
  let sx = m ? Math.sqrt(m.a * m.a + m.b * m.b) : 0;
  if (!(sx > 0) || sx === Infinity) sx = (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1;
  let scale = clamp(Math.round(sx * 1000) / 1000, 0.5, MAX_SCALE);
  scale = Math.min(scale, MAX_SIDE / (w + PAD * 2), MAX_SIDE / ((h + PAD * 2) * 3 + 8));
  const e = lookup(w, h, scale, !!state.compact);
  if (!e) return;
  const o = e.o;

  g.save();
  const ga = 1;
  g.globalAlpha=ga;
  g.globalCompositeOperation = 'source-over';
  g.shadowColor = 'rgba(0,0,0,0)';
  if (g.setLineDash) g.setLineDash(NO_DASH);
  // 没有旋转时把左上角对齐到整数屏幕像素，刻线才不会糊
  let dx = 0, dy = 0;
  if (m && m.b === 0 && m.c === 0 && m.a > 0 && m.d > 0) {
    const px = m.a * (x - w / 2 - PAD) + m.e, py = m.d * (y - h / 2 - PAD) + m.f;
    dx = (Math.round(px) - px) / m.a; dy = (Math.round(py) - py) / m.d;
  }
  g.translate(x + dx, y + dy);
  if (o.w !== w || o.h !== h) g.scale(w / o.w, h / o.h);

  const left = -o.w / 2 - PAD, top = -o.h / 2 - PAD, dw = e.cw / e.scale, dh = e.ch / e.scale;
  g.drawImage(e.atlas, 0, 0, e.cw, e.ch, left, top, dw, dh);

  // 红灯只亮气泡那一侧；正中时两侧各亮一半
  const toRight = smooth(-0.14, 0.14, tilt);
  const flicker = 1 - danger * (0.10 + 0.10 * Math.sin(t * 7.5)) - danger * 0.03 * Math.sin(t * 47);
  const power = Math.pow(danger, 0.8) * flicker;
  const lampR = power * toRight, lampL = power * (1 - toRight);
  if (lampR > 0.01) {
    g.globalAlpha = ga * lampR;
    drawLamp(g, e, left, top, dh);
  }
  if (lampL > 0.01) {
    g.globalAlpha = ga * lampL;
    g.save(); g.scale(-1, 1);
    drawLamp(g, e, left, top, dh);
    g.restore();
  }

  // 液体里一抹随晃动漂移的反光
  const gx = clamp(-tilt * 0.45 + Math.sin(t * 0.9) * 0.05, -0.5, 0.5) * o.end;
  g.save();
  g.globalAlpha = ga * 0.8;
  g.translate(gx, arcY(o, gx) + o.ri * 0.5);
  g.scale(o.u * 0.7, o.ri * 0.34);
  g.fillStyle = e.paints.gleam;
  g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
  g.restore();

  g.save();
  drawBubble(g, e, tilt, danger, t, Math.max(lampL, lampR) * smooth(0.45, 0.8, Math.abs(tilt)), ga);
  g.restore();

  g.globalAlpha = ga;
  const lamp=clamp(1-Math.abs(tilt)/.125,0,1),r=o.px;
  g.fillStyle=lamp>.5?'#95ffe0':'#f1c474';
  g.beginPath();g.moveTo(0,o.hh-7.6*r);g.lineTo(-3.2*r,o.hh-3*r);g.lineTo(3.2*r,o.hh-3*r);g.closePath();g.fill();
  g.drawImage(e.atlas, 0, e.row + e.tubeY, e.cw, e.tubeH, left, top + e.tubeY / e.scale, dw, e.tubeH / e.scale);
  g.restore();
}

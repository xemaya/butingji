// 第四场的结局：山口的夜里，渡鸦的大屏写着「无人受伤」，忽然传出山里的声音；山路上一只只手电亮起来
// 单独搭在很高的地方，和火箭互相看不见。一张画好的夜景，前面一块会变字的屏，几点手电
import { THREE, V, TAU, clamp, lerp, rnd, sm, mesh, box, at, cvTex } from '../kit.js';
import { bird } from './raven.js';
import { S as A } from './audio.js';

const O = V(0, 60, 0), PATH = [[7.6, .42], [6.5, .10], [5.6, -.22], [6.2, -.56], [5.0, -.82], [3.7, -1.10], [2.6, -1.58]]; // 山口往下的路
const SAY = { on: 1.5, type: 1.95, each: .15, lamp: 3.9, knock: 6.1, hear: 6.9 };   // 第几秒：屏花了、开始出字、一个字多久、手电、两声轻敲、回话
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const seed = s => () => (s = s * 16807 % 2147483647) / 2147483647;

function hills() { // 天、几层山、山脚一片黑房子
  return cv(1600, 800, (g, w, h) => {
    const R = seed(77), q = g.createLinearGradient(0, 0, 0, h); [[0, '#0a1530'], [.40, '#1b3157'], [.62, '#3a5478'], [.74, '#5f7690']].forEach(([a, b]) => q.addColorStop(a, b)); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(220,232,255,${.15 + R() * .6})`; const s = .6 + R() * 1.5; g.fillRect(R() * w, R() * h * .5, s, s); }
    const ridge = (y, a, n, c, k) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const u = x / w; g.lineTo(x, h * (y - a * (Math.sin(u * n + k) * .5 + Math.sin(u * n * 2.3 + k * 2) * .3 + Math.sin(u * n * 7.1 + k * 3) * .08) - .18 * a * sm(.55, 1, u) * 3)); } g.lineTo(w, h); g.closePath(); g.fillStyle = c; g.fill(); };
    ridge(.58, .13, 9, '#2c4362', 1.2); ridge(.66, .12, 7, '#1c2f49', 2.7); ridge(.76, .10, 6, '#122136', .4);
    g.strokeStyle = '#3d5470'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); PATH.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](w / 2 + x * 72, h / 2 - y * 72)); g.lineTo(w / 2 + 20, h * .86); g.stroke();
    g.fillStyle = '#0b1524'; g.fillRect(0, h * .84, w, h); for (let i = 0; i < 24; i++) { const x = R() * w, a = 40 + R() * 70, b = 20 + R() * 54; g.fillStyle = '#0d1828'; g.fillRect(x, h * .85 - b, a, b + 40); g.beginPath(); g.moveTo(x - 8, h * .85 - b); g.lineTo(x + a / 2, h * .85 - b - 18); g.lineTo(x + a + 8, h * .85 - b); g.fill(); }
  });
}
export class Night {
  constructor(lines) {
    this.line = lines.join(''); const R = this.root = new THREE.Group(); R.position.copy(O); const flat = (w, h, c, z, o = {}) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cvTex(c, 1, true), toneMapped: false, fog: false, depthTest: false, depthWrite: false, transparent: true, ...o }), false); m.position.z = z; m.renderOrder = 60; m.frustumCulled = false; R.add(m); return m; };
    this.bg = flat(1600 / 72, 800 / 72, hills(), -1.2); // 72 像素一格
    this.sc = cv(1024, 420, () => { }); this.scr = flat(6.6, 6.6 * 420 / 1024, this.sc, 0); this.scr.position.set(-2.5, .75, 0); this.scr.renderOrder = 62;
    const fr = flat(7.1, 3.25, cv(710, 325, (g, w, h) => { g.fillStyle = '#0b1016'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c3742'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#4b5966'; for (const x of [16, w - 24]) for (const y of [16, h - 24]) g.fillRect(x, y, 8, 8); }), -.05); fr.position.set(-2.5, .75, -.05); fr.renderOrder = 61;
    for (const x of [-4.8, -.2]) { const l = flat(.22, 3, cv(8, 64, (g, w, h) => { g.fillStyle = '#0d141b'; g.fillRect(0, 0, w, h); }), -.06); l.position.set(x, -2.2, -.06); l.renderOrder = 61; }
    const glow = cv(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.07, 'rgba(255,248,224,1)'); q.addColorStop(.16, 'rgba(255,216,140,.42)'); q.addColorStop(.45, 'rgba(255,200,120,.10)'); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    this.wash = flat(7, 1.5, cv(256, 128, (g, w, h) => { const q = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h); q.addColorStop(0, 'rgba(255,150,120,.42)'); q.addColorStop(1, 'rgba(255,150,120,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), .01, { blending: THREE.AdditiveBlending }); this.wash.position.set(-2.5, -1.62, .01); this.wash.renderOrder = 63;
    this.lamps = Array.from({ length: 11 }, (_, i) => { const m = flat(1, 1, glow, .1, { blending: THREE.AdditiveBlending, opacity: 0 }); m.renderOrder = 64; m.userData = { d: i * .30, s: rnd(9), k: rnd(.85, 1.15) }; return m; });
    this.cap = flat(6, .9, cv(800, 120, (g, w, h) => { g.font = '900 58px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = 'rgba(3,6,12,.95)'; g.strokeText('“唐工，听见了。”', w / 2, h / 2); g.fillStyle = '#fff4d2'; g.fillText('“唐工，听见了。”', w / 2, h / 2); }), .2, { opacity: 0 }); this.cap.renderOrder = 66; this.cap.position.set(0, -2.35, .2); this.state = ''; this.hit = {};
  }
  eye(h, t) { const s = Math.min(h.H / 6.3, h.W / 15.5) * (1.03 - .012 * Math.min(8, t)); this.cap.position.y = -h.H / s * .375; return { s: h.H / 6.3 * (1.03 - .012 * Math.min(8, t)), look: [O.x + .012 * t * 8 + (h.W / (h.H / 6.3) < 15 ? .4 : 0), O.y - .1, 0], x: h.W / 2, y: h.H / 2, n: [0, 0, 1] }; }
  once(k, on) { if (on && !this.hit[k]) return this.hit[k] = 1; return 0; }
  step(dt, t) {
    const T = SAY, n = Math.max(0, Math.floor((t - T.type) / T.each)), W = this.line.length, noise = t > T.on && t < T.type; if (this.once('noise', t > T.on)) { A.nz(.5, 2400, .6, .5, 500); A.tn(140, .4, .3, 'sawtooth', 60); }
    const st = noise ? 'n' + Math.floor(t * 24) : t < T.on ? 'a' : 'b' + Math.min(n, W) + (n < W ? '' : Math.sin(t * 5) > 0 ? '|' : ''); if (st !== this.state) { if (st[0] === 'b' && n <= W && n !== this.n_) { this.n_ = n; A.tn(280 + 50 * (n % 3), .09, .12, 'triangle', 250); } this.state = st; this.paint(st, Math.min(n, W), noise); }
    this.wash.material.color.set(t < T.type ? 0xffffff : 0x3fb8a0); this.wash.material.opacity = t < T.on ? .8 : noise ? rnd(.2, 1) : .35; this.lamps.forEach((m, i) => { const d = m.userData, u = t - T.lamp - d.d; if (u <= 0) return; if (!d.on) { d.on = 1; A.tn(1300 + 90 * i, .04, .05, 'triangle', 900); } const k = clamp((u * .10 + (this.lamps.length - i) * .055) * 1.0, 0, .98) * (PATH.length - 1), j = Math.floor(k), a = PATH[j], b = PATH[Math.min(PATH.length - 1, j + 1)], q = k - j; m.position.set(lerp(a[0], b[0], q), lerp(a[1], b[1], q) + .06 + .035 * Math.abs(Math.sin(t * 5 + d.s)), .1); m.material.opacity = clamp(u * 3) * (.82 + .18 * Math.sin(t * 7 + d.s)); m.scale.setScalar(.78 * d.k); });
    if (this.once('k1', t > T.knock) || this.once('k2', t > T.knock + .32)) { A.tn(190, .09, .5, 'sine', 90); A.nz(.03, 900, 2, .3); } this.cap.material.opacity = clamp((t - T.hear) * 4);
  }
  paint(st, n, noise) {
    const g = this.sc.getContext('2d'), w = 1024, h = 420; g.globalAlpha = 1; g.fillStyle = noise ? '#141a20' : st === 'a' ? '#3a0f0c' : '#0a1f1c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    if (noise) { for (let i = 0; i < 900; i++) { const v = Math.random() * 200 | 0; g.fillStyle = `rgb(${v},${v + 10},${v + 14})`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 60, 4); } }
    else { g.textAlign = 'left'; bird(g, 74, 62, 74, st === 'a' ? '#ff8a6a' : '#5c6f6a'); g.font = '700 40px "Noto Sans SC",sans-serif'; g.fillStyle = st === 'a' ? '#ff9a7a' : '#6f837d'; g.fillText('渡鸦矿业　通告', 126, 64); g.textAlign = 'center'; if (st === 'a') { g.font = '900 172px "Noto Sans SC",sans-serif'; g.fillStyle = '#ffe9da'; g.fillText('无人受伤', w / 2, 250); } else { g.textAlign = 'left'; g.font = '900 104px "Noto Sans SC",sans-serif'; g.fillStyle = '#e8fff2'; const s = this.line.slice(0, n), a = s.slice(0, 9), b = s.slice(9); g.fillText(a, 52, 190); g.fillText(b, 52, 322); } }
    g.fillStyle = 'rgba(0,0,0,.20)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); this.scr.material.map.needsUpdate = true;
  }
  dispose() { this.root.removeFromParent(); }
}

// 开场和收尾的几段小过场。一段就是一个场景加几句字幕，时间走游戏的 step，暂停就停，能跳过
//   ep.film = new Cut({ make, dur, lines: [[第几秒, 谁, 说什么]], cues: [[第几秒, f]] });   放完 film.over 为真，用完 dispose
import { THREE as T, TAU, clamp, lerp, sm, grp } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { Kit, block, disc, palette, paint, ink, decal, aureole, sides, IRON, NICKEL, INK } from './engine-panel.js';
import { seal } from './engine-seal.js';
import { medicine, order } from './engine-parcel.js';
import { makeLens } from './engine-grade.js';

export function caption(g, who, text, o = {}) {
  const w = G.w, h = G.h, z = h >= 470 ? 22 : 16, crow = who === '渡鸦', y = o.y ?? h - Math.max(30, h * .11); g.save(); g.textBaseline = 'middle'; g.font = `800 ${z}px "Noto Sans SC","PingFang SC",sans-serif`; const a = who ? g.measureText(who).width + 18 : 0, b = g.measureText(text).width + 26, x = (w - a - b) / 2;
  g.fillStyle = 'rgba(9,20,22,.90)'; g.beginPath(); g.roundRect(x, y - z, a + b, z * 2, 5); g.fill(); if (who) { g.fillStyle = crow ? '#8c2a1e' : '#c9a35a'; g.beginPath(); g.roundRect(x, y - z, a, z * 2, [5, 0, 0, 5]); g.fill(); g.fillStyle = crow ? '#ffe1cc' : '#1b1a12'; g.fillText(who, x + 9, y + 1); } g.fillStyle = '#fff1d2'; g.fillText(text, x + a + 13, y + 1); g.restore();
}
export class Cut {
  constructor(o) {
    Object.assign(this, { t: 0, over: false, cue: 0, ...o }); this.s = this.make(); G.hud.root.classList.add('post-flight'); G.hud.sayT = 0; G.shy = true;
    const b = this.skip = document.createElement('button'); b.className = 'h-cut-skip'; b.type = 'button'; b.textContent = '跳过'; b.hidden = true; b.addEventListener('click', () => { if (!G.paused) this.over = true; }); document.getElementById('app').appendChild(b);
  }
  step(dt) { this.t += dt; this.skip.hidden = this.t < .5; const C = this.cues || []; while (this.cue < C.length && C[this.cue][0] <= this.t) C[this.cue++][1](); if (this.t >= this.dur) this.over = true; }
  render(r) { this.s.render(r, G.w, G.h, this.t); }
  draw(g) { let l = null; for (const q of this.lines || []) if (this.t >= q[0]) l = q; if (l && l[2]) caption(g, l[1], l[2]); }
  sound(paused) { A.loop('wind', paused ? 0 : .22, 420); A.loop('hum', 0, 80); }
  dispose() { this.skip.remove(); G.hud.root.classList.remove('post-flight'); G.shy = false; this.s.dispose(); }
}
// 收拾一个场景：形状、材质、贴图连显存一起还掉
export function clean(scene, mats) { const set = new Set(Object.values(mats)); scene.traverse(o => { if (o.geometry) set.add(o.geometry); if (o.material) { set.add(o.material); if (o.material.map) set.add(o.material.map); } }); set.forEach(q => q.dispose()); scene.clear(); }

// 第一场开头：药箱落进货舱，两边的卡扣扣上；切到机库窗，一张停航令被风拍在玻璃上，印章缺一个角
export function makeNotice() {
  const m = palette(), hold = new Kit(m), scene = new T.Scene(), cam = new T.PerspectiveCamera(33, 1, 5, 4000); scene.background = new T.Color(0x0c1417);
  hold.put(0x222d30, block(1500, 760, 20), 0, 0, -120); for (let i = -9; i <= 9; i++) { hold.put(0x4d5a50, block(13, 700, 40, 3), i * 78, 0, -92); hold.put(0x6d7a69, block(5, 700, 6, 1), i * 78, 0, -69, 'metal'); for (let j = -4; j <= 4; j++) hold.bolt(i * 78, j * 66, -64, 1.1); } for (const k of sides) hold.put(0x3d4940, block(1500, 16, 44, 3), 0, k * 148, -88);
  hold.put(0x16202a, block(300, 30, 130, 6), 0, -58, 0); hold.put(0x5a666c, block(290, 9, 126, 3), 0, -43, 2, 'metal'); hold.put(0xb08a4c, block(284, 4, 4), 0, -46, 66, 'metal'); for (let i = -5; i <= 5; i++) hold.put(i % 2 ? 0x2a2620 : 0xc59c53, block(24, 9, 2), i * 25, -60, 66, 'paint', 0, 0, .1);
  for (const k of sides) { hold.put(IRON, block(20, 64, 60, 4), k * 100, -16, 0, 'metal'); hold.line(0x2f3a30, [[k * 160, 210, -40], [k * 130, 120, -46], [k * 128, 0, -50], [k * 170, -120, -46]], 6); }
  const bay = hold.done(), crate = medicine(m), arms = sides.map(k => { const a = new Kit(m); a.put(NICKEL, block(12, 52, 14, 3), 0, 26, 0, 'metal'); a.put(0x237f79, block(30, 12, 26, 3), -k * 9, 50, 0); a.put(0xe4b863, disc(5, 18, 14), 0, 2, 0, 'metal'); const o = a.done(); o.position.set(k * 86, -14, 24); return o; });
  const lamp = aureole(bay, 0, 150, -40, 520, 120, 0xffb562), one = grp(bay, crate, ...arms); lamp.value = .5;
  // 窗：窗框外头是阴天的停机坪，桨叶的影子慢慢扫过去
  const W = new Kit(m), back = new Kit(m); for (const k of sides) { W.put(0x3a4a49, block(26, 420, 46, 4), k * 232, 0, 0); W.put(0x5e716e, block(8, 420, 8, 2), k * 215, 0, 20, 'metal'); W.put(0x3a4a49, block(480, 26, 46, 4), 0, k * 150, 0); W.put(0x5e716e, block(470, 8, 8, 2), 0, k * 134, 20, 'metal'); W.put(0x23302f, block(420, 560, 40, 4), k * 450, 0, -8); for (let j = -3; j <= 3; j++) W.bolt(k * 232, j * 40, 26, 1.3); } W.put(0x3a4a49, block(10, 300, 24, 2), -88, 0, -2); W.put(0x23302f, block(1400, 200, 40, 4), 0, 262, -8); W.put(0x23302f, block(1400, 200, 40, 4), 0, -262, -8);
  back.put(0x6d8286, block(1500, 460, 4), 0, 90, -420, 'bulb'); back.put(0x44585a, block(1500, 90, 4), 0, -110, -416, 'bulb'); back.put(0x2f3f3f, block(1500, 190, 4), 0, -200, -412, 'bulb'); for (const [c, y0, z, q] of [[0x4c6165, 20, -418, 1.7], [0x33474a, -30, -414, 4.1]]) { const ridge = new T.Shape(); ridge.moveTo(-700, -200); for (let x = -700; x <= 700; x += 22) ridge.lineTo(x, y0 + 46 * Math.sin(x * .011 + q) + 22 * Math.sin(x * .031 + q * 3) + 9 * Math.sin(x * .083 + q) + 5 * Math.sin(x * .19)); ridge.lineTo(700, -200); ridge.closePath(); back.put(c, new T.ShapeGeometry(ridge), 0, 0, z, 'bulb'); }
  const blade = new Kit(m); blade.put(0x161c1c, block(26, 330, 8, 4), 0, 165, 0); blade.put(0x161c1c, block(26, 330, 8, 4), 0, -165, 0); blade.put(0x8a7a42, block(27, 34, 9, 3), 0, 306, 0); blade.put(0x8a7a42, block(27, 34, 9, 3), 0, -306, 0); blade.put(0x2a3434, disc(34, 30, 28), 0, 0, 10); const prop = blade.done(); prop.position.set(-150, -30, -250);
  const page = new T.Group(); decal(page, order(), 0, 0, 0, 226, 218); page.children[0].material.side = T.DoubleSide; const two = grp(W.done(), back.done(), prop, page); two.position.x = 4000;
  const key = new T.DirectionalLight(0xffeccf, 2.2), rim = new T.DirectionalLight(0x9cd6f0, 2), bulb = new T.PointLight(0xffb865, 60000, 700, 2); key.position.set(.4, .9, .7); rim.position.set(-.7, .4, .2); scene.add(one, two, key, rim, bulb, new T.HemisphereLight(0xc7e0ea, 0x8a7a60, 1.25)); const lens = makeLens(scene, cam);
  return {
    render(r, w, h, t) {
      cam.aspect = w / h; const wide = Math.max(1, 1.75 / cam.aspect), c = t - 2.5; one.visible = c < 0; two.visible = c >= 0; if (c < 0) {
        const f = clamp(t / .95), y = t < .95 ? lerp(190, 0, f * f) : 7 * Math.exp(-(t - .95) * 7) * Math.abs(Math.sin((t - .95) * 15)); crate.position.set(0, y - 2, 22); crate.scale.setScalar(1.12); crate.rotation.z = (1 - f) * .05; arms.forEach((a, i) => { const k = sides[i], q = sm(1.15 + i * .28, 1.40 + i * .28, t); a.rotation.z = k * lerp(-1.25, .62, q); }); bulb.position.set(-60 + t * 30, 120, 170); const d = 560 * wide - 60 * t; cam.position.set(30 - 10 * t, 46 - 4 * t, d); cam.lookAt(0, -2, 0);
      } else {
        prop.rotation.z = t * .7; const f = sm(0, .42, c), s = Math.exp(-Math.max(0, c - .42) * 3.4); page.position.set(lerp(330, 22, f), lerp(120, -8, f), lerp(150, 26, f)); page.rotation.set((1 - f) * 1.1 + .10 * s * Math.sin(c * 26), (1 - f) * -1.4 + .16 * s * Math.sin(c * 21), .05 + (1 - f) * .9 + .012 * Math.sin(c * 9)); bulb.position.set(4000 - 90, 70, 210); const q = sm(.9, 2.9, c), d = lerp(540, 330, q) * wide; cam.position.set(4000 + lerp(0, 52, q), lerp(0, -26, q), d); cam.lookAt(4000 + lerp(0, 52, q), lerp(0, -26, q), 0);
      } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); lens.render(r, t);
    }, dispose() { lens.dispose(); clean(scene, m); },
  };
}

// 第三场的备件箱。spill 假：开场掀开盖子，滚出来一颗石头；真：结尾箱子翻倒，石头底下压着一张渡鸦的出库单
function slip() {
  return paint(620, 430, g => {
    const c = g.createLinearGradient(0, 0, 620, 430); c.addColorStop(0, '#d9c8a4'); c.addColorStop(.4, '#f3e7c8'); c.addColorStop(1, '#cbb68e'); g.fillStyle = c; g.fillRect(0, 0, 620, 430); g.strokeStyle = '#615341'; g.lineWidth = 3; g.strokeRect(18, 18, 584, 394);
    ink(g, '渡鸦货仓', 46, 62, 34, '#5a3426', 'left'); ink(g, '出 库 单', 310, 128, 66, '#3f261f', 'center', 900); g.fillStyle = '#5b5447'; g.fillRect(44, 180, 532, 3); ink(g, '品名　碎石　四十公斤', 46, 226, 34, '#3d3024', 'left'); ink(g, '送往　山谷邮路', 46, 286, 34, '#3d3024', 'left'); ink(g, '　　　备件箱', 46, 336, 34, '#3d3024', 'left'); seal(g, 484, 312, 84, '#a03822');
  });
}
export function makeCrate(spill) {
  const m = palette(), scene = new T.Scene(), cam = new T.PerspectiveCamera(33, 1, 5, 4000), wall = new Kit(m), box = new Kit(m), top = new Kit(m), W = 196, H = 92, D = 118, wood = [0x7d5f3b, 0x8c6b43, 0x6f5433]; scene.background = new T.Color(0x0c1417);
  wall.put(0x222d30, block(1500, 760, 20), 0, 0, -150); for (let i = -9; i <= 9; i++) { wall.put(0x4d5a50, block(13, 700, 40, 3), i * 78, 0, -122); for (let j = -4; j <= 4; j++) wall.bolt(i * 78, j * 66, -98, 1.1); } wall.put(0x3d4940, block(1500, 16, 44, 3), 0, 150, -118); wall.put(0x19242a, block(1500, 26, 260, 6), 0, -H / 2 - 14, 0); wall.put(0x5a666c, block(1490, 7, 254, 3), 0, -H / 2 - 3, 0, 'metal'); wall.put(0xb08a4c, block(1490, 4, 4), 0, -H / 2 - 8, 128, 'metal');
  for (let j = 0; j < 4; j++) { const y = -H / 2 + 12 + j * 23; for (const k of sides) { box.put(wood[(j + k + 3) % 3], block(W, 21, 7, 2), 0, y, k * D / 2); box.put(wood[(j + k + 4) % 3], block(7, 21, D, 2), k * W / 2, y, 0); } } box.put(0x4a3826, block(W, 6, D), 0, -H / 2 + 3, 0); for (const k of sides) for (const j of sides) { box.put(IRON, block(16, H + 3, 13, 2), k * (W / 2 - 3), 0, j * D / 2, 'metal'); for (const y of sides) box.bolt(k * (W / 2 - 3), y * 33, j * D / 2 + 8, 1.2); }
  for (let i = 0; i < 5; i++) top.put(wood[i % 3], block(W + 8, 7, D / 5 - 1.5, 2), 0, 0, D / 10 + i * D / 5); for (const k of sides) top.put(IRON, block(14, 10, D + 2, 2), k * 66, 1, D / 2, 'metal');
  const rock = (r, s) => { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * .16 + s) * Math.sin(y * .19 + s * 2) + .08 * Math.sin(z * .3 + s * 5); p.setXYZ(i, x * k, y * k * .84, z * k); } g.computeVertexNormals(); const q = new Kit(m); q.put([0x6d706a, 0x7c776c, 0x5c625f][s % 3], g, 0, 0, 0); return q.done(); };
  const shell = box.done(), lid = top.done(), crate = grp(shell, lid), rocks = []; decal(shell, paint(420, 130, g => { g.fillStyle = '#d8cda9'; g.fillRect(0, 0, 420, 130); g.strokeStyle = '#5a4a30'; g.lineWidth = 5; g.strokeRect(9, 9, 402, 112); ink(g, '备件箱', 210, 68, 78, '#3a2c1c', 'center', 900); }), 0, 4, D / 2 + 4.4, 104, 32); lid.position.set(0, H / 2 + 4, -D / 2);
  const N = spill ? 9 : 7; for (let i = 0; i < N; i++) { const r = 17 + i * 7 % 10, o = rock(r, i + 1); o.userData = { r, x: -66 + i % 4 * 42 + (i > 3 ? 20 : 0), z: i > 3 ? -22 : 24, y: H / 2 - 20 - i % 3 * 5, w: 1 + i * .37 }; rocks.push(o); }
  const paper = new T.Group(); decal(paper, slip(), 0, 0, 0, 158, 110); paper.children[0].material.side = T.DoubleSide; paper.visible = false; const tilt = grp(crate), root = grp(wall.done(), tilt, ...rocks, paper), key = new T.DirectionalLight(0xffeccf, 2.3), rim = new T.DirectionalLight(0x9cd6f0, 2), bulb = new T.PointLight(0xffb865, 70000, 760, 2); key.position.set(.4, .9, .7); rim.position.set(-.7, .5, .2); scene.add(root, key, rim, bulb, new T.HemisphereLight(0xc7e0ea, 0x8a7a60, 1.25)); const lens = makeLens(scene, cam);
  return {
    render(r, w, h, t) {
      cam.aspect = w / h; const wide = Math.max(1, 1.75 / cam.aspect), hum = Math.sin(t * 43) * .5; if (!spill) {
        const q = sm(.45, .95, t); lid.rotation.x = -2.05 * q - .10 * Math.exp(-Math.max(0, t - .95) * 6) * Math.sin(t * 30) * q; crate.position.y = hum * .5; rocks.forEach((o, i) => { const u = o.userData; o.position.set(u.x, u.y, u.z); o.rotation.set(u.w, u.w * 2, u.w * 3); if (!i) { const a = clamp((t - 1.15) / .42), b = clamp((t - 1.57) / .3), c = sm(1.87, 3, t); o.position.set(lerp(u.x, -30, a) + 58 * c, a < 1 ? u.y + 44 * Math.sin(a * Math.PI * .62) : lerp(u.y + 42, -H / 2 + u.r * .8, b * b) + (c > 0 && c < .3 ? 7 * Math.sin(c / .3 * Math.PI) : 0), lerp(u.z, 84, a) + 18 * b + 10 * c); o.rotation.set(u.w + a * 2.4 + b * 1.5, u.w, u.w - c * 2.6); } });
        const k = sm(0, 2.2, t); cam.position.set(lerp(70, -6, k), lerp(150, 96, k), lerp(560, 430, k) * wide); cam.lookAt(-4, lerp(2, -16, k), 0); bulb.position.set(-70, 150, 170);
      } else {
        // 箱子绕右下角翻倒；石头跟着往右滚出去；底下那张单子滑出来，立起来给人看
        const q = clamp((t - .25) / .62), a = q * q * -1.45 + (t > .87 ? .10 * Math.exp(-(t - .87) * 7) * Math.sin((t - .87) * 26) : 0); crate.position.set(-W / 2, H / 2, 0); tilt.position.set(W / 2 - 40, -H / 2, 0); tilt.rotation.z = a; lid.rotation.x = -2.1 * sm(.5, .9, t);
        rocks.forEach((o, i) => { const u = o.userData, s = clamp((t - .62 - i * .045) / .95), e = 1 - (1 - s) ** 3, x0 = u.x - 40, c = Math.cos(a), n = Math.sin(a), px = x0 - (W / 2 - 40), py = u.y + H / 2, bx = W / 2 - 40 + px * c - py * n, by = -H / 2 + px * n + py * c; o.position.set(lerp(bx, 110 + (i % 5) * 34 - (i > 4 ? 30 : 0), e), lerp(by, -H / 2 + u.r * .8, Math.min(1, s * 1.9)), lerp(u.z, (i % 3 - 1) * 46 + 20, e)); o.rotation.set(u.w + e * 3, u.w, -e * 5); });
        const p = sm(1.05, 1.5, t), z = sm(1.7, 2.35, t); paper.visible = t > 1; paper.position.set(lerp(lerp(60, 20, p), 0, z), lerp(-H / 2 + 6 + p, 12, z), lerp(lerp(20, 92, p), 168, z)); paper.rotation.set(lerp(-1.5, -.10, z), 0, lerp(.35, -.035, z)); const k = sm(0, 1.4, t); cam.position.set(lerp(-10, 34, k) * (1 - z), lerp(120, 96, k) * (1 - z * .72), lerp(560, 510, k) * wide * (1 - z * .12)); cam.lookAt(lerp(-30, 40, k) * (1 - z), lerp(0, -8, k) + 14 * z, 0); bulb.position.set(-60 + 80 * k, 160, 240);
      } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); lens.render(r, t);
    }, dispose() { lens.dispose(); clean(scene, m); },
  };
}

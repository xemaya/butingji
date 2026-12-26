// 铜圈：每台机器里都藏着一只，正面刻乌鸦和一个字母。从 V8 的 js/v8/parts.js 里拆出来，字母传进来就行
//   const r = makeRing('W', .33)      正面朝 +z，外圈半径约 .97 × .33，中间的孔是外圈的三成六。r.children[0] 是网格，env 换了要重接就设它的 material.envMap
//   ringTex(k)                        只要贴图时用：col 底色 nrm 法线 rgh 粗糙
import { THREE, TAU, clamp, lerp, cvTex, ext, hole, disc, mesh, grp } from './kit.js';
// 先画一张高低图（亮的凸，暗的凹），再算出法线和颜色
export const CROW = 'M3 25 C9 15 18 11 29 11 C35 3 50 2 58 11 C64 19 74 23 85 30 C98 38 109 48 124 63 L110 60 L118 71 L101 64 L105 73 L89 66 C84 68 80 69 76 69 L78 82 L87 86 L69 86 L74 83 L71 70 L64 70 L63 82 L70 86 L53 86 L59 83 L58 69 C45 65 36 54 34 43 L28 42 L32 37 L26 35 L29 31 L10 34 L25 27 C17 25 10 25 3 25 Z';
export function ringTex(k = 'K', n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), s = n / 512, R = 256; g.scale(s, s); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const arc = (r, w, v) => { g.beginPath(); g.arc(R, R, r, 0, TAU); g.lineWidth = w; g.strokeStyle = v; g.stroke(); }; arc(243, 20, '#c8c8c8'); arc(98, 14, '#c8c8c8'); arc(226, 5, '#404040'); arc(111, 5, '#404040');
  g.fillStyle = '#b4b4b4'; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; if (Math.abs(Math.sin(a)) > .62) continue; g.beginPath(); g.arc(R + Math.cos(a) * 170, R + Math.sin(a) * 170, 4.2, 0, TAU); g.fill(); } // 两边一圈小点
  g.fillStyle = '#1c1c1c'; g.save(); g.translate(R - 74, 33); g.scale(1.17, 1.17); g.fill(new Path2D(CROW)); g.strokeStyle = '#8a8a8a'; g.lineWidth = 2.6; g.lineCap = 'round'; for (const d of ['M50 30 C62 33 78 42 98 57', 'M46 38 C57 42 70 49 86 59', 'M45 47 C53 52 62 56 73 61']) g.stroke(new Path2D(d)); g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(43, 15.5, 2.9, 0, TAU); g.fill(); g.restore();
  g.fillStyle = '#1c1c1c'; g.font = '900 118px "Noto Serif SC","Songti SC",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, R, R + 176);
  const src = g.getImageData(0, 0, n, n).data; let H = new Float32Array(n * n), T; for (let i = 0; i < n * n; i++) H[i] = src[i * 4] / 255; const F = H.slice(); for (let q = 0; q < 2; q++) { T = H.slice(); for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += T[y * n + x + j] + T[(y + j) * n + x]; H[y * n + x] = v / 10; } }
  let r = 9; const rn = () => (r = r * 16807 % 2147483647) / 2147483647, W = new Float32Array(n * n); for (let i = 0; i < 260; i++) { let x = rn() * n, y = rn() * n; const a = rn() * TAU, l = 10 + rn() * 60, v = (rn() - .6) * .10; for (let j = 0; j < l; j++) { x += Math.cos(a); y += Math.sin(a); const p = (y | 0) * n + (x | 0); if (x > 0 && y > 0 && x < n && y < n) W[p] += v; } }
  const out = f => { const q = document.createElement('canvas'); q.width = q.height = n; const w = q.getContext('2d'), im = w.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = y * n + x, o = f(x, y, p); im.data.set([o[0] * 255, o[1] * 255, o[2] * 255, 255], p * 4); } w.putImageData(im, 0, 0); return q; }, h = (x, y) => H[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)];
  const col = cvTex(out((x, y, p) => { const d = clamp((.50 - F[p]) * 2.6), e = clamp((H[p] - .5) * 2), w = W[p], b = 1 + e * .16 + w; return [lerp(.90, .20, d) * b, lerp(.585, .10, d) * b, lerp(.43, .07, d) * b]; }), 1, true), nrm = cvTex(out((x, y) => { const a = (h(x - 1, y) - h(x + 1, y)) * 3.4, b = (h(x, y + 1) - h(x, y - 1)) * 3.4; return [clamp(.5 + a * .5), clamp(.5 + b * .5), .86]; })), rgh = cvTex(out((x, y, p) => { const v = clamp(.34 + (.5 - F[p]) * .9 - W[p] * 1.2, .22, .85); return [v, v, v]; }));
  return { col, nrm, rgh };
}
export function makeRing(k = 'K', R = .15) {
  const t = ringTex(k), g = ext(hole(disc(.97), 0, 0, .35), .22, .03, 72), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); g.translate(0, 0, -.11); g.scale(R, R, R);
  const m = new THREE.MeshStandardMaterial({ map: t.col, normalMap: t.nrm, roughnessMap: t.rgh, metalness: 1, roughness: 1, envMapIntensity: 2.2 }); m.normalScale.set(1.1, 1.1); const o = mesh(g, m); return grp(o);
}

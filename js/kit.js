// 小工具：数学、几何拼装、程序纹理、材质
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);
export const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt)), mod = (a, n) => ((a % n) + n) % n;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const box = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.02, h / 2.02, d / 2.02));
export const cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
export const tube = (pts, r, n = 24, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, m);
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
export const mg = list => mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
export const ext = (shape, depth, bevel = .012, seg = 40) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg });
export const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
export const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const grp = (...c) => { const g = new THREE.Group(); c.forEach(x => g.add(x)); return g; };

// 齿轮轮廓：r 节圆半径，n 齿数
export function gearPts(r, n, h = .036) { const p = []; for (let i = 0; i < n; i++) for (const [u, k] of [[-.30, -1], [-.16, 1], [.16, 1], [.30, -1]]) { const a = (i + u) / n * TAU, q = r + h * k; p.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); } return p; }
export const hole = (s, x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); return s; };
export const disc = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };

// ---- 纹理 ----
function noise(size, f0, oct, seed = 1) {
  const out = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= .55) { const L = new Float32Array(f * f); let s = seed * 9301 + o * 49297; for (let i = 0; i < L.length; i++) { s = (s * 16807 + 11) % 2147483647; L[i] = s / 2147483647; } tot += amp; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, i = u | 0, j = v | 0, a = u - i, b = v - j, A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b), g = (p, q) => L[(q % f) * f + p % f]; out[y * size + x] += amp * lerp(lerp(g(i, j), g(i + 1, j), A), lerp(g(i, j + 1), g(i + 1, j + 1), A), B); } }
  return out.map(v => v / tot);
}
export function tex(size, fn, rep = 1, srgb) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size); for (let i = 0; i < size * size; i++) { const v = fn(i % size, i / size | 0, i); for (let k = 0; k < 3; k++) im.data[i * 4 + k] = (Array.isArray(v) ? v[k] : v) * 255; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return cvTex(c, rep, srgb); }
export function cvTex(c, rep = 1, srgb) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

export function materials() {
  const n1 = noise(256, 4, 6, 3), n2 = noise(256, 32, 3, 7), n3 = noise(256, 8, 5, 11);
  const smudge = tex(256, (x, y, i) => clamp(.55 + (n1[i] - .5) * 1.1 + (n2[i] - .5) * .25)), cast = tex(256, (x, y, i) => n2[i] * .7 + n1[i] * .3, 3), wrinkle = tex(256, (x, y, i) => Math.abs(n2[i] - .5) * 2.4 + .1, 4);
  const grime = tex(256, (x, y, i) => { const g = clamp(1 - sm(.46, .72, n3[i]) * .55 - (n2[i] - .5) * .2); return [g, g * .985, g * .96]; }, 1, true), brushed = tex(256, (x, y) => .45 + .4 * n2[(y * 7 % 256) * 256 + (x >> 6)], 2);
  const s = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness, roughness, roughnessMap: smudge, envMapIntensity: 1 }, o));
  return {
    steel: s(0xc9ced0, 1, .34, { bumpMap: brushed, bumpScale: .25 }), bright: s(0xe6eaea, 1, .2), dark: s(0x2c3234, .9, .52, { bumpMap: cast, bumpScale: .4 }), black: s(0x14181a, .35, .62, { bumpMap: wrinkle, bumpScale: 1.1 }),
    cast: s(0x9ba19d, .75, .62, { bumpMap: cast, bumpScale: 1.1, map: grime }), alu: s(0xc3c9c6, 1, .4, { map: grime, bumpMap: cast, bumpScale: .3 }), enamel: s(0x44605c, .25, .46, { map: grime, bumpMap: cast, bumpScale: .35 }),
    copper: s(0xd07a4a, 1, .3, { map: grime }), brass: s(0xd9b25a, 1, .32), red: s(0xa3231a, .1, .55), rubber: s(0x101213, 0, .7), ceramic: s(0xf0ece2, 0, .2, { roughnessMap: null }), exhaust: s(0x8a5c46, .95, .48, { map: grime, bumpMap: cast, bumpScale: .5 }),
    zinc: s(0x6d7332, .2, .66, { map: grime, bumpMap: cast, bumpScale: .3 }), wood: s(0x6b3a1c, 0, .5), yellow: new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0xffc400, emissiveIntensity: 1.1, roughness: .5 }), glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .04, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 2.2 }),
  };
}

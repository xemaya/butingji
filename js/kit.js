// 小工具：数学、几何拼装、程序纹理、材质
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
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

// ---- 烘焙好的模型和贴图 ----
// 模型是 tools/blender 生成的 .json：meshopt 压缩后转 base64，每个零件一份顶点加若干摆放矩阵。贴图先上小图，大图后台再换
export const phone = (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches);
async function bytes(url, on) { const r = await fetch(url); if (!r.ok) throw Error(`${url} ${r.status}`); if (!r.body || !on) { const b = await r.arrayBuffer(); on && on(b.byteLength); return new Uint8Array(b); } const L = [], d = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await d.read(); if (done) break; L.push(value); n += value.length; on(value.length); } const o = new Uint8Array(n); n = 0; for (const x of L) { o.set(x, n); n += x.length; } return o; }
export async function loadMesh(url, on) {
  const j = JSON.parse(new TextDecoder().decode(await bytes(url, on))); await MeshoptDecoder.ready; const s = atob(j.b), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); let k = 0; const cut = n => b.subarray(k, k += n), D = MeshoptDecoder, P = new Uint8Array(j.v * 8), N = new Uint8Array(j.v * 8), U = new Uint8Array(j.v * 4), I = new Uint8Array(j.i * 4), L = new Uint8Array(j.l * 4);
  D.decodeVertexBuffer(P, j.v, 8, cut(j.s[0])); D.decodeVertexBuffer(N, j.v, 8, cut(j.s[1]), 'OCTAHEDRAL'); D.decodeVertexBuffer(U, j.v, 4, cut(j.s[2])); j.i && D.decodeIndexBuffer(I, j.i, 4, cut(j.s[3])); D.decodeIndexBuffer(L, j.l, 4, cut(j.s[4])); j.P = new Uint16Array(P.buffer); j.N = new Int16Array(N.buffer); j.U = new Uint16Array(U.buffer); j.I = new Uint32Array(I.buffer); j.L = new Uint32Array(L.buffer); delete j.b; return j;
}
const flat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
// 把一个节点的所有零件拼成一份几何体。索引前半段是细模，后半段是粗模：影子和手机远景画后半段
export function nodeGeo(j, name, keep, g = new THREE.BufferGeometry()) {
  const L = j.nodes[name].p.filter(q => !keep || keep(q)), pr = L.map(q => j.prims[q.g]); let v = 0, i = 0, l = 0; L.forEach((q, a) => { const n = q.t ? q.t.length : 1; v += pr[a].n * n; i += pr[a].c * n; l += pr[a].d * n; });
  const p = new Float32Array(v * 3), m = new Int16Array(v * 3), u = new Uint16Array(v * 2), h = new Uint8Array(v), x = new Uint32Array(i + l); let vo = 0, io = 0, lo = i;
  L.forEach((q, a) => { const r = pr[a], ht = q.m === 'barrel' ? 255 : q.m === 'cast' ? 215 : 0; for (const t0 of q.t || [0]) { const t = t0 || flat, dt = t[0] * (t[5] * t[10] - t[6] * t[9]) - t[1] * (t[4] * t[10] - t[6] * t[8]) + t[2] * (t[4] * t[9] - t[5] * t[8]);
    for (let e = 0; e < r.n; e++) { const s = (r.v + e) * 4, X = j.P[s] * r.s + r.o[0], Y = j.P[s + 1] * r.s + r.o[1], Z = j.P[s + 2] * r.s + r.o[2], A = j.N[s], B = j.N[s + 1], C = j.N[s + 2], w = (vo + e) * 3; for (let c = 0; c < 3; c++) { const g = c * 4; p[w + c] = t[g] * X + t[g + 1] * Y + t[g + 2] * Z + t[g + 3]; m[w + c] = clamp(t[g] * A + t[g + 1] * B + t[g + 2] * C, -32767, 32767); } u[(vo + e) * 2] = j.U[(r.v + e) * 2]; u[(vo + e) * 2 + 1] = j.U[(r.v + e) * 2 + 1]; h[vo + e] = ht; }
    for (const [S, o, n, w] of [[j.I, r.i, r.c, io], [j.L, r.l, r.d, lo]]) for (let e = 0; e < n; e += 3) { x[w + e] = S[o + e] - r.v + vo; x[w + e + 1] = S[o + e + (dt < 0 ? 2 : 1)] - r.v + vo; x[w + e + 2] = S[o + e + (dt < 0 ? 1 : 2)] - r.v + vo; } vo += r.n; io += r.c; lo += r.d; } });
  g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u.map(q => q * 4), 2, true)); if (h.some(q => q)) g.setAttribute('aH', new THREE.BufferAttribute(h, 1, true)); g.setIndex(new THREE.BufferAttribute(v < 65536 ? new Uint16Array(x) : x, 1)); g.userData.hi = i ? [0, i] : [0, l]; g.userData.lo = [i, l]; g.computeBoundingSphere(); g.setDrawRange(...g.userData.hi); return g;
}
// 画影子一律用粗模；userData.far 为真时主画面也用粗模
export const lod = o => { const g = o.geometry; o.onBeforeShadow = () => g.setDrawRange(...g.userData.lo); o.onBeforeRender = () => g.setDrawRange(...(o.userData.far ? g.userData.lo : g.userData.hi)); return o; };
export const part = (g, m, cast = true) => { const o = mesh(g, m, cast); return g.userData.lo ? lod(o) : o; };
const bmp = async (url, on) => createImageBitmap(new Blob([await bytes(url, on)], { type: 'image/webp' }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
export class Atlas { // 一套三张：底色、(遮蔽,粗糙,金属)、法线
  constructor(dir, id) { this.dir = dir; this.id = id; this.t = {}; for (const k of ['base', 'orm', 'nrm']) { const t = this.t[k] = new THREE.Texture(); t.flipY = false; t.anisotropy = phone ? 2 : 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (k === 'base') t.colorSpace = THREE.SRGBColorSpace; } }
  async put(tag, on, ks = ['base', 'orm', 'nrm']) { await Promise.all(ks.map(async k => { const b = await bmp(`${this.dir}/${this.id}_${k}${tag}.webp`, on), t = this.t[k]; t.dispose(); t.image = b; (this.at = this.at || {})[k] = tag; t.onUpdate = () => { t.onUpdate = null; b.close && b.close(); }; t.needsUpdate = true; })); }
  again() { return Promise.all(Object.entries(this.at || {}).map(([k, tag]) => this.put(tag, null, [k]))); }
}
// 细部纹理：颗粒法线加划痕，铺在图集上面，凑近看也不糊
let det; export const detail = () => { if (det) return det; const n = 256, a = noise(n, 32, 4, 5), b = noise(n, 8, 5, 17), s = new Float32Array(n * n); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 150; i++) { let x = R() * n, y = R() * n; const w = R() * TAU, l = 12 + R() * 90, k = .25 + R() * .75; for (let e = 0; e < l; e++) { s[(mod(y | 0, n)) * n + mod(x | 0, n)] = Math.max(s[(mod(y | 0, n)) * n + mod(x | 0, n)], k); x += Math.cos(w + e * .003); y += Math.sin(w + e * .003); } } const h = (x, y) => a[mod(y, n) * n + mod(x, n)]; det = tex(n, (x, y) => [clamp(.5 + (h(x - 1, y) - h(x + 1, y)) * 2.2), clamp(.5 + (h(x, y - 1) - h(x, y + 1)) * 2.2), clamp(b[y * n + x] * .8 + s[y * n + x] * .5)], 1); det.anisotropy = 4; return det; };
// 图集材质。heat 发红、flash 缸内火光、vary 打散九份重复的脏污；o 里的 uniforms 每个实例可以单独改
export function pbr(at, o = {}) {
  const u = { dt: { value: detail() }, uHeat: { value: new THREE.Color(0) }, uFlash: { value: 0 }, uY: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSeed: { value: 0 }, uGlow: { value: new THREE.Color(0) }, uFrost: { value: 0 } }; const m = new THREE.MeshStandardMaterial({ map: at.t.base, normalMap: at.t.nrm, roughnessMap: at.t.orm, metalnessMap: at.t.orm, aoMap: at.t.orm, roughness: 1, metalness: 1, envMapIntensity: 1, ...(o.mat || {}) }); m.u = u; m.defines = { ...m.defines, ...(o.heat ? { HEAT: 1 } : {}), ...(o.vary ? { VARY: 1 } : {}), ...(o.flash ? { FLASH: 1 } : {}) };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vO,vQ,vX,vY;varying vec4 vI;uniform float uFlash,uY,uSeed;
#ifdef HEAT
attribute float aH;varying float vH;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
vO=position;vQ=normal;
#ifdef USE_INSTANCING
mat3 iN=normalMatrix*mat3(instanceMatrix);vX=iN[0];vY=iN[1];
#ifdef USE_INSTANCING_COLOR
vI=vec4(instanceColor,0.);
#else
vI=vec4(0.);
#endif
#else
vX=normalMatrix[0];vY=normalMatrix[1];vI=vec4(uSeed,uFlash,uY,0.);
#endif
#ifdef HEAT
vH=aH;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D dt;uniform vec3 uHeat,uTint,uGlow;varying vec3 vO,vQ,vX,vY;varying vec4 vI;
vec3 bnc(float a,vec3 k){return max(vec3(a),((a*(2.0404*k-.3324)-4.7951*k+.6417)*a+2.7552*k+.6903)*a);} // 缝里的光在亮金属之间来回弹，不会全黑
#ifdef HEAT
varying float vH;uniform float uFrost;
#endif`).replace('#include <color_fragment>', '').replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb*=uTint;vec3 aQ=abs(vQ),dE;vec2 dq;if(aQ.z>.6){dq=vO.xy;dE=vY;}else if(aQ.y>aQ.x){dq=vO.xz;dE=cross(vX,vY);}else{dq=vO.yz;dE=cross(vX,vY);}vec3 dD=texture2D(dt,dq*3.4).rgb;float vV=0.;
#ifdef VARY
vV=texture2D(dt,vO.xy*.17+vec2(vI.x*.37,vI.x*.61+vO.z*.11)).b+texture2D(dt,vO.zy*.43+vI.x*.23).b-1.05;diffuseColor.rgb*=1.-clamp(vV*1.1,-.12,.42);
#endif`).replace('#include <normal_fragment_maps>', `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.,dS=texture2D(dt,dq*vec2(.55,9.5)+vec2(.31,.17)).rgb;float sM=metalnessFactor*(1.-smoothstep(.30,.50,roughnessFactor));
roughnessFactor=clamp(roughnessFactor+mix((dD.b-.5)*.20,(dS.b-.5)*.17+(dD.b-.5)*.05,sM)+vV*.16,.07,1.);mapN.xy+=(dD.xy-.5)*mix(.36*smoothstep(.2,.6,roughnessFactor),.03,sM);normal=normalize(tbn*mapN+dE*(dS.y-.5)*.11*sM);
#ifdef HEAT
if(uFrost>.01){float fN=texture2D(dt,dq*.55).b*.55+dD.b*.45,fR=smoothstep(.98-uFrost*.92,1.22-uFrost*.92,fN+.30)*step(.05,vH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.72,.78)+dD.b*.18,fR*.86);roughnessFactor=mix(roughnessFactor,.72,fR);metalnessFactor*=1.-fR*.92;}
#endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance+=uGlow;
#ifdef HEAT
float hO=texture2D(aoMap,vAoMapUv).r;totalEmissiveRadiance+=uHeat*vH*mix(1.35,.7,hO)*mix(1.25,.34,smoothstep(.43,.68,length(vO.xz)))*(.5+.8*smoothstep(1.8,3.2,vO.y))*(1.-vV*.9);
#endif
#ifdef FLASH
float fY=vO.y+vI.z,fI=smoothstep(.47,.425,length(vO.xz))*step(vO.z,.36)*smoothstep(1.9,3.25,fY)*smoothstep(3.32,3.24,vO.y+vI.z);totalEmissiveRadiance+=mix(vec3(.55,.085,.012),vec3(1.05,.40,.10),vI.y)*vI.y*fI*fI*(.2+2.2*diffuseColor.rgb);
#endif`).replace('#include <aomap_fragment>', `float ambientOcclusion=texture2D(aoMap,vAoMapUv).r;reflectedLight.indirectDiffuse*=bnc(ambientOcclusion,diffuseColor.rgb);reflectedLight.indirectSpecular*=bnc(computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),ambientOcclusion,material.roughness),material.specularColor);
float mS=mix(1.,ambientOcclusion,.6);reflectedLight.directDiffuse*=mS;reflectedLight.directSpecular*=mS*mix(.55,1.,ambientOcclusion);`); }; m.customProgramCacheKey = () => 'pbr' + (o.heat ? 'h' : '') + (o.vary ? 'v' : '') + (o.flash ? 'f' : ''); return m;
}

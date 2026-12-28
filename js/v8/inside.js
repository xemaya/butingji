// 看穿时才露出来的东西：车头里五个会动的零件、缸体里的五根水道，还有那只铜圈。全在这里用代码做，不进图集
import { THREE, V, TAU, clamp, lerp, cyl, tube, ext, hole, disc, lathe, gearPts, mg, at, grp, mesh, cvTex } from '../kit.js';
import L from './layout.js';
import { G } from './game.js';
import { BK } from './space.js';

const Z = V(0, 0, 1), X = V(-1, 0, 0), ring = (r, R, d, b = .008) => ext(hole(disc(R), 0, 0, r), d, b, 48), up = BK(0, 0, 1, 0);

// ---------- 铜圈 ----------
// 先画一张高低图（亮的凸，暗的凹），再算出法线和颜色。k 是字母，别的机器换一个字母就能用
const CROW = 'M3 25 C9 15 18 11 29 11 C35 3 50 2 58 11 C64 19 74 23 85 30 C98 38 109 48 124 63 L110 60 L118 71 L101 64 L105 73 L89 66 C84 68 80 69 76 69 L78 82 L87 86 L69 86 L74 83 L71 70 L64 70 L63 82 L70 86 L53 86 L59 83 L58 69 C45 65 36 54 34 43 L28 42 L32 37 L26 35 L29 31 L10 34 L25 27 C17 25 10 25 3 25 Z';
export function ringTex(k = 'L62', n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), s = n / 512, R = 256; g.scale(s, s); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const arc = (r, w, v) => { g.beginPath(); g.arc(R, R, r, 0, TAU); g.lineWidth = w; g.strokeStyle = v; g.stroke(); }; arc(243, 20, '#c8c8c8'); arc(98, 14, '#c8c8c8'); arc(226, 5, '#404040'); arc(111, 5, '#404040');
  g.fillStyle = '#b4b4b4'; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; if (Math.abs(Math.sin(a)) > .62) continue; g.beginPath(); g.arc(R + Math.cos(a) * 170, R + Math.sin(a) * 170, 4.2, 0, TAU); g.fill(); } // 两边一圈小点
  g.fillStyle = '#1c1c1c'; g.save(); g.translate(R - 74, 33); g.scale(1.17, 1.17); g.fill(new Path2D(CROW)); g.strokeStyle = '#8a8a8a'; g.lineWidth = 2.6; g.lineCap = 'round'; for (const d of ['M50 30 C62 33 78 42 98 57', 'M46 38 C57 42 70 49 86 59', 'M45 47 C53 52 62 56 73 61']) g.stroke(new Path2D(d)); g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(43, 15.5, 2.9, 0, TAU); g.fill(); g.restore();
  g.fillStyle = '#1c1c1c'; g.font = '900 78px "Noto Serif SC","Songti SC",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, R, R + 157,220);
  const src = g.getImageData(0, 0, n, n).data; let H = new Float32Array(n * n), T; for (let i = 0; i < n * n; i++) H[i] = src[i * 4] / 255; const F = H.slice(); for (let q = 0; q < 2; q++) { T = H.slice(); for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += T[y * n + x + j] + T[(y + j) * n + x]; H[y * n + x] = v / 10; } }
  let r = 9; const rn = () => (r = r * 16807 % 2147483647) / 2147483647, W = new Float32Array(n * n); for (let i = 0; i < 260; i++) { let x = rn() * n, y = rn() * n; const a = rn() * TAU, l = 10 + rn() * 60, v = (rn() - .6) * .10; for (let j = 0; j < l; j++) { x += Math.cos(a); y += Math.sin(a); const p = (y | 0) * n + (x | 0); if (x > 0 && y > 0 && x < n && y < n) W[p] += v; } }
  const out = f => { const q = document.createElement('canvas'); q.width = q.height = n; const w = q.getContext('2d'), im = w.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = y * n + x, o = f(x, y, p); im.data.set([o[0] * 255, o[1] * 255, o[2] * 255, 255], p * 4); } w.putImageData(im, 0, 0); return q; }, h = (x, y) => H[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)];
  const col = cvTex(out((x, y, p) => { const d = clamp((.50 - F[p]) * 2.6), e = clamp((H[p] - .5) * 2), w = W[p], b = 1 + e * .16 + w; return [lerp(.90, .20, d) * b, lerp(.585, .10, d) * b, lerp(.43, .07, d) * b]; }), 1, true), nrm = cvTex(out((x, y) => { const a = (h(x - 1, y) - h(x + 1, y)) * 3.4, b = (h(x, y + 1) - h(x, y - 1)) * 3.4; return [clamp(.5 + a * .5), clamp(.5 + b * .5), .86]; })), rgh = cvTex(out((x, y, p) => { const v = clamp(.34 + (.5 - F[p]) * .9 - W[p] * 1.2, .22, .85); return [v, v, v]; }));
  return { col, nrm, rgh };
}
export function makeRing(k = 'L62', R = .15) {
  const t = ringTex(k), g = ext(hole(disc(.97), 0, 0, .35), .22, .03, 72), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); g.translate(0, 0, -.11); g.scale(R, R, R);
  const m = new THREE.MeshStandardMaterial({ map: t.col, normalMap: t.nrm, roughnessMap: t.rgh, metalness: 1, roughness: 1, envMapIntensity: 2.2 }); m.normalScale.set(1.1, 1.1); const o = mesh(g, m); return grp(o);
}

export class Inside {
  constructor(root, env) {
    const S = (color, metalness, roughness, k = 1.7) => { const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: env, envMapIntensity: k }); this.M.push(m); return m; }; this.M = []; this.root = root; this.ph = 0; this.mode = '';
    const al = S(0xd9dde0, .85, .34), st = S(0xaeb6ba, .9, .30), dk = S(0x3b4448, .5, .5), br = S(0xd6a24c, .95, .30), pl = S(0x9db4b4, 0, .55, 1.3), rb = S(0x24211e, 0, .8, .9), rd = S(0xe2683f, 0, .5, 1.2), I = this.I = {}, inner = k => L.inner[k]; // 都朝车头那一面，自己绕 z 轴转
    const spot = (k, ...c) => { const g = I[k] = grp(...c); g.position.set(...inner(k).slice(0, 3)); g.quaternion.setFromUnitVectors(Z, X); g.scale.setScalar(k === 'pump' ? 1.32 : 1.13); g.visible = false; root.add(g); return g; };
    // 张紧轮：六个孔，边上一点红，转没转一眼看得出来
    { const w = disc(.262); for (let i = 0; i < 6; i++) hole(w, Math.cos(i / 6 * TAU) * .155, Math.sin(i / 6 * TAU) * .155, .047); const s = this.idl = grp(mesh(mg([at(ext(w, .05, .008), 0, 0, 0), at(ring(.225, .27, .10), 0, 0, -.02)]), st), mesh(at(cyl(.062, .15, 6), 0, 0, .05, TAU / 4), dk), mesh(at(cyl(.026, .03, 16), 0, .206, .062, TAU / 4), rd)); spot('belt', s); }
    // 水泵叶轮：七片弯叶子；中间的螺母单独转
    { const b = []; for (let i = 0; i < 7; i++) { const s = new THREE.Shape(), a = [], c = []; for (let j = 0; j <= 10; j++) { const u = j / 10, r = lerp(.085, .325, u), t = -u * 1.05, w = .021 * (1 - u * .35) / r; a.push([r, t + w]); c.unshift([r, t - w]); } [...a, ...c].forEach(([r, t], j) => s[j ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r)); b.push(at(ext(s, .10, .005, 4), 0, 0, .03, 0, 0, i / 7 * TAU)); } this.van = grp(mesh(mg([...b, at(cyl(.345, .035, 48), 0, 0, 0, TAU / 4), at(cyl(.10, .13, 24), 0, 0, .06, TAU / 4)]), al)); this.vnut = grp(mesh(at(cyl(.062, .07, 6), 0, 0, .15, TAU / 4), br), mesh(at(cyl(.013, .02, 10), .036, 0, .188, TAU / 4), dk)); spot('vane', this.van, this.vnut); }
    // 节温器：一片圆门，开的时候侧过去，后面透出水的亮光
    { this.flap = grp(mesh(mg([at(cyl(.200, .022, 40), 0, 0, 0, TAU / 4), at(cyl(.060, .06, 20), 0, 0, 0, TAU / 4)]), br)); this.glow = new THREE.Mesh(new THREE.CircleGeometry(.205, 32), new THREE.MeshBasicMaterial({ color: 0x3fb6cf, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.position.z = -.12; spot('therm', mesh(mg([at(ring(.212, .265, .09), 0, 0, -.045), at(cyl(.018, .50, 10), 0, 0, 0)]), st), this.flap, this.glow); }
    // 风扇：六片，卡住时叶片里夹着一块轮胎皮
    { const b = []; for (let i = 0; i < 6; i++) { const s = new THREE.Shape(); s.moveTo(.09, -.045); s.bezierCurveTo(.2, -.09, .36, -.12, .45, -.09); s.quadraticCurveTo(.475, .03, .44, .10); s.bezierCurveTo(.32, .09, .2, .07, .09, .045); b.push(at(ext(s, .014, .004, 12), 0, 0, 0, .52, 0, i / 6 * TAU)); } this.fan = grp(mesh(mg(b), pl), mesh(mg([at(cyl(.115, .10, 32), 0, 0, .01, TAU / 4)]), dk), mesh(at(cyl(.03, .03, 16), 0, .06, .065, TAU / 4), rd)); spot('fan', this.fan); }
    this.chunk = I.chunk = grp(mesh(mg([at(new THREE.TorusGeometry(.15, .052, 8, 16, 1.9), 0, 0, 0, 0, 0, .6), ...Array.from({ length: 6 }, (_, i) => { const a = .75 + i * .31; return at(new THREE.BoxGeometry(.045, .03, .10), Math.cos(a) * .20, Math.sin(a) * .20, 0, 0, 0, a); })]), rb)); this.chunk.scale.setScalar(1.1); this.chunk.visible = false; root.add(this.chunk);
    // 机油泵：两只咬着的齿轮，一正一反
    { const gear = m => { const s = new THREE.Shape(gearPts(.128, 9, .022)); return grp(mesh(ext(hole(s, 0, 0, .032), .11, .006, 4), m), mesh(at(cyl(.030, .15, 20), 0, 0, .055, TAU / 4), dk), mesh(at(cyl(.017, .02, 12), .078, 0, .122, TAU / 4), rd)); }; this.g0 = gear(st); this.g1 = gear(br); this.g0.position.x = -.132; this.g1.position.x = .132; const h = new THREE.Shape(); h.absarc(-.132, 0, .185, TAU / 4, TAU * .75, false); h.absarc(.132, 0, .185, -TAU / 4, TAU / 4, false); spot('pump', mesh(at(ext(h, .03, .006), 0, 0, -.05), dk), this.g0, this.g1); }
    this.front = ['belt', 'vane', 'therm', 'fan', 'pump'];
    // 水道：五根透明的管子，水泡往上走
    const gl = this.gl = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec3 a,b;void main(){vec4 p=modelViewMatrix*vec4(position,1.);a=normalize(normalMatrix*normal);b=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 a,b;void main(){float f=1.-abs(dot(normalize(a),normalize(b)));gl_FragColor=vec4(vec3(.16,.52,.62)*(.10+.95*f*f),1.);}' });
    const T0 = .78, T1 = 1.90, tg = L.port.map(x => { const q = new THREE.CylinderGeometry(L.portR * .82, L.portR * .82, T1 - T0, 28, 1, true); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up)); const c = BK(0, x, (T0 + T1) / 2, L.portO); q.translate(c.x, c.y, c.z); return q; }); this.pipes = new THREE.Mesh(mg(tg), gl); this.pipes.visible = false; this.pipes.renderOrder = 3; root.add(this.pipes);
    this.nb = 11; this.bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: 0xbfeef6, metalness: 0, roughness: .15, envMap: env, envMapIntensity: 1.6, emissive: 0x2f8ea4, emissiveIntensity: .9 }), this.nb * L.port.length); this.M.push(this.bub.material); this.bub.frustumCulled = false; this.bub.visible = false; root.add(this.bub); this.T0 = T0; this.T1 = T1;
    this.ring = makeRing(); this.M.push(this.ring.children[0].material); this.ring.children[0].material.envMap = env; this.ring.visible = false; root.add(this.ring); this.lie = new THREE.Quaternion().setFromUnitVectors(Z, up);
  }
  env(t) { for (const m of this.M) { m.envMap = t; m.needsUpdate = true; } } // 显存被收走以后重新接上
  show(mode) { this.mode = mode; for (const k of this.front) this.I[k].visible = mode === 'front'; this.pipes.visible = this.bub.visible = mode === 'bank'; this.chunk.visible = false; this.ring.visible = false; }
  get solid() { return new Set([...this.front.map(k => this.I[k]), this.chunk, this.ring, this.pipes, this.bub]); }
  frame(dt) {
    const f = G.faults.find(q => q.see && !q.done), k = f ? f.inner : null, t = G.now, I = this.I, p = f && f.p || 0; if (this.mode !== 'front') for (const n of this.front) I[n].visible = !!f && !f.hid && n === k; // 找到以后，坏的那个留在原位，修好才收起来
    this.chunk.visible = k === 'fan' && (this.mode === 'front' || !f.hid); if (this.chunk.visible && !(G.held === f)) { this.chunk.position.copy(f.hole()); this.chunk.rotation.set(.3, -1.2, Math.sin(t * 19) * .05); }
    if (!this.mode && !f && !this.ring.visible) return; const s = this.ph += dt * Math.max(.3, G.slow) * 9, sh = Math.sin(t * 37), q = .15 + .85 * p;
    this.van.rotation.z = -(this.vz = (this.vz || 0) + dt * Math.max(.3, G.slow) * 9 * (k === 'vane' ? p : 1)); this.vnut.rotation.z = -s * 1.3; I.vane.rotation.x = 0; this.van.position.set(k === 'vane' ? sh * .010 * (1 - p) : 0, 0, 0);
    this.idl.rotation.z = (this.iz = (this.iz || 0) + dt * Math.max(.3, G.slow) * 9 * (k === 'belt' ? p * .9 + .06 : 1)); this.idl.rotation.x = k === 'belt' ? Math.sin(t * 11) * .16 * (1 - p) : 0; this.idl.position.y = k === 'belt' ? Math.sin(t * 17) * .018 * (1 - p) : 0;
    this.flap.rotation.y = k === 'therm' ? p * 1.15 + sh * .012 : .72 + .48 * Math.sin(s * .75); this.glow.material.opacity = clamp(Math.abs(Math.sin(this.flap.rotation.y)) - .1) * .95;
    this.fan.rotation.z = k === 'fan' ? .35 + Math.sin(t * 23) * .035 : -s * 1.15; const pz = this.pz = (this.pz || 0) + dt * Math.max(.3, G.slow) * 9 * (k === 'pump' ? clamp(p * 1.3 - .1) : 1), jt = k === 'pump' ? sh * .02 * (1 - p) : 0; this.g0.rotation.z = pz + jt; this.g1.rotation.z = -pz + jt + TAU / 18;
    if (this.mode === 'bank') { // 水泡：一根堵着，堵的地方以上什么都没有
      const o = this.o ||= new THREE.Object3D(), n = this.nb; for (let i = 0; i < L.port.length; i++) for (let j = 0; j < n; j++) { const a = (s * .055 + j / n + i * .37) % 1, bad = k === i, w = Math.sin(j * 7.3 + i * 3.1), top = bad ? 1.33 : this.T1 - .03, y = bad ? Math.min(top - (j % 4) * .045, lerp(this.T0, top + .25, a)) : lerp(this.T0 + .03, top, a), r = (.026 + .020 * Math.abs(Math.sin(j * 4.7))) * Math.min(1, a * 8, (1 - a) * 8 + (bad ? 1 : 0)); o.position.copy(BK(0, L.port[i] + w * .07 + Math.sin(t * 3 + j) * .008, y, L.portO + Math.cos(j * 5.1) * .06)); o.scale.setScalar(Math.max(1e-4, r)); o.updateMatrix(); this.bub.setMatrixAt(i * n + j, o.matrix); } this.bub.instanceMatrix.needsUpdate = true;
      this.ring.visible = true; this.ring.position.copy(BK(0, L.port[k ?? 1], 1.42, L.portO)); this.ring.quaternion.copy(this.lie); this.ring.rotateX(.42 + Math.sin(t * 2.2) * .03); this.ring.scale.setScalar(.95);
    }
  }
}

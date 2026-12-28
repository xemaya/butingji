// 船外的东西，全用几何体和代码画：渡鸦的黑色遥控艇（没有舷窗，没有人）、救援队的小艇、撞歪的门、倒下的架子、沟沿和排污管
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, V, TAU, clamp, lerp, damp, rnd, mg, at, cyl, cvTex } from '../kit.js';
import { dawn, surveyVessel } from '../clock/harbour.js';
import { CROW } from './parts.js';

const box = (w, h, d, r = .02) => r < .012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.02, h / 2.02, d / 2.02)); // 圆角只倒一道，省面
const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: .9, ...o });
const glow = (r, g, b, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), ...o });
const add = (p, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; p.add(o); return o; };
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return cvTex(c, 1, true); };
export const crow = (col = '#e8e4d4', bg = null) => cv(256, 180, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 180); } g.translate(8, 2); g.scale(1.9, 1.9); g.fillStyle = col; g.fill(new Path2D(CROW)); });

// ---------- 黑艇：头朝右，长两米多。红灯、撞角、两只涵道 ----------
export class Rover {
  constructor(root) {
    const o = this.o = new THREE.Group(), hull = std(0x16191c, .55, .38), dark = std(0x0a0c0d, .3, .6), ram = std(0xb01c10, .3, .45), S = [];
    add(o, mg([at(new THREE.CapsuleGeometry(.40, 1.35, 5, 16), 0, 0, 0, 0, 0, Math.PI / 2), at(box(.9, .22, .62, .06), -.10, .40, 0), at(box(.10, .55, .06, .02), -.72, .55, 0), ...[-1, 1].map(k => at(cyl(.045, 1.5, 8), 0, -.52, k * .26, 0, 0, Math.PI / 2)), ...[-.45, .45].flatMap(x => [-1, 1].map(k => at(cyl(.03, .22, 6), x, -.42, k * .26)))]), hull);
    add(o, mg([-1, 1].map(k => at(new THREE.TorusGeometry(.24, .055, 5, 14), -1.12, .02, k * .34, 0, Math.PI / 2, 0))), dark); this.fan = [-1, 1].map(k => { const q = add(o, mg([0, 1, 2].map(i => at(box(.02, .40, .07, .01), 0, 0, 0, i * TAU / 6, 0, 0))), dark); q.position.set(-1.12, .02, k * .34); return q; });
    add(o, mg([at(cyl(.30, .16, 16, .20), 1.16, 0, 0, 0, 0, -Math.PI / 2), at(box(.10, .10, .80, .03), 1.10, 0, 0)]), ram); add(o, new THREE.SphereGeometry(.05, 10, 8), glow(9, .7, .3)).position.set(-.10, .56, .26); this.lamp = add(o, cyl(.13, .05, 16), glow(5, 5.6, 6)); this.lamp.position.set(.86, .30, .30);
    const d = add(o, new THREE.PlaneGeometry(.52, .37), new THREE.MeshBasicMaterial({ map: crow(), transparent: true, depthWrite: false })); d.position.set(-.18, .02, .415); this.x = -99; this.t = -1; o.visible = false; root.add(o);
  }
  // 从左边冲过来撞上 hit 这一点再退走。撞上的那一刻调 f
  ram(hit, f) { this.hit = hit; this.f = f; this.t = 0; this.o.visible = true; this.o.position.set(hit.x - 9, hit.y + .5, hit.z); }
  step(dt) {
    for (const q of this.fan) q.rotation.x += dt * 26; if (this.t < 0) return; const o = this.o.position, h = this.hit, T = .85, a = this.t; this.t += dt; const X = h.x - 1.28;
    if (this.t < T) { const k = (this.t / T) ** 1.7; o.x = lerp(X - 7.5, X, k); o.y = h.y + .4 * (1 - k); this.o.rotation.z = -.05 * (1 - k); } else { if (a < T) this.f(); const k = this.t - T; o.x = X - 2.6 * k - 1.6 * k * k; o.y = h.y + .3 * k; this.o.rotation.z = .16 * Math.exp(-k * 2) * Math.sin(k * 9); if (k > 2.4) { this.t = -1; this.o.visible = false; } }
  }
}
// ---------- 救援队的小艇：橙色，靠在船尾接口上。撞掉以后翻着沉下去 ----------
export class Dinghy {
  constructor(root, p) {
    const o = this.o = new THREE.Group(), or = std(0xff5a10, .1, .5, { emissive: 0x7a2400, emissiveIntensity: .35 }), wh = std(0xeeeade, .1, .5), dk = std(0x22282c, .4, .5);
    add(o, mg([at(new THREE.CapsuleGeometry(.42, .60, 5, 16), 0, 0, 0, 0, 0, Math.PI / 2)]), or); add(o, mg([at(new THREE.TorusGeometry(.425, .035, 6, 22), -.12, 0, 0, 0, Math.PI / 2, 0), at(cyl(.24, .34, 18), .62, 0, 0, 0, 0, Math.PI / 2)]), wh); add(o, mg([at(cyl(.05, .5, 8), -.70, 0, 0, 0, 0, Math.PI / 2), at(box(.05, .55, .05, .01), -.86, 0, 0)]), dk);
    this.win = add(o, new THREE.CircleGeometry(.17, 20), glow(1.6, 1.2, .5)); this.win.position.set(.06, .06, .425); o.position.copy(p); this.p0 = p.clone(); this.t = -1; root.add(o);
  }
  tear() { this.t = 0; this.win.material.color.setRGB(.05, .05, .05); }
  step(dt) { if (this.t < 0) return; this.t += dt; const k = this.t, o = this.o; o.position.set(this.p0.x - .5 * Math.min(1, k * 2) - .1 * k, this.p0.y - .55 * k * k - .1 * k, this.p0.z - .2 * k); o.rotation.z = .9 * k; o.rotation.x = .4 * k; o.visible = k < 4; }
}
// ---------- 撞歪的门、手轮、倒下的架子 ----------
export function jammed(root, p, a = .5) { const o = new THREE.Group(), m = std(0x7d8a8e, .8, .4), r = std(0xc2210f, .2, .5, { emissive: 0x500800, emissiveIntensity: .8 }); add(o, mg([at(box(.13, .74, .10, .01), 0, 0, 0, 0, 0, .34), at(box(.10, .50, .08, .01), .10, -.10, .04, 0, 0, -.5)]), m); add(o, mg([at(box(.07, .56, .04, .01), 0, 0, .10, 0, 0, .78), at(box(.07, .56, .04, .01), 0, 0, .10, 0, 0, -.78)]), r); o.position.copy(p); o.rotation.z = a; root.add(o); return o; }
export function wheel(root, p) { const o = new THREE.Group(), m = std(0xd0240f, .1, .4, { emissive: 0x5a0a00, emissiveIntensity: .7 }); add(o, mg([new THREE.TorusGeometry(.15, .028, 8, 26), ...[0, 1, 2].map(i => at(cyl(.016, .29, 6), 0, 0, 0, 0, 0, i * Math.PI / 3)), at(cyl(.045, .10, 12), 0, 0, -.02, Math.PI / 2, 0, 0)]), m); o.scale.z = .5; o.position.copy(p); root.add(o); return o; }
export function rack(root, p) { const o = new THREE.Group(), f = std(0x9aa3a6, .8, .35), b = std(0x23282c, .2, .5), y = std(0xffb81a, .1, .5, { emissive: 0x5a3800, emissiveIntensity: .6 }); add(o, mg([at(box(.86, .05, .24, .01), 0, .17, 0), at(box(.86, .05, .24, .01), 0, -.17, 0), at(box(.05, .39, .24, .01), -.42, 0, 0), at(box(.05, .39, .24, .01), .42, 0, 0)]), f); add(o, mg([-.26, 0, .26].map(x => at(box(.20, .27, .20, .02), x, 0, 0))), b); add(o, mg([-.26, 0, .26].map(x => at(box(.20, .05, .21, .01), x, .08, 0))), y); o.scale.z = .4; o.position.copy(p); root.add(o); return o; }
export function ladder(root, p, h = .9) { const o = add(root, mg([...[-1, 1].map(k => at(box(.022, h, .03, .004), k * .15, 0, 0)), ...Array.from({ length: Math.floor(h / .17) }, (_, i) => at(box(.29, .024, .03, .004), 0, h / 2 - .08 - i * .17, 0))]), std(0xd9a321, .3, .5, { emissive: 0x3a2600, emissiveIntensity: .5 })); o.position.copy(p); return o; }
// ---------- 沟沿和海底：船底硌在沟沿上，坐标以支点为原点 ----------
export function seabed(root) {
  const g = new THREE.PlaneGeometry(56, 9, 120, 20), p = g.attributes.position, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }, no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = t => t * t * (3 - 2 * t); return lerp(lerp(hash(i, j), hash(i + 1, j), q(u)), lerp(hash(i, j + 1), hash(i + 1, j + 1), q(u)), q(v)); };
  g.rotateX(-Math.PI / 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.exp(-((x + .2) ** 2) / 1.6), s = clamp((x - .5) / 3.4), l = clamp((-x - .8) / 5); p.setY(i, -.95 + r * .95 - s * s * (3 - 2 * s) * 1.9 - l * .5 + (no(x * 1.3 + 9, z * 1.3 + 5) - .5) * .5 * (1 - r * .7) + (no(x * 4 + 3, z * 4) - .5) * .16 * (1 - r * .5) - (z > 3.9 ? 7 : 0)); } g.computeVertexNormals(); const o = add(root, g, std(0x34433f, 0, .95, { flatShading: true })); o.position.z = -1.6; return o;
}
// ---------- 排污管：竖着的大口，前面剖开，看得见爪子伸进去多深。里面的绿水会越来越清 ----------
export class Outfall {
  constructor(root, x, y) { // x y 是管口正中，在支点坐标里
    const o = this.o = new THREE.Group(), R = .62, H = 4.2, iron = std(0x6b3a1c, .4, .7, { side: THREE.DoubleSide }), rim = std(0xc9b48a, .6, .4), in_ = std(0x1c2420, .2, .8, { side: THREE.DoubleSide }); o.position.set(x, y, .10); root.add(o); this.R = R;
    add(o, at(new THREE.CylinderGeometry(R, R, H, 28, 1, true, Math.PI / 2, Math.PI), 0, -H / 2, 0), in_); add(o, mg([at(new THREE.TorusGeometry(R, .085, 10, 30, Math.PI), 0, 0, 0, -Math.PI / 2, 0, 0), ...[-1, 1].map(k => at(box(.13, H, .16, .02), k * R, -H / 2, .02))]), rim); add(o, mg([-1, 1].flatMap(k => [0, 1, 2].map(i => at(cyl(.045, .10, 8), k * R, -.16 - i * .50, .12, Math.PI / 2, 0, 0)))), std(0x2c3230, .8, .4));
    const w = this.w = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 }, j: { value: 0 } }, vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'in vec2 u;out vec4 o;uniform float t,k,j;void main(){float y=u.y,s=sin(u.x*9.+t*1.7+sin(y*7.-t*2.6))*.5+.5,e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);vec3 a=mix(vec3(.10,.17,.17),vec3(.16,1.25,.10),k);float r=smoothstep(1.,.96,y);o=vec4(a*(.40+.55*s*k+j*.7),(.30+.44*k)*mix(e,1.,.75)*mix(1.,.9,r));}' });
    const q = add(o, new THREE.PlaneGeometry(R * 1.96, H), w); q.position.set(0, -H / 2, .16); q.renderOrder = 3;
    // 冒出来的脏水：一群往上飘的绿点，越冲越少
    const n = 170, a = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { a.set([rnd(-1, 1), Math.random(), rnd(-1, 1)], i * 3); s[i] = rnd(.5, 1.5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: w.uniforms.t, k: w.uniforms.k, j: w.uniforms.j, px: { value: 1 } }, vertexShader: 'in float s;out float a;uniform float t,k,j,px;void main(){float y=fract(position.y+t*(.10+.32*j)*s),r=.42+y*(.9+.5*j);vec3 p=vec3(position.x*r+sin(t*s+y*6.)*.12,-.1+y*(2.1+1.6*j),position.z*.3+.2);a=step(fract(s*7.3),k)*(1.-y)*smoothstep(0.,.1,y);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.10+.10*s)*(1.+y)*projectionMatrix[1][1]/-m.z;}', fragmentShader: 'in float a;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vec3(.12,.85,.10)*smoothstep(1.,.2,d)*a*.55,1.);}' });
    const p = new THREE.Points(g, this.pm); p.frustumCulled = false; p.renderOrder = 4; o.add(p); this.jet = 0;
    // 贴在管壁深处的漆：外面一层救援队的编号，刮开露出乌鸦
    this.tag = add(o, new THREE.PlaneGeometry(.66, .46), new THREE.MeshBasicMaterial({ map: crow('#14100c', '#c9b48a'), color: 0xd8d8d8 })); this.tag.position.set(0, -1.02, -.30); this.skin = add(o, new THREE.PlaneGeometry(.80, .56), new THREE.MeshBasicMaterial({ map: label(), color: 0xe0e0e0 })); this.skin.position.set(0, -1.02, -.26);
  }
  step(dt, left, px) { const u = this.w.uniforms; u.t.value += dt * (1 + this.jet * 2); u.k.value = left; u.j.value = this.jet = damp(this.jet, this.flush > 0 ? 1 : 0, 3, dt); if (this.flush > 0) this.flush -= dt; this.pm.uniforms.px.value = px; }
}
const label = () => cv(256, 180, g => { g.fillStyle = '#e8651a'; g.fillRect(0, 0, 256, 180); g.fillStyle = '#f6f2e6'; g.fillRect(0, 66, 256, 74); g.fillStyle = '#1c2224'; g.font = '900 62px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('救援 07', 128, 104); });
// 夹出来的东西：一管绿水，或者一块翻起来的漆皮
export function vial(root) { const o = new THREE.Group(); add(o, cyl(.085, .34, 16), glow(.25, 2.4, .2, { transparent: true, opacity: .92 })); add(o, mg([at(cyl(.10, .05, 16), 0, .19, 0), at(cyl(.10, .05, 16), 0, -.19, 0)]), std(0xd8dcdc, .9, .3)); o.visible = false; root.add(o); return o; }
export function flake(root) { const o = new THREE.Group(), a = add(o, new THREE.PlaneGeometry(.62, .44), new THREE.MeshBasicMaterial({ map: label(), color: 0xe0e0e0 })), b = add(o, new THREE.PlaneGeometry(.30, .21), new THREE.MeshBasicMaterial({ map: crow('#14100c', '#c9b48a') })); b.position.set(.16, -.12, .01); b.rotation.z = -.3; a.rotation.z = .1; o.visible = false; root.add(o); return o; }
// ---------- 第三场：样本箱（三个锁扣、一条滑轨）、黑艇放出来的钩子和缆绳、旧锚、岩头 ----------
export class Crate {
  constructor(root, p, slide = true) {
    this.p0 = p.clone(); if (slide) { const rail = add(root, mg([at(box(1.9, .05, .07, .01), .42, -.30, -.10), at(box(1.9, .05, .07, .01), .42, -.30, .14), at(box(.06, .62, .10, .01), -.74, -.52, .02, 0, 0, -.75), at(box(.07, .12, .34, .01), 1.34, -.26, .02)]), std(0x9aa4a6, .8, .35)); rail.position.copy(p); }
    const o = this.o = new THREE.Group(); o.position.copy(p); root.add(o); add(o, mg([at(box(.66, .42, .34, .05), 0, 0, 0)]), std(0xff6a14, .1, .5, { emissive: 0x6a2000, emissiveIntensity: .5 })); add(o, mg([at(box(.70, .05, .38, .01), 0, .13, 0), at(box(.70, .05, .38, .01), 0, -.17, 0), at(new THREE.TorusGeometry(.10, .022, 5, 10, Math.PI), 0, .21, 0)]), std(0xeae6d8, .2, .45));
    add(o, box(.40, .19, .02, .01), std(0x0c1412, .2, .4)).position.z = .175; add(o, mg([-.14,-.038].map(x=>at(cyl(.036,.15,8),x,-.02,.19))),glow(.25,2.3,.2));
    // 样本箱里带的是前一场取出的两管绿水，以及撕下的双层漆标。
    const sample=flake(o);sample.position.set(.116,-.013,.203);sample.scale.setScalar(.29);sample.visible=true;
    this.clip = [-.24, 0, .24].map(x => { const q = add(o, mg([at(box(.09, .13, .05, .01), 0, 0, 0), at(box(.05, .05, .08, .01), 0, -.02, 0)]), std(0xffc21a, .4, .35, { emissive: 0x6a4200, emissiveIntensity: .8 })); q.position.set(x, .15, .21); return q; }); this.v = []; this.x = 0;
  }
  get top() { return this.o.position.clone().add(V(.02, .33, .04)); }
  pop(i) { const q = this.clip[i]; if (q) this.v[i] = V(rnd(-.8, .2), rnd(1.6, 2.2), rnd(.8, 1.4)); } // 崩掉一个锁扣
  step(dt) { this.clip.forEach((q, i) => { const v = this.v[i]; if (!v) return; v.y -= dt * 4; q.position.addScaledVector(v, dt); q.rotation.x += dt * 9; q.rotation.z += dt * 7; if (q.position.y < -5) q.visible = false; }); const j = this.jig || 0, t = this.t = (this.t || 0) + dt; this.o.position.x = this.p0.x + this.x * 1.02 + j * .045 * Math.sin(t * 37); this.o.position.y = this.p0.y + j * .03 * Math.sin(t * 43); this.o.rotation.z = -.10 * Math.min(1, this.x * 3) * (this.pull || 0) + j * .13 * Math.sin(t * 21) - .17 * (this.sag || 0); } // jig 船歪了，箱子在架上晃；sag 崩掉几个锁扣，歪下去几份
}
export function hook(root) { const o = new THREE.Group(), m = std(0xd8dcde, .85, .3), r = std(0xd0240f, .1, .4, { emissive: 0x5a0a00, emissiveIntensity: .8 }); add(o, mg([at(new THREE.TorusGeometry(.13, .036, 6, 14, 4.1), 0, -.13, 0, 0, 0, -2.5), at(cyl(.036, .20, 8), 0, .08, 0), at(new THREE.ConeGeometry(.045, .10, 7), -.122, -.075, 0, 0, 0, .25)]), m); add(o, mg([at(cyl(.07, .12, 10), 0, .20, 0)]), r); o.visible = false; root.add(o); return o; }
export function cable(root) { const g = cyl(.022, 1, 6); g.translate(0, .5, 0); const o = add(root, g, std(0x1a1d20, .5, .5, { emissive: 0x3a0a04, emissiveIntensity: .6 })), up = V(0, 1, 0); o.visible = false; o.span = (a, b, thin = 1) => { o.visible = true; const d = b.clone().sub(a), l = d.length() || .01; o.position.copy(a); o.quaternion.setFromUnitVectors(up, d.divideScalar(l)); o.scale.set(thin, l, thin); }; return o; }
export function anchor(root, p) { const o = new THREE.Group(), m = std(0x8a4a26, .35, .8, { emissive: 0x1e0c04, emissiveIntensity: .6 }); add(o, mg([at(box(.12, 1.15, .10, .02), 0, .10, 0), at(cyl(.045, .74, 8), 0, .52, 0, 0, 0, Math.PI / 2), at(new THREE.TorusGeometry(.13, .035, 6, 14), 0, .80, 0), at(new THREE.TorusGeometry(.44, .062, 6, 14, Math.PI * .92), 0, -.02, 0, 0, 0, Math.PI * 1.04), ...[-1, 1].map(k => at(new THREE.ConeGeometry(.13, .26, 5), k * .45, .06, 0, 0, 0, k * .35))]), m); o.position.copy(p); o.rotation.z = -.30; root.add(o); o.eye = () => V(.24, .76, .06).add(o.position); return o; }
export function rock(root, p, s) { const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return v - Math.floor(v); }; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = .82 + .30 * h(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); const o = add(root, g, std(0x3a4642, 0, .95, { flatShading: true })); o.position.copy(p); o.scale.set(...s); return o; }
// ---------- 第四场：水面。上面天刚亮，下面一片亮蓝；远处停着渡鸦开发布会的船和两条救援船 ----------
export class Surface {
  constructor(root) {
    const o = this.o = new THREE.Group(), u = this.u = { t: { value: 0 }, y: { value: 99 }, k: { value: 0 }, sky: { value: dawn() } }, VS = 'out vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', N = 'float h(float x){return fract(sin(x*127.1)*43758.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}float wav(float x,float s){return sin(x*.7*s+t*.9)*.10+sin(x*1.9*s-t*1.5)*.05+(n(x*5.*s+t*1.3)-.5)*.05;}';
    const pl = (w, h, z, fs, ro) => { const m = add(o, new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: u, vertexShader: VS, fragmentShader: 'in vec3 p;out vec4 o;uniform float t,y,k;uniform sampler2D sky;' + N + 'void main(){float d=p.y-y-wav(p.x,1.);' + fs + '}' })); m.position.z = z; m.renderOrder = ro; return m; };
    // 破水线上是渐亮的海湾，下方仍可见艇底。太阳和海平线不随近处的短波上下跳。
    this.back=pl(110,60,-12,`
      float sy=.23+(p.y-y)*.056;
      vec2 uv=vec2(.424+p.x*.022,clamp(sy,.008,.993));
      vec3 shore=texture(sky,uv).rgb;
      shore=pow(max(shore,vec3(0.)),vec3(2.14));
      float dp=max(0.,-d);
      float shaft=n(.61*p.x+.23*dp+t*.091)*n(2.29*p.x+.29*dp+t*.32);
      vec3 water=mix(vec3(.022,.141,.162),vec3(.008,.022,.052),smoothstep(.0,7.,dp));
      water+=vec3(.24,.39,.34)*pow(shaft,1.69)*exp(-dp*.29);
      float surf=1.-smoothstep(.0,.096,dp);
      water+=mix(vec3(.42,.44,.456),vec3(1.,.73,.412),smoothstep(.16,.32,uv.x))*surf*.62;
      o=vec4(d>0.?shore:water,k);
    `,-9);
    this.front=pl(60,30,1.7,`
      if(d>.05)discard;
      float dp=-d;
      float crest=1.-smoothstep(.0,.082+.10*n(p.x*6.2+t),dp);
      float salt=n(12.*p.x-2.*t)*n(5.*dp+.4*p.x+t);
      float froth=crest*(.17+.89*salt);
      vec3 c=mix(vec3(.04,.19,.235),vec3(.011,.063,.095),smoothstep(0.,3.5,dp));
      float rays=n(p.x*1.87+.3*dp+t*.14);
      c+=vec3(.086,.127,.14)*rays*rays*(1.-smoothstep(.0,5.,dp));
      c=mix(c,vec3(1.28,1.10,.84),froth);
      o=vec4(c,mix(.375,.90,froth)*(1.-smoothstep(.0,.05,d))*k);
    `,6);
    this.fleet = new THREE.Group(); o.add(this.fleet); this.ships = [this.ship(10.76, -7, 1.18, 2, true), this.ship(-7.9, -9.5, .825, 1), this.ship(2.3, -10.5, .67, 0)]; this.o.visible = false; root.add(o);
  }
  ship(x,z,s,index,press=false){
    const o=new THREE.Group();
    o.add(surveyVessel(index));
    if(press){
      const f=add(o,new THREE.PlaneGeometry(.991,.592,10,3),new THREE.MeshBasicMaterial({
        map:crow('#e8e4d4','#8f180e'),side:THREE.DoubleSide
      }));
      const flagpole=add(o,cyl(.022,1.25,12),std(0x625943,.5,.31));
      flagpole.position.set(.196,1.78,.086);
      f.position.set(.69,2.01,.08);this.flag=f;
      this.bulb=[-.92,-.64,.46].map(i=>{
        const b=add(o,new THREE.SphereGeometry(.061,10,8),glow(13,11,7));
        b.position.set(i,1.081,.68);b.visible=false;
        // 带取景筒的摄像机架在记者船栏杆上。闪灯与镜头在同一机位。
        const lens=add(o,mg([at(box(.22,.135,.12,.015),0,0,0),
          at(cyl(.062,.135,12),-.104,0,.028,.91,0,1.1),at(cyl(.022,.24,6),0,-.14,0)]),std(0x18242b,.5,.45));
        lens.position.set(i,1.008,.61);
        const flare=add(b,new THREE.PlaneGeometry(.92,.92),new THREE.ShaderMaterial({
          transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
          vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:'varying vec2 p;void main(){float d=dot(p,p);float r=exp(-8.*d)+.4*exp(-35.*min(abs(p.x),abs(p.y))-4.*d);gl_FragColor=vec4(.78,.88,1.,r);}',
        }));flare.position.z=.06;return b;
      });
    }
    o.position.set(x, 0, z); o.scale.setScalar(s); o.userData.s = x; this.fleet.add(o); return o;
  }
  // y 水面在哪（世界坐标），k 露出来几成，pop 真：岸上的镜头在闪
  step(dt, y, k, pop) { const u = this.u; u.t.value += dt; u.y.value = y; u.k.value = k; this.o.visible = k > .01; this.fleet.visible = k > .9 && y < 14; const t = u.t.value; for (const s of this.ships) { s.position.y = y + .10 + .08 * Math.sin(t * .8 + s.userData.s); s.rotation.z = .025 * Math.sin(t * .7 + s.userData.s * 2); } if(this.flag && this.fleet.visible){
      const q=this.flag.geometry.attributes.position;
      for(let j=0;j<q.count;j++){
        const u=q.getX(j)+.496;
        q.setZ(j,.094*u*Math.sin(9*u-t*6.1+q.getY(j)));
      }
      q.needsUpdate=true;
    } this.bulb.forEach((b,i)=>{
      const flash=(u.t.value+i*.36)%1.47;
      b.visible=!!pop && flash<.18;
      if(b.visible)b.scale.setScalar(1+1.7*(1-flash/.18));
    }); }
}

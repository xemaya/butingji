// 石头和海底：形状现算，表面和背后的沟壁用同一张岩壁图、同一套灯，近看不糊，也不是一片一片的大平面
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, V, TAU, clamp, lerp, mod, sm } from '../kit.js';
import { U, COMMON } from './glsl.js';
import { M } from './road.js';
import { G } from './game.js';

const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }, q3 = t => t * t * (3 - 2 * t);
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = q3(x - i), v = q3(y - j), w = q3(z - k), h = (a, b, c) => hash(i + a, j + b, k + c); return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w); };
export const stone = ({ tone = [1, 1, 1], sc = .11, far = 0 } = {}) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...U, tR: G.fx.v.bkU.tR, uFd: G.fx.v.bkU.uFd, uFn: G.fx.v.bkU.uFn, uDy: G.fx.v.bkU.uDy, uTo: { value: new THREE.Vector3(...tone) }, uZ: { value: sc }, uSd: { value: Math.random() * 9 }, uGl: { value: 0 } },
  vertexShader: `uniform float uSd;out vec3 vP,vN,vO;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vO=mat3(modelMatrix)*position+uSd;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: COMMON + `in vec3 vP,vN,vO;out vec4 oC;uniform sampler2D tR;uniform vec4 uFd[5];uniform vec3 uFn[5],uTo;uniform float uZ,uDy,uGl;
  void main(){vec3 N=normalize(vN),W=pow(abs(N),vec3(4.));W/=W.x+W.y+W.z;vec3 q=vO*uZ,q2=vO*uZ*.27+.31;
   vec4 ax=texture(tR,q.zy),ay=texture(tR,q.xz),az=texture(tR,q.xy),bx=texture(tR,q2.zy),by=texture(tR,q2.xz),bz=texture(tR,q2.xy);vec4 a=ax*W.x+ay*W.y+az*W.z,b=bx*W.x+by*W.y+bz*W.z;
   vec2 dx=ax.rg*2.-1.+(bx.rg*2.-1.)*.6,dy=ay.rg*2.-1.+(by.rg*2.-1.)*.6,dz=az.rg*2.-1.+(bz.rg*2.-1.)*.6;vec3 n=normalize(N+1.15*(vec3(0.,dx.y,dx.x)*W.x+vec3(dy.x,0.,dy.y)*W.y+vec3(dz,0.)*W.z));
   vec3 al=mix(vec3(.105,.115,.11),vec3(.24,.205,.155),a.a)*(.35+.9*a.b)*(.55+.7*b.b)*uTo;al=mix(al,al*vec3(1.25,1.2,1.05)+.012,smoothstep(.35,.95,n.y)*.55); // 朝上的面落着一层泥
   vec3 E=vec3(0.),d=vec3(-.6,.8,2.6)-vP;float r2=dot(d,d);E+=(vec3(1.,.86,.66)*uLp[6]*3.2+vec3(.35,.75,.9)*uEx*3.4)*max(dot(n,normalize(d))*.8+.2,0.)/(r2*.10+1.)*.30;
   for(int i=0;i<5;i++){vec3 e=vP-uFd[i].xyz;float l=length(e),c=dot(e/l,uFn[i]);E+=vec3(.72,.95,1.)*uFq[i]*smoothstep(.76,.985,c)*max(dot(n,-e/l)*.85+.15,0.)*uFd[i].w*90./(l*l*.9+9.);}
   E+=headl(vP)*max(dot(n,normalize(uHp-vP)),0.)*.75;E+=vec3(.06,.15,.19)*(.30+.6*uEx)*max(n.y*.6+.55,0.)*2.1+vec3(.25,.62,.72)*uDy*max(n.y+.3,0.);E+=vec3(1.,.35,.12)*uGl*max(n.y*.5+.5,0.);
   vec3 rd=normalize(vP-uCam);float D=length(vP-uCam);vec3 fog=mix(vec3(.0015,.006,.010),vec3(.010,.045,.060),smoothstep(-.35,.42,rd.y))*(.45+.55*uEx);
   vec3 c=al*E*2.1;c+=vec3(.05,.13,.16)*pow(1.-max(dot(n,-rd),0.),3.)*(.2+.5*uEx)*a.b;oC=vec4(mix(fog,min(c,vec3(3.)),exp(-max(0.,D-9.)*${(far || .065).toFixed(3)})),1.);}` });
// 一块石头：先用十几个面削出棱角，再叠几层起伏。种子一样，形状就一样
export function boulder(seed = 1, n = 11) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, n).deleteAttribute('uv').deleteAttribute('normal'), 1e-4), a = g.attributes.position, C = Array.from({ length: 13 }, (_, i) => { const t = hash(seed, i) * TAU, y = hash(seed, i, 3) * 2 - 1, r = Math.sqrt(1 - y * y); return [Math.cos(t) * r, y, Math.sin(t) * r, .74 + .28 * hash(seed, i, 5)]; });
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); let r = 1.06; for (const c of C) { const d = x * c[0] + y * c[1] + z * c[2]; if (d > .05) r = Math.min(r, c[3] / d); } const s = seed * 3.1; r *= 1 + .16 * (n3(x * 2.1 + s, y * 2.1, z * 2.1) - .5) + .10 * (n3(x * 5 + s, y * 5, z * 5) - .5) + .05 * (n3(x * 12, y * 12 + s, z * 12) - .5); a.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return g;
}
const pool = new Map(), geo = (s, n) => { const k = s + ',' + n; if (!pool.has(k)) pool.set(k, boulder(s, n)); return pool.get(k).clone(); };
export function block(root, m, p, s, seed = 1, n = 11) { const o = new THREE.Mesh(geo(seed, n), m); o.frustumCulled = false; o.position.copy(p); o.scale.set(...s); root.add(o); return o; }

// ---------- 会走的海底：两块一样的接着走，横着正好一圈，看不出接缝 ----------
const TW = 48;
export class Bed {
  constructor(root, { y = -3.7, z = -3.2, amp = 1, tone = [1, 1.02, .98], n = 22 } = {}) {
    const W = 12, h = (x, zz) => { const u = mod(x / TW + .5, 1), o = (f, k, s) => { const X = u * f, i = Math.floor(X), a = q3(X - i), J = zz * k + s, j = Math.floor(J), b = q3(J - j), H = (p, q) => hash(mod(p, f), q, s); return lerp(lerp(H(i, j), H(i + 1, j), a), lerp(H(i, j + 1), H(i + 1, j + 1), a), b) - .5; }; return (o(12, .28, 5) * 1.5 + o(30, .7, 2) * .7 + o(96, 2.1, 7) * .22 + o(210, 4.4, 9) * .08) * amp + Math.max(0, -zz - 3) * .09; };
    const g = new THREE.PlaneGeometry(TW, 17, 240, 64), p = g.attributes.position; g.rotateX(-Math.PI / 2); for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); { const N = g.attributes.normal, c = 241; for (let j = 0; j < 65; j++) { const a = j * c, b = a + 240, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
    const m = this.m = stone({ tone, sc: .125 }); m.uniforms.uSd.value = 0; const k = m.vertexShader = m.vertexShader.replace('vO=mat3(modelMatrix)*position+uSd;', `vO=position+uSd;vO.x*=${(Math.round(TW * .125) / (TW * .125)).toFixed(5)};`); /* 岩壁图横着也正好铺整数遍 */ this.t = [0, 1].map(() => { const o = new THREE.Group(), f = new THREE.Mesh(g, m); f.frustumCulled = false; o.add(f); for (let i = 0; i < n; i++) { const x = (hash(i, 3) - .5) * TW * .97, zz = -7 + hash(i, 7) * 10, s = .13 + .62 * hash(i, 11) ** 2.4; block(o, m, V(x, h(x, zz) + s * .15, zz), [s * 1.3, s * .85, s], 1 + i % 5, 6).rotation.y = i; } root.add(o); o.position.set(0, y, z); return o; });
  }
  step(x) { const o = mod(-x * M, TW); this.t[0].position.x = o; this.t[1].position.x = o - TW; }
}

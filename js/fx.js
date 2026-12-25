// 粒子（烟、火、火花、油、蒸汽）和最后一道画面处理
import { THREE, V, rnd, TAU, clamp } from './kit.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
const MAX = 700;
export class Fx {
  constructor(scene) {
    this.a = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.P = at('ip', 4); this.C = at('ic', 4); this.D = at('id', 4); this.W = at('iv', 3);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 ip,ic,id;attribute vec3 iv;varying vec2 u;varying vec4 c;varying vec3 k;void main(){u=position.xy;c=ic;k=id.xyz;vec4 p=viewMatrix*vec4(ip.xyz,1.);vec2 q=position.xy;if(id.x>1.5&&id.x<2.5){vec3 v=(viewMatrix*vec4(iv,0.)).xyz;vec2 e=normalize(v.xy+vec2(1e-4,0.));q=e*q.x*ip.w*id.w+vec2(-e.y,e.x)*q.y*ip.w;}else{float s=sin(id.y),o=cos(id.y);q=mat2(o,s,-s,o)*q*ip.w;}p.xy+=q;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 u;varying vec4 c;varying vec3 k;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(u),a;vec3 q=c.rgb;float add=0.;if(r>1.&&k.x<1.5)discard;
if(k.x<.5){float v=n(u*2.2+k.z*31.)*.6+n(u*5.+k.z*17.)*.4;a=smoothstep(1.,.1,r+v*.7-.2)*c.a;q*=.72+.55*u.y*.5+v*.35;}
else if(k.x<1.5){float v=n(u*2.6+vec2(k.z*31.,k.z*9.));a=smoothstep(1.,.0,r+v*.55-.15);a*=a*c.a;add=1.;}
else if(k.x<2.5){a=smoothstep(1.,0.,abs(u.x))*smoothstep(1.,0.,abs(u.y))*c.a;add=1.;}
else if(k.x<3.5){a=smoothstep(1.,.75,r)*c.a;q=q*(.5+.5*u.y)+pow(max(0.,1.-length(u-vec2(-.3,.4))*2.6),2.)*.8;}
else{a=exp(-r*r*4.)*c.a*(1.-r);add=1.;}
gl_FragColor=vec4(q*a,a*(1.-add));}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  add(o) { if (this.a.length >= MAX) this.a.shift(); this.a.push(Object.assign({ ty: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: .1, s1: .4, life: 1, t: 0, r: rnd(TAU), c: [1, 1, 1], a: 1, g: 0, dr: 0, w: 0, el: 3, sd: rnd() }, o)); }
  step(dt) { const L = this.a; for (let i = L.length; i--;) { const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; } const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz = p.vz * k + p.w * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } }
  flush() { const n = this.a.length, P = this.P.array, C = this.C.array, D = this.D.array, W = this.W.array; for (let i = 0; i < n; i++) { const p = this.a[i], k = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); P.set([p.x, p.y, p.z, s], i * 4); C.set([p.c[0], p.c[1], p.c[2], p.a * Math.min(1, k * 10) * (1 - k)], i * 4); D.set([p.ty, p.r + p.t * .6, p.sd, p.el], i * 4); W.set([p.vx, p.vy, p.vz], i * 3); } this.g.instanceCount = n; for (const b of [this.P, this.C, this.D, this.W]) b.needsUpdate = true; }
  smoke(p, n = 1, c = .05, o = {}) { for (let i = 0; i < n; i++) this.add(Object.assign({ x: p.x, y: p.y, z: p.z, vx: rnd(-.4, .4), vy: rnd(-.1, .6), vz: rnd(.2, .8), w: 5, s0: .12, s1: rnd(.6, 1.1), life: rnd(.7, 1.3), c: [c, c * 1.02, c], a: .55 }, o)); }
  fire(p, n = 1, s = 1) { for (let i = 0; i < n; i++) this.add({ ty: 1, x: p.x + rnd(-.12, .12) * s, y: p.y + rnd(-.1, .1) * s, z: p.z, vx: rnd(-.3, .3), vy: rnd(.5, 1.5), vz: rnd(.1, .6), w: 2.5, s0: rnd(.22, .34) * s, s1: .08, life: rnd(.25, .55), c: [3.6, 1.25, .22], a: .9 }); }
  spark(p, n = 8, v = 3, c = [6, 3, 1]) { for (let i = 0; i < n; i++) { const a = rnd(TAU), b = rnd(-.3, 1), q = rnd(.3, 1) * v; this.add({ ty: 2, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: b * q, g: 6, w: 3, s0: .016, s1: .006, el: rnd(5, 11), life: rnd(.2, .6), c, a: 1 }); } }
  steam(p, n = 1, o = {}) { for (let i = 0; i < n; i++) this.add(Object.assign({ x: p.x, y: p.y, z: p.z, vx: rnd(-.5, .5), vy: rnd(-.2, .8), vz: rnd(.3, 1.1), w: 3, s0: .1, s1: rnd(.4, .8), life: rnd(.4, .8), c: [.62, .70, .70], a: .30 }, o)); }
  oil(p, n = 2, d = V(0, 0, 1), v = 2) { for (let i = 0; i < n; i++) this.add({ ty: 3, x: p.x, y: p.y, z: p.z, vx: d.x * v + rnd(-.8, .8), vy: d.y * v + rnd(-.8, .8), vz: d.z * v + rnd(0, 1), g: 5, w: 2, s0: rnd(.025, .06), s1: .02, life: rnd(.4, .8), c: [.10, .055, .015], a: 1 }); }
  pop(p, s = 1, c = [2.4, 2, 1.2]) { this.add({ ty: 4, x: p.x, y: p.y, z: p.z, s0: .2 * s, s1: 1.4 * s, life: .35, c, a: 1 }); }
}

export class Post {
  constructor(r, scene, cam) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.c = new EffectComposer(r, rt); this.c.addPass(new RenderPass(scene, cam)); this.b = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, 1.0); this.c.addPass(this.b);
    this.f = new ShaderPass({ uniforms: { tDiffuse: { value: null }, fc: { value: 0 }, dg: { value: 0 }, fl: { value: 0 }, t: { value: 0 }, bl: { value: 0 }, sh: { value: new THREE.Vector2() }, ex: { value: 1.05 }, asp: { value: 1.6 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float fc,dg,fl,t,bl,ex,asp;uniform vec2 sh;
vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=u+sh,e=q-.5;float r=length(e*vec2(min(asp,1.6),1.));vec3 c;float ca=(.0012+.004*dg)*r;c.r=texture2D(tDiffuse,q+e*ca).r;c.g=texture2D(tDiffuse,q).g;c.b=texture2D(tDiffuse,q-e*ca).b;
c*=ex;float g=dot(c,vec3(.25,.65,.1));c=mix(c,vec3(.55,.95,1.05)*(g*.85+.02),fc*smoothstep(.12,.75,r)*.85);c=mix(c,c*vec3(1.12,1.0,.88),.5);c+=vec3(.75,.07,.01)*dg*smoothstep(.42,.95,r)*(.55+.45*sin(t*7.));
c*=1.-smoothstep(.45,1.15,r)*.72;c=ac(c);c=pow(c,vec3(1./2.2));c=mix(c,smoothstep(0.,1.,c),.32);c+=fl*vec3(.55,.62,.62);c+=(h(u*917.+t)-.5)*.028;c*=1.-bl;gl_FragColor=vec4(c,1.);}` }); this.c.addPass(this.f); this.u = this.f.uniforms;
  }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.u.asp.value = w / h; }
}

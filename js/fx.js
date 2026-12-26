// 粒子（烟、火、火花、油、蒸汽）和最后一道画面处理
import { THREE, V, rnd, TAU, clamp } from './kit.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const MAX = 700;
export class Fx {
  constructor(scene) {
    this.a = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.P = at('ip', 4); this.C = at('ic', 4); this.D = at('id', 4); this.W = at('iv', 3);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 ip,ic,id;attribute vec3 iv;varying vec2 u;varying vec4 c;varying vec3 k;void main(){u=position.xy;c=ic;k=id.xyz;vec4 p=viewMatrix*vec4(ip.xyz,1.);vec2 q=position.xy;if(id.x>1.5&&id.x<2.5){vec3 v=(viewMatrix*vec4(iv,0.)).xyz;vec2 e=normalize(v.xy+vec2(1e-4,0.));q=e*q.x*ip.w*id.w+vec2(-e.y,e.x)*q.y*ip.w;}else{float s=sin(id.y),o=cos(id.y);q=mat2(o,s,-s,o)*q*ip.w;}p.xy+=q;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 u;varying vec4 c;varying vec3 k;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(u),a;vec3 q=c.rgb;float add=0.;if(r>1.&&k.x<1.5)discard;
if(k.x<.5){vec2 p=u*1.55+k.z*31.,w=vec2(n(p*1.3+4.),n(p*1.3+9.))*1.1;float v=n(p+w)*.55+n(p*2.3+w)*.30+n(p*5.1)*.15,sn=sin(k.y),cs=cos(k.y);vec2 L=vec2(-.62*cs+.78*sn,.62*sn+.78*cs)*.34;float v2=n(p+L+w)*.55+n(p*2.3+L*2.+w)*.30+n(p*5.1+L*3.)*.15;a=smoothstep(1.,.12,r+(1.-v)*.95-.42)*c.a;q*=clamp(.62+(v-v2)*3.4+dot(u,L)*.7,.22,1.75);} // 烟：朝着主灯的一面亮
else if(k.x<1.5){vec2 p=u*vec2(2.,1.5)+vec2(k.z*31.,k.z*9.);float v=n(p+n(p*1.7)*.9)*.62+n(p*2.9)*.38;a=smoothstep(1.,.0,r+(1.-v)*.8-.30);q*=mix(vec3(.75,.30,.12),vec3(1.15,1.35,2.2),a*a);a*=a*c.a;add=1.;} // 火：芯子发白，边上发红
else if(k.x<2.5){a=smoothstep(1.,0.,abs(u.x))*smoothstep(1.,0.,abs(u.y))*c.a;add=1.;}
else if(k.x<3.5){a=smoothstep(1.,.75,r)*c.a;q=q*(.5+.5*u.y)+pow(max(0.,1.-length(u-vec2(-.3,.4))*2.6),2.)*.8;}
else{a=exp(-r*r*4.)*c.a*(1.-r);add=1.;}
gl_FragColor=vec4(q*a,a*(1.-add));}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  add(o) { if (this.a.length >= MAX) this.a.shift(); this.a.push(Object.assign({ ty: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: .1, s1: .4, life: 1, t: 0, r: rnd(TAU), c: [1, 1, 1], a: 1, g: 0, dr: 0, w: 0, el: 3, sd: rnd() }, o)); }
  step(dt) { const L = this.a; for (let i = L.length; i--;) { const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; } const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz = p.vz * k + p.w * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.fl && p.z < p.fz) { p.z = p.fz; p.vz = Math.abs(p.vz) * .45; p.vx *= .7; p.vy *= .7; } } }
  flush() { const n = this.a.length, P = this.P.array, C = this.C.array, D = this.D.array, W = this.W.array; for (let i = 0; i < n; i++) { const p = this.a[i], k = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); P.set([p.x, p.y, p.z, s], i * 4); const h = p.ty === 2 ? 1 - k : 1; C.set([p.c[0], p.c[1] * h, p.c[2] * h * h, p.a * (p.ty === 2 ? 1 : Math.min(1, k * 10)) * (1 - k)], i * 4); D.set([p.ty, p.r + p.t * .6, p.sd, p.el], i * 4); W.set([p.vx, p.vy, p.vz], i * 3); } this.g.instanceCount = n; for (const b of [this.P, this.C, this.D, this.W]) b.needsUpdate = true; }
  smoke(p, n = 1, c = .05, o = {}) { for (let i = 0; i < n; i++) this.add(Object.assign({ x: p.x, y: p.y, z: p.z, vx: rnd(-.4, .4), vy: rnd(-.1, .6), vz: rnd(.2, .8), w: 5, s0: .12, s1: rnd(.6, 1.1), life: rnd(.7, 1.3), c: [c, c * 1.02, c], a: .55 }, o)); }
  fire(p, n = 1, s = 1) { for (let i = 0; i < n; i++) this.add({ ty: 1, x: p.x + rnd(-.12, .12) * s, y: p.y + rnd(-.1, .1) * s, z: p.z, vx: rnd(-.3, .3), vy: rnd(.5, 1.5), vz: rnd(.1, .6), w: 2.5, s0: rnd(.22, .34) * s, s1: .08, life: rnd(.25, .55), c: [3.6, 1.25, .22], a: .9 }); }
  spark(p, n = 8, v = 3, c = [6, 3, 1]) { for (let i = 0; i < n; i++) { const a = rnd(TAU), b = rnd(-.3, 1), q = rnd(.3, 1) * v; this.add({ ty: 2, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: b * q, g: 6, w: 3, s0: .016, s1: .006, el: rnd(5, 11), life: rnd(.2, .6), c, a: 1 }); } if (n > 13) { this.pop(p, .42, c.map(q => q * .55)); for (let i = 0; i < n / 3; i++) this.add({ ty: 2, x: p.x, y: p.y, z: p.z, vx: rnd(-1, 1) * v * .8, vy: rnd(.1, .9) * v, vz: rnd(.2, .8) * v, g: 9, dr: .6, s0: .022, s1: .010, el: rnd(3, 6), life: rnd(.6, 1.1), c, a: 1, fl: 1, fz: p.z - .12 }); } }
  steam(p, n = 1, o = {}) { for (let i = 0; i < n; i++) this.add(Object.assign({ x: p.x, y: p.y, z: p.z, vx: rnd(-.5, .5), vy: rnd(-.2, .8), vz: rnd(.3, 1.1), w: 3, s0: .1, s1: rnd(.4, .8), life: rnd(.4, .8), c: [.62, .70, .70], a: .30 }, o)); }
  oil(p, n = 2, d = V(0, 0, 1), v = 2) { for (let i = 0; i < n; i++) this.add({ ty: 3, x: p.x, y: p.y, z: p.z, vx: d.x * v + rnd(-.8, .8), vy: d.y * v + rnd(-.8, .8), vz: d.z * v + rnd(0, 1), g: 5, w: 2, s0: rnd(.025, .06), s1: .02, life: rnd(.4, .8), c: [.10, .055, .015], a: 1 }); }
  pop(p, s = 1, c = [2.4, 2, 1.2]) { this.add({ ty: 4, x: p.x, y: p.y, z: p.z, s0: .2 * s, s1: 1.4 * s, life: .35, c, a: 1 }); }
}

// ---- 最后几道画面处理：多重采样的 HDR 主画面 → 环境光遮蔽 → 景深 → 泛光 → 热浪、调色 ----
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', val = o => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }])), F = (frag, un, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms: un, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...o }));
// 先把颜色和到镜头的距离压成一张半分辨率的小图（rgb 颜色，a 距离），遮蔽和景深都从它取样，比反复读全尺寸深度快得多
const HF = 'varying vec2 u;uniform sampler2D m;uniform highp sampler2D tD;uniform mat4 pi;void main(){float d=texture2D(tD,u).r*2.-1.;gl_FragColor=vec4(min(texture2D(m,u).rgb,vec3(24.)),min(1./(pi[2][3]*d+pi[3][3]),6e4));}';
const HZ = 'uniform highp sampler2D tH;uniform mat4 pi;vec3 P(vec2 p){float z=texture2D(tH,p).a;return vec3((p*2.-1.)*vec2(pi[0][0],pi[1][1])*z,-z);}float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
const AOF = `varying vec2 u;uniform vec2 px;uniform float rad,k,asp;${HZ}
void main(){vec3 p=P(u);float z=-p.z;if(z>45.){gl_FragColor=vec4(1.,z,0.,1.);return;}vec3 l=P(u-vec2(px.x,0.)),r=P(u+vec2(px.x,0.)),b=P(u-vec2(0.,px.y)),t=P(u+vec2(0.,px.y));vec3 n=normalize(cross(abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p));
float R2=rad*rad,s=min(rad*k/z,.14),a=ig(gl_FragCoord.xy)*6.2831853,o=0.;for(int i=0;i<11;i++){float f=(float(i)+.6)/11.,w=a+f*18.85;vec3 v=P(u+vec2(cos(w)/asp,sin(w))*s*f)-p;float vv=dot(v,v),g=max(R2-vv,0.)/R2;o+=g*g*g*max(dot(v,n)-.0016*z,0.)/(vv+.0006)*rad;}gl_FragColor=vec4(max(0.,1.-o*.30),z,0.,1.);}`;
const ABF = 'varying vec2 u;uniform sampler2D m;uniform vec2 d;void main(){vec2 c=texture2D(m,u).rg;float s=c.r,w=1.;for(int i=1;i<4;i++)for(int j=-1;j<2;j+=2){vec2 q=texture2D(m,u+d*float(i*j)).rg;float g=max(0.,1.-abs(q.g-c.g)/(c.g*.012));s+=q.r*g;w+=g;}gl_FragColor=vec4(s/w,c.g,0.,1.);}';
const BR = `varying vec2 u;uniform sampler2D m;uniform vec2 px;uniform float th;vec4 g(vec2 o){vec3 c=min(texture2D(m,u+o*px).rgb,vec3(48.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-th)/max(l,1e-4);return vec4(c,1.)/(1.+l*.25);}void main(){vec4 s=g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.))+g(vec2(0.));gl_FragColor=vec4(s.rgb/s.a,1.);}`;
const DN = 'varying vec2 u;uniform sampler2D m;uniform vec2 px;vec3 g(float x,float y){return texture2D(m,u+vec2(x,y)*px).rgb;}void main(){vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125;gl_FragColor=vec4(c,1.);}';
const UP = 'varying vec2 u;uniform sampler2D m;uniform vec2 px;uniform float w;vec3 g(float x,float y){return texture2D(m,u+vec2(x,y)*px).rgb;}void main(){vec3 c=g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.);gl_FragColor=vec4(c*w/16.,1.);}';
// 景深：半分辨率，螺旋取样；背景不会糊到清楚的前景上
const DF = `varying vec2 u;uniform float fd,ap,asp;${HZ}float co(float z){return clamp((z-fd)/z*ap,-1.,1.);}
void main(){vec4 h=texture2D(tH,u);float z=h.a,c=co(z),M=.021,r0=abs(c),t=1.,nr=0.,a=ig(gl_FragCoord.xy)*6.2831853;vec3 s=h.rgb;for(int i=1;i<=26;i++){float f=sqrt(float(i)/26.),w=a+float(i)*2.39996323;vec4 q=texture2D(tH,u+vec2(cos(w)/asp,sin(w))*M*f);float cc=co(q.a),e=abs(cc);if(q.a>z)e=min(e,r0*2.);float g=smoothstep(f-.08,f+.08,e);s+=mix(s/t,q.rgb,g);t+=1.;if(cc<0.&&q.a<z)nr+=g;}gl_FragColor=vec4(s/t,clamp(max(r0,nr/10.4),0.,1.));}`;
const FIN = `varying vec2 u;uniform sampler2D tDiffuse,tA,tB,tF;uniform float fc,dg,fl,t,bl,ex,asp,ao,bs,dk,lb,sat,vg,gr;uniform vec2 sh;uniform vec3 lift,gain;uniform vec4 hz[4];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 agx(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.500009,0.,1.);vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
c=pow(max(c,0.),vec3(1.30))*1.09;float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*sat;return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;}
void main(){vec2 q=u+sh,e=q-.5;for(int i=0;i<4;i++)if(hz[i].w>0.){vec2 d=(q-hz[i].xy)*vec2(asp,1.);float w=hz[i].w*exp(-dot(d,d)/(hz[i].z*hz[i].z));vec2 o=q*vec2(asp,1.)/hz[i].z;q+=(vec2(n(o*3.+vec2(0.,-t*3.1)),n(o*3.+vec2(9.,-t*2.6)))-.5)*w*.011;}
float r=length(e*vec2(min(asp,1.6),1.)),ca=(.0009+.004*dg)*r;vec3 c;c.r=texture2D(tDiffuse,q+e*ca).r;c.g=texture2D(tDiffuse,q).g;c.b=texture2D(tDiffuse,q-e*ca).b;
if(dk>0.){vec4 f=texture2D(tF,q);c=mix(c,f.rgb,smoothstep(.05,.30,f.a)*dk);}
float L=max(c.r,max(c.g,c.b));c*=mix(mix(vec3(1.),vec3(.03,.035,.04)+texture2D(tA,q).r*.97,ao),vec3(1.),smoothstep(.9,3.,L));c+=texture2D(tB,q).rgb*bs;
c*=ex;float g=dot(c,vec3(.25,.65,.1));c=mix(c,vec3(.55,.95,1.05)*(g*.85+.02),fc*smoothstep(.12,.75,r)*.85);c+=vec3(.75,.07,.01)*dg*smoothstep(.42,.95,r)*(.55+.45*sin(t*7.));
c*=1.-smoothstep(.45,1.15,r)*vg;c=max(c*gain+lift*(1.-smoothstep(0.,.5,g)),0.);c=agx(c);c+=fl*vec3(.55,.62,.62);float gn=h(u*917.+fract(t));c+=(gn-.5)*gr*(1.-.6*g);c*=1.-bl;c*=step(lb,u.y)*step(lb,1.-u.y);gl_FragColor=vec4(c,1.);}`;
export class Post { // 接口：c.render()、size()、u（各种旋钮）、b.strength
  constructor(r, scene, cam) {
    const T = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.r = r; this.scene = scene; this.cam = cam; this.lite = !!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches; this.rt = T({ samples: this.lite ? 0 : 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.a = [T(), T()]; this.f = T(); this.h = T({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.m = Array.from({ length: 6 }, () => T()); this.b = { strength: .5, radius: .82, threshold: 1.1 };
    const pi = { value: cam.projectionMatrixInverse }, P = { tH: { value: this.h.texture }, pi }, asp = { value: 1.6 }; this.qh = F(HF, { tD: { value: this.rt.depthTexture }, pi, m: { value: this.rt.texture } });
    this.qa = F(AOF, { ...P, asp, ...val({ px: V2(), rad: .42, k: 1 }) }); this.qb = F(ABF, val({ m: null, d: V2() })); this.qr = F(BR, val({ m: this.rt.texture, px: V2(), th: 1 })); this.qd = F(DN, val({ m: null, px: V2() })); this.qu = F(UP, val({ m: null, px: V2(), w: 1 }), { blending: THREE.AdditiveBlending, transparent: true }); this.df = F(DF, { ...P, asp, ...val({ fd: 10, ap: 0 }) });
    this.u = { asp, ...val({ tDiffuse: this.rt.texture, tA: this.a[0].texture, tB: this.m[0].texture, tF: this.f.texture, fc: 0, dg: 0, fl: 0, t: 0, bl: 0, sh: V2(), ex: 1.05, ao: 1, bs: .5, dk: 0, lb: 0, sat: 1.18, vg: .62, gr: .022, lift: V(.0006, .0016, .0020), gain: V(1.03, 1, .96), hz: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, .1, 0)) }) }; this.q = F(FIN, this.u); this.c = { render: () => this.render() };
  }
  focus(d, a) { this.df.material.uniforms.fd.value = d; this.df.material.uniforms.ap.value = this.lite ? 0 : a; } // d 对焦距离，a 虚化强度，0 关掉
  size(w, h, pr) { const W = Math.max(8, Math.floor(w * pr)), H = Math.max(8, Math.floor(h * pr)); this.rt.setSize(W, H); for (const t of [...this.a, this.f, this.h]) t.setSize(W >> 1, H >> 1); this.m.forEach((t, i) => t.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.u.asp.value = w / h; }
  render() {
    const { r, u, m } = this, go = (q, t) => { r.setRenderTarget(t); q.render(r); }, px = (q, t, k = 1) => q.material.uniforms.px.value.set(k / t.width, k / t.height); r.setRenderTarget(this.rt); r.render(this.scene, this.cam); const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (!this.lite && (u.ao.value > 0 || this.df.material.uniforms.ap.value > 0)) go(this.qh, this.h);
    if (u.ao.value > 0 && !this.lite) { const U = this.qa.material.uniforms, [a, b] = this.a; px(this.qa, a); U.k.value = this.cam.projectionMatrix.elements[5] * .5; go(this.qa, a); const B = this.qb.material.uniforms; B.m.value = a.texture; B.d.value.set(1 / a.width, 0); go(this.qb, b); B.m.value = b.texture; B.d.value.set(0, 1 / a.height); go(this.qb, a); } else if (this.lite) u.ao.value = 0;
    const D = this.df.material.uniforms; u.dk.value = D.ap.value > 0 ? 1 : 0; if (D.ap.value > 0) go(this.df, this.f);
    this.qr.material.uniforms.th.value = this.b.threshold; px(this.qr, this.rt); go(this.qr, m[0]); for (let i = 1; i < 6; i++) { this.qd.material.uniforms.m.value = m[i - 1].texture; px(this.qd, m[i - 1]); go(this.qd, m[i]); }
    const ac = r.autoClear; r.autoClear = false; for (let i = 5; i--;) { this.qu.material.uniforms.m.value = m[i + 1].texture; this.qu.material.uniforms.w.value = this.b.radius; px(this.qu, m[i + 1]); go(this.qu, m[i]); } r.autoClear = ac;
    u.bs.value = this.b.strength * .22; go(this.q, null); r.shadowMap.autoUpdate = sm;
  }
}
function V2() { return new THREE.Vector2(); }

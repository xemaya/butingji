// 天空：迎面冲来的云层、闪电、随高度升起来的山脊；另外生成金属用的反射环境
import { THREE, V, rnd } from './kit.js';
export class Sky {
  constructor(scene) {
    this.u = { t: { value: 0 }, alt: { value: 1 }, fl: { value: 0 }, bx: { value: .2 }, dawn: { value: 0 }, dark: { value: 0 }, q: { value: 1 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `
varying vec3 d;uniform float t,alt,fl,bx,dawn,dark,q;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float rg(float x){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*abs(n(vec2(x,3.7))*2.-1.);x=x*2.03+7.;a*=.5;}return s;}
void main(){vec3 r=normalize(d);float k=max(abs(r.z),.18);vec2 p=r.xy/k;
 // 三层云循环放大，看着像一直往前飞
 float c=0.,li=0.;for(int i=0;i<3;i++){float f=fract(t*.075+float(i)/3.),s=mix(3.4,.35,f*f),w=sin(f*3.14159);vec2 o=p*s+vec2(float(i)*17.3+floor(t*.075+float(i)/3.)*5.7,2.);float v=fb(o),v2=fb(o+vec2(.12,-.2)*s);c+=w*smoothstep(.34,.78,v);li+=w*clamp((v-v2)*3.2+.35,0.,1.);}
 c=clamp(c*.80,0.,1.);li*=.62;
 float y=r.y;vec3 lo=mix(vec3(.016,.036,.042),vec3(.62,.24,.13),dawn),hi=mix(vec3(.055,.098,.108),vec3(.10,.22,.42),dawn);
 vec3 bg=mix(lo,hi,smoothstep(mix(-.5,-.10,dawn),mix(.7,.40,dawn),y));bg+=mix(vec3(.17,.22,.13),vec3(1.15,.52,.18),dawn)*exp(-pow((y+.02)*mix(4.2,6.,dawn),2.))*(1.-.5*c);
 vec3 cl=mix(vec3(.008,.015,.019),mix(vec3(.20,.29,.28),vec3(1.15,.66,.42),dawn),li);cl=mix(cl,vec3(.12,.09,.13)+vec3(1.5,.78,.42)*pow(li,1.6),dawn*.75);vec3 col=mix(bg,cl,c*mix(.92,.70,dawn));
 // 天亮以后，太阳在右后方贴着云顶
 vec2 sd=vec2(r.x-.40*max(-r.z,0.)-.02,y-.055);float sr=length(sd*vec2(1.,1.25));col+=dawn*(1.-c*.45)*step(r.z,0.)*(vec3(2.3,1.15,.46)*exp(-sr*7.5)+vec3(9.,5.6,2.9)*smoothstep(.040,.022,sr)+vec3(.9,.42,.16)*exp(-abs(sd.y)*16.)*exp(-abs(sd.x)*1.5));
 // 闪电
 float bd=length(p-vec2(bx,.25));col+=fl*vec3(.62,.80,.95)*(exp(-bd*1.7)*(.35+1.6*li)+.10);
 float jx=bx+(fb(vec2(p.y*2.3,bx*40.))-.5)*.42+(n(vec2(p.y*19.,bx*70.))-.5)*.035;float bolt=smoothstep(.013,.0,abs(p.x-jx))*step(-.12,p.y);col+=bolt*fl*vec3(3.4,4.,4.6);
 // 山脊：越低越近
 float az=atan(r.x,-r.z),base=mix(.10,-.46,alt);for(int i=0;i<3;i++){float fi=float(i),sc=mix(2.2,1.2,fi/2.);float rd=base-.16*fi*(.35+alt)+(1.-rg(az*sc+fi*9.+t*.004*(fi+1.)))*mix(.30,.46,1.-alt)-.16;float m=smoothstep(.004,-.004,y-rd);float snow=smoothstep(.10,.0,rd-y)*smoothstep(.46,.70,fb(vec2(az*22.+y*14.,y*30.)+fi*3.));vec3 mc=mix(mix(vec3(.034,.056,.060),vec3(.62,.34,.26),dawn),mix(vec3(.005,.009,.010),vec3(.10,.07,.08),dawn),fi/2.);mc+=snow*mix(vec3(.055,.082,.086),vec3(.8,.45,.3),dawn)*(1.-fi*.3)+fl*.10;col=mix(col,mc,m);}
 col*=mix(1.,.45,dark);gl_FragColor=vec4(col,1.);}` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); this.mesh.frustumCulled = false;
    // 云是糊的，用半分辨率单独画，再当背景贴进主画面，省掉大半显卡时间
    this.own = new THREE.Scene(); this.own.add(this.mesh); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const bg = this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { m: { value: this.rt.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D m;void main(){gl_FragColor=vec4(texture2D(m,u).rgb,1.);}' })); bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);
    // 雨
    const n = 900, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = rnd(6.283), r = 1.5 + Math.sqrt(Math.random()) * 13, z = rnd(-34, 12); for (let j = 0; j < 2; j++) { p.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 6 + j * 3); e[i * 2 + j] = j; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); this.ru = { t: { value: 0 }, a: { value: 1 }, sl: { value: 1 }, w: { value: 0 } }; // w 风从哪边来：-1 左，1 右
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.ru, vertexShader: 'attribute float e;uniform float t,sl,w;varying float k;void main(){vec3 p=position;p.z=mod(p.z+34.+t*46.,46.)-34.;k=smoothstep(-34.,-8.,p.z)*smoothstep(12.,6.,p.z)*(1.-e*.9);p.z-=e*mix(.25,1.7,sl);p.y-=e*.25;p.x-=w*p.z*.42;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float k;uniform float a;void main(){gl_FragColor=vec4(vec3(.55,.70,.72)*k*.34*a,1.);}' })); this.rain.frustumCulled = false; this.rain.renderOrder = 4; scene.add(this.rain);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w * .5 | 0), Math.max(4, h * .5 | 0)); }
  pre(r, cam) { r.setRenderTarget(this.rt); r.render(this.own, cam); r.setRenderTarget(null); }
  static env(renderer) { // 机舱里的反射：左上大灯箱、右侧窄条、下方暖光，外面是雷雨天的云和山脊，灯前挡着几根机身骨架
    const s = new THREE.Scene(), add = (w, h, c, i, x, y, z, e = .16) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { c: { value: new THREE.Color(c).multiplyScalar(i) }, e: { value: new THREE.Vector2(e * Math.min(w, h) / w, e * Math.min(w, h) / h) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform vec2 e;void main(){vec2 q=min(u,1.-u)/e,k=smoothstep(0.,1.,q);float v=.72+.42*exp(-dot(u-.5,u-.5)*5.);gl_FragColor=vec4(c*k.x*k.y*v,1.);}' })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    const bar = (w, h, x, y, z, r = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x050708, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateZ(r); m.renderOrder = 2; s.add(m); };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;float h(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 q=normalize(d);float y=q.y,c=n(q*vec3(3.,6.,3.)+4.)*.6+n(q*vec3(7.,14.,7.))*.4;vec3 k=mix(vec3(.030,.042,.044),vec3(.24,.35,.38),smoothstep(-.25,.8,y))*(.45+1.1*c);float az=atan(q.x,q.z),r=n(vec3(az*4.,1.,3.))*.16+n(vec3(az*11.,5.,1.))*.05-.10;k+=vec3(.30,.36,.28)*exp(-pow((y-.03)*6.5,2.))*(.55+.7*c);k=mix(k,vec3(.012,.018,.019),smoothstep(r+.012,r-.012,y));gl_FragColor=vec4(k,1.);}` })); dome.renderOrder = -1; s.add(dome);
    add(11, 7, 0xd8ecf0, 7.4, -9, 11, 9); add(2, 16, 0xcfe8ea, 6.6, 14, 2, 5, .3); add(14, 1.4, 0xffffff, 5.4, 0, 14, -4, .35); add(9, 4, 0xffa860, 1.8, 4, -11, 9, .4); add(3, 3, 0xffffff, 5, 3, 5, 16, .45); add(15, 8, 0xc4d6d8, .62, 0, 1.5, 17, .5); add(1.2, 9, 0x9fc4d6, 2.2, -14, -2, 2, .4);
    bar(.24, 9, -6.6, 8.1, 6.6, .12); bar(9.5, .26, -6.3, 7.5, 6.3, .05); bar(.5, 14, -9.6, 1, 6.2, .1); bar(.22, 4, 1.9, 3.3, 10.6, .4);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .008).texture; p.dispose(); return t;
  }
}

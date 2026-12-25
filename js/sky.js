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
 float y=r.y;vec3 lo=mix(vec3(.016,.036,.042),vec3(.95,.42,.20),dawn),hi=mix(vec3(.055,.098,.108),vec3(.32,.46,.62),dawn);
 vec3 bg=mix(lo,hi,smoothstep(-.5,.7,y));bg+=mix(vec3(.17,.22,.13),vec3(.95,.46,.18),dawn)*exp(-pow((y+.02)*4.2,2.))*(1.-.5*c);
 vec3 cl=mix(vec3(.008,.015,.019),mix(vec3(.20,.29,.28),vec3(1.05,.66,.46),dawn),li);vec3 col=mix(bg,cl,c*mix(.92,.55,dawn));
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
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); this.ru = { t: { value: 0 }, a: { value: 1 }, sl: { value: 1 } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.ru, vertexShader: 'attribute float e;uniform float t,sl;varying float k;void main(){vec3 p=position;p.z=mod(p.z+34.+t*46.,46.)-34.;k=smoothstep(-34.,-8.,p.z)*smoothstep(12.,6.,p.z)*(1.-e*.9);p.z-=e*mix(.25,1.7,sl);p.y-=e*.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float k;uniform float a;void main(){gl_FragColor=vec4(vec3(.55,.70,.72)*k*.34*a,1.);}' })); this.rain.frustumCulled = false; this.rain.renderOrder = 4; scene.add(this.rain);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w * .5 | 0), Math.max(4, h * .5 | 0)); }
  pre(r, cam) { r.setRenderTarget(this.rt); r.render(this.own, cam); r.setRenderTarget(null); }
  static env(renderer) { // 棚灯式反射：左上大灯箱、右侧窄条、下方暖光
    const s = new THREE.Scene(), add = (w, h, c, i, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float y=d.y;vec3 c=mix(vec3(.05,.07,.07),vec3(.30,.42,.44),smoothstep(-.3,.8,y));c+=vec3(.20,.25,.20)*exp(-pow(y*6.,2.));gl_FragColor=vec4(c,1.);}' })));
    add(11, 7, 0xd8ecf0, 7, -9, 11, 9); add(2, 16, 0xcfe8ea, 6, 14, 2, 5); add(14, 1.4, 0xffffff, 5, 0, 14, -4); add(9, 4, 0xffa860, 1.6, 4, -11, 9); add(3, 3, 0xffffff, 5, 3, 5, 16);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
  }
}

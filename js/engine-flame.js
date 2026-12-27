// 第一场盖在九个缸上的一层光：响着的缸发橙光，火舌往隔壁舔；灭的压黑；坏的往两边漫水；迎风那半边有风丝
// 一片圆环，一次画完。小屏上缸只有三十几像素宽，光靠缸自己的窗口分不出响没响
import { THREE } from './kit.js';
const VS = 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FS = `varying vec2 p;uniform vec4 a[9],b[9];uniform float t,o,w;const float R=6.2831853;
float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float s(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
int id(float n){return int(mod(n+18.,9.));}
// 一条火舌：x 离出火的缸多远（0 到 1），L 伸到哪，q 是不是被风压住
float lick(float x,float r,float L,float q){if(L<.02)return 0.;float n=s(vec2(x*5.-t*8.,r*2.6+t*1.3)),y=r-mix(3.55+.24*sin(x*6.-t*8.)*x,3.95+.35*x,q),g=mix(.88,.32,q)*sqrt(max(0.,1.-x/(L+.04)))+.03;return smoothstep(g,g*.3,abs(y)+n*.22)*smoothstep(L+.10,L*.6,x+n*.10)*smoothstep(-.02,.10,x);}
void main(){
  float r=length(p),u=mod((1.5707963-atan(p.y,p.x))*9./R+9.,9.),n=floor(u+.5),f=u-n,B=smoothstep(1.45,1.95,r)*smoothstep(4.62,4.15,r);vec3 c=vec3(0.);
  float al=a[id(n)].y*.70*smoothstep(.56,.34,abs(f))*B;
  float wt=0.,ed=0.;for(int j=-2;j<=2;j++){float z=a[id(n+float(j))].z;if(z<-.4)continue;float e=.36+z*.85+.045*sin(r*5.+t*2.6+float(j))+.05*(s(vec2(r*3.,t*1.4))-.5),d=abs(f-float(j));wt=max(wt,smoothstep(e,e-.05,d));ed=max(ed,smoothstep(.085,.0,abs(d-e+.05)));}
  float cs=pow(1.-abs(s(vec2(p.x*2.6+t*.5,p.y*2.6-t*.7))-.5)*2.,5.);
  c=mix(c,vec3(.012,.115,.235)+vec3(.02,.20,.30)*cs,wt)*B;al=max(al,wt*.80*B);c*=al>0.?al:0.;c+=vec3(.16,.95,1.35)*ed*B*.9;
  float gl=0.;for(int j=-1;j<=1;j++){vec4 q=a[id(n+float(j))];float d=(f-float(j))*R/9.*r,e=r-2.72;gl+=q.x*(.62+.55*q.w)*exp(-(d*d/.30+e*e/.95));}
  c+=vec3(2.1,.80,.16)*gl*.72*(1.-wt);
  float i0=floor(u),x=u-i0;vec4 F=b[id(i0)],G=b[id(i0+1.)];float l=max(lick(x,r,F.x,F.y),lick(1.-x,r,G.z,G.w));al=max(al,l*.75);c+=mix(vec3(2.3,.50,.05),vec3(3.4,1.9,.55),l*l)*l*(1.-wt*.4);
  float sd=smoothstep(.15,.7,p.x*sign(w)),st=smoothstep(.80,.95,s(vec2(p.y*7.,p.x*.9*sign(w)+t*7.)))*sd*smoothstep(4.62,3.9,r)*smoothstep(1.5,2.3,r);c+=vec3(.42,.62,.70)*st*abs(w);
  gl_FragColor=vec4(c*o,al*o);}`;
export class Flame {
  constructor(scene) {
    const four = () => Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, -1, 0)); this.a = four(); this.b = four().map(v => v.set(0, 0, 0, 0));
    this.u = { a: { value: this.a }, b: { value: this.b }, t: { value: 0 }, o: { value: 1 }, w: { value: 0 } };
    this.m = new THREE.Mesh(new THREE.RingGeometry(1.45, 4.62, 72, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u, vertexShader: VS, fragmentShader: FS }));
    this.m.position.z = .95; this.m.renderOrder = 20; this.m.userData.keep = 1; this.m.visible = false; scene.add(this.m);
  }
  // a[k] = 多亮、多黑、水漫出去几个缸（-1 是没有水）、这一响多亮；b[k] = 往下一个缸的火舌多长、压没压住，往上一个缸的火舌多长、压没压住；wind 正数是风吹右边
  show(on) { this.m.visible = on; }
  step(dt, near, wind) { this.u.t.value = (this.u.t.value + dt) % 600; this.u.o.value = 1 - .72 * near; this.u.w.value = wind; }
}
// 前面的山脊：机器后面一道黑影子，山顶挂一层薄雾边，越近升得越高。top 是山顶在画面里多高（-1 底下，1 顶上）
const RV = 'uniform float top;varying vec2 q;void main(){q=vec2(position.x,mix(-1.,top+.42,step(0.,position.y)));gl_Position=vec4(q,.9995,1.);}';
const RF = `varying vec2 q;uniform float top,asp,o;
float h(float n){return fract(sin(n*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float peak(float x){float v=0.,a=.20,f=1.5;for(int i=0;i<6;i++){v+=a*(1.-abs(n1(x*f+float(i)*17.3)*2.-1.));a*=.48;f*=2.1;}return v-.16;}
void main(){float x=q.x*asp,c=top+peak(x+3.1),d=c-q.y,e=smoothstep(0.,.012,d);if(e<=0.)discard;
  float r=n2(vec2(x*9.+q.y*5.,q.y*7.-x*3.))*.6+n2(vec2(x*23.,q.y*19.+x*8.))*.4,rim=exp(-d*26.),m=n2(vec2(x*1.7,q.y*3.))*smoothstep(.1,.75,d);
  vec3 k=mix(vec3(.020,.030,.034),vec3(.036,.052,.056),r)+vec3(.16,.17,.13)*rim*(.35+.65*r)+vec3(.030,.044,.044)*m;gl_FragColor=vec4(k,e*o);}`;
export class Ridge {
  constructor(scene) {
    this.u = { top: { value: -1.9 }, asp: { value: 2 }, o: { value: 1 } }; this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: RV, fragmentShader: RF, transparent: true, depthWrite: false })); this.m.frustumCulled = false; this.m.renderOrder = -4; this.m.userData.keep = 1; this.m.visible = false; scene.add(this.m);
  }
  step(top, asp) { this.u.top.value = top; this.u.asp.value = asp; this.m.visible = top > -1.4; }
}

// 火箭各个着色器共用的数据和函数：壁的颜色、噪声、三个阀的冷、左上角压暗。uniform 只有这一份
import { THREE, V } from '../kit.js';
import L from './layout.js';
import { uW } from '../xray.js';
export const f = v => { const s = String(+(+v).toFixed(4)), q = /[.e]/.test(s) ? s : s + '.'; return q[0] === '-' ? `(${q})` : q; };
const v3 = a => `vec3(${a.map(f).join(',')})`;
export const RI = L.hull.r - L.hull.t;
export const U = { uFilm: { value: V() }, uCi: { value: new THREE.Vector2(.045, .5) },
  uT: { value: V(.2, .28, .18) }, uI: { value: V() }, uSe: { value: L.seams.map(([x, y]) => V(x, y, 0)) }, uF: { value: 1 }, uL: { value: 0 }, uSh: { value: 0 }, uLw: { value: 1 }, uW, t: { value: 0 }, uLv: { value: 1 }, uSl: { value: V() }, uSb: { value: new THREE.Vector4(0, 0, 0, 0) }, // uSl：液面的左右倾、前后倾、水花。uSb：第三场油成一整团，左右两头在哪、起多大的浪、开没开
  uCam: { value: V(0, 0, 9) }, uAr: { value: new THREE.Vector4(0, 0, 0, 0) }, uAc: { value: new THREE.Color(.62, .86, 1) }, uKy: { value: 1 }, // uKy：棚灯开几成，演示开头和关机以后才会暗
  uWv: { value: new THREE.Vector4(0, 0, 0, 0) }, // 震动现在在哪：x y，抖多大
  uFl: { value: 0 }, uHd: { value: new THREE.Vector4(-999, -900, -999, -900) }, uPx: { value: new THREE.Vector2(1, 1) },
};
// 左上角数字的背后压暗一块，箭壳的黄边才不会和它们打架。uHd 是屏幕上的左右上下（像素），uPx 是一个画布像素等于几个屏幕像素、屏幕多高
export const DIM = 'uniform vec4 uHd;uniform vec2 uPx;float dimk(){vec2 q=vec2(gl_FragCoord.x*uPx.x,uPx.y-gl_FragCoord.y*uPx.x);vec2 d=max(vec2(uHd.x-q.x,uHd.z-q.y),max(q-uHd.yw,0.));return 1.-.80*(1.-smoothstep(0.,26.,length(max(d,0.))));}';
export const NOISE = `float h1(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n1(p);p=mat2(.8,.6,-.6,.8)*p*2.07+vec2(5.3,1.7);a*=.5;}return s*1.143;}`;
export const COMMON = `
uniform vec3 uT,uI,uSe[3],uCam,uAc,uSl,uFilm;uniform vec4 uAr,uSb;uniform vec4 uW;uniform float uF,uL,uSh,uLw,uFl,uLv,uKy,t;
#define XC if(all(lessThan(abs(gl_FragCoord.xy-uW.xy),uW.zw)))discard; // X光屏盖住的那一块不画
#define ss smoothstep
const vec3 LC=vec3(1.,.82,.60),KC=vec3(.95,.97,1.),FC=vec3(1.,.74,.48),VA[3]=vec3[3](${L.valves.map(v3).join(',')});
${NOISE}${DIM}
float twx(float x){return x<1.42?mix(uT.x,uT.y,ss(.45,1.30,x)):mix(uT.y,uT.z,ss(1.55,2.15,x));}
vec3 heatc(float w){return (vec3(.40,.012,.002)*ss(.44,.64,w)+vec3(1.45,.33,.012)*ss(.62,.86,w)+vec3(1.55,1.45,.42)*ss(.86,1.06,w))*1.25;} // 正常温度一点不亮；.45 暗红，.7 红橙，.86 往上黄白
// 反射：往外是暗的舱外加几块柔光箱，往里打到箭壳内壁，按离舱灯多远给亮度；路上碰到发红的推力室就映出红来
float sb(float d,float h,float b){return ss(h+b,h-b,d)*min(1.,h*1.3/b);}
vec3 env(vec3 p,vec3 r,float ro){
 vec3 e=mix(mix(vec3(.030,.075,.14),vec3(.020,.030,.038),ss(-.7,.5,r.y)),vec3(.17,.18,.19),ss(.25,.95,r.z));
 e*=mix(.12,1.,uKy);if(r.z>.02&&uKy>.01){float q=(6.5-p.z)/r.z,b=.12+ro*q*.6;vec2 h=p.xy+r.xy*q;e+=uKy*vec3(16.,15.5,14.7)*sb(abs(h.y-5.5),.55,b)*sb(abs(h.x+.5),5.5,b)+uKy*vec3(4.2,5.4,6.8)*sb(abs(h.y+5.),.55,b)*sb(abs(h.x+.5),5.5,b);q=(9.-p.z)/r.z;h=p.xy+r.xy*q;b=.2+ro*q*.6;e+=uKy*vec3(31.,33.,34.)*sb(abs(h.x+5.),2.,b)*sb(abs(h.y-7.),2.,b);}
 float a=dot(r.yz,r.yz)+1e-5,b=dot(p.yz,r.yz),c=dot(p.yz,p.yz);
 if(c<${f((RI + .02) ** 2)}){float q=(-b+sqrt(max(b*b-a*(c-${f(RI * RI)}),0.)))/a;vec3 h=p+r*q;float in_=ss(.25,-.10-ro*.4,h.z)*ss(-4.4,-3.9,h.x)*ss(2.75,2.55,h.x);
  if(in_>0.){float an=atan(h.y,-h.z),x=abs(fract((h.x+(h.y>0.?2.79:2.17))/1.24+.5)-.5)*1.24,y=(abs(an)-1.17)*${f(RI)},on=ss(-3.5,-3.2,h.x)*ss(1.4,1.2,h.x)*uLw,bl=.02+ro*q*.5;vec3 w=vec3(.10,.115,.12)*uKy+LC*on*(.42/(max(x-.18,0.)*max(x-.18,0.)+y*y+.12)+26.*sb(abs(x),.18,bl)*sb(abs(y),.03,bl));
   if(h.x>1.18)w=mix(.1,1.,uKy)*vec3(.27,.21,.12)*(.7+.6*ss(.5,1.,abs(fract(h.x/.264)-.5)*2.));w+=heatc(uT.y)*.10+vec3(.03,.10,.16)*(uI.x*exp(-2.*dot(h.xy-VA[0].xy,h.xy-VA[0].xy))+uI.y*exp(-2.*dot(h.xy-VA[1].xy,h.xy-VA[1].xy))+uI.z*exp(-2.*dot(h.xy-VA[2].xy,h.xy-VA[2].xy)));e=mix(e,w,in_);}}
 if(c>.27&&b<0.){float D=b*b-a*(c-.25);if(D>-ro*.1){float x=p.x+r.x*(-b-sqrt(max(D,0.)))/a,k=ss(-.40-ro,-.30+ro,x)*ss(3.15+ro,3.05-ro,x)*ss(-ro*.10,.05+ro*.55,D);e=mix(e,heatc(twx(x))+vec3(.05,.045,.04),k);}}
 return e;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
vec3 spec(vec3 N,vec3 v,vec3 l,float a,vec3 F0){vec3 H=normalize(v+l);float nh=max(dot(N,H),0.),nl=max(dot(N,l),0.),nv=max(dot(N,v),.05),vh=max(dot(v,H),0.);float g=.25/max(mix(nl*nv,1.,a*.5+.1),.02);return (F0+(1.-F0)*pow(1.-vh,5.))*min(ggx(nh,a),60.)*g*nl;}
vec3 lit(vec3 p,vec3 N,vec3 v,vec3 df,vec3 F0,float a){vec3 d=uAr.xyz-p;float q=dot(d,d);vec3 l=d/sqrt(q);return uAc*uAr.w/(q*7.+.05)*(df*(max(dot(N,l),0.)*.8+.2)+spec(N,v,l,max(a,.05),F0));} // 手里那件工具的光：弧光、火
`;

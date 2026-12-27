// 各个着色器共用的数据和函数：舱的位置、水面高度、焦散、舱内光
import { THREE } from '../kit.js';
import L from './layout.js';
const f = v => { const s = String(+(+v).toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
export const CR = .50; // 主阀腔口半径
const comps = [...L.comps.map(c => [c.c[0], c.c[1], 0, c.ri]), [L.core.c[0], L.core.c[1], 0, .53]];
export const PZ = [...L.comps.map(() => .485), .52], PR = [...L.comps.map(c => Math.sqrt(c.ri ** 2 - .485 ** 2)), .515]; // 每个舱玻璃所在的深度和半径
export const U = { // 共用 uniform，全部着色器指向同一份
  uT: { value: 0 }, uSy: { value: new Float32Array(6).fill(-99) }, uTl: { value: 0 }, uLp: { value: new Float32Array(7).fill(1) }, uRd: { value: new Float32Array(7) }, uLq: { value: comps.map(c => new THREE.Vector3(c[0], c[1] + .7, .1)) }, uEx: { value: 1 }, uFl: { value: 0 },
  uHp: { value: new THREE.Vector3(0, 0, 9) }, uHd: { value: new THREE.Vector3(0, 0, -1) }, uHi: { value: 0 }, uHc: { value: new THREE.Vector2(.985, .93) }, uHC: { value: new THREE.Vector3(1, .95, .86) }, uAp: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uAc: { value: [new THREE.Color(.62, .86, 1), new THREE.Color(1, .42, .1)] },
  tCa: { value: null }, tWv: { value: null }, uCam: { value: new THREE.Vector3() }, uFq: { value: new Float32Array(5).fill(1) }, // uFq：五盏泛光灯各自的亮度
};
export const COMMON = `
#define NCOMP 6
const vec4 CC[6]=vec4[6](${comps.map(c => `vec4(${c.map(f).join(',')})`).join(',')});
uniform float uFq[5],uT,uSy[6],uTl,uLp[7],uRd[7],uEx,uFl,uHi;uniform vec3 uLq[6],uHp,uHd,uCam,uHC;uniform vec2 uHc;uniform vec4 uAp[2];uniform vec3 uAc[2];uniform sampler2D tCa,tWv;
const vec3 LC=vec3(1.,.83,.60),RC=vec3(1.,.09,.035),XC=vec3(.42,.80,.92);
#define HC uHC
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.07+vec2(5.3,1.7);a*=.5;}return s*1.143;} // 逐层转个角度，看不出方格
vec2 wuv(int k,vec2 xz){float R=CC[k].w;vec2 q=clamp(vec2((xz.x-CC[k].x)/R,xz.y/R),-.97,.97)*.5+.5;return vec2((float(k)+q.x)/6.,q.y);}
float swl(int k,float x){x+=float(k)*2.3;return sin(x*2.9+uT*.83)*.0062+sin(x*6.7-uT*1.31)*.0028;} // 停着的水也在慢慢晃
float surf(int k,vec2 xz){return uSy[k]+swl(k,xz.x+xz.y*.6)+uTl*(xz.x-CC[k].x)+textureLod(tWv,wuv(k,xz),0.).r;}
float surf0(int k,float x){return uSy[k]+swl(k,x+.28)+uTl*(x-CC[k].x);}
float caus(vec2 p){float a=texture(tCa,p*.55+vec2(uT*.031,uT*.022)).r,b=texture(tCa,p.yx*.47-vec2(uT*.027,-uT*.035)).r;return min(a,b);}
vec3 headl(vec3 p){vec3 d=p-uHp;float l=length(d);float c=dot(d/l,uHd);return HC*uHi*smoothstep(uHc.y,uHc.x,c)*(.35+.65*smoothstep(uHc.x-.004,1.,c));}
vec3 outEnv(vec3 r,float ro){float u=r.y;vec3 e=mix(vec3(.004,.012,.018),vec3(.03,.085,.11),smoothstep(-.5,.8,u))*(.5+uEx);
 float k=mix(.965,.55,ro),s=smoothstep(k-.10-.5*ro,k+.02,dot(r,normalize(vec3(-.42,.72,.62))));e+=XC*uEx*s*mix(3.4,.55,ro);s=smoothstep(k-.06-.5*ro,k+.03,dot(r,normalize(vec3(.75,.25,.55))));e+=vec3(.9,.95,1.)*uEx*s*mix(1.6,.25,ro);e+=vec3(.5,.7,.8)*uEx*exp(-abs(r.y-.18)*mix(26.,4.,ro))*.10;return e;}
// 舱内反射：把反射方向打到球壁上，按那一点离灯多远给亮度，前面开口处看到外面
vec3 env(vec3 p,vec3 r,float ro,int c){vec3 e=outEnv(r,ro);if(c>5)return e;vec3 o=p-CC[c].xyz;float R=CC[c].w,b=dot(o,r),q=dot(o,o)-R*R,t=-b+sqrt(max(b*b-q,0.));vec3 h=o+r*t,l=uLq[c]-CC[c].xyz;float op=smoothstep(.30-ro*.4,.62+ro*.4,h.z/R);
 vec3 dl=h-l;float d2=dot(dl,dl);vec3 w=LC*uLp[c]*(.34/(d2+.28)+.07)*(1.-.35*smoothstep(.2,-.9,h.y/R));w+=RC*uRd[c]*(.22/(d2+.6)+.03);float un=smoothstep(.03,-.03,h.y+CC[c].y-uSy[c]);w*=mix(vec3(1.),vec3(.16,.52,.55),un);w*=.86+.28*smoothstep(.02,.0,abs(fract(atan(h.y,h.x)*1.9099)-.5)-.44);
 e=mix(w,e,op);vec3 L=normalize(l-o);float g=max(dot(r,L),0.),n=mix(900.,7.,sqrt(ro));e+=(LC*uLp[c]*3.2+RC*uRd[c]*1.2)*pow(g,n)*(n+8.)*.0042*(1.+ro*4.);return e;}
`;
export const mats = list => list; // 只为读着顺

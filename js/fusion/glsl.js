// 光环自己的光。磁靴、陶瓷砖、铜线圈都按它现在的形状来照：光鼓到哪边，哪边的墙就亮、就烫
// 环的形状 = 三处鼓包 + 一段热斑 + 整个环往一边偏多少；照明、画面、小图都用同一套数
import { THREE, TAU } from '../kit.js';
import { R } from './layout.js';
export const U = {
  uB: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, .5, 0)) }, // 角度、鼓出多少、多宽、那边的墙多烫
  uC: { value: new THREE.Color(.36, .70, 1.40) }, uP: { value: 1 }, uT: { value: 0 }, uTi: { value: 0 }, uHot: { value: 0 }, uWb: { value: .012 }, uCity: { value: 1 }, uClose: { value: 0 },
  uLean: { value: new THREE.Vector2() },              // 整个环往哪边偏，世界单位，x 是正右，y 是正后
  uS: { value: new THREE.Vector4(0, 0, .3, 0) },      // 热斑：角度、往外甩出多少、多宽、多烫（0 就是没有）
  uSw: { value: 1 },                                  // 光环从正后方往两边合拢了几成，1 是一整圈
  uM: { value: [0, 1].map(() => new THREE.Vector2(0, 0)) }, // 烧黑的砖：角度、多黑
  uD: { value: new Float32Array(8) },                 // 城里八片各亮几成
  uPh: { value: 0 }, uFl: { value: 0 }, uGo: { value: 0 }, uCo: { value: 0 }, uKick: { value: 0 }, // 电缆里的光点走到哪、往哪边（1 进城，-1 进线圈）、进城的那几根多亮、进线圈的那几根多亮、刚切档那一下
};
export const BUMP = `uniform vec4 uB[3],uS;uniform vec2 uLean;uniform float uT,uWb,uSw;
float ang(float a){return mod(a+9.42477796,6.28318531)-3.14159265;}
float spot(float a){float d=ang(a-uS.x);return uS.w*exp(-d*d/(uS.z*uS.z*.55));}
float swept(float a){return smoothstep(-.03,.03,uSw*1.04-abs(ang(a-1.57079633))/3.14159265);}
float bulge(float a){float s=uLean.x*cos(a)+uLean.y*sin(a),e=ang(a-uS.x);s+=uS.y*exp(-e*e/(uS.z*uS.z));for(int i=0;i<3;i++){float d=ang(a-uB[i].x);s+=uB[i].y*exp(-d*d/(uB[i].z*uB[i].z));}return s+uWb*(sin(a*5.+uT*3.1)+.7*sin(a*9.-uT*4.7));}`;
// 给标准材质加上光环的照明。o.wall：贴着光的墙会烧红；o.coil：线圈会发红
export function lit(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wq=vec4(position,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
vW=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;uniform vec3 uC;uniform vec2 uM[2];uniform float uP,uHot,uClose;${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${o.wall ? `{float a=atan(-vW.z,vW.x),rr=length(vW.xz),k=0.;for(int i=0;i<2;i++){float d=ang(a-uM[i].x)*3.9,y=vW.y-.02;k+=uM[i].y*smoothstep(.40,.10,length(vec2(d*.9,y*1.15))+.05*sin(d*31.+y*17.)+.04*sin(y*43.-d*11.));}diffuseColor.rgb*=mix(vec3(1.),vec3(.05,.045,.04),clamp(k,0.,1.)*smoothstep(3.5,3.7,rr));}` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{float rr=max(length(vW.xz),.001),a=atan(-vW.z,vW.x),q=${R.toFixed(1)}+bulge(a);vec3 l=vec3(vW.x/rr*q,0.,vW.z/rr*q)-vW;float d=length(l);l/=max(d,.001);vec3 lv=normalize((viewMatrix*vec4(l,0.)).xyz);
float dx=abs(rr-${R.toFixed(1)}),ok=dx<1.02?1.:smoothstep(.22,.50,vW.y*1.0/dx);ok*=mix(1.,.72,smoothstep(.3,-.6,vW.y));
float hs=spot(a);vec3 uCC=mix(uC,vec3(1.9,1.25,.72),clamp(hs,0.,1.)*.8);float e=uP*swept(a)*(1.+1.1*hs)*ok/(d*(1.+d*.62)+.10),nl=dot(normal,lv),df=max(nl*.86+.14,0.);
reflectedLight.directDiffuse+=uCC*e*df*material.diffuseColor*1.15;
vec3 vv=normalize(vViewPosition),h=normalize(lv+vv);float al=clamp(material.roughness*material.roughness+.10/(d+.25),.03,1.),nh=max(dot(normal,h),0.),den=nh*nh*(al*al-1.)+1.;
reflectedLight.directSpecular+=uCC*e*material.specularColor*(al*al/(3.1416*den*den))*smoothstep(-.05,.35,nl)*.42;}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${o.wall ? `{float a=atan(-vW.z,vW.x),rr=length(vW.xz),k=0.;for(int i=0;i<3;i++){float d=ang(a-uB[i].x);k+=uB[i].w*exp(-d*d*34.);}k*=smoothstep(3.62,3.86,rr)*exp(-vW.y*vW.y*7.);totalEmissiveRadiance+=vec3(2.3,.42,.05)*k*k*(.55+.45*k);}` : ''}
${o.coil ? `{float k=clamp(uHot,0.,1.2);k=k*k;float nv=abs(dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=mix(vec3(.85,.07,.01),vec3(1.7,.42,.06),k*k)*k*(.16+.84*pow(nv,1.5))*(.86+.14*sin(vW.y*9.));}` : ''}`);
  };
  m.customProgramCacheKey = () => 'fus' + (o.wall ? 'w' : '') + (o.coil ? 'c' : ''); return m;
}
// 光环：里面一条亮芯，外面两层会流动的丝。形状在顶点里算，和照明用同一个函数
const VS = k => `varying vec3 vN,vE;varying vec2 vU,vH;uniform float uTi;${BUMP}
void main(){vU=uv;float a=uv.x*6.28318531,b=uv.y*6.28318531,s=bulge(a),hs=spot(a),r=${k.toFixed(3)}*mix(1.,.80,uTi)*(1.+.45*clamp(s*1.6,0.,1.))*(1.+.75*hs);vH=vec2(hs,swept(a));
vec2 e=vec2(cos(a),-sin(a));float q=${R.toFixed(1)}+s+cos(b)*r*(1.+.55*clamp(s*1.4,0.,1.));vec3 p=vec3(e.x*q,sin(b)*r,e.y*q);
vec4 v=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*vec3(e.x*cos(b),sin(b),e.y*cos(b)));vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`;
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p,vec2 w){vec2 i=floor(p),f=fract(p),u=mod(i,w),v=mod(i+1.,w);f=f*f*(3.-2.*f);return mix(mix(h2(u),h2(vec2(v.x,u.y)),f.x),mix(h2(vec2(u.x,v.y)),h2(v),f.x),f.y);}`;
const torus = (n, m) => { const g = new THREE.BufferGeometry(), p = new Float32Array((n + 1) * (m + 1) * 3), u = new Float32Array((n + 1) * (m + 1) * 2), x = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; u[k * 2] = i / n; u[k * 2 + 1] = j / m; const a = i / n * TAU; p[k * 3] = Math.cos(a) * R; p[k * 3 + 2] = -Math.sin(a) * R; if (i < n && j < m) x.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(x); return g; };
export function plasma() {
  const g = new THREE.Group(), mk = (r, frag, o, n, m) => { const q = new THREE.Mesh(torus(n, m), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS(r), fragmentShader: `varying vec3 vN,vE;varying vec2 vU,vH;uniform float uT,uP,uTi,uClose;uniform vec3 uC;${NOISE}void main(){if(vH.y<.02||uP<.025)discard;float f=abs(dot(normalize(vN),normalize(vE)));${frag}float hk=clamp(vH.x,0.,1.2);gl_FragColor.rgb=mix(gl_FragColor.rgb,dot(gl_FragColor.rgb,vec3(.3,.4,.3))*vec3(2.6,1.65,.85),hk*.85)*(1.+1.25*hk)*vH.y;}`, ...o })); q.frustumCulled = false; g.add(q); return q; };
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  // 芯子：细细一条白热的线，亮斑一股一股往前跑。推近时压暗，别把夹点冲白
  mk(.066, 'float w=n2(vec2(vU.x*60.-uT*9.,vU.y*3.),vec2(60.,3.))*.6+n2(vec2(vU.x*140.-uT*21.,vU.y*5.),vec2(140.,5.))*.4;vec3 c=mix(vec3(.10,.42,1.5),vec3(1.0,1.45,1.9),f*f*(.35+.65*w))*(.6+.9*w);gl_FragColor=vec4(c*uP*mix(1.35,.95,uClose),1.);', {}, 260, 12).renderOrder = 2;
  // 缠着芯子的丝，两层，转的方向相反
  mk(.150, 'float a=n2(vec2(vU.x*42.-uT*5.,vU.y*6.+vU.x*24.),vec2(42.,6.)),b=n2(vec2(vU.x*96.-uT*13.,vU.y*8.-vU.x*32.),vec2(96.,8.));float k=1.-abs(2.*a-1.),q=1.-abs(2.*b-1.);k=pow(k,7.)*1.5+pow(q,9.)*.9;gl_FragColor=vec4((vec3(.05,.20,.80)*.32+mix(vec3(.08,.36,1.4),vec3(.55,1.0,1.7),k)*k)*(.35+.65*f)*uP*mix(1.15,.75,uClose),1.);', { ...add }, 260, 16).renderOrder = 3;
  mk(.235, 'float a=n2(vec2(vU.x*30.-uT*3.,vU.y*5.-vU.x*20.),vec2(30.,5.)),k=pow(1.-abs(2.*a-1.),6.);gl_FragColor=vec4((vec3(.03,.13,.60)*.30*f+vec3(.06,.32,1.2)*k*.9)*smoothstep(0.,.5,f)*uP*mix(1.,.55,uClose),1.);', { ...add }, 240, 16).renderOrder = 4;
  // 最外一层薄雾，边上淡出去
  mk(.42, 'gl_FragColor=vec4(vec3(.03,.13,.55)*pow(f,2.4)*.55*uP*mix(1.,.45,uClose),1.);', { ...add }, 160, 14).renderOrder = 5;
  return g;
}

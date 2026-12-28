// 两根同轴转子。风扇盘、低压压气级与低压涡轮同步；心轴带高压级。
// 短舱沿上下面切开，绕着机轴看仍能读到叶尖间隙和外涵道。
import { THREE as T, TAU, grp, mesh, mg, tube, at, clamp, lerp } from '../kit.js';
import { L } from './layout.js';
import { B, X, Z, skin, ring, rim, rail, circ, row, vanes, batch, palette } from './metal.js';
import { service } from './service.js';
import { Storm } from './storm.js';
import { Guest } from './guest.js';

const place=(x,r,a,w,h,d,tilt=0)=>at(new T.BoxGeometry(w,h,d),x,...circ(r,a),a,0,tilt);
const tilted=(geo,x,y,z,a)=>at(geo,x,y,z,0,0,a);
const H=TAU/2;
function intake(P,R){
  const {add,bake}=batch(R);
  const x=L.fanX;
  // 长前掠大扇，圆锥螺纹跟着旋转；根部在轮毂后面，尖端留出工作间隙。
  add(P.main,vanes(x,.40,L.disk,L.blades,.57,1,true));
  const trims=[],cuffs=[];
  for(let i=0;i<L.blades;i++){
    const a=i*TAU/L.blades,p=[];
    for(let j=0;j<=8;j++){
      const t=j/8,r=lerp(.49,L.disk-.006,t),w=TAU/L.blades;
      const b=a+.24*t*t-.17*t-.5*w*(.91+.015*Math.sin(t*H))*(1.03+.06*t);
      p.push([x+.57*(-.5*(.97-.4*t)+.19*t*t)-.004,...circ(r,b)]);
    }
    trims.push(tube(p,.012,10,5));
    cuffs.push(place(x,.54,a,.25,.14,.065));
  }
  add(P.white,...trims);add(P.dark,...cuffs);
  add(P.iron,ring(-3.98,-3.81,.526,.578,.08,64),ring(-3.812,-3.62,.561,.51,.08,66));
  add(P.steel,rim(-3.99,.521,.015,64),...row(14,a=>X(-3.968,...circ(.503,a),.019,.059,8)));
  add(P.glass,skin([[-4.353,.001],[-4.344,.105],[-4.285,.186],[-4.20,.300],[-4.103,.398],[-4.01,.473],[-3.90,.495]],0,TAU,72));
  const pts=[];
  for(let i=0;i<=66;i++){
    const t=i/66,a=t*TAU*1.19,r=lerp(.048,.435,t);
    const p=[[-4.353,.001],[-4.344,.105],[-4.285,.186],[-4.20,.300],[-4.103,.398],[-4.01,.473]];
    const j=p.findIndex(q=>q[1]>r);
    const nx=lerp(p[j-1][0],p[j][0],(r-p[j-1][1])/(p[j][1]-p[j-1][1]));
    pts.push([nx-.013,...circ(r,a)]);
  }
  add(P.chalk,tube(pts,.028,80,8));add(P.dark,X(-3.55,0,0,.47,.93));
  bake();
}

function section(P,g,Lx,face){
  const o=batch(g);
  for(let j=0;j<Lx.length;j++){
    const [x,ri,ro,n]=Lx[j],dir=face===P.thermal?-1:1;
    o.add(face,vanes(x,ri-.027,ro,n,face===P.main?.19:.203,dir,false));
    o.add(P.iron,ring(x-.119,x+.122,ri,ri,.118,36));
    o.add(P.steel,rim(x-.093,ri,.018,36));
  }
  o.bake();
}
function rotors(P,b) {
  intake(P,b.low);
  section(P,b.low,L.low,P.compressor);
  section(P,b.high,L.high,P.compressor);
  section(P,b.high,L.turbine.slice(0,1),P.thermal);
  section(P,b.low,L.turbine.slice(1),P.thermal);
  const a=batch(b.high),q=batch(b.low);
  a.add(P.steel,ring(-2.01,2.57,.497,.412,.173,42),X(.409,0,0,.33,4.93));
  a.add(P.bronze,ring(.4,.79,.54,.58,.137),ring(1.95,2.25,.571,.614,.138));
  a.add(P.cool,ring(.85,1.88,.473,.46,.059),...row(7,r=>place(1.38,.486,r,.96,.031,.043)));
  q.add(P.cool,X(-.07,0,0,.287,7.43),X(-2.64,0,0,.53,1.326));
  q.add(P.iron,skin([[3.6,.64],[3.78,.65],[4.17,.575],[4.65,.458],[5.35,.292],[5.64,.149],[5.76,.002]],0,TAU,58));
  q.add(P.bronze,rim(4.03,.61,.019),rim(4.25,.568,.019));
  a.bake();q.bake();
  // 静叶之间留下能看见主轴的纵剖面。
  const stat=batch(b.root);
  for(const [x,ri,ro] of [...L.low,...L.high,...L.turbine]){
    const heat=x>2;
    const st=heat?P.rear:P.vane;
    stat.add(st,...row(18,a=>a<.61||a>2.66?
      place(x+.209,(ri+ro)*.5,a,.117,ro-ri,.063,.05):null).filter(Boolean));
    stat.add(P.haze,skin([[x+.127,ri],[x+.13,ro+.037],[x+.24,ro+.045],[x+.244,ri]],2.54,TAU+.58,32));
    stat.add(heat?P.bronze:P.ice,rail(x+.222,ro+.032,2.56,TAU+.52,.014,26));
  }
  stat.bake();
}

function nacelle(P,b){
  const body=batch(b.root),{add}=body;
  add(P.dark,ring(-4.26,-3.12,1.964,2.035,.018,80));
  add(P.coat,skin([[-4.455,2.077],[-4.411,2.134],[-4.20,2.207],[-3.67,2.234],[-3.48,2.227],[-3.47,2.15],[-4.211,2.127]],0,TAU,92));
  add(P.white,skin([[-4.171,1.927],[-4.325,1.95],[-4.435,1.988],[-4.468,2.04],[-4.458,2.09],[-4.418,2.134],[-4.323,2.182]],0,TAU,96));
  add(P.blue,ring(-3.56,-3.19,2.242,2.231,.276,88));
  add(P.glass,rim(-3.665,2.232,.015,86),rim(-3.525,2.240,.018,86));
  add(P.cool,rim(-3.21,2.198,.044));
  add(P.yellow,rail(-3.38,2.248,.42,1.31,.036),rail(-3.38,2.248,1.39,2.17,.036));
  // 半剖短舱的两层蒙皮、开口边缘和径向肋。内壁深色压住背景。
  const A=2.275,C=TAU+.627;
  const wall=(m,s,e,r0,r1,depth=.115)=>{
    add(m,skin([[s,r0-depth],[s,r0-.047],[s+.034,r0],[e-.04,r1],
      [e,r1-.04],[e,r1-depth],[e-.05,r1-depth-.024],[s+.04,r0-depth-.02],[s,r0-depth]],A,C,58));
  };
  wall(P.blue,-3.17,-1.5,2.218,2.081);
  wall(P.coat,-1.476,1.68,2.071,1.965);
  wall(P.blue,1.7,3.45,1.965,1.766);
  wall(P.haze,3.47,4.29,1.764,1.512);
  // 检修口只掀开朝人的一片。下沿保留整块蒙皮和后整流罩的收口。
  const collar=(m,x0,x1,r0,r1,a,b)=>add(m,skin([[x0,r0],[x1,r1]],a,b,23));
  collar(P.coat,-3.12,-1.48,2.238,2.088,A+.05,A+.386);
  collar(P.blue,-1.50,1.66,2.107,1.984,A+.06,A+.194);
  collar(P.white,1.71,3.447,1.993,1.79,A+.182,A+.388);
  collar(P.coolant,1.74,3.429,1.998,1.796,A+.143,A+.179);
  collar(P.coat,3.49,4.23,1.791,1.559,A+.057,A+.551);
  add(P.white,skin([[4.201,1.53],[4.29,1.519],[4.313,1.488],[4.291,1.421]],A-.11,C+.047,49));
  add(P.dark,skin([[3.514,1.668],[3.529,1.772],[3.644,1.739],[3.672,1.603]],A-.046,C+.034,46));
  // 消光内包层，两道纵向承力边。
  add(P.dark,skin([[-3.22,2.033],[-1.55,1.895],[1.62,1.758],[3.42,1.59],[4.29,1.40]],A,C,53));
  const stations=[[-3.18,2.18],[-2.41,2.09],[-1.53,2.065],[-.09,2.019],[1.64,1.927],[2.61,1.813],[3.46,1.746],[4.21,1.501]];
  for(const [x,r] of stations){
    add(P.haze,skin([[x-.043,r-.28],[x-.047,r],[x+.044,r],[x+.035,r-.28],[x-.043,r-.28]],A,C,43));
    add(P.dark,rail(x,r-.20,A,C,.055,34));
  }
  for(const a of [A,C]){
    const edge=stations.map(([x,r])=>[x,...circ(r,a)]);
    add(P.steel,tube(edge,.081,32,8));
    add(P.coolant,tube(stations.map(([x,r])=>[x,...circ(r-.166,a)]),.039,32,8));
    add(P.glass,tube(stations.map(([x,r])=>[x,...circ(r-.236,a)]),.058,32,7));
  }
  // 吊架夹持在短舱顶；机翼延伸到画面外。
  // 剖面从圆钝前缘逐渐收成尖后缘，整片机翼掠过画幅。
  const foil=new T.Shape();
  foil.moveTo(-5.7,0);foil.bezierCurveTo(-5.67,.67,-2.26,.68,.64,.37);
  foil.lineTo(5.81,.053);foil.lineTo(5.81,-.11);
  foil.bezierCurveTo(.35,-.19,-5.58,-.73,-5.7,0);
  const wing=new T.ExtrudeGeometry(foil,{depth:28,curveSegments:24,bevelEnabled:false});
  wing.translate(0,3.135,-15);
  wing.applyMatrix4(new T.Matrix4().set(1,0,.27,0,0,1,.046,0,0,0,1,0,0,0,0,1));
  add(P.haze,wing);
  // 吊点上下都有压板，从尾部看也能辨认机翼和短舱之间的连接。
  for(const x of [-2.23,1.46]){
    add(P.dark,B(x,2.818,-.1,1.34,.17,1.24,.071));
    add(P.steel,B(x,2.873,-.1,1.441,.104,1.35,.042));
  }
  add(P.dark,at(new T.BoxGeometry(.069,.036,28),-3.39,2.79,-1,-.046,.264,0));
  add(P.steel,at(new T.BoxGeometry(.031,.048,28),-3.58,2.78,-1,-.046,.264,0));
  add(P.steel,tilted(B(0,0,0,1.01,1.74,1.09,.092),-1.916,2.307,-.071,-.55),
    tilted(B(0,0,0,.86,1.45,.99,.091),1.76,2.24,-.142,-.59));
  add(P.blue,B(-.1,2.54,-.29,4.04,.437,.815,.113));
  add(P.dark,B(-.06,2.573,.153,3.24,.171,.09,.061));
  add(P.coolant,B(-.05,2.57,.197,2.24,.035,.034));
  for(const x of [-1.79,-1.53,1.37,1.62])add(P.iron,Z(x,2.55,.172,.084,.124,6));
  // 绕过风扇的固定导流支柱。
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    if(a>.48&&a<2.54)continue;
    add(P.haze,place(-3.128,1.269,a,.32,1.423,.133,-.08));
  }
  // 火端收口，内衬打开。近侧热段的分瓣边界和窄护带。
  add(P.iron,skin([[3.82,1.176],[4.12,1.358],[4.62,1.172],[5.24,1.04],[5.29,.99],[5.23,.953],[4.48,1.092],[3.82,1.042],[3.82,1.176]],0,TAU,64));
  add(P.bronze,ring(3.94,4.06,1.29,1.352,.046),rim(4.14,1.357,.016),rim(4.71,1.149,.026));
  for(let i=0;i<22;i++){
    const a=i*TAU/22;
    add(i%2?P.iron:P.rear,place(4.893,1.127,a,.809,.057,.303,-.176));
  }
  add(P.iron,ring(5.22,5.31,1.068,1.034,.087));
  body.bake();
}

function burner(P,b){
  const {add,bake}=batch(b.root);
  add(P.iron,ring(.32,.468,.939,.928,.23),ring(2.03,2.20,.978,.972,.19));
  add(P.bronze,ring(.466,.52,.919,.908,.157),ring(1.97,2.03,.942,.937,.159));
  add(P.ember,skin([[.467,.70],[1.17,.896],[2.042,.856],[2.04,.659],[.48,.61]],2.55,TAU+.67,42));
  for(let j=0;j<11;j++){
    const a=j*TAU/11;
    if(a>.66&&a<2.36)continue;
    const [y,z]=circ(.737,a);
    add(P.iron,X(.671,y,z,.184,.36,18),X(1.902,y,z,.143,.21,19));
    add(P.orange,X(1.33,y,z,.127,.969,16));
  }
  // 切开的燃烧室下方可从侧面看到内芯，不堆叠多层全屏透明材质。
  add(P.orange,ring(.57,.674,.588,.571,.097),ring(1.83,1.942,.53,.601,.074));
  add(P.bronze,...row(14,a=>X(.54,...circ(.774,a),.075,.302,10)));
  bake();
  const glow=b.burn=new T.PointLight(0xff5c13,2.1,3.47,1.51);glow.position.set(1.257,0,.74);b.root.add(glow);
  b.plume=jet(b.root);
}

function jet(parent){
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{time:{value:0},power:{value:.7},heat:{value:0},lit:{value:1},full:{value:1}},
    vertexShader:`varying vec3 pt;varying float edge;
      void main(){
        pt=position;vec4 v=modelViewMatrix*vec4(position,1.);
        edge=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec3 pt;varying float edge;uniform float time,power,heat,lit,full;
     float hash(vec2 p){
       vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1137,.1489));
       k+=dot(k,k.yzx+21.27);
       return fract((k.x+k.y)*k.z);
     }
     float n(vec2 p){
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
     }
     void main(){
      float a=atan(pt.y,pt.z),x=pt.x;
      float phase=x-time*(1.3+1.24*power);
      float u=sin(4.*a+.45*x)*.58+sin(7.*a-2.*x+time*.45)*.15;
      float v=n(vec2(phase*3.,u*4.5+2.1*pt.y));
      float w=n(vec2(phase*6.-v,u*22.+3.*pt.z));
      float threads=pow(.52+.48*sin(35.*a+2.*x+v*3.+u),2.);
      float streak=.15+.31*v+.43*threads+.31*w;
      vec3 c;float amp;
      if(x>4.) {
        float z=max(0.,x-5.14);
        float decay=exp(-z*(1.28-.47*power));
        amp=decay*streak*smoothstep(.00,.32,z)*(1.-smoothstep(1.7,3.5+v,z));
        c=mix(vec3(.20,.55,.99),vec3(.37,.63,1.),edge);
        c=mix(c,vec3(.95,.38,.095),heat*(.34+decay*.37));
      } else {
        amp=streak*smoothstep(.57,1.21,x)*(1.-smoothstep(1.58,2.38,x));
        c=mix(vec3(.25,.65,1.),vec3(.99,.285,.055),smoothstep(.84,1.32,x+v*.34));
      }
      amp*=max(full,smoothstep(-.15,.15,pt.y));
      gl_FragColor=vec4(c,lit*amp*(.17+.43*power)*(.40+.57*edge));
     }`
  });
  const ref=mesh(mg([skin([[.66,.52],[1.2,.65],[1.92,.59],[2.21,.51]],0,TAU,42),
    skin([[5.13,.89],[5.59,.84],[6.69,.66],[9.24,.37]],0,TAU,48),
    skin([[5.14,.79],[5.91,.75],[6.48,.79],[8.92,.82]],0,TAU,48),
    skin([[5.13,.95],[6.63,1.05],[8.98,1.28]],0,TAU,48)]),m,false);
  ref.renderOrder=3;parent.add(ref);return m.uniforms;
}

// 只着半圈时，下半圈的燃烧室是黑的
function halved(m){
  const u={value:1};
  m.onBeforeCompile=q=>{
    q.uniforms.uFull=u;
    q.vertexShader='varying vec3 vAt;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=position;');
    q.fragmentShader='varying vec3 vAt;uniform float uFull;\n'+q.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=max(smoothstep(-.12,.10,vAt.y),uFull);');
  };
  m.customProgramCacheKey=()=>'half';return u;
}

export class Body {
  constructor(M){
    this.root=grp();this.low=grp();this.high=grp();this.root.add(this.low,this.high);
    this.P=palette(M);this.half=[this.P.orange,this.P.ember].map(halved);this.P.chalk=new T.MeshBasicMaterial({color:0xedebda});
    rotors(this.P,this);nacelle(this.P,this);burner(this.P,this);
    this.faceLamp=new T.PointLight(0x8ad7ff,2.87,5.85,1.56);this.faceLamp.position.set(-3.32,.84,2.87);
    this.root.add(this.faceLamp);
    // 云海反光托起背光侧的蒙皮与后整流罩。
    this.bounce=new T.DirectionalLight(0x96c3ea,1.16);
    this.bounce.position.set(-1,-7,3.7);this.root.add(this.bounce);
    this.sky=new Storm(this.root);this.guest=new Guest(this.root);
    this.init();this.reset();
    // 推近时只压低后景叶片的反光，避免高速闪光淹没焊缝和手里的工具。
    this.backdrop=['compressor','thermal','main','vane','rear','haze','steel','coat','cool'].map(k=>{
      const m=this.P[k];return {m,bright:m.envMapIntensity,rough:m.roughness,c:m.color.clone()};
    });
  }
  frame(G,dt){
    this.low.rotation.x=-G.turn*TAU;
    this.high.rotation.x=-(G.coreTurn||0)*TAU;
    const s=G.sim;
    const fl=s.flame??1;
    const heat=clamp((s.heat-.5)*1.85),thrust=clamp(s.rpm);
    const near=G.cur?.axial?G.near*.36:G.near;
    if(this.lastNear!==near){
      for(const {m,bright,rough,c} of this.backdrop){
        m.roughness=lerp(rough,.68,near);m.envMapIntensity=bright*(1-.55*near);
        m.color.copy(c).multiplyScalar(1-.34*near);
      }
      this.P.orange.emissiveIntensity=(.85-.22*near)*fl;this.lastNear=near;
    }
    const full=s.half??1;for(const u of this.half)u.value=full;this.plume.full.value=full;
    this.plume.time.value=G.now;this.plume.power.value=thrust*fl;this.plume.lit.value=fl;this.plume.heat.value=heat;
    this.burn.intensity=(1.15+.05*Math.cos(G.now*39)+thrust*.76+heat*.62)*(1-.24*near)*fl;
    if(this.lastFlame!==fl){this.P.orange.emissiveIntensity=(.85-.22*near)*fl;this.P.ember.emissiveIntensity=.85*fl;this.lastFlame=fl;}
    this.serviceStep(G,dt);this.sky.step(G);this.guest.frame(G,dt);
    if(dt>0&&!G.over&&!G.hud.calling)this.leaks(G,dt);
  }
}

Object.assign(Body.prototype,service);

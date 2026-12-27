// 流向从左到右。风扇、压气机、燃烧室和涡轮各有独立观察机位。
// 穿过雨墙后切到气阀检修，开阀复燃，再拉到机翼外的晨光。
import {THREE as T,V,TAU,clamp,lerp,sm} from '../kit.js';
import {Reel,path,ease,framePoster} from '../cinema.js';
import {L} from './layout.js';
import {IW} from './tools.js';
import {S as A} from './audio.js';

const light=(key,env,rim,exposure=1)=>({key,env,rim,exposure,keyColor:0xc7e4ff,rimColor:0xffb165});
const ramp=(a,b,c,d,t)=>sm(a,b,t)*(1-sm(c,d,t));
const flare=(t,at)=>Math.exp(-Math.abs(t-at)*13);
const pulse=(t,at)=>flare(t,at)+.47*flare(t,at+.25);
const axis=V(...L.gate);
const shots=[
  {d:5.9,f(k,t){
    // 贴着机翼背光的一侧进场，闪电只照亮云和金属，不整屏漂白。
    const q=ease(k,1.49),strike=pulse(t,2.14);
    return {at:path([[-.15,.065,.13],[-.67,.07,.24],[-1.26,.10,.19]],q),
      n:path([[-.42,-.236,1],[-.84,-.074,1],[-1.68,.055,1]],q),d:lerp(16.17,13.51,q),
      cover:1.99,roll:lerp(.057,-.028,q),fov:34,rpm:.73+.24*q,core:1.18+.21*q,
      heat:.49,storm:strike,flash:.079*strike,shake:.087+.36*strike,flow:.64,
      light:light(1.35+q+strike*2.9,.62+.21*q,2.09,1.01),face:3.36+4*strike,bloom:.68};
  }},
  {d:5.7,f(k,t){
    // 变速时始终跟住同一片叶，前缘从轮毂一直扫到机匣。
    const q=ease(k,1.45),slow=ramp(.09,1.42,4.66,5.7,t);
    return {at:path([[-3.76,.075,.12],[-3.82,0,-.039],[-3.95,-.039,.075]],q),
      n:path([[-1,-.096,.43],[-1,.014,.055],[-1,.105,-.23]],q),
      d:lerp(10.93,10.05,q),fov:33,cover:1.79,rpm:.91-.854*slow,core:1.39-1.25*slow,
      heat:.47,light:light(1.9,.77,2.4,.94),face:3.54,roll:lerp(-.035,.027,q),
      flow:.94-.45*slow,bloom:.43,ap:.59,focus:-.13};
  }},
  {d:4.3,f(k,t){
    const q=ease(k,1.29);
    return {at:path([[-4.18,-.21,.68],[-4.23,.092,.39],[-3.92,.18,.86]],q),
      n:path([[-1,-.116,-.19],[-1,.053,.21],[-1,.16,.65]],q),d:4.68-.71*Math.sin(k*Math.PI),
      fov:31.2,rpm:lerp(.21,.63,k),core:.53+.51*q,heat:.43,light:light(1.56,.84,3.3,.91),
      face:4.3,roll:.026,flow:.2,focus:-.10,ap:.97};
  },tags:[[.55,3.44,'整流锥',[-4.367,.012,.012],1]]},
  {d:6.15,f(k,t){
    // 低压级变窄，高压级接手。镜头在轴线外侧横移，不穿过旋转叶栅。
    const q=ease(k,1.42);
    return {at:path([[-2.31,.063,1.04],[-1.54,.077,1.03],[-.38,.038,.94]],q),
      n:path([[-.12,-.14,1],[.126,.006,1],[.406,.12,1]],q),
      d:4.72-.95*Math.sin(k*Math.PI),fov:34,roll:.021,ap:.81,
      rpm:.19+.17*q,core:.41+.46*q,heat:.44+.127*q,
      light:light(2.18,.63,2.54,.88),face:4.38,work:V(-2.97+2.9*q,1,2.52),flow:0,bloom:.33};
  },tags:[[.35,2.93,'低压压气机',[-2.47,.027,1.317],1],[3.14,5.88,'高压压气机',[-.758,.082,1.02],-1]]},
  {d:5.55,f(k,t){
    const q=ease(k,1.48),shock=pulse(t,3.32),cut=sm(3.33,4.59,t);
    return {at:path([[.84,-.19,.95],[1.18,-.041,.86],[1.45,.087,.72]],q),
      n:path([[-.27,-.226,1],[-.084,-.035,1],[.31,.118,1]],q),d:4.44-.63*Math.sin(k*Math.PI),
      fov:33,roll:-.025,ap:.68,rpm:.77-.39*cut,core:1.23-.65*cut,heat:.75+.18*sm(.15,.58,k)-.59*cut,
      flame:1.34-.88*cut,storm:shock,flash:.053*shock,shake:.10+.67*shock+.18*cut,
      bloom:.76,light:light(1.16,.447,1.45,.97),face:1.23,flow:0,
      haze:[[1.39,-.036,.75],.76,.26*(1-cut)]};
  },tags:[[.45,3.04,'燃烧室',[1.18,-.109,.74],-1,1]]},
  {d:6.5,f(k,t){
    const q=ease(k,1.54),work=sm(1.55,4.79,t),advance=ramp(.55,1.39,4.94,5.82,t);
    const shot=t<1.55||t>4.79?0:Math.pow(Math.max(0,Math.sin(work*TAU*5)),8);
    // 枪身不绕着软管打转，只有冲击套筒和压盖同步退开。
    return {at:path([[2.64,1.036,1.08],[2.92,1.003,1.09],[3.01,1.04,.91]],q),
      n:path([[-.42,.171,1],[.12,.065,1],[.47,-.07,1]],q),d:4.81-1.49*Math.sin(k*Math.PI),
      fov:34.2,roll:.018,ap:.82,rpm:.37-.19*Math.sin(k*Math.PI),core:.67-.32*Math.sin(k*Math.PI),
      heat:.84-.46*work,flame:.37,rattle:.58*(1-work),valve:work,wrench:advance,flow:0,
      face:4.13,work:[2.62,1.95,2.45],light:light(1.72,.62,1.58,.98),shake:shot*.14,
      tool:advance>.015?{tool:IW,spin:-1.62*work*TAU,held:true,
        at:{v:axis.clone().add(V(1.34*(1-advance),(-.63)*(1-advance),.14+.78*(1-advance)+.049*shot)),
          a:-.46-.072*shot,s:.398,tilt:.42,tx:.087}}:null};
  },tags:[[.20,2.67,'引气阀',axis,-1]]},
  {d:5.44,f(k,t){
    // 复燃从燃烧室传到热端，两条轴各自恢复转速。
    const q=ease(k,1.33),on=sm(.29,1.63,t),fl=flare(t,.96);
    return {at:path([[1.28,-.11,.91],[2.31,-.012,.886],[3.34,.097,.87]],q),
      n:path([[-.30,-.21,1],[-.109,-.109,1],[.29,.017,1]],q),d:4.27+.76*q,
      fov:33.6,ap:.84,rpm:.23+.49*sm(.21,.88,k),core:.44+.97*sm(.115,.67,k),heat:.41+.236*on,
      flame:.30+.84*on+1.03*fl,flash:.051*fl,shake:fl*.36,flow:0,
      face:1.87,work:[2.54,.66,2.52],light:light(1.77,.67,2.5,.99),bloom:.72,
      haze:[[1.81,.12,.65],1.06,.28*on]};
  },tags:[[2.11,4.96,'涡轮',[2.739,.054,1.05],1,1]]},
  {d:4.96,f(k,t){
    const q=ease(k,1.55);
    return {at:path([[2.96,-.05,.54],[3.13,.034,.36],[2.51,.046,.18]],q),
      n:path([[.39,-.146,1],[.803,-.093,1],[1.44,-.085,1]],q),
      d:lerp(8.23,12.32,q),cover:1.69,rpm:.86+.23*q,core:1.34+.17*q,heat:.58,
      fov:33.91,roll:-.043,sky:.12+.496*q,face:2.54,flow:.21,
      light:light(2.38,.78,2.84,.98),ap:.46,haze:[[5.76,-.056,0],1.06,.357]};
  },tags:[[.56,4.18,'尾喷管',[5.19,.34,.965],-1]]},
  {d:6.72,f(k,t){
    const q=ease(k,1.55);
    return {at:path([[-1.02,.06,.15],[-.72,.085,.23],[-.21,.092,.17]],q),
      n:path([[-1.81,-.126,1],[-1.07,.073,1],[-.56,-.044,1]],q),
      d:lerp(13.01,16.27,q),cover:1.93,rpm:1.04,core:1.57,heat:.58,sky:.61+.39*sm(.09,.61,k),
      light:{...light(2.48,1.02,3.7,1.06),keyColor:0xffe9c8,rimColor:0xffaf55},
      fov:34.7,ap:.30,roll:lerp(.02,-.064,q),flow:.36*(1-q),face:2.68,bloom:.58,fade:.29*sm(.93,1,k)};
  }},
];

// 叶片前的水汽沿收敛螺线进入风扇。每条都在三维空间里，受轮缘和整流锥遮挡。
function vapour(){
  const u={flow:{value:0},amp:{value:1}};
  const positions=[];
  for(let j=0;j<67;j++)for(let i=0;i<12;i++){
    positions.push(j,i/12,0,j,(i+1)/12,0);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`uniform float flow,amp;varying float alpha;
      void main(){
        float id=position.x,tail=position.y;
        float pitch=fract(id* .736835);
        float t=fract(id*.46905+flow*(.53+.27*pitch)) * 1.42-tail*.208;
        float a=id*2.39996-.37*t*t+pitch*.32;
        float r=(.64+fract(id*.34021)*1.21)*(1.+.51*pow(max(0.,1.-t),2.));
        vec3 p=vec3(-9.34+5.37*t,r*cos(a),r*sin(a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        alpha=amp*.42*(1.-tail)*smoothstep(0.,.28,t)*(1.-smoothstep(.969,1.008,t));
      }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.46,.794,1.,alpha);}`});
  const o=new T.LineSegments(g,mat);o.frustumCulled=false;o.renderOrder=3;return o;
}
export class Show extends Reel{
  constructor(G,end,context){
    super(G,end,context,shots);
    const b=G.body;
    this.face=b.faceLamp.position.clone();this.faceColor=b.faceLamp.color.clone();
    this.mist=vapour();context.scene.add(this.mist);this.mist.visible=false;
    this.ember=b.P.ember.emissiveIntensity;
  }
  hero(t){
    // 标题画面在低帧率下也保持顺转，叶片之间不发生视觉倒转。
    this.view.turn=t*.397;this.view.coreTurn=t*.677;
    const q=Math.sin(t*.261),strike=pulse((t+4)%10.23,5.75);
    return framePoster(this.G,{at:V(-.65,.04,.134),n:V(-1.27+.214*q+.29*sm(340,270,this.G.h),.049+.066*Math.sin(t*.41),1),
      d:11.97+.32*q,fov:34,roll:.014*Math.sin(t*.228),heat:.53,flow:.44,sky:.145+.073*Math.cos(t*.31),
      face:3.18+strike*2.4,storm:strike,light:light(2.18+strike*1.4,.85,3.05,1.02),bloom:.51,ap:.31},
      [[-4.44,2.19],[-3.41,2.26],[.1,2.07],[3.66,1.79],[4.37,1.58],[5.29,1.17],[5.85,.08]]);
  }
  open(){if(!window.JH_BOT)A.start();A.throttle(false);this.knocks=0;this.target=0;}
  restore(){
    const b=this.G.body;
    b.faceLamp.position.copy(this.face);b.faceLamp.color.copy(this.faceColor);b.faceLamp.intensity=2.87;
    b.gate.rotation.z=0;b.gate.material.emissive.setRGB(0,0,0);
    b.P.orange.emissiveIntensity=.85;b.P.ember.emissiveIntensity=this.ember;
    this.mist.visible=false;b.sky.u.film.value=0;
  }
  close(){this.restore();A.quiet();}
  animate(s,dt,cut){
    const G=this.G,v=this.view.sim,old=G.turn,t=this.lt;
    Object.assign(v,{rpm:s.rpm,core:s.core,rattle:s.rattle||0,heat:s.heat,elapsed:this.t});
    G.turn+=dt*v.rpm;G.coreTurn+=dt*v.core;
    if(this.i===1){
      if(t>=.97&&t-dt<.97)this.target=Math.round((G.turn+.258)*L.blades)/L.blades;
      const a=((this.target||0)-G.turn)*TAU;
      s.tags=[[1.27,4.21,'风扇叶片',V(-3.94,1.19*Math.cos(a),1.19*Math.sin(a)),1,-1]];
    }
    if(this.i===0&&t>=2.14&&t-dt<2.14||this.i===4&&t>=3.32&&t-dt<3.32)A.squall();
    if(this.i===4&&t>=3.3&&t-dt<3.3)A.throttle(true);
    if(cut&&this.i===5)this.knocks=0;
    if(this.i===5){
      const n=Math.floor(s.valve*5);
      if(n>this.knocks){this.knocks=n;A.click(.82);}
      if(s.valve<.74&&Math.random()<dt*16)G.fx.steam(axis,1,{vx:.42,vy:.14,vz:.57,s0:.06,s1:.29,life:.26,a:.25});
    }
    if(this.i===6&&t>=.81&&t-dt<.81)A.rise();
    if(v.rattle&&Math.floor(old+.25)!==Math.floor(G.turn+.25))A.rub(v.rattle);
    A.motor(v);
  }
  finishFrame(s){
    const G=this.G,b=G.body,sky=b.sky,u=sky.u,t=G.now;
    const shock=s.storm||0,sun=s.sky||0,flame=s.flame??1;
    u.clear.value=sun;u.flash.value=shock;u.tilt.value=.069-(s.roll||0);
    u.film.value=1;u.sunX.value=-.21+.068*Math.cos(t*.39);
    sky.light.intensity=.73+shock*3.44+sun*1.44;
    sky.rain.visible=sun<.86&&s.flow>.15;
    b.faceLamp.intensity=s.face||2.86;
    b.faceLamp.position.copy(s.work?Array.isArray(s.work)?V(...s.work):s.work:V(-4.41,.73+.52*Math.sin(t*1.21),1.85+.62*Math.cos(t*.53)));
    b.faceLamp.color.setHex(sun>.68?0xffdc9d:0x94d9ff);
    b.P.orange.emissiveIntensity=flame*.85;b.P.ember.emissiveIntensity=this.ember*flame;
    b.burn.intensity*=flame;
    b.plume.power.value=clamp(b.plume.power.value*flame);
    this.mist.visible=s.flow>.01;this.mist.material.uniforms.flow.value=this.view.turn;
    this.mist.material.uniforms.amp.value=s.flow;
    b.gate.rotation.z=-(s.valve||0)*TAU*1.62;
    if(s.valve!==undefined){
      const h=1-s.valve;
      b.gate.material.emissive.setRGB(1.19*h,.186*h,.015*h);
    }else b.gate.material.emissive.setRGB(0,0,0);
  }
}

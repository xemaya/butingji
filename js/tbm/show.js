// 湿壁后的晨光，刀梁撞岩，油缸推顶，出土，塌方，抢焊，复转。
// 镜头按实际工作点布置。演出期间不往任务队列放故障，也不碰玩家的土压和支撑。
import {THREE,V,TAU,clamp,lerp,sm} from '../kit.js';
import {Reel,path,ease,framePoster} from '../cinema.js';
import {seam} from '../chain.js';
import {L} from './layout.js';
import {TO} from './tools.js';
import {S as A} from './audio.js';

const jaw=V(3.53,1.22,-1.766),leak=V(...L.Seam);
const trace=seam([[-.54,.16],[-.34,-.071],[-.19,.045],[.041,-.065],[.31,.053],[.47,-.14]].map(([x,y])=>V(x,y,0).add(leak)),.022);
const hit=(a,b,t)=>sm(a,a+.29,t)*(1-sm(b-.42,b,t));
const key=(K,E,R,X=1)=>({key:K,env:E,rim:R,exposure:X,keyColor:0xffe2ba,rimColor:0x78cce5});
const rocking=(t,f)=>Math.sin(t*f)+.32*Math.sin(t*f*2.7);
const shots=[
  {d:5.9,f(k,t){
    // 先让检修灯擦过一排滚刀，再拉出钢环的完整轮廓。
    const q=ease(k,1.43),on=sm(.08,.73,k);
    return {at:path([[2.15,.073,1.22],[1.99,.073,.58],[1.35,.06,.16]],q),
      n:path([[1.06,-.18,1],[1.45,-.095,1],[1.91,.099,1]],q),d:lerp(8.83,12.44,q),cover:1.79,
      fov:lerp(38,33,q),roll:-.031*(1-q),rpm:.17+.71*on,p:.51,
      light:key(.83+1.63*on,.30+.38*on,3.1,.93),pilot:5.7+6*on,bloom:.59,ap:.46,focus:-.28};
  },tags:[[2.5,5.4,'刀盘',[3.78,0,0],-1]]},
  {d:5.55,f(k,t,S){
    // 迎着岩面，撞击前慢下来。每个高光跟随同一根刀梁。
    const slow=hit(.77,4.24,t),q=ease(k,1.65),beat=Math.exp(-Math.abs(t-4.43)*10);
    return {at:path([[3.11,.07,.22],[3.24,.11,.22],[3.2,-.04,.025]],q),
      n:path([[1,.08,.29],[1,.012,.18],[1,-.082,.284]],q),d:lerp(9.88,9.34,q),cover:1.79,
      fov:37,roll:.012*Math.sin(t),rpm:.96-.72*slow,p:.57,grind:true,shake:.10+.55*beat,
      pilot:12,bloom:.82,light:key(2.18,.64,2.4,.91),flash:beat*.106,ap:.28};
  },tags:[]},
  {d:5.95,f(k,t,S){
    // 沿着活塞杆向主轴承移动，后端的推力在这一镜传到前盾。
    const q=ease(k,1.3);
    return {at:path([[-4.27,.505,1.45],[-3.39,.52,1.51],[-1.32,.36,1.394]],q),
      n:path([[-.53,.165,1],[-.22,.07,1],[.26,-.08,1]],q),d:4.36-.56*Math.sin(Math.PI*k),
      fov:31.7,rpm:.83+.20*k,p:.44+.21*k,light:key(1.98,.58,3.2,.99),cool:4.7,bloom:.52,ap:.89,
      work:path([[-4.6,.97,2.35],[-2.7,.96,2.46],[-1.07,.96,2.41]],q)};
  },tags:[[.45,3.34,'推进油缸',[-3.42,.55,1.86],1],[3.95,5.74,'油路',[-1.42,.34,1.88],-1]]},
  {d:5.36,f(k,t){
    const q=ease(k,1.42);
    return {at:path([[-1.08,-.632,1.48],[-2.63,-.65,1.41],[-4.39,-.69,1.52]],q),
      n:path([[.51,.35,1],[.19,.17,1],[-.11,.11,1]],q),d:3.67+q*.72,roll:.025-.047*q,
      fov:32,rpm:1.02,p:.69-.38*q,vent:true,
      work:path([[-.38,-.17,2.2],[-2.32,.06,2.3],[-4.63,.012,2.42]],q),cool:4,
      light:key(2.24,.62,1.86,.95),ap:.66};
  },tags:[[.54,3.32,'螺旋输送机',[-2.48,-.65,1.766],1],[3.73,5.15,'出土口',[-5.28,-.55,1.95],1]]},
  {d:5.6,f(k,t){
    // 岩层失稳。地面下沉与落屑、灯光变色来自同一次冲击。
    const j=sm(1.16,1.48,t),p=Math.exp(-Math.abs(t-1.31)*3.4);
    return {at:path([[-1.4,.125,.37],[-1.07,.14,.25],[-.65,.13,.24]],k),
      n:path([[.39,.05,1],[.54,.12,1],[.83,.1,1]],k),d:lerp(14.66,12.59,k),
      cover:1.98,ground:true,shake:1.11*p+.11*j,roll:.025*j,rpm:.97-.56*j,p:.45-.356*j,support:100-59*j,
      light:key(2.26-1.31*j,.63-.35*j,2.92-.6*j,1.06),alarm:j,cool:2.1+6*p,flash:p*.115,bloom:.89};
  }},
  {d:7.15,f(k,t){
    const z=sm(1.05,5.63,t),w=hit(.93,5.84,t),q=ease(k,1.6);
    const at=trace[Math.floor((trace.length-1)*z)],fly=1-hit(.24,6.74,t);
    return {at:path([[1.28,-.53,1.97],[1.13,-.46,1.98],[1.42,-.45,1.88]],q),
      n:path([[.26,.156,1],[.052,.063,1],[-.31,-.086,1]],q),d:lerp(3.83,3.14,Math.sin(q*Math.PI)),fov:32.8,
      rpm:.46,p:.218+.22*z,weld:z,arc:w,bloom:1.11,ap:.88,haze:[at,.218,.21*w],
      light:key(.97+.58*z,.385,1.06,.99),pilot:1,focus:-.075,
      tool:fly<1?{tool:TO,weld:!!w,at:{v:at.clone().add(V(.97*fly,.69*fly,.118+.63*fly)),a:.34+.08*q,s:.375,tilt:.36,tx:-.09}}:null};
  },tags:[[.21,2.75,'隔板裂缝',[1.53,-.467,1.913],-1,1]]},
  {d:5.41,f(k,t){
    // 局部复压，灯由红转白，随后主轴开始加速。
    const q=ease(k,1.4),power=sm(.12,.68,k);
    return {at:path([[1.74,.22,1.99],[1.34,.12,1.34],[.93,.059,.51]],q),
      n:path([[-.11,-.025,1],[.37,-.11,1],[.845,-.07,1]],q),d:lerp(3.56,10.58,q),cover:1.74,
      rpm:.39+.89*power,p:.31+.23*power,shake:.036+.11*power,cool:4.25,pilot:6+power*5,
      light:key(1.63+.83*power,.46+.19*power,3.23),bloom:.76,ap:.66};
  },tags:[[.4,2.28,'刀盘定位座',[1.79,.28,2.16],-1]]},
  {d:5.98,f(k,t){
    const q=ease(k,1.71);
    return {at:path([[2.55,-.12,.13],[1.34,.05,.23],[-.28,-.04,.16]],q),
      n:path([[1.99,-.124,1],[1.47,.03,1],[.89,.15,1]],q),d:lerp(11.82,13.38,q),cover:1.89,
      rpm:1.32,p:.522,ground:false,grind:true,shake:.063*(1-k),light:key(2.64,.81,2.97,1.06),
      pilot:8.7,cool:3.45,fade:.38*sm(5.4,5.96,t),bloom:.62};
  }},
];

// 只在演出中让检修灯照出悬尘。颗粒有各自的景深、速度和遮挡。
function dust(){
  const position=[];
  let seed=6817;const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<280;i++)position.push(random()*12-6.6,random()*5.45-2.65,.74+random()*3.22);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:{t:{value:0},power:{value:1}},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`uniform float t;varying float gain;
      void main(){
        vec3 p=position; p.y=mod(p.y+2.73-t*(.082+.035*p.z),5.5)-2.73;
        p.x+=.25*sin(p.y*7.+t*.51+p.z*51.);vec4 v=modelViewMatrix*vec4(p,1.);
        gain=.11+.41*pow(.50+.50*cos(p.x*4.+p.z*11.+t+.3*p.y),3.);
        gl_PointSize=clamp((1.+p.z)*3.7/max(.5,-v.z),1.,6.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`uniform float power;varying float gain;
      void main(){float a=1.-smoothstep(.10,.48,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.97,.79,.49,gain*a*power);}`,
  });
  const m=new THREE.Points(geo,mat);m.renderOrder=3;return m;
}

export class Show extends Reel{
  constructor(G,end,context){
    super(G,end,context,shots);
    this.grit=dust();context.scene.add(this.grit);
    this.grit.visible=false;
    const b=G.body;
    this.positions=['lamp','hood','crown','flare'].map(k=>[b[k],b[k].position.clone(),b[k].color.clone(),b[k].intensity]);
    this.den=context.scene.fog.density;
  }
  hero(t){
    const drift=Math.sin(t*.29),short=sm(340,272,this.G.h);
    return framePoster(this.G,{at:V(-.665,-.085,.18),n:V(1.13-.315*short+.138*drift,.092+.073*Math.sin(t*.246),1),
      d:11.19+.23*Math.cos(t*.256),fov:33,
      p:.506,support:100,ground:false,light:key(2.54,.73,3.13,1.01),pilot:7.4+2.2*drift,
      work:[-3.57+1.51*Math.sin(t*.54),.85,2.3],cool:3.69,ap:.31,bloom:.56},[[-6.21,2.19],[-4.9,2.2],[2.49,2.19],[3.51,2.32],[3.98,.35]]);
  }
  open(){
    this.guide=0;this.index=0;this.crack=null;
    if(!window.JH_BOT)A.start();A.rock();
  }
  restore(){
    for(const [o,pos,color,power] of this.positions){
      o.position.copy(pos);o.color.copy(color);o.intensity=power;
    }
    this.G.body.tunnel.position.z=0;this.context.scene.fog.density=this.den;this.grit.visible=false;
  }
  close(){
    this.clearCrack();this.G.body.seams.clear();this.restore();A.quiet();
  }
  clearCrack(){
    this.crack?.removeFromParent();this.crack?.traverse(m=>m.geometry?.dispose());this.crack=null;
  }
  animate(s,dt,cut){
    const G=this.G,surf=G.body,sim=this.view.sim,prev=G.turn,t=this.lt;
    Object.assign(sim,{pressure:s.p,rpm:s.rpm,vent:!!s.vent,support:s.support??100,breach:s.p<.2});
    G.turn+=dt*s.rpm;
    if(cut&&this.i===1)this.guide=Math.round(-G.turn+.44);
    if(this.i===1){
      const a=(G.turn+this.guide)*TAU/6+.12;
      s.tags=[[.55,4.22,'滚刀',V(3.61,1.37*Math.cos(a),1.37*Math.sin(a)),1]];
    }
    if(Math.floor(prev)!==Math.floor(G.turn)){
      A.stone(Math.floor(G.turn),sim);
      if(s.grind)G.fx.spark(jaw,15,2.12,[5.2,1.91,.48]);
    }
    if(cut&&this.i===3)A.valve(true);
    if(cut&&this.i===4)A.valve(false);
    if(this.i===4&&t>=1.31&&t-dt<1.31)A.rock();
    if(s.grind&&Math.random()<dt*16){
      G.fx.smoke(jaw,1,.24,{vx:1.2,vy:-.57,vz:.6,life:.66,s1:.58,a:.21});
    }
    if(this.i===5){
      if(cut){this.crack=surf.seams.crack(trace);this.index=0;}
      const next=Math.floor(s.weld*(trace.length-1));
      while(this.index<next){surf.seams.bead(trace[this.index],!this.index,45);this.index++;}
      if(s.arc>.15){
        const p=trace[next];G.fx.spark(p,2,1.67,[2.8,4.06,5.66]);G.fx.pop(p,.15,[2.13,3.55,4.22]);
      }
      if(s.weld===1&&this.crack){this.clearCrack();A.seat();}
      surf.seams.glow(.73*(1-sm(5.46,6.81,t)),45);
    }
    if(cut&&this.i===6)A.rock();
    this.view.weld=!!s.arc;
    G.loops.call(this.view);
  }
  finishFrame(s){
    const G=this.G,b=G.body,t=G.now;
    const gas=this.grit.material.uniforms;
    this.grit.visible=true;gas.t.value=t;gas.power.value=this.active?.87:.46;
    this.context.scene.fog.density=this.active?.047:.046;
    b.tunnel.position.z=this.active&&this.i===1?-1.46:0;
    b.ground.root.visible=!!s.ground;
    if(s.ground)b.ground.step(Object.assign(Object.create(this.view),{show:null}),0);
    b.lamp.position.copy(s.work?Array.isArray(s.work)?V(...s.work):s.work:this.positions[0][1]);
    b.lamp.intensity=s.cool??2.2;
    b.crown.position.set(4.61,1.06+.89*Math.sin(t*.66),1.09+.87*Math.cos(t*.87));
    b.crown.intensity=(s.pilot??5)*(1+.12*Math.cos(G.turn*TAU));
    b.flare.position.set(3.54,1.21,-1.64);b.flare.color.set(0xff8a2b);
    b.flare.intensity=s.grind?1.74+9*Math.exp(-9*(G.turn%1)):0;
    if(s.alarm){
      b.flare.position.set(1.46,.76,2.41);
      b.flare.intensity=s.alarm*(2.6+5*(1+Math.sin(t*7.3)));b.flare.color.set(0xff2f08);
    }
    if(s.arc){
      b.flare.position.copy(trace[this.index]).z+=.37;b.flare.color.set(0xa7eaff);
      b.flare.intensity=s.arc*(1.4+.39*rocking(t,29.1));
    }
  }
}

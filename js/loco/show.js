// 从烟箱前灯到轮轨，跟着曲柄销走到十字头，再打开导汽管看阀组。
// 车轮、滑块、排汽声、轨枕和钢桥都由同一根车轴带动。
import { V, TAU, sm, lerp } from '../kit.js';
import { Reel, path, ease } from '../cinema.js';
import { L } from './layout.js';
import { Trackside } from './trackside.js';
import { S as A } from './audio.js';

const light=(dir,key,rim,env,exposure=1)=>({
  dir:dir.normalize(),key,rim,env,exposure,keyColor:0xffe5be,rimColor:0xa4d5fb,
});
const mix=(v,u,k)=>V(...v).lerp(V(...u),k);
const rise=(t,a,b,c,d)=>sm(a,b,t)*(1-sm(c,d,t));
const track=(G)=>{
  const B=G.body;
  const pin=()=>B.Pin.localToWorld(V(0,0,.09));
  const shoe=()=>B.guide.localToWorld(V(.03,.142,.13));
  const rod=()=>B.rod.localToWorld(V(L.rod*.55,.01,.06));
  return [
    // 车灯划过山谷。头灯始终在画内，身后的火光逐渐勾出烟箱轮廓。
    {d:5.6,f(k,t){
      const u=ease(k,1.5),on=sm(.1,1.55,t);
      return {n:path([[1,.15,.23],[1,.09,.48],[1,.028,.95]],u),
        at:path([[5.23,1.42,0],[5.14,1.12,.05],[4.12,.66,.21]],u),d:lerp(4.2,7.91,u),
        fov:33,rpm:.47+.38*u,lamp:.23+.87*on,
        sky:0x596b8a,land:0x556779,threat:.14+.22*u,fade:.33*(1-sm(0,.87,t)),
        light:light(V(7,5,-2+8*k),1.25+1.5*on,2.63,.29+.25*u),focus:-.13,bloom:.84,
        local:V(6.24,1.45,.64),localColor:0xffc779,power:.68*on};
    },tags:[[1.45,4.31,'前灯',[5.637,2.094,.227],-1,1]]},
    // 拉开到三分之四景，驶过被火照亮的山口。
    {d:5.65,f(k){
      const u=ease(k,1.46);
      return {at:path([[1.54,.34,.14],[.53,.11,.12],[.08,.04,.14]],u),
        n:path([[.99,.13,1],[.55,.21,1],[.11,.08,1]],u),cover:2.28,d:lerp(11.47,10.7,u),
        rpm:.87+.18*u,threat:.42+.19*u,sky:0xd9d9e8,land:0xb9cee4,vapor:.9,
        light:light(V(-4+4*u,5,7),3.28,2.1,.71),bloom:.53,ap:.24,
        haze:[V(4.19,2.62,.1),.74,.37]};
    },tags:[[1.55,4.93,'锅炉',[1.27,1.47,.91],-1]]},
    // 轮缘先掠过镜头，随第二只动轮的销子一起减速。
    {d:6.8,f(k){
      const u=ease(k,1.26),x=lerp(-3.34,-1.07,u);
      return {at:V(x,-.988,1.27),n:path([[-.64,-.11,1],[-.23,.01,1],[.33,.18,1]],u),
        fov:32,d:lerp(3.76,3.16,u),rpm:.52-.338*sm(0,.6,k),threat:.52,
        local:V(x+.17,-.17,2.08),power:1.14,light:light(V(-4+8*u,1.65,7),3.2,2,.57),
        ap:.71,bloom:.36,focus:-.06};
    },tags:[[.48,2.77,'动轮',()=>V(-3.3,-.98,1.16),1],[3.61,6.46,'曲柄销',pin,-1]]},
    // 顺主连杆追到导轨，终点只剩水平往复。跟焦而不跟震。
    {d:6.6,f(k){
      const q=ease(k,1.7),u=sm(.25,.86,k);
      const at=path([[-.83,-.88,1.42],[1.21,-.96,1.48],[2.96,-.98,1.41]],q);
      at.x+=.27*Math.cos(G.turn*TAU)*u;
      return {at,n:mix([.54,.16,1],[-.51,.11,1],q),d:lerp(3.2,2.38,q),fov:34,rpm:.236+.088*u,
        vapor:.29,threat:.44,local:V(at.x+.46,-.25,2.36),power:.95,
        light:light(V(-3,5,5),3.12,2.25,.67),ap:.71,focus:-.065};
    },tags:[[2.04,3.94,'主连杆',rod,-1],[4.32,6.31,'十字头',shoe,1]]},
    // 先松帽、再提管，露出的五只阀片由同一相位依次开启。
    {d:8.85,f(k,t){
      const q=ease(k,1.24),open=rise(t,.47,2.75,6.6,8.37),close=rise(t,1.86,4.58,5.2,8.3);
      const at=V((q-.5)*2.6,.83+.29*open-.27*close,1.24);
      return {at,n:path([[-.48,.28,1],[-.12,.09,1],[.21,.07,1],[.55,.22,1]],q),
        d:5.44-2.58*close,rpm:.29,open,threat:.39,local:V(at.x-.6,1.51,2.16),power:1.37,
        light:light(V(-4+5*k,5.3,6.4),3.71,1.91,.62),focus:-.03,ap:.7,bloom:.39};
    },tags:[[.29,2.29,'导汽管',()=>B.cover.localToWorld(V(.52,.99,1.172)),1,1],
      [3.12,6.38,'分汽阀',()=>B.previewChest.children[2].localToWorld(V(0,0,.1)),-1]]},
    // 压力升高，阀杆一跳，白汽腾起。
    {d:5.46,f(k,t){
      const u=ease(k,1.7),release=rise(t,1.49,1.75,3.76,4.31);
      return {at:V(.7,1.68+.38*u,.88),n:mix([.18,.17,1],[.91,.17,1],u),
        d:lerp(2.32,4.86,u),fov:32,release,rpm:.43-.17*release,threat:.42+.41*k,
        sky:0xc5c6d6,land:0x879aaa,local:V(1.52,2.45,1.19),localColor:0xffe6be,power:1.15,
        light:light(V(5,3,3),3.17,4.84,.67),ap:.71,focus:-.12,bloom:.52};
    },tags:[[.25,2.82,'安全阀',()=>B.Relief.localToWorld(V(0,0,.21)),1,1]]},
    // 山火追到驾驶室。炉门横移，炽热的火床和余烬同时露出来。
    {d:5.72,f(k,t){
      const q=ease(k,1.44),flame=rise(t,.9,1.89,3.55,4.67);
      return {at:path([[-5.14,.72,1.14],[-4.02,.76,1.09],[-3.61,.57,.8]],q),
        n:mix([-.54,.13,1],[.35,.15,1],q),d:3.67-.96*flame+1.75*q,
        fov:33,rpm:.48+.43*q,threat:.90,flame,sky:0xd3a68f,land:0xa19b99,
        local:V(-3.9,.76,1.73),localColor:0xff7622,power:1.43*flame,
        light:light(V(2,3,4),2.13,2.25,.48,.84),haze:[V(-3.95,.88,1.23),.54,flame*.51],ap:.75};
    },tags:[[1.04,4.49,'炉门',()=>B.Grate.localToWorld(V(-.09,-.219,.02)),1,1]]},
    // 钢桥从车头后方进入画面，汽笛后车速拉满，山火留在身后。
    {d:9.78,f(k){
      const q=ease(k,1.3),u=sm(.17,.94,k);
      return {at:path([[1.82,-.34,.68],[.08,.17,.05],[.86,.21,0]],q),
        n:path([[.36,.01,1],[.45,.22,1],[1.11,.13,1]],q),
        d:lerp(6.1,12.43,sm(0,.67,k)),cover:2.04,rpm:.91+.38*u,vapor:.87,threat:.87-1.32*u,
        light:light(V(-4+10*u,5.2,6),3.1+.91*u,2.64,.67+.22*u,1.02),
        sky:0xffece1,land:0xd4e3dd,ap:.31,bloom:.61,fade:.43*sm(.945,1,k)};
    }},
  ];
};
export class Show extends Reel {
  constructor(G,end,context) {
    super(G,end,context,track(G));
    this.cuts=[0];for(const s of this.shots)this.cuts.push(this.cuts.at(-1)+s.d);
    this.bridge=0;
  }
  setup(){
    super.setup();
    this.extra??=new Trackside(this.G.body);
  }
  open(){
    this.bridge=0;this.steam=false;
    if(!window.JH_BOT)A.start();
    A.whistle();
  }
  close(){this.bridge=0;this.steam=false;A.quiet();}
  restore(){this.extra.restore();}
  hero(t){
    const G=this.G,a=Math.sin(t*.34),n=V(1.38+.32*a,.13+.086*Math.cos(t*.39),1);
    const fit=G.fit({l:G.w*.485,r:G.w*.978,t:G.h*.09,b:G.h*.94},V(1.91,.19,.1),4.52,3.05,n);
    return {at:fit.at,n,d:fit.d*(G.h<330?1.084:1),cover:1,x:.729,y:.506,sky:0xc9c7db,land:0xadb9c8,vapor:.97,
      local:V(5.6,.17,1.84),power:1.19,
      light:light(V(3.1+4.6*a,4.9,6.9),3.77,2.4,.82),bloom:.68,ap:.35,focus:-1.3};
  }
  animate(s,dt){
    const G=this.G,old=G.turn,t=this.lt;
    this.threat=s.threat;
    this.steam=s.release>.08;
    G.turn+=dt*s.rpm;
    if(this.i===5&&t-dt<1.49&&t>=1.49)A.valve(true);
    if(this.i===7&&t-dt<.79&&t>=.79)A.whistle();
    if(this.i===7)this.bridge+=dt*s.rpm*TAU*L.radius;
    const beat=Math.floor(G.turn*4);
    if(beat!==Math.floor(old*4))A.exhaust(beat%4,s.rpm,this.steam ? .08 : .69,this.steam,false);
    A.loop('leak',this.steam?.86:0,1490);A.loop('hum',.46,117+s.rpm*26);A.loop('wind',.42);
  }
  finishFrame(s){
    this.extra.frame(this.G,{lamp:.9,vapor:.21,flame:0,release:0,sky:0xfce7d7,land:0xc7dbed,...s});
  }
}

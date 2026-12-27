// 舷窗里的一束光穿过木箱。先看清发条和逐齿传动，再把回摆慢下来，直到滴答重新接上。
// 观摩与游戏共用一套钟芯和擒纵声，机芯的前后三层可沿轴线分开。
import { V, TAU, sm, lerp } from '../kit.js';
import { Reel, ease, path } from '../cinema.js';
import { S as A } from './audio.js';
import { Cutaway } from './cutaway.js';

const lamp=(x,y,z,key,rim,env,exposure=1)=>({
  dir:V(x,y,z).normalize(),key,rim,env,exposure,keyColor:0xffdfa5,rimColor:0x88c8fb,rimPos:V(5,.93,4)
});
const spread=u=>({
  hands:2.68*sm(.01,.62,u),
  regulator:1.54*sm(.22,.81,u),
  train:.61*sm(.41,1,u)
});
const shots=G=>{
  const B=G.body;
  const wheel=i=>B.wheels[i].g.localToWorld(V(0,0,.138));
  const rim=()=>B.balance.localToWorld(V(.313,0,.048));
  const needle=()=>B.needle.localToWorld(V(0,.483,.054));
  const pointer=()=>B.seconds.localToWorld(V(0,.50,.015));
  return [
    // 灯塔掠过舷窗，焦点落在受风浪摇晃的箱子上，内圈仍保持水平。
    {d:6.65,f(k,t){
      const u=ease(k,1.76),day=sm(.18,1,k);
      return {at:path([[-1.64,2.92,-2.45],[-1.13,1.64,-.49],[-.071,.12,.24]],u),
        n:path([[.12,.012,1],[-.12,.083,1],[-.23,.14,1]],u),
        d:lerp(4.2,7.53,u),cover:1.92,fov:34,ap:.49,focus:4.85*(1-sm(.14,.63,k)),
        light:lamp(-6+7*day,3,4.8,1.18+1.73*day,1.94,.31+.24*day,.92),
        sky:0xafd1eb,swell:2.38,pace:.98,drift:.17,fade:.29*(1-sm(0,.86,t)),bloom:.74};
    },tags:[[4.27,6.38,'万向环',()=>B.frameG.localToWorld(V(-1.626,0,.23)),-1]]},
    // 上弦，发条轴与发条绕向一致。
    {d:5.95,f(k,t){
      const u=ease(k,1.46);
      return {at:V(-2.40+.14*u,-.07+.11*u,.37),n:path([[-.74,.056,1],[-.3,.35,1],[.35,.26,1]],u),
        d:lerp(3.24,2.21,u),fov:32,pace:.84,ap:.74,focus:-.047,
        winding:.61*sm(.56,1.9,t)+.39*sm(2.62,3.83,t),
        light:lamp(-6+10*k,5,4,3.63,1.16,.56),
        spot:V(-2.86+u,1.64,1.64),power:3.53,cone:.39};
    },tags:[[.4,2.74,'发条轴',()=>B.Cart.localToWorld(V(.035,.096,.05)),1],
      [3.03,5.67,'发条',[-2.66,.097,.324],-1]]},
    // 长焦压缩纵深，宽屏边缘仍留在舱壁内。
    // 指针先离盘，再分开摆轮与轮系。偏侧看能看到各层实际厚度和相连的轴。
    {d:7.9,f(k,t){
      const q=ease(k,1.54),u=sm(.3,5.42,t);
      return {at:V(.02,.034,.43+1.29*u),n:path([[.23,.17,1],[.73,.19,1],[1.18,.163,1]],q),
        d:lerp(10.89,13.2,q),fov:18,cover:1.72,pace:.58,ap:.25,
        light:lamp(-4+7*k,4,6,3.4,1.7,.55),...spread(u)};
    },tags:[[2.08,5.99,'秒针',pointer,-1],[4.70,7.5,'传动轮系',()=>wheel(1),1]]},
    // 掠过三个实际啮合的齿轮，只在每半拍放行一齿。
    {d:6.3,f(k){
      const q=ease(k,1.38),at=path([[-.42,.414,.289],[.028,.462,.286],[.407,.19,.297]],q);
      return {at,n:path([[-.35,.28,1],[.048,.41,1],[.44,.17,1]],q),d:1.56+.13*Math.sin(k*Math.PI),fov:33,
        pace:.69,ap:.9,gearsOnly:true,light:lamp(4-9*q,1.7,4.4,3.95,1.1,.44),
        spot:at.clone().add(V(-.49,.45,1.07)),power:.94,cone:.40};
    },tags:[[.63,3.87,'传动齿轮',()=>wheel(1),1]]},
    // 一只齿、一颗叉瓦。运动从轮片的间歇放行交到游丝的往复振荡。
    {d:6.55,f(k,t,S){
      const q=ease(k,1.68);
      return {at:path([[-.116,-.498,.36],[-.076,-.374,.421],[.042,-.13,.531]],q),
        n:path([[-.37,-.19,1],[-.19,.15,1],[.38,.28,1]],q),
        d:lerp(1.35,2.75,q),fov:32,noHands:true,pace:.375+.17*k,ap:.82,
        light:lamp(-5+7*k,1.2,5.4,3.63,1.925,.51),spot:V(.51,1.48,1.93),power:1.98,
        tags:[[.41,2.74,'擒纵叉',()=>S.extra.fork.localToWorld(V(.161,-.144,.024)),1],
          [3.67,6.12,'游丝',()=>B.spring.localToWorld(V(.293,.0785,-.089)),1,1]]};
    }},
    // 摆轮慢到停住，露出一拍空白，然后从同一根轴重新起摆。
    {d:6.15,f(k,t){
      const rest=sm(1.43,2.42,t)*(1-sm(3.49,4.41,t));
      return {at:V(0,-.126,.58),n:path([[.41,.15,1],[.065,-.056,1],[-.24,.19,1]],k),
        d:2.81-.39*rest,fov:35,pace:.71*(1-rest),still:rest>.995,ap:.65,rest,noHands:true,
        light:lamp(4-7*k,4.7,4.2,3.16-1.98*rest,1.69,.61-.34*rest,.98),
        spot:V(1.21,-.44,1.85),power:.49+1.77*rest,tint:0xffaa61};
    },tags:[[.31,4.63,'摆轮',rim,1]]},
    // 合回机芯。先落轮系再归指针，最后一层入位时光线打到红宝石上。
    {d:5.67,f(k,t){
      const q=ease(k,1.72),u=1-sm(.56,4.83,t);
      return {at:V(0,0,.41+1.35*u),n:path([[-1.19,.178,1],[-.78,.165,1],[-.15,.22,1]],q),
        d:lerp(13.59,11.47,q),fov:18,pace:.77,ap:.34,light:lamp(-3+6*q,4.4,5.7,3.33,2,.59),...spread(u)};
    },tags:[[.35,2.31,'摆轮轴',()=>B.Pin.localToWorld(V(0,0,.081)),1]]},
    // 船向修正后，航向偏差回到零。
    {d:4.83,f(k){
      const u=ease(k,1.43);
      return {at:V(2.38,-.035,.49),n:path([[.45,.34,1],[.15,.123,1],[-.32,.075,1]],u),d:lerp(2.24,2.99,u),fov:34,
        drift:(1-sm(.22,.96,k))*(.37-.42*Math.sin(k*TAU*1.4)),pace:1,ap:.64,
        light:lamp(-3,3.73,5.4,3.11,1.25,.66),spot:V(2.14,.39,1.55),power:.8};
    },tags:[[.89,4.34,'航向指针',needle,-1,1]]},
    // 摆轮继续走，晨光移向舷窗，留出完整刻度盘后再拉回全景。
    {d:7.15,f(k,t){
      const q=ease(k,1.42),day=sm(0,.72,k);
      return {at:path([[-.28,.55,.53],[0,.04,.32],[0,.38,.036]],q),
        n:path([[-.29,.28,1],[-.14,.15,1],[.185,.086,1]],q),d:lerp(4.03,8.64,q),
        fov:35,cover:1.78,pace:1,ap:.46-.28*day,day,swell:1.91,sky:0xffeee2,
        light:lamp(-3+6*q,5.6,5.82,2.89+.78*day,1.57,.65),
        fade:.36*sm(.932,1,k),bloom:.64};
    }},
  ];
};
export class Show extends Reel {
  constructor(G,end,ctx){
    super(G,end,ctx,shots(G));
    this.cuts=[0];for(const s of this.shots)this.cuts.push(this.cuts.at(-1)+s.d);
  }
  setup(){
    super.setup();
    this.extra??=new Cutaway(this.G.body,this.context.taskLight);
  }
  open(){
    if(!window.JH_BOT)A.start();
    A.loop('wind',.15);A.loop('hum',.17);
  }
  close(){A.quiet();}
  restore(){this.extra.restore();}
  hero(t){
    const G=this.G,a=Math.sin(t*.364);
    const n=V(.17+.25*a,.152+.072*Math.cos(t*.29),1);
    const f=G.fit({l:G.w*.48,r:G.w*.976,t:G.h*.057,b:G.h*.94},V(.072,.053,.28),3.83,1.97,n);
    this.view.sim.delta=.38*Math.sin(t*.82)+.119*Math.sin(t*1.78);
    return {at:f.at,n,d:f.d,cover:1,x:.714,y:.517,swell:1.97,
      light:lamp(-1.21+3.6*a,3.12,5.2,3.17,2.07,.61),
      spot:V(.85+2.1*a,2.16,3.76),power:4.47,ap:.33,bloom:.53};
  }
  animate(s,dt){
    const G=this.G,was=G.turn;
    G.turn+=dt*s.pace;
    this.view.sim.delta=s.drift||0;
    this.view.silent=!!s.still;
    if(s.still)this.view.lastTurn=G.turn;
    const beat=Math.floor(G.turn*2);
    if(!s.still&&Math.floor(was*2)!==beat)A.tick(!(beat%2),Math.abs(s.drift||0),this.i===5&&this.lt<2);
    if(this.i===5&&this.lt>=3.49&&this.lt-dt<3.49)A.clearWater();
  }
  finishFrame(s){this.extra.frame(this.G,s);}
}

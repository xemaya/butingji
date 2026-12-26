// 片头跟着排汽走。沿着大轮探到阀组，留出放汽的一拍，再退到桥前接住车头。
import { V, sm, lerp } from '../kit.js';
import { S as A } from './audio.js';
const SEC=46;
// 时间，焦点，朝向，镜头距焦点
const shots=[
  [0,[.33,.32,0],[.94,.28,1],12.1],
  [6,[.23,-.17,.25],[.27,.08,1],11.2],
  [10,[-2.5,-.74,1.02],[-.34,.12,1],4.15],
  [16,[1.87,-.74,1.10],[-.31,.10,1],4.29],
  [19,[3.14,.38,.64],[.10,.18,1],4.37],
  [24,[.82,1.52,.54],[.51,.23,1],4.04],
  [29,[-1.08,1.01,.55],[.19,.056,1],6.14],
  [33,[.63,.35,.24],[-.35,.05,1],11.41],
  [38,[.54,-.31,.20],[.29,.15,1],12.9],
  [42,[2.38,.45,.06],[1.05,.17,1],10.02],
  [46,[1.28,.24,.40],[1.16,.20,1],11.8],
];
export class Show {
  constructor(G,end){this.G=G;this.end=end;this.active=false;this.steam=false;this.t=0;}
  start(){
    if(this.G.state!=='menu'||this.active)return;
    this.t=0;this.active=true;this.threat=.4;this.G.go(.73);
    A.start(); A.whistle();
  }
  stop(){
    if(!this.active)return;
    this.active=false;this.steam=false;this.G.go(.72);A.quiet();this.end();
  }
  shot(){
    const G=this.G,t=this.t;
    let k=0;while(k+2<shots.length&&shots[k+1][0]<t)k++;
    const a=shots[k],b=shots[k+1],x=sm(a[0],b[0],t);
    return {at:V(...a[1]).lerp(V(...b[1]),x),n:V(...a[2]).lerp(V(...b[2]),x),
      d:lerp(a[3],b[3],x)*Math.max(1,1.82*G.h/G.w),x:G.w*.5,y:G.h*.5};
  }
  step(dt){
    const G=this.G, t=this.t+=dt, old=G.turn;
    const rpm=.76+.15*sm(3,9,t)-.47*sm(21,26,t)+.52*sm(30,36,t);
    this.threat=.36+.56*sm(11,32,t)-1.36*sm(38,45,t);
    this.steam=t>22.2&&t<25;
    if(t-dt<=22.2&&t>22.2)A.valve(true);
    if(t-dt<=35&&t>35)A.whistle();
    G.now+=dt;G.turn+=dt*rpm;
    G.camera(dt);
    if(Math.floor(old*4)!==Math.floor(G.turn*4))A.exhaust(Math.floor(G.turn*4)%4,rpm,t>24&&t<29?0:.69,t>18&&t<24,false);
    A.loop('leak',this.steam?.86:0,1490);A.loop('hum',.46,117+rpm*26);A.loop('wind',.42);
    if(t>SEC)this.stop();
  }
}

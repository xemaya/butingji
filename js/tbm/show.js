// 从开挖面沿排土槽回到推进油缸，再钻进主轴承看主梁吃岩。
import { V, sm, lerp } from '../kit.js';
import { S as A } from './audio.js';
const shots=[
  [0,[-.53,-.12,.25],[.86,.14,1],12.2],
  [6,[1.46,.05,.2],[1.28,.11,1],10.51],
  [10,[3.22,.13,.14],[3.3,.19,1],8.12],
  [15,[2.39,-.28,1.75],[.39,.14,1],4.63],
  [19,[.24,-.7,1.43],[.11,.18,1],3.69],
  [23,[-4.07,-.58,1.65],[-.15,.066,1],4.3],
  [27,[-3.56,.29,1.38],[-.28,.11,1],4.41],
  [31,[-1.39,.66,1.38],[.03,.07,1],4.65],
  [35,[.266,.40,1.13],[.51,.16,1],6.84],
  [40,[1.06,.14,.23],[1.31,.23,1],10.67],
  [45,[-.35,-.08,.24],[.94,.17,1],11.95],
];
export class Show{
  constructor(G,end){this.G=G;this.end=end;this.active=false;this.t=0;}
  start(){
    if(this.G.state!=='menu'||this.active)return;
    this.t=0;this.active=true;this.G.go(.73);A.start();A.rock();
  }
  stop(){
    if(!this.active)return;
    this.active=false;this.G.sim.vent=false;this.G.sim.pressure=.5;this.G.sim.rpm=.86;
    this.G.go(.72);A.quiet();this.end();
  }
  shot(){
    const G=this.G,t=this.t;
    let k=0;while(k+2<shots.length&&shots[k+1][0]<t)k++;
    const a=shots[k],b=shots[k+1],x=sm(a[0],b[0],t);
    return {at:V(...a[1]).lerp(V(...b[1]),x),n:V(...a[2]).lerp(V(...b[2]),x),
      d:lerp(a[3],b[3],x)*Math.max(1,1.82*G.h/G.w),x:G.w*.5,y:G.h*.5};
  }
  step(dt){
    const G=this.G,s=G.sim,t=this.t+=dt,old=G.turn;
    s.vent=t>16&&t<24;s.pressure=.45+.39*sm(4,16,t)-.55*sm(16,24,t)+.34*sm(25,36,t);
    s.rpm=.78+.24*sm(0,10,t)-.44*sm(16,24,t)+.6*sm(25,35,t);
    if(t-dt<=16&&t>16)A.valve(true);
    if(t-dt<=24&&t>24)A.valve(false);
    if(t-dt<=35&&t>35)A.rock();
    G.now+=dt;G.turn+=dt*G.pace();G.camera(dt);
    if(Math.floor(old)!==Math.floor(G.turn))A.stone(Math.floor(G.turn),s);
    G.loops();if(t>45)this.stop();
  }
}

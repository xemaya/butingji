// 主界面观摩。一路从进气口沿两根轴飞过热端，减速后重新拉起。
import { V, sm, lerp } from '../kit.js';
import { S as A } from './audio.js';
const shots=[
  [0,[-.87,.12,.36],[-1.57,.14,1],11.2],
  [6,[-3.22,.01,.02],[-1,-.04,.16],8.56],
  [9,[-3.98,-.19,.03],[-1,.05,.11],5.68],
  [15,[-1.31,.19,.66],[-.25,.16,1],5.36],
  [21,[.73,.02,.68],[.07,-.16,1],4.04],
  [27,[3.71,.14,.57],[.53,-.23,1],6.92],
  [32,[3.07,.12,0],[1.79,.023,1],9.12],
  [37,[.17,.14,.04],[.049,.16,1],12.08],
  [42,[-.51,.12,.02],[-.94,.17,1],12.17],
  [46,[-.9,.15,.06],[-1.66,.13,1],11.45],
];
export class Show {
  constructor(G,end){this.G=G;this.end=end;this.active=false;this.t=0;}
  start(){
    if(this.active||this.G.state!=='menu')return;
    this.active=true;this.t=0;this.G.go(.72);A.start();A.throttle(false);
  }
  stop(){
    if(!this.active)return;
    const G=this.G;
    this.active=false;
    Object.assign(G.sim,{heat:.52,rpm:.91,core:1.27,rattle:0,progress:0});
    G.go(.7);A.quiet();this.end();
  }
  shot(){
    const G=this.G,t=this.t;
    let i=0;
    while(i+2<shots.length&&shots[i+1][0]<t)i++;
    const a=shots[i],b=shots[i+1],k=sm(a[0],b[0],t);
    return {at:V(...a[1]).lerp(V(...b[1]),k),n:V(...a[2]).lerp(V(...b[2]),k),
      d:lerp(a[3],b[3],k)*Math.max(1,1.82*G.h/G.w),x:G.w*.5,y:G.h*.5};
  }
  step(dt){
    const G=this.G,s=G.sim,t=this.t+=dt,old=G.turn;
    if(t-dt<14&&t>=14)A.squall();
    if(t-dt<22&&t>=22)A.throttle(true);
    if(t-dt<32&&t>=32)A.rise();
    const power=.81+.18*sm(4,15,t)-.56*sm(22,26,t)+.64*sm(32,36,t);
    s.heat=.4+.51*sm(14,21,t)-.48*sm(22,27,t)+.12*sm(33,41,t);
    s.rattle=sm(14,18,t)-sm(23,27,t);s.progress=sm(20,45,t);
    s.rpm=power;s.core=.35+power*1.12+s.rattle*Math.sin(t*8)*.16;
    G.now+=dt;G.turn+=dt*s.rpm;G.coreTurn+=dt*s.core;G.camera(dt);
    if(s.rattle&&Math.floor(old+.25)!==Math.floor(G.turn+.25))A.rub(s.rattle);
    A.motor(s);
    if(t>shots.at(-1)[0])this.stop();
  }
}

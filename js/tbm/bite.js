// 镜头和工作头的接线。用全局手势与连招，推近以后切工具不离开当前部位。
import { V, lerp } from '../kit.js';
import { Grip } from '../grip.js';
import { IW, GR, TO, PU } from './tools.js';
import { G } from './game.js';
import { S as A } from './audio.js';

const T = {
  Ram:[.81,.19,.43], Gate:[.85,.22,.42], Clay:[.88,.24,.44], Head:[.88,.23,.46], Seam:[1.00,.13,.43],
  Core:[.81,.18,.40], Clip:[.78,.17,.40], Hole:[.95,.27,.42], Buried:[.84,.2,.40], Shot:[.77,.15,.42],
  JackNut:[.92,.21,.43], JackPin:[.98,.22,.45], JackCrack:[1.02,.13,.43], Box:[.78,.17,.40], Balance:[2.3,.3,.40],
  Prep:[.95,.21,.43], Rap:[.95,.22,.43], Echo:[.8,.2,.4], Latch:[.95,.22,.43], Shell:[1.0,.3,.46],
};
const row=f=>T[f.constructor.name]||T.Shot;
const TN=Math.tan(18*Math.PI/180);
export const size=f=>row(f)[1];
export const PUMP=.42;
export function close(f){
  if(f.aimSpec)return G.fit(G.hud.box.bite,f.look||f.hole(),f.aimSpec.r||.80,.59,f.aimSpec.d||V(.06,.088,1));
  const h=f.mid?f.mid():f.hole();
  const r=row(f)[0];
  const v=G.fit(G.hud.box.bite,h,r,r*.85,f.aid?V(1,.08,.31):V(0,.08,1));
  // 轨迹长度限制在手能沿着走到底的范围。
  if(f.L) v.d=Math.max(v.d, G.h/(2*TN*(G.w*.237/1.08)));
  if(f.off)v.at.addScaledVector(f.off,.25);
  return v;
}
export function flat(f,v){
  const k=G.h/(2*TN*close(f).d);
  return {x:v.x*k,y:-v.y*k};
}
export const grip=new Grip({
  at:f=>G.scr(grip.mode==='drag'?f.hole():f.a()),
  press:(f,x,y)=>G.press(f,x,y),
  drag:(f,x,y)=>G.drag(f,x,y),
  place:(f,x,y)=>{G.vp.x=x;G.vp.y=y;},
  lift:f=>G.lift(f),
  notch:()=>{G.hud.buzz(6);if(grip.mode==='pump')A.suck(grip.k);},
  stroke:(f,k,dk)=>{if(G.held===f&&!f.done)f.stroke(k,dk);},
});

// 手柄朝右下，套筒在枪身里转，冲击一下后坐一截。
const ANGLE=[-.42,-.45,-.33,-.42,-.10,-PUMP];
export function pose(f,tool){
  const p=grip.nozzle(G.scr(f.a()));
  if(tool===GR&&G.held===f){
    const q=G.scr(f.hole());p.x=lerp(q.x,G.vp.x,f.s.k2||1);p.y=lerp(q.y,G.vp.y,f.s.k2||1);
  }
  if(tool===TO&&G.weld===f&&f.s.m==='trace'){
    const dx=G.vp.x-p.x,dy=G.vp.y-p.y,k=Math.min(1,40/(Math.hypot(dx,dy)||1));
    p.x+=dx*k;p.y+=dy*k;
  }
  const a=ANGLE[tool];
  if(tool===IW&&f.s.m==='tap'&&G.kick>0){
    p.x+=Math.cos(-a)*22*G.kick;p.y+=Math.sin(-a)*22*G.kick;
  }
  return {p,s:row(f)[2],a};
}

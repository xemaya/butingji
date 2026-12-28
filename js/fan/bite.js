// 镜头和工作头的接线。用全局手势与连招，推近以后切工具不离开当前部位。
import { V, lerp } from '../kit.js';
import { Grip } from '../grip.js';
import { IW, GR, TO } from './tools.js';
import { G } from './game.js';
import { S as A } from './audio.js';

const T = {
  Lock: [.81,.2,.42], Pump:[.86,.2,.42], Burn:[.84,.19,.44], Seal:[.79,.18,.43], Rest:[.79,.18,.43],
  Lip:[.81,.21,.42], Net:[.97,.22,.42], Gate:[.84,.19,.43], Duct:[1.01,.13,.43],
  Line:[1.01,.13,.43], Core:[.95,.18,.42], Crust:[1.02,.24,.43], Ignite:[.86,.18,.43],
  Shot:[.78,.15,.42],
};
const row=f=>T[f.constructor.name]||T.Shot;
const TN=Math.tan(18*Math.PI/180);
export const size=f=>row(f)[1];
export const PUMP=.42;
export function close(f){
  if(f.aimSpec)return G.fit(G.hud.box.bite,f.look||f.hole(),f.aimSpec.r||.80,.57,f.aimSpec.d||V(-.08,.16,1));
  const h=f.mid?f.mid():f.hole();
  const r=row(f)[0];
  const v=G.fit(G.hud.box.bite,h,r,r*.85,f.axial?V(-1,.015,.035):V(0,.08,1));
  // 轨迹长度限制在手能沿着走到底的范围。
  if(f.L) v.d=Math.max(v.d, G.h/(2*TN*(G.w*.237/1.08)));
  if(f.off)v.at.addScaledVector(f.off,.25);
  return v;
}
export function flat(f,v){
  const k=G.h/(2*TN*close(f).d);
  return {x:(f.axial?v.z:v.x)*k,y:-v.y*k};
}
export const grip=new Grip({
  at:f=>G.scr(grip.mode==='drag'?f.hole():f.a()),
  press:(f,x,y)=>G.press(f,x,y),
  drag:(f,x,y)=>G.drag(f,x,y),
  place:(f,x,y)=>{G.vp.x=x;G.vp.y=y;},
  lift:f=>G.lift(f),
  notch:()=>{G.hud.buzz(6);if(grip.mode==='pump')A.suck(grip.k);},
  stroke:(f,k,dk)=>{
    if(G.held!==f||f.done)return;
    // 冻住、打滑时活塞退回去，不许先攒着。
    if(G.rule.deny(f)){grip.k=grip.kw=Math.max(0,k-dk);return;}
    f.stroke(k,dk);
  },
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

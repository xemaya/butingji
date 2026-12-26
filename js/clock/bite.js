// 工具咬在零件上；换手不会清掉进度。
import { V, clamp } from '../kit.js';
import { Grip, BY, MODE } from '../grip.js';
import { G } from './game.js';

// r 取景半径、p 工作点、s 工具缩放
const T = {
  Nut:[.64,.15,.46], Stop:[.64,.15,.46],
  Cart:[.70,.17,.44], Prime:[.73,.18,.45], Jam:[.57,.12,.38], Ring:[.57,.12,.38],
  Seam:[1.01,.06,.49], Flux:[.86,.06,.43],
  Block:[.77,.27,.49], Dust:[.77,.27,.49], Cup:[.69,.173,.45],
  Pin:[.94,.178,.51], Finish:[.94,.178,.51],
};
export const size=f=>T[f.key][1];
export function close(f) {
  const h=G.hud.box.bite,r=T[f.key][0],p=f.mid?f.mid():f.a();
  const angle=f.by==='tap'?V(.06,.15,1):f.by==='drag'?V(.045,.1,1):V(0,.04,1);
  return G.fit(h,p,r,r,angle);
}
export function spec(f){
  const mode=MODE[BY.indexOf(f.by)];
  if(mode==='trace')return {mode,gain:()=>clamp(G.h/341,.95,2.4),base:()=>G.scr(f.at(0))};
  if(mode==='drag')return {mode,gain:1.29,max:128,from:f.st?()=>f.off:null};
  return {mode};
}
export const grip=new Grip({
  at:f=>G.scr(f.a()),press:(f,x,y)=>G.press(f,x,y),drag:(f,x,y)=>G.drag(f,x,y),
  place:(f,x,y)=>{G.vp={x,y};},lift:f=>G.lift(f),notch:()=>G.hud.buzz(6),
});
export function pose(f){
  const q={v:f.a(),s:T[f.key][2],a:.38,tilt:.22};
  if(f.by==='turn'){q.a=-grip.ang;q.tilt=.09;}
  if(f.by==='drag')q.v=f.part.position.clone();
  if(f.by==='trace'){
    q.a=1.21;
    if(G.weld===f){
      const s=G.scr(q.v),x=G.vp.x-s.x,y=G.vp.y-s.y,k=Math.min(1,40/(Math.hypot(x,y)||1));
      q.v=G.wld(s.x+x*k,s.y+y*k,s.d);
    }
  }
  q.v.add(V(0,0,f.by==='tap'?.04:.062));
  return q;
}

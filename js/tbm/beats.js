// 四场共用的几个小动作。
import { G } from './game.js';
export const clear=()=>!G.faults.length&&!G.leave&&!G.cur;
export const put=(F,arg)=>G.add(typeof F==='function'?new F(arg):F);
// 土压怎么看、怎么换挡，没学过才教。三场都可能是玩家的第一场
export function* flip(){
  const s=G.sim;
  if(G.hard||G.ui.told.flip)return;
  s.real=.73;
  G.hud.lesson({text:'指针高，点排土',done:()=>s.real<=.35,after:'指针低，点推进'});
  yield ()=>!G.hud.les;
  G.ui.tell('flip');yield .5;
  G.yell('守住中间的绿格。');yield .9;
}

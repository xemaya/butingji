import { G } from './game.js';
export const clear=()=>!G.faults.length&&!G.leave&&!G.cur;
export const put=(F,arg)=>G.add(typeof F==='function'?new F(arg):F);
// 初次上手先看表。来电后立即进入教学，避免玩家以为该先拿工具。
export function* flip(){
  const s=G.sim;
  if(G.hard||G.ui.told.flip)return;
  s.real=.73;
  G.hud.lesson({text:'土压高了，点排土',done:()=>s.real<=.35,after:'土压低了，点推进'});
  yield ()=>!G.hud.les;
  G.ui.tell('flip');yield .37;
}

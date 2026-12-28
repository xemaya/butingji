// 用实际推进键选择落石坡，救援时按管子的松紧和胶囊位置跟船。
export function pilot(E,s,on,plan){
  if(!E.going || E.cine || E.end_ || E.off)return false;
  if(E.phase){
    if(!E.joined)return E.gap > (on?5.05:7.7);
    if(E.chooseBeam && ['rush','chase'].includes(plan))return !(on && E.tight<.12);
    return E.tight>(on?.19:.6);
  }
  const stop=plan==='fix'||plan==='chase';
  if(stop&&!E.rockPath&&E.x>=29)return false;
  if(!stop&&!E.rockPath && E.x>30 && E.reach()>28)return true;
  if(E.rockPath==='cut'&&E.x<50&&E.fk>-6&&E.fk<1.32)return false;
  if(!s.power)return false;
  return E.reach()>(on?9:Math.min(65,Math.max(33,Math.min(85,E.wx-E.x))));
}

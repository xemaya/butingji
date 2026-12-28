// 只读屏上可见的进度、黄弧、剩余电量和选项。所有操作交给 Player 发指针。
// --strategy 可用 drop-electric、drop-air、brake-electric、brake-air。
// 中间可指定拔左灯/右灯，如 brake-right-air。recover 故意放走第一个抢修窗口。
export function pilot(E,s,on,plan){
  if(E.out||E.cine)return false;
  if(plan==='bare'||plan==='recover'&&!E.pops)return true;
  if(!s.up)return true;
  if(E.needAnchor||E.cutActive)return false;
  const v=Math.max(...s.up.gas);
  if(E.frost&&!E.frost.done && (plan==='rush'||s.up.bat<.24))return v<.79;
  return on?v<(plan==='fix'?.53:.66):v<.33;
}

export function setup(p,{plan}){
  const G=p.w.JH.G,base=p.spot.bind(p);
  const parts=plan.split('-');
  p.spot=()=>{
    const stage=G.E?.choice;
    if(!stage||stage.chosen)return base();
    const options=(p.look.d.spots||[]).filter(x=>p.clear(x));
    const air=parts.includes('air');
    const power=parts.find(v=>v==='left'||v==='right') || (air?'left':'right');
    const pick=stage.kind==='weight'?(parts.includes('brake')?'brake':'drop'):
      stage.kind==='power'?power:air?'air':'electric';
    const job=stage.items.find(i=>i.id===pick);
    return options.find(o=>o.t===job?.f) || base();
  };
}

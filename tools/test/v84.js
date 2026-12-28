// 八号车的两种打法。过第二道右弯先抢内线，或者让位置、等另一段再拆锁。
export async function drive(p,opts,base){
  const g=p.w.JH.G, kind=opts.kind||'normal',delay=kind==='late';
  const orig=p.spot.bind(p);
  p.waitLock=()=>delay&&g.sim.distance<4840;
  p.spot=()=>{
    const v=orig();
    if(!v)return v;
    const open=(p.look.d.spots||[]).filter(q=>p.clear(q));
    if(p.waitLock()&&v.t?.constructor.name==='Governor')return open.find(q=>q.t!==v.t);
    if(kind==='last'&&g.sim.remaining<1500)return null;
    if(kind==='safe'){
      // 压上来先保散热。宁可拖着轻伤跑，也别让风扇停转。
      const priority=f=>f.finishLead?7:f.constructor.name==='Fan'?6:
        f.constructor.name==='Governor'?5:f.cyl?4:f.model==='wheel'?3:1;
      return open.sort((a,b)=>priority(b.t)-priority(a.t))[0]||v;
    }
    return v;
  };
  return base(p,opts);
}


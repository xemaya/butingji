// 工具和驾驶沿用第三章公用的模拟手。第一场有一处管内漏，先看故障牌，再拿探针扫。
export async function drive(p,opts,base){
  const G=p.w.JH.G,h=p.hud,L=p.look,spot=p.spot.bind(p),fix=p.fix.bind(p);
  const kind=opts.kind||'normal';
  const press=p.step.bind(p);let tried=false;
  // 一次失误：水还在喷就动焊枪，是否能收油后接着原来的缝修。

  if(kind==='jet')p.step=async(n=1)=>{
    await press(n);
    const c=G.event.water;
    if(!tried&&c&&G.cur===c&&c.surge&&!p.thumb.on&&G.ct>=.9){
      tried=true;
      if(h.tool!==2)await p.tool(2);
      if(!L.t&&G.cur===c){
        const b=G.scr(c.a());await p.tap(b.x,b.y);await p.step(12);
      }
      if(L.t===c){
        const q=p.home();p.thumb.down(q.x,q.y);
        for(let i=1;i<=25;i++){p.thumb.move(q.x+i,q.y);await p.step();}
        p.thumb.up();await p.step(2);
      }
    }
  };
  p.spot=()=>{
    const f=G.scan,q=spot();
    if(!L.t&&['belt','fan'].includes(kind)&&G.event.occupied.length===2&&!G.event.firstWheel){
      const wanted=kind==='belt'?'Roller':'Vane';
      const target=L.d.spots.find(site=>site.t.raceEntry?.fault===wanted&&p.clear(site));
      if(target)return target;
    }
    if(!L.t&&kind==='water'){
      const refill=L.d.spots?.find(site=>site.t.raceEntry?.fault==='Refill'&&p.clear(site));
      if(refill&&G.sim.coolant<.78)return refill;
    }
    if(L.t||!f||f.done||f.dead)return q;
    if(kind==='water'){
      const water=L.d.spots.find(site=>site.t.raceEntry?.fault==='Refill'&&p.clear(site));
      if(water)return water;
      if(!G.event.extra&&f.t<3.7)return null;
    }
    if(q?.t?.pressureWeld||q?.t?.arc)return q;
    return {t:f};
  };
  p.fix=async q=>{
    if(q?.t!==G.scan||!G.scan||L.t)return fix(q);
    const f=G.scan;
    if(h.tool!==4){await p.sec(.42*p.slow);await p.tool(4);}
    await p.until(()=>!!L.d.hunt||G.over||!G.scan,1.5);
    if(L.d.hunt)await p.hunt();
    return f.done||!!f.st;
  };
  return base(p,opts);
}

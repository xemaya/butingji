// 只替换全景时「点哪处」的决定。操作仍由 v8.js、Player 的单指工具、探针和换挡完成。
// --strategy bearing/rod 指定先救一边，light 故意先修轻伤，late 错过一回右弯，miss 回回错过。
export async function drive(p,opts,base){
  const {kind}=opts;
  if(!['bearing','rod','light','late','miss','noTap','noProbe'].includes(kind))return base(p,opts);
  let first,skipped;
  const spot=p.spot.bind(p);
  p.spot=()=>{
    const all=(p.look.d.spots||[]).filter(s=>p.clear(s)), mile=p.look.d.mile;
    const pick=spot(); if(!pick)return pick;
    if(kind==='light'&&!first){
      if(all.some(s=>s.t.label==='连杆在撞底壳'))first='bearing';
      if(all.some(s=>s.t.label==='轴承冒烟了'))first='rod';
    }
    const side=first||kind;
    const re=side==='bearing'?/轴承|轴瓦|铁粉/:side==='rod'?/连杆|飞轮/:null;
    if(re&&!p.look.t&&all.some(q=>re.test(q.t.label)))return all.find(q=>re.test(q.t.label));
    if(kind==='late'||kind==='miss'){
      if(all.some(q=>q.t.label==='右弯捞挡片'))skipped??=mile;
      if(kind==='miss'||skipped===mile)return all.filter(q=>q.t.label!=='右弯捞挡片').sort((a,b)=>+b.top-+a.top)[0];
    }
    if(kind==='noTap')return all.find(q=>q.t.label!=='敲壳震开挡片');
    return pick;
  };
  // 不探：只看见了提示，没按住扫描。
  if(kind==='noProbe'){
    const tool=p.tool.bind(p);
    p.tool=k=>k===4?p.sec(.23):tool(k);
  }
  return base(p,opts);
}

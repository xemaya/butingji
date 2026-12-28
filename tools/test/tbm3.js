// 第三场。左手只点按钮，右手只走共用工具和探针手势。看回声和门栓，不读本局的方向偏差。
// early 只问一次，quiet 断风机听一次，rod 先扶杆，wall 顶裂后补，push 一直推，never 不问。
export async function drive(p){
  const h=p.hud,G=p.w.JH.G,L=G.law,s=G.sim,how=p.policy||'',once=new Set();
  const fix=p.fix.bind(p),spot=p.spot.bind(p),story=p.story.bind(p),near=p.near.bind(p);
  const quiet=how==='quiet',twice=!['quiet','early','bold','never'].includes(how);
  const live=f=>f&&!f.done;
  const listen=()=>how!=='never'&&L.canAsk&&(!L.asks?(!quiet||L.fan?.done):twice);
  const stop=()=>{
    if(how==='push')return false;
    if(how==='stop'||L.done)return true;
    if(how==='wall'&&L.stage==='wall'&&!s.shocks)return false;
    return listen()||G.faults.some(f=>live(f)&&f.park);
  };
  p.near=()=>near()||p.look.t===L.bolt&&!!L.bolt&&!L.open;
  p.story=async()=>{
    if(h.calling||h.les||h.one||!h.on)return story();
    if(how==='idle'){await p.step(12);return true;}
    if(stop()!==s.halted&&!h.stuck&&h.live()&&!p.thumb.on){
      await p.sec(.43*p.slow);
      if(stop()!==s.halted&&!h.stuck&&h.live())await p.flip();
      return true;
    }
    if(how==='dial'){await p.step(12);return true;}
    if(L.echoT!=null){await p.step(3);return true;}
    if(G.scan&&!G.cur&&h.tool!==4){await p.sec(.37*p.slow);await p.tool(4);return true;}
    if(live(L.bolt)&&p.look.t===L.bolt&&!L.open){await p.step(2);return true;}
    if(how==='push'&&G.faults.some(f=>live(f)&&f.park)){await p.step(6);return true;}
    return story();
  };
  p.spot=()=>{
    const a=(p.look.d.spots||[]).filter(q=>p.clear(q)),q=f=>a.find(q=>q.t===f);
    if(L.rap&&listen())return q(L.rap)||spot();
    if(live(L.rod))return (how==='rod'?q(L.rod):a.find(q=>q.t.id==='prop'))||spot();
    return spot();
  };
  p.fix=async q=>{
    const f=p.look.t||q.t;
    if(f.barred&&f!==L.bolt){await p.step(4);return true;}
    if(p.think&&!once.has(f)){once.add(f);await p.sec(p.think);}
    return fix(q);
  };
}

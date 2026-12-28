// 矿区大火的手。oil / rack 先打油或先松背架，brace / bench 撑腿拔或放回车。
// wrong 故意硬拔一次，buckle 第一次不歇腿，early 故意踩早一次。所有修理都交还屏幕手势。
export function drive(p,{style='rule',think=0}={}){
  const G=p.w.JH.G,e=G.episode,h=p.hud,L=p.look,s=G.sim;
  const base=p.story.bind(p),tool=p.tool.bind(p),spot=p.spot.bind(p);
  const rack=style.startsWith('rack'),bench=style.endsWith('bench');
  const seen=new Set(),first=k=>!seen.has(k)&&!!seen.add(k);
  let switches=0,ran=false;
  const pass=async(n=5)=>{await p.step(n);return true;};
  const flip=async(fast=false)=>{
    if(!fast)await p.sec((.21+think*.56)*p.slow);
    if(h.host.live()&&!h.stuck&&!h.palBusy&&['stand','raised'].includes(s.phase)){
      switches++;await p.flip();await p.step(4);
    }
    return true;
  };
  p.tool=async k=>{if(think)await p.sec(think);await tool(k);};
  p.spot=()=>{
    const sites=(L.d.spots||[]).filter(q=>p.clear(q));
    const pick=f=>sites.find(q=>q.t===f);
    if((style==='walk'||style==='hold')&&e.pin)return;
    if(e.phase==='dock'&&!e.route.first)return pick(rack?e.latch:e.oil);
    if(e.choice)return pick(bench?e.lower:e.pin);
    if(G.cur&&!G.cur.done&&pick(G.cur))return pick(G.cur);
    if(e.job&&!e.job.done&&pick(e.job))return pick(e.job);
    return sites.find(q=>!q.t.blocked)||spot();
  };
  p.near=()=>s.raised&&!G.gate()&&s.over>.685&&!(style==='buckle'&&!s.buckles);
  p.story=async()=>{
    if(G.pre>0||G.cutscene)return pass();
    if(h.calling||h.les||h.one)return base();
    if(!h.on||G.over||style==='idle')return pass(8);
    if(L.d.hunt){await p.hunt();return true;}
    if(style==='hold'&&e.pin)return !G.lockKey&&s.phase==='stand'?flip():pass(8);
    if(style==='walk'&&e.pin)return s.raised||!G.lockKey&&s.phase==='stand'?flip():pass(8);
    if(e.choice){
      if(bench)return false;
      if(style==='wrong'&&!ran){
        const q=p.spot();
        if(q&&q.t===e.pin&&h.host.ready()){
          ran=true;
          await p.tool(0);await p.sec(.44);await p.tap(q.x,q.y);await p.sec(.52);
          if(L.t){
            const c=p.home();p.thumb.down(c.x+32,c.y);
            for(let j=1;j<=57;j++){
              const a=-6.28*j/46;p.thumb.move(c.x+32*Math.cos(a),c.y+32*Math.sin(a));await p.step();
            }
            p.thumb.up();await p.step(4);
          }
          return true;
        }
        return pass();
      }
      if(s.phase==='stand')return flip();
      return pass();
    }
    if(s.phase==='stand'){
      const f=G.cur||e.job;
      const needLift=f&&!f.done&&f.blocked||G.gate();
      if(needLift&&!G.lockKey){
        if(s.over>.32)return pass(6);
        return flip();
      }
      if(!e.channel&&!p.spot()&&!L.t&&G.lockKey)return pass(4);
      return false;
    }
    if(s.phase==='raised'){
      if(style==='buckle'&&!s.buckles)return pass(6);
      if(G.gate()){
        if(G.ct<.85||G.leave)return pass(3);
        if(style==='early'&&s.swayOn&&s.mark&&!seen.has('slip')){
          if(Math.abs(s.offset)<.94)return pass(3);
          first('slip');return flip(true);
        }
        if(s.mark?.ok)return flip(true);
        if(s.over>.78)return flip();
        return pass(3);
      }
      if(s.over>.685)return flip();
      if(e.job&&!e.job.done&&!e.job.blocked)return false;
      if(L.t&&!L.t.done||p.spot())return false;
      return pass(4);
    }
    if(s.phase==='walk'&&e.carry&&!e.carry.done&&h.host.ready())return false;
    return pass(4);
  };
  p.report=()=>({left:s.left,bridge:Math.round(s.v),route:e.route,swaps:switches,slip:s.stumbles,
    buckle:s.buckles,steps:s.steps,why:G.why});
  return p;
}

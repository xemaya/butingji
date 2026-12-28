// --strategy tile-jam / tile-cool / shoe-jam / shoe-cool，后缀 -row 可先处理松砖。
// 只用 Player 的触摸、工具和换档，不写入环的数值。
export function drive(p,{way='rule',lag=0,route='a'}={}){
  const G=p.w.JH.G,h=p.hud,L=p.look,base=p.story.bind(p),fix=p.fix.bind(p);
  let switched=-20,next=.65;
  const wish=()=>{
    const e=G.E,s=G.sim;
    if(way==='hold')return true;
    if(way==='send')return false;
    if(way==='mash')return p.time>next?!s.tight:s.tight;
    if(e.closed)return way==='last';
    if(e.phase==='close')return s.heat<.9;
    if(s.tight)return !e.releaseTight;
    return e.needTight;
  };
  const shift=()=>!G.E.cine&&wish()!==G.sim.tight&&p.time-switched>.64&&!h.stuck;
  const wait=async d=>{await p.sec(d);return true;};
  p.spot=()=>{
    const e=G.E,L0=(L.d.spots||[]).filter(q=>p.clear(q));
    if(!e.route)return L0.find(q=>q.t===(way.startsWith('shoe')||route==='b'?e.shoe:e.tile));
    if(e.phase==='gate'&&!e.choice)return L0.find(q=>q.t===(way.includes('cool')?e.keepWall:e.jam));
    const pick=way.includes('row')?e.row:e.magnetic;
    return L0.find(q=>q.t===pick)||L0.find(q=>q.top)||L0[0];
  };
  p.near=()=>!!L.t&&(shift()||L.t===G.E.launch&&
    ((way==='miss'||way==='early'&&!G.E.slips)?G.E.inBand:!G.E.inBand));
  p.fix=async s=>{
    if(lag&&!L.t)await p.sec(lag);
    return fix(s);
  };
  p.story=async()=>{
    if(h.calling||h.les||h.one)return base();
    if(G.over||!h.live()||G.E.cine||way==='idle')return wait(.06);
    if(shift()){
      await p.sec(.29+.48*lag);
      if(shift()&&h.live()&&!h.calling){
        await p.flip();switched=p.time;next=p.time+.28+Math.random()*.73;
      }
      return true;
    }
    if(L.d.hunt)return base();
    if(L.t&&L.t===G.E.launch&&G.E.inBand&&(way==='miss'||way==='early'&&!G.E.slips))return wait(.055);
    if(L.t&&L.t===G.E.launch&&!G.E.inBand&&!(way==='miss'||way==='early'&&!G.E.slips))return wait(.043);
    if(!L.t&&G.E.channel?.blind){
      if(h.tool!==4){await p.sec(.42+lag);await p.tool(4);}
      return wait(.07);
    }
    if(!L.t&&!p.spot()&&!(L.d.cards||[]).length)return wait(.04);
    return false;
  };
  return p;
}

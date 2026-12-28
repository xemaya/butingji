// 实际触点。路线从同时出现的两个工位中选，严禁径直改闸和居民区状态。
export function drive(p,{way='rule',lag=0,route='a'}={}){
  const G=p.w.JH.G,h=p.hud,L=p.look;
  const old={story:p.story.bind(p),fix:p.fix.bind(p),spot:p.spot.bind(p)};
  let next=0,acted=0;
  const E=()=>G.E;
  const wait=async(n=5)=>{await p.step(n);return true;};
  const seed=()=>way==='b'||route==='b'||way.includes('north');
  const wish=()=>{
    const e=E(),s=G.sim;
    if(way==='idle')return null;
    if(way==='send'||way==='loose')return false;
    if(way==='tight'||way==='hold')return true;
    if(way==='mash')return G.time>next?!h.held:null;
    if(s.tight&&s.heat>.73)return false;
    if(e.prime)return way==='lastFail'?true:!e.pulsed&&!e.aligned;
    if(e.cb&&!e.cb.done&&!e.bypass&&G.cur===e.cb&&s.heat<.60)return true;
    if(!e.rv&&e.snapT<2&&!e.bypass)return true;
    if((e.tr===1||e.tr===2&&e.trT<2.35)&&!e.west&&way!=='miss')return true;
    if(e.shoe&&!e.shoe.done)return s.heat<.62;
    if(!s.tight&&s.gap<3.2&&s.heat<.53)return true;
    if(s.tight&&s.gap>=5.6)return false;
    return null;
  };
  p.near=()=>{
    const v=wish();
    return v!=null&&!!h.held!==v&&G.time-acted>.46;
  };
  p.story=async()=>{
    if(h.calling||h.les||h.one)return old.story();
    if(way==='idle'||!h.on||!h.host.live()||h.root.classList.contains('grid-opening'))return wait();
    const e=E(),w=wish();
    if(w!==null&&!!h.held!==w&&!h.stuck&&!h.palBusy&&G.time-acted>.46){
      await p.sec(.27+lag*.48);
      const a=wish();
      if(a!=null&&a!==!!h.held&&h.host.live()){
        await p.flip();acted=G.time;next=G.time+.54+Math.random()*.6;
      }
      return true;
    }
    if(way==='key')return wait();
    if(e.channel&&!e.channel.done){
      if(h.tool!==4){await p.sec(.43+lag);await p.tool(4);return wait(38);}
      if(L.d.hunt){await p.hunt();return true;}
      return wait();
    }
    if(e.supply&&!e.op[e.supply]&&!G.cur){
      const b=e.tg?.find(q=>q.d===e.supply);
      if(b){await p.sec(.26);await p.tap(b.x,b.y);return wait();}
    }
    return false;
  };
  p.spot=()=>{
    const e=E();
    if(e.pair){
      const k=e.pair[0].choice;
      const alt=k.startsWith('南闸')?seed():k.startsWith('开东')?way.includes('west')||way==='b':
        k.startsWith('开旁')?!way.includes('bypass')&&way!=='b':way.includes('split')||way==='b';
      const hand=e.pair[+alt];
      const s=(L.d.spots||[]).find(q=>q.t===hand&&p.clear(q));
      if(s)return s;
    }
    return old.spot();
  };
  p.fix=async s=>{
    if(lag&&!L.t)await p.sec(lag);
    if(!s.t.done&&!s.t.dead)return old.fix(s);
    return false;
  };
  return p;
}


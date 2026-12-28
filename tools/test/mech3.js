// 06-3。--strategy brace 先收带，rush 先离开；可接 Door，先处理舱门。
// 读脚印和扣带，抬脚、落脚、抢修及最后过中线都走真实触点。
export function drive(p,{style='rule',think=0}={}){
  const G=p.w.JH.G,h=p.hud,s=G.sim,e=G.episode;
  const pick=p.spot.bind(p),base=p.story.bind(p),tool=p.tool.bind(p),flip=p.flip.bind(p);
  const way=style.toLowerCase(),left=way.includes('rush')||way==='walk'||
    (!way.includes('brace')&&way!=='hold'&&e.cracked);
  const door=way.includes('door');
  const wait=async(n=4)=>{await p.step(n);return true;};
  const press=async(fast=false)=>{
    if(!fast)await p.sec((.22+think*.38)*p.slow);
    if(h.on&&!h.stuck&&h.host.live()&&(s.raised||s.phase==='stand'))await flip();
    return wait();
  };
  p.tool=async k=>{if(think)await p.sec(think*(.72+.5*Math.random()));await tool(k);};
  p.near=()=>{
    const f=p.look.t;
    if(f&&f===e.reel&&!e.taut&&!f.caught&&!f.centered)return true;
    return !!(f?.sideways&&s.raised&&s.over>.77);
  };
  p.spot=()=>{
    if(way==='walk'||way==='idle'||way==='hold')return;
    const options=p.look.d.spots||[];
    if(e.choice){
      const f=door?e.choice.door:e.choice.glass;
      return options.find(q=>q.t===f&&p.clear(q));
    }
    const a=pick();if(!a||a.t.blocked)return;
    return a;
  };
  let mistimed=false,incorrect=false,early=false;
  p.story=async()=>{
    if(G.pre>0||G.cutscene)return wait();
    if(h.calling||h.les||h.one)return base();
    if(!h.on)return false;
    if(way==='idle')return wait(18);
    if(e.choosing){
      const q=e.feet?.find(q=>q.key===(left?'lf':'rf'));
      if(!q||!h.host.ready())return wait();
      await p.sec(.54*p.slow+think);await p.tap(q.x1,q.y1);return wait(5);
    }
    if(way==='hold')return s.phase==='stand'&&!h.stuck?press():wait(14);
    if(s.phase!=='stand'&&!s.raised){
      if(s.phase==='walk'&&!G.cur&&p.spot()&&h.host.ready())return false;
      return wait();
    }
    if(way==='walk'){if(s.raised||!G.lockKey&&s.over<.35)return press();return wait();}
    if(e.reel&&!e.taut&&p.look.t===e.reel&&!e.reel.centered){
      if(way==='wrong'&&!early){early=true;const c=p.home();await p.tap(c.x,c.y);}
      return wait(2);
    }
    if(left&&e.snag&&!e.snag.done&&!G.cur&&s.steps===1&&s.phase==='stand'&&G.gate()&&s.over<.35)return press();
    if(G.episode.channel?.x?.on&&p.look.d.hunt){await p.hunt();return true;}
    if(e.buckle&&!e.buckle.done){
      if(s.raised&&s.over>.77)return press(true);
      if(e.buckle.blocked){
        if(s.phase==='stand'&&s.over<.33)return press();
        return wait();
      }
      if(way==='wrong'&&!incorrect){incorrect=true;await tool(0);const q=p.spot();if(q)await p.tap(q.x,q.y);return wait();}
      return false;
    }
    if(s.raised&&!s.ready&&!G.gate())return press();
    if(s.raised){
      if(way==='wrong'&&!mistimed&&s.swayOn&&s.mark&&!s.mark.ok){mistimed=true;return press(true);}
      if(s.mark?.ok){await p.sec(.081*p.slow);if(s.mark?.ok)return press(true);}
      return wait(3);
    }
    if(p.look.t||G.cur&&!G.cur.done||e.choice||e.task&&!e.task.done||p.spot())return false;
    if(s.phase==='stand'&&!G.lockKey&&G.gate()&&s.over<.34&&clear(h))return press();
    return wait();
  };
  return p;
}
function clear(h){return !h.grip.touch&&h.host.live()&&!h.stuck;}

// 07-3。--strategy hospital / rail / pump；后缀 Bypass 表示从护墙绕线。
// send、hold、mash、idle 对照左手打法。切线、选区和接件均点画面上的真实触点。
export function drive(p,{way='rule',lag=0,route='a'}={}){
  const G=p.w.JH.G,H=p.hud,E=G.E,s=G.sim;
  const plan=String(way==='rule'?route:way).toLowerCase();
  const at=/rail|train|^b$/.test(plan)?2:/pump|^c$/.test(plan)?0:1;
  const bypass=/bypass|detour/.test(plan);
  const story=p.story.bind(p),fix=p.fix.bind(p),spot=p.spot.bind(p);
  let last=-2,mash=1;
  p.way=way;p.route=route;p.cut=[];
  const hands=()=>H.on&&!H.calling&&!H.les&&!H.stuck&&!H.one&&!H.paused&&H.host.live();
  function wish(){
    if(!E.go||E.cine)return null;
    if(way==='send')return false;
    if(way==='hold')return true;
    if(way==='mash')return G.time>mash?!H.held:null;
    if(E.ready||E.sendTo!=null)return false;
    if(E.lookFor)return s.heat<.52||s.tight&&s.heat<.6;
    if(s.tight&&s.heat>.45)return false;
    return null;
  }
  const change=()=>{const a=wish();return a!=null&&a!==!!H.held&&G.time>last+.46;};
  p.near=()=>hands()&&change();
  p.spot=()=>{
    if(way==='idle')return;
    if(E.choice){
      const want=bypass?E.choice.bypass:E.choice.direct;
      return (p.look.d.spots||[]).find(q=>q.t===want&&p.clear(q));
    }
    return spot();
  };
  p.fix=async q=>{
    if(lag&&!p.look.t)await p.sec(lag);
    return fix(q);
  };
  p.story=async()=>{
    if(H.calling||H.les||H.one)return story();
    if(way==='idle'||E.cine||!hands()){await p.step(6);return true;}
    if(E.choosing){
      const q=E.tags?.find(k=>k.i===at);
      if(!q||!H.host.ready()){await p.step(4);return true;}
      await p.sec(.45*p.slow+lag);await p.tap(q.x,q.y);await p.step(6);return true;
    }
    if(change()){
      await p.sec(.32*p.slow+.45*lag);
      if(hands()&&change()){
        last=G.time;mash=G.time+.39+Math.random()*.78;
        await p.flip();p.cut.push([+G.time.toFixed(1),!!H.held,Math.round(100*s.heat)]);
      }
      return true;
    }
    if(p.look.d.hunt){await p.hunt();return true;}
    return false;
  };
  return p;
}

// 只读脚印、已探明的梁和落点摆动；从抬脚到迈步均为真实输入。
// rule 每次先照；rush 抢前两步，jam 故意踩穿一次，twice 两次，reverse 看反一次温度。
// hold 只撑不修，walk 只走不修，idle 放着。
export function drive(p,{style='rule',think=0}={}){
  const h=p.hud,L=p.look,G=p.w.JH.G;
  const old={story:p.story.bind(p),spot:p.spot.bind(p),tool:p.tool.bind(p),fix:p.fix.bind(p)};
  const q=()=>G.sim,delay=t=>p.sec(t*p.slow),pause=async(d=.055)=>{await delay(d);return true;};
  const press=async(quick=false)=>{
    await delay(quick?.083:.24+think*.47);
    if(h.host.live()&&!h.stuck&&!h.palBusy&&!G.lockKey&&(q().raised||q().phase==='stand'))await p.flip();
    return true;
  };
  const gamble=()=>q().steps<2&&!q().stumbles&&['rush','near'].includes(style);
  const wrong=()=>q().heavy&&(style==='twice'||style==='jam'&&!q().sunk);
  const skip=()=>gamble()||wrong()||style==='walk';
  let reversed=false;
  p.tool=async k=>{if(think)await p.sec(think*(.62+.72*Math.random()));await old.tool(k);};
  p.spot=()=>{
    if(style==='walk'||style==='idle')return;
    const spots=(L.d.spots||[]).filter(t=>p.clear(t)&&(!skip()||!t.t.scan));
    return spots.find(t=>t.t===G.cur)||spots.find(t=>t.top)||spots[0];
  };
  p.near=()=>!!L.t&&q().raised&&(L.t.lock||L.t.lift)&&q().over>.80;
  p.story=async()=>{
    const s=q(),e=G.episode;
    if(h.calling||h.one||h.les)return old.story();
    if(G.over||G.pre>0||G.cutscene||!h.live()||style==='idle')return pause(.12);
    if(!s.raised&&s.phase!=='stand')return pause();
    if(s.home)return pause();
    if(style==='hold')return s.raised||G.lockKey?pause(.19):press();
    if(L.d.hunt){await p.hunt();return true;}
    if(e.channel?.blind&&!L.t){
      if(h.tool!==4){await delay(.42);await p.tool(4);}
      return pause();
    }
    const f=L.t&&!L.t.done?L.t:G.cur&&!G.cur.done?G.cur:p.spot()?.t;
    if(s.raised&&s.over>.80&&(!s.ready||!s.solid))return press(true);
    if(f?.blocked&&!s.raised&&style!=='walk')return press();
    if(style==='reverse'&&!reversed&&f?.constructor.name==='Sleeve'&&!f.st&&!L.t){
      const b=p.spot();
      if(b){await p.tool(f.cool?2:3);await delay(.4);await p.tap(b.x,b.y);await delay(.4);
        if(L.t===f){const fits=p.fits.bind(p);p.fits=t=>t===f&&!t.st||fits(t);
          while(L.t===f&&!f.st&&h.live())await p.work(f);
          p.fits=fits;reversed=true;}
      }
      return true;
    }
    if(style!=='walk'&&f&&!f.blocked)return false;
    if(L.t&&L.t.done||G.leave||G.cur||!h.host.ready())return pause();
    if(s.jam||G.lockKey)return pause(.12);
    if(s.raised){
      if(!s.ready)return pause(.08);
      const m=s.mark;
      if(wrong())return !s.solid&&s.swayT-s.okT>.29?press(true):pause(.04);
      if(gamble()||style==='walk')return s.aim-s.plant[s.lead].b>=1.785?press(true):pause(.035);
      if(m?.ok){
        const beam=s.beam(m.b);
        if(!s.heavy&&beam?.kind==='N'&&s.over<.53)return pause(.042);
        return press(true);
      }
      return pause(.035);
    }
    if(!G.gate()||s.over>.37)return pause(.10);
    return press();
  };
  return p;
}

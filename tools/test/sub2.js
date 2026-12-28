// 测第二场两次取舍。--strategy rush-green / rush-clear / fix-green / fix-clear
// --strategy nolock 修到最后，刻意不锁；scorch 第一片烤焦，再捡另一边。
// 所有工具动作和暂停翻页仍由 Player 执行，不更改场景状态。
export function pilot(E,s,on,plan) {
  if(E.cine||E.final)return false;
  if(E.phase){
    if(plan==='ignore')return false;
    if(s.danger>.82)return false;
    return E.eta<1.52 || E.tension>(on?.026:.29);
  }
  if(E.gap<.1||E.blocked||s.danger>(on?.76:.28))return false;
  if(!E.route && plan.startsWith('fix'))return false;
  return E.eta>1.72;
}
export function setup(p,{plan}){
  const E=p.w.JH.G.E, spot=p.spot.bind(p),story=p.story.bind(p),work=p.work.bind(p);
  if(plan==='idle')return;
  p.spot=()=>{
    if(E.tie) {
      const i=plan.includes('clear')||plan==='mix'&&E.eta>4?0:1;
      return p.look.d.spots.find(s=>s.t.sample===i && p.clear(s))||spot();
    }
    return spot();
  };
  p.story=async()=>{
    if((plan==='nolock'||plan==='abandon'&&p.w.JH.G.cur?.st===1)&&E.final&&p.hud.on&&!p.hud.calling){await p.sec(.25);return true;}
    return story();
  };
  p.work=async f=>{
    if(plan==='scorch'&&f.label==='编号翘边了'&&!f.st){
      const c=p.home();p.thumb.down(c.x,c.y);await p.sec(3.1);p.thumb.up();await p.step(4);return;
    }
    return work(f);
  };
}

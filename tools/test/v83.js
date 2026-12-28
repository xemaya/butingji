// 03-3，沿用公共驾驶手。--pit 12 / 1 / 2 / 0，传入圈号只决定在哪圈试约车。
// 校正时要先松油门，温度正常也不能带着力硬拧链轮。
export async function drive(p,opts={},base){
  const {G}=p.w.JH,s=G.sim,h=p.hud;
  const turn=p.flip.bind(p),fix=p.fix.bind(p),story=p.story.bind(p),spot=p.spot.bind(p);
  const {kind,pit='1'}=opts;
  if(kind==='slow'&&p.slow===1)p.slow=1.5;
  // miss 第一次约到车却一直没收油；stay 挂上后不点火；throttle 全程不收油。
  if(['miss','throttle'].includes(kind))p.flip=async()=>{
    if((kind==='miss'&&s.hook&&s.lap===0&&!s.slow)||(kind==='throttle'&&!s.slow)){
      await p.step(6);return;
    }
    return turn();
  };
  if(kind==='stay')p.story=async()=>{
    if(s.stopped&&h.one?.text==='点火'){await p.step(9);return true;}
    return story();
  };
  p.spot=()=>{
    const jobs=p.look.d.spots?.filter(q=>p.clear(q))||[];
    if(!G.cur){
      const key=jobs.find(q=>['PushBack','SpringPad','Guide'].includes(q.t.name3));
      if(key)return key;
    }
    return spot();
  };
  p.fix=async q=>{
    const f=q.t;
    // 上一圈没挂上。近景还没松开，只看得见右上赛道图，直接点图约第二次。
    if(kind==='miss'&&pit.includes('2')&&s.lap===1&&s.zone&&!s.hook&&!p.thumb.on){
      const b=p.look.rect(h.e.mini);
      await p.sec(.32*p.slow);
      if(s.zone&&!s.hook)await p.tap((b.l+b.r)/2,(b.t+b.b)/2);
      return false;
    }
    if(f.name3!=='Match'||f.st||f.done||s.stopped)return fix(q);
    if(!s.slow&&s.bend<.26&&!h.stuck){
      await p.sec(.3*p.slow);await turn();
    }
    if(!s.slow&&s.bend<.26){await p.step(5);return false;}
    // 先转到黄、白记号相合，再按本场平时的驾驶法继续。
    const near=p.near,shift=p.singleShift;
    p.near=()=>false;p.singleShift=()=>false;
    try{return await fix(q);}finally{p.near=near;p.singleShift=shift;}
  };
  // 不搭车时在路上扫气门。慢手照旧慢，不能等不存在的进站机会才肯用探针。
  return base(p,{...opts,kind:kind==='slow'&&pit==='0'?'normal':kind});
}

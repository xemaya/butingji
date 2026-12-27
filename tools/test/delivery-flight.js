// 从手里能看到的高度、按键、故障牌和灯号作决定。所有操作都是指针事件。
export function driveRescue(p,{way='rule',think=0}={}){
  const w=p.w,h=p.hud,L=p.look,T=p.thumb;
  const baseStory=p.story.bind(p),baseWork=p.work.bind(p),baseTool=p.tool.bind(p);
  const G=()=>w.JH.G;
  const button=async()=>{
    const r=L.rect(h.e.pal.querySelector('.ring'));
    await p.tap((r.l+r.r)/2,(r.t+r.b)/2);
  };
  const pause=async()=>{await p.step(5);return true;};
  let lastReturn=-1,early=false,wrong=false,interrupt=false,entered=0;
  p.tool=async k=>{if(think)await p.sec(think);return baseTool(k);};
  p.work=async f=>{
    if(G().ep.phase==='spark' && way==='rapid' && f.beat) {
      const q=p.home();await p.tap(q.x,q.y);await p.sec(.12);return;
    }
    if(G().ep.phase==='inside' && !interrupt && f.constructor.name==='Crack' && way==='abort'){
      interrupt=true;await button();return;
    }
    return baseWork(f);
  };
  p.story=async ()=>{
    if(h.les||h.calling)return baseStory();
    const e=G().ep,film=e?.film;
    if(!e || !h.on)return baseStory();
    if(way==='idle')return pause();
    if(film) {
      if(film.phase==='approach' && h.one?.text==='着陆' &&
         (film.green || way==='mistakes'&&!early&&film.u>.27)){
        if(!film.green)early=true;
        await p.sec(.15);await button();return true;
      }
      if(film.phase==='parcel'&&film.age>1.35&&!film.rebound&&film.delivered==null){
        if(h.tool!==1)await p.tool(1);
        const {box,clinic,customs}=film.marks;
        const dest=way==='mistakes'&&!wrong?customs:clinic;
        wrong=true;await p.sec(.32);
        T.down(box.x,box.y);await p.step(6);
        for(let i=1;i<=32;i++){
          const k=i/32;
          T.move(box.x+(dest.x-box.x)*k,box.y+(dest.y-box.y)*k-Math.sin(Math.PI*k)*18);await p.step();
        }
        T.up();await p.sec(.23);return true;
      }
      return pause();
    }
    if(e.phase==='pull')entered=e.completed;
    if(e.phase==='pull' && (way==='never' || G().alt<486 && e.phaseTime<13))return pause();
    if(e.phase==='inside'){
      if(G().rv || !h.one)return pause();
      if(way==='stall')return false;
      const safe=way==='bold'?85:way==='cautious'?315:265;
      const need=+h.e.v.textContent<safe||e.completed===1&&e.instruction||way==='cautious'&&e.completed>entered;

      if(need && p.time-lastReturn>.9){
        await p.sec(.43);lastReturn=p.time;
        if(h.one?.text==='点火爬升')await button();
        return true;
      }
      return false;
    }
    if(e.phase==='spark'&&way==='silent')return pause();
    if(e.phase==='spark' && way==='rapid' && h.grip.t?.beat) {
      const q=p.home(); await p.tap(q.x,q.y);await p.sec(.12);return true;
    }
    return baseStory();
  };
  return p;
}

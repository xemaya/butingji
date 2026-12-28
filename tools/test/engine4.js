// 轮子接地以后，手指还得拉刹车；等机身停稳才能递药。
export function setup(p,{PLAN,PICK,FILM,way,think,G,E,h,pause,quiet}){
  const fly=PLAN[4],deliver=FILM[4],story=p.story.bind(p);
  let last=0;
  PLAN[4]=(e,s)=>{
    if(e.end)return fly(e,s);
    if(e.wheels&&s.left<1380)return false;
    if(e.choosing)return way==='lap'||way==='alt';
    if(e.dead){
      if(e.want||e.light)return null;
      if(e.done>3)return true;
      if(way==='stay')return false;
      if(e.hang<=(way==='alt'||way==='short'?5:3))return true;
      if(way==='alt'||way==='short')return e.done>e.atStop?true:null;
      return null;
    }
    if(e.t<e.climbUntil)return null;
    if(e.done>3)return undefined;
    if(s.up)return s.heat>.74?false:null;
    if(s.heat<.48&&e.hang<23)return true;
    return undefined;
  };
  PICK[4]=()=>{
    const e=E(),l=e.latch;
    if(way==='ignore'||e.end||!l||l.shut||l.done||e.lap>0)return;
    if(e.hang>=(way==='alt'||way==='short'?14:19)||e.wear>.7&&e.hang>8||G().sim.left<1400&&e.hang>=14)return quiet(l);
  };
  p.story=async()=>{
    if(way==='keys'&&!h.calling)return pause();
    if(G().scan?.panelCheck&&!G().cur&&!h.calling&&!h.one&&!h.les&&way!=='keys'&&way!=='idle'){
      if(p.look.d.hunt){await p.hunt();return true;}
      if(h.tool!==4){await p.sec(.44*p.slow);await p.tool(4);}
      return pause();
    }
    return story();
  };
  FILM[4]=async f=>{
    if(f.phase==='taxi'&&f.brakeMark&&way!=='coast'){
      if(f.brake>.95||f.age<.78+.42*think||last&&p.time-last<.6)return pause();
      const {x,y,dy}=f.brakeMark,T=p.thumb;
      last=p.time;T.down(x,y);
      for(let i=1;i<=25;i++){T.move(x,y+dy*(i/25));await p.step();}
      T.up();await p.step(3);return true;
    }
    return deliver(f);
  };
}

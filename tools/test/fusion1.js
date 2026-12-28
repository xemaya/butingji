// 每次都通过实机同一套手势。第一组选择 lamp / shoe，第二组 cool / wall。
// send/hold、mash、only 分别是执意送电、执意稳环、乱切、只换档不修理。
export function drive(p,{way='rule',lag=0,route='a'}={}){
  const G=p.w.JH.G,E=G.E,h=p.hud,L=p.look;
  const lamp=way.startsWith('lamp')||way==='b'||route==='b';
  const wall=way.endsWith('wall');
  const old=p.story.bind(p),oldFix=p.fix.bind(p);
  let until=0,last=-1;
  if(way==='mash'){
    // 乱按的人不会等到修完一手才换档。用另一根手指点真实按键。
    p.raceCrew=true;
    let finger;
    p.crewStep=(finish=false)=>{
      if(finger){
        if(!finish&&p.time<finger.end)return;
        finger.target.dispatchEvent(new p.w.PointerEvent('pointerup',{...finger.e,buttons:0}));
        finger=null;return;
      }
      if(finish||p.time<until||!E.started||!h.host.live()||h.calling||h.les||h.palBusy||h.pid!=null)return;
      const b=h.e.pal.querySelector('.ring').getBoundingClientRect(),x=b.x+b.width*.5,y=b.y+b.height*.5;
      const target=p.w.document.elementFromPoint(x,y);
      if(!h.e.pal.contains(target))return;
      const e={pointerId:8,pointerType:'touch',isPrimary:false,clientX:x,clientY:y,button:0,buttons:1,bubbles:true,cancelable:true};
      finger={target,e,end:p.time+.076};
      target.dispatchEvent(new p.w.PointerEvent('pointerdown',e));
      until=p.time+.43+Math.random()*.81;p.taps++;
    };
  }
  const choose=()=>{
    const s=G.sim;
    if(way==='send')return false;
    if(way==='hold')return true;
    if(way==='mash')return null;
    if(way==='only')return s.tight?s.heat>.52?false:null:s.gap<4.5?true:null;
    if(E.waitFor!=null)return E.waitFor;
    if(E.ready)return false;
    if(E.align&&!E.align.done)return true;
    if(E.decision===1)return lamp?false:true;
    if(E.decision===2)return wall?false:true;
    if(!E.blade?.done)return null;
    if(s.tight){
      if(s.heat>.62)return false;
      if(E.active?.bump||E.obstructed||E.choked)return null;
      if(!E.sign||s.gap>11)return false;
      return null;
    }
    if(way==='graze'&&!s.hits&&E.stage>=3)return null;
    if(E.active?.bump&&(!E.active.free||s.gap<10))return true;
    return s.gap<5||s.hits&&s.safe>0?true:null;
  };
  const switchNow=()=>{const on=choose();return on!=null&&on!==!!h.held&&p.time-last>.42;};
  p.near=()=>switchNow();
  p.fix=async q=>{if(lag)await p.sec(lag);return oldFix(q);};
  p.story=async()=>{
    if(h.calling||h.les||h.one)return old();
    if(!h.host.live()||!E.started||way==='idle'){await p.step(4);return true;}
    if(switchNow()){
      await p.sec(.33+lag*.5);
      if(switchNow()&&!h.stuck&&!h.palBusy&&h.host.live()){
        last=p.time;
        await p.flip();
      }
      return true;
    }
    if(way==='only'){await p.step(4);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    return false;
  };
  return p;
}

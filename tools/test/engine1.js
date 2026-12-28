// 两处取舍互相独立。rule 爬升穿雨、七缸先走。alt 滑翔、九缸齐。glide / full 分别只改一处。
export function setup(p,{PLAN,PICK,h,G,E,way,think,pause}){
  const L=p.look,story=p.story.bind(p),climb=!['alt','glide'].includes(way),nine=['alt','full'].includes(way);
  PLAN[1]=(e,s)=>{
    if(!e.live)return null;
    if(way==='advice')return e.press==='up'?true:e.press==='down'?false:null;
    if(e.stage==='unload'||e.stage==='seat')return false;
    if(e.stage==='last')return true;
    if(e.stage==='pass'||e.stage==='ridge')return true;
    if(e.window)return climb;
    if(e.rain)return ['ember','empty'].includes(way)&&!e.embers;
    if(s.up)return s.heat>.72||s.alt>421&&!e.ready?false:null;
    return s.heat<.34&&(e.ready||s.alt<318&&e.n>1)?true:null;
  };
  PICK[1]=a=>{
    if(E().rescue)return a.find(v=>v.t===E().rescue);
    if(E().stage==='choice')return a.find(v=>v.t===(nine?E().full:E().quick));
  };
  let miss=false;
  p.story=async()=>{
    if(h.calling||h.one||h.les||E().film)return story();
    if(way==='keys'||way==='idle'||way==='empty'&&E().ember)return pause();
    if(way==='wrong'&&!miss&&h.host.ready()&&p.spot()){
      const q=p.spot();miss=true;await p.tool(0);await p.tap(q.x,q.y);await p.sec(.48);return true;
    }
    if(L.d.hunt){await p.hunt();return true;}
    if(G().scan&&!L.t){
      await p.sec(.45*p.slow+think);await p.tool(4);await p.sec(.6);return true;
    }
    return story();
  };
}

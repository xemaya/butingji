// 只读仪表与画面上的动作。rule 抢塞子切短桨，alt 抢高度加固，frame/short 是另两种搭配。
// wrong 把最后一只塞子装到高的那边，验证可以拆回。切换只点左手按钮，任何步骤都不写游戏状态。
export function setup(p,{PLAN,PICK,h,G,E,way,pause}){
  const height=way==='alt'||way==='short',brace=way==='alt'||way==='frame';
  PLAN[3]=(e,s)=>{
    if(!e.live||e.film||e.up)return null;
    if(e.ready&&!e.climbing)return !e.mustGlide;
    if(e.hot)return height&&s.heat<.78&&e.slide<.65;
    if(!e.tied&&e.slide>.49)return false;
    if(s.up)return s.heat>.69||s.spare()>=99||s.clear>216?false:null;
    if((s.heat<.37&&s.spare()<20)||(s.spare()<6&&s.heat<.76))return true;
    return null;
  };
  PICK[3]=spots=>{
    const e=E();
    if(!e.live||e.up)return;
    if(e.hot)return spots.find(q=>height?/绑带|药箱/.test(q.t.label):q.t===e.hot.fault);
    if(e.phase==='bend')return spots.find(q=>q.t===e.bend);
    if(e.phase==='fork')return spots.find(q=>(brace?/机架/:/桨尖/).test(q.t.label));
    if(e.options){
      const left=e.phase==='choose'||(e.bal>0)!==(way==='wrong');
      return spots.find(q=>left?q.t.k>=5:q.t.k<5);
    }
  };
  const story=p.story;
  p.story=async()=>{
    const g=G(),e=E();
    if(!h.on||h.calling||h.les||e?.film||way==='idle')return story();
    if(way==='keys')return pause();
    if(e.hot&&height&&e.tied&&!g.cur)return pause();
    if(e.fume&&!g.cur){
      if(h.tool!==5){await p.sec(.46*p.slow);await p.tool(5);return true;}
      const d=p.look.d.fog;
      if(d?.at?.length)await p.wipe(d,d.at[0]);else await p.wipe({way:.42,tool:5},{});
      return true;
    }
    if(g.scan&&!g.cur&&h.tool!==4){await p.sec(.44*p.slow);await p.tool(4);return true;}
    return story();
  };
}

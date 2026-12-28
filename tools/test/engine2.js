// 看右上剖面与飘带换档。rule 留烟钻下，alt 封烟翻上，keepOver 留烟翻上，sealUnder 封烟钻下。
// late 第一道风晚反应一次。radio 信天气台，错过末桥的压头时机。只发输入，不写游戏规则。
export function setup(p,{PLAN,PICK,G,E,way,h,pause}){
  const above=way==='alt'||way==='keepOver',keep=way!=='alt'&&way!=='sealUnder';
  const preferred=keep?'keep':'seal';
  PLAN[2]=(e,s)=>{
    const x=s.x,H=s.alt,h=s.heat,B=s.route.slabs;
    if(way==='radio'&&x>3920)return true;
    if(way==='late'&&x>390&&x<743)return e.scrapes>0;
    if(way==='ground'&&x>390&&x<700)return false;
    if(x>B[2].b)return false;
    const d=x<B[0].b?0:x<B[1].b?1:2,b=B[d];
    // 只在飘带或烟已经转向之后计入这阵风。十几秒外的风口不知道方向。
    const wind=e.ahead(e.sight), q=s.route.winds.find(v=>x>v.a-e.sight&&x<v.b);
    const speed=Math.max(1,s.speed*s.haste);
    const check=Math.min(9,Math.max(2.8,(b.a-x)/speed));
    const cut=q&&wind?Math.sign(wind)*Math.min(check,Math.max(0,(q.b-x)/speed))*5:0;
    const floor=Math.max(s.ground(x),s.ground(x+speed*check),s.ground(x+speed*check*.5));
    const target=d===1&&above?(x<1490?233:b.hi+49):
      d===2?(x<3150?196:x<3780?227:193):d===1?173:185;
    const windSafe=wind<0?Math.max(target,floor+check*s.sinking-cut+18):target;
    const lastRamp=x>3700&&x<3950;
    const delta=(lastRamp?Math.max(windSafe,224):windSafe)-H;
    if(d===1&&above&&x>b.a-80&&H<b.hi+18&&h<.84)return true;
    if((d===0||d===2||!above)&&b.a-x<162&&H>b.lo-29)return false;
    if(s.up){
      if(h>.90||h>.73&&s.clear>32)return false;
      if(s.since<2.2)return null;
      if(d===1&&!above&&H>204&&b.a-x<390)return false;
      return delta<Math.max(0,s.vs)*.45||wind>0&&delta<13?false:null;
    }
    const low=H-check*s.sinking+cut-floor;
    if(s.clear<23&&h<.64)return true;
    if(low<18&&h<.52&&s.since>1.22)return true;
    if(h>.39||s.since<.68)return null;
    if(delta>24||wind<0&&delta>18||lastRamp&&delta>10||d===1&&above&&x>1460&&delta>15)return true;
    return null;
  };
  PICK[2]=S=>S.find(q=>q.t.task===preferred)||S.find(q=>q.t===G().cur)||S.find(q=>q.top)||S[0];
  const story=p.story.bind(p);let ignited=false;
  p.story=async()=>{
    if(way==='keys'&&!h.calling&&!E()?.film)return pause();
    if(E()?.choosing&&!p.look.t){
      // 两张牌亮起半秒后才有圈。等到能点中所选工位，不抢着点第一张牌。
      if(!(p.look.d.spots||[]).some(q=>q.t.task===preferred))return pause();
    }
    if(way==='wrong'&&!ignited&&!p.look.t){
      const oily=()=>p.look.d.spots?.find(q=>q.t.task==='exhaust'&&!q.t.st&&p.clear(q));
      if(oily()&&h.host.ready()){
        await p.tool(2);await p.sec(.36);
        const q=oily();if(q){
          await p.tap(q.x,q.y);await p.sec(.64);
          if(p.look.t===q.t){
            p.thumb.down(h.W*.77,h.H*.54);await p.sec(.52);p.thumb.up();await p.sec(.44);
            ignited=true;
          }
        }
        return true;
      }
    }
    if(await story())return true;
    if(E()?.film||h.calling)return false;
    if(!p.look.t&&G().scan&&h.tool!==4){await p.sec(.47*p.slow);await p.tool(4);await p.sec(.5);return true;}
    return false;
  };
}

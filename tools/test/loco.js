// 机车四场通用。普通手势、看灯换档、接件、探测和吸雾都沿用 Player。
// 在已进入的 loco.html?phone&episode=2#full-0 页面：
//   const { Player } = await import('/tools/test/play.js');
//   const { driveLoco } = await import('/tools/test/loco.js');
//   const p = driveLoco(new Player(window, {side:1, slow:1}), {think:1.2});
//   try { console.log(await p.game(365)); } finally { p.free(true); }
// 半速用 slow:2, think:3。反例用 policy:'power'（一直蓄汽）或 'release'（一直放汽）。
// 切换仍由 Player.flip 点击石叔。这里只读玩家能看到的牌、探针窗和按钮，不写机车状态。
export function driveLoco(p,{think=0,policy='watch'}={}){
  if(!Number.isFinite(think)||think<0)throw new RangeError('思考时间应为非负秒数');
  if(!['watch','power','release'].includes(policy))throw new RangeError('未知的机车换档策略');
  if(p.raceCrew)throw new Error('机车请使用普通 Player，关闭赛车专用的 raceCrew');
  const h=p.hud;
  if(think){
    const thought=new WeakSet(),fix=p.fix.bind(p),hunt=p.hunt.bind(p);
    async function decide(t){
      if(!t||t.aid||thought.has(t))return;
      thought.add(t);
      await p.sec(think*(.85+.30*Math.random()));
    }
    p.fix=async q=>{
      if(!p.look.t)await decide(q?.t);
      return h.on&&fix(q);
    };
    p.hunt=async()=>{
      await decide(p.look.d.cards?.find(c=>c.t?.blind)?.t);
      if(h.on)return hunt();
    };
  }
  if(policy==='watch')return p;
  // 固定档位只替换行车判断。开场教学、来电和必要的单次应答与普通玩家相同。
  const story=p.story.bind(p),release=policy==='release';
  p.story=async()=>{
    if(h.les||h.calling||h.one)return story();
    const d=p.look.d;
    if(d.hunt){await p.hunt();return true;}
    const switchable=()=>h.host.live()&&!h.stuck&&!h.palBusy&&!!p.look.d.act&&!!h.held!==release;
    if(switchable()){
      await p.sec(.45);
      if(switchable())await p.flip();
      return true;
    }
    const fog=d.fog,at=fog?.at.find(pt=>pt.v>.6);
    if(at&&!p.look.t&&h.host.ready()&&!p.spot()){await p.wipe(fog,at);return true;}
    return false;
  };
  return p;
}

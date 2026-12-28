import * as e1 from './ep1.js';
import * as e2 from './ep2.js';
import * as e3 from './ep3.js';
import * as e4 from './ep4.js';
const stages=[null,e1,e2,e3,e4];
// 比赛没有预定的终局。赛道事故与次生损伤由 incidents.js 给出，比赛中的决定留给玩家。
import { S as A } from './audio.js';
import { raceSfx } from './race-sfx.js';
import { G } from './game.js';
import { sm } from '../kit.js';
import { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Knock, Nut, Valve, Refill, Guard, Lube, Rap, Loose } from './faults.js';
import { BK } from './space.js';
import { XR } from './tools.js';
import { Consequences, GRAVEL } from './incidents.js';
import { Governor } from './governor.js';
import { gaugeCard, tapeCard, nameCard, paperCard } from './evidence.js';
import { Oil, Timing } from './special.js';

const TYPES = { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Refill, Oil, Governor, Guard, Lube, Rap, Knock, Loose };
const OPEN=[
  [{who:'partner',text:'爸，当年的仇，我来报！',mood:'alert',img:()=>nameCard(false)},
   {who:'mate',text:'第三缸不响！发车前还有谁碰过这根线？',mood:'alert'}],
  [{who:'partner',text:'爸，那年你没开错。这个弯我替你过！',mood:'alert',img:()=>gaugeCard('left')},
   {who:'mate',text:'看这段旧录像。右弯没事，一进左弯，油压就掉到底了。',img:()=>gaugeCard('right')}],
  [{who:'partner',text:'想让我退赛？我就在赛道上修！',mood:'alert',img:()=>tapeCard()},
   {name:'爸爸',face:'assets/crew/radio.svg',text:'看右边，爸开了辆维修车来。挂上我就能拆缸盖。',on:()=>{G.sim.tease=true;}}],
  [{who:'partner',text:'爸，看好了！我去把冠军抢回来！',mood:'alert',img:()=>nameCard(false)},
   {name:'爸爸',face:'assets/crew/radio.svg',text:'两辆都是当年的原车。赢了，他们就得当众验车。',img:()=>paperCard()}]
];

export function grid() {
  G.event={};G.onRoad=stages[G.raceId];
  G.pending = []; G.cleanCheck=0; G.arcCue=false; G.tensionCue=false;
  G.guarded=false; G.damage = new Consequences(G.raceId); G.coolingWarned = false;
  G.grid = 2.55;
  G.gridLight = 0;
  G.raceLog = []; G.oilCheck = 0; G.dryWarned = false; G.holdingOil = false;
  G.service = ''; G.rapSaid = false; G.lockOff = 0; G.ripe = 0; G.foundAt = 0; G.earlyKnock = false; G.fly?.end(); G.fly = null; G.later = 0; G.ignition = 0;
  G.oilTick = 0; G.mile = 1; G.bends = 0; G.inb = false;
  G.cue = ''; G.cueUntil = 0; G.outOfBend=-9; G.cleanExit=-9;
  G.unlit = false; G.hush = false; G.shy = false;
  // 第一场的断线在灯亮之前就看得见。重来时跳过对白，断口仍在。
  let near=null;
  if (G.raceId===1) {
    near=G.add(new Lead(0,1,'cut'));
    near.raceEntry={at:0,fault:'Lead',reason:'三缸的线让人剪了'};G.raceLog.push(near.raceEntry);
  }
  G.onRoad.setup?.(G);
  const key = 'evac.race.grid.' + G.raceId;
  if (!G.ui.told[key]) {
    G.hud.call(OPEN[G.raceId-1].map(l=>typeof l.img==='function'?{...l,img:l.img()}:l).map((l,i)=>i===1&&near?{...l,on:()=>G.aim(near)}:l), () => {
      G.sim.tease=false;
      if (G.state !== 'play') return;
      G.ui.tell(key); if(near)G.go('all',.6);
    });
  }
}
export function launch(dt) {
  if (!(G.grid > 0)) return false;
  G.grid = Math.max(0, G.grid - dt);
  const n = G.grid ? 1 + Math.floor((2.55 - G.grid) / .85) : 4;
  if (G.gridLight !== n) {
    G.gridLight = n;
    raceSfx(A, n === 4 ? 'go' : 'grid');
    if (n === 4) { G.hud.buzz(30); G.flash = .19; }
  }
  return true;
}

const nameOf = f => f.constructor.name;
function create(type, arg, how) {
  const custom=G.onRoad?.make?.(G,type,arg,how);if(custom)return custom;
  if (type === 'Lead') return new Lead(arg >= 4 ? 1 : 0, arg % 4, how?.omen ? 'nick' : how);
  return new TYPES[type](arg);
}
// 隐患拖到了头：真坏。护网不会坏，只是没派上用场。
function ripen() {
  for(const f of G.open_()) if(f.due && G.sim.distance>=f.due.at) {
    const {label,say}=f.due, was=f.sound; f.due=null;
    if(nameOf(f)==='Guard'||nameOf(f)==='Lube'){ f.clear(); f.gone(); f.done=f.dead=true; if(G.cur===f)G.go('all',.3); continue; }
    f.label=label; if(!was)continue; G.ripe=(G.ripe||0)+1;
    if(nameOf(f)==='Lead')G.body.n[f.key].userData.burn=.5;
    A.burst();G.shake=5;G.plan=null;if(say)G.yell(say,'alert');
  }
}
export function dispatch(dt) {
  const s = G.sim;
  ripen();
  G.onRoad?.step?.(G,dt);
  if (s.ev==='grit' && !G.pending.some(p=>p.type==='Mud')) G.pending.push({type:'Mud',reason:'碎胶把水箱塞住了！换条线，吸掉它。'});
  if (G.later>0 && (G.later-=dt)<=0) { G.found=null; G.go('all',.5); }
  if (s.stopped) {
    // 赛道碎屑撞不到检修舱内的发动机，越过的位置不能在出站后补发。
    G.damage.due(s, G.e, dt);
    const tired=s.reserve<=0?2:s.reserve<=5?1:0;
    if (tired>G.tired && !G.ignition) G.yell(tired===2?'拖车没劲了，越拖越慢！':G.lid?'拖车快没劲了，合盖就走！':'拖车快没劲了，修完快走！');
    G.tired=tired; return;
  }
  for (const [type, reason, arg, how] of G.damage.due(s, G.e, dt)) {
    if (how?.spare && G.open_().length) continue;
    if (!G.pending.some(p => p.type === type) && (how || !G.open_().some(f => nameOf(f) === type && !f.sound)))
      G.pending.push({type, reason, arg, how});
  }
  if (s.arc>.55 && !G.arcCue && G.sayT>1.8) {
    G.arcCue=true;G.yell('火花在窜！快拔断线，减速也能压住。');
  }
  if (s.strain>.68 && !G.tensionCue && G.sayT>1.8) {
    G.tensionCue=true;G.yell('皮带在抖，减速让它松下来！');
  }
  if (G.raceId===3 && !s.valve && s.quiet<=0 && s.t>3.2 && !G.open_().some(f=>nameOf(f)==='Rap')) {
    G.add(new Rap());
    if(!G.rapSaid){G.rapSaid=true;G.yell('缸里敲起来了！先冻住，或者拿探针找弯气门。','alert');}
  }
  if (G.hud.calling || !G.pending.length || s.still > 0) return;
  const open = G.open_().filter(f=>!f.sound && !['Knock','Rap'].includes(nameOf(f)));
  const full = open.length >= (G.hard ? 3 : 2);
  for (const [i, p] of G.pending.entries()) {
    // 水箱是第一场的胜负手。前面的活没干完，它照样会裂。
    if(full && !(G.raceId===1&&p.type==='Core') && !(G.raceId===4&&
        (p.type==='Governor'||p.type==='Loose')&&open.length<4))continue;
    if (!p.how && open.some(x=>x.constructor.name===p.type)) continue;
    if (p.type==='Governor' && (G.e.stuck || G.scan || open.some(x=>x.constructor.name==='Grease')))continue;
    const nearOil=G.raceId===2?[]:['Duct','Belt','Clamp','Header'];
    if ((p.type==='Oil' && open.some(x=>nearOil.includes(nameOf(x)))) ||
        (nearOil.includes(p.type) && open.some(x=>x instanceof Oil))) continue;
    let f;
    if (p.type==='Arc') {
      const lead=open.find(x=>x instanceof Lead);
      const options=[5,1,7,3,4,0,6,2].filter(k=>!lead||lead.cyl()!==k).map(k=>create('Lead',k));
      f=options.find(x=>G.apart(x)>=56);
      if(!f)continue;
    }else f = create(p.type,p.arg,p.how);
    if (f.blind && G.scan || !f.blind && G.apart(f) < 56) continue;
    if (p.how?.omen && s.distance<p.how.at) {
      // 隐患：看得见，还没坏。先动手就省了后面那一下。
      const real=f.label;
      f.due={at:p.how.at,label:real,say:p.reason}; f.at0=p.how.at; f.label=p.how.omen.label;
      Object.defineProperty(f,'sound',{get(){return !!this.due && !this.st;}});
    }
    G.pending.splice(i, 1);
    G.count[p.type] = (G.count[p.type] || 0) + 1;
    if(p.type==='Arc')f.arc=true;
    if (f.cyl && !f.sound) {
      G.cleanCheck=0;
      if(G.cue==='八个缸都点着了')G.cueUntil=0;
    }
    G.add(f);G.onRoad?.spawn?.(G,f,p);
    const entry={at:Math.round(s.distance), fault:p.type, reason:p.reason};
    G.raceLog.push(entry);
    f.raceEntry=entry;
    if(f.sound){A.click(.6);if(p.how.omen.say&&!G.cur)G.yell(p.how.omen.say);break;}
    A.burst(); G.shake = 5;
    // 镜头带到水箱。手上正忙就不抢镜头。
    if(p.type==='Core' && G.raceId===1 && !open.length && !G.cur && !G.hud.grip.touch)G.aim(f);
    if (f.blind && !G.hard) G.hud.flash(XR, 'ask');
    if(p.type==='Arc'&&G.cur) G.yell('糟了，另一排也哑了一缸！','alert');
    else G.yell(p.reason,'alert');
    break;
  }
}

export function raceFeedback(previous, dt) {
  const s = G.sim;
  G.mile = Math.min(s.lap + 1, s.race.laps);
  if (G.inb && s.next>=0 && s.slow && !s.stopped) G.outOfBend=s.t;
  if (G.cleanCheck && G.cleanCheck<=s.t) {
    G.cleanCheck=0;
    if(!G.open_().some(f=>f.cyl&&!f.sound) && !G.pending.some(p=>p.type==='Arc'||p.type==='Lead') &&
       !s.stopped && !G.hud.pops.length && G.cueUntil<s.t) {
      G.cue='八个缸都点着了'; G.cueUntil=s.t+1.25;
    }
  }
  if (s.oilRisk && !G.dryWarned && !G.e.oilLeak && G.sayT>1.8 && !G.cur) {
    G.say('机油不够了，左弯前减速！','alert'); G.dryWarned=true;
  }
  if (G.holdingOil && !s.oilRisk && s.still>0) G.say('机油补够了！','joy');
  G.holdingOil=s.oilRisk;
  if (G.oilCheck && s.distance>G.oilCheck && s.left>.6 && s.oil>.85) {
    G.oilCheck=0;
    if (!G.hud.calling && !s.stopped && !G.cur) G.yell('好，这次油压没掉！','joy');
  }
  // 只在真的进入保护时响一次，新一处故障重新累计。
  if (s.coolingLoad < .5) G.coolingWarned = false;
  if (s.coolingLoad >= 1 && !G.coolingWarned) {
    G.coolingWarned = true;
    G.yell(s.hotPart === '排气管' ? '排气管一直漏火，拧紧螺栓！' : s.hotPart === '皮带' ? '水泵停太久了，换皮带恢复动力！' : '风扇卡死了！先冻硬，再敲碎。','panic');
  }
  if (previous.gear !== s.gear && !s.stopped && !s.cut)
    raceSfx(A, s.gear > previous.gear ? 'upshift' : 'downshift');
  if ((G.oilTick -= dt) <= 0 && s.oil < .43 && !s.stopped) {
    raceSfx(A, 'oil'); G.oilTick = 1.8;
  }
  if (s.lap > previous.lap && G.mile === s.race.laps) {
    G.cue = '最后一圈'; G.cueUntil = s.t + 1.5; A.alarm();
    if(G.sayT>1.8 && !s.sprint && !G.cur && !G.scan)G.yell(s.d<0?'还有一圈，追得上！':s.d<48?'最后一圈，守住！':'还剩一圈，别再让水温蹿上来！');
  }
  if (!previous.rollerSet && s.rollerSet && !G.e.belt && !G.damage.once.has('strain')) {
    G.cue='张紧轮归位';G.cueUntil=s.t+1.4;G.hud.buzz(12);
  }
  if (!previous.sprint && s.sprint) {
    if(!G.cur && !G.scan && G.sayT>1.4)G.yell(s.d>=0?'十七号在提速，听见了吗？':'十七号提速了！我得找机会超他。','panic');
    G.cue='十七号提速'; G.cueUntil=s.t+1.65;
  }
  if (previous.side && previous.side !== s.leadSide) {
    const pass = s.leadSide > 0;
    if (!s.stopped || !G.cur?.beat && !G.scan) raceSfx(A, pass ? 'pass' : 'passed');
    G.cue = pass ? '反超' : '渡鸦领先'; G.cueUntil = s.t + 1.25;
    G.hud.buzz(pass ? [12, 50, 18] : [20]);
  }
  if (s.stopped && !previous.stopped) {
    G.hud.once(); G.hud.hold(false); G.go('all', .5); G.shake = 5;
    raceSfx(A, 'pit');
  }
  if (G.ignition > 0) G.ignition = Math.max(0, G.ignition - dt);
}

// 跑过终点就结算，不等路上的坏处全部修完。
export function* mission(){
  yield* stages[G.raceId].run(G.sim);
}

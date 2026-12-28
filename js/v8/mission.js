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

const PHOTO = 'assets/v8/photo.webp';
const TYPES = { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Refill, Oil, Governor, Guard, Lube, Rap, Knock, Loose };
const OPEN = [
  [{ who:'mate', text:'你爸的旧车检单，压在钥匙底下。上面写着八号车违规。', mood:'calm', img:PHOTO },
   { who:'mate', text:'等等，第三缸不亮。线口切得真齐，还有一线紫漆。', mood:'alert' },
   { who:'partner', text:'爸，这根线让人剪了。', mood:'alert' }],
  [{ who:'mate', text:'右弯，油压晃了一下，没事。', mood:'calm', img:()=>gaugeCard('right') },
   { who:'mate', text:'左弯，油压砸到底了！单子上油泵写的却是合格。', mood:'alert', img:()=>gaugeCard('left') },
   { who:'partner', text:'爸，你那年就是在这个弯出去的？', mood:'alert', img:()=>gaugeCard('left') }],
  [{ who:'mate', text:'渡鸦把咱们的维修区贴了封条！', mood:'alert', img:()=>tapeCard() },
   { who:'mate', text:'小野，往右看。我跟你一块儿跑！', mood:'calm', on:()=>{G.sim.tease=true;} },
   { who:'partner', text:'缸里一直在敲，准是有根气门弯了。先撑住！', mood:'alert', on:()=>{G.sim.tease=false;} }],
  [{ who:'mate', text:'快看大屏！他们把你爸的名字划掉了。', mood:'alert', img:()=>nameCard(false) },
   { who:'mate', text:'封签和车检单都夹在车窗边了。上面是同一个 K。', mood:'calm', img:()=>paperCard() },
   { who:'partner', text:'话筒只给第一名。够了。', mood:'alert' }],
];

export function grid() {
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
  const key = 'race4Grid' + G.raceId;
  if (!G.hard && !G.ui.told[key]) {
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
    if (full && !(G.raceId===1 && p.type==='Core')) continue;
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
    G.add(f);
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
    G.say(G.doses?'油不够了！左弯前减速，或用加号补油。':'没针了，左弯前记得减速。','alert'); G.dryWarned=true;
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

const drop = f => { if (!f || f.done) return; if (G.cur === f) G.free(); f.off2 = true; f.clear?.(); f.gone?.(); f.done = f.dead = true; };
const named = n => G.open_().find(f => nameOf(f) === n);
// 前两圈各有一次机会。约不约、修几样，都由玩家定。
function* pitStop(s) {
  while (s.lap < 2 && !(s.valve && s.chain)) {
    yield () => s.zone || s.lap >= 2;
    if (s.lap >= 2) break;
    const lap = s.lap;
    G.hud.flashHook = 1; A.click(1);
    G.yell(s.valve ? '链条送到了！要不要再挂一回拖车？' : s.chainHere ? '链条也到了，这回能一起换。点拖钩，再减速！' :
      '拖车在右边！点拖钩约它，再减速。链条还没到。');
    yield () => s.stopped || s.lap > lap;
    if (!s.stopped) {
      if (!G.cur) G.yell(lap ? s.valve ? '链条没换，张紧臂得你盯着。' : '没有拖车了，这圈只能带伤硬撑。' : '那就下圈再说，到时候链条也到了。');
      continue;
    }
    yield* service(s);
  }
}
function* service(s) {
  G.hush = true; let quit = false;
  // 盖子没松之前随时能走
  const leave = () => G.hud.once('点火走', () => { quit = true; raceSfx(A, 'ignite'); });
  G.tired = 0; G.service = '挂上了'; leave(); drop(named('Rap'));
  if (!s.valve) {
    const kn = named('Knock');
    if (kn) {
      G.service = '查缸'; G.yell('挂上了！先拿探针找那根歪气门。');
      if (!G.hard) G.hud.flash(XR, 'ask');
      yield () => kn.done || quit;
      if (!quit) { yield .3; G.go('all', .4); G.found = null; }
    } else G.yell('挂上了！弯气门找到了，直接拆盖。');
    for (const n of ['Lead', 'Grease']) while (!quit && named(n)) { G.say('盖子上的活先收拾完，再拆盖。'); yield () => !named(n) || quit; }
    if (!quit) {
      G.service = '拆盖'; const nuts = [G.add(new Nut(0)), G.add(new Nut(1))];
      yield () => quit || nuts.some(f => f.p > .04 || f.done);
      if (quit) nuts.forEach(drop);
      else {
        G.hud.once(); G.hud.oneT = -1; G.lid = true;
        yield () => nuts.every(f => f.done);
        yield .1; G.tween(G.m, 'open', 1, .35); G.headOpen = true; A.creak();
        yield .3; G.service = '取气门'; const v = G.add(new Valve()); G.go('head', .45);
        yield .3; G.say('沿线切开，再夹出断杆。'); yield () => v.done && !G.rv;
        G.calm = true;
        const p = G.body.p, seat = G.body.seat(), pin = BK(0, .1, 1.1, 1.3);
        let w = 0; yield d => { w += d / .22; p.fresh = w >= 1 ? 'in' : seat.clone().addScaledVector(pin, 1 - sm(0, .9, w)); return w >= 1; };
        A.seat(); yield .12;
        G.headOpen = false; G.tween(G.m, 'open', 0, .26); G.go('all', .6); A.creak(); yield .2;
        p.miss = false; p.fresh = null;
        for (const i of [0, 1]) { G.tween(G.m, 'nut' + i, 0, .16); G.spin -= 2; }
        A.clink(); yield .2; G.calm = false; G.tween(G.m, 'lever', 0, .2);
        s.valve = true; G.lid = false;
      }
    }
  }
  if (!quit && s.valve && !s.chain && s.chainHere) {
    G.service = '校正时'; const timing = G.add(new Timing(G.hard ? -4 : 3)); leave();
    G.say('新链条装上了。对准记号敲紧，也能现在就走。');
    yield () => timing.done || quit;
    if (timing.done) s.chain = true; else drop(timing);
  }
  if (!quit) {
    G.service = '点火'; let key = false;
    G.hud.once('点火', () => { key = true; raceSfx(A, 'ignite'); });
    G.yell(s.chain ? '两样都换好了，点火！' : '气门换好了，点火脱钩！'); yield () => key;
  }
  G.ignition = 1.4; G.service = '启动'; yield .5;
  G.service = ''; G.hush = false; s.restart(); G.shake = 14; G.flash = .28;
  G.yell(!s.valve ? '先走了！气门还弯着，悠着点。' : !s.chain ? '走！链条还是旧的，张紧臂一抖就减速。' : s.d < 0 ? '八缸齐了，追上十七号！' : '脱钩了，甩开他！', 'joy');
}

export function* mission() {
  const s = G.sim;
  if (G.raceId === 1) {
    // 落后时看得见前车扬起碎石，领先时是自己压上破路肩。
    yield () => s.distance>1500;
    if(!G.cur && !G.hud.grip.t)G.yell(s.d<0?'十七号扬起一片碎石，护着点水箱！':'前面路肩碎了，水箱要挨石子！');
    yield () => s.distance>GRAVEL.a;
    if(!G.cur && !G.hud.grip.t)G.yell('又到那段碎石了。减速过去，别卷进风扇！');
    yield () => s.lap===1 && s.s>2380;
    if(!G.cur && !G.hud.grip.t)G.yell(s.d<0?'最后一弯，出弯就追上他！':'最后一弯，出弯咱们冲过去！');
  }
  if (G.raceId === 2) {
    const oil=()=>G.faults.find(f=>nameOf(f)==='Oil');
    yield () => s.corner.left && s.phase==='approach';
    if(oil()?.blind)G.yell('左弯来了，盯着油底壳！快进看得清，慢进少磨轴承。');
    yield () => !oil()?.blind;
    yield () => !oil() || oil().done || s.distance>s.total-560;
    if(!oil() || oil().done)G.yell('挡片拧死了。左弯不用让，踩到底过去！','joy');
    yield () => s.lap===2 && s.s>2380;
    if(!G.cur && !G.hud.grip.t)G.yell(s.d<0?'最后一弯，出弯就追上他！':'最后一弯，出弯咱们冲过去！');
  }
  if (s.race.pit) yield* pitStop(s);
  if (G.raceId === 4) {
    const quiet = () => !G.cur && !G.hud.grip.t && !G.hud.calling;
    for (const lap of [1, 4]) {
      yield () => s.smoking || Math.floor(s.other / s.road.lap) > lap;
      if (s.smoking && Math.abs(s.d) < 90 && quiet()) G.yell(s.d < 0 ? '十七号胎冒烟了！水温不高就换线，切内线！' : '十七号胎冒烟了！水温不高就换线，甩开他！', 'alert');
      yield () => !s.smoking;
      if (lap === 1) {
        yield () => G.lockOff || s.lap >= 4;
        if (!G.lockOff && G.open_().some(f => nameOf(f) === 'Governor')) G.yell('锁还没拆完，最后一圈还来得及！');
      }
    }
  }
  // 不等待修完。只由冲线、损毁裁定，剩余故障跟着车过线。
}

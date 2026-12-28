// 比赛没有预定的终局。赛道事故与次生损伤由 incidents.js 给出，比赛中的决定留给玩家。
import { S as A } from './audio.js';
import { raceSfx } from './race-sfx.js';
import { G } from './game.js';
import { sm } from '../kit.js';
import { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Knock, Nut, Valve, Refill } from './faults.js';
import { BK } from './space.js';
import { XR } from './tools.js';
import { Consequences } from './incidents.js';
import { Governor } from './governor.js';
import { Oil, Timing } from './special.js';

const PHOTO = 'assets/v8/photo.webp';
const TYPES = { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Refill, Oil, Governor };
const OPEN = [
  ['三年前，渡鸦说八号车动过手脚。你爸从那天起就没再上过赛道。','今天我开他的车。听见哪缸哑了，帮我拔掉断线！'],
  ['小野，水管漏了！先别挂六挡。','好，先用五挡。水箱一喷水，你就点减速，趁水停了焊。'],
  ['车检单上写着，油泵一点毛病都没有。','可我一拐左弯，油压就往下掉。照照发动机底下！'],
  ['渡鸦把维修站封了。我开车来拖你，边走边修！','那我把发动机关了。盯着十七号，他可不会等咱们。'],
  ['渡鸦的人来收封签了。我把你爸的车检单藏好了。','替我守住那张纸。这五圈跑赢了，镜头就是咱们的。'],
];

export function grid() {
  G.pending = []; G.cleanCheck=0; G.arcCue=false; G.tensionCue=false;
  G.damage = new Consequences(G.raceId); G.coolingWarned = false;
  G.grid = 2.55;
  G.gridLight = 0;
  G.raceLog = []; G.oilCheck = 0; G.dryWarned = false; G.holdingOil = false;
  G.service = ''; G.pitChoice = false; G.ignition = 0;
  G.oilTick = 0; G.mile = 1; G.bends = 0; G.inb = false;
  G.cue = ''; G.cueUntil = 0; G.outOfBend=-9; G.cleanExit=-9;
  G.hazard=''; G.lastBleed=0; G.unlit = false; G.hush = false; G.shy = false;
  const key = 'ravenGrid' + G.raceId;
  if (!G.hard && !G.ui.told[key]) {
    const lines = OPEN[G.raceId - 1];
    G.hud.call([{ who: 'mate', text: lines[0], mood: 'calm', img: G.raceId===1?PHOTO:null },
      { who: 'partner', text: lines[1], mood: 'alert' }], () => {
        if (G.state === 'play') G.ui.tell(key);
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
function create(type, arg) {
  if (type === 'Lead') return new Lead(arg >= 4 ? 1 : 0, arg % 4);
  return new TYPES[type](arg);
}
export function dispatch(dt) {
  const s = G.sim;
  if (s.stopped) {
    // 赛道碎屑撞不到检修舱内的发动机，越过的位置不能在出站后补发。
    G.damage.due(s, G.e, dt); return;
  }
  for (const [type, reason, arg] of G.damage.due(s, G.e, dt)) {
    if (!G.pending.some(p => p.type === type) && !G.open_().some(f => nameOf(f) === type))
      G.pending.push({type, reason, arg});
  }
  if (s.arc>.55 && !G.arcCue && G.sayT>1.8) {
    G.arcCue=true;G.yell('火花在窜！减速也能压住。');
  }
  if (s.strain>.68 && !G.tensionCue && G.sayT>1.8) {
    G.tensionCue=true;G.yell('皮带在抖，减速让它松下来！');
  }
  if (G.hud.les || G.hud.calling || !G.pending.length || s.still > 0) return;
  const open = G.open_();
  if (open.length >= (G.hard ? 3 : 2)) return;
  for (const [i, p] of G.pending.entries()) {
    if (open.some(x=>x.constructor.name===p.type)) continue;
    if (p.type==='Governor' && (G.e.stuck || G.scan || open.some(x=>x.constructor.name==='Grease')))continue;
    const nearOil=['Duct','Belt','Clamp','Header'];
    if ((p.type==='Oil' && open.some(x=>nearOil.includes(nameOf(x)))) ||
        (nearOil.includes(p.type) && open.some(x=>x instanceof Oil))) continue;
    let f;
    if (p.type==='Arc') {
      const lead=open.find(x=>x instanceof Lead);
      const options=[5,1,7,3,4,0,6,2].filter(k=>!lead||lead.cyl()!==k).map(k=>create('Lead',k));
      f=options.find(x=>G.apart(x)>=56);
      if(!f)continue;
    }else f = create(p.type,p.arg);
    if (f.blind && G.scan || !f.blind && G.apart(f) < 56) continue;
    G.pending.splice(i, 1);
    G.count[p.type] = (G.count[p.type] || 0) + 1;
    if(p.type==='Arc')f.arc=true;
    if (f.cyl) {
      G.cleanCheck=0;
      if(G.cue==='八缸齐鸣')G.cueUntil=0;
    }
    G.add(f);
    const entry={at:Math.round(s.distance), fault:p.type, reason:p.reason};
    G.raceLog.push(entry);
    f.raceEntry=entry;
    A.burst(); G.shake = 5;
    if (f.blind && !G.hard) G.hud.flash(XR, 'ask');
    if (G.raceId === 1 && p.type === 'Lead' && !G.hard && !G.ui.told.wire) {
      G.ui.tell('wire'); G.say('先把断线拔了，火花会窜到旁边！', 'alert');
    } else if(p.type==='Arc'&&G.cur) G.yell('糟了，另一排也哑了一缸！','alert');
    else if(p.type==='Header' && G.raceId===2){
      const oil=G.open_().find(f=>f instanceof Grease && !f.st);
      G.yell(oil?(oil.fire?'先灭火，别让它烧到油管！':'缸盖上有油，先别点火！'):'还有股焦味！排气管也漏火了。');
    }
    else if(p.type==='Refill' && s.starved)G.yell('水泵快抽空了，快把冷却液补上！','panic');
    else G.yell(p.reason,'alert');
    break;
  }
}

export function raceFeedback(previous, dt) {
  const s = G.sim;
  G.mile = Math.min(s.lap + 1, s.race.laps);
  const hazard=s.venting?'pump':s.wetTurn?'wet':'';
  if(hazard!==G.hazard) {
    G.hazard=hazard;
    if(hazard==='pump'){
      A.alarm(); G.hud.buzz([9,30,9]);
      if(!G.cur)G.yell(s.slow?'就这么开，等气泡排光。':'水泵里有气！减速，让气排出去。');
    }
    if(hazard==='wet'){
      G.hud.buzz(13);
      if(!G.cur)G.yell(s.slow?'就这样稳住，路面有水。':'前面一滩水！别踩着油门过弯。');
    }
  }
  if(s.t-s.bledAt<dt+.001 && !s.venting && G.lastBleed!==s.bled){
    G.lastBleed=s.bled;A.seat();G.hud.buzz(18);
    if(G.hud.sayT>0 && /水泵里|低转能把/.test(G.hud.e.say.textContent))G.hud.sayT=0;
  }
  if (G.inb && s.next>=0 && s.slow && !s.stopped) G.outOfBend=s.t;
  if (G.cleanCheck && G.cleanCheck<=s.t) {
    G.cleanCheck=0;
    if(!G.open_().some(f=>f.cyl) && !G.pending.some(p=>p.type==='Arc'||p.type==='Lead') &&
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

function* pitStop(s) {
  yield () => s.canCall;
  G.pitChoice = true;
  G.hud.once('进站', () => { s.enter(); G.pitChoice = false; G.yell('跟紧维修车，咱们边走边修！'); });
  G.yell('现在进站会丢车速。要再撑一圈吗？');
  yield () => !s.canCall;
  if (G.pitChoice) {
    G.hud.once(); G.hud.oneT=-1; // 预约超时后，恢复的减速键第一下就要生效。
    G.pitChoice = false; G.yell('好，再撑一圈。下圈得接上了！');
  }
  yield () => s.stopped;
  G.service = '清点'; G.hush = true;
  if (G.open_().length) { G.say('先处理外面的故障，再拆盖。'); yield () => !G.open_().length; }
  G.service = '查缸'; yield .65;
  const kn = G.add(new Knock()); G.yell('车熄火了。找那根歪掉的气门！');
  if (!G.hard) G.hud.flash(XR, 'ask');
  yield () => kn.done;
  yield .85; G.go('all', .60); G.found = null;
  G.service = '拆盖'; const nuts = [G.add(new Nut(0)), G.add(new Nut(1))];
  G.yell('盖子两头各一颗，逆时针拧！'); yield () => nuts.every(f => f.done);
  yield .35; G.tween(G.m, 'open', 1, .7); G.headOpen = true; A.creak();
  yield .65; G.service = '取气门'; const v = G.add(new Valve()); G.go('head', .8);
  yield .6; G.say('沿线切开，再夹出断杆。'); yield () => v.done && !G.rv;
  G.calm = true;
  const p = G.body.p, seat = G.body.seat(), pin = BK(0, .1, 1.1, 1.3);
  let w = 0; yield d => { w += d / .30; p.fresh = w >= 1 ? 'in' : seat.clone().addScaledVector(pin, 1 - sm(0, .9, w)); return w >= 1; };
  A.seat(); yield .12;
  G.headOpen = false; G.tween(G.m, 'open', 0, .26); G.go('all', .8); A.creak(); yield .28;
  p.miss = false; p.fresh = null;
  for (const i of [0, 1]) { G.tween(G.m, 'nut' + i, 0, .16); G.spin -= 2; }
  A.clink(); yield .2; G.calm = false; G.tween(G.m, 'lever', 0, .2);
  G.service = '校正时'; const timing = G.add(new Timing(G.hard ? -4 : 3));
  G.say('两个记号对上，我才能重新点火。'); yield () => timing.done;
  G.service = '点火'; let key = false;
  G.hud.once('点火', () => { key = true; G.ignition = 2.2; raceSfx(A, 'ignite'); });
  G.yell('好了，点火！'); yield () => key;
  G.service = '启动'; yield 1.15;
  G.service = ''; G.hush = false; s.restart(); G.shake = 14; G.flash = .28;
  G.yell(s.d < 0 ? '八缸齐了，追上十七号！' : '脱钩了，趁直道甩开他！', 'joy');
}

export function* mission() {
  const s = G.sim;
  if (G.raceId === 1 && !G.hard && !G.ui.told.shift) {
    yield () => s.next < 0 && !G.cur && !G.hud.grip.t;
    const t = s.T;
    G.hud.lesson({ text: '赛道亮黄，点「减速」降温', done: () => s.T <= Math.max(.26,t-.12) && s.next>-.65, after: '直道到了！点「加速」追回距离' });
    yield () => !G.hud.les; G.ui.tell('shift');
  }
  if (s.race.pit) yield* pitStop(s);
  // 不等待修完。只由冲线、损毁裁定，剩余故障跟着车过线。
}

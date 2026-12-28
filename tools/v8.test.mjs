import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, LAP, PIT, course, ahead, blank } from '../js/v8/sim.js';
import { RACES, chapterScore, raceById, podium, registerFinish, recordsFor, nextRace } from '../js/v8/races.js';
import { nextAction } from '../js/guidance.js';
import L from '../js/v8/layout.js';
import { trackPosition, objectiveFor } from '../js/v8/dash.js';
import { ROAD, Consequences, strike, impactRing } from '../js/v8/incidents.js';
const tick=1/60;
function drive(s,seconds,e=blank(),hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++)s.step(1/hz,e);
}
test('每场路面事件按赛程排列，所有事故可在终点前发生',()=>{
  assert.deepEqual(RACES.map(q=>q.id),[1,2,3,4]);
  for(const {id,laps} of RACES){
    const list=ROAD[id].map(([m,type,say,arg,opts])=>opts?.omen?.from??m);
    for(const [m,,,arg,opts] of ROAD[id]){
      assert.ok(m>=0&&m<course(id).lap*laps);
      if(opts?.omen)assert.ok(opts.omen.from<m);
    }
    assert.ok(list[0]>0 && list.at(-1)<LAP*laps);
    assert.deepEqual(list,list.slice().sort((a,b)=>a-b));
    const c=new Consequences(id),s=new Sim(false,id);
    s.thr=0;s.distance=s.total-1;s.lap=laps-1;
    const active=c.due(s,blank(),tick);
    // 所有静态赛道事件都按顺序派出。不进站还会另有车损，不能把支线数算进路书。
    assert.deepEqual(active.slice(0,list.length).map(([type])=>type),ROAD[id].map(([,type])=>type));
    if(id===3)assert.ok(active.slice(list.length).some(([type])=>type==='PushBack'));
    else assert.equal(active.length,list.length);
    assert.deepEqual(c.due(s,blank(),tick),[]);
  }
});
test('丢失气缸让过弯、过线时间改变，不牵动对手，也不会追平即输',()=>{
  const fresh=new Sim(false,1), broken=new Sim(false,1);
  drive(fresh,10);drive(broken,10,{...blank(),dead:3});
  assert.ok(broken.distance<fresh.distance);
  assert.ok(broken.d<0 && !broken.finished);
  assert.equal(fresh.other,broken.other);
  assert.notEqual(fresh.next,broken.next);
  const d=broken.d;
  broken.step(0,blank());assert.equal(broken.d,d);
  drive(broken,5);assert.ok(broken.speed>0);
  assert.equal(broken.d,broken.distance-broken.other);
});
test('相同输入在 24/30/60/90/120 Hz 下保持相同赛程',()=>{
  const series=[24,30,60,90,120].map(hz=>{
    const s=new Sim(false,1);
    for (const [t,lift] of [[15,0],[3,1],[12,0],[3,1],[15,0],[4,1],[9,0]]) {
      s.set(lift);drive(s,t,blank(),hz);
    }
    return [s.t,s.speed,s.distance,s.other,s.lap,s.T,s.gear];
  });
  for(const r of series)assert.deepEqual(r,series[0]);
});
test('同帧冲线按越线时刻裁定，结算后速度、位置和距离不再漂移',()=>{
  for(const first of [1,-1]){
    const s=new Sim(false,1);
    s.speed=s.rivalSpeed=60;
    s.distance=s.total-(first===1?.2:.9);s.other=s.total-(first===1?.9:.2);s.s=s.distance%s.road.lap;
    s.step(tick);
    assert.ok(s.finished&&Math.sign(s.d)===first);
    assert.equal(Math.max(s.distance,s.other),s.total);
    assert.ok(Math.abs(Math.abs(s.d)-.7)<.002 && s.t<tick);
    const d=s.d;drive(s,10);assert.equal(s.d,d);
  }
});
test('固定直道减速与弯道减速有不同代价，减速能降温',()=>{
  function cost(pos,v) {
    const s=new Sim(false,1);
    s.speed=s.rivalSpeed=v;s.s=s.distance=s.other=pos;s.T=.7;
    const q=s.clone(); q.set(true);drive(q,2);drive(s,2);
    assert.ok(q.T<s.T);return s.distance-q.distance;
  }
  assert.ok(cost(60,72)>cost(590,39)+4);
});
test('堵漏只止损，补水只给一次提示。重新给油时关闭焊接窗口',()=>{
  const s=new Sim(false,1),leak={...blank(),leak:.035,cool:.6};
  drive(s,5,leak);const amount=s.coolant;
  drive(s,1);assert.equal(s.coolant,amount);assert.ok(amount<1);
  const c=new Consequences(1);
  assert.ok(c.due(s,blank(),tick).some(([type])=>type==='Refill'));
  assert.ok(!c.due(s,blank(),tick).some(([type])=>type==='Refill'));
  s.set(true);drive(s,1);assert.equal(s.waterJet,false);
  s.set(false);drive(s,1);assert.ok(s.waterJet);
});
test('同一处油路问题只在左弯丢压，抬油保护轴承，修好后压力恢复',()=>{
  const e={...blank(),blockage:1},s=new Sim(false,2);
  s.distance=s.s=590;s.speed=38;
  const q=s.clone();q.set(true);
  drive(s,4,e);drive(q,4,e);
  assert.ok(s.oil<.15&&q.oil>.5);
  const c=new Consequences(2);assert.ok(c.due(s,e,tick).some(([t])=>t==='Bearing'));
  assert.ok(!c.due(s,e,tick).some(([t])=>t==='Bearing'));
  drive(s,2);assert.ok(s.oil>.98);
  s.distance=s.s=1350;drive(s,4);assert.ok(s.oil>.96&&s.left===0);
});
test('早接驳与晚接驳都让渡鸦照常跑。熄火后被牵引，点火时绝不赠送距离',()=>{
  for(const early of [true,false]){
    const s=new Sim(false,3);
    const visit=early?0:1;
    for(let i=0;i<9000&&!s.stopped;i++){
      if(s.zone&&s.lap===visit&&!s.hook)assert.ok(s.book());
      s.set(s.hook||s.T>.78);s.step(tick);
    }
    assert.ok(s.stopped && s.lap===visit && s.s>1800 && s.s<2640);
    const at=s.distance,other=s.other,ref=s.clone();
    ref.stopped=false;ref.serviced=true;
    for(let i=0;i<30*60;i++) {
      const prior=s.other;
      s.step(tick);ref.step(tick);
      assert.equal(s.rpm,0);
      assert.ok(s.other>prior);assert.equal(s.other,ref.other);
    }
    assert.ok(s.speed>0 && s.distance>at && s.other>other);
    assert.ok(s.d<s.towIn.d);
    s.valve=true;s.chain=true;const d=s.d;s.restart();assert.equal(s.d,d);
    drive(s,2);assert.ok(s.serviced&&!s.stopped&&s.speed>0);
  }
});
test('模拟提示和应急缓冲都不能替玩家改距离',()=>{
  const s=new Sim(false,1);drive(s,6);s.still=5;
  const before=JSON.stringify(s);ahead(s,{...blank(),dead:5});
  assert.equal(JSON.stringify(s),before);drive(s,4,{...blank(),dead:3});
  assert.equal(s.d,s.distance-s.other);assert.ok(s.still>0);
});
test('漏水或空转不会自动获胜，持续过热会发生三次保护并退赛',()=>{
  const s=new Sim(false,1);drive(s,200,{...blank(),cool:.25,leak:.03});
  assert.ok(s.finished&&s.broken);assert.equal(s.boils,3);
  assert.ok(s.distance<s.total);
});
test('小图同一地点重合，不以人为偏移代替超车',()=>{
  for (const m of [0,1,520,820,1900,2645]){
    assert.deepEqual(trackPosition(m),trackPosition(m+LAP));
    assert.ok(trackPosition(m).every(Number.isFinite));
  }
});
test('分场成绩、难度、通关与旧版相互独立。退出、落后、坏记录不计为新胜',()=>{
  const map=new Map([['best.v8',{n:{score:43150,rank:'B'}}],['v8.races.1.n',{1:{delta:-1},2:{delta:'NaN'}}]]);
  const store={get:k=>map.get(k),set:(k,v)=>map.set(k,v)};
  assert.deepEqual(recordsFor(store,false),{});
  for(const id of [3,4,2,1]) {
    const race=raceById(id);
    const r=registerFinish(store,false,race,10);
    assert.equal(r.complete,id===1);
    if(id!==1)assert.equal(nextRace(r.records),1);
    assert.equal(registerFinish(store,false,race,-3).best,false);
    assert.equal(registerFinish(store,false,race,9).previous,10);
    assert.equal(registerFinish(store,false,race,9).best,false);
    assert.equal(podium(race,0),'');
    assert.equal(podium(race,race.medals[2]),'S');
  }
  assert.deepEqual(recordsFor(store,true),{});
  assert.equal(map.get('best.v8').n.score,43150);
});
test('惜败也存个人记录，退赛不覆盖，未夺冠不能跳章',()=>{
  const map=new Map(),store={get:k=>map.get(k),set:(k,v)=>map.set(k,v)};
  const enter=d=>registerFinish(store,false,raceById(1),d);
  assert.equal(enter(-83.1).best,true);
  assert.equal(enter(-6).previous,-83.1);
  assert.equal(enter(null).best,false);
  assert.equal(nextRace(enter(-21).records),1);
  assert.equal(enter(.2).previous,-6);
  assert.equal(nextRace(recordsFor(store,false)),2);
  assert.equal(enter(-.2).best,false);
});
test('沸点：点火、风扇同时出故障，水温与收油时机可以翻转最优顺序',()=>{
  function stint(T, fanFirst, lift=0) {
    const s=new Sim(false,1);
    s.s=s.distance=s.other=1300; s.speed=s.rivalSpeed=41; s.T=T;
    for (let i=0;i<900;i++) {
      const e=blank();
      if(i<60*(fanFirst?6.5:12.5))e.cool=.6;
      if(i<60*(fanFirst?12.5:6))e.dead=1;
      s.set(i<lift*60); s.step(tick,e);
    }
    return s;
  }
  assert.ok(stint(.45,false).d>stint(.45,true).d);
  assert.ok(stint(.70,false).d<stint(.70,true).d);
  assert.ok(stint(.70,false,3).d>stint(.70,true,3).d);
  assert.equal(stint(.70,false).boils,1);
  assert.equal(stint(.70,false,3).boils,0);
});

test('旧积分原样保留。四场全胜才换用决赛米数，严苛和标准分开',()=>{
  const map=new Map(),store={get:k=>map.get(k),set:(k,v)=>map.set(k,v)};
  const old={rank:'S',score:89167};
  for(const n of [4,3,2])registerFinish(store,false,raceById(n),.4);
  assert.deepEqual(chapterScore(store,false,old),old);
  registerFinish(store,false,raceById(1),14);
  assert.deepEqual(chapterScore(store,false,old),{rank:'C',score:4});
  assert.deepEqual(chapterScore(store,true,old),old);
  assert.equal(old.score,89167);
});
test('第二场漏油留下真实存量差；左弯减速或消耗一针都可保住油压',()=>{
  const s=new Sim(false,2);
  drive(s,9,{...blank(),oilLeak:true});
  assert.ok(s.oilRisk);
  const left=s.clone();
  left.s=left.distance=585; left.speed=39;
  assert.ok(left.oilTurn);
  const cautious=left.clone(), pumped=left.clone();
  cautious.set(true); pumped.buffer(5);
  const reserve=left.sump;
  for(const run of [left,cautious,pumped])drive(run,2);
  assert.equal(left.sump,reserve);
  assert.ok(left.oil<.3 && cautious.oil>.65 && pumped.oil>.4);
  assert.equal(pumped.sump,1);assert.ok(!pumped.oilRisk);
  assert.equal(pumped.d,pumped.distance-pumped.other);
});
test('720° 点火相位与两个缸列的上止点对应，每个缸一个动力行程',()=>{
  assert.equal(L.lean,45);
  assert.equal(new Set(L.order).size,8);
  for(const [index,k] of L.order.entries()){
    const when=(index+.5)*720/8;
    const d=when+L.throw[k%4]-(k>3?-L.lean:L.lean);
    assert.ok(Math.abs(Math.cos(d*Math.PI/180)-1)<1e-10,'偏离上止点 '+k);
  }
});
test('暂停时待发、停机查气门、一次性点火键有各自的引导',()=>{
  const h={log:{id:'v8'},tool:-1,grip:{}};
  assert.match(nextAction(h,{act:{busy:'发车'}}),/绿灯/);
  assert.match(nextAction(h,{act:{busy:'牵引'},cards:[{t:{blind:1,x:{}}}]}),/探针/);
  h.one={text:'点火'};h.hard=true;
  assert.equal(nextAction(h,{act:{busy:'牵引'}}),'点「点火」继续。');
});
test('手机和桌面网格都含八只完整的进气门、八片蝶阀和八根拉臂', async()=>{
  const {readFile}=await import('node:fs/promises');
  for(const filename of ['mesh_s.json','mesh.json']) {
    const j=JSON.parse(await readFile(new URL('../assets/v8/'+filename,import.meta.url),'utf8'));
    const rows=(node,m)=>j.nodes[node].p.filter(q=>q.m===m).flatMap(q=>q.t||[]);
    assert.equal(rows('head','valve').length,8);
    assert.equal(rows('block','brass').filter(t=>Math.abs(t[9])>.3).length,8);
    const arms=j.nodes.block.p.filter(q=>q.m==='blk' && q.t?.length===8).flatMap(q=>q.t);
    assert.equal(arms.filter(t=>Math.abs(t[11])<.01 && t[7]>1.3).length,8);
  }
});

test('减速、断油都没有正扭矩，直道并排减速会被拉开，出弯必须再加速',()=>{
  for(const r of RACES)for(const [position,start] of [[60,60],[821,38],[1591,34],[2511,44],[2,0]]){
    const s=new Sim(false,r.id);
    Object.assign(s,{speed:start,rivalSpeed:start,s:position%s.road.lap,distance:position,other:position,T:.84});
    s.set(true);
    for(let i=0;i<240;i++){
      const was=s.speed;
      s.step(tick);
      assert.ok(s.speed<=was && s.speed>=0);
    }
    if(position<s.road.lap)assert.ok(s.d<0);
    else assert.ok(s.speed<=start,'前车在短道重刹，车距和自己的车速分开判断');
    if(position===60)assert.ok(s.d < -5 && s.speed<s.rivalSpeed);
    const old=s.speed;
    s.set(false);drive(s,1);
    assert.ok(s.speed>old);
    s.speed=9;s.cut=2;
    drive(s,1);
    assert.ok(s.speed<=9);
  }
});
test('领先者先出弯，减速时仍可能更快，车距和提示必须符合两车实际位置',()=>{
  const s=new Sim(false,1);
  Object.assign(s,{distance:852,other:759,s:852,d:93,speed:55,rivalSpeed:39});
  s.set(true);drive(s,2);
  assert.ok(s.speed<55&&s.speed>s.rivalSpeed);
  assert.ok(s.d>93 && s.d===s.distance-s.other);
  assert.equal(objectiveFor({sim:s,mile:1}).rateLabel,'拉开');
  drive(s,7);
  assert.ok(s.speed<s.rivalSpeed);
  assert.equal(objectiveFor({sim:s,mile:1}).rateLabel,'被追近');
});
test('限速锁与正时只认每次合圈的第一下，连续乱点不能拆除，停下能恢复',()=>{
  for(const period of [.83,.95]){
    for(const hz of [3,4,5,10,30]){
      const f={};let hits=0;
      const hit=t=>{const phase=1-(t%1);if(strike(f,Math.floor(t),phase)==='ready'&&Math.min(phase,1-phase)<.23)hits++;};
      for(let i=0;i<8*hz;i++)hit(i/(hz*period));
      assert.ok(hits<=1);
      hits=0;
      for(let i=12;i<=15;i++)hit(i+.03);
      assert.equal(hits,4);
    }
  }
  const part={};
  assert.equal(strike(part,0,.36),'ready');
  assert.equal(strike(part,0,.05),'again');
  assert.equal(strike(part,1,.97),'again');
  assert.equal(strike(part,1,.12),'ready');
});
test('十七号按自己的里程开增压，玩家拉开或落后不改变其速度',()=>{
  const s=new Sim(false,4);
  s.other=s.total-s.road.lap-10;
  const a=s.clone(),b=s.clone();
  a.distance=a.other+90;b.distance=b.other-90;
  for(const k of [a,b]){
    k.speed=k.rivalSpeed=59;k.s=k.distance%k.road.lap;
    assert.equal(k.sprint,false);drive(k,3);assert.equal(k.sprint,true);
  }
  assert.equal(a.rivalSpeed,b.rivalSpeed);
  assert.equal(a.other,b.other);
});
test('迟敲容错时外圈仍停在命中点，过窗才展开下一圈',()=>{
  for(const w of [.16,.23,.25/.95]){
    assert.equal(impactRing(0,1,w),1);
    assert.equal(impactRing(1,.99,w),0);
    assert.equal(impactRing(1,1-w/2,w),0);
    assert.ok(impactRing(2,1-w-.001,w)>.95);
    assert.ok(impactRing(3,.12,w)<.18);
  }
});

test('首次高负载可以用收油化解。一直高转时张紧轮只扯断一次皮带',()=>{
  const s=new Sim(false,4), e=blank();
  while(s.strain<.7 && s.t<30)s.step(tick,e);
  assert.ok(s.t<30 && !s.rollerSet);
  const good=s.clone(), stuck=s.clone(), d=new Consequences(4);
  good.set(true);drive(good,1.1);
  assert.ok(good.rollerSet && good.strain===0);
  good.set(false);drive(good,12);
  assert.equal(good.strain,0);
  drive(stuck,14);
  assert.equal(stuck.strain,1);
  assert.ok(d.due(stuck,e,tick).some(x=>x[0]==='Belt' && x[2]==='overload'));
  assert.deepEqual(d.due(stuck,e,tick),[]);
});
test('每条左弯的收油和出弯提示互斥，修好漏口不自动补满机油',()=>{
  const s=new Sim(false,2);
  s.sump=.51; s.speed=40;
  s.s=548;
  assert.ok(s.oilTurn&&s.phase!=='exit');
  s.s=817;
  assert.ok(!s.oilTurn&&s.phase==='exit');
  s.s=912;
  assert.ok(!s.oilTurn&&s.phase!=='exit');
  s.distance=912;
  drive(s,1);assert.equal(s.sump,.51);
  s.buffer(5);assert.equal(s.sump,1);
});

test('局部积热只跟着未修的部件和负荷走，处理及时不会限制动力',()=>{
  for(const [key,label] of [['belt','皮带'],['jammedFan','风扇'],['exhaust','排气管']]){
    const failed={...blank(),[key]:true},s=new Sim(false,1);
    drive(s,5,failed);
    assert.equal(s.hotPart,label);
    assert.equal(s.restriction,0);
    const done=s.clone(),coast=s.clone(),pause=s.clone();
    coast.set(true);pause.buffer(5);
    const before=pause.coolingLoad;
    drive(pause,4,failed);assert.equal(pause.coolingLoad,before);
    drive(coast,12,failed);
    drive(s,12,failed);drive(done,12);
    assert.ok(s.restriction>0 && coast.coolingLoad < s.coolingLoad);
    assert.equal(done.coolingLoad,0);assert.equal(done.limitedFor,0);
    drive(s,10,failed);drive(done,10);
    assert.ok(s.limitedFor>0 && s.pow<done.pow && s.distance<done.distance);
    assert.equal(s.other,done.other);
    s.set(true);const v=s.speed;
    drive(s,.5);
    assert.equal(s.hotPart,'');assert.equal(s.restriction,0);
    assert.ok(s.speed<v,'修复后减速仍然有效');
  }
});

test('两处同时积热，不能靠修其中一处清掉另一处的热量',()=>{
  const s=new Sim(false,1);
  drive(s,17,{...blank(),belt:true,jammedFan:true});
  const load=s.fanStress;
  assert.ok(load>9);
  s.step(tick,{...blank(),jammedFan:true});
  assert.equal(s.beltStress,0);
  assert.ok(s.fanStress>=load && s.restriction>0);
  assert.equal(s.hotPart,'风扇');
  s.step(tick,blank());
  assert.equal(s.restriction,0);
});

test('同一未修故障在不同帧率下的限功率时刻和车距不变',()=>{
  const run=hz=>{
    const s=new Sim(true,1);
    drive(s,22,{...blank(),exhaust:true},hz);
    return [s.d,s.speed,s.limitedFor,s.coolingLoad];
  };
  assert.deepEqual(run(20),run(60));assert.deepEqual(run(120),run(60));
  assert.ok(run(60)[2]>0);
  for(const r of RACES)assert.ok(r.hardPace>r.pace);
});

test('决赛的增压跟渡鸦自己的最后一圈走，领先多少米都不改对手速度',()=>{
  for (const hard of [false,true]){
    const sample=new Sim(hard,4), start=sample.total-sample.road.lap;
    sample.other=start-1;
    sample.distance=start+60;
    assert.equal(sample.sprint,false);
    sample.other=start;
    assert.equal(sample.sprint,true);
    const near=sample.clone(), behind=sample.clone();
    behind.distance=start-124;
    for(const s of [near,behind]){
      s.speed=s.rivalSpeed=54;
      s.d=s.distance-s.other;
      s.s=s.distance%s.road.lap;
    }
    behind.set(true);
    drive(near,5,blank(),120);
    drive(behind,5,{...blank(),dead:2},30);
    assert.ok(Math.abs(near.other-behind.other)<1e-7);
    assert.ok(Math.abs(near.rivalSpeed-behind.rivalSpeed)<1e-7);
    assert.ok(near.d>behind.d);
  }
});

test('拖车不等于免费冲刺。标准、严苛两次预约，熄火越久净损失越多',()=>{
  for(const hard of [false,true])for(const visit of [0,1]){
    const s=new Sim(hard,3);
    for(let i=0;i<11000&&!s.stopped;i++){
      if(s.zone&&s.lap===visit&&!s.hook)s.book();
      s.set(s.hook||s.T>.78);s.step(tick);
    }
    assert.ok(s.stopped);
    let last=s.d;
    for(let n=0;n<4;n++){
      const was=s.other;
      s.step(10);
      assert.ok(s.other>was+300);
      assert.ok(s.d<last,JSON.stringify({hard,visit,n,last,now:s.d}));
      last=s.d;
    }
  }
});
test('未预约拖车的减速不挂钩，下一圈仍可预约',()=>{
  const s=new Sim(false,3);
  for(let i=0;i<6000&&s.lap===0;i++){s.set(s.zone||s.T>.75);s.step(tick);}
  assert.ok(s.lap>=1&&!s.stopped&&!s.visits);
});
test('决赛短道两侧的加速、跟车积热条件一致，超越要让出一条行车线',()=>{
  const a=new Sim(false,4),b=new Sim(false,4);
  assert.equal(a.total,10500);
  for(const [s,d]of [[a,-14],[b,14]]){
    Object.assign(s,{s:84,distance:84,other:84-d,d,line:0,rline:0,t:5,speed:53,rivalSpeed:53});
    s.lanes(.3);
  }
  assert.ok(a.tow>0&&b.rtow>0&&a.tow===b.rtow);
  assert.ok(a.swap());assert.notEqual(a.line,a.rline);
});

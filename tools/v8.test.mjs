import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, LAP, PIT, ahead, blank } from '../js/v8/sim.js';
import { RACES, chapterScore, raceById, podium, registerFinish, recordsFor, nextRace } from '../js/v8/races.js';
import { nextAction } from '../js/guidance.js';
import L from '../js/v8/layout.js';
import { trackPosition } from '../js/v8/dash.js';
import { ROAD, Consequences } from '../js/v8/incidents.js';
const tick=1/60;
function drive(s,seconds,e=blank(),hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++)s.step(1/hz,e);
}
test('每场路面事件按赛程排列，所有事故可在终点前发生',()=>{
  assert.deepEqual(RACES.map(q=>q.id),[1,2,3,4,5]);
  for(const {id,laps} of RACES){
    const list=ROAD[id].map(([m])=>m);
    assert.ok(list[0]>0 && list.at(-1)<LAP*laps);
    assert.deepEqual(list,list.slice().sort((a,b)=>a-b));
    const c=new Consequences(id),s=new Sim(false,id);
    s.distance=s.total-1;
    assert.equal(c.due(s,blank(),tick).length,list.length);
    assert.deepEqual(c.due(s,blank(),tick),[]);
  }
});
test('丢失气缸让过弯、过线时间改变，不牵动对手，也不会追平即输',()=>{
  const fresh=new Sim(false,2), broken=new Sim(false,2);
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
    const s=new Sim(false,2);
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
    s.distance=s.total-(first===1?.2:.9);s.other=s.total-(first===1?.9:.2);s.s=s.distance%LAP;
    s.step(tick);
    assert.ok(s.finished&&Math.sign(s.d)===first);
    assert.equal(Math.max(s.distance,s.other),s.total);
    assert.ok(Math.abs(Math.abs(s.d)-.7)<.002 && s.t<tick);
    const d=s.d;drive(s,10);assert.equal(s.d,d);
  }
});
test('固定直道减速与弯道减速有不同代价，减速能降温',()=>{
  function cost(pos,v) {
    const s=new Sim(false,2);
    s.speed=s.rivalSpeed=v;s.s=s.distance=s.other=pos;s.T=.7;
    const q=s.clone(); q.set(true);drive(q,2);drive(s,2);
    assert.ok(q.T<s.T);return s.distance-q.distance;
  }
  assert.ok(cost(60,72)>cost(590,39)+4);
});
test('水管堵漏只能止损，持续高温漏水才会引发第二道裂口',()=>{
  const s=new Sim(false,2),leak={...blank(),leak:.035,cool:.6};
  drive(s,5,leak);const amount=s.coolant;
  drive(s,1);assert.equal(s.coolant,amount);assert.ok(amount<1);
  for (const late of [true,false]){
    const c=new Consequences(2);s.T=.86;s.distance=0;
    const events=[];
    for(let i=0;i<8;i++)events.push(...c.due(s,i<2||late?leak:blank(),1));
    assert.equal(events.filter(([f])=>f==='Core').length,+late);
  }
});
test('同一处油路问题只在左弯丢压，抬油保护轴承，修好后压力恢复',()=>{
  const e={...blank(),blockage:1},s=new Sim(false,3);
  s.distance=s.s=590;s.speed=38;
  const q=s.clone();q.set(true);
  drive(s,4,e);drive(q,4,e);
  assert.ok(s.oil<.15&&q.oil>.5);
  const c=new Consequences(3);assert.ok(c.due(s,e,tick).some(([t])=>t==='Bearing'));
  assert.ok(!c.due(s,e,tick).some(([t])=>t==='Bearing'));
  drive(s,2);assert.ok(s.oil>.98);
  s.distance=s.s=1350;drive(s,4);assert.ok(s.oil>.96&&s.left===0);
});
test('进站选第一圈或第二圈，停车不走米，对手独立完工，点火才出站',()=>{
  for(const early of [true,false]){
    const s=new Sim(false,4);
    for(let i=0;i<9000&&!s.stopped;i++){
      if(s.canCall&&early)s.enter();
      s.set(s.slow?s.T>.48:s.T>.78);s.step(tick);
    }
    assert.ok(s.stopped);assert.equal(s.distance,PIT+(early?0:LAP));
    if (early) assert.ok(s.rivalWait>0||s.other<PIT);
    drive(s,55);assert.ok(s.rivalServiced&&s.rivalSpeed>0);
    assert.equal(s.speed,0);assert.equal(s.distance,s.pitAt);
    s.restart();drive(s,2);assert.ok(s.serviced&&s.speed>0&&s.distance>s.pitAt);
  }
});
test('模拟提示和应急缓冲都不能替玩家改距离',()=>{
  const s=new Sim(false,1);drive(s,6);s.still=5;
  const before=JSON.stringify(s);ahead(s,{...blank(),dead:5});
  assert.equal(JSON.stringify(s),before);drive(s,4,{...blank(),dead:3});
  assert.equal(s.d,s.distance-s.other);assert.ok(s.still>0);
});
test('漏水或空转不会自动获胜，持续过热会发生三次保护并退赛',()=>{
  const s=new Sim(false,2);drive(s,200,{...blank(),cool:.25,leak:.03});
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
  for(const id of [5,3,4,2,1]) {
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
    const s=new Sim(false,2);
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

test('旧积分原样保留。五场全胜才换用决赛米数，严苛和标准分开',()=>{
  const map=new Map(),store={get:k=>map.get(k),set:(k,v)=>map.set(k,v)};
  const old={rank:'S',score:89167};
  for(const n of [5,4,3,2])registerFinish(store,false,raceById(n),.4);
  assert.deepEqual(chapterScore(store,false,old),old);
  registerFinish(store,false,raceById(1),14);
  assert.deepEqual(chapterScore(store,false,old),{rank:'C',score:4});
  assert.deepEqual(chapterScore(store,true,old),old);
  assert.equal(old.score,89167);
});
test('第三场漏油留下真实存量差；左弯减速或消耗一针都可保住油压',()=>{
  const s=new Sim(false,3);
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
  assert.match(nextAction(h,{act:{busy:'停站'},cards:[{t:{blind:1,x:{}}}]}),/探针/);
  h.one={text:'点火'};h.hard=true;
  assert.equal(nextAction(h,{act:{busy:'停站'}}),'点「点火」继续。');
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

import test from 'node:test';
import assert from 'node:assert/strict';
import { Grip } from '../js/grip.js';
import { CHAPTERS } from '../js/shift.js';
import { fieldGuide } from '../js/field-guide.js';
import { keepFlash, buttonOrder, doseHint, nextAction } from '../js/guidance.js';
import { raceById, registerFinish, recordsFor } from '../js/v8/races.js';
import { Sim, LAP, blank } from '../js/v8/sim.js';

test('33 场都有自己的仪表说明，没针不妨碍使用气压枪',()=>{
  let count=0;
  for (const id of Object.keys(CHAPTERS)){
    const seen=new Set();
    for (let n=1;n<=(id==='v8'?5:4);n++){
      const a=fieldGuide(id,n,2), b=fieldGuide(id,n,0);
      assert.equal(a.length,3);
      assert.notEqual(a[0][0],'故障牌');
      assert.ok(!seen.has(a[0][1]));seen.add(a[0][1]);
      assert.match(a[1][1],/2 针/);
      assert.match(b[1][1],/针用完了.*气压枪/);
      assert.match(a[2][1],/换工具.*连修/);
      count++;
    }
  }
  assert.equal(count,33);
  assert.match(doseHint('v8',2),/防过热/);
  assert.match(doseHint('v8',3),/机油/);
});

test('手里有活时不把旧的工具又点亮，明确指令在按键后能撤掉',()=>{
  const state={selected:2,tip:{tool:3},busy:false,want:3};
  assert.ok(keepFlash(3,state));
  assert.ok(!keepFlash(4,state));
  assert.ok(!keepFlash(3,{...state,busy:true}));
  assert.ok(!keepFlash(3,{...state,scan:true}));
  assert.ok(!keepFlash(3,{...state,tip:{quietTool:true,tool:3}}));
  assert.ok(buttonOrder('快点「关门」！','关门'));
  assert.ok(buttonOrder('点减速，让网松开！','减速'));
  assert.ok(!buttonOrder('先别点减速，等另一架亮！','减速'));
  assert.ok(!buttonOrder('等两架都亮再点减速','减速'));
  const h={log:{id:'sub'},grip:{t:null},tool:4};
  assert.equal(nextAction(h,{hunt:{what:'core',hint:'看到橙色钢球再停下'}}),'看到橙色钢球再停下');
});

function pump(dir=1){
  const flow=[],h={
    at:()=>({x:80,y:40}),press:()=>true,place(){},lift(){},
    stroke:(part,k,dk)=>{flow.push([k,dk]);if(k===1)g.free();}
  };
  const g=new Grip(h);g.take({}, {mode:'pump',dir,axis:()=>({x:.8,y:.6})});
  return {g,flow,pull(distance,cancel=false){
    g.down(50,60);g.move(50+distance*.8,60+distance*.6);g.step(1/60);g.up(cancel);
  }};
}
test('抽水看起来已满时立刻完成，反向、半程和中断不算完成',()=>{
  for(const dir of [-1,1]){
    const first=pump(dir);
    first.pull(-120*dir);
    assert.equal(first.flow.length,0);
    first.pull(85*dir);
    assert.ok(first.g.k>0 && first.g.k<1);
    first.pull(30*dir);
    assert.equal(first.g.t,null);
    assert.equal(first.flow.filter(([k])=>k===1).length,1);
    const fast=pump(dir);
    fast.pull(114*dir);
    assert.equal(fast.g.t,null);
    const cancelled=pump(dir);
    cancelled.pull(120*dir,true);
    assert.ok(cancelled.g.t && cancelled.g.k<1);
  }
});

test('从托盘拖入只走原来安装动作，不能跳过选工具和对孔',()=>{
  let events=[];
  const g=new Grip({at:()=>({x:83,y:64}),press:()=>{events.push('grab');return true;},
    drag:(_,x,y)=>events.push([x,y]),lift(){}});
  g.fitAt(87,60);
  g.take({s:{m:'pull'}},{mode:'drag'});g.fitAt(87,60);
  assert.equal(events.length,0);
  g.take({s:{m:'fit'}},{mode:'drag'});g.fitAt(87,60);
  assert.deepEqual(events,['grab',[87,60]]);
});

test('三圈沸点保留旧四圈通关，跑别场不改旧数字，首次新胜独立算',()=>{
  const old={rank:'S',delta:199,finished:true};
  const data={'v8.races.2.n':{2:old}}, store={get:k=>data[k],set:(k,v)=>data[k]=v};
  assert.deepEqual(recordsFor(store,false)[2],{rank:'S',legacy:true});
  registerFinish(store,false,raceById(1),14);
  assert.deepEqual(data['v8.races.2.n'][2],old);
  const loss=registerFinish(store,false,raceById(2),-7);
  assert.ok(!loss.best&&loss.records[2].legacy);
  const first=registerFinish(store,false,raceById(2),18);
  assert.ok(first.best && first.previous===null);
  assert.equal(recordsFor(store,false)[2].delta,18);
  assert.ok(!registerFinish(store,false,raceById(2),17).best);
  assert.equal(recordsFor(store,true)[2],undefined);
});

test('湿弯减速能恢复抓地，干地无暗罚，对手行程独立',()=>{
  const wet=new Sim(false,1);
  Object.assign(wet,{lap:1,s:1360,distance:LAP+1360,other:LAP+1360,speed:34,rivalSpeed:34});
  const coast=wet.clone(),dry=wet.clone();
  dry.lap=0;dry.distance=1360;
  coast.set(true);
  for(const s of [wet,coast,dry])s.step(1.6);
  assert.ok(wet.slip>.65&&coast.slip===0&&dry.slip===0);
  assert.ok(wet.speed<coast.speed);
  assert.equal(wet.other,coast.other);
  wet.set(true);wet.step(1.2);assert.equal(wet.slip,0);
});

test('修水泵才积气，低转排出。开着裂口或没装好皮带时不能偷排',()=>{
  const pump=new Sim(false,2);
  Object.assign(pump,{lap:1,s:682,distance:LAP+682,other:LAP+682,speed:39,rivalSpeed:39});
  const pristine=pump.clone();
  pump.primePump();
  const air=pump.trappedAir;
  pump.step(1);pristine.step(1);
  assert.ok(pump.venting && pump.T>pristine.T);
  assert.ok(!pristine.venting);
  pump.set(true);
  pump.step(1,{...blank(),belt:true});pump.step(1,{...blank(),leak:.2});
  assert.equal(pump.trappedAir,air);
  pump.step(4);
  assert.equal(pump.bled,1);
  assert.equal(pump.trappedAir,0);
  assert.ok(!pump.venting);
  pump.primePump();pump.step(.1);
  assert.equal(pump.venting,false);
  pump.distance=2*LAP+660;
  pump.step(4);
  assert.equal(pump.bled,2);
});

test('沸点的六挡跟着两次排气解锁。缺水限速，补水能追回，17 号不受影响',()=>{
  const cold=new Sim(false,2);
  assert.ok(cold.gearCeiling<62);
  cold.bled=1;
  assert.ok(cold.gearCeiling<62);
  cold.bled=2;
  assert.ok(cold.gearCeiling>62);
  Object.assign(cold,{s:14,distance:2*LAP+14,other:2*LAP+14,speed:60,rivalSpeed:60,T:.32});
  const low=cold.clone();
  low.coolant=.65;
  for(let i=0;i<240;i++) {
    for(const car of [low,cold])car.step(1/60);
    assert.equal(low.other,cold.other);
  }
  assert.ok(low.starved && low.speed<=36 && cold.gear===6);
  assert.ok(low.d<cold.d);
  low.coolant=1;
  low.step(1);
  assert.ok(!low.starved && low.speed>36);
});

test('地图标黄的入弯段、查水管和焊接时都不催提速',async()=>{
  const {instruction}=await import('../js/v8/dash.js');
  const s=new Sim(false,2);
  Object.assign(s,{s:451,distance:451,t:20,speed:54,slow:true,T:.43});
  const G={sim:s,e:blank(),outOfBend:-9,cleanExit:-9,scan:null};
  assert.ok(s.bendVisible && s.next>1.2);
  assert.ok(!instruction(G).includes('点加速'));
  s.s=944;s.distance=944;
  assert.ok(!s.bendVisible);
  assert.match(instruction(G),/点加速/);
  G.scan={};
  assert.ok(!instruction(G).includes('点加速'));
  G.scan=null;
  G.cur={pressureWeld:true};
  assert.match(instruction(G),/先焊/);
});

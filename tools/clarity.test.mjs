import test from 'node:test';
import assert from 'node:assert/strict';
import { Grip } from '../js/grip.js';
import { CHAPTERS } from '../js/shift.js';
import { fieldGuide } from '../js/field-guide.js';
import { keepFlash, buttonOrder, doseHint, nextAction } from '../js/guidance.js';
import { raceById, registerFinish, recordsFor } from '../js/v8/races.js';
import { Sim, LAP, blank } from '../js/v8/sim.js';

test('32 场都有自己的仪表说明，没针不妨碍使用气压枪',()=>{
  let count=0;
  for (const id of Object.keys(CHAPTERS)){
    const seen=new Set();
    for (let n=1;n<=4;n++){
      const a=fieldGuide(id,n,2), b=fieldGuide(id,n,0);
      assert.equal(a.length,3);
      assert.notEqual(a[0][0],'故障牌');
      assert.ok(!seen.has(a[0][1]));seen.add(a[0][1]);
      if (id==='fusion') {
        assert.match(a[1][1],/稳环.*送电/);
        assert.doesNotMatch(b[1][1],/应急针/);
      } else {
        assert.match(a[1][1],/2 针/);
        assert.match(b[1][1],/针用完了.*气压枪/);
      }
      assert.match(a[2][1],/换工具.*连修/);
      count++;
    }
  }
  assert.equal(count,32);
  assert.match(doseHint('v8',1),/防过热/);
  assert.match(doseHint('v8',2),/机油/);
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

test('五场的沸点与初赛合并后只继承胜场，旧制比赛的档案不被覆盖',()=>{
  const old={rank:'S',delta:199,finished:true};
  const data={'v8.races.2.n':{2:old,3:{rank:'B',delta:56},5:{rank:'A',delta:63}}};
  const store={get:k=>data[k],set:(k,v)=>data[k]=v};
  assert.deepEqual(recordsFor(store,false),{1:{rank:'S',legacy:true},2:{rank:'B',legacy:true},4:{rank:'A',legacy:true}});
  const loss=registerFinish(store,false,raceById(1),-7);
  assert.ok(!loss.best&&loss.records[1].legacy);
  const first=registerFinish(store,false,raceById(1),18);
  assert.ok(first.best && first.previous===null);
  assert.equal(recordsFor(store,false)[1].delta,18);
  assert.ok(!registerFinish(store,false,raceById(1),17).best);
  assert.deepEqual(data['v8.races.2.n'][2],old);
  assert.deepEqual(recordsFor(store,true),{});
});

test('预告弯道时不催加速，收油后不会自行恢复动力',async()=>{
  const {instruction}=await import('../js/v8/dash.js');
  const s=new Sim(false,1);
  Object.assign(s,{s:451,distance:451,t:20,speed:54,slow:true,T:.43});
  const G={sim:s,e:blank(),outOfBend:-9,cleanExit:-9,scan:null,open_(){return this.cur?[this.cur]:[];}};
  assert.ok(s.phase==='approach' && s.next>1.2);
  assert.doesNotMatch(instruction(G)||'',/点加速/);
  s.s=944;s.distance=944;G.cur={pressureWeld:true};
  assert.doesNotMatch(instruction(G)||'',/点加速/);
  const v=s.speed;s.step(.2);assert.ok(s.speed<=v);
});

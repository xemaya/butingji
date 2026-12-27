import test from 'node:test';
import assert from 'node:assert/strict';
import { Shift, storyTarget, achievements, capture, CHAPTERS } from '../js/shift.js';

function good(run, tool, q=4) { run.grab(tool); return run.rate(q, tool, 2); }
test('一次合格换工具算一次连修，同工具不算，演出和操作时间不吃换手窗口', () => {
  const r = new Shift();
  const busy={main:102, cards:[{}]};
  assert.equal(good(r, 1),false);
  for(let i=0;i<600;i++) r.tick(1/60,{main:100},false);
  assert.equal(good(r, 1),false);
  r.tick(2.5,busy,false); r.grab(0); r.tick(4,busy,true);
  assert.equal(r.rate(3,0,2),true);
  assert.equal(good(r,5,2),false);
  assert.equal(good(r,4),false);
  r.tick(3.6,busy,false);
  assert.equal(good(r,3),false);
  r.wrong(); assert.equal(good(r,4),false);
  assert.equal(r.links,1);
  assert.equal(r.misses,1);
});
test('一个操作不能重复领奖。拿错后，即使马上拿对也要重新开始',()=>{
  const r=new Shift(); good(r,2); good(r,4); r.rate(4,4,3);
  assert.equal(r.links,1); r.grab(5); r.wrong(); r.rate(4,5,1); assert.equal(r.links,1);
});
test('保留旧成绩，容忍损坏的局部记录，严格区分成就累计与单局最高', () => {
  const data=new Map([['best',{n:{rank:'A',score:3127}}],['shift.engine',{wins:'xx',precise:-8}]]);
  const store={get:k=>data.get(k),set:(k,v)=>data.set(k,v)};
  for(let game=0;game<2;game++){
    const r=new Shift();
    for(let i=0;i<6;i++) good(r,i);
    capture(store,'engine',r,false,'A',3010);
    capture(store,'engine',r,false,'A',3010);
  }
  const v=data.get('shift.engine');
  assert.equal(v.precise,12); assert.equal(v.wins,2); assert.equal(v.links,5);
  assert.equal(data.get('best').n.score,3127);
  const list=achievements([{stats:v,n:{rank:'A'}},{h:{rank:'S'}}]);
  assert.equal(list.filter(x=>x.done).length,4);
  assert.equal(list.at(-1).value,1);
  assert.equal(achievements([]).some(x=>x.done),false);
  assert.equal(achievements(Object.keys(CHAPTERS).map(()=>({h:{rank:'S'}}))).at(-1).done,true);
});
test('八个故事角色、头像、纪念章彼此独立',()=>{
  const list=Object.values(CHAPTERS);
  assert.equal(list.length,8);
  for (const k of ['name','face','code','title'])assert.equal(new Set(list.map(x=>x[k])).size,8);
});

test('多步故障的换手奖励只在完成时结算，最后一步超窗失去连修',()=>{
  const r=new Shift(),f={};
  r.grab(2);r.transition(f,2,4);r.tick(1.8,{main:200,cards:[{}]},false);
  r.grab(3);r.tick(2,{main:198,cards:[{}]},true);
  assert.equal(r.rate(4,3,1),true);
  assert.equal(r.points,80);
  r.transition(f,3,4);r.tick(3.6,{main:180,cards:[{}]},false);
  assert.equal(good(r,1),false);assert.equal(r.points,80);
});

test('查看或跳玩后段不能覆盖故事进度，全部完成后才回到上次通关的机器',()=>{
  const list=Object.keys(CHAPTERS).map(id=>({id}));
  assert.equal(storyTarget(list,'clock'),0);
  list[0].n={rank:'S'};list[5].n={rank:'B'};
  assert.equal(storyTarget(list,'loco'),1);
  list[1].h={rank:'A'};
  assert.equal(storyTarget(list,'sub'),2);
  list.forEach(r=>{r.n={rank:'A'};});
  assert.equal(storyTarget(list,'rocket'),7);
  assert.equal(storyTarget(list,'old'),0);
});
test('末帧掉速能进入曲线，采样间短暂低谷不会丢失',()=>{
  const d=new Shift();
  d.tick(.05,{main:44},false);d.tick(.05,{main:11},false);d.tick(.05,{main:42},false);
  assert.equal(d.minimum,11);
  d.closeMeter(0);
  assert.equal(d.minimum,0);
  assert.equal(d.series.at(-1),0);
});

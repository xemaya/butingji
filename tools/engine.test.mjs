import test from 'node:test';
import assert from 'node:assert/strict';
import { Flight, RED } from '../js/engine-flight.js';
import {plugRings, side, blank} from '../js/engine-sim.js';

test('山谷邮路 · 雪岭九缸的所有组合都有可见标记，圈不相邻且不会被旧教学隐藏',()=>{
  assert.deepEqual(plugRings(0), []);
  for (let mask=1;mask<512;mask++) {
    const marks=plugRings(mask);
    assert.ok(marks.length && marks.length<=4);
    assert.equal(marks.length,new Set(marks).size);
    for(const k of marks){
      assert.ok(mask & (1<<k));
      assert.ok(!marks.includes((k+1)%9));
    }
    // 所有标记收起或临时只允许左边后，再次显示时必须得到同样的结果。
    plugRings(0);plugRings(0b111100000);
    assert.deepEqual(plugRings(mask),marks);
  }
  assert.deepEqual(plugRings(0b111100000).map(side),[0,0]);
  assert.deepEqual(plugRings(0b000011110).map(side),[1,1]);
});

test('爬升要等推力接上，连点不会积攒推力，滑翔会降温',()=>{
  for(const hard of [false,true]){
    const s=new Flight(hard);
    s.set(true);s.set(true);
    assert.equal(s.flips,1);
    for(let j=0;j<60;j++)s.step(1/60);
    assert.equal(s.thrust,0);
    for(let j=0;j<150;j++)s.step(1/60);
    assert.ok(s.thrust>.99 && s.vs>0);
    const heat=s.heat;
    s.set(false);
    for(let j=0;j<120;j++)s.step(1/60);
    assert.ok(s.heat<heat && s.vs<0);
    for(let i=0;i<10;i++){s.set(true);s.step(.1);s.set(false);s.step(.1);}
    assert.equal(s.thrust,0);
    s.heat=RED;
    const nominal=s.climbing;
    s.heat=RED+.12;
    assert.ok(s.climbing<nominal);
  }
});

test('停机时应急针不能停住下坠，两个难度都会触地',()=>{
  for(const hard of [false,true]){
    const s=new Flight(hard,{start:120,top:560,route:{pts:[[0,113],[500,113]]}});
    const e={...blank(),power:0,dead:true,sag:1.6};
    s.still=5;
    for(let i=0;i<240 && !s.hit;i++)s.step(1/60,e);
    assert.ok(s.clear<=0 && s.still>0);
    assert.equal(s.hit.kind,'ground');
  }
});

test('滑翔虚线只画可见机况，预警会另算山谷里的风，真碰桥才算撞',()=>{
  const s=new Flight(false,{start:140,route:{pts:[[0,10],[800,10]],winds:[{a:0,b:220,w:18}],slabs:[{a:100,b:220,lo:154,hi:340}]}});
  assert.equal(s.glide().hit,null);
  assert.equal(s.fall().hit,'rock');
  assert.equal(s.hit,null);
  for(let i=0;i<470&&!s.hit;i++)s.step(1/60);
  assert.ok(s.hit && s.x>=100 && s.x<=220);
});

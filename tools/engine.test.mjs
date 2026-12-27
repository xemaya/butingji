import test from 'node:test';
import assert from 'node:assert/strict';
import {plugRings, Sim, side, blank} from '../js/engine-sim.js';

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

test('星形发动机 · 吹风代价只在真正换边时扣一次，两侧方向固定',()=>{
  for(const h of [false,true]){
    const s = new Sim(h,{start:515,flip:[15,17]});
    assert.equal(side(0),-1);
    s.set(false);assert.equal(s.alt,515);
    s.set(true);s.set(true);
    assert.equal(s.alt,515-(h?17:15));assert.equal(s.flips,1);
    assert.equal(s.lee,0);assert.equal(s.side,1);
  }
});

test('停机抽齿轮每秒按实算高度，处于低空也不会变成安全区',()=>{
  for(const hard of [false,true]){
    const s=new Sim(hard,{start:120,top:560,brink:0,dead:[26,29]});
    const e={...blank(),dead:true};
    for(let i=0;i<180;i++)s.step(1/60,e);
    assert.ok(Math.abs(s.alt-(hard?33:42))<.001);
    for(let i=0;i<180;i++)s.step(1/60,e);
    assert.equal(s.alt,0);
  }
});

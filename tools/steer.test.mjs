// node --test tools/steer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, START, WARN } from '../js/clock/sim.js';

const dt = 1 / 60;
const run = (s, n, frozen = false) => {
  for (let i = 0; i < n; i++) s.step(dt, [], 1, frozen);
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' / ' + b);

test('点动、持续转向与松开直行，边界处和长按均不掉头', () => {
  for (const dir of [-1, 1]) {
    const s = new Sim();
    const x = s.x;
    s.steer(dir);
    s.steer(0);
    const tap = dir * (s.x - x);
    assert.ok(tap > 0 && tap < 0.13);
    const straight = s.x;
    run(s, 30);
    assert.equal(s.x, straight);
    s.steer(dir);
    for (let i = 0; i < 420; i++) {
      const prev = s.x;
      run(s, 1);
      assert.ok(dir * (s.x - prev) >= 0);
    }
    assert.ok(dir * s.x > 1.4);
    assert.equal(s.dir, dir);
    s.steer(0);
    const stop = s.x;
    s.waveHit(0.8);
    run(s, 90);
    s.repair(4);
    s.tap(0);
    assert.equal(s.x, stop);
    assert.equal(s.dir, 0);
    near(s.travel, 9);
  }
});

test('二段实操教学必须动手，停在原处不会丢船距', () => {
  for (const lag of [0.2, 0.4, 0.8, 2.5]) {
    const s = new Sim();
    s.teach();
    run(s, 900);
    assert.equal(s.lesson, 1);
    s.steer(1);
    run(s, 10);
    s.steer(0);
    assert.equal(s.lesson, 1);
    const visited = new Set();
    let reaction = 0;
    for (let i = 0; s.lesson && i < 1200; i++) {
      if (s.dir === s.guide) reaction = 0;
      else if ((reaction += dt) >= (s.dir ? 0.12 : lag)) {
        s.steer(s.dir ? 0 : s.guide);
        visited.add(s.dir);
        reaction = 0;
      }
      run(s, 1);
    }
    assert.equal(s.lesson, 0);
    assert.ok(visited.has(1) && visited.has(-1));
    assert.equal(s.dir, 0);
    assert.equal(s.clock, 0);
    assert.equal(s.v, START);
    assert.ok(s.travel > 15 && s.err < 0.19);
  }
});

test('20 条航道的预览和实际行驶一致，转向提示总是指向虚线', () => {
  const distinct = new Set();
  for (let i = 0; i < 20; i++) {
    const s = new Sim(false, 733 + 83 * i);
    const preview = Array.from({ length: 150 }, (_, j) => s.channel(j + 1));
    distinct.add(preview.map(x => x.toFixed(3)).join());
    for (let j = 0; j < 150 * 60; j++) {
      s.steer(s.guide);
      run(s, 1);
      if ((j + 1) % 60 === 0) near(s.center, preview[(j + 1) / 60 - 1]);
      near(s.center, s.channel(s.travel));
      near(s.delta, Math.max(-1, Math.min(1, (s.x - s.center) / s.radius)));
      if (s.guide || s.err >= WARN) assert.equal(s.guide, Math.sign(s.center - s.x));
    }
    assert.ok(s.steers > 12 && s.v > 0 && !s.scuffs);
  }
  assert.equal(distinct.size, 20);
});

test('正确回舵有标准宽限，错向或严苛会擦礁，取消按键不拿回正奖励', () => {
  for (const [hard, dir, expected] of [[false, -1, 0], [false, 1, 1], [true, -1, 1]]) {
    const s = new Sim(hard);
    s.x = 1.42;
    s.locate();
    s.steer(dir);
    s.rub = 3.699;
    run(s, 1);
    assert.equal(s.scuffs, expected);
    if (expected === 0) {
      run(s, 57);
      assert.ok(s.err < 0.15);
      s.steer(0, true);
      assert.equal(s.correct, 0);
      assert.equal(s.trim, 0);
    }
  }
});

test('续命针保住距离，船和摆轮都不停', () => {
  const s = new Sim();
  s.steer(-1);
  run(s, 40, true);
  assert.equal(s.v, START);
  assert.ok(s.x < 0 && s.travel > 0.6 && s.turn > 0.5);
  s.steer(0);
  const x = s.x;
  run(s, 80, true);
  assert.equal(s.x, x);
  assert.equal(s.v, START);
  near(s.travel, 2);
});

test('正中、合圈和错拍窗口不变，标准尾拍再试不重复扣距', () => {
  for (const hard of [false, true]) {
    const s = new Sim(hard);
    assert.equal(s.tap(0), 4);
    assert.equal(s.tap(0.09), 3);
    assert.equal(s.tap(0.15), hard ? 0 : 3);
    assert.equal(s.tap(0.32), 0);
    const v = s.v, back = s.rebound;
    for (let k = 0; k < 3; k++) assert.equal(s.tap(0.3, true, true), 0);
    if (hard) assert.ok(s.v < v);
    else assert.equal(s.v, v);
    s.tap(0, false);
    assert.equal(s.rebound, back);
  }
});

test('entering and clearing a tow gate keep the displayed channel continuous', () => {
  for(const hard of [false,true]){
    const s=new Sim(hard,471,3);
    const view=()=>Array.from({length:97},(_,i)=>s.channel(s.travel-3.5+i/10));
    const check=change=>{
      const old=view();
      change();
      const next=view();
      assert.ok(Math.max(...next.map((x,i)=>Math.abs(x-old[i])))<.02);
      near(old[35],next[35]);
    };
    run(s,90);
    check(()=>s.nav.mark(s,'line'));
    run(s,117);
    check(()=>s.nav.clearMark(s));
    run(s,27);
    check(()=>s.nav.mark(s,'seal'));
    run(s,112);
    check(()=>s.nav.startFleet(s));
    run(s,153);
    check(()=>s.nav.mark(s,'fleet'));
    run(s,165);
    check(()=>s.nav.clearMark(s));
    run(s,122);
    assert.equal(s.nav.release,null);
  }
});

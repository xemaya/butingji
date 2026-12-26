// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真。故障跟着字母走：找到第几个，来哪几处
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { N } from './sim.js';
import { Screw, Hair, Skew, Cup, Slip, Leak, Relay, Wire, Lamp, Motor, Plug, Ring, Plate, Join, Copper } from './faults.js';
const R3 = [0, 1, 2], drums = K => (r = -1) => (r < 0 ? R3 : [r]).flatMap(r => L.bad.map(c => () => new K(r, c))), F = { // 每种故障能出在哪几处
  Screw: drums(Screw), Hair: drums(Hair), Skew: drums(Skew), Cup: drums(Cup), Slip: r => (r >= 0 ? [r] : [0, 2]).map(r => () => new Slip(r)), Leak: () => [() => new Leak()], Relay: () => [() => new Relay()], Wire: r => (r >= 0 ? [r] : R3).map(r => () => new Wire(r)), Motor: () => [() => new Motor()], Plug: () => [() => new Plug()], Lamp: () => [() => new Lamp()],
};
export const GAP = 59, any = a => a[Math.floor(Math.random() * a.length)];
const fits = f => !G.faults.some(x => !x.done && x.kind === f.kind && (x.r === f.r || f.r < 0)) && G.apart(f) >= GAP, opts = (n, r) => F[n](r).map(f => f()).filter(fits); // 离别的坏处够远，手指才点得开；同一排不会同时坏两处一样的
export const make = (n, r) => { const O = opts(n, r); return O.length ? G.add(any(O)) : null; };
const clear = () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }, lamps = n => () => G.sim.lamps >= n;

export function* mission() {
  const H = G.hard, s = G.sim, ui = G.ui;
  const tip = (t, mood = 'alert') => { if (!H) G.hud.say(t, mood, 'partner'); };
  const next = function* (sec, n, r) {
    if (H && r != null && Math.random() < .55) r = -1;
    yield within(sec * (H ? .35 + Math.random() * .5 : 1), clear);
    yield () => G.room() && opts(n, r).length;
    return make(n, r);
  };
  const wave = function* (...L) {
    for (const [n, r] of L) { yield* next(.95, n, r); if (H) yield .18; }
  };
  const check = function* (real = false) {
    yield () => clear() && !G.cur;
    s.hold = true; G.brake(false); A.brake(); G.shake = 7;
    yield .55;
    G.bigTo = 1; A.found();
    yield real ? 1.45 : 1.25;
  };
  const nope = function* () { G.bigTo = 0; A.dead2(); yield .35; s.hold = false; A.roll(); };

  // 一、第一行。先摸到运动的鼓，再让林姐帮忙刹一排。
  s.limit = 3;
  if (!ui.told.call) {
    G.hud.call([
      { text: '账本收到了。天亮就来不及了。', mood: 'panic' },
      { text: '四只铜圈，连起来是 TAKE。', who: 'mate' },
      { text: '守住这三排，等八盏灯亮。' },
    ], () => ui.tell('call'));
    yield .1;
  }
  yield 1.15;
  make('Screw', 0);
  yield .8;
  if (!ui.played) tip('红弧划过，趁绿弧拧紧。');
  yield clear; yield () => !G.cur;
  if (!H && !ui.told.brake) {
    G.intro = { r: 1, v: .96 };
    G.hud.lesson({ text: '按住林姐，拉住这一排', done: () => G.intro.v < .22, after: '松手，接着转' });
    yield () => !G.intro;
  }
  yield H ? .35 : .85;
  make('Hair', 1); tip('刷毛断了，我来拉住黄排。');
  yield clear; yield H ? .4 : 1.25;
  make('Cup', 2);
  if (H) yield* next(3, 'Skew', 0);
  yield clear; yield 1;
  make('Skew', 0); tip('趁红圈合上，拨回去。');
  if (H) yield* next(4, 'Slip', 2);

  // 二、三排一起停，纸带吐出假地址。别再替鸦牌跑空趟。
  yield lamps(2); yield () => H || G.time >= 30;
  yield* wave(['Slip', 2], ['Hair', 0]);
  if (H) { yield* next(5, 'Cup', 1); yield* next(4, 'Screw', 2); }
  yield lamps(3); yield* check();
  tip('旧车站？早就拆了。', 'calm');
  yield* nope(); s.limit = 6.86;

  // 三、反复打滑。先解决从上面滴下来的油，不能只盯着那只打滑的鼓。
  yield 1.7;
  const k = make('Leak'); A.drop(.2, .8);
  yield .35; yield () => !k || k.done || G.oily();
  tip('黄排刚修好，又滑了。');
  yield* next(5, 'Screw', 2);
  if (H) yield* next(5, 'Cup', 0);
  yield lamps(4);
  yield* wave(['Wire'], ['Skew', 2]);
  tip('试灯找到断处，再焊。');
  if (H) { yield* next(5, 'Hair', 0); yield* next(5, 'Cup', 2); }

  // 四、灯没亮就停，是机器坏了。加油、试灯、插回插头。
  yield lamps(5);
  yield* wave(['Motor'], ['Skew', 0]);
  if (H) yield* next(4, 'Screw', 2);
  yield* next(6, 'Relay');
  if (H) yield* next(5, 'Hair', 1);
  yield clear; yield .8;
  make('Plug'); A.brake(); G.shake = 5;
  yield .9; tip('灯没亮。断电了！', 'panic');
  if (H) yield* next(3, 'Cup', 2);

  // 五、明明三排都停住，还有一只独转。林姐看不见，得我们找。
  yield lamps(6); yield* check();
  const l = G.add(new Lamp()); G.flick = 1;
  tip('这盏灯忽明忽暗。');
  yield () => l.done && !G.cur;
  G.flick = 0; G.bigTo = 1; yield .75; G.findDrum();
  yield () => G.spied;
  const copper = G.add(new Copper(G.oddCol));
  tip('镊子。把那只铜圈夹出来。');
  yield () => copper.done && !G.cur;
  if (!ui.told.clue) {
    G.hud.call([
      { text: '铜圈上有个 O。', who: 'mate' },
      { text: '是鸦牌动了手脚。', mood: 'alert' },
    ], () => ui.tell('clue'));
    yield .1;
  }
  yield .75; yield* nope();

  // 六、换主离合。原先能停一排，现在必须把三排全停，再按拍子逐一接回。
  yield 1.4; yield clear;
  const o = G.add(new Ring(true)); A.burst();
  yield .65; tip('主离合烧了，全停！', 'panic');
  yield () => o.done;
  s.loose = [true, true, true]; A.brake(); G.shake = 14;
  yield .3; tip('它在回溜，先换片！', 'panic');
  const p = G.add(new Plate()); yield () => p.done;
  yield .2; const i = G.add(new Ring(false)); yield () => i.done;
  yield .2; const j = G.add(new Join()); yield () => j.done;
  A.roll(); tip('三排都回来了！', 'joy');
  s.limit = 7;

  // 七、三排抢在天亮前一起冲线。电路接通才有最后一盏灯。
  yield 1.35; yield* wave(['Screw', 1], ['Hair', 2]);
  if (H) { yield* next(1, 'Skew', 0); yield* next(5, 'Slip', 0); yield* next(5, 'Cup', 1); }
  yield lamps(7);
  tip('还差一盏！', 'panic');
  s.limit = N - .04;
  yield* wave(['Cup', 2], ['Wire', 1], ['Slip', 0]);
  if (H) { yield* next(5, 'Skew', 2); yield* next(3, 'Hair', 1); }
  yield clear; s.limit = N; yield lamps(N);
  yield* check(true); yield .75; G.win();
}

// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真。故障跟着字母走：找到第几个，来哪几处
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { Screw, Hair, Skew, Cup, Slip, Leak, Relay, Wire, Lamp, Motor, Plug, Ring, Plate, Join } from './faults.js';
const R3 = [0, 1, 2], drums = K => (r = -1) => (r < 0 ? R3 : [r]).flatMap(r => L.bad.map(c => () => new K(r, c))), F = { // 每种故障能出在哪几处
  Screw: drums(Screw), Hair: drums(Hair), Skew: drums(Skew), Cup: drums(Cup), Slip: r => (r >= 0 ? [r] : [0, 2]).map(r => () => new Slip(r)), Leak: () => [() => new Leak()], Relay: () => [() => new Relay()], Wire: r => (r >= 0 ? [r] : R3).map(r => () => new Wire(r)), Motor: () => [() => new Motor()], Plug: () => [() => new Plug()], Lamp: () => [() => new Lamp()],
};
export const GAP = 59, any = a => a[Math.floor(Math.random() * a.length)];
const fits = f => !G.faults.some(x => !x.done && x.kind === f.kind && (x.r === f.r || f.r < 0)) && G.apart(f) >= GAP, opts = (n, r) => F[n](r).map(f => f()).filter(fits); // 离别的坏处够远，手指才点得开；同一排不会同时坏两处一样的
export const make = (n, r) => { const O = opts(n, r); return O.length ? G.add(any(O)) : null; };
const clear = () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }, lamps = n => () => G.sim.lamps >= n;

export function* mission() {
  const H = G.hard, s = G.sim, first = !H && !G.ui.played, tip = (t, m = 'alert') => { if (!H) G.hud.say(t, m); };
  const next = function* (sec, n, r) { if (H && r != null && Math.random() < .6) r = -1; yield within(sec * (H ? .35 + Math.random() * .5 : 1), clear); yield () => G.room() && opts(n, r).length; return make(n, r); }; // 过几秒，或者手上的修完了，再坏下一处。严苛的时间和哪一排都不固定
  const wave = function* (...L) { for (const [n, r] of L) { yield* next(.9, n, r); if (H) yield .2; } }; // 几处一起坏
  const check = function* (real) { // 三排一起刹住，大灯亮：像是找到了
    yield () => !G.cur || !G.cur.boss; s.hold = true; A.brake(); G.shake = 7; yield .55; G.bigTo = 1; A.found(); yield real ? 1.5 : 1.3; };
  const nope = function* () { G.bigTo = 0; A.dead2(); yield .35; s.hold = false; A.roll(); };

  yield 1; G.hud.say('天一亮，密码就换。', 'alert'); yield H ? 1.6 : 3.4;
  // 一、一处一处来，前半分钟只坏一处
  make('Screw', 0); yield .8; if (first) tip('先点亮着的工具，再点亮圈。'); yield clear; yield H ? .4 : 1.4;
  make('Hair', 1); yield clear; yield H ? .4 : 1.4; make('Cup', 2); if (H) yield* next(3, 'Skew', 0); yield clear; yield 1; make('Skew', 0); if (H) yield* next(4, 'Slip', 2);
  // 二、一次来两处。然后第一次三排齐停：灯亮了，又灭了
  yield lamps(2); yield () => H || G.time > 31; yield* wave(['Slip', 2], ['Hair', 0]); if (H) { yield* next(5, 'Cup', 1); yield* next(4, 'Screw', 2); } yield lamps(3); yield* check(); tip('对不上，接着找。', 'calm'); yield* nope();
  // 三、黄排老打滑，病根在上面
  yield 1.4; yield () => G.room(2); const k = make('Leak'); A.drop(.2, .8); yield .3; yield () => G.oily() || !k || k.done; yield* next(6, 'Screw', 2); if (H) yield* next(5, 'Cup', 0); yield lamps(4); yield* wave(['Wire'], ['Skew', 2]); if (H) { yield* next(5, 'Hair', 0); yield* next(5, 'Cup', 2); }
  // 四、电机：先是整台变慢，再是三排齐停，可灯没亮
  yield lamps(5); yield* wave(['Motor'], ['Skew', 0]); if (H) yield* next(4, 'Screw', 2); yield* next(6, 'Relay'); if (H) yield* next(5, 'Hair', 1); yield clear; if (s.lamps < 6) { yield 1; make('Plug'); A.brake(); yield 1; tip('灯没亮，不是找到了。', 'panic'); if (H) yield* next(3, 'Cup', 2); }
  // 五、第二次齐停：灯一亮一灭，灯线虚接，补好才算数
  yield lamps(6); yield* check(); yield () => G.room() && G.apart(new Lamp()) >= GAP; const l = G.add(new Lamp()); G.flick = 1; yield () => l.done; G.flick = 0; G.bigTo = 1; yield 1; tip('还是对不上。', 'calm'); yield* nope();
  // 六、主离合烧了：松开压环，三排全停，往回溜
  yield 1.4; yield clear; const o = G.add(new Ring(true)); A.burst(); yield 1; tip('离合烧了，要全停才能换。', 'panic'); yield () => o.done; s.loose = [true, true, true]; A.brake(); G.shake = 14; yield .3; tip('在往回溜，快换片。', 'panic'); const p = G.add(new Plate()); yield () => p.done; yield .2; const i = G.add(new Ring(false)); yield () => i.done; yield .2; const j = G.add(new Join()); yield () => j.done; A.roll(); tip('三排都合上了！', 'joy');
  // 七、天快亮了
  yield 1.5; yield* wave(['Screw', 1], ['Hair', 2]); if (H) { yield* next(1, 'Skew', 0); yield* next(5, 'Slip', 0); yield* next(5, 'Cup', 1); } yield lamps(7); tip('最后一个字母。', 'panic'); yield* wave(['Cup', 2], ['Wire', 1], ['Slip', 0]); if (H) { yield* next(5, 'Skew', 2); yield* next(3, 'Hair', 1); }
  yield lamps(8); for (const f of G.open_()) f.kill(); yield* check(true); yield .8; G.win();
}

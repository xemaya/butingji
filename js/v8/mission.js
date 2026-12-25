// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
import { S as A } from './audio.js';
import { G } from './game.js';
import { Clamp, Belt, Core, Gasket, Mud, Cap, Rag, Lead, Spring, Header, Oil, Chain, Timing, Cut, Nut, Shard } from './faults.js';

const pick = (...a) => a[Math.floor(Math.random() * a.length)], leads = () => [0, 1].flatMap(b => [0, 1, 2, 3].map(i => () => new Lead(b, i))), F = { // 每种故障能出在哪几处
  Clamp: () => [() => new Clamp(0), () => new Clamp(1)], Belt: () => [() => new Belt()], Core: () => [() => new Core()], Gasket: () => [() => new Gasket(0), () => new Gasket(1)], Mud: () => [() => new Mud()], Cap: () => [() => new Cap()], Rag: () => [() => new Rag()], Lead: leads,
  Spring: () => [() => new Spring()], Header: () => [() => new Header(0), () => new Header(1)], Oil: () => [() => new Oil()], Chain: () => [() => new Chain()], Timing: () => [() => new Timing()], Hot: () => [...leads(), () => new Gasket(0), () => new Gasket(1), () => new Clamp(1)], // 热坏的
};
const GAP = 56, row = f => f instanceof Gasket || f instanceof Header || f instanceof Lead && !f.b, opts = n => F[n]().map(f => f()).filter(f => !(G.m.lever > .5 && row(f)) && !G.faults.some(x => !x.done && x.constructor === f.constructor && x.view === f.view && x.a().distanceTo(f.a()) < .3) && G.apart(f) >= GAP); // 能放的地方：同一处没有正坏着，离别的坏处也够远，手指点得开；近的一排停着的时候，那一排不再坏
export const make = n => { const L = opts(n); return L.length ? G.add(pick(...L)) : null; };
const over = f => () => f.done, clear = () => () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等 sec 秒

export function* mission() {
  const H = G.hard, s = G.sim, N = !H && !G.ui.best.n, tip = (t, m = 'alert') => { if (!H) G.say(t, m); }, room = () => H || G.open_().length < 3; // 标准同时最多坏三处
  const next = function* (n, sec) { yield within(H ? sec * .55 : sec, clear()); yield () => room() && opts(n).length; return make(n); }; // 等几秒，或者手上的都修完了，再坏下一处
  const more = function* (n) { for (let i = 0; i < n && s.d > (H ? 40 : 82) && !N; i++) { yield* next(pick('Lead', 'Lead', 'Header', 'Clamp', 'Rag', 'Oil', 'Gasket', 'Core'), 2.2); } yield clear(); }; // 领先得多，就多来几处
  yield 1.8; G.say('最后几圈，别让后车超过去。'); yield 3.4; if (N) { tip('左上角到零，就被超过。'); yield 3.4; }

  // 一、一处漏水
  make('Clamp'); A.burst(); yield 1; if (N) tip('先点亮着的工具，再点亮圈。'); if (H) { yield 2.5; make('Lead'); } yield clear(); yield N ? 3 : 1.6;

  // 二、水温第一次高起来，教会等弯松油
  make('Mud'); yield 1; if (N) { yield within(26, clear()); yield 1.5; } yield* next('Lead', 6); if (H) yield* next('Rag', 5); yield* more(2); yield 2;

  // 三、水温还在涨，水箱却是好的
  make('Belt'); yield 1.4; tip('水箱是好的，看看皮带。'); yield* next('Oil', 6); yield* next('Lead', 6); if (H) yield* next('Core', 4); yield* more(2); yield 2;

  // 四、链条干响，慢了就敲缸
  make('Chain'); yield* next('Header', 5); yield* next('Rag', 6); yield clear(); if (!G.known.timing) { yield 1.4; make('Timing'); } if (H) yield* next('Belt', 4); yield* more(2); yield 2;

  // 五、油门卡在全开，水温只能往上走
  make('Spring'); yield .8; tip('油门卡死，松不了油。', 'panic'); yield* next('Core', 3); yield* next('Gasket', 5); if (H) { yield* next('Mud', 4); yield* next('Chain', 5); } yield* next('Clamp', 7); yield* more(2); yield 2.2;

  // 六、气门断在缸里：停掉近的一排，拆开，趁活塞下去夹出来
  A.clang(1); G.shake = 12; const cut = G.add(new Cut(true)); yield 1; tip('气门断在缸里。进弯再停这一排，丢得少。', 'panic'); if (H) { yield 5; make('Lead'); } yield over(cut); A.dead(); G.shake = 10; yield .5; yield () => !G.open_().some(row) && [0, 1].every(i => G.apart(new Nut(i, true)) >= GAP);
  for (const i of [0, 1]) G.add(new Nut(i, true)); yield () => !G.faults.some(f => f instanceof Nut && !f.done); yield .25; G.tween(G.m, 'open', 1, .7); G.headOpen = true; A.creak(); yield .5; G.go('head', .8); yield .6; tip('活塞下去的时候，往外拖。');
  for (const i of [0, 1]) G.add(new Shard(i)); if (H) { yield 3; make('Belt'); } yield () => !G.faults.some(f => f instanceof Shard && !f.done); yield .35; G.headOpen = false; G.tween(G.m, 'open', 0, .7); G.go('all', .8); A.creak(); yield .75; yield () => [0, 1].every(i => G.apart(new Nut(i, false)) >= GAP);
  for (const i of [0, 1]) G.add(new Nut(i, false)); yield () => !G.faults.some(f => f instanceof Nut && !f.done); yield .2; yield over(G.add(new Cut(false))); G.flash = .3; G.shake = 14; A.alive(); G.say('八个缸都回来了！', 'joy'); yield 4;

  // 七、最后一圈
  tip('最后一圈，后车贴上来了。', 'panic'); A.alarm(); make('Belt'); yield* next('Core', 3); yield* next('Lead', 4); if (H) yield* next('Header', 3); yield* next('Clamp', 5); yield* next('Gasket', 6); if (H) yield* next('Chain', 4); yield* more(3); G.done = true; const lap = s.lap; yield within(5, () => s.lap > lap); G.win();
}

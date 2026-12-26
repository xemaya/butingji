// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
// 从接到电话到冲线四分钟不到。每一处坏都有来由，由开车的小野喊出来；小机器人只在开头、看穿和收尾说话
import { S as A } from './audio.js';
import { G } from './game.js';
import { WARN, LAP } from './sim.js';
import { Clamp, Belt, Vane, Therm, Fan, Pump, Core, Gasket, Mud, Cap, Rag, Lead, Spring, Header, Oil, Timing, Cut, Nut, Shard, Copper } from './faults.js';

const pick = (...a) => a[Math.floor(Math.random() * a.length)], leads = b => () => [0, 1, 2, 3].map(i => () => new Lead(b, i)), F = { // 每种故障能出在哪几处
  Clamp: () => [() => new Clamp(0)], Clamp2: () => [() => new Clamp(1)], Core: () => [() => new Core()], Gasket: () => [() => new Gasket(0), () => new Gasket(1)], Mud: () => [() => new Mud()], Cap: () => [() => new Cap()], Rag: () => [() => new Rag()], Lead: () => [...leads(0)(), ...leads(1)()],
  Spring: () => [() => new Spring()], Header: () => [() => new Header(0), () => new Header(1)], Oil: () => [() => new Oil()], Timing: () => [() => new Timing()], Hot: () => [...leads(1)(), () => new Gasket(0), () => new Gasket(1), () => new Clamp(1)], // 热坏的
};
const INNER = { belt: Belt, vane: Vane, therm: Therm, fan: Fan, pump: Pump }; let last = ''; // 上一场坏的是哪一个，这一场换一个
const GAP = 56, MAX = 3, row = f => f instanceof Gasket || f instanceof Header || f instanceof Lead && !f.b, count = f => G.count[f.constructor.name] || 0;
const opts = n => F[n]().map(f => f()).filter(f => count(f) < MAX && !(G.m.lever > .5 && row(f)) && !G.faults.some(x => !x.done && x.constructor === f.constructor && x.view === f.view && x.a().distanceTo(f.a()) < .3) && G.apart(f) >= GAP); // 能放的地方：同一种一场最多三次；离别的坏处够远，手指点得开；近的一排停着的时候，那一排不再坏
const add = f => { G.count[f.constructor.name] = count(f) + 1; return G.add(f); };
export const make = n => { const L = opts(n); return L.length ? add(pick(...L)) : null; };
const over = f => () => f.done, clear = () => () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等 sec 秒

export function* mission() {
  const H = G.hard, s = G.sim, T = G.ui.told, new_ = k => !H && !T[k], say = (t, m) => G.yell(t, m), mate = (t, m = 'alert') => { if (!H) G.say(t, m); };
  const next = function* (n) { let t = 0; yield d => (H || G.open_().length < 3) && (opts(n).length || (t += d) > 4); return make(n); }; // 标准同时最多坏三处；四秒都没地方放就跳过这一处
  const calm = sec => within(H ? sec * .6 : 60, clear()); // 标准等手上的修完再往下走；严苛不等人

  G.shy = new_('lift'); // 还没教过松油，头像先灰着

  // 一、来电。第一次才说，重玩直接开始
  if (!T.call) { G.hud.call([{ who: 'partner', text: '水温压不住了，还剩五圈。', mood: 'alert' }, { who: 'partner', text: '冠军今晚能进鸦牌的厂，我得赢。' }], () => { }); G.ui.tell('call'); yield .1; } else { yield .9; say('还剩五圈，盯住水温。'); }
  yield 1.1;

  // 二、卡箍松了
  make('Clamp'); A.burst(); yield .5; if (new_('fix')) { mate('点套筒，点亮圈。'); G.ui.tell('fix'); } else say('水管喷水了！', 'panic'); if (H) { yield 2; yield* next('Gasket'); } yield calm(12); yield 2.4;

  // 三、水温上来，教松油
  s.hot = WARN + .05; yield within(G.shy ? 20 : 8, () => s.T > WARN + .01);
  if (G.shy) { yield () => !G.cur; G.shy = false; s.T = Math.max(s.T, WARN + .01); G.hud.lesson({ text: '按住小野，水温就降', done: () => s.T < .62, after: '松手' }); yield () => !G.hud.les; G.ui.tell('lift'); G.bends = 1; } else say('水温红了，松油！', 'alert');
  yield 4; yield* next('Lead'); say('水溅上去，断火了！', 'panic'); yield calm(9); yield 4.4;

  // 四、鸦牌的车撞上来
  say('鸦牌的车冲上来了！', 'panic'); G.ram(.06, 1.7); yield 1.75; yield* next('Header'); yield .5; say('他撞我！', 'panic'); yield .9; yield* next('Rag'); yield 3; yield* next('Clamp2'); if (H) { yield 1.5; yield* next('Core'); } yield calm(12); yield 1; say('甩开他了，接着跑！', 'joy'); yield 5;

  // 五、水温又涨，外面什么都看不出来：看穿，五个里挑一个
  yield clear(); { const k = G.want || pick(...Object.keys(INNER).filter(k => k !== last)); last = k; s.hot = .74; const f = add(new INNER[k]()); say('水温又涨了，坏哪了？', 'panic'); yield 2.6; if (f.hid) mate('外面看不出来，点看穿。'); let n = 0; yield d => { if (f.done) return true; if (f.hid && !G.see && (n += d) > 13) { n = 0; s.hot = .93; say('还在涨，快看穿！', 'panic'); } }; if (k !== 'therm') { yield .4; yield* next('Cap'); say('盖子顶开了，直喷汽！', 'panic'); yield calm(9); } } yield .5; say('压住了，漂亮！', 'joy'); yield 5;

  // 六、被挤进沙地
  say('他把我往沙地里挤！', 'panic'); G.ram(.10, 1.2); yield 1.3; yield* next('Mud'); yield .8; yield* next('Oil'); yield 3; yield* next('Lead'); if (H) { yield 2; yield* next('Rag'); } yield calm(12); yield 5;

  // 七、油门弹簧掉了，松不了油，水箱又裂了
  yield* next('Spring'); A.clang(.7); yield .3; say('踏板踩死了，松不开！', 'panic'); s.hot = .80; yield 2.4; yield* next('Core'); yield 1; say('水箱震裂了！', 'panic'); yield 4; yield* next('Gasket'); if (H) { yield 2; yield* next('Header'); } yield calm(16); yield 5;

  // 八、气门断在缸里：停一排，拆开，趁活塞下去夹出来
  yield clear(); A.clang(1); G.shake = 14; const cut = add(new Cut(true)); yield .6; say('气门断了，停一排！', 'panic'); yield over(cut); A.dead(); G.shake = 10; yield .5; yield () => !G.open_().some(row) && [0, 1].every(i => G.apart(new Nut(i, true)) >= GAP);
  for (const i of [0, 1]) add(new Nut(i, true)); yield () => !G.faults.some(f => f instanceof Nut && !f.done); yield .25; G.tween(G.m, 'open', 1, .7); G.headOpen = true; A.creak(); yield .5; G.go('head', .8); yield .6; say('就靠四个缸撑着，快！', 'alert');
  yield over(add(new Shard(0))); yield .2; yield over(add(new Shard(1))); yield .5;
  // 里面还有东西：第二次看穿，找到铜圈。这一段放慢，声音都退下去
  G.calm = true; const c = add(new Copper()); mate('水道不通，再看穿一次。'); yield over(c); yield () => !G.rv; G.calm = false; s.s = LAP - 24; // 小地图收着的时候挪一下，回来正好赶上最后一圈
  G.headOpen = false; G.tween(G.m, 'open', 0, .7); G.go('all', .8); A.creak(); yield .75; yield () => [0, 1].every(i => G.apart(new Nut(i, false)) >= GAP);
  for (const i of [0, 1]) add(new Nut(i, false)); yield () => !G.faults.some(f => f instanceof Nut && !f.done); yield .2; yield over(add(new Cut(false))); G.flash = .3; G.shake = 14; A.alive(); say('八个缸都回来了！', 'joy'); yield 2.8; yield* next('Timing'); say('响得不对，点火慢了！', 'alert'); yield calm(8); yield .8;

  // 九、最后一圈：后车就在后面，水温也快到顶，按不按自己定
  yield within(6, () => s.s < 9); const lap = s.lap + (s.s > LAP * .6 ? 1 : 0); say('最后一圈，他贴上来了！', 'panic'); A.alarm(); s.gap = 32; s.hot = .90; yield 3; G.ram(.3, .9); yield 1; say('他又撞！', 'panic'); yield* next('Clamp'); yield calm(10); yield 2;
  yield* next('Lead'); if (H) { yield 3; yield* next('Core'); } yield calm(9); yield 1.6; if (s.lap <= lap && s.s < LAP - 8) { yield* next('Gasket'); say('缸垫冲开了，顶住！', 'panic'); } yield () => s.lap > lap; G.done = true; G.win();
}

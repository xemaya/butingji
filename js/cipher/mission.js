// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
// 大事按顺序来，每件都有来由；中间空着的时候坏多少，由档位和离合有多热定（worse 挑一处，来得多快在 sim.js）
// 先找到的 NOON 是假的，拆掉主离合夹出第五只铜圈 O，再找 P R T。三排齐停三次：坏了、假的、真的
import { V } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { G } from './game.js';
import { IW, TO } from './tools.js';
import { Screw, Brush, Skew, Squeal, Tooth, Leak, Slip, Cut, Relay, Bar, Motor, Plug, Lamp, Clutch, kind } from './faults.js';

export const GAP = 58; // 全景的实际投影间距。给 56px 选取半径留 2px 余量。
const BOOK = 'assets/cipher/book.webp', PHOTO = 'assets/story/door.webp', RINGS = 'assets/cipher/rings-take.svg', SOLVED = 'assets/cipher/port-ticket.svg', any = a => a[Math.floor(Math.random() * a.length)], on = C => (r = -1) => [0, 1, 2].filter(k => r < 0 || k === r).flatMap(k => L.bad.map(c => () => new C(k, c)));
const F = { Screw: on(Screw), Brush: on(Brush), Skew: on(Skew), Squeal: on(Squeal), Tooth: () => L.bad.map(c => () => new Tooth(c)), Leak: () => [() => new Leak()], Slip: (r = -1) => [0, 1, 2].filter(k => r < 0 || k === r).map(k => () => new Slip(k)), Cut: () => [() => new Cut()], Relay: () => [() => new Relay()], Bar: () => [() => new Bar()], Motor: () => [() => new Motor()], Plug: () => [() => new Plug()], Lamp: () => [() => new Lamp()] };
const MAX = { Bar: 2, Screw: 3 }, count = n => G.count[n] || 0, row = r => r >= 0 && G.open_().some(x => x.r === r);
// 能放的地方：同一种一场最多三次；同一种不同时坏两处；离别的坏处够远，手指点得开
const opts = (n, r) => count(n) >= (MAX[n] || 3) || G.open_().some(x => kind(x) === n) ? [] : F[n](r).map(f => f()).filter(f => (f.c == null || f.c !== G.lastc) && G.apart(f) >= GAP);
const add = f => { const n = kind(f); G.count[n] = count(n) + 1; G.last = f; if (f.c != null) G.lastc = f.c; return G.add(f); };
export const make = (n, r) => { const O = opts(n, r); return O.length ? add(any(O)) : null; };
export const drip = () => G.open_().length < (G.hard ? 4 : 3) ? make('Slip', 1) : null; // 漏的油又滴到黄排上
// 随快慢和热来的那些：不和上一处用同一件工具起头，也不和马上要来的那件大事用同一件（拆离合先拿扳手，焊灯线先拿焊枪）；先挑没坏着的那一排
const POOL = { Screw: 1, Brush: 1, Skew: 2, Squeal: 3, Slip: 2, Bar: 2, Relay: 2 }, first = f => f.blind || f.c == null && kind(f) === 'Cut' || kind(f) === 'Tooth' ? 4 : f.steps[0].k; // 拿哪件工具起头，要找的那两处是探针
export const worse = () => { const k = G.last && first(G.last), soon = G.sim.half ? G.sim.lit > 5 ? TO : -1 : G.sim.lit > 6 ? IW : -1, O = Object.keys(POOL).filter(n => (G.extra[n] || 0) < POOL[n]).flatMap(n => { const q = opts(n), z = q.filter(f => !row(f.r)); return q.length && q[0].steps[0].k !== k && q[0].steps[0].k !== soon ? [[n, z.length ? z : q]] : []; }); if (!O.length) return null; const [n, q] = any(O); G.extra[n] = (G.extra[n] || 0) + 1; return add(any(q)); };
export const CRY = { Screw: f => `${'红黄绿'[f.r]}排松了一个！`, Brush: f => `${'红黄绿'[f.r]}排冒火花！`, Skew: f => `${'红黄绿'[f.r]}排字歪了！`, Squeal: f => `${'红黄绿'[f.r]}排在尖叫，没油了！`, Slip: f => `${'红黄绿'[f.r]}排打滑了！`, Bar: () => '铜条烧裂了，三排都慢！', Relay: () => '三排都在抖！' };
export const cry = f => CRY[kind(f)](f);

const clear = () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等几秒

export function* mission() {
  const H = G.hard, s = G.sim, T = G.ui.told, once = k => !H && !T[k], say = (t, m = 'panic') => G.yell(t, m), mate = (t, m = 'alert') => { if (!H) G.say(t, m); }, at = n => () => s.half * 4 + s.got >= n, luck = () => H && Math.random() < .2, easy = () => !H && s.pace < 0;
  // 支线可以错过，改变场次进度的故障必须等到位置，不应被五秒超时吞掉。
  const next = function* (n, r) {
    let elapsed = 0;
    if (Array.isArray(n)) {
      const k = G.last && first(G.last);
      const choices = n.map(x => x.split(' ')).map(([a, b]) => [a, b && +b]);
      [n, r] = choices.find(([a, b]) => { const q = opts(a, b); return q.length && first(q[0]) !== k; }) || choices[0];
    }
    const required = n === 'Motor' || n === 'Cut' || n === 'Tooth';
    const old = G.hush;
    if (required) G.hush = true; // 不让随机小故障抢走刚腾出的空位。
    let candidates;
    yield dt => {
      if (G.open_().length >= (H ? 4 : 3)) return false;
      candidates = opts(n, r);
      return candidates.length || !required && (elapsed += dt) > 5;
    };
    G.hush = old; s.brew = Math.min(s.brew, .4);
    // 断线坐标有随机量，必须使用刚通过间距检查的实例。
    return candidates.length ? add(any(candidates)) : null;
  };
  const gap = () => within(H ? .6 : 2.2, clear);

  // 一、开场。第一次才放来电，重玩直接开始
  G.hush = true; G.clock = false; G.shy = true;
  if (!T.open) {
    G.dim = 0; G.hud.call([{ who: 'mate', text: '师傅查鸦牌，查着查着人没了。', mood: 'alert', img: PHOTO }, { who: 'partner', text: '这是鸦牌的账，全是密码。', mood: 'calm', img: BOOK }, { who: 'partner', text: '四只铜圈拼出 TAKE。', mood: 'alert', img: RINGS }, { who: 'partner', text: '天一亮密码就换，今晚白干。', mood: 'panic', on: () => { G.dim = 1; G.blaze = 1; } }, { who: 'partner', text: '机器我来开，哪儿坏了你修！', mood: 'alert' }], () => { G.dim = 1; });
    G.ui.tell('open'); yield .1;
  } else { yield .7; say('后四格还没找到，快！', 'alert'); }
  yield .8;
  // 试一次键：看着离合热到红线、冒烟，点慢转，看它凉下去、太阳追上来，再点回来。天亮停住不走
  if (once('gear')) {
    say('快转算得快，离合会冒烟。', 'alert'); G.tween(s, 'h', .86, 1.6); G.puff = 1; yield 2.8; G.shy = false; G.tween(G, 'chase', 1.3, 4.5); // 太阳往前追一段，教完退回去
    G.hud.lesson({ text: '点慢转', done: () => s.h < .52 && s.s < .45, after: '慢转好修，可太阳会追上来。点快转' }); yield () => !G.hud.les; G.puff = 0; G.tween(G, 'chase', 0, .8); G.ui.tell('gear'); yield 1;
  }
  G.shy = false; G.clock = true;

  // 二、红排松了：教点工具、点坏处。前半分钟只坏一处
  make('Screw', 0); A.burst(); yield .4; if (once('fix')) { say('它歪着晃，先拧紧！'); yield 1.6; mate('点扳手，再点亮圈。'); G.ui.tell('fix'); } else say('它歪着晃，拧紧！'); yield clear; yield 1.1;
  make('Brush', 1); say('刷子断了！'); if (luck()) { yield 3; yield* next('Skew', 2); }
  // 手快修完刷子，就接着漏油。保护期只限制并发，不再强制玩家等到第 30 秒。
  yield at(1); yield () => H || G.time >= 30 || clear();
  yield* next('Leak'); A.burst(); yield gap();
  yield () => H || G.time >= 30 || clear();
  G.hush = false; yield* next('Slip', 1); say('油管裂了，滴到黄排上了！'); if (luck()) { yield gap(); yield* next('Squeal', 2); }

  // 三、第一次齐停：灯没亮，是坏了
  yield at(2); yield within(9, clear); G.hush = true;
  const cable = new Plug();
  yield () => G.open_().length < (H ? 4 : 3) && G.apart(cable) >= GAP;
  G.brake(); const pl = add(cable); pl.mute = 2.6; yield 1.5; if (!pl.done) say('停了……找到了？', 'calm'); yield 1.5; if (!pl.done) say('灯没亮，是坏了！'); yield () => pl.done; A.roll(.8); G.hush = false; yield within(2, clear);

  // 四、绿排断线，继电器粘住
  const cut = yield* next('Cut'); yield .3; say('线看着都好！'); if (luck()) { yield gap(); yield* next('Screw', 0); }
  yield at(3); if (!easy()) { yield gap(); if (yield* next('Relay')) say('三排都在抖！'); } if (luck()) { yield gap(); yield* next('Squeal', 1); }

  yield () => cut.done;
  G.canStop = true; // 继电器是追击故障，跳过也不该卡在 NOON 的最后一格。

  // 五、第二次齐停：NOON，灯亮了，可离合还在发红。假的
  yield at(4); G.hush = true; G.clock = false; G.shy = true; G.brake(true); G.stow(); G.jam = true; yield 1.5; G.lampTo = 1; A.found(); say('找到了！NOON，正午！', 'joy'); G.fx.pop(V(...L.lamp, .1), 1.2); yield 2.5; say('等等，离合还在发红！', 'alert'); yield 2.4;
  say('它是被卡停的，答案是假的！'); G.lampTo = 0; s.q = [0, 0, 0]; for (let i = 3; i >= 0; i--) { s.got = i; A.lost(i); G.shake = 5; yield .3; } s.half = 1;

  // 六、拆主离合。哪一刻松压环，玩家定：先慢转退退热，旧片好冻
  G.clock = true; G.shy = false; s.hold = false; A.roll(.7); const cl = add(new Clutch()); yield 1.8; if (!cl.touched) say('得全停才能拆，拆开就往回溜！', 'alert'); let warned = 0; yield () => { if (s.open && s.base < 3 && !warned) { warned = 1; say('快，字母要溜光了！'); } return cl.done; };
  yield () => !G.rv;
  // 铜圈已经取出，插片演出与等输入时钟都停住，包括回溜和续命针。
  G.rejoining = true; G.clock = false; G.jam = false; s.slipping = false; s.h = .3;
  s.got = 1; s.q.fill(0); G.light(); G.body.fresh(0);
  G.tween(G.body, 'plateIn', 1, .55, () => { A.clang(.8); G.shake = 7; G.body.boss = null; });
  yield .8;
  G.locked = false; G.shy = false;
  if (once('mesh')) {
    say('新片装好了，点合上！', 'alert');
    G.hud.once('合上', () => G.ui.tell('mesh'));
    yield () => !G.hud.one;
  } else G.hud.hold(false);
  G.shy = true;
  for (const r of [0, 1, 2]) {
    G.body.meshRow(r); A.mesh(r); G.shake = 6 + r * 2;
    G.hud.buzz(30); yield .3;
  }
  s.open = false; s.slid = 0; G.clock = true; G.hush = false; G.shy = false; G.rejoining = false;
  say('三排都咬住了，转！', 'joy'); yield 1.6;

  // 七、黄排转不动：找缺齿的鼓
  const tooth = yield* next('Tooth'); yield .3; say('八个看着都一样！'); if (luck()) { yield gap(); yield* next('Skew', 0); }
  yield within(25, clear); if (s.lead > -1) s.brew = Math.max(s.brew, .8); // 换好齿轮歇两三秒就再来一处，不空等下一个字母
  yield at(6); yield gap(); const motor = yield* next('Motor'); say('三排都慢了！'); if (!easy()) { yield gap(); yield* next(['Brush 0', 'Screw 0']); }
  yield at(7); say('就差最后一格！', 'alert'); if (!easy()) { yield gap(); yield* next(['Screw 2', 'Slip 2', 'Relay']); } if (luck()) { yield gap(); yield* next('Bar'); yield gap(); yield* next('Squeal', 0); }

  yield () => motor.done && tooth.done;
  G.canFinish = true; // 真正换好新齿、装回碳刷，才会亮最后一格。

  // 八、第三次齐停：找到了，可灯一亮一灭。焊好，亮着不灭，才是真的
  yield at(8); G.hush = true; G.brake(true); G.stow(); if (H || s.t > 12) { G.flick = 1; const lp = add(new Lamp()); lp.mute = 2.6; yield 1.6; if (!lp.done) say('又停了，灯一闪一闪的！', 'alert'); yield () => lp.done; G.flick = 0; } else yield 1.3;
  G.clock = false; G.lampTo = 1; G.shy = true; A.found(); yield .8; say('PORT，海港！灯没灭！', 'joy'); yield 2.2; G.win(SOLVED);
}

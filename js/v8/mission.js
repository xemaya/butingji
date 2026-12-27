// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
// 小野开的是师傅那台车，后面追的是当年的渡鸦。几处大事按顺序来，每处都有来由；中间空着的时候，坏多少由水温和档位定（worse 挑一处，来得多快在 sim.js）
import { S as A } from './audio.js';
import { G } from './game.js';
import { WARN, LAP } from './sim.js';
import { V, sm } from '../kit.js';
import { Clamp, Core, Mud, Fan, Belt, Lead, Spring, Header, Bearing, Grease, Duct, Knock, Nut, Valve } from './faults.js';
import { BK } from './space.js';

const PHOTO = 'assets/v8/photo.webp', pick = (...a) => a[Math.floor(Math.random() * a.length)], leads = b => [0, 1, 2, 3].map(i => () => new Lead(b, i)), F = { // 每种故障能出在哪几处
  Clamp: [() => new Clamp(0), () => new Clamp(1)], Core: [() => new Core()], Mud: [() => new Mud()], Fan: [() => new Fan()], Belt: [() => new Belt()], Lead: [...leads(0), ...leads(1)], Spring: [() => new Spring()], Header: [() => new Header(0), () => new Header(1)], Bearing: [() => new Bearing()], Grease: [() => new Grease()],
};
const GAP = 56, MAX = { Belt: 2, Mud: 2, Grease: 2 }, ONCE = ['Clamp', 'Grease', 'Lead'], row = f => f instanceof Header || f instanceof Grease || f instanceof Lead && !f.b, count = f => G.count[f.constructor.name] || 0;
const opts = n => F[n].map(f => f()).filter(f => count(f) < (MAX[n] || 3) && !(G.m.lever > .5 && row(f)) && !G.faults.some(x => !x.done && x.constructor === f.constructor && x.view === f.view && (n !== 'Lead' && n !== 'Header' && n !== 'Clamp' || x.hole().distanceTo(f.hole()) < .3)) && G.apart(f) >= GAP); // 能放的地方：同一种一场最多三次，三步的最多两次；离别的坏处够远，手指点得开；近的一排停着的时候，那一排不再坏
const add = f => { G.count[f.constructor.name] = count(f) + 1; G.last = f; return G.add(f); };
export const make = n => { const L = opts(n); return L.length ? add(pick(...L)) : null; };
// 随水温来的那些：一步、两步、三步的岔开，也不和上一处用同一件工具起头
export const worse = () => { const p = G.last, L = ['Clamp', 'Mud', 'Core', 'Fan', 'Header', 'Lead', 'Bearing', 'Belt', 'Grease'].flatMap(n => { const q = opts(n).filter(f => G.hard || count(f) < (ONCE.includes(n) ? 1 : 2)); /* 标准里同一种别老来：这三样剧情里还要用 */ return q.length ? [[q, q[0].steps.length, q[0].steps[0].k]] : []; }), a = L.filter(q => !p || q[1] !== p.steps.length && q[2] !== p.steps[p.steps.length - 1].k), b = a.length ? a : L.filter(q => q[2] !== (p && p.steps[0].k)), c = b.length ? b : L; return c.length ? add(pick(...pick(...c)[0])) : null; };
// 随水温来的坏处，小野喊的话：[这一种本局头一回, 第二回起]。add 里已经先数过这一处了，所以头一回是 1
const CRY = { Clamp: ['水管松了！', '水管又松了！'], Core: ['水箱裂了！', '水箱又裂了！'], Mud: ['一脸泥！', '又是一脸泥！'], Fan: ['轮胎皮卷进风扇了！', '又卷进轮胎皮了！'], Header: ['排气管松了！', '排气管又松了！'], Lead: ['点火线断了！', '点火线又断了！'], Bearing: ['沙子进轴承了！', '又进沙子了！'], Belt: ['水泵停了！', '水泵又停了！'], Grease: ['见火就着，快吸走！', '又漏了，快吸走！'] };
export const cry = f => CRY[f.constructor.name][+(count(f) > 1)];
const over = f => () => f.done, clear = () => () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等 sec 秒

export function* mission() {
  const H = G.hard, s = G.sim, T = G.ui.told, first = k => !H && !T[k], say = (t, m) => G.yell(t, m), mate = (t, m = 'alert') => { if (!H) G.say(t, m); };
  const next = function* (n) { let t = 0; yield d => G.open_().length < s.cap && (opts(n).length || (t += d) > 5); s.roll(); return make(n); }; // 同时最多坏几处看档位：加速三处（严苛四处），减速一处；五秒都没地方放就跳过这一处
  const lull = function* (sec) { yield within(H ? 5 : 40, () => G.open_().length < 2); yield sec; }; // 两件大事中间喘口气。这时候坏多少，看水温

  G.mile = 1;
  // 一、开场：师傅当年输在这里，后面就是当年那个人。第一次才放，重玩直接开始
  G.shy = first('gas'); G.hush = true;
  G.unlit = !T.open; // 说到渡鸦以前，它的灯没开
  if (!T.open) {
    G.hud.call([{ who: 'mate', text: '师傅当年就输在这条赛道。', mood: 'calm', img: PHOTO }, { who: 'mate', text: '最后一圈，发动机炸了。', mood: 'calm', img: PHOTO }, { who: 'mate', text: '都说是师傅自己没修好。', mood: 'alert', img: PHOTO }, { who: 'partner', text: '后面那台，就是当年的渡鸦。', mood: 'alert', on: () => { G.near2 = 1; G.unlit = false; } }, { who: 'partner', text: '我替师傅跑完，你来修！', mood: 'alert' }], () => { G.near2 = 0; G.unlit = false; });
    G.ui.tell('open'); yield .1;
  } else { yield .9; say('渡鸦就在后面，看你的了！'); }
  yield .9;
  // 试一次键：先看着指针进红区，再点减速，看水温退、领先掉，再点回来
  if (G.shy) {
    mate('弯里减速，直道加速。'); s.hot = WARN + .03; yield 1; yield within(9, () => s.T > WARN + .015); G.shy = false;
const T0 = s.T, d0 = s.d; G.hud.lesson({ text: '水温红了，点「减速」降温', done: () => s.T < T0 - .2 && s.d < d0 - 5, after: '他追上来了。点「加速」' }); yield () => !G.hud.les; G.ui.tell('gas'); G.bends = 1; yield 1.2;
  }

  G.mile = 2;
  // 二、卡箍松了：教点工具、点坏处
  make('Clamp'); A.burst(); yield .5; if (first('fix')) { mate('点扳手，再点亮圈。'); G.ui.tell('fix'); yield clear(); yield 4; /* 头一回先让人修完这一处，再开始乱 */ } else say('水管松了！', 'panic'); G.hush = false; yield* lull(8);

  G.mile = 3;
  // 三、渡鸦撞上来：排气管松了，轮胎皮卷进风扇
  say('渡鸦冲上来了！', 'panic'); G.ram(.06, 1.7); yield 1.75; yield* next('Header'); yield .5; say('他撞我！', 'panic'); yield 1.6; yield* next('Fan'); say('轮胎皮卷进风扇了！', 'panic'); if (H) { yield 2; yield* next('Lead'); } yield* lull(9);

  G.mile = 4;
  // 四、被挤进沙地：泥沙糊住水箱，沙子进了轴承
  say('他把我往沙地里挤！', 'panic'); G.ram(.10, 1.2); yield 1.3; yield* next('Mud'); yield 2.5; yield* next('Bearing'); if (H) { yield 2; yield* next('Lead'); say('点火线断了！', 'panic'); yield 2; yield* next('Header'); } yield* lull(9);

  G.mile = 5;
  // 五、皮带断了，水泵停了；缸盖罩子震裂，漏了一摊油
  yield within(12, () => opts('Belt').length); if (yield* next('Belt')) say('水泵停了！', 'panic'); yield 3; if (yield* next('Grease')) say('见火就着，快吸走！', 'panic'); yield* lull(9);

  G.mile = 6;
  // 六、油门弹簧掉了，减不了速，水箱又震裂；水箱焊好了水温还在涨，漏的是罩子里面
  yield* next('Spring'); A.clang(.7); yield .3; say('减不了速了！', 'panic'); yield 2.4; if (yield* next('Core')) say('水箱震裂了！', 'panic'); if (H) { yield 2; yield* next('Header'); } yield* lull(5);
  yield within(40, clear()); G.hush = true; const dk = add(new Duct()); yield .5; say('外面没漏，水去哪了？', 'panic'); yield () => !dk.blind; G.hush = false; yield over(dk); yield* lull(4);

  G.mile = 7;
  // 七、气门断在缸里：找到是哪一缸，拧开缸盖停一排，切断，趁活塞下去夹出来。杆上套着一只不该有的铜圈。装回去不用玩家动手
  yield within(30, clear()); A.clang(1); G.shake = 14; G.hush = true; const kn = add(new Knock()); yield .7; say('找出是哪一缸！', 'panic');
  yield over(kn); s.hunt = H ? 0 : 30; yield 1.1; G.go('all', .7); yield .6; G.found = null; yield () => !G.open_().some(row) && [0, 1].every(i => G.apart(new Nut(i)) >= GAP); const nut = [0, 1].map(i => add(new Nut(i))); say(`${G.body.p.jk * 2 + 1}缸断了！拆盖就少四缸！`, 'panic');
  let warning=0;
  yield dt=>{
    if(!H && warning<1.9 && (warning+=dt)>=1.9 && !nut.some(f=>f.done) && !G.cur)
      mate('先拉开距离，再动扳手。');
    return nut.every(f=>f.done);
  };
  yield .25; G.tween(G.m, 'open', 1, .7); G.headOpen = true; A.creak(); yield .5; const v = add(new Valve()); G.go('head', .8); yield .6; say('就靠四个缸撑着，快！', 'alert'); yield over(v);
  yield () => !G.rv; G.calm = true; const p = G.body.p, seat = G.body.seat(), PIN = BK(0, .1, 1.1, 1.3); let w = 0; yield d => { w += d / .30; p.fresh = w >= 1 ? 'in' : seat.clone().addScaledVector(PIN, 1 - sm(0, .9, w)); return w >= 1; }; A.seat(); yield .12; // 慢动作里新气门落位
  s.s = LAP - 20; /* 小地图收着的时候挪一下，回来正好赶上最后一圈 */ G.headOpen = false; G.tween(G.m, 'open', 0, .26); G.go('all', .8); A.creak(); yield .28; p.miss = false; p.fresh = null; for (const i of [0, 1]) { G.tween(G.m, 'nut' + i, 0, .16); G.spin -= 2; } A.clink(); yield .2;
  G.calm = false; s.hunt = 0; s.bank += 16; /* 装回去就往前窜一截 */ G.tween(G.m, 'lever', 0, .2); G.flash = .3; G.shake = 14; A.alive(); say('八个缸都回来了！', 'joy'); G.hush = false; yield 2.6;

  // 八、最后一圈：渡鸦贴上来又撞一下，水温也快到顶
  yield within(6, () => s.s < 9); const lap = s.lap + (s.s > LAP * .6 ? 1 : 0); G.mile = 8; say('最后一圈，他来了！', 'panic'); A.alarm(); s.gap = 32; s.hot = .82; yield 3; G.ram(.3, .9); yield 1; say('他又撞！', 'panic'); yield* next('Clamp'); yield within(8, clear()); yield 1.5; yield* next('Lead'); if (H) { yield 3; yield* next('Core'); } yield () => s.lap > lap; G.done = true; G.win();
}

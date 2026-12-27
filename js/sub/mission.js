// 一场的流程，八段。生成器：产出数字就等几秒，产出函数就等到它为真
// 船被人动过手脚，抛不掉压载铁，一直往下沉。前六段都在跟水抢，第七段四个舱一起涨，关门也不管用，第八段往上走
import { S as A } from './audio.js';
import { G } from './game.js';
import { ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { Flange, Rift, Pane, Fuse, Cell, Rope, Mud, Bearing, Can, Wall, Foam, Core } from './faults.js';

const KIND = { Flange, Rift, Pane, Fuse, Cell, Rope, Mud, Bearing, Can, Wall, Foam, Core }, HOME = { Fuse: ELEC, Cell: ELEC, Can: GAS, Wall: GAS, Bearing: MOTOR, Rope: PUMP, Mud: PUMP }, IMG = 'assets/sub/';
const count = n => G.count[n] || 0, busy = k => G.open_().some(f => f.k === k); // 一个舱同时只坏一处，亮圈不挤在一起
export const add = (n, k) => { G.count[n] = count(n) + 1; return G.add(new KIND[n](k)); };
const within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }, clear = () => !G.open_().length;

// 不关门的代价：水没过设备线几秒，或者从门洞冲进来的水够多，那个舱的设备就坏。这些是多出来的，不顶替后面该来的。标准一局最多三处，手上有空位才来
const HARM = [['Fuse', '水泡了接线盒，灯灭了！'], ['Can', '水淹了吸收罐！'], ['Bearing', '轴承泡了水，推不动了！'], ['Mud', '泥糊住滤网，泵没劲了！']];
export function harm(k) {
  const [n, t] = HARM[k]; if (G.hush || G.rise || count(n) > 2 || !G.hard && G.harmN > 2 || G.open_().some(f => f instanceof KIND[n])) { G.sim.spare(k); return; } if (G.open_().length >= G.cap || busy(k)) return;
  G.harmN++; G.sim.spare(k); add(n); G.jolt(5); A.flood(); G.yell(t, 'panic');
}

export function* mission() {
  const H = G.hard, s = G.sim, T = G.ui.told, one = !H && !G.ui.best.n, say = (t, m = 'panic') => G.yell(t, m), mate = (t, m = 'alert') => { if (!H) G.say(t, m); };
  const put = function* (n, wait = 0, k = HOME[n] ?? -1) { if (wait) yield wait; yield () => G.open_().length < (one && G.act < 3 ? 1 : G.cap) && !(k >= 0 && busy(k)); return add(n, k); }; // 满了就等修好一处再来。第一次玩，前两段一处一处来
  const lull = function* (sec = 2.5) { yield clear; G.act++; yield sec; }; G.act = 1;

  // 来电。第一次才放，重玩直接开始
  if (!T.open) {
    s.d += 60; G.hud.call([{ who: 'mate', text: '师傅的海图，就标着这里。', mood: 'calm', img: IMG + 'chart.webp' }, { who: 'partner', text: '铁盒捞到了，在机械臂上。', mood: 'calm' }, { who: 'partner', text: '压载铁甩不掉，船一直在沉。', mood: 'alert', on: () => { G.tween(s, 'd', s.d - 60, 3); A.groan(1); } }, { who: 'partner', text: '下水前，有个生面孔修过它。', mood: 'alert', img: IMG + 'photo.webp' }, { who: 'partner', text: '再沉一千二百米就压溃，快修！', mood: 'panic' }], () => { });
    G.ui.tell('open'); yield .1; s.d = 1200;
  } else yield 1.2;

  // 一、推进舱接头漏。第一次先教关门、开门：看着水漫过门槛，关上，再打开
  s.lv[MOTOR] = .30; const f1 = add('Flange', MOTOR); A.burst();
  if (!H && !T.door) {
    G.still_ = f1.blind = true; /* 先学开门、关门，学完才让点漏的地方 */ G.tween(s.lv, MOTOR, .60, 1.4); yield .5; mate('水过黄线，就漫到隔壁。'); yield 2.6;
    s.shutT = 0; G.hud.lesson({ text: '水要漫过去了。点「关门」挡水', done: () => s.shutT > 3.4, after: '关久会憋气。点「开门」抽水换气' }); yield () => s.shut; yield .5; say('水关住了，泵也抽不到。', 'alert'); yield () => !G.hud.les && !s.shut; G.ui.tell('door'); yield 1.4; G.still_ = f1.blind = false; for (let k = 0; k < 4; k++) { s.wetT[k] = s.wash[k] = 0; } // 教学里漫过去的不算数
  } else yield .6;
  if (!H && !T.fix && !f1.done) { mate('先点扳手，再点漏的接头。'); G.ui.tell('fix'); } yield* lull(H ? 2 : 3);

  // 二、擦到岩壁，配电舱裂了；堵上以后，泡过水的接线盒烧了保险
  yield* put('Rift', 0, ELEC); say('擦到岩壁了，配电舱裂了！'); A.alarm(); yield 1.9; if (!s.shut && !T.rift) { mate('裂了！先关门！', 'panic'); G.ui.tell('rift'); }
  if (H) yield* put('Mud', 2); yield 1; if (!count('Fuse')) { yield* put('Fuse'); say('接线盒进水了！'); } yield* lull();

  // 三、泵吸进一截拖网绳，气舱又漏一处：泵抽不动，开门没好处，关着等，可气有限
  yield* put('Rope'); say('泵吸进一截拖网绳！'); yield* put('Flange', 4, GAS); if (H) yield* put('Can', 3); else if (G.time < 75 && !count('Mud')) { yield* put('Mud', 2); say('绳子带进来的泥，糊住滤网了！', 'alert'); } yield* lull();

  // 四、电机轴承进了海水；气舱的内层裂了，外面看不见
  yield* put('Bearing'); say('轴承进水了！'); if (!H) yield clear; yield 1.5;
  yield* put('Wall'); say('没看见漏，气跑哪去了？', 'alert'); if (H) yield* put('Rope', 4); yield* lull();

  // 五、又撞一次：气舱裂，泵舱漏，泡过水的电池起火
  yield* put('Rift', 0, GAS); say('又撞上了，气舱裂了！'); A.alarm(); yield* put('Flange', 4, PUMP); yield* put('Cell', 4); say('电池泡过水了！'); if (H) yield* put('Bearing', 4); yield* lull();

  // 六、一块浮力块进了水；吸收罐用满了。走得慢的人不来浮力块
  if (H || G.time < 170) { yield* put('Foam'); yield .5; say('扶不正了！'); if (H) { yield* put('Fuse', 4); yield* put('Mud', 3); } yield clear; yield 1.5; }
  yield* put('Can'); say('换不动气了！', 'alert'); yield* lull();

  // 七、变故：四个舱一起涨，关门也不管用。主阀里顶着一只铜圈；拆盖以前先把气换够
  G.hush = true; const c = add('Core'); A.alarm(); yield .8; say('没看见漏，水是哪来的？'); yield () => c.st > 0; if ((s.shut || s.air > .4) && c.st < 2) mate('先开门透气，再拆阀盖。'); yield () => c.done; yield () => !G.rv;
  yield .5; A.seat(); yield .35; G.rise = true; A.release(); G.shake = 16; G.tween(G.m, 'iron', 1, 1.8); yield 1; G.black = false; G.flash = .25; G.tween(G.m, 'lever', 0, .3); yield .5; G.tween(G.m, 'open', 0, .8); say('浮起来了！堵住漏水就能出水。','joy'); G.hush = false; G.act++; for (let k = 0; k <= CREW; k++) s.spare(k); yield 3;

  // 八、往上走，压差变小：观察窗的压圈松了，推进舱的旧伤又裂开
  if (!H) yield within(12, () => s.lv[CREW] < .30); yield* put('Pane', 0, CREW); say('玻璃边上在渗水！'); if (H || G.time < 230) { yield* put('Rift', 5, MOTOR); say('推进舱的旧伤裂了！'); } if (H) yield* put('Can', 3); else if (G.time < 200) yield* put('Flange', 2, ELEC); yield clear; say('不漏了。看，天亮了！','joy'); yield 3.5; G.win();
}

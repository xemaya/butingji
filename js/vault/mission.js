// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
// 小野从头到尾在里面喊，小机器人只说怎么修、铜圈和收尾。每处毛病都有来由：排风吹来的灰、你震的、外面的人干的
import { S as A } from './audio.js';
import { G } from './game.js';
import { TUNE } from './sim.js';
import { SHIFT } from './tools.js';
import { Bolts, Clock, Vent, Pipe, Spring, Damper, Shaft, Wire, Link, Last, Back } from './faults.js';
const SCENE = 'assets/vault/scene.webp', over = f => () => f.done, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }, clear = () => !G.faults.some(f => !f.done && !f.main && !f.spare), cnt = n => G.count[n] || 0;
const bolts = to => { if (Math.min(to, G.sim.all) <= G.sim.out + .01) return { done: true }; const r = G.faults.find(f => f.main && !f.done); if (r) { r.to = Math.max(r.to, to); return r; } return G.add(new Bolts(to)); };
const clock = () => { const k = cnt('Clock') % 2 ? 2 : 0; if (G.has('Clock')) return; G.add(new Clock(k)); G.yell(cnt('Clock') > 1 ? '灰又进了一只钟！' : '灰进钟里了，栓退得慢！', 'alert'); }, vent = () => { if (G.has('Vent')) return; G.add(new Vent()); G.yell(cnt('Vent') > 1 ? '又吸上来一沓钞票！' : '钞票吸到风口上了！', 'alert'); };
// 省气加起来每满二十六秒，来一处风口或者钟，两种轮着来
export const more = () => { const s = G.sim; if (s.pool < TUNE.spare || !G.hard && (G.time < 30 || G.time > 170) || G.open_().length >= G.cap || G.cur || G.sayT < 2.5) return; s.pool = 0; const v = cnt('Vent') <= cnt('Clock') - 1; if (v ? cnt('Vent') < 2 + G.hard : cnt('Clock') < 2 + G.hard) v ? vent() : clock(); };

export function* mission() {
  const H = G.hard, s = G.sim, T = G.ui.told, first = k => !H && !T[k], mate = (t, m = 'alert') => { if (!H) G.say(t, m); };
  // 一、来电：第一次才放。前三句配现场的图，门缝外面站着半个人影，没有人提
  G.shy = first('gas'); if (!T.open) {
    G.hud.call([{ who: 'partner', text: '封皮在你那，账本在我手上。', mood: 'joy', img: SCENE }, { who: 'partner', text: '这儿是鸦牌厂的金库。', mood: 'alert', img: SCENE }, { who: 'partner', text: '刚拿起来，门就自己关死了。', mood: 'alert', img: SCENE }, { who: 'mate', text: '里面的气，撑不过两分钟。', mood: 'alert' }, { who: 'partner', text: '我管排风，你快把门打开！', mood: 'alert' }], () => { }); G.ui.tell('open'); yield .1;
  } else { yield 1; G.yell('气不多了，快把门打开！', 'alert'); }
  yield .8;
  // 试一次键：气显示着在掉，但不真的扣；门抖得比平常快四倍，几秒就看得见
  if (G.shy) { const air = s.air; G.demo = true; G.yell('气掉得太快，点我开排风。', 'alert'); yield 2.2; G.shy = false; G.hud.lesson({ text: '点省气', done: () => s.q > .5, after: '气省了，门抖起来了。点别抖' }); yield () => !G.hud.les; G.ui.tell('gas'); yield within(3, () => s.q < .12); mate('抖过红线，玻璃会裂。', 'calm'); yield .9; s.air = air; s.st = s.onT = s.pool = s.onAll = 0; G.demo = false; }

  // 二、退头两根：学会点工具、轻拧、冲击
  const a = bolts(2); yield .4; if (first('fix')) { mate('先点扳手，再点亮圈。'); G.ui.tell('fix'); } yield () => s.out >= 1 || a.done; if (first('hit')) { mate(SHIFT === 'tap' ? '再点扳手会冲，快，但是震。' : '画快更省时间，但门会抖。'); G.ui.tell('hit'); } yield over(a); yield 1;
  // 三、排风把灰吹进钟里
  clock(); yield 2.5;
  if (!H) yield () => !G.has('Clock') || G.time >= 30;
  const b = bolts(4);
  if (first('coast') && !G.coasts) { mate('听见咔嗒松手，多退一根。'); G.ui.tell('coast'); }
  yield over(b); yield within(20, () => !G.has('Clock')); yield .8;
  // 四、门一震，气管的旧缝开了
  G.jolt = .6; const leak = G.add(new Pipe()); G.yell('气管震开了，在漏气！'); if (H) { yield 2; vent(); } yield 2.5; if (!H) yield () => leak.done || G.time >= 30; G.hush = false; const c = bolts(5); yield () => c.done && clear(); yield 1;
  // 五、有根栓里的弹簧断了：外面看不出，关了排风也静不下来
  G.hush = true; const d = G.add(new Spring()); G.jolt = .5; yield .5; G.yell('风都关了，门怎么还在抖？', 'alert'); yield over(d); yield .8; G.hush = false; const e = bolts(7); yield () => e.done && clear(); yield .8;
  // 六、轴烧红，或者缓冲缸漏干，一局来一样；严苛两样都来
  const one = G.hits > 6 ? 0 : G.hits < 2 ? 1 : Math.random() < .5 ? 0 : 1, kind = i => { if (i) { G.add(new Damper()); mate('缓冲没油，门静不下来。'); } else { G.add(new Shaft()); mate(G.hits < 2 ? '摇了这么久，轴都红了。' : '冲得太猛，轴都红了。'); } }; kind(one); if (H) { yield 2; G.add(new Pipe()); G.yell('气管又震开了！'); yield 6; kind(1 - one); } yield 2.5; const f = bolts(8); yield () => f.done && clear(); yield 1.2;

  // 七、变故：手没动，玻璃也没坏，左边那根备用栓自己弹出来。外面有人在拉，歇着也会被拉一下
  G.hush = true; G.host.home(); yield within(4, () => s.q < .3); G.pop(); G.jolt = 1.3; G.hud.buzz([40, 30, 80]); s.q += .12; yield .7; G.yell('我没碰，栓自己弹出来了！'); yield 2.3; const w = G.add(new Wire()); mate('玻璃没坏，有人在外面拉。'); yield over(w); mate('断了，弹不出来了。', 'joy'); yield 1.6;
  const k = G.add(new Link()); mate('烧红连杆，踩拍敲能退栓。'); yield over(k); yield .6; G.hush = false; const g = bolts(10); yield () => g.done && clear(); yield .8;
  // 八、外面的人砸气管
  A.clang(1); G.jolt = 1.1; G.add(new Pipe()); G.yell('外面在砸气管！'); if (H) { yield 2.5; clock(); } yield 3; const m = bolts(12); yield () => m.done && clear(); yield .5; const n = bolts(s.all - 3); yield () => n.done && clear(); yield .8; G.yell('没动静了，那人跑了。', 'calm'); yield 2;

  // 九、最后三根：玻璃片是唯一的保险，得自己取下来。拨齿后面套着一只铜圈
  G.hush = true; yield clear; const z = G.add(new Last()); mate('拨齿在玻璃后面，卡住了。'); yield () => z.done && !G.rv; yield .5; G.add(new Back()); const y = bolts(s.all); mate('装回玻璃，还是直接摇？'); yield 2.4; G.yell('气不多了，你来定！', 'alert'); yield over(y); yield .4; G.win();
}

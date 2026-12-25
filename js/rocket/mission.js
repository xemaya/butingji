// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真。快慢跟着火箭走：飞到哪一段，出哪一段的事
import { S as A } from './audio.js';
import { G } from './game.js';
import { TUNE } from './sim.js';
import { Flange, Frost, Seam, Tube, Shake, Clog, Press, Rotor } from './faults.js';

const clear = () => () => !G.open_().length, pick = (...a) => a[Math.floor(Math.random() * a.length)], over = f => () => f.done || f.dead, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等 sec 秒
// 空档里随便坏一处：和上一处不同，离正坏着的够远
const any = () => { const L = [() => new Flange('K'), () => new Flange('H'), () => new Tube('a'), () => new Tube('b'), () => new Shake(), () => new Clog(), () => new Press(), () => new Seam(pick(0, 2))].map(f => f()).filter(f => f.constructor.name !== G.lastF && G.can(f)); return pick(...L); };

export function* mission() {
  const H = G.hard, s = G.sim, N = !H && !G.ui.best.n, tip = (t, m = 'alert') => { if (!H) G.say(t, m); }, add = f => (G.lastF = f.constructor.name, G.add(f)), put = function* (mk, sec = 12) { let f = mk(); yield within(sec, () => G.can(f)); return G.can(f) ? add(f) : null; };
  const freeze = (k, v, as) => { s.ice[k] = Math.max(s.ice[k], v); G.as[k] = as || null; }; // 哪个阀先冻上、第一眼看到的是什么症状
  const fill = function* (v) { while (s.v < v) { yield within(H ? 3 : 3.5, () => s.v >= v); if (s.v >= v - .01) break; const f = any(); if (f) add(f); yield H ? within(4, clear()) : clear(); } };
  yield 2; G.say('点火器坏了，关了就点不着。'); yield 3.4; if (N) { tip('左上角到零，就到不了轨道。'); yield 3.4; }

  // 一、一处接头。第一次玩，前半分钟只坏一处
  G.jolt(.5); yield .3; add(new Flange(pick('K', 'H'))); yield 1; if (N) tip('先点亮着的工具，再点亮圈。'); if (H) { yield 2.5; add(new Clog()); } yield clear(); yield N ? 2.5 : 2; if (N) { add(new Clog()); yield clear(); yield within(8, () => G.time > 30); }

  // 二、冷的一头开始长冰
  s.frost = 1; const k = pick(0, 1); freeze(k, .43); yield within(6, () => G.has(Frost)); yield .8; if (N) { tip('冰长满了，阀就冻死。'); yield clear(); yield 1.5; } else yield H ? 1.5 : 3;
  yield* put(() => new Tube(pick('a', 'b'))); yield .8; if (N) tip('管断了，这一段壁很快就红。', 'panic'); if (H) { yield 3; yield* put(() => new Shake()); } yield clear(); yield* fill(.16);

  // 三、壁反复裂，病根在冷却阀的冰
  freeze(2, .62, '喷管发红'); s.T[1] = Math.max(s.T[1], .5); yield 1.2; const c = yield* put(() => new Seam(1)); let told = 0; yield H ? 3 : 7; yield* put(() => new Press()); yield () => { if (!told && c && c.done && s.T[1] > .6 && G.has(Frost) && s.ice[2] > .4) { told = 1; tip('壁还在红，先化冷却阀的冰。'); } return clear()(); }; yield* fill(.34);

  // 四、推力在掉，像漏燃料，其实是阀冻住了；再加一处抖动和断管，引出加冷
  freeze(pick(0, 1), .60, '推力在掉'); G.jolt(1); yield 2; yield* put(() => new Shake()); yield H ? 2 : 5; yield* put(() => new Tube('b')); G.cool1 = 1; yield 2; tip('壁太红就点加冷，费燃料。', 'panic'); yield clear(); yield 1.5; yield* put(() => new Clog()); if (H) { yield 2; yield* put(() => new Flange('K')); } yield clear(); yield* fill(.52);

  // 五、断叶的泵：停不停、什么时候停，自己定
  const r = new Rotor(pick(0, 1)); yield within(40, () => G.can(r)); if (G.can(r)) add(r); else r.dead = true; freeze(2, .40); A.alarm(); yield 1; tip('停泵修，冷却减半，先看壁温。', 'panic'); yield H ? 5 : 9; if (H) { yield* put(() => new Tube(pick('a', 'b'))); yield 4; freeze(2, .55); } else yield within(14, over(r)); yield* put(() => new Flange(pick('K', 'H'))); yield clear(); yield* fill(.74);

  // 六、最后一段，什么都来，修不完也能冲进去
  G.say('快到了，撑住。', 'alert'); freeze(pick(0, 1), .55); freeze(2, .44); G.jolt(1.4); yield* put(() => new Flange(pick('K', 'H'))); yield H ? 2 : 5; yield* put(() => new Shake()); yield H ? 3 : 6; yield* put(() => new Tube(pick('a', 'b'))); if (H) { yield 4; yield* put(() => new Press()); } yield within(H ? 10 : 25, clear()); yield 2; yield* fill(9);
}

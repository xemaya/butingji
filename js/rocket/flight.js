// 飞到哪一段出哪件事。生成器：产出数字就等几秒，产出函数就等到它为真。游戏和 tools/rocket-cases.mjs 走的是同一份
// s 是 Sim。h 是机器那边：busy() 坏着几处  has(哪种, 哪里)  n(哪种) 出过几次  add(哪种, 哪里) 放不下返回空  jam(k) 把第 k 个阀冻死  on(名字) 到了这件事，喊话、配声音
import { CARD } from './sim.js';
export function* flight(s, h) {
  let last = s.t; const at = v => () => s.v >= v, calm = n => () => h.busy() <= n || s.t - last > s.late, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // calm：坏处少下来，或者等够了
  const go = function* (v, n, next) { s.next = next; yield at(v); yield calm(n); last = s.t; }, put = function* (k, z) { let f = null; yield within(8, () => !!(f = h.add(k, z))); return f; };
  // 一、起飞震松接头
  yield* put('Leak'); h.on('leak'); s.quiet = false;
  // 二、上阀结冰
  yield* go(.07, 0, 2); if (!h.n('Ice')) { s.ice[0] = Math.max(s.ice[0], CARD + .01); if (yield* put('Ice', 0)) h.on('ice'); }
  // 三、一台泵在抖，夹出半片叶子；另外半片打断喷喉的冷却管
  yield* go(.14, 0, 4); const p = yield* put('Pump'); h.on('pump'); s.next = 1; if (p) yield () => p.done; h.on('half'); last = s.t; yield* go(.25, 1, 1); if (!h.has('Tube') && (yield* put('Tube', 1))) h.on('tube');
  // 四、变故：下一次点降温没反应，冷却管里堵了
  yield* go(.38, 0, 4); s.armed = s.quiet = true; yield within(s.cool ? 2.5 : 12, () => s.stuck); if (!s.stuck) s.block(); h.on('block'); let c = null; yield () => !!(c = h.add('Clog')); yield () => c.done; s.clear(); h.on('clear');
  // 五、刚才最红的喷喉裂了
  yield* go(.50, 1, 2); if (!h.has('Seam', 1) && !h.has('Hole', 1) && (yield* put('Seam', 1))) h.on('seam');
  // 六、火偏了，半片卡在点火口。要拿出来，得先关火
  yield* go(.58, 1, 3); yield () => h.busy() < s.cap; s.tilt(); h.on('tilt'); yield () => !!h.add('Port'); yield () => s.lit > 0; h.on('lit');
  // 七、停火那会儿下阀冻死；点火又震松接头；快到了，喷管的管子断了
  yield 2; yield () => h.busy() < s.cap || h.has('Ice',1); h.jam(1); h.on('jam'); last = s.t;
  yield* go(.76, 1, 0); if (!h.has('Leak') && h.n('Leak') < 3 && (yield* put('Leak'))) h.on('leak2');
  yield* go(.88, 1, 1); if (!h.has('Tube') && h.n('Tube') < 3 && (yield* put('Tube', 2))) h.on('tube2'); s.next = -1;
  yield at(1);
}
// 等的规矩：wait 是正在等的那一个
export function runner(gen) { let wait = null, end = false; return d => { while (!end && (!wait || wait(d))) { const r = gen.next(); if (r.done) { end = true; break; } if (typeof r.value === 'number') { let t = r.value; wait = q => (t -= q) <= 0; } else wait = r.value; break; } return end; }; }

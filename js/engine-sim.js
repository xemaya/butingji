// 星形发动机的几个小数：哪只缸在哪边、每种坏处多要紧、每帧记账用的空表。飞行在 engine-flight.js
// 1 号缸在正上方，算 -1；2 3 4 5 号在画面右边，算 1；6 7 8 9 号在左边，算 0
export const side = k => k ? k < 5 ? 1 : 0 : -1;
// 每种坏处多要紧。先修哪处、输了怪哪处，都看它
export const COST = { Union: 1.2, Wet: 2, Plug: 2.5, Fire: 3, Seam: 2.25, Flood: 1.75, Valve: 2.25, Rod: 2.25, Core: 1.2 };
// d 坏处加起来多要紧，shake 多抖，power 响着几成，sag 每秒多掉几米，hot 烫得快几倍，dead 停机，hold 停在原地
export const blank = () => ({ d: 0, shake: 0, power: 1, sag: 0, hot: 1, dead: false, hold: false });

// 雪岭上同屏最多四个标记，彼此至少隔一个缸。只在可用缸变化时选一次。
// 结果按九位掩码存，短暂压掉教学圈、进入热警再恢复，不会把空画面当成旧结果。
const ringSets = [];
const ringCache = [Object.freeze([])];
export function plugRings(mask) {
  if (ringCache[mask]) return ringCache[mask];
  if (!ringSets.length) {
    for (let bits = 1; bits < 512; bits++) {
      if ((bits & (bits << 1)) || (bits & 257) === 257) continue;
      const slots = [];
      let l = 0, r = 0, lower = 0;
      for (let k = 0; k < 9; k++) if (bits & (1 << k)) {
        slots.push(k);
        if (side(k) === 0) l++;
        if (side(k) === 1) r++;
        if (k === 4 || k === 5) lower++;
      }
      const weight = Math.min(2,r) + Math.min(2,l) + Math.min(r,l) - .1 * lower;
      ringSets.push({bits, slots:Object.freeze(slots), weight});
    }
    ringSets.sort((a,b) => b.weight - a.weight);
  }
  const chosen = ringSets.find(q => (q.bits & mask) === q.bits);
  return ringCache[mask] = chosen?.slots || ringCache[0];
}

// 只在本机隔离的浏览器页面执行。打开 cipher.html?phone#full-0，开发控制台中：
// const checks = await import('/tools/bot-cipher-regression.js'); await checks.run();
// 直接从场景与手势读取，不改进度、不替玩家修任何一处。
import './bot-cipher.js';
import * as Faults from '../js/cipher/faults.js';
import { GAP } from '../js/cipher/mission.js';
const assert = (ok, what) => { if (!ok) throw new Error(what); };

export async function clutch(first, hard) {
  const { G, UI, frame } = window.JH, h = G.hud;
  const r = await window.bot({
    first, hard, gear: 'smart', think: 1.1, hold: true,
    until: g => g.sim.half && g.sim.got === 1 && (h.one || h.les || !g.sim.open),
  });
  assert(r.end === 'stop', '没有到达离合接回阶段');
  const snap = () => ({ time: G.sim.t, base: G.sim.base, slid: G.sim.slid, key: h.one?.text, veil: !!h.les });
  const wait = n => { for (let i = 0; i < n; i++) { frame(1 / 60, false); UI.frame(1 / 60); } };
  const start = snap();
  assert(!start.veil && G.word[5] === 'O' && G.on_(5) && !G.on_(4), '离合后有遮罩或第五枚铜圈显示在错误的位置');
  if (!first || hard) {
    assert(!start.key && G.clock && !G.rejoining, '重玩或严苛仍要求手动确认');
    return { first, hard, start };
  }
  assert(start.key === '合上', '首局没有单次合上键');
  wait(300); const after = snap();
  assert(start.time === after.time && start.base === after.base && start.slid === after.slid, '等输入时还在扣秒或回滑');
  h.tapPal(); wait(120);
  assert(!h.one && !G.rejoining && G.clock && !G.sim.open && G.sim.t < start.time, '没能重新接回三排');
  return { first, hard, start, after };
}

// 枚举当前窗口下的候选位置。特写时的钳口跟手，放置时测的则是全景固定坏点。
export function spacing() {
  const { G, UI } = window.JH, h = G.hud, candidates = [];
  window.JH_HOLD = true;
  UI.go(false); h.endCall(true); h.room(); G.ct = 1; G.camera(.02);
  for (const k of ['Screw', 'Brush', 'Skew', 'Squeal']) {
    for (const r of [0, 1, 2]) for (let c = 2; c < 8; c++) candidates.push(new Faults[k](r, c));
  }
  for (const k of ['Motor', 'Relay', 'Plug', 'Leak', 'Bar']) candidates.push(new Faults[k]());
  for (let i = 0; i < 10; i++) candidates.push(new Faults.Cut());
  for (let c = 2; c < 8; c++) candidates.push(new Faults.Tooth(c));
  for (let r = 0; r < 3; r++) candidates.push(new Faults.Slip(r));
  const points = f => f.nut ? [f.pos, f.nut] : f.L || (f.stop && f.off ? [f.pos, f.a()] : [f.hole()]);
  const px = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  let min = Infinity, checked = 0, missed = 0;
  for (const a of candidates) for (const b of candidates) {
    if (a.constructor === b.constructor) continue;
    G.faults = [a];
    if (G.apart(b) < GAP) continue;
    checked++;
    for (const x of points(a)) for (const y of points(b)) min = Math.min(min, px(G.scr(x), G.scr(y)));
    if (a.blind || b.blind) continue;
    G.faults = [a, b]; h.tool = [].concat(b.need())[0];
    const from = G.scr(a.a()), to = G.scr(b.a());
    // 故意拿着邻件需要的工具，朝邻件误偏 12px 和 18px。
    for (const d of [12, 18]) {
      const q = d / px(from, to);
      if (G.find(from.x + (to.x - from.x) * q, from.y + (to.y - from.y) * q) !== a) missed++;
    }
  }
  G.faults = []; h.tool = -1;
  assert(checked && min >= h.REACH && missed === 0, '坏点太近或误选邻件');
  return { width: G.w, height: G.h, checked, min, missed };
}

export async function run() {
  const hold = window.JH_HOLD;
  try {
    const gap = spacing(), motor = await window.motorCase(8);
    assert(motor.passed, '电机迟到后仍卡在第七格');
    const first = await clutch(true, false), replay = await clutch(false, false), hard = await clutch(false, true);
    return { gap, motor: { passed: motor.passed, blocked: motor.blocked, idleSeven: motor.idleSeven }, first, replay, hard };
  } finally {
    window.JH.G.menu(); window.JH_HOLD = hold;
  }
}

// 一场短篇的底子，和几场共用的标记（留着别堵、反着拧）。开场新建一个，输了、赢了、换场都整个丢掉，什么都不留到下一场
// 每场写自己的：run 流程  step 每帧推这场的规则  want 该不该换门  judge 怎么算输  mark 打完给几成
import { THREE } from '../kit.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { RED, LINE } from './sim.js';

export class Story {
  constructor(o) {
    Object.assign(this, { goal: o.goal, progress: 0, gauge: null, fail: '', tilt: 0, advice: '', talk: true, deep: 760, root: new THREE.Group() }, o.set); this.id = o.id;
    G.boat.root.add(this.root); const s = G.sim; s.hang = true; s.d = this.deep; // 这几场船停在沟边，不往下沉
  }
  drop() { this.root.removeFromParent(); this.root.traverse(m => { m.geometry && m.geometry.dispose(); for (const q of [].concat(m.material || [])) { q.map && q.map.dispose(); q.dispose(); } }); }
  // 教过没有，只记在这一场自己名下
  told(k) { return !!G.ui.told[this.id + k]; } tell(k) { G.ui.tell(this.id + k); }
  // 头一回教怎么修：先点工具，再点坏处。一咬上就收掉，见 bitten
  hint(tool, text = '先点扳手，再点漏水处。') { if (G.hard || this.told('fix')) return; this.tell('fix'); if (G.cur) return; /* 已经在修了，不用教 */ G.say(text, 'alert'); G.hud.flash(tool, 'ask'); this.tipT = 9; }
  bitten() { if (this.tipT > 0 && !G.hud.pals) G.hud.sayT = 0; this.tipT = 0; }
  teach(k, f) { if (G.hard || this.told(k)) return; this.tell(k); f(); }
  jet() { return null; } unlit() { return false; } // 水柱换个样子、这个舱的灯灭着
  get leave() { return '别堵，这处留着！'; } mute(f) { return this.later(f); } later(f) { return !!f.later && G.cur !== f && f.later(); } // mute 这处这会儿先别碰，不画圈、不闪工具；later 还没轮到它，连牌子也不挂（故障自己带一个 later 函数，真就是还没到）；tip 盖过手势提示的一句
  get solo() { return false; } get tie() { return false; } // solo 眼下只有一件事，别的都不许催；tie 几处一起坏，先救哪个让玩家自己看：不挂牌，几个圈一样亮
  step() { } camera(q) { return q; } paint() { } mini() { } closing() { return false; }
  // 该换门了没有：键跟着闪。0 不用换，1 该关，2 该开
  want() { const s = G.sim, big = G.e.leak.some((q, k) => q > .05 && s.lv[k] > (q > .1 ? .12 : .40)); return s.shut ? s.air > .72 || !big && s.shutT > 2 && (s.air > .3 || Math.max(...s.lv) > .3) ? 2 : 0 : s.air < .40 && big ? 1 : 0; }
  // 手上正修着，键就不催，一次只管一处。除非再不换就要输：老周喊“憋不住了”的时候，键一定跟着闪
  urgent(w) { const s = G.sim; return w === 2 ? s.air > .82 : s.lv[4] > LINE - .08 && !s.shut; }
  get busy() { return !!(G.cur && !G.cur.done) || !!(this.only && !this.only.done); } // only：眼下只有这一处要紧
  words(w) { return w === 1 ? '挡住水' : w === 2 ? G.sim.air >= RED ? '要换气' : '抽水' : ''; } // 键旁边那几个字
  judge() { const s = G.sim; if (s.crewT > 3) return this.lose('crew', '水进了载人球'); if (s.faint >= 3) return this.lose('air', '门关得太久，憋倒了'); return false; }
  lose(why, text) { this.fail = text; G.lose(why); return true; }
  mark() { return { v: 1, note: '', miss: '' }; }
  // ok：这句话什么时候还算数，1 关门、2 开门，或者一个函数，见 game.js 的 heed
  shout(t, m = 'panic', ok) { G.yell(t, m, ok); if (m === 'panic') A.alarm(); }
  // ---- 留着别堵的漏口：头一处出现时挂牌讲一次，以后只留一个淡圈；伸手去点，那一处再亮出来说一句 ----
  aimed(f) { if (!f.keep) return; this.lamp_ = { f, t: 2.5 }; this.held_ = 1; this.shout(this.leave, 'alert', () => G.cur === f && !f.done); }
  tip(bit) { const f = bit || G.cur; return f && f.keep && !f.done ? { key: 'keep', tool: Math.max(0, G.hud.tool), text: '这处留着' } : null; } // 不教他怎么堵
  fade(dt) { const l = this.lamp_; if (l && l.t > 0 && (!G.cur || G.cur === l.f)) l.t -= dt; if (G.cur && G.cur.keep) for (const b of G.hud.tools) b.classList.remove('ask'); }
  keeps_(p, L) { for (const f of L) { if (!f || f.done || !f.keep || G.cur && G.cur !== f) continue; if (!this.held_ && f.t > .3) { this.held_ = 1; this.lamp_ = { f, t: 5 }; } const l = this.lamp_; keepMark(p, f, G.cur === f || !!l && l.f === f && l.t > 0); } }
}
export const toFix = f => () => !f.done && !f.dead && G.hud.grip.t !== f; // 叫人去修哪处：咬上了、修好了，话就收掉
// 留着别堵的漏口：平时一个细的、淡的蓝色虚线圈；lit 真，粗的双圈，全景时上面挂“留着”小牌
const HELD = '#4fd8ff', BACK = '#ffe14d';
function keepMark(p, f, lit) {
  const g = p.g, c = G.scr(f.hole()), r = G.cur ? 74 : Math.min(lit ? 27 : 20, G.h * (lit ? .075 : .07)); g.save(); g.lineDashOffset = -G.now * (lit ? 14 : 5); g.setLineDash(lit ? [9, 7] : [5, 6]);
  if (!lit) { p.arc(c.x, c.y, r); g.globalAlpha = .5; g.strokeStyle = '#0a100f'; g.lineWidth = 4.5; g.stroke(); g.globalAlpha = .8; g.strokeStyle = HELD; g.lineWidth = 2; g.stroke(); g.restore(); return; }
  for (const k of [0, 7]) { p.arc(c.x, c.y, r + k); p.ink(k ? 2.5 : 4, HELD); } g.restore(); if (G.cur) return;
  sign(p, '留着', c.x, c.y - r - 21, HELD);
}
// 挂在圈边上的小牌，几个字
export function sign(p, text, x, y, col) {
  const g = p.g; g.font = '800 13px "Noto Sans SC",sans-serif'; const w = g.measureText(text).width + 14; g.fillStyle = '#0d3a4c'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 21, 5); g.fill(); g.stroke(); g.fillStyle = '#eafaff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y);
}
// 拧死了要反着拧开：旁边画一道反向的弯箭头
export function backMark(p, f) {
  const g = p.g, t = G.now, c = G.scr(f.hole()), r = 96, a0 = -.35, a1 = -2.5, a = a0 + (a1 - a0) * (.5 + .5 * Math.min(1, (t * .9) % 1.3)); g.beginPath(); g.arc(c.x, c.y, r, a0, a, true); p.ink(8, BACK); const X = c.x + Math.cos(a) * r, Y = c.y + Math.sin(a) * r, u = a - Math.PI / 2; g.beginPath(); for (const k of [.55, -.55]) { g.moveTo(X, Y); g.lineTo(X - Math.cos(u + k) * 20, Y - Math.sin(u + k) * 20); } p.ink(8, BACK);
}
export const clear = () => !G.open_().some(f => !f.keep); // 该修的都修好了
export const within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到 f 为真，最多等这么多秒

// 一场短篇的底子。开场新建一个，输了、赢了、换场都整个丢掉，什么都不留到下一场
// 每场写自己的：run 流程  step 每帧推这场的规则  judge 怎么算输  mark 打完给几成。会走的船在 road.js 的 Voyage
import { THREE } from '../kit.js';
import { S as A } from './audio.js';
import { G } from './game.js';

const SEEN = new Set(); // 哪几场的开场白已经听过
export class Story {
  constructor(o) {
    Object.assign(this, { goal: o.goal, progress: 0, gauge: null, fail: '', help: '', tilt: 0, instruction: '', cine: false, root: new THREE.Group() }, o.set); this.id = o.id; G.boat.root.add(this.root); // cine：正在演，左手的键先灰着
  }
  // 场内如需按具体开局替换简报，只改本局副本。
  open() { const q = this.scene, c = G.hud.currentScene; if (q && c) G.hud.currentScene = { ...c, ...q }; }
  // 输了再来：听过的开场白不再说，直接到第一个决定；敲击、灯、漏水这些征兆照旧
  get old() { return SEEN.has(this.id); } seen() { SEEN.add(this.id); this.cine = false; }
  get meter() { return { record: 0 }; }
  // 三下敲击：听得见，也看得见。每响一下，敲的那处亮一下，推开一圈水纹。at 一个函数，给出敲在哪（世界坐标）
  knock(at, v = 1) { A.taps(v); this.kn = { t: G.now, at: [].concat(at) }; }
  get tap() { if (!this.kn) return 0; const t = G.now - this.kn.t; return Math.max(0, ...[0, .52, 1.04].map(d => t >= d ? Math.exp((d - t) * 6) : 0)); } // 刚敲完 1，一眨眼退到 0
  echo(p) { const q = this.kn; if (!q || G.now - q.t > 2.4) return; for (let i = 0; i < 3; i++) for (const [j, w] of [0, .16].entries()) { const u = (G.now - q.t - i * .52 - w) / .85; if (u <= 0 || u >= 1) continue; const c = G.scr(q.at[i % q.at.length]()); p.arc(c.x, c.y, 12 + 58 * (1 - (1 - u) ** 2)); p.ink(j ? 2 : 4.5 - 2.5 * u, '#ffe3a1', (1 - u) * (j ? .5 : .95)); } }
  drop() { this.root.removeFromParent(); this.root.traverse(m => { m.geometry && m.geometry.dispose(); for (const q of [].concat(m.material || [])) { q.map && q.map.dispose(); q.dispose(); } }); }
  // 教过没有：四场共一本账，在哪一场学会了，别的场就不再教
  told(k) { return !!G.ui.told['v2' + k]; } tell(k) { if (!this.told(k)) G.ui.tell('v2' + k); }
  aimed() { } bitten() { } jet() { return null; } unlit() { return false; }
  mute(f) { return this.later(f); } later(f) { return !!f.later && G.cur !== f && f.later(); } // later 还没轮到它，连牌子也不挂；mute 这会儿先别碰，不画圈、不闪工具
  get solo() { return false; } get tie() { return false; } // tie 几处一起坏，先救哪个让玩家自己看：不挂牌，几个圈一样亮
  tip() { return null; } fade() { }
  step() { } camera(q) { return q; } paint() { } mini() { } closing() { return false; }
  judge() { return false; }
  // text 输在哪，help 下回怎么办
  lose(why, text, help = '') { this.fail = text; this.help = help; G.lose(why); return true; }
  mark() { return { v: 1, note: '', miss: '' }; }
  // 说话都带着 ok：这句话眼下还算不算数。照做了、局面变了，气泡当场收掉
  shout(t, m = 'panic', ok) { G.yell(t, m, ok); if (m === 'panic') A.alarm(); }
}
export const toFix = f => () => !f.done && !f.dead && G.hud.grip.t !== f; // 叫人去修哪处：咬上了、修好了，话就收掉
// 挂在圈边上的小牌，几个字
export function sign(p, text, x, y, col, bg = '#0d3a4c') {
  const g = p.g; g.font = '800 13px "Noto Sans SC",sans-serif'; const w = g.measureText(text).width + 14; g.fillStyle = bg; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 21, 5); g.fill(); g.stroke(); g.fillStyle = '#eafaff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + .5);
}
// 要反着拧：旁边画一道反向的弯箭头
export function backMark(p, f) {
  const g = p.g, t = G.now, c = G.scr(f.hole()), r = 96, a0 = -.35, a1 = -2.5, a = a0 + (a1 - a0) * (.5 + .5 * Math.min(1, (t * .9) % 1.3)); g.beginPath(); g.arc(c.x, c.y, r, a0, a, true); p.ink(8, '#ffe14d'); const X = c.x + Math.cos(a) * r, Y = c.y + Math.sin(a) * r, u = a - Math.PI / 2; g.beginPath(); for (const k of [.55, -.55]) { g.moveTo(X, Y); g.lineTo(X - Math.cos(u + k) * 20, Y - Math.sin(u + k) * 20); } p.ink(8, '#ffe14d');
}
export const clear = () => !G.open_().length; // 该修的都修好了
export const within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到 f 为真，最多等这么多秒

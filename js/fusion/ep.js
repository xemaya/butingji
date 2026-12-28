// 一场的底子。每次开局 new 一个，这一场的状态和模型都在里面，重来时整个丢掉
// 一场要写的：flow() 按顺序出什么事；plan 要亮哪几片；goal 左上写的目标；film 赢了以后镜头怎么走；end 最后的话
import { THREE, clamp } from '../kit.js';
import { S as A } from './audio.js';
export const wrap = a => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
export class Ep {
  constructor(G, id) { this.G = G; this.id = id; this.hard = G.hard; this.s = G.sim; this.root = new THREE.Group(); G.scene_.add(this.root); this.goal = ''; this.t = 0; this.done = 0; this.all = 1; }
  *flow() { }
  step() { } frame() { } after() { } draw() { } at() { return false; } miniOver() { } miniTop() { }
  shown() { return true; }                    // 这处现在能点吗
  adv() { return null; }                      // 这一场自己的提醒，{ t 字, want 要不要闪键 }，null 就用通用的
  get progress() { const s = this.s, n = s.lots.filter(o => !o.old).length || 1; let fix = this.done; for (const f of this.G.open_()) fix += clamp((f.st + (f.p || 0)) / f.steps.length); return clamp(.5 * fix / this.all + .5 * s.lots.reduce((a, o) => a + (o.old ? 0 : o.on ? 1 : o.v), 0) / n) * .98; }
  // ---- 说过的话只说一遍，记在这一场名下 ----
  told(k) { return !!this.G.ui.told['e' + this.id + '.' + k]; } tell(k) { this.G.ui.tell('e' + this.id + '.' + k); }
  first(k) { if (this.told(k)) return false; this.tell(k); return true; }
  // until：这句什么时候过时，过时立刻收掉
  yell(t, m = 'alert', until) { this.G.hud.say(t, m, 'partner'); this.bub = until ? { t, until } : null; }
  say(t, until, m = 'alert') { const h = this.G.hud; if (this.hard || h.les || h.calling || h.sayT > 0) return false; h.say(t, m, 'partner'); this.bub = until ? { t, until } : null; return true; }
  // 输了以后的一句：对着真正的死因说
  reading(w) { return { coil: '稳环太久，线圈会烧断；光退开就送电。', wall: '光快碰墙就稳环；扶正了再送电。' }[w]; }
  tidy() { const b = this.bub, h = this.G.hud; if (!b) return; if (!(h.sayT > 0) || h.e.say.textContent !== b.t) { this.bub = null; return; } if (b.until()) { h.sayT = 0; this.bub = null; } }
  // 教“点哪一档”：等手空下来再停，点对了立刻放行
  *teach(k, on, text, when = () => true) {
    const G = this.G, H = G.hud, s = this.s; if (this.hard || this.told(k)) return; yield () => s.tight === on || !H.grip.touch && G.ct >= 1 && !(H.sayT > 1.2) && when();
    if (s.tight !== on) { H.sayT = 0; H.lesson({ target: on, text, done: () => false }); yield () => s.tight === on; H.les = null; } this.tell(k);
  }
  add(f) { return this.G.add(f); }
  dispose() { this.root.removeFromParent(); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (!m.userData.keep) m.dispose(); }); this.gone && this.gone(); }
}
// 一段跟拍：几个关键帧 [第几秒, 镜头在哪, 看哪]，中间走平滑曲线
export function track(keys) {
  const P = new THREE.CatmullRomCurve3(keys.map(k => k[1]), false, 'centripetal'), L = new THREE.CatmullRomCurve3(keys.map(k => k[2]), false, 'centripetal'), n = keys.length - 1;
  return t => { let i = 0; while (i < n - 1 && t > keys[i + 1][0]) i++; const a = keys[i][0], b = keys[i + 1][0], k = clamp((t - a) / (b - a)), e = (i + k) / n, p = P.getPoint(clamp(e)), l = L.getPoint(clamp(e)), d = p.distanceTo(l); return { at: l, n: p.sub(l).normalize(), d }; };
}
export { THREE, clamp, A };

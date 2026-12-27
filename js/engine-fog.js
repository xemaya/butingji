// 油雾：没风那半边过了红线就漫出来，盖住半台机器。别的机器的雾跟着一处坏走，这里跟着风走，所以冒的地方是两个固定的点
import { V, lerp } from './kit.js';
import { Fog } from './fog.js';
import { host } from './chain.js';
export class Mist extends Fog {
  constructor(scene) { super(scene, { col: [.20, .185, .155], thick: .93, size: 1.95, wide: 1.15, tall: 1.0, up: .10, flow: [.03, -.08], grow: .52, late: .3, gap: .35, fade: .55, dry: 7, face: V(.08, .07, 1), near: .30, max: 20 }); }
  of(f) { if (!this.any) return 0; const s = host.G.scr(f.a()); return this.at(s.x, s.y); }
  mark(p, see) { super.mark(p, see); const e = host.G.ep; if (e && host.G.state === 'play') { e.draw(p); host.G.floats(p.g); } } // 这一场自己要画在最上面的东西，也在这一层画
  // 一下子腾起来：油刚滴到排气管上
  whoosh(L) { for (const f of L) { if (!this.L.has(f)) this.L.set(f, this.make(f)); const c = this.L.get(f); c.t = 9; c.S.forEach((s, i) => { s.dry = 0; s.a = Math.max(s.a, .9 - i * .08); }); } this.any = true; }
  // 推近以后，只留离手上这处最近的一团，挪到它前面
  each(fn) {
    const G = host.G, q = G.near || 0, z = lerp(1, this.near, q), h = G.cur && G.view === 'all' ? G.cur.hole() : null; let b = null, bd = 2.6; if (h) for (const [f] of this.L) { const d = f.hole().distanceTo(h); if (d < bd) { bd = d; b = f; } }
    for (const [f, c] of this.L) { const o = f.hole(), w = !G.cur || f === b ? 1 : 1 - q; if (f === b) o.lerp(h, q); for (const s of c.S) if (s.a > .01) fn(s, o.clone().addScaledVector(c.R, (s.x + s.px) * z).addScaledVector(c.U, (s.y + s.py) * z), s.r * (.72 + .28 * s.a) * z, s.a * w, f); }
  }
}

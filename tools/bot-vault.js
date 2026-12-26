// 金库门的机器人：用 tools/test/ 里那根模拟手指打，点的都是屏幕上看得见的东西，只在“什么时候换档、画多快”上有几种打法
//   const { Bot } = await import('/tools/bot-vault.js'); await new Bot(window, { fan: 'smart' }).play(难度)      页面先开成 vault.html#full-0
// fan   always 教学过后一直省气，从不换    never 从不省气    smart 看着头像那一圈换：过了线的六成换到别抖，退到四分之一换回来
// hit   真：换到别抖、门静下来以后，趁这会儿画快，冲两根再换回省气    slow 手慢几倍，2 就是每一步都多想一倍、手上也慢一半
import { Player } from './test/play.js';
export class Bot extends Player {
  constructor(win, o = {}) { super(win, o); this.fan = o.fan || 'smart'; this.hit = !!o.hit; this.coast = !!o.coast; }
  // 亮圈后约 0.18 秒反应，放开让发条再退一根。其余动作仍由共用的带手指测试执行。
  async work(f) {
    if (!this.coast || !f.main || this.look.mode !== 'turn') return super.work(f);
    const G = this.w.JH.G, T = this.thumb, c = this.home();
    if (f.drive) { await this.step(5); return; }
    let a = -.8;
    T.down(c.x + 36 * Math.cos(a), c.y + 36 * Math.sin(a));
    for (let i = 0; i < 900 && this.hud.on && this.look.t === f && !f.done && !this.near(); i++) {
      a += this.rev(f) * Math.PI / 30 / this.slow;
      T.move(c.x + 36 * Math.cos(a), c.y + 36 * Math.sin(a)); await this.step();
      if (f.armed > G.now && f.armed - G.now < (G.hard ? .08 : .18)) break;
    }
    T.up(); await this.step(3);
  }
  async rising() {
    const h = this.hud, a = this.look.d.act; const G = this.w.JH.G, off = !h.held; if (off && !this.was) { this.b0 = G.sim.out; this.t0 = this.time; } this.was = off;
    this.go = this.hit && off && a && !h.les && G.sim.out - this.b0 < 2 && this.time - this.t0 < 7 && (this.look.t ? this.look.t.constructor.name === 'Bolts' : (this.look.d.cards || []).length === 1 && this.spot()?.t.constructor.name === 'Bolts'); if (this.go && a.v < a.line * .38) { this.hot = false; return false; }
    if (this.fan === 'smart') return super.rising(); if (!a || h.calling || h.les || !h.on) return false; if (h.held !== (this.fan === 'always')) { await this.sec(.3 * this.slow); await this.flip(); return true; }
    this.hot = this.hot ? a.v > a.line * .45 : a.v > a.line * .72; if (this.hot && this.w8 < 5) { this.w8 += .1; await this.step(6); return true; } this.w8 = this.hot ? this.w8 : 0; return false; // 手会停一停，等它自己静，等了五秒还不行就硬来
  }
  w8 = 0; near() { return this.fan === 'smart' ? super.near() : this.w8 < 5 && super.near(); }
  rev(t) { const G = this.w.JH.G; return this.hit && t.constructor.name === 'Bolts' && (this.go || G.sim.still > .4) ? 2.3 : 1.45; }
  async play(hard) { const { UI, G } = this.w.JH; UI.go(!!hard); this.hot = false; this.w8 = 0; this.aided = 0; const r = await this.game(420), s = G.sim; return { ...r, why: G.why, air: Math.round(s.air), low: Math.round(G.low), over: G.overs, panes: s.panes, togs: G.togs, coasts: G.coasts, timing: G.timing, revs: +G.revs.toFixed(1), hits: G.hits || 0, out: Math.floor(s.out), fogs: G.fogs, v: G.res && +G.res.v.toFixed(2), n: { ...G.count } }; }
}

// 独立隔离页回归。三张牌都被占用时震裂玻璃，腾一张后能继续修，不超出上限。
export async function glassCase(win) {
  const { G, UI } = win.JH;
  const { Pipe, Bolts, Vent } = await import('../js/vault/faults.js');
  const was = win.JH_HOLD;
  try {
    win.JH_HOLD = true;
    UI.go(false);
    G.time = 35;
    G.wait = () => false;
    G.add(new Pipe()); G.add(new Bolts(5));
    const vent = G.add(new Vent());
    G.burst();
    const pending = G.queuedGlass && G.sim.crack && G.open_().length === 3 && !G.has('Glass');
    vent.next(3); G.step(1 / 60);
    const resumed = G.has('Glass') && !G.queuedGlass && G.open_().length === 3;
    if (!pending || !resumed) throw new Error('满场碎玻璃没有按顺序补回');
    return { pending, resumed };
  } finally { G.menu(); win.JH_HOLD = was; }
}

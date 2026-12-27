// 航海钟的另一根拇指。只认左右键亮灯，不读船位和后面的弯道。
// 每帧跟在 Player.step 里的 JH.frame 后调用。单手模式只趁修理的手离开时转舵。
export class Helm {
  constructor(p) {
    this.p = p;
    this.single = false;
    this.presses = this.overlaps = this.left = this.right = this.wait = this.lag = 0;
    this.dir = this.intent = 0;
  }
  release() {
    if (this.dir) {
      const { node, opts } = this;
      node.dispatchEvent(new this.p.w.PointerEvent('pointerup', { ...opts, buttons: 0 }));
    }
    this.dir = this.intent = this.wait = this.lag = 0;
  }
  step(dt) {
    const p = this.p, h = p.hud, a = p.look.d.act, T = p.thumb, slow = p.slow || 1;
    if (!a?.steer || !h.live() || a.stuck || (!a.lesson && (this.off || (this.single && T.on)))) {
      this.release();
      return;
    }
    // 测试中途重开时，界面已清掉按住的手指。新一局即使亮同一边也要重新落指。
    if (this.dir && a.dir === 0) this.release();
    const { helmL: L, helmR: R } = h.e;
    const guide = L.classList.contains('guide') ? -1 : R.classList.contains('guide') ? 1 : 0;
    const wish = a.lesson ? guide : this.fixed ?? guide;
    if (this.dir) {
      if (this.dir === wish) this.lag = 0;
      else if ((this.lag += dt) >= (this.releaseDelay ?? 0.115 * slow)) this.release();
      return;
    }
    if (this.intent !== wish) { this.wait = 0; this.intent = wish; }
    if (!wish || (this.wait += dt) < (this.reaction ?? 0.4 * slow)) return;
    const button = wish < 0 ? L : R, r = button.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const node = p.w.document.elementFromPoint(x, y);
    if (!node || !button.contains(node)) {
      p.look.worst('转舵键被遮住', 1, wish < 0 ? '左' : '右');
      return;
    }
    this.dir = wish;
    this.node = node;
    this.opts = {pointerId:8, pointerType:'touch', isPrimary:!T.on, button:0, buttons:1,
      bubbles:true, cancelable:true, clientX:x, clientY:y};
    const target = h.grip.t;
    node.dispatchEvent(new p.w.PointerEvent('pointerdown', this.opts));
    if (T.on && target && target !== h.grip.t) p.look.worst('转舵时工具脱手');
    if (a.lesson) return;
    this.presses++;
    if (wish < 0) this.left++; else this.right++;
    if (T.on) this.overlaps++;
  }
}

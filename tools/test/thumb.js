// 一根拇指：发真实的触摸事件，知道自己盖住了哪里。坐标都是屏幕像素，指尖中心是 x, y
export class Thumb {
  constructor(win, side = 1) { this.w = win; this.side = side; this.on = false; this.x = this.y = 0; this.since = 0; } // side 1 右手，-1 左手
  send(type, x, y) { const e = new this.w.PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }); this.at.dispatchEvent(e); }
  down(x, y) { Object.assign(this, { x, y, on: true, since: 0 }); this.at = this.w.document.elementFromPoint(x, y) || this.w.document.body; this.send('pointerdown', x, y); } // 按到什么就是什么，被东西盖住了就按在那个东西上
  move(x, y) { this.x = x; this.y = y; this.send('pointermove', x, y); }
  up() { if (!this.on) return; this.on = false; this.send('pointerup', this.x, this.y); }
  // 指尖宽 48，往手腕变粗到 72，从屏幕下面的角斜着伸进来
  covers(X, Y) { const a = 1.05 * this.side, c = Math.cos(a), s = Math.sin(a), dx = X - this.x, dy = Y - this.y, x = dx * c - dy * s, y = dx * s + dy * c, w = y < 0 ? 24 * Math.sqrt(Math.max(0, 1 - (y / 26) ** 2)) : 24 + Math.min(12, y * .065); return y > -26 && Math.abs(x) < w; }
  draw() { // watch 时画出来
    const d = this.w.document; let c = d.getElementById('thumb'); if (!c) { c = d.createElement('canvas'); c.id = 'thumb'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99'; d.body.append(c); } const W = this.w.innerWidth, H = this.w.innerHeight, g = c.getContext('2d'); c.width = W; c.height = H; if (!this.on) return; g.translate(this.x, this.y); g.rotate(-1.05 * this.side);
    g.fillStyle = 'rgba(214,160,128,.92)'; g.beginPath(); g.moveTo(-24, 0); g.bezierCurveTo(-24, -34, 24, -34, 24, 0); g.bezierCurveTo(27, 60, 33, 110, 36, 190); g.lineTo(60, 900); g.lineTo(-60, 900); g.lineTo(-36, 190); g.bezierCurveTo(-33, 110, -27, 60, -24, 0); g.fill();
  }
}

// realTouch(p, send) 把手指换成浏览器收到的真触摸：send(类型, [[x, y]]) 返回一个等它送到的 Promise，由 cdp 那边接
export function realTouch(p, send) {
  const T = p.thumb, h = p.hud, step = p.step.bind(p); let q = Promise.resolve(); const go = (type, pts) => { q = q.then(() => send(type, pts)); };
  T.down = (x, y) => { Object.assign(T, { x, y, on: true, since: 0 }); go('touchStart', [[x, y]]); }; T.move = (x, y) => { T.x = x; T.y = y; go('touchMove', [[x, y]]); }; T.up = () => { if (!T.on) return; T.on = false; go('touchEnd', []); };
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await q; await step(1); } };
  p.tap = async (x, y) => { p.taps++; const was = h.held; T.down(x, y); await p.step(4); const mid = h.held; T.up(); await p.step(2); return mid !== was || h.held !== mid; }; return p;
}

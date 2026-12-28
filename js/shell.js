// 外壳：和平台有关的事都收在这里——转 90 度、全屏、锁横屏、安全边距、震动、切后台。不认识任何机器。
//
// 最外层页面（index.html）只做一件事，把主界面放进同源的 iframe 铺满：
//   mount({ src: 'home.html' })
// 手机竖着拿时，一打开就把 iframe 按宽高对调设尺寸，再转 90 度；手机横过来以后取消。里面的页面始终是横的，不会重新载入。
//
// 里面的页面（套几层 iframe 都行，会自己往外找外壳；没有外壳也能用，只是不会转）：
//   shell.land()     点“开始”时调，要在点击里调。手机上请求系统全屏，成了再锁横屏；不支持或被拒绝也不影响玩
//   shell.watch(fn)  尺寸、方向、安全边距变了就回调。登记时先回调一次。安全边距会写进页面根元素的 --st --sr --sb --sl
//   shell.buzz(ms)   震动，数字或数组
//   shell.away(fn)   切到后台 fn(true)，回来 fn(false)
//
// 做成 app 时只换这个文件：见 docs/sub.md “做成 app”一节。
const PHONE = (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches) || /[?&]phone\b/.test(location.search);

class Core {
  constructor(frame) {
    this.frame = frame; this.turned = false; this.subs = new Set(); this.pads = [0, 0, 0, 0]; const d = document; for (const t of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(t, () => this.fit());
    addEventListener('resize', () => this.fit()); addEventListener('orientationchange', () => { this.fit(); for (const ms of [120, 400, 900]) setTimeout(() => this.fit(), ms); }); /* iPhone 报转屏的时候，宽高还可能是旧的 */ window.visualViewport && visualViewport.addEventListener('resize', () => this.fit());
    if (frame) { this.probe = d.createElement('i'); this.probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; d.body.append(this.probe); }
    this.fit();
  }
  // 按现在的屏幕摆好 iframe。画面顶朝手机右边，手机往左横过来就是正的。电脑上窗口太窄太高时，上下留黑，不转
  fit() {
    const f = this.frame, w = innerWidth, h = innerHeight; if (f) {
      const t = this.turned = PHONE && h > w, H = PHONE ? h : Math.min(h, Math.round(w * .8)), k = `${w},${H},${h},${t}`; if (k !== this.k) { this.k = k; Object.assign(f.style, { width: (t ? h : w) + 'px', height: (t ? w : H) + 'px', transform: t ? `translateX(${w}px) rotate(90deg)` : H < h ? `translateY(${(h - H) / 2 | 0}px)` : 'none' }); }
      const c = getComputedStyle(this.probe), p = ['Top', 'Right', 'Bottom', 'Left'].map(s => parseFloat(c['padding' + s]) || 0); this.pads = t ? [p[1], p[2], p[3], p[0]] : p;
    }
    const k = this.pads + '|' + this.turned; if (k === this.told) return; this.told = k; for (const f of this.subs) this.call(f);
  }
  call(f) { try { f(this.frame ? this.pads : null); } catch (e) { this.subs.delete(f); } } // 里面的页面已经关了
  async land() {
    const d = document, r = d.documentElement, q = r.requestFullscreen || r.webkitRequestFullscreen; if (!this.frame || !PHONE || !q || d.fullscreenElement || d.webkitFullscreenElement) return;
    try { await q.call(r, { navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch (e) { } this.fit();
  }
  buzz(v) { try { navigator.vibrate && navigator.vibrate(v); } catch (e) { } } // iPhone 的浏览器没有这个接口
}

export function mount({ src }) {
  const f = document.createElement('iframe'); f.allow = 'fullscreen; autoplay; vibrate'; f.src = src; f.style.cssText = 'position:fixed;left:0;top:0;border:0;transform-origin:0 0'; document.body.append(f); f.addEventListener('load', () => f.contentWindow.focus()); // 电脑上不用先点一下，键盘就能用
  for (const t of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.cancelable && e.preventDefault(), { passive: false }); return window.SHELL = new Core(f);
}

// ---- 游戏页面用的一半 ----
const outer = () => { let w = window; try { while (w !== w.parent) { w = w.parent; if (w.SHELL) return w.SHELL; } } catch (e) { } return null; }; // 外面是别的网站时读不到，就当没有外壳
const EDGE = 24; // 从屏幕左右两边按下，浏览器会当成“返回”；画面转了 90 度，屏幕的左右就是游戏的下和上。按钮不管，不然点不动
const guard = e => { const t = e.touches[0], b = e.target; if (!t || !b.closest || b.closest('button,a,input')) return; const [p, m] = C().turned ? [t.clientY, innerHeight] : [t.clientX, innerWidth]; if ((p < EDGE || p > m - EDGE) && e.cancelable) e.preventDefault(); };
let core = null; const C = () => core || (core = outer() || window.SHELL || new Core(null));
export const shell = {
  land: () => C().land(), buzz: v => C().buzz(v), away(fn) { document.addEventListener('visibilitychange', () => fn(document.hidden)); },
  watch(fn) { const c = C(), r = document.documentElement.style, g = p => { if (p) ['--st', '--sr', '--sb', '--sl'].forEach((k, i) => r.setProperty(k, p[i] + 'px')); fn(); }; c.subs.add(g); document.addEventListener('touchstart', guard, { passive: false }); addEventListener('pagehide', () => c.subs.delete(g)); c.call(g); },
};

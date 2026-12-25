// 外壳：和平台有关的事都收在这里——全屏、锁横屏、把画面转 90 度、安全边距、震动、切后台。不认识任何机器。
//
// 外层页面（play.html）只做一件事，把游戏放进同源的 iframe 铺满：
//   mount({ src: 'sub.html' })
//
// 游戏页面里（套几层 iframe 都行，会自己往外找外壳；没有外壳也能用，只是不会转 90 度）：
//   shell.land()        开玩时调。手机上自动进横屏；玩家自己退出过就不再自动进。要在点击里调
//   shell.toggle()      “全屏”按钮。再点一次退出。要在点击里调
//   shell.watch(fn)     状态变了就回调 fn({ on, can })：on 正在全屏，can 该不该给按钮。登记时先回调一次
//   shell.buzz(ms)      震动，数字或数组
//   shell.away(fn)      切到后台 fn(true)，回来 fn(false)
// 安全边距：外壳换算好方向，写进游戏页面根元素的 --st --sr --sb --sl。
//
// 全屏怎么走：能用系统全屏就用，再试着锁横屏；被拒绝或不支持，手机又竖着，就把 iframe 按宽高对调设尺寸，再转 90 度。
// 手机真的横过来以后取消那 90 度。游戏页面始终是横的，不会重新载入。
//
// 做成 app 时只换这个文件：见 docs/submersible.md “做成 app”一节。
const PHONE = matchMedia('(hover:none) and (pointer:coarse)').matches || /[?&]phone\b/.test(location.search), KEY = 'butingji.shell.quit';
const keep = { get quit() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return !!this.q; } }, set quit(v) { this.q = v; try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { } } };
const small = () => Math.min(innerWidth, innerHeight) < 600, tall = () => innerHeight > innerWidth;

class Core {
  constructor(frame) {
    this.frame = frame; this.want = false; this.sys = false; this.turned = false; this.subs = new Set(); this.pads = [0, 0, 0, 0]; const d = document, r = d.documentElement;
    this.req = r.requestFullscreen || r.webkitRequestFullscreen; this.can = !!(this.req && (d.fullscreenEnabled || d.webkitFullscreenEnabled));
    for (const t of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(t, () => this.changed());
    addEventListener('resize', () => this.fit()); addEventListener('orientationchange', () => { this.fit(); for (const ms of [120, 400, 900]) setTimeout(() => this.fit(), ms); }); /* iPhone 报转屏的时候，宽高还可能是旧的 */ window.visualViewport && visualViewport.addEventListener('resize', () => this.fit());
    if (frame) { this.probe = d.createElement('i'); this.probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; d.body.append(this.probe); }
    this.fit();
  }
  get full() { return document.fullscreenElement || document.webkitFullscreenElement; }
  state() { return { on: this.want, can: PHONE && (this.can || !!this.frame && tall()) }; }

  // 按现在的屏幕摆好 iframe。画面顶朝手机右边，手机往左横过来就是正的
  fit() {
    const f = this.frame, w = innerWidth, h = innerHeight; if (f) {
      const t = this.turned = this.want && h > w, k = `${w},${h},${t}`; if (k !== this.k) { this.k = k; Object.assign(f.style, { width: (t ? h : w) + 'px', height: (t ? w : h) + 'px', transform: t ? `translateX(${w}px) rotate(90deg)` : 'none' }); }
      const c = getComputedStyle(this.probe), p = ['Top', 'Right', 'Bottom', 'Left'].map(s => parseFloat(c['padding' + s]) || 0); this.pads = t ? [p[1], p[2], p[3], p[0]] : p;
    }
    this.tell();
  }
  tell() { const s = this.state(), k = JSON.stringify([s, this.pads]); if (k === this.told) return; this.told = k; for (const f of this.subs) this.call(f, s); }
  call(f, s) { try { f(s, this.frame ? this.pads : null); } catch (e) { this.subs.delete(f); } } // 里面的页面已经关了

  async enter() {
    if (this.want) return; const up = tall(); this.want = true; this.fit(); if (up) this.hint();
    if (this.can && !this.full) { try { await this.req.call(document.documentElement, { navigationUI: 'hide' }); } catch (e) { } } if (!this.want) return; this.sys = !!this.full;
    if (this.sys) try { await screen.orientation.lock('landscape'); } catch (e) { } this.fit();
  }
  leave() { this.want = this.sys = false; try { screen.orientation.unlock(); } catch (e) { } if (this.full) try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); p && p.catch(() => { }); } catch (e) { } this.fit(); }
  changed() { if (this.sys && !this.full && this.want && !document.hidden) { keep.quit = true; this.leave(); } else this.fit(); } // 用系统手势退出，也算玩家自己退出
  land() { if (this.frame && PHONE && small() && !keep.quit) this.enter(); }
  toggle() { if (this.want) { keep.quit = true; this.leave(); } else { keep.quit = false; this.enter(); } }
  buzz(v) { try { navigator.vibrate && navigator.vibrate(v); } catch (e) { } } // iPhone 的浏览器没有这个接口

  // 竖着拿时，一只小手机往左横过来，两秒多就没了，不挡点击
  hint() {
    if (!this.frame) return; if (this.tip) this.tip.remove(); const e = this.tip = document.createElement('div'); e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:fixed;left:50%;top:50%;width:108px;height:108px;margin:-54px;border-radius:50%;background:rgba(8,13,12,.72);display:grid;place-items:center;pointer-events:none;z-index:9';
    e.innerHTML = '<svg width="76" height="76" viewBox="-38 -38 76 76" fill="none" stroke="#ece8d6" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><rect x="-15" y="-28" width="30" height="56" rx="5"/><path d="M-4 22H4"/></svg>'; document.body.append(e);
    const a = () => tall() ? 0 : 90, s = e.firstChild; if (s.animate) { s.animate([{ transform: `rotate(${a()}deg)` }, { transform: `rotate(${a()}deg)`, offset: .2 }, { transform: `rotate(${a() - 90}deg)`, offset: .62 }, { transform: `rotate(${a() - 90}deg)` }], { duration: 1300, iterations: 2, easing: 'ease-in-out' }); e.animate([{ opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .88 }, { opacity: 0 }], 2600).onfinish = () => e.remove(); } else setTimeout(() => e.remove(), 2600);
  }
}

export function mount({ src }) {
  const f = document.createElement('iframe'); f.allow = 'fullscreen; autoplay; vibrate'; f.src = src; f.style.cssText = 'position:fixed;left:0;top:0;border:0;transform-origin:0 0'; document.body.append(f); f.addEventListener('load', () => f.contentWindow.focus()); // 电脑上不用先点一下，键盘就能用
  for (const t of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false }); return window.SHELL = new Core(f);
}

// ---- 游戏页面用的一半 ----
const outer = () => { let w = window; try { while (w !== w.parent) { w = w.parent; if (w.SHELL) return w.SHELL; } } catch (e) { } return null; }; // 外面是别的网站时读不到，就当没有外壳
const EDGE = 24; // 从屏幕左右两边按下，浏览器会当成“返回”；画面转了 90 度，屏幕的左右就是游戏的下和上。按钮不管，不然点不动
const guard = e => { const t = e.touches[0], b = e.target; if (!t || !b.closest || b.closest('button,a,input')) return; const [p, m] = C().turned ? [t.clientY, innerHeight] : [t.clientX, innerWidth]; if ((p < EDGE || p > m - EDGE) && e.cancelable) e.preventDefault(); };
let core = null; const C = () => core || (core = outer() || window.SHELL || new Core(null));
export const shell = {
  land: () => C().land(), toggle: () => C().toggle(), buzz: v => C().buzz(v), away(fn) { document.addEventListener('visibilitychange', () => fn(document.hidden)); },
  watch(fn) { const c = C(), r = document.documentElement.style, g = (s, p) => { if (p) ['--st', '--sr', '--sb', '--sl'].forEach((k, i) => r.setProperty(k, p[i] + 'px')); fn(s); }; c.subs.add(g); document.addEventListener('touchstart', guard, { passive: false }); addEventListener('pagehide', () => c.subs.delete(g)); c.call(g, c.state()); },
};

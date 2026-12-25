// 只在安装包里有：和安卓壳对接。游戏本身不知道它
(() => {
  const top_ = window === window.top, kids = () => [...document.querySelectorAll('iframe')].map(f => { try { return f.contentWindow; } catch (e) { return null; } }).filter(Boolean);
  const put = p => { const r = document.documentElement.style;['--st', '--sr', '--sb', '--sl'].forEach((k, i) => r.setProperty(k, p[i] + 'px')); };
  const APP = window.APP = {
    pads: [0, 0, 0, 0],
    inset(...p) { this.pads = p; put(p); for (const w of kids()) w.APP && w.APP.inset(...p); },
    // 返回键。用掉了就回 true
    back() {
      for (const w of kids()) if (w.APP) return w.APP.back();
      const s = (document.getElementById('app') || { dataset: {} }).dataset.s, key = () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return true; };
      if (window.JH && JH.G.show && JH.G.show.active) return key();
      if (s === 'play' || s === 'ward') return key();
      if (s === 'done') { const b = document.getElementById('f-me'); if (b) { b.click(); return true; } }
      return !top_;
    },
  };
  { const c = document.createElement('style'); c.textContent = '#fs,#p-fs{display:none!important}'; document.head.append(c); } // 壳里本来就是全屏
  if (!top_) { try { parent.APP && APP.inset(...parent.APP.pads); } catch (e) { } return; }
  const v = +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1]; // 太旧的系统网页组件跑不动，直接说清楚
  if (v && v < 94) addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:12px;text-align:center;background:#0c1413;color:#ece8d6;font:18px/1.6 sans-serif'; d.textContent = `系统网页组件太旧（${v}），需要 94 以上。请在应用商店更新 Android System WebView 或 Chrome。`; document.body.append(d); });
})();

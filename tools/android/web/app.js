// 只在安装包里有：和安卓壳对接。游戏本身不知道它。三层页面（外壳 → 主界面 → 机器）里各有一份
(() => {
  const top_ = window === window.top, kid = () => { const f = document.querySelector('iframe'); try { return f && f.contentWindow.APP || null; } catch (e) { return null; } };
  const esc = () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return true; };
  const APP = window.APP = {
    pads: null,
    // 挖孔和圆角的边距，只告诉外壳，由 js/shell.js 往里传
    inset(...p) { this.pads = p; const s = window.SHELL; if (!s) return; s.probe.style.padding = p.map(v => v + 'px').join(' '); s.told = null; s.fit(); },
    // 返回键。用掉了就回 true；主界面上什么都没开着时回 false，由安卓那边“再按一次退出”
    back() {
      const H = window.HOME, G = window.JH && window.JH.G, h = G && G.hud;
      if (H) { const s = H.s; if(H.desk?.overlay)return H.desk.back(); if (!document.getElementById('all').hidden) return esc(); if (s.state === 'show') { H.stop(); return true; } if (s.want) { H.start(s.want.hard); return true; } if (s.state === 'title') return H.desk?.back() || false; }
      if (h) { if (h.end.classList.contains('on')) { h.end.querySelector('button:last-of-type').click(); return true; } return esc(); } // 结算时是退出，修的时候是暂停和继续
      const k = kid(); return k ? k.back() : false;
    },
  };
  if (!top_) return;
  addEventListener('load', () => APP.pads && APP.inset(...APP.pads)); // 安卓可能比外壳先说边距
  const v = +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1]; // 太旧的系统网页组件跑不动，直接说清楚
  if (v && v < 94) addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:12px;text-align:center;background:#0c1413;color:#ece8d6;font:18px/1.6 sans-serif'; d.textContent = `系统网页组件太旧（${v}），需要 94 以上。请在应用商店更新 Android System WebView 或 Chrome。`; document.body.append(d); });
})();

// 临时替身：左下角的助手。接口和界面那边约好：mountMate(el) 返回 { name, mood(m), talk(seconds) }
// 合并后在 shared.js 里换成 ../mate.js
const EYES = { calm: [1, 0], alert: [1.12, -1], panic: [1.3, -2], joy: [.42, 1] }, MOUTH = { calm: 'M50 79Q60 83 70 79', alert: 'M52 80H68', panic: 'M52 82Q60 74 68 82', joy: 'M48 77Q60 90 72 77' };
export function mountMate(el) {
  el.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M20 122Q22 98 60 98T100 122Z" fill="#22333a"/><rect x="22" y="26" width="76" height="72" rx="30" fill="#e9e4d2"/><rect x="31" y="40" width="58" height="50" rx="22" fill="#10201f"/><g id="m-eye" fill="#9fe9f2"><ellipse cx="48" cy="62" rx="5" ry="7"/><ellipse cx="72" cy="62" rx="5" ry="7"/></g><path id="m-mouth" fill="none" stroke="#9fe9f2" stroke-width="3.4" stroke-linecap="round"/><path d="M60 26V14" stroke="#e9e4d2" stroke-width="5"/><circle cx="60" cy="12" r="6" fill="#f0b323"/></svg>`;
  const eye = el.querySelector('#m-eye'), mouth = el.querySelector('#m-mouth'); let m0 = 'calm', until = 0, raf = 0;
  const tick = () => { raf = 0; const t = performance.now(); if (t < until) { mouth.style.transform = `translateY(${Math.sin(t / 60) * 1.6}px)`; raf = requestAnimationFrame(tick); } else mouth.style.transform = ''; };
  const api = { name: '助手', mood(m) { m0 = EYES[m] ? m : 'calm'; const [k, y] = EYES[m0]; eye.setAttribute('transform', `translate(0 ${62 + y}) scale(1 ${k}) translate(0 -62)`); mouth.setAttribute('d', MOUTH[m0]); }, talk(s = 2) { until = performance.now() + s * 1000; if (!raf) raf = requestAnimationFrame(tick); } };
  api.mood('calm'); return api;
}

// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd } from '../kit.js';
import { Sky } from '../sky.js';
import { materials } from '../kit.js';
import { SubFx } from './fx.js';
import { loadBoat } from './boat.js';
import { View } from './render.js';
import { U } from './glsl.js';
import L from './layout.js';
import { buildTools, icons, WR, PL, WD, CO, OI, HM } from '../tools.js';
import { G, P } from './game.js';
import { UI } from './ui.js';
import { grip, pose } from './bite.js';
import { S as A } from './audio.js';
import { Show } from './show.js';
import { shell } from '../shell.js';
const el = id => document.getElementById(id), cv = el('gl'), ov = el('ov'); let r, scene, cam, view, K, tools, last = 0, q = 1, was = 0, q0 = 1, lock = false, acc = 0, cnt = 0, slowN = 0;
const mob = matchMedia('(hover:none) and (pointer:coarse)').matches || /[?&]phone\b/.test(location.search); // 手机档；电脑上加 ?phone 也能看
let fk = ''; // 尺寸没变就不重设：重设会清掉画面，转屏时会闪
function fit(force) { const a = el('app'); if (!a) return; const w = a.clientWidth, h = a.clientHeight, key = [w, h, devicePixelRatio, q].join(); if (!w || !h || key === fk && !force) return false; fk = key; G.w = w; G.h = h; G.port = h > w; G.wide = !G.port && h < 480; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.2e6 : 3.2e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); view.size(w, h, d * k); UI.d = d; ov.width = w * d; ov.height = h * d; if (UI.tools) UI.room(); return true; }
async function boot() {
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { el('bootp').textContent = '这个浏览器打不开 WebGL2，换用新版 Chrome、Edge 或 Safari 再试。'; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = false; r.info.autoReset = false; scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .4, 60); const env = scene.environment = Sky.env(r), M = materials(); let got = 0; const all = mob ? 4.11e6 : 9.71e6;
  try { G.boat = await loadBoat(r, mob, n => { got += n; el('bootp').textContent = `正在注水 ${Math.min(99, got / all * 100 | 0)}%`; }); } catch (e) { console.error(e); el('bootp').textContent = '模型没有下载完，刷新再试。'; return; }
  scene.add(G.boat.root); view = new View(r, scene, cam, G.boat, mob); G.fx = new SubFx(view); G.ui = UI; UI.g = ov.getContext('2d'); const key = new THREE.DirectionalLight(0xd8eef4, 2), head = new THREE.DirectionalLight(0xffecd0, 0); key.position.set(-5, 7, 9); scene.add(key, head, head.target); K = { key, head };
  tools = buildTools(M); const ic = icons(r, tools, env); tools.forEach(t => { t.visible = false; scene.add(t); }); stub(tools[WR]); UI.init(ic); fit(); G.show = new Show({ G, view, cam, beam, pour, ui: UI }); G.menu(); UI.st('menu'); window.JH = { G, UI, A, r, P, frame, V, tools, scene, view, U };
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '机械急诊室深潜器离压溃深度'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); requestAnimationFrame(tick); setTimeout(() => { const b = el('boot'); if (!b) return; UI.auto(); b.classList.add('ok'); }, 160);
}
// 咬在零件上的工具：从工具栏飞过去，按零件大小画，手柄朝外；不对就弹开。画在零件前面一点，不会插进机器里
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function stub(t) { t.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x < .32 ? x : x < 1.5 ? .32 + (x - .32) * .36 : x - .755); } p.needsUpdate = true; o.geometry.computeBoundingSphere(); }); } // 扳手的柄截短，转起来不扫到半个屏幕
function hand() {
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = G.state === 'play' && !G.over && !G.paused && !(G.xT > 0) && f && !f.done && (b || G.fl > 0); tools.forEach((t, i) => t.visible = !!on && i === G.tool); if (!on) return;
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = UI.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d);
}
// 探照灯：从镜头左上方照向 tg，R 是光圈大小
function beam(tg, D, R, dt) {
  view.hl.lerp(tg, 1 - Math.exp(-dt * 13)); const o = V(-.26, .30, 0).multiplyScalar(D * .55).applyQuaternion(cam.quaternion); U.uHp.value.copy(cam.position).add(o); U.uHd.value.copy(view.hl).sub(U.uHp.value).normalize(); const q = U.uHp.value.distanceTo(view.hl); U.uHc.value.set(Math.cos(Math.atan(R * .55 / q)), Math.cos(Math.atan(R * 1.35 / q))); view.sc.fov = 2 * Math.atan(R * 1.45 / q) * 57.3; view.sc.near = Math.max(.3, q * .5); view.sc.far = q * 1.5 + 2; view.sc.updateProjectionMatrix();
}
function lights(dt) {
  const d = G.dark || 0, p = G.ptr, play = G.state === 'play', cl = G.dist < 9, c = play && G.cur ? G.scr(G.cur.a()) : p.seen && play ? p : { x: G.w * .5, y: G.h * .5 }, hx = c.x, hy = c.y, D = Math.max(1, G.dist); K.key.intensity = 2.2 * (1 - .7 * d) + G.flash * 3; scene.environmentIntensity = .55 * (1 - .75 * d); K.head.position.copy(cam.position); K.head.target.position.copy(cam.position).add(V(0, 0, -1).applyQuaternion(cam.quaternion)); K.head.target.updateMatrixWorld(); K.head.intensity = d * .9;
  const gone = G.over && G.im && G.im[5]; U.uEx.value = damp(U.uEx.value, gone ? (G.ot < 2.9 && Math.random() < .4 ? .5 : .05) : (play ? .78 - .60 * d : 1) * (G.xT > 0 ? .8 : 1), gone ? 16 : 6, dt); U.uHi.value = damp(U.uHi.value, play ? .22 + 1.7 * d : 0, 7, dt); beam(G.wld(hx, hy, D), D, (cl ? .62 : 1.25) * (1 + .5 * (1 - d)), dt); U.uFq.value.fill(U.uEx.value);
  const a = U.uAp.value; if (G.weld) { const w = G.weld.a(); a[0].set(w.x, w.y, w.z + .10, rnd(.5, 1.5) * (G.weld.uw && G.weld.uw() ? 1 : 1.9)); } else a[0].w = a[0].w < .01 ? 0 : a[0].w * Math.exp(-dt * 22); const f = G.faults.find(f => !f.done && f.constructor.name === 'Cell'); if (f && G.e.fire) { const w = f.a(); a[1].set(w.x + rnd(-.05, .05), w.y + .32, w.z + .22, .9 + .4 * Math.sin(G.now * 17) * Math.sin(G.now * 11.3)); } else a[1].w = a[1].w < .01 ? 0 : a[1].w * Math.exp(-dt * 9);
  const z = view.u; z.t.value = G.now; z.fc.value = damp(z.fc.value, G.xT > 0 ? .8 : G.fastT > 0 ? .30 : 0, 8, dt); z.dg.value = damp(z.dg.value, play ? clamp((320 - G.sim.d) / 320) * .5 + (G.core ? .2 : 0) : 0, 3, dt); z.fl.value = G.flash * G.flash * .16; z.bl.value = G.over ? G.why === 'crush' ? clamp((G.ot - 2.7) / 1.3) * .88 : clamp(G.ot / 2.2) * .8 : 0; z.hx.value = damp(z.hx.value, d, 5, dt);
}
// 漏点的水柱、舱与舱之间漫过去的水流
let nid = 0; const LS = L.links.map(([a, b], i) => { const A_ = L.comps[a].c, B_ = L.comps[b].c, out = (k, o) => { const c = L.comps[k]; if (i < 2) { const s = o * (Math.sqrt(c.ri ** 2 - .33 ** 2) - .05); return { p: V(c.c[0] + s, c.c[1] + .03, -.16), v: V(-o * .75, .10, .18), w: .05 }; } const q = L.over[i][k === b ? 1 : 0], n = V(-q[0], -q[1], 0).normalize(); return { p: V(c.c[0] + q[0], c.c[1] + q[1], q[2]), v: n.multiplyScalar(.8), w: .046 }; }; return { a, b, f: out(b, i < 2 ? -1 : 0), r: out(a, i < 2 ? 1 : 0) }; });
function pour(i, q, gd) { const m = Math.abs(q), l = LS[i], o = q > 0 ? l.f : l.r, e = view.jet('l' + i, { p: o.p, v: o.v, w: o.w * Math.min(1.3, .5 + m * 9), q: Math.min(1.4, .35 + m * 12), wide: 1 }, q > 0 ? l.b : l.a, G, gd); G.fx.fall(e, gd, .06, o); }
function flows(gd) {
  const sy = U.uSy.value; if (G.state === 'play') for (const f of G.faults) if (!f.done && f.jet && f.flow) { f.nid = f.nid || 'f' + ++nid; const j = f.jet(), e = view.jet(f.nid, j, f.k ?? 4, G, gd); G.fx.jet(j, gd, e, sy[f.k ?? 4]); }
  G.sim.flow.forEach((q, i) => { if (Math.abs(q) >= .0012 && G.state === 'play') pour(i, q, gd); });
  if (G.m.cw > .01 && G.m.cw < .98 && G.core) { const c = L.core.c, p = V(c[0] + .02, c[1] - .44, .30); if (Math.random() < gd * 60) G.fx.bubbles(p, 2, 2, 5); }
}
function frame(dt, draw = true) {
  if (G.show.active) { tools.forEach(t => t.visible = false); G.show.step(dt); if (!G.show.active || !draw) return; G.fx.flush(); r.info.reset(); view.render(G, dt); G.show.draw(); return; }
  if (!G.paused) { G.step(dt); const gd = dt * G.slow; flows(gd); G.fx.step(gd); view.water(G, gd, draw); } if (!draw) return; G.boat.frame(G, G.paused ? 0 : dt); lights(dt); hand(); G.fx.flush(); r.info.reset(); view.render(G, G.paused ? 0 : dt); UI.frame();
}
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.JH_HOLD || document.hidden || gone) return; frame(clamp(raw, .001, .05));
  // 掉帧就降渲染分辨率；降了没变快，说明是屏幕或浏览器限帧，退回去
  if (raw < .2 && !lock) { acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (was) { if (a > was * .88) { q = q0; lock = true; fit(); } was = 0; } else if (a > .0225 && q > .5) { if (++slowN > 1) { was = a; q0 = q; q *= .78; slowN = 0; fit(); } } else slowN = 0; } }
}
addEventListener('resize', () => r && view && fit()); new ResizeObserver(() => { if (view && UI.g && fit() && window.JH && !window.JH_HOLD && !gone) frame(1e-4); }).observe(el('app')); // 这时候这一帧已经画过了，清掉了要补一张
let id = null, ix = 0; const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
// 横屏两只手拿着：换工具那只手的拇指搭在画面上，不能挡住修东西那只手
const act = x => (x > G.w / 2) !== !!G.lefty, swap = e => { if (!G.wide || e.pointerType !== 'touch' || !act(e.clientX) || act(ix)) return false; G.ptr.mv = 99; G.up(); return true; };
const skip = () => { if (!G.show || !G.show.active) return false; if (G.show.t > .6) G.show.stop(); return true; }; el('film').addEventListener('click', () => G.show.start());
cv.addEventListener('pointerdown', e => { if (skip()) return; if (e.button === 2) { G.back(); return; } if (e.button > 0 || id != null && !swap(e)) return; e.preventDefault(); id = e.pointerId; ix = e.clientX; try { cv.setPointerCapture(id); } catch (x) { } if (G.state !== 'menu') A.start(); G.ptr.touch = e.pointerType === 'touch'; G.down(...pt(e)); });
cv.addEventListener('pointermove', e => { if (id != null && e.pointerId !== id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const k of l.length ? l : [e]) G.move(...pt(k)); }); const up = e => { if (e.pointerId !== id) return; id = null; G.up(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); el('app').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
let wh = 0; addEventListener('wheel', e => { if (G.state !== 'play' || G.paused) return; const t = performance.now(); if (t - wh < 260) return; wh = t; if (e.deltaY > 0) G.cur ? G.go(G.view) : G.back(); else if (G.view === 'all') G.tap(G.ptr.x, G.ptr.y); }, { passive: true });
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; if (G.show && G.show.active && e.code === 'KeyM') { UI.sound(); return; } if (skip()) return; const k = +e.key, c = e.code; if (G.state === 'play') { if (c === 'Escape' || c === 'KeyP') UI.pause(!G.paused); else if (G.paused) return; else if (k >= 1 && k <= 6) G.pick(k - 1); else if (c === 'Space') { e.preventDefault(); G.focus(); } else if (c === 'KeyQ' || c === 'ArrowDown') G.back(); else if (c === 'ArrowRight' || c === 'KeyD') G.side(1); else if (c === 'ArrowLeft' || c === 'KeyA') G.side(-1); else if ((c === 'ArrowUp' || c === 'KeyW') && G.coreOpen) UI.jump('core'); } if (c === 'KeyM') UI.sound(); });
shell.away(off => { if (off) { if (G.state === 'play' && !G.over && !window.JH_BOT) UI.pause(true); if (A.on) A.x.suspend(); } else if (A.on) A.x.resume(); });
// 显卡收回了画面：停下来，等系统还回来再把算出来的那几张图重做一遍，这一场接着修
let gone = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; if (G.state === 'play' && !G.over) UI.pause(true); el('app').classList.add('gone'); setTimeout(() => { if (gone) { el('g-p').textContent = '画面没有接回来，重新载入再试。'; el('g-re').hidden = false; } }, 6000); });
cv.addEventListener('webglcontextrestored', async () => { try { scene.environment = Sky.env(r); await G.boat.relight(r); view.redo(); fit(true); gone = false; el('app').classList.remove('gone'); } catch (e) { console.error(e); el('g-re').hidden = false; } }); el('g-re').addEventListener('click', () => location.reload());
// 离开页面（或选关把 iframe 拿掉）时马上还掉显存，不等浏览器回收；手机上反复进出才不会越积越多
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
for (const t of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
boot();

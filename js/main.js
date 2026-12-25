// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { Engine, N } from './engine.js';
import { Sky } from './sky.js';
import { Fx, Post } from './fx.js';
import { buildTools, icons, WR, PL, WD, CO, OI, HM } from './tools.js';
import { G, P } from './game.js';
import { UI } from './ui.js';
import { A } from './audio.js';
const el = id => document.getElementById(id), cv = el('gl'), ov = el('ov'); let r, scene, cam, post, L, tools, last = 0, q = 1, was = 0, q0 = 1, lock = false, acc = 0, cnt = 0, slowN = 0;
const mob = matchMedia('(hover:none) and (pointer:coarse)').matches;
function fit() { const a = el('app'), w = G.w = a.clientWidth, h = G.h = a.clientHeight; G.port = h > w; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.7e6 : 3.2e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); G.sky.size(w * d * k, h * d * k); UI.d = d; ov.width = w * d; ov.height = h * d; }
function boot() {
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { el('bootp').textContent = '这个浏览器打不开 WebGL2，换用新版 Chrome、Edge 或 Safari 再试。'; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .1, 100); scene.add(cam); const env = scene.environment = Sky.env(r); G.sky = new Sky(scene); const e = G.e = new Engine(); scene.add(e.root); G.fx = new Fx(scene); post = new Post(r, scene, cam); G.ui = UI; UI.g = ov.getContext('2d'); G.beadG = new THREE.SphereGeometry(.036, 10, 8); G.beadM = new THREE.MeshStandardMaterial({ color: 0xaeb8bc, metalness: 1, roughness: .32 });
  const key = new THREE.DirectionalLight(0xcfe6ea, 2.6); key.position.set(-5, 7, 9); key.castShadow = true; key.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -5.6, right: 5.6, top: 5.6, bottom: -5.6, near: 1, far: 30 }); key.shadow.bias = -.0004; key.shadow.normalBias = .03;
  const head = new THREE.SpotLight(0xffe6c4, 0, 0, .34, .75, 0), ht = new THREE.Object3D(); head.target = ht; const fire = new THREE.PointLight(0xff9a3c, 0, 5, 1.6), inn = new THREE.PointLight(0xfff0d8, 0, 5, 1.2), arc = new THREE.PointLight(0x9fdcff, 0, 6, 1.4); scene.add(key, head, ht, fire, inn, arc); L = { key, head, ht, fire, inn, arc };
  tools = buildTools(e.M); const ic = icons(r, tools, env); tools.forEach(t => { t.visible = false; scene.add(t); }); UI.init(ic); fit(); G.menu(); UI.st('menu'); r.compile(scene, cam); 
  Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '不停机离山脊'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }).then(() => { requestAnimationFrame(tick); setTimeout(() => el('boot').classList.add('ok'), 160); }); window.JH = { G, UI, A, r, P, frame, V, tools };
}
// 手里的工具：离镜头比工作面近一点，永远不会插进机器里
let ta = -.95, th_ = 0; const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hand(dt) {
  const p = G.ptr, show = G.state === 'play' && p.seen && !G.over && !G.paused && !(G.xT > 0) && (!p.touch || p.down) && G.ct > .5; tools.forEach((t, i) => t.visible = show && i === G.tool); if (!show) return; const t = tools[G.tool], f = G.held, D = Math.min(G.dist * .8, 9), s = D * .155 * (G.port ? 1.15 : 1); let x = p.x, y = p.y, a = -.95 + G.swap * .7, tx = 0, ty = .28;
  if (G.grip && G.grip.turn) { const c = G.scr(G.grip.turn.a()); a = Math.atan2(-(p.y - c.y), p.x - c.x); x = c.x; y = c.y; ty = .1; ta = a; } else ta = damp(ta, a, 16, dt); if (G.weld) { const c = G.scr(G.weld.a()); x = lerp(x, c.x, .6); y = lerp(y, c.y, .6); }
  if (G.tool === HM) { ty = .15 + .75 * (1 - G.swing); tx = -.2; } if (G.tool === OI && f) ta = -.6; if (G.tool === CO && G.spray) { x += rnd(-1, 1); y += rnd(-1, 1); }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, ta))).multiply(qa.setFromEuler(eu.set(tx, -ty, 0))); t.scale.setScalar(s);
}
function lights(dt) {
  const d = G.darkT, f = G.flash, w = G.dawn, p = G.ptr; L.key.intensity = (G.view === 'crank' ? 1.1 : 2.5) * (1 - .97 * d) + f * 7 + w * 1.6; L.key.color.setRGB(lerp(.80, 1.1, w), lerp(.90, .74, w), lerp(.94, .46, w)); scene.environmentIntensity = (G.view === 'crank' ? .26 : .55) * (1 - .9 * d) + f * (G.view === 'crank' ? .3 : .8) + w * .35; const near = G.view !== 'all' && G.view !== 'menu', c = G.scr(V(0, 0, 0)), hx = p.seen && G.state === 'play' ? p.x : G.w * .5, hy = p.seen && G.state === 'play' ? p.y : G.h * .5; L.head.position.copy(cam.position); L.ht.position.lerp(G.wld(hx, hy, G.dist), 1 - Math.exp(-dt * 12)); L.head.intensity = damp(L.head.intensity, G.state === 'play' ? G.view === 'crank' ? .06 : (G.view === 'all' ? .3 : 1.1) + d * 1.9 : 0, 6, dt); L.head.angle = near ? .27 : .22;
  if (G.lit != null) L.fire.position.copy(P(G.lit, 0, 2.95, .95)); L.fire.intensity = (G.view === 'front' ? 6 : near ? 13 : 24) * Math.pow(G.litT || 0, 3); L.inn.position.set(-.5, .7, 1.7); L.inn.intensity = (G.view === 'crank' ? .5 : 2.2) * G.e.open * (1 - .95 * d); if (G.weld) { L.arc.position.copy(G.weld.a()); L.arc.position.z += .3; L.arc.intensity = G.view === 'crank' ? rnd(.15, .5) : rnd(.5, 1.5); } else L.arc.intensity *= Math.exp(-dt * 20);
  const u = G.sky.u; u.t.value += dt * G.slow; if (G.e.xt) G.e.xt.value = G.now; u.alt.value = clamp(G.alt / 1700, 0, 1.4); u.fl.value = f * f; u.dawn.value = w; u.dark.value = damp(u.dark.value, G.xT > 0 ? 1.6 : d * .6, 14, dt); const ra = G.sky.ru; ra.t.value += dt * G.slow; ra.a.value = 1 - w; ra.sl.value = G.slow; const z = post.u; z.t.value = G.now; z.fc.value = damp(z.fc.value, G.xT > 0 ? .8 : G.fastT > 0 ? .4 : 0, 8, dt); z.dg.value = damp(z.dg.value, G.state === 'play' ? clamp((420 - G.alt) / 420) * .55 + (G.gearsIn ? 0 : .22) : 0, 3, dt); z.fl.value = f * f * .16; z.bl.value = G.over ? clamp(G.ot / 1.6) * .75 : 0; z.ex.value = 1.05 + w * .1;
}
function frame(dt, draw = true) { if (!G.paused) { G.step(dt); G.fx.step(dt * G.slow); } G.e.glow(dt, k => G.works(k)); if (!draw) return; lights(dt); hand(dt); G.fx.flush(); G.sky.pre(r, cam); post.c.render(); UI.frame(); }
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.JH_HOLD) return; frame(clamp(raw, .001, .05));
  // 掉帧就降渲染分辨率；降了没变快，说明是屏幕或浏览器限帧，退回去
  if (raw < .2 && !lock) { acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (was) { if (a > was * .88) { q = q0; lock = true; fit(); } was = 0; } else if (a > .0225 && q > .5) { if (++slowN > 1) { was = a; q0 = q; q *= .78; slowN = 0; fit(); } } else slowN = 0; } }
}
addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && post && UI.g) fit(); }).observe(el('app'));
let id = null; const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', e => { if (e.button === 2) { G.back(); return; } if (e.button > 0 || id != null) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) { } if (G.state !== 'menu') A.start(); G.ptr.touch = e.pointerType === 'touch'; G.down(...pt(e)); });
cv.addEventListener('pointermove', e => { if (id != null && e.pointerId !== id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const k of l.length ? l : [e]) G.move(...pt(k)); }); const up = e => { if (e.pointerId !== id) return; id = null; G.up(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); el('app').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
let wh = 0; addEventListener('wheel', e => { if (G.state !== 'play' || G.paused) return; const t = performance.now(); if (t - wh < 260) return; wh = t; if (e.deltaY > 0) G.back(); else if (G.view === 'all') G.tap(G.ptr.x, G.ptr.y); }, { passive: true });
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = +e.key, c = e.code; if (G.state === 'play') { if (c === 'Escape' || c === 'KeyP') UI.pause(!G.paused); else if (G.paused) return; else if (k >= 1 && k <= 6) G.pick(k - 1); else if (c === 'Space') { e.preventDefault(); G.focus(); } else if (c === 'KeyQ' || c === 'ArrowDown') G.back(); else if (c === 'ArrowRight' || c === 'KeyD') G.side(1); else if (c === 'ArrowLeft' || c === 'KeyA') G.side(-1); else if (c === 'ArrowUp' || c === 'KeyW') G.go('front'); } if (c === 'KeyM') UI.sound(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' && !G.over && !window.JH_BOT) UI.pause(true); if (A.on) A.x.suspend(); } else if (A.on) A.x.resume(); });
boot();

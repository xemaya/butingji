// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd } from '../kit.js';
import { Sky } from '../sky.js';
import { materials } from '../kit.js';
import { Post } from '../fx.js';
import { SubFx } from './fx.js';
import { GrayBoat } from './gray.js';
import { buildTools, icons, WR, PL, WD, CO, OI, HM } from '../tools.js';
import { G, P } from './game.js';
import { UI } from './ui.js';
import { S as A } from './audio.js';
const el = id => document.getElementById(id), cv = el('gl'), ov = el('ov'); let r, scene, cam, post, L, tools, last = 0, q = 1, was = 0, q0 = 1, lock = false, acc = 0, cnt = 0, slowN = 0;
const mob = matchMedia('(hover:none) and (pointer:coarse)').matches;
function fit() { const a = el('app'), w = G.w = a.clientWidth, h = G.h = a.clientHeight; if (!w || !h) return; G.port = h > w; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.7e6 : 3.2e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); UI.d = d; ov.width = w * d; ov.height = h * d; }
function boot() {
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { el('bootp').textContent = '这个浏览器打不开 WebGL2，换用新版 Chrome、Edge 或 Safari 再试。'; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(.004, .014, .02); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .1, 100); const env = scene.environment = Sky.env(r); const M = materials(); G.boat = new GrayBoat(M); scene.add(G.boat.root); G.fx = new SubFx(scene); post = new Post(r, scene, cam); G.ui = UI; UI.g = ov.getContext('2d'); G.beadG = new THREE.SphereGeometry(.026, 8, 6); G.beadM = new THREE.MeshStandardMaterial({ color: 0xaeb8bc, metalness: 1, roughness: .32 });
  const key = new THREE.DirectionalLight(0xbfe4f0, 1.3); key.position.set(-5, 7, 9); const head = new THREE.SpotLight(0xffecd0, 0, 0, .3, .7, 0), ht = new THREE.Object3D(); head.target = ht; const arc = new THREE.PointLight(0x9fdcff, 0, 4, 1.4); scene.add(key, head, ht, arc); L = { key, head, ht, arc };
  tools = buildTools(M); const ic = icons(r, tools, env); tools.forEach(t => { t.visible = false; scene.add(t); }); UI.init(ic); fit(); G.menu(); UI.st('menu');
  Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '不停机离压溃深度'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }).then(() => { requestAnimationFrame(tick); setTimeout(() => el('boot').classList.add('ok'), 160); }); window.JH = { G, UI, A, r, P, frame, V, tools, scene, post };
}
// 手里的工具：离镜头比工作面近一点，永远不会插进机器里
let ta = -.95; const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hand(dt) {
  const p = G.ptr, show = G.state === 'play' && p.seen && !G.over && !G.paused && !(G.xT > 0) && (!p.touch || p.down) && G.ct > .5; tools.forEach((t, i) => t.visible = show && i === G.tool); if (!show) return; const t = tools[G.tool], f = G.held, D = Math.min(G.dist * .72, 9), s = D * .155 * (G.port ? 1.15 : 1); let x = p.x, y = p.y, a = -.95 + (G.swap || 0) * .7, tx = 0, ty = .28;
  if (G.grip && G.grip.turn) { const c = G.scr(G.grip.turn.a()); a = Math.atan2(-(p.y - c.y), p.x - c.x); x = c.x; y = c.y; ty = .1; ta = a; } else ta = damp(ta, a, 16, dt); if (G.weld) { const c = G.scr(G.weld.a()); x = lerp(x, c.x, .6); y = lerp(y, c.y, .6); }
  if (G.tool === HM) { ty = .15 + .75 * (1 - (G.swing || 0)); tx = -.2; } if (G.tool === OI && f) ta = -.6; if (G.tool === CO && G.spray) { x += rnd(-1, 1); y += rnd(-1, 1); }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, ta))).multiply(qa.setFromEuler(eu.set(tx, -ty, 0))); t.scale.setScalar(s);
}
function lights(dt) {
  const d = G.dark || 0, p = G.ptr, play = G.state === 'play'; L.key.intensity = 1.2 * (1 - .75 * d) + G.flash * 3; scene.environmentIntensity = .3 * (1 - .8 * d); const hx = p.seen && play ? p.x : G.w * .5, hy = p.seen && play ? p.y : G.h * .5; L.head.position.copy(cam.position); L.ht.position.lerp(G.wld(hx, hy, G.dist), 1 - Math.exp(-dt * 12)); L.head.intensity = play ? .4 + d * 2 : 0; if (G.weld) { L.arc.position.copy(G.weld.a()); L.arc.position.z += .2; L.arc.intensity = rnd(.6, 1.6); } else L.arc.intensity *= Math.exp(-dt * 20);
  const z = post.u; z.t.value = G.now; z.fc.value = damp(z.fc.value, G.xT > 0 ? .8 : G.fastT > 0 ? .35 : 0, 8, dt); z.dg.value = damp(z.dg.value, play ? clamp((320 - G.sim.d) / 320) * .5 + (G.core ? .2 : 0) : 0, 3, dt); z.fl.value = G.flash * G.flash * .16; z.bl.value = G.over ? clamp(G.ot / 1.6) * .8 : 0;
}
function frame(dt, draw = true) {
  if (!G.paused) { G.step(dt); const gd = dt * G.slow; if (G.state === 'play') for (const f of G.faults) if (!f.done && f.jet) { const j = f.jet(); G.fx.jet(j, gd); } G.fx.step(gd); } if (!draw) return; G.boat.frame(G, dt); lights(dt); hand(dt); G.fx.flush(); post.c.render(); UI.frame();
}
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.JH_HOLD) return; frame(clamp(raw, .001, .05));
  // 掉帧就降渲染分辨率；降了没变快，说明是屏幕或浏览器限帧，退回去
  if (raw < .2 && !lock) { acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (was) { if (a > was * .88) { q = q0; lock = true; fit(); } was = 0; } else if (a > .0225 && q > .5) { if (++slowN > 1) { was = a; q0 = q; q *= .78; slowN = 0; fit(); } } else slowN = 0; } }
}
addEventListener('resize', () => r && post && fit()); new ResizeObserver(() => { if (r && post && UI.g) fit(); }).observe(el('app'));
let id = null; const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', e => { if (e.button === 2) { G.back(); return; } if (e.button > 0 || id != null) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) { } if (G.state !== 'menu') A.start(); G.ptr.touch = e.pointerType === 'touch'; G.down(...pt(e)); });
cv.addEventListener('pointermove', e => { if (id != null && e.pointerId !== id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const k of l.length ? l : [e]) G.move(...pt(k)); }); const up = e => { if (e.pointerId !== id) return; id = null; G.up(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); el('app').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
let wh = 0; addEventListener('wheel', e => { if (G.state !== 'play' || G.paused) return; const t = performance.now(); if (t - wh < 260) return; wh = t; if (e.deltaY > 0) G.back(); else if (G.view === 'all') G.tap(G.ptr.x, G.ptr.y); }, { passive: true });
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = +e.key, c = e.code; if (G.state === 'play') { if (c === 'Escape' || c === 'KeyP') UI.pause(!G.paused); else if (G.paused) return; else if (k >= 1 && k <= 6) G.pick(k - 1); else if (c === 'Space') { e.preventDefault(); G.focus(); } else if (c === 'KeyQ' || c === 'ArrowDown') G.back(); else if (c === 'ArrowRight' || c === 'KeyD') G.side(1); else if (c === 'ArrowLeft' || c === 'KeyA') G.side(-1); else if ((c === 'ArrowUp' || c === 'KeyW') && G.coreOpen) UI.jump('core'); } if (c === 'KeyM') UI.sound(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' && !G.over && !window.JH_BOT) UI.pause(true); if (A.on) A.x.suspend(); } else if (A.on) A.x.resume(); });
boot();

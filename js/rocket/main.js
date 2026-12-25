// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, clamp, lerp, damp, rnd, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { Fx, Post } from '../fx.js';
import { rig, aim } from '../light.js';
import { loadTools, icons } from '../tools.js';
import { rocketTools, WR } from './tools.js';
import { Body } from './body.js';
import { loadRocket } from './model.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { S as A } from './audio.js';
import { Show } from './show.js';
import { shell } from '../shell.js';
import L from './layout.js';
import { U } from './glsl.js';
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, cam, post, K, tools, last = 0, q = 1, was = 0, q0 = 1, lock = false, acc = 0, cnt = 0, slowN = 0, gone = false;
const mob = matchMedia('(hover:none) and (pointer:coarse)').matches || /[?&]phone\b/.test(location.search);
let fk = ''; // 尺寸没变就不重设：重设会清掉画面，转屏时会闪
function fit(force) { const a = el('app'); if (!a) return; const w = a.clientWidth, h = a.clientHeight, key = [w, h, devicePixelRatio, q].join(); if (!w || !h || key === fk && !force) return false; fk = key; G.w = w; G.h = h; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.2e6 : 3.2e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); G.pw = Math.floor(w * d * k); if (G.hud) G.hud.room(); return true; }
async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  if (home.title) el('boot').remove(); // 主界面自己盖着静态图，这里什么都不出
  const bar = t => { const b = el('bootp'); if (b) b.textContent = t; };
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { bar('这个浏览器打不开三维画面，换一个新版的再试。'); return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = false; r.info.autoReset = false; scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .2, 140); const env = scene.environment = Sky.env(r), M = materials(); let got = 0, pc = -1; const all = mob ? 3.34e6 : 6.73e6;
  const on = n => { got += n; const p = Math.min(99, got / all * 100 | 0); if (p > pc) { pc = p; bar(p + '%'); home.send('load', { p: p / 100 }); } }; let model;
  try { [model] = await Promise.all([loadRocket(r, mob, on), loadTools(on).catch(e => console.warn('工具模型没载入，用简版', e))]); } catch (e) { console.error(e); bar('没有下载完，刷新再试。'); return; }
  G.model = model; G.body = new Body(model); scene.add(G.body.root); G.fx = new Fx(scene); post = new Post(r, scene, cam); G.ui = UI; const fire = new THREE.PointLight(0xffa04a, 0, 7, 1.4), arc = new THREE.PointLight(0x9fdcff, 0, 5, 1.4), head = new THREE.DirectionalLight(0xfff0dc, .5); K = { ...rig(scene), fire, arc, head }; scene.add(fire, arc, head, head.target); scene.background = new THREE.Color(.004, .006, .011);
  tools = rocketTools(M); const ic = icons(r, tools, env); tools.forEach(t => { t.visible = false; scene.add(t); }); stub(tools[WR]); UI.init(ic); fit(); G.show = new Show({ G, cam, tool: tools[2], q0: new THREE.Quaternion(), e0: new THREE.Euler() }); G.menu(); UI.st('menu'); window.JH = { G, UI, A, r, P: v => v, frame, V, tools, scene, post, grip, L };
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '机械急诊室火箭发动机吨燃料壁温'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); await r.compileAsync(scene, cam).catch(() => { }); requestAnimationFrame(tick); G.show.onend = () => { UI.hush(); home.send('showend'); };
  setTimeout(() => { const b = el('boot'); if (home.full != null) UI.go(!!home.full); if (b) b.classList.add('ok'); G.tt = 0; requestAnimationFrame(() => home.send('ready')); setTimeout(() => loadTools.sharpen(), 3000); }, 160);
}
// 咬在零件上的工具：从工具栏飞过去，按零件大小画，手柄朝外；不对就弹开。画在零件前面一点，不会插进机器里
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function stub(t) { t.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x < .32 ? x : x < 1.5 ? .32 + (x - .32) * .36 : x - .755); } p.needsUpdate = true; o.geometry.computeBoundingSphere(); }); } // 扳手的柄截短，转起来不扫到半个屏幕
function hand() {
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = G.state === 'play' && !G.over && !G.paused && !(G.xT > 0) && f && !f.done && tools[G.tool] && (b || G.fl > 0); tools.forEach((t, i) => t.visible = !!on && i === G.tool); if (!on) return;
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d);
}
let dof = 0; function lights(dt) {
  const s = G.sim, m = G.m, f = G.flash, x = G.xT > 0, near = !!G.cur, u = post.u, sw = G.show.active; K.key.intensity = (3.1 + f * 4) * (sw ? .15 + .85 * U.uKy.value : 1); K.rim.intensity = 2.4 + f * 3; scene.environmentIntensity = .62; K.fire.position.set(1.2, .15, .55); K.fire.intensity = m.flame * (3.2 + .5 * Math.sin(G.now * 27) * Math.sin(G.now * 17)); K.head.position.copy(cam.position); K.head.target.position.copy(cam.position).add(V(0, 0, -1).applyQuaternion(cam.quaternion)); K.head.target.updateMatrixWorld();
  if (G.weld) { K.arc.position.copy(G.weld.at(G.weld.i)).z += .3; K.arc.intensity = rnd(1, 3); } else K.arc.intensity *= Math.exp(-dt * 20); const c = near ? G.cur.a() : V(-.2, 0, 0); aim(K, c, near ? 2.2 : 5.6); dof = damp(dof, x || mob || !near && !sw ? 0 : .3, 5, dt); post.focus(G.dist, dof < .02 ? 0 : dof);
  u.t.value = G.now; u.ao.value = x || mob ? 0 : 1; u.fc.value = damp(u.fc.value, x ? .8 : G.fastT > 0 ? .35 : 0, 8, dt); u.dg.value = damp(u.dg.value, G.state === 'play' ? clamp((.97 - s.reach) * 1.6) * .34 : 0, 3, dt); u.fl.value = f * f * .16; u.bl.value = sw ? G.show.fade : G.over ? clamp((G.ot - .6) / 2) * .72 : 0; u.lb.value = sw ? G.show.lb : 0;
  // 热浪：喷管发红时，它上方的空气在抖
  const z = u.hz.value, hot = !x && !mob && s.hot > .6 ? clamp((s.hot - .6) * 2) : 0, p = G.scr(V(2.3, .8, .2)); z[0].set(p.x / G.w, 1 - p.y / G.h, p.k * .9 / G.h, hot * .7); for (let i = 1; i < 4; i++) z[i].w = 0;
}
// 漏出来的燃料是一股白汽，烧穿的地方往外喷火星；结冰的阀往下飘冷气
function leaks(gd) {
  if (G.state !== 'play' || G.over || G.xT > 0) return; const N = mob ? .6 : 1; for (const f of G.open_()) { const n = f.constructor.name; if (n === 'Flange' && Math.random() < gd * 34 * N * (1 - f.p * .7)) G.fx.steam(f.a(), 1, { vx: rnd(-.5, .5), vy: (f.k === 'K' ? 1 : -1) * rnd(.6, 1.6), vz: rnd(.3, .9), s0: .06, s1: rnd(.3, .6), life: rnd(.35, .7), a: .22, c: [.70, .80, .86] }); if (n === 'Burn' && f.st === 1 && Math.random() < gd * 26 * N) G.fx.fire(f.hole(), 1, .6); if (n === 'Rotor' && !f.st && Math.random() < gd * 12) G.fx.spark(f.hole(), 2, 2); if (n === 'Tube' && Math.random() < gd * 16 * N) G.fx.steam(f.hole(), 1, { s0: .05, s1: .3, a: .2, c: [.70, .80, .86] }); }
  G.sim.ice.forEach((v, k) => { if (v > .3 && Math.random() < gd * 5 * v * N) { const p = L.valves[k]; G.fx.smoke(V(p[0] + rnd(-.25, .25), p[1] - .2, p[2]), 1, .55, { a: .07, vx: rnd(-.1, .1), vy: rnd(-.5, -.2), vz: .1, w: .2, s0: .12, s1: rnd(.3, .5) }); } });
}
function frame(dt, draw = true) {
  if (G.show.active) { tools.forEach(t => t.visible = false); G.show.step(dt); if (!G.show.active) return; if (!draw) return; G.body.frame(G, dt); lights(dt); paint(); return; }
  if (!G.paused) { G.step(dt); leaks(dt * G.slow); G.fx.step(dt * G.slow); } if (!draw) return; const d = G.paused ? 0 : dt; G.body.frame(G, d); lights(d); hand(); paint(); UI.frame(d);
}
function paint() { G.fx.flush(); r.info.reset(); post.c.render(); }
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.JH_HOLD || document.hidden || gone) return; frame(clamp(raw, .001, .05));
  // 掉帧就降渲染分辨率；降了没变快，说明是屏幕或浏览器限帧，退回去
  if (raw < .2 && !lock) { acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (was) { if (a > was * .88) { q = q0; lock = true; fit(); } was = 0; } else if (a > .0225 && q > .5) { if (++slowN > 1) { was = a; q0 = q; q *= .78; slowN = 0; fit(); } } else slowN = 0; } }
}
addEventListener('resize', () => r && post && fit()); new ResizeObserver(() => { if (post && G.hud && fit() && window.JH && !window.JH_HOLD && !gone) frame(1e-4); }).observe(el('app')); // 这时候这一帧已经画过了，清掉了要补一张
const skip = () => { if (!G.show || !G.show.active) return false; if (G.show.t > .6) G.show.stop(); return true; }; cv.addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (e.code !== 'KeyM') skip(); });
shell.away(off => { if (A.on) off ? A.x.suspend() : A.x.resume(); }); // 切到后台，声音停住；暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud.pause(true); el('app').classList.add('gone'); setTimeout(() => { if (gone) { el('g-p').textContent = '画面没有接回来，重新载入再试。'; el('g-re').hidden = false; } }, 6000); });
cv.addEventListener('webglcontextrestored', async () => { try { scene.environment = Sky.env(r); await G.model.relight(r); await loadTools.again(); fit(true); gone = false; el('app').classList.remove('gone'); } catch (e) { console.error(e); el('g-re').hidden = false; } }); el('g-re').addEventListener('click', () => location.reload());
// 离开页面（或主界面把 iframe 拿掉）时马上还掉显存，不等浏览器回收
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
boot();

import { FrameBudget, skipIdle, resting } from '../pace.js';
// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd, materials } from '../kit.js';
import { Fx, Post } from '../fx.js';
import { Night } from './stage.js';
import { Duel } from './duel.js';
import { icons } from '../tools.js'; import { loadGear, buildGear, gearIcons } from '../gear.js'; import { Hand } from '../hand.js';
import { TOOLS, GR, TO, LN } from './tools.js'; import { stroke, oil } from '../chain.js'; import { Probe } from '../xray.js'; import { Fog } from '../fog.js';
import { Body, mob } from './body.js';
import { G, D2 } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js'; import { FACE } from './space.js';
import { S as A } from './audio.js';
import { Show } from './show.js';
import { shell } from '../shell.js';
import L from './layout.js';
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, cam, post, night, tools, parts, probe, last = 0, q = 1;
let fk = ''; // 尺寸没变就不重设：重设会清掉画面，转屏时会闪
const budget = new FrameBudget(mob, .90);
q = budget.scale;
function fit(force) { const a = el('app'); if (!a) return; const w = a.clientWidth, h = a.clientHeight, key = [w, h, devicePixelRatio, q].join(); if (!w || !h || key === fk && !force) return false; fk = key; G.w = w; G.h = h; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.2e6 : 3.2e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); if (G.hud) G.hud.room(); return true; }
async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  if (home.title) el('boot').remove(); // 主界面自己盖着静态图，这里什么都不出
  const bar = t => { const b = el('bootp'); if (b) b.textContent = t; };
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { bar('这个浏览器打不开三维画面，换一个新版的再试。'); return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; scene = new THREE.Scene(); scene.background = new THREE.Color(0x020406); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .2, 90); let got = 0; const all = SIZE;
  let pc = -1; const on = n => { got += n; const p = Math.min(99, got / all * 100 | 0); if (p > pc) { pc = p; bar(p + '%'); home.send('load', { p: p / 100 }); } }; for (let i = 0; ; i++) try { await Promise.all([Body.load(on), loadGear(on)]); break; } catch (e) { if (i > 1) { bar('零件没下全，刷新再试。'); throw e; } got = 0; await new Promise(k => setTimeout(k, 800)); }
  const env = scene.environment = Night.env(r); materials(); G.body = new Body(env); scene.add(G.body.root); G.fx = G.body.fx = new Fx(scene); G.ui = UI; G.fog = new Fog(scene, { face: FACE }); night = new Night(scene); G.duel = new Duel(env); post = new Post(r, scene, cam); if (mob) post.lite = true; tune();
  tools = buildGear(); parts = new Hand({ tools, table: TOOLS, cam }); probe = new Probe(r, tools, parts, { show: (kind, on) => G.body.window(on ? kind : null) }); const ic = gearIcons(r, tools, env), N = G.body.icons(), pi = icons(r, Object.values(N), env); tools.forEach(t => { t.visible = false; scene.add(t); }); UI.init(ic, Object.fromEntries(Object.keys(N).map((k, i) => [k, pi[i]]))); fit(); G.show = new Show({ ui: UI, spray, post, night, tools }); G.menu(); UI.st('menu'); window.JH = { G, UI, A, r, D2, frame, V, tools, scene, night, post, grip, Body }; warm();
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '飓风急修发动机水温加速减速小野'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); requestAnimationFrame(tick); G.show.onend = () => { UI.hush(); home.send('showend'); };
  setTimeout(() => { const b = el('boot'); if (home.full != null) UI.go(!!home.full); if (b) b.classList.add('ok'); G.tt = 0; requestAnimationFrame(() => home.send('ready')); setTimeout(() => Body.sharpen().then(() => loadGear.sharpen()), 900); }, 160);
}
// 着色器第一次用到才编译，手机上会卡一下：趁还盖着载入画面，把藏着的也都画一遍
function warm() {
  const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); G.fx.pop(V(), .01); G.fx.steam(V(), 1); G.fx.flush();
  try { r.compile(scene, cam); post.c.render(); G.duel.prepare(r); }
  catch (e) { console.warn('预热失败，首次显示时重试', e); }
  finally { hid.forEach(o => { o.visible = false; }); G.fx.a.length = 0; G.fx.flush(); }
}
// 咬在零件上的工具：从工具栏飞过去，按零件大小画，手柄朝外；不对就弹开。画在零件前面一点，不会插进机器里
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hand(dt) {
  const live = G.state === 'play' && !G.over; if (probe.step(dt, G.faults, live)) return; if (G.air && live && !G.paused && tools[G.tool]) { G.fog.gun(dt, tools, parts); return; }
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = live && !G.paused && !G.dark && f && !f.done && tools[G.tool] && (b || G.fl > 0); tools.forEach((t, i) => t.visible = !!on && i === G.tool); const h = !!on && !b && G.held === f; const pm = on && f.s && f.s.m === 'pump'; parts.idle(dt, { on: !!on, tool: G.tool, spin: G.spin, pull: h && G.tool === GR || G.got && G.tool === GR ? 1 : 0, w: .10, weld: !!G.weld, heat: G.fire, spray: !!G.spray, held: h && pm, stroke: pm ? stroke(f) : null, oil: pm ? oil(f) : null, bad: !!b }); if (!on) return; // 套筒、爪子、火口、活塞都是公用的那套，这里只管画在哪
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position; // 夹着新零件飞过去的路上，零件跟着钳口走
}
// 喷出来的东西：水、汽、火、热气
function spray(j, dt) {
  const n = j.n, p = j.p, q = clamp(j.q, 0, 1.3), F = G.fx, W = (j.wide || .2) * .5; if (Math.random() < dt * (j.fire ? 34 : 22) * q) { if (j.fire) F.add({ ty: 1, x: p.x, y: p.y, z: p.z, vx: n.x * 2.4 + rnd(-.4, .4), vy: n.y * 2 + rnd(0, .9), vz: n.z * 2.4, s0: .16, s1: .06, life: rnd(.18, .34), c: [3.4, 1.2, .25], a: .9 }); else F.steam(p.clone().add(V(rnd(-.1, .1), 0, rnd(-W, W))), 1, { vx: n.x * 2.2 + rnd(-.3, .3) + .6, vy: n.y * 2.2 + rnd(.1, .9), vz: n.z * 2.0 + rnd(-.3, .3), w: 0, s0: .07, s1: rnd(.28, j.steam ? .8 : .5), a: j.steam ? .30 : .16, life: rnd(.4, .8) }); }
  if (!j.steam && !j.fire) for (let k = Math.random() < dt * 70 * q % 1 ? 2 : 1; k--;) F.add({ ty: 2, x: p.x, y: p.y, z: p.z + rnd(-W, W), vx: n.x * 4 + rnd(-.6, .6), vy: n.y * 4 + rnd(-.4, .9), vz: n.z * 4 + rnd(-.6, .6), g: j.hot ? 1 : 9, s0: .018, s1: .008, el: 6, life: rnd(.18, .42), c: j.hot ? [3, 1.4, .5] : [1.0, 1.25, 1.35], a: .85 * q });
}
function flows(gd) {
  if (G.state !== 'play' || G.dark) return; for (const f of G.faults) if (!f.done && f.jet) { const j = f.jet(); if (j) spray(f.sound ? { ...j, q: .10, wide: 0 } : j, gd); }
  if (!grip.t || G.fl < 1) return; const f = grip.t, p = f.a(), F = G.fx; // 火和冷气是公用的 Hand 画的，这里只加打到零件上的那一下
  if (G.spray === LN) { if (Math.random() < .4) F.steam(p, 1, { a: .16, s1: .34, life: .35 }); } else if (G.spray === TO) { if (Math.random() < .25) F.spark(p, 1, 2); }
  else if (G.weld && G.held === f) { F.pop(p, .16, [2.6, 3.4, 4.6]); if (Math.random() < gd * 40) F.spark(p, 2, 2.6); }
}
// 画面处理的底子：偏青的暗部、暖的高光，泛光只给灯和火
const SIZE = 2.8e6; function tune() { const u = post.u; u.sat.value = 1.12; u.vg.value = .50; u.gr.value = .016; u.lift.value.set(.0004, .0012, .0018); u.gain.value.set(1.03, 1, .97); Object.assign(post.b, { strength: .55, threshold: 1.25 }); }
let dof = 0; const fw = V();
function lights(dt) {
  night.step(dt, cam); const f = G.cur, x = G.dark, z = post.u, head = G.view === 'head'; fw.set(0, 0, -1).applyQuaternion(cam.quaternion); const p = f ? (f.look || f.a()) : head ? V(0, .9, 1.2) : V(-.6, .6, .8), d = p.clone().sub(cam.position).dot(fw); dof = damp(dof, x || mob ? 0 : f ? .50 : head ? .16 : .10, 5, dt); post.focus(d, dof < .02 ? 0 : dof);
  z.t.value = G.now; z.ao.value = x ? 0 : 1; z.ex.value = 1.05; z.fc.value = damp(z.fc.value, x ? .35 : 0, 8, dt); const s = G.sim, play = G.state === 'play'; z.dg.value = damp(z.dg.value, play ? clamp((s.T - .80) * 2.2) * .5 : 0, 3, dt); z.fl.value = G.flash * G.flash * .16; z.bl.value = G.over ? clamp(G.ot / 2.4) * .6 : 0; haze();
}
// 热浪：排气管和水箱上方的空气在抖，水越烫抖得越厉害
function haze() { const z = post.u.hz.value, s = G.sim, on = !G.dark && !post.lite, H = [[V(-1.2, .55, 1.25), .5], [V(1.2, .55, 1.25), .5], [V(L.rad.x, 2.3, 0), clamp((s.T - .6) * 2.5)]]; for (let i = 0; i < 4; i++) { const h = H[i]; if (!on || !h || h[1] < .03) { z[i].w = 0; continue; } const c = G.scr(h[0]); z[i].set(c.x / G.w, 1 - c.y / G.h, c.k * .7 / G.h, h[1] * .8 * Math.min(1.3, c.k / 110)); } }
function paint() { G.fx.flush(); G.fog.draw(); r.info.reset(); post.c.render(); }
function frame(dt, draw = true) {
  if (G.show.active) { tools.forEach(t => t.visible = false); G.show.step(dt); const i = tools.findIndex(t => t.visible); parts.idle(dt, { on: i >= 0, tool: i, pull: i === GR, w: .10, weld: !!(G.show.s && G.show.s.weld) }); if (!G.show.active || !draw) return; G.show.draw(dt); paint(); return; }
  if (!G.paused) { G.step(dt); const gd = dt * G.slow; if (draw) flows(gd); G.fx.step(gd); } if (!draw) return; G.body.frame(G.paused ? 0 : dt); lights(dt); hand(dt);
  if(G.duel.step(G)) { r.info.reset(); G.duel.draw(post); }
  else paint();
  UI.frame(G.paused ? 0 : dt);
}
function tick(now) {
  requestAnimationFrame(tick);
  if (window.JH_HOLD || document.hidden || gone) { last=now; return; }
  if (skipIdle(G,now-last)) return;
  const raw=(now-last)/1000; last=now;
  const resolution=budget.sample(raw,resting(G),!G.hud?.grip?.touch && !G.cur);
  if(resolution!==q){ q=resolution; fit(); }
  frame(clamp(raw,.001,.05));
}
addEventListener('resize', () => r && G.hud && fit()); new ResizeObserver(() => { if (G.hud && fit() && window.JH && !window.JH_HOLD && !gone) frame(1e-4); }).observe(el('app')); // 这时候这一帧已经画过了，清掉了要补一张
const skip = () => { if (!G.show || !G.show.active) return false; if (G.show.t > .6) G.show.stop(); return true; }; cv.addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (e.code !== 'KeyM') skip(); });
shell.away(off => { if (A.on) off ? A.x.suspend() : A.x.resume(); }); // 切到后台，声音停住；暂停由 hud.js 管
// 显卡收回了画面：停下来，等系统还回来再接着修
let gone = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud && G.hud.pause(true); el('app').classList.add('gone'); setTimeout(() => { if (gone) { el('g-p').textContent = '画面没有接回来，重新载入再试。'; el('g-re').hidden = false; } }, 6000); });
cv.addEventListener('webglcontextrestored', async () => { try { G.body.p.env(scene.environment = Night.env(r)); await Promise.all([Body.again(), loadGear.again()]); fit(true); gone = false; el('app').classList.remove('gone'); } catch (e) { console.error(e); el('g-re').hidden = false; } }); el('g-re').addEventListener('click', () => location.reload());
// 离开页面（或选关把 iframe 拿掉）时马上还掉显存，不等浏览器回收；手机上反复进出才不会越积越多
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
boot();

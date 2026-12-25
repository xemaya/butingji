// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { Engine, N } from './engine.js';
import { Sky } from './sky.js';
import { Fx, Post } from './fx.js';
import { rig, aim, SUN } from './light.js';
import { Show } from './show.js';
import { buildTools, loadTools, icons } from './tools.js';
import { Hand, Drops, Beads } from './hand.js';
import { Stage } from './stage.js';
import { host } from './host.js';
import { grip, pose } from './engine-bite.js';
import { G, P } from './game.js';
import { Union } from './faults.js';
import { UI } from './ui.js';
import { A } from './audio.js';
const el = id => document.getElementById(id), cv = el('gl'), ov = el('ov'); let r, scene, cam, post, L, tools, hands, drops, beads, stage, last = 0, q = 1, was = 0, q0 = 1, lock = false, acc = 0, cnt = 0, slowN = 0;
const mob = matchMedia('(hover:none) and (pointer:coarse)').matches;
function fit() { const a = el('app'), w = G.w = a.clientWidth, h = G.h = a.clientHeight; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.2e6 : 3e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); G.sky.size(w * d * k, h * d * k); UI.d = d; ov.width = w * d; ov.height = h * d; if (UI.tools) UI.room(); if (stage) stage.place(V(-1.5, 5.1, .2), V(0, .3, .8), 1.1); }
const SIZE = 2.32e6; // 第一批要下载的字节数（模型加小贴图），只用来算百分比
const FULL = /^#full-([01])$/.exec(location.hash); let ready = false, want = null; // want：还没载完就点了开始，载完马上开修
async function boot() {
  const say = t => el('bootp').textContent = t; host.open('engine', { start: m => ready ? G.start(!!m.hard) : want = { hard: !!m.hard }, show: () => ready && G.show.start(), stop: () => ready && G.show.stop() }); if (host.inside && !FULL) el('boot').hidden = true;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { say('这个浏览器打不开 WebGL2，换用新版 Chrome、Edge 或 Safari 再试。'); el('boot').hidden = false; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  let n = 0; const at = p => { say(`${p * 100 | 0}%`); host.send('load', { p }); }, on = k => { n += k; at(Math.min(.95, n / SIZE * .95)); }; at(0); for (let i = 0; ; i++) try { await Promise.all([Engine.load(on), loadTools(on)]); break; } catch (e) { if (i > 1) { say('零件没下全，刷新再试。'); el('boot').hidden = false; throw e; } n = 0; await new Promise(k => setTimeout(k, 800)); }
  await new Promise(k => setTimeout(k, 30)); scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .1, 100); scene.add(cam); const env = scene.environment = Sky.env(r); G.sky = new Sky(scene); const e = G.e = new Engine(); scene.add(e.root); G.fx = new Fx(scene); post = new Post(r, scene, cam); G.ui = UI; UI.g = ov.getContext('2d');
  const head = new THREE.SpotLight(0xffe6c4, 0, 0, .34, .75, 0), ht = new THREE.Object3D(); head.target = ht; const fire = new THREE.PointLight(0xff9a3c, 0, 5, 1.6), inn = new THREE.PointLight(0xfff0d8, 0, 5, 1.2), arc = new THREE.PointLight(0x9fdcff, 0, 6, 1.4); L = { ...rig(scene), head, ht, fire, inn, arc }; scene.add(head, ht, fire, inn, arc); stage = new Stage(scene, G.sky);
  tools = buildTools(e.M); const ic = icons(r, tools, env); tools.forEach(t => { t.visible = false; scene.add(t); }); UI.init(ic); work(); fit(); G.show = new Show({ G, L, post, scene, cam, e, A }); G.show.onend = () => { stage.fade(1); host.send('showend'); }; G.reset(); G.title(); at(.97); await r.compileAsync(scene, cam).catch(() => { });
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '拆开前盖油压在掉'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); window.JH = { G, UI, A, r, P, frame, V, tools, L, post, scene, Engine, sleep, grip, stage };
  if (FULL) { stage.k = 0; G.start(FULL[1] === '1'); } off.bg = document.hidden && !window.JH_BOT; frame(1 / 60); run(); ready = true; el('boot').classList.add('ok'); host.send('load', { p: 1 }); host.send('ready'); if (want) G.start(want.hard); setTimeout(() => Engine.sharpen().then(() => loadTools.sharpen()), 900); // 先能玩，再把清晰的贴图一张张换上
}
// 咬着的工具和它们留下的痕迹：动作在 hand.js，画在哪由 engine-bite.js 的 pose 定，这里接起来
const tv = V(); // 工具头上一刻在哪，接着拧下一颗螺栓时从这里过去
function work() {
  drops = new Drops(scene); beads = new Beads(); G.bead = (f, j) => { if (!f.bm) { f.bm = beads.open(f.par(), f.L.length); G.beads.push(f.bm); } const p = f.L[j]; beads.add(f.bm, p[0], p[1], f.bz); };
  hands = new Hand({ tools, cam, on: {
    spray(q, dt) { const f = grip.t; if (!f || Math.random() > dt * 46) return; const d = f.a().sub(q).normalize().multiplyScalar(4.2); G.fx.add({ x: q.x, y: q.y, z: q.z, vx: d.x + rnd(-.5, .5), vy: d.y + rnd(-.5, .5), vz: d.z, s0: .03, s1: rnd(.25, .45), life: rnd(.18, .32), c: [.66, .76, .80], a: .26 }); },
    drop(q) { G.fx.add({ ty: 3, x: q.x, y: q.y - .05, z: q.z, vz: -1.2, g: 7, s0: .036, s1: .03, life: .34, c: [.16, .085, .02] }); const f = G.held; if (f && f.ok) { const w = f.a(), a = rnd(TAU); drops.add(G.e.carrier, w.add(V(Math.cos(a) * .13, Math.sin(a) * .13, .02)), rnd(.022, .034)); } } } });
}
function hand(dt) {
  if (G.time < .1) drops.clear(); const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = G.state === 'play' && !G.over && !G.paused && !(G.xT > 0) && f && !f.done && (b || G.fl > 0), s = { tool: G.tool, at: null, swing: G.swing || 0, spray: !!G.spray, held: !!G.held, weld: !!G.weld, beat: 0 };
  if (on) { // 从工具栏那一格飞过去咬住；不对就弹开，往下掉
    const q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : Math.min(1, G.fl), u = 1 - (1 - k) ** 3; let z = 1, a = q.a; q.v.addScaledVector(V().subVectors(cam.position, q.v).normalize(), q.up);
    if (k < 1) { const p = G.scr(q.v), c = G.relay ? G.scr(tv) : UI.slot(G.tool); let x = lerp(c.x, p.x, u), y = lerp(c.y, p.y, u) - Math.sin(u * Math.PI) * 24; if (!G.relay) z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 120; y += v * v * 200 - v * 110; a -= v * 4; z *= 1 - v * .5; } q.v.copy(G.wld(x, y, p.d)); } else tv.copy(q.v);
    s.at = { v: q.v, s: q.s * z, a, tilt: q.tilt }; if (!b && k >= 1) { s.snap = G.tool === 0; s.p = f.p; s.pull = G.tool === 1; s.w = q.w; s.beat = f.beat ? f.phase ? f.phase() : f.f() : 0; }
  }
  hands.step(dt, s); if (!G.paused) { drops.step(dt * G.slow); beads.step(dt); chill(dt * G.slow); }
}
// 喷凉的缸结一层霜，化得慢；冷气往下沉。松掉的接头把油甩在旁边的缸壁上
function chill(dt) {
  const k = G.spray && grip.t ? grip.t.k : -1; for (const c of G.e.cyls) { const on = c.k === k && c.temp < .55; c.frost = clamp((c.frost || 0) + (on ? dt * .75 : -dt * (.07 + c.temp * .30))); if (c.frost > .35 && Math.random() < dt * 5 * c.frost) G.fx.smoke(P(c.k, rnd(-.5, .5), rnd(2, 3.2), .62), 1, .5, { a: .07, vx: 0, vy: rnd(-.5, -.2), vz: .15, w: .3, s0: .12, s1: rnd(.4, .7) }); }
  for (const f of G.faults) if (!f.done && f instanceof Union && Math.random() < dt * 3.2) drops.add(G.e.cyls[f.k].g, P(f.k, rnd(.36, .60), rnd(1.75, 2.35), rnd(.50, .56)), rnd(.020, .036));
}
// 影子和景深跟着镜头走：近景收紧影子范围，远处稍微虚掉
const fw = V(); let R0 = 5.6, dof = 0;
function lens(dt, p, R, d, ap) { R0 = damp(R0, R, 7, dt); dof = damp(dof, ap, 5, dt); aim(L, p, R0); post.focus(d, dof < .02 ? 0 : dof); }
function lights(dt) {
  const d = G.darkT, f = G.flash, w = G.dawn, p = G.ptr, v = G.view, u0 = G.cur, cr = v === 'crank', near = !!u0 || v !== 'all' && v !== 'title', x = G.xT > 0; L.key.intensity = (cr ? 1.7 : 3.9) * (1 - .97 * d) + f * 9 + w * 2.4; L.key.color.setRGB(lerp(.80, 1.1, w), lerp(.90, .74, w), lerp(.94, .46, w)); L.rim.intensity = (cr ? .5 : 2.2) * (1 - .9 * d) + f * 5; scene.environmentIntensity = (cr ? .55 : .92) * (1 - .92 * d) + f * (cr ? .4 : 1) + w * .4;
  const hp = u0 ? G.scr(u0.a()) : p.seen && !p.touch && G.state === 'play' ? p : { x: G.w * .5, y: G.h * .5 }, hx = hp.x, hy = hp.y; L.head.position.copy(cam.position); L.ht.position.lerp(G.wld(hx, hy, G.dist), 1 - Math.exp(-dt * 12)); L.head.intensity = damp(L.head.intensity, G.state === 'play' ? cr ? .10 : (v === 'all' ? .4 : 1.4) + d * 2.4 : 0, 6, dt); L.head.angle = near ? .27 : .22;
  if (G.lit != null) L.fire.position.copy(P(G.lit, 0, 2.95, .95)); L.fire.intensity = (v === 'front' ? 6 : near ? 13 : 24) * Math.pow(G.litT || 0, 3); L.inn.position.set(-.5, .7, 1.7); L.inn.intensity = (cr ? .7 : 2.6) * G.e.open * (1 - .95 * d); if (G.weld) { L.arc.position.copy(G.weld.a()); L.arc.position.z += .3; L.arc.intensity = cr ? rnd(.15, .5) : rnd(.5, 1.5); } else L.arc.intensity *= Math.exp(-dt * 20);
  fw.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(G.dist).add(cam.position); if (u0) fw.copy(u0.a()); else if (v === 'all' || v === 'title') fw.set(0, 0, 0); lens(dt, fw, near ? Math.min(5.6, G.dist * .325 * Math.max(1, cam.aspect) * 1.15) : 5.6, G.dist, x || mob ? 0 : cr ? 0 : u0 ? .42 : typeof v === 'number' ? .55 : v === 'front' ? .30 : v === 'title' ? .22 : 0);
  const u = G.sky.u; u.t.value += dt * G.slow; if (G.e.xt) G.e.xt.value = G.now; u.alt.value = clamp(G.alt / 1700, 0, 1.4); u.fl.value = f * f; u.dawn.value = w; u.dark.value = damp(u.dark.value, x ? 1.6 : d * .6, 14, dt); const ra = G.sky.ru; ra.t.value += dt * G.slow; ra.a.value = 1 - w; ra.sl.value = G.slow; const z = post.u; z.t.value = G.now; z.ao.value = x ? 0 : 1; z.fc.value = damp(z.fc.value, x ? .8 : G.fastT > 0 ? .4 : 0, 8, dt); z.dg.value = damp(z.dg.value, G.state === 'play' ? clamp((420 - G.alt) / 420) * .55 + (G.gearsIn ? 0 : .22) : 0, 3, dt); z.fl.value = f * f * .16; z.bl.value = G.over ? clamp(G.ot / 1.6) * .75 : 0; z.ex.value = 1.05 + w * .1; haze(); const k0 = stage.k, k1 = G.state === 'title' ? 1 : 0; stage.fade(k0 < k1 ? Math.min(k1, k0 + dt / .9) : Math.max(k1, k0 - dt / 1.1)); stage.light(L);
}
// 热浪：最烫的四个缸上方的空气在抖
const hot = []; function haze() { const z = post.u.hz.value, on = G.xT > 0 || post.lite; hot.length = 0; if (!on) for (const c of G.e.cyls) if (c.temp > .6) hot.push(c); hot.sort((a, b) => b.temp - a.temp); for (let i = 0; i < 4; i++) { const c = hot[i]; if (!c) { z[i].w = 0; continue; } const s = G.scr(P(c.k, 0, 3.3, .6)); z[i].set(s.x / G.w, 1 - s.y / G.h + s.k * .35 / G.h, s.k * .85 / G.h, clamp((c.temp - .6) * 1.6) * Math.min(1.4, s.k / 110)); } }
// 排气尾巴和呼吸口的油雾，很淡，跟着点火一口一口往外冒
let le = -1, mist = 0; function breathe(dt) { const e = G.e; if (G.xT > 0) return; if (G.lit !== le && G.litT > .8) { le = G.lit; if (G.works(le) && Math.random() < .8) { const q = P(le, rnd(-.25, -.1), 3.1, -1.5); G.fx.smoke(q, 1, .20, { a: .10, s0: .18, s1: rnd(1., 1.8), life: rnd(.8, 1.5), vz: -2.2, w: -5, vy: rnd(0, .5) }); } } if (e.open > .5 && (mist -= dt * G.slow) < 0) { mist = rnd(.10, .28); const a = rnd(TAU); G.fx.smoke(V(Math.cos(a) * .9, Math.sin(a) * .9, .5), 1, .30, { a: .05, s0: .2, s1: rnd(.7, 1.2), life: rnd(1.2, 2.2), w: 1.2, vz: .3 }); } }
function frame(dt, draw = true) {
  if (G.show.active) { stage.fade(0); if (tools.some(t => t.visible)) { tools.forEach(t => t.visible = false); drops.clear(); for (const c of G.e.cyls) c.frost = 0; } G.show.step(dt); if (draw) { paint(); G.show.draw(); } return; }
  if (!G.paused) { G.step(dt); breathe(dt); G.fx.step(dt * G.slow); } G.e.glow(dt, k => G.works(k)); if (!draw) return; lights(dt); hand(dt); paint();
}
function paint() { G.fx.flush(); G.sky.pre(r, cam); G.e.herd(cam, r.domElement.height); post.c.render(); UI.frame(); }
// 三种情况停下渲染循环：选关页盖在上面（JH.sleep）、切到后台、显卡把画面收走了
const off = { nap: false, bg: false, gl: false }; let raf = 0; function run() { cancelAnimationFrame(raf); raf = 0; if (off.nap || off.bg || off.gl || !scene) return; last = performance.now(); acc = cnt = 0; raf = requestAnimationFrame(tick); }
function sleep(on = true) { off.nap = !!on; if (A.on) on ? A.x.suspend() : document.hidden || A.x.resume(); run(); }
// iOS 切出去久了会收回显存。接回来以后，网格和画出来的贴图会自己重传，图集和环境光要重做
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); off.gl = true; run(); if (G.state === 'play' && !G.over && !G.paused) UI.pause(true); el('bootp').textContent = '画面断了，正在接回来'; el('boot').hidden = false; el('boot').classList.remove('ok'); });
cv.addEventListener('webglcontextrestored', async () => { for (let i = 0; i < 5; i++) try { await Promise.all([Engine.again(), loadTools.again()]); break; } catch (e) { await new Promise(k => setTimeout(k, 1200)); } scene.environment = Sky.env(r); fit(); off.gl = false; run(); el('boot').classList.add('ok'); });
function tick(now) {
  raf = requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.JH_HOLD) return; frame(clamp(raw, .001, .05));
  // 掉帧就降渲染分辨率；降了没变快，说明是屏幕或浏览器限帧，退回去
  if (raw < .2 && !lock) { acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (was) { if (a > was * .88) { q = q0; lock = true; fit(); } was = 0; } else if (a > .0225 && q > .5) { if (++slowN > 1) { was = a; q0 = q; q *= .78; slowN = 0; fit(); } } else slowN = 0; } }
}
addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && post && UI.g) fit(); }).observe(el('app'));
let id = null; const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', e => { if (G.show && G.show.active) { if (G.show.t > .6) G.show.stop(); return; } if (e.button === 2) { G.back(); return; } if (e.button > 0 || id != null) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) { } A.start(); G.ptr.touch = e.pointerType === 'touch'; G.down(...pt(e)); });
cv.addEventListener('pointermove', e => { if (id != null && e.pointerId !== id) return; if (id == null && e.pointerType === 'mouse') cv.style.cursor = G.state === 'play' && !grip.t && !G.over && G.near(...pt(e)) ? 'pointer' : ''; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const k of l.length ? l : [e]) G.move(...pt(k)); }); const up = e => { if (e.pointerId !== id) return; id = null; G.up(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); el('app').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
let wh = 0; addEventListener('wheel', e => { if (G.state !== 'play' || G.paused) return; const t = performance.now(); if (t - wh < 260) return; wh = t; if (e.deltaY > 0) G.back(); else if (G.view === 'all' && !G.cur) G.tap(G.ptr.x, G.ptr.y); }, { passive: true });
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; if (G.show && G.show.active) { if (e.code === 'KeyM') UI.sound(); else if (G.show.t > .6) G.show.stop(); return; } const k = +e.key, c = e.code; if (G.state === 'play') { if (c === 'Escape' || c === 'KeyP') UI.pause(!G.paused); else if (G.paused) return; else if (k >= 1 && k <= 6) G.pick(k - 1); else if (c === 'Space') { e.preventDefault(); G.focus(); } else if (c === 'KeyQ' || c === 'ArrowDown') G.back(); else if (c === 'ArrowRight' || c === 'KeyD') G.side(1); else if (c === 'ArrowLeft' || c === 'KeyA') G.side(-1); else if (c === 'ArrowUp' || c === 'KeyW') G.look('front'); } if (c === 'KeyM') UI.sound(); });
document.addEventListener('visibilitychange', () => { off.bg = document.hidden && !window.JH_BOT; run(); if (document.hidden) { if (G.state === 'play' && !G.over && !window.JH_BOT) UI.pause(true); if (A.on) A.x.suspend(); } else if (A.on && !off.nap) A.x.resume(); });
// 离开页面，或者主界面把 iframe 拿掉时，马上还掉显存，不等浏览器回收
addEventListener('pagehide', () => { if (!r) return; off.nap = true; run(); r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
boot();

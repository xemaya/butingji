import { FrameBudget, skipIdle, resting } from '../pace.js';
// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, clamp, lerp, damp, rnd, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { Fx, Post } from '../fx.js';
import { rig, aim } from '../light.js';
import { icons } from '../tools.js'; import { loadGear, buildGear, gearIcons } from '../gear.js'; import { Hand } from '../hand.js';
import { TOOLS, GR, TO, LN } from './tools.js'; import { stroke, oil } from '../chain.js'; import { Probe } from '../xray.js'; import { Fog } from '../fog.js';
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
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, cam, post, K, tools, parts, probe, last = 0, q = 1, gone = false;
const mob = (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches) || /[?&]phone\b/.test(location.search);
let fk = ''; // 尺寸没变就不重设：重设会清掉画面，转屏时会闪
const budget = new FrameBudget(mob, .73);
q = budget.scale;
let preview;
function fit(force) {
  const a = el('app'); if (!a) return false;
  preview = G.state === 'menu';
  const w = a.clientWidth, h = a.clientHeight, key = [w,h,devicePixelRatio,q,preview].join();
  if (!w || !h || key === fk && !force) return false;
  fk = key; G.w = w; G.h = h;
  const d = Math.min(devicePixelRatio || 1, 2);
  // 舱内掠过的细管在低像素密度屏上容易断线。预览复用相同像素上限和动态帧预算。
  const scale = mob && preview ? Math.min(1.24, q * 1.52) : q;
  const k = Math.min(scale, Math.sqrt((mob ? 1.2e6 : 3.2e6)/(w*h*d*d)) * Math.min(1, scale));
  r.setPixelRatio(d*k); r.setSize(w,h,false); post.size(w,h,d*k);
  G.pw = Math.floor(w*d*k); if (G.hud) G.hud.room(); return true;
}
async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  if (home.title) el('boot').remove(); // 主界面自己盖着静态图，这里什么都不出
  const bar = t => { const b = el('bootp'); if (b) b.textContent = t; };
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { bar('这个浏览器打不开三维画面，换一个新版的再试。'); return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = false; r.info.autoReset = false; scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .2, 140); const env = scene.environment = Sky.env(r); materials(); let got = 0, pc = -1; const all = mob ? 3.42e6 : 7.20e6;
  const on = n => { got += n; const p = Math.min(99, got / all * 100 | 0); if (p > pc) { pc = p; bar(p + '%'); home.send('load', { p: p / 100 }); } }; let model;
  try { [model] = await Promise.all([loadRocket(r, mob, on), loadGear(on)]); } catch (e) { console.error(e); bar('没有下载完，刷新再试。'); return; }
  G.model = model; G.body = new Body(model); scene.add(G.body.root); G.fx = new Fx(scene); G.fog = new Fog(scene, { face: V(.05, .08, 1), col: [.50, .57, .61], thick: .74, size: .74, wide: 1.25, tall: .82, up: .10, grow: .22, late: 1.5, gap: .9, fade: .25, dry: 7, flow: [.10, -.05], from: f => f.hole().add(V(0, 0, .1)) }); post = new Post(r, scene, cam); G.ui = UI; const fire = new THREE.PointLight(0xffa04a, 0, 7, 1.4), arc = new THREE.PointLight(0x9fdcff, 0, 5, 1.4), head = new THREE.DirectionalLight(0xfff0dc, .5); K = { ...rig(scene), fire, arc, head }; scene.add(fire, arc, head, head.target); scene.background = new THREE.Color(.004, .006, .011);
  tools = buildGear(); parts = new Hand({ tools, table: TOOLS, cam }); probe = new Probe(r, tools, parts, { show: (kind, on, f) => G.body.bits.window(on ? kind : null, f) }); const ic = gearIcons(r, tools, env), N = G.body.bits.icons(), pi = icons(r, Object.values(N), env); tools.forEach(t => { t.visible = false; scene.add(t); }); UI.init(ic, Object.fromEntries(Object.keys(N).map((k, i) => [k, pi[i]]))); fit(); G.show = new Show({ G, cam, post, mob, K, tool: tools[2], q0: new THREE.Quaternion(), e0: new THREE.Euler() }); G.menu(); UI.st('menu'); window.JH = { G, UI, A, r, P: v => v, frame, V, tools, scene, post, grip, L };
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '飓风急修火箭发动机吨燃料降温省油关火师傅第一章完'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); await r.compileAsync(scene, cam).catch(() => { }); requestAnimationFrame(tick); G.show.onend = () => { UI.hush(); home.send('showend'); };
  setTimeout(() => { const b = el('boot'); if (home.full != null) UI.go(!!home.full); if (b) b.classList.add('ok'); G.tt = 0; requestAnimationFrame(() => home.send('ready')); setTimeout(() => loadGear.sharpen(), 3000); }, 160);
}
// 咬在零件上的工具：从工具栏飞过去，按零件大小画，手柄朝外；不对就弹开。画在零件前面一点，不会插进机器里
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hand(dt) {
  const live = G.state === 'play' && !G.over && !G.dark; if (probe.step(dt, G.faults, live)) return; if (G.air && live && !G.paused && tools[G.tool]) { G.fog.gun(dt, tools, parts); return; }
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = live && !G.paused && f && !f.done && tools[G.tool] && (b || G.fl > 0); tools.forEach((t, i) => t.visible = !!on && i === G.tool); const h = !!on && !b && G.held === f, pm = on && f.s && f.s.m === 'pump'; parts.idle(dt, { on: !!on, tool: G.tool, spin: G.spin, pull: h && G.tool === GR || G.got && G.tool === GR ? 1 : 0, w: .10, weld: !!G.weld, heat: G.fire, spray: !!G.spray, held: h && pm, stroke: pm ? stroke(f) : null, oil: pm ? oil(f) : null, bad: !!b }); if (!on) return; // 套筒、爪子、火口、活塞都是公用的那套，这里只管画在哪
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position; // 夹着新零件飞过去的路上，零件跟着钳口走
}
let dof = 0; function lights(dt) {
  const s = G.sim, m = G.m, f = G.flash, x = G.dark, near = !!G.cur, u = post.u, sw = G.show.active; K.key.intensity = (3.1 + f * 4) * (sw ? .15 + .85 * U.uKy.value : 1); K.rim.intensity = 2.4 + f * 3; scene.environmentIntensity = .62; K.fire.position.set(1.2, .15, .55); K.fire.intensity = m.flame * (3.2 + .5 * Math.sin(G.now * 27) * Math.sin(G.now * 17)); /* 手里的橙火和电焊 */ const hd = G.held; K.head.position.copy(cam.position); K.head.target.position.copy(cam.position).add(V(0, 0, -1).applyQuaternion(cam.quaternion)); K.head.target.updateMatrixWorld();
  if (G.weld && G.weld.L && G.weld.s.m === 'trace') { K.arc.color.setHex(0x9fdcff); K.arc.position.copy(G.weld.at(G.weld.i)).z += .3; K.arc.intensity = rnd(1, 3); } else if (G.fire && hd) { K.arc.color.setHex(0xff8a3a); K.arc.position.copy(hd.a()).z += .4; K.arc.intensity = rnd(1.2, 1.7); } else K.arc.intensity *= Math.exp(-dt * 20); const c = near ? G.cur.a() : V(-.2, 0, 0); aim(K, c, near ? 2.2 : 5.6); dof = damp(dof, x || mob || !near && !sw ? 0 : .3, 5, dt); post.focus(G.dist, dof < .02 ? 0 : dof);
  u.t.value = G.now; u.ao.value = x || mob ? 0 : 1; u.fc.value = damp(u.fc.value, x ? .45 : 0, 8, dt); u.dg.value = damp(u.dg.value, G.state === 'play' ? clamp((s.hot - .86) * 6) * .30 : 0, 3, dt); u.fl.value = f * f * .16; u.bl.value = !sw && G.over ? clamp((G.ot - .6) / 2) * .72 : 0; u.lb.value = 0;
  // 热浪：喷管发红时，它上方的空气在抖
  const z = u.hz.value, hot = !x && !mob && s.hot > .6 ? clamp((s.hot - .6) * 2) : 0, p = G.scr(V(2.3, .8, .2)); z[0].set(p.x / G.w, 1 - p.y / G.h, p.k * .9 / G.h, hot * .7); for (let i = 1; i < 4; i++) z[i].w = 0;
}
// 漏出来的燃料是一股白汽，烧穿的地方往外喷火星；结冰的阀往下飘冷气；工具喷到零件上再溅一下
function flows(gd) {
  if (G.state !== 'play' || G.over || G.ep.film) return; const N = mob ? .6 : 1, F = G.fx, off = !!G.ep.cut, C = [.70, .80, .86]; for (const f of G.open_()) {
    const j = !off && f.jet && f.jet(); if (j && Math.random() < gd * 34 * N * j.q) F.steam(j.p, 1, { vx: j.n.x * 1.6 + rnd(-.4, .4), vy: j.n.y * 1.5 + rnd(-.2, .4), vz: j.n.z * .8 + rnd(0, .3), s0: .06, s1: rnd(.3, .6), life: rnd(.35, .7), a: .22, c: C });
    const n = f.constructor.name; if (!off && n === 'Hole' && Math.random() < gd * (f.st ? 10 : 26) * N) F.fire(f.hole(), 1, f.st ? .3 : .6); if (n === 'Pump' && !off && f.st < 2 && Math.random() < gd * 5) F.spark(V(...L.pumps[f.z]).add(V(rnd(-.3, .3), rnd(-.3, .3), .05)), 2, 1.6);
  }
  G.ep.flows(gd * N);
  for (let k = 0; k < 3; k++) { const v = G.icy(k); if (v > .3 && Math.random() < gd * 5 * v * N) { const p = L.valves[k]; F.smoke(V(p[0] + rnd(-.25, .25), p[1] - .2, p[2]), 1, .55, { a: .07, vx: rnd(-.1, .1), vy: rnd(-.5, -.2), vz: .1, w: .2, s0: .12, s1: rnd(.3, .5) }); } }
  if (!grip.t || G.fl < 1) return; const f = grip.t, p = f.a(); if (G.spray === LN) { if (Math.random() < .4) F.steam(p, 1, { a: .16, s1: .34, life: .35 }); } else if (G.spray === TO) { if (Math.random() < .25) F.spark(p, 1, 2); } else if (G.weld && G.held === f) { F.pop(p, .12, [2.6, 3.4, 4.6]); if (Math.random() < gd * 40) F.spark(p, 2, 2.6); }
}
function frame(dt, draw = true) {
  if (preview !== (G.state === 'menu') && draw) fit();
  if (G.show.active) {
    tools.forEach(t => t.visible = false);
    G.show.step(dt);
    if (!G.show.active || !draw) return;
    G.body.frame(G, dt); lights(dt); G.show.grade(); paint(); G.show.labels();
    return;
  }
  let film = G.state !== 'menu' && G.ep.film; if (G.state !== 'menu' && !film) G.show.leave();
  if (!G.paused) {
    G.step(dt);
    const gd = dt * G.slow;
    if (draw) flows(gd);
    G.fx.step(gd);
  }
  if (!draw) return;
  const d = G.paused ? 0 : dt; film = G.state !== 'menu' && G.ep.film;
  if (film) G.show.shot(film, d); // 这一场正借外景的镜头：开场、收场
  if (G.state === 'menu') G.show.title();
  G.body.frame(G, d); G.ep.frame(d); lights(d);
  if (G.state === 'menu' || film) G.show.grade();
  hand(dt);
  const shot = G.ep.approach || G.ep.night || G.ep.backdrop;
  if (shot) G.show.stage.frame(G, shot.sky);
  paint();
  if (shot) G.show.stage.hide(G);
  UI.frame(d);
  if (G.state === 'play' && !G.over && !film && !G.ep.approach && !G.ep.night && G.hud.on) G.ep.draw(G.hud.pen); // 场次自己的画盖在圈的上面
}
function paint() { G.fx.flush(); G.fog.draw(); r.info.reset(); post.c.render(); }
function tick(now) {
  requestAnimationFrame(tick);
  if (window.JH_HOLD || document.hidden || gone) { last=now; return; }
  if (skipIdle(G,now-last)) return;
  const raw=(now-last)/1000; last=now;
  const resolution=budget.sample(raw,resting(G),!G.hud?.grip?.touch && !G.cur);
  if(resolution!==q){ q=resolution; fit(); }
  frame(clamp(raw,.001,.05));
}
addEventListener('resize', () => r && post && fit()); new ResizeObserver(() => { if (post && G.hud && fit() && window.JH && !window.JH_HOLD && !gone) frame(1e-4); }).observe(el('app')); // 这时候这一帧已经画过了，清掉了要补一张
const skip = () => { if (!G.show || !G.show.active) return false; if (G.show.t > .6) G.show.stop(); return true; }; cv.addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (e.code !== 'KeyM') skip(); });
shell.away(off => { if (A.on) off ? A.x.suspend() : A.x.resume(); }); // 切到后台，声音停住；暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud.pause(true); el('app').classList.add('gone'); setTimeout(() => { if (gone) { el('g-p').textContent = '画面没有接回来，重新载入再试。'; el('g-re').hidden = false; } }, 6000); });
cv.addEventListener('webglcontextrestored', async () => { try { scene.environment = Sky.env(r); await G.model.relight(r); await loadGear.again(); fit(true); gone = false; el('app').classList.remove('gone'); } catch (e) { console.error(e); el('g-re').hidden = false; } }); el('g-re').addEventListener('click', () => location.reload());
// 离开页面（或主界面把 iframe 拿掉）时马上还掉显存，不等浏览器回收
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
boot();

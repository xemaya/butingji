// 启动、主循环、灯光、手里的工具
import { FrameBudget, skipIdle, resting } from '../pace.js';
import { THREE, V, clamp, lerp, damp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { Fx, Post } from '../fx.js';
import { spin, stroke, oil, heat, lit } from '../chain.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { icons } from '../tools.js';
import { spares } from './spares.js';
import { Probe } from '../xray.js';
import { feel } from '../feel.js';
import { GEAR as TOOLS, GR, buildGear, gearIcons, loadGear } from '../gear.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import { City } from './city.js';
import { Feed } from './feed.js';
import { Show } from './show.js';
import { U } from './glsl.js';
const el = id => document.getElementById(id), cv = el('gl'), mob = (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches) || /[?&]phone\b/.test(location.search), budget = new FrameBudget(mob, .80); let r, scene, post, hand, probe, tools, city, key, warm, torch, last = 0, q = budget.scale, gone = false, fk = '';
function fit(force) { const a = el('app'), w = a.clientWidth, h = a.clientHeight, k = [w, h, devicePixelRatio, q].join(); if (!w || !h || k === fk && !force) return false; fk = k; G.w = w; G.h = h; const d = Math.min(devicePixelRatio || 1, 2), z = Math.min(q, Math.sqrt((mob ? 1.2e6 : 3.2e6) / (w * h * d * d)) * Math.min(1, q)); r.setPixelRatio(d * z); r.setSize(w, h, false); post.size(w, h, d * z); G.hud && G.hud.room(); return true; }
async function boot() {
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; scene = new THREE.Scene(); scene.background = new THREE.Color(.002, .004, .008); G.cam = new THREE.PerspectiveCamera(36, 1, .1, 260); scene.environment = Sky.env(r); scene.environmentIntensity = .5; home.send('load', { p: .3 });
  try { await loadGear(); } catch (e) { console.error(e); el('boot').textContent = '没有下载完，点一下再试'; el('boot').onclick = () => location.reload(); home.send('error'); return; }
  tools = buildGear(); G.body = new Body(materials()); scene.add(G.body.root); G.scene_ = scene; city = G.city = new City(G.body.K); scene.add(city.root); G.body.root.add(new Feed().root); G.fx = new Fx(scene); key = new THREE.DirectionalLight(0xaecbe6, .95); key.position.set(-6, 9, 5); warm = new THREE.DirectionalLight(0xffc890, .4); warm.position.set(7, 4, 6); torch = new THREE.PointLight(0xfff0dc, 0, 5, 1.6); scene.add(key, warm, torch); post = new Post(r, scene, G.cam);
  { const N = spares(G.body.K), pi = icons(r, Object.values(N), scene.environment); UI.init(gearIcons(r, tools, scene.environment), Object.fromEntries(Object.keys(N).map((k, i) => [k, { icon: pi[i], name: N[k].userData.name }]))); } G.ui = UI; tools.forEach(t => { t.visible = false; scene.add(t); }); hand = new Hand({ tools, table: TOOLS, cam: G.cam }); probe = new Probe(r, tools, hand, { front: .55 }); fit(); G.show = new Show({ G, post, tools, torch, place }); G.show.onend = () => home.send('showend'); G.menu(); feel(G, A, { table: TOOLS, way: spin, hot: heat }); window.JH = { G, UI, A, r, frame, grip, post, scene, U };
  await r.compileAsync(scene, G.cam).catch(() => { }); if (!home.inside && !home.title) UI.go(home.full === 1); else if (home.full != null) UI.go(!!home.full); frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready'); setTimeout(() => loadGear.sharpen(), 2500);
}
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
// 演示里拿着抓钳：摆位和下面 grab 一样，只是手不是玩家的
function place(t, at, a, s, held, dt) { t.visible = true; t.position.copy(at); t.quaternion.copy(G.cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(t.userData.pose.tx, -t.userData.pose.tilt, 0))); t.scale.setScalar(s); hand.idle(dt, { on: true, tool: GR, spin: 0, pull: held ? 1 : 0, w: .10, held }); }
function grab(dt) {
  if (probe.step(dt, G.faults, G.state === 'play')) return; const live = G.state === 'play' && !G.paused, b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = !!(live && f && !f.done && tools[G.tool] && (b || G.fl > 0)), h = on && !b && G.held === f; tools.forEach((t, i) => t.visible = on && i === G.tool); G.fire = lit(); hand.idle(dt, { on, tool: G.tool, spin: G.spin, pull: on && !b && G.fl >= 1 && G.tool === GR ? 1 : 0, w: .10, held: h, weld: h && G.weld === f, spray: h && G.spray === G.tool, stroke: stroke(f), oil: oil(f), bad: !!b }); if (!on) { G.tip = null; return; }
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(.86, b.t / .15) : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - .10); let { x, y } = q.p, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .3 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(G.cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(t.userData.pose.tx, -t.userData.pose.tilt, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position;
}
function lights(dt) {
  const s = G.sim, u = post.u, lost = G.state === 'lost', near = G.near || 0; U.uClose.value = near; const dim = s.wheel && s.live < .5 ? 1 : 0; scene.environmentIntensity = .20 + .32 * s.city + .10 * dim; key.intensity = .35 + .65 * s.city + .30 * dim; warm.intensity = .15 + .30 * s.city; torch.intensity = near * 2.6; if (G.cur) { const p = G.cur.hole(), l = Math.hypot(p.x, p.z) || 1; torch.position.set(p.x * (1 - .9 / l), p.y + .95, p.z * (1 - .9 / l)); }
  u.t.value = G.now; u.ao.value = mob ? 0 : .8; post.b.strength = lerp(.50, .30, near); post.b.threshold = lerp(1.1, 1.35, near); u.ex.value = 1.05; u.dg.value = damp(u.dg.value, G.state === 'play' ? clamp((s.heat - .68) * 4) * .30 + clamp((4 - s.gap) / 4) * .20 * s.live : 0, 4, dt); u.fl.value = lost ? Math.exp(-G.ot * 5) * .22 : 0; u.bl.value = lost ? clamp((G.ot - 1.7) / 1.3) * .55 : 0;
}
function frame(dt, draw = true) {
  const w = G.show; if (w && w.busy) { w.step(dt); if (!w.busy || !draw) return; G.body.frame(dt, G.sim); city.frame(dt, G.sim); lights(dt); w.after(dt); G.fx.flush(); r.info.reset(); post.c.render(); return; }
  if (!G.paused) { G.step(dt); G.fx.step(dt); } if (!draw) return; const d = G.paused ? 0 : dt; G.body.frame(d, G.sim); city.frame(d, G.sim); G.E && G.E.frame(d); lights(d); grab(d); G.fx.flush(); r.info.reset(); post.c.render(); UI.frame(d);
}
function tick(now) { requestAnimationFrame(tick); if (window.JH_HOLD || document.hidden || gone) { last = now; return; } if (skipIdle(G, now - last)) return; const raw = (now - last) / 1000; last = now; const z = budget.sample(raw, resting(G), !grip.touch && !G.cur); if (z !== q) { q = z; fit(); } frame(clamp(raw, .001, .05)); }
const skip = () => { const w = G.show; if (w && w.active && w.t > .6) w.stop(); }; cv.addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (e.code !== 'KeyM') skip(); });
addEventListener('resize', () => r && post && fit()); new ResizeObserver(() => { if (post && G.hud && fit() && !window.JH_HOLD && !gone) frame(1e-4); }).observe(el('app')); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume()));
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud?.pause(true); }); cv.addEventListener('webglcontextrestored', async () => { scene.environment = Sky.env(r); await loadGear.again()?.catch(() => { }); fit(true); gone = false; });
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload());
boot();

import { makeEvidence } from './engine-evidence.js';
import { FrameBudget, skipIdle, resting } from './pace.js';
// 启动、主循环、灯光、手里的工具、输入
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { Engine, N } from './engine.js';
import { Sky } from './sky.js';
import { Fx, Post } from './fx.js';
import { rig, aim, SUN } from './light.js';
import { Show } from './show.js';
import { icons } from './tools.js';
import { loadGear, buildGear, gearIcons, GEAR, GR, TO, LN } from './gear.js';
import { Hand, Drops, Beads } from './hand.js';
import { Probe } from './xray.js';
import { Seams, stroke, oil } from './chain.js';
import { Parts } from './engine-parts.js';
import { Mist } from './engine-fog.js';
import { Flame, Ridge } from './engine-flame.js';
import { WARN, side } from './engine-sim.js';
import { Stage } from './stage.js';
import { grip, pose } from './engine-bite.js';
import { G, P, hook } from './game.js';
import { Union } from './faults.js';
import { UI, home } from './ui.js';
import { A } from './engine-audio.js';
hook(); const el = id => document.getElementById(id), cv = el('gl'), ov = el('ov'); let r, scene, cam, post, L, tools, hands, probe, drops, beads, stage, last = 0, q = 1;
const mob = (!!globalThis.APP || matchMedia('(hover:none) and (pointer:coarse)').matches);
const budget = new FrameBudget(mob, .90);
q = budget.scale;
function fit() { const a = el('app'), w = G.w = a.clientWidth, h = G.h = a.clientHeight; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((mob ? 1.2e6 : 3e6) / (w * h * d * d))) * q; r.setPixelRatio(d * k); r.setSize(w, h, false); post.size(w, h, d * k); G.sky.size(w * d * k, h * d * k); UI.d = d; ov.width = w * d; ov.height = h * d; if (stage) stage.place(V(-1.5, 5.1, .2), V(0, .3, .8), 1.1); if (G.hud) G.hud.room && G.hud.room(); }
const SIZE = 2.39e6; // 第一批要下载的字节数（模型加小贴图），只用来算百分比
async function boot() {
  const say = t => el('bootp').textContent = t; if (home.inside && home.full == null) el('boot').hidden = true;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { say('这个浏览器打不开 WebGL2，换用新版 Chrome、Edge 或 Safari 再试。'); el('boot').hidden = false; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  let n = 0; const at = p => { say(`${p * 100 | 0}%`); home.send('load', { p }); }, on = k => { n += k; at(Math.min(.95, n / SIZE * .95)); }; at(0); for (let i = 0; ; i++) try { await Promise.all([Engine.load(on), loadGear(on)]); break; } catch (e) { if (i > 1) { say('零件没下全，刷新再试。'); el('boot').hidden = false; throw e; } n = 0; await new Promise(k => setTimeout(k, 800)); }
  await new Promise(k => setTimeout(k, 30)); scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(36, 1, .1, 100); scene.add(cam); const env = scene.environment = Sky.env(r); G.sky = new Sky(scene); const e = G.e = new Engine(); scene.add(e.root); G.fx = new Fx(scene); G.parts = new Parts(e, Engine.kit); G.fog = new Mist(scene); G.flame = new Flame(scene); G.crest = new Ridge(scene); G.seams = new Seams(e.root, { r: .042 }); G.seams.root.traverse(o => { if (o === G.seams.b) o.userData.keep = 1; }); post = new Post(r, scene, cam); G.ui = UI;
  const head = new THREE.SpotLight(0xffe6c4, 0, 0, .34, .75, 0), ht = new THREE.Object3D(); head.target = ht; const fire = new THREE.PointLight(0xff9a3c, 0, 5, 1.6), inn = new THREE.PointLight(0xfff0d8, 0, 5, 1.2), arc = new THREE.PointLight(0x9fdcff, 0, 6, 1.4); L = { ...rig(scene), head, ht, fire, inn, arc }; scene.add(head, ht, fire, inn, arc); stage = new Stage(scene, G.sky);
  tools = buildGear(); const ic = gearIcons(r, tools, env), N0 = G.parts.icons(e), pi = icons(r, Object.values(N0), env); tools.forEach(t => { t.visible = false; scene.add(t); }); fit(); UI.init(ic, Object.fromEntries(Object.keys(N0).map((k, i) => [k, pi[i]]))); work(); fit(); G.show = new Show({ G, L, post, scene, cam, e, A }); G.show.onend = () => { stage.fade(1); home.send('showend'); }; G.reset(); G.title(); at(.97); await r.compileAsync(scene, cam).catch(() => { });
  await Promise.race([Promise.all([document.fonts.load('900 60px "Noto Sans SC"', '机械急诊室保护冷却左右侧阿岚'), document.fonts.load('700 40px B612', '0123')]), new Promise(k => setTimeout(k, 2500))]).catch(() => { }); window.JH = { G, UI, A, r, P, frame, V, tools, L, post, scene, Engine, sleep, grip, stage, r3: scene };
  if (home.full != null) { stage.k = 0; G.start(!!home.full); } off.bg = document.hidden && !window.JH_BOT; frame(1 / 60); run(); UI.ready = true; el('boot').classList.add('ok'); home.send('load', { p: 1 }); home.send('ready'); if (UI.next) UI.want(UI.next); setTimeout(() => Engine.sharpen().then(() => loadGear.sharpen()), 900); // 先能玩，再把清晰的贴图一张张换上
}
// 咬着的工具和它们留下的痕迹：动作在 hand.js，画在哪由 engine-bite.js 的 pose 定，这里接起来
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function work() {
  drops = new Drops(scene); beads = new Beads(.024); G.bead = (f, j) => { if (!f.bm) { f.bm = beads.open(G.e.crank, f.C.length); G.beads.push(f.bm); } const p = f.C[j]; beads.add(f.bm, p.x, p.y, .268); }; // 裂纹焊在转着的曲轴上，焊点跟着它转
  hands = new Hand({ tools, table: GEAR, cam }); probe = new Probe(r, tools, hands, { show: (kind, on) => G.parts.view(kind, on) });
}
function hand(dt) {
  if (G.time < .1) drops.clear(); if (!G.paused) { drops.step(dt * G.slow); beads.step(dt); G.seams.step(dt * G.slow); wear(dt * G.slow); }
  const live = G.state === 'play' && !G.over; if (probe.step(dt, G.faults, live)) return; if (G.air && live && !G.paused) { G.fog.gun(dt, tools, hands); return; }
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = live && !G.paused && !G.dark && f && !f.done && tools[G.tool] && (b || G.fl > 0), h = on && !b && G.held === f, pm = on && f.s && f.s.m === 'pump'; tools.forEach((t, i) => t.visible = !!on && i === G.tool);
  hands.idle(dt, { on: !!on, tool: G.tool, spin: G.whirl, pull: h && G.tool === GR || G.got && G.tool === GR ? 1 : 0, w: .10, weld: !!G.weld, heat: G.fire, spray: !!G.spray, held: h && pm, stroke: pm ? stroke(f) : null, oil: pm ? oil(f) : null, bad: !!b }); if (!on) return; // 套筒、爪子、火口、活塞都是公用的那套，这里只管画在哪
  // 从工具栏那一格飞过去咬住；不对就弹开，往下掉
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position; if (b || G.fl < 1) return;
  const p = f.a(), F = G.fx; if (G.spray === LN) { if (Math.random() < .4) F.steam(p, 1, { a: .16, s1: .5, life: .35 }); } else if (G.weld && G.held === f) { F.pop(p, .2, G.fire ? [4, 1.8, .5] : [2.6, 3.4, 4.6]); if (Math.random() < dt * 40) F.spark(p, 2, 2.6); } // 打到零件上的那一下
}
// 零件上慢慢变的样子：结了霜的往下淌冷气，灭了火的发黑，漏油的把油甩在旁边的缸壁上
function wear(dt) {
  for (const c of G.e.cyls) { const f = c.frost || 0; if (f > .35 && Math.random() < dt * 5 * f) G.fx.smoke(P(c.k, rnd(-.5, .5), rnd(2, 3.2), .62), 1, .5, { a: .07, vx: 0, vy: rnd(-.5, -.2), vz: .15, w: .3, s0: .12, s1: rnd(.4, .7) }); c.soot = Math.max(0, (c.soot || 0) - dt * .02); const k = 1 - .45 * c.soot - .22 * (c.wet || 0) - .52 * (c.dim || 0); c.mat.u.uTint.value.setRGB(k, k, k); }
  for (const f of G.faults) if (!f.done && f instanceof Union && Math.random() < dt * 3.2) drops.add(G.e.cyls[f.k].g, P(f.k, rnd(.36, .60), rnd(1.75, 2.35), rnd(.50, .56)), rnd(.020, .036));
}
// 影子和景深跟着镜头走：近景收紧影子范围，远处稍微虚掉
const fw = V(); let R0 = 5.6, dof = 0;
function lens(dt, p, R, d, ap) { R0 = damp(R0, R, 7, dt); dof = damp(dof, ap, 5, dt); aim(L, p, R0); post.focus(d, dof < .02 ? 0 : dof); }
function lights(dt) {
  const d = G.dark ? .25 : 0, f = G.flash, w = G.dawn, p = G.hud.p, v = G.view, u0 = G.cur, cr = v === 'crank', near = !!u0 || v !== 'all' && v !== 'title', play = G.state === 'play', s = G.sim; L.key.intensity = (cr ? 1.7 : 3.9) * (1 - .97 * d) + f * 9 + w * 2.4; const X = play && G.ep && G.ep.look || {}, y = Math.max(w, X.warm || 0); L.key.color.setRGB(lerp(.80, 1.1, y), lerp(.90, .74, y), lerp(.94, .46, y)); // 每场可以自己定雨多大、往哪斜、光多黄
  L.rim.intensity = (cr ? .5 : 2.2) * (1 - .9 * d) + f * 5; scene.environmentIntensity = (cr ? .55 : .92) * (1 - .92 * d) + f * (cr ? .4 : 1) + w * .4;
  const hp = u0 ? G.scr(u0.a()) : p.seen && !G.hud.touch && G.state === 'play' ? p : { x: G.w * .5, y: G.h * .5 }, hx = hp.x, hy = hp.y; L.head.position.copy(cam.position); L.ht.position.lerp(G.wld(hx, hy, G.dist), 1 - Math.exp(-dt * 12)); L.head.intensity = damp(L.head.intensity, G.state === 'play' ? cr ? .10 : (v === 'all' ? .4 : 1.4) + d * 2.4 : 0, 6, dt); L.head.angle = near ? .27 : .22;
  if (G.lit != null) L.fire.position.copy(P(G.lit, 0, 2.95, .95)); L.fire.intensity = (v === 'front' ? 6 : near ? 13 : 24) * Math.pow(G.litT || 0, 3); L.inn.position.set(-.5, .7, 1.7); L.inn.intensity = (cr ? .7 : 2.6) * G.e.open * (1 - .95 * d); if (G.weld) { L.arc.position.copy(G.weld.a()); L.arc.position.z += .3; L.arc.intensity = cr ? rnd(.15, .5) : rnd(.5, 1.5); } else L.arc.intensity *= Math.exp(-dt * 20);
  fw.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(G.dist).add(cam.position); if (u0) fw.copy(u0.a()); else if (v === 'all' || v === 'title') fw.set(0, 0, 0); lens(dt, fw, near ? Math.min(5.6, G.dist * .325 * Math.max(1, cam.aspect) * 1.15) : 5.6, G.dist, mob || cr || v === 'rods' || v === 'front' ? 0 : u0 ? .42 : v === 'title' ? .22 : 0);
  const u = G.sky.u; u.t.value += dt * G.slow; u.alt.value = damp(u.alt.value, X.alt ?? (G.ridge ? .16 : clamp(G.alt / 900, 0, 1.4)), G.ridge ? 5 : 2.5, dt); u.fl.value = f * f; u.dawn.value = w; u.dark.value = damp(u.dark.value, G.dark ? 1.1 : 0, 6, dt); const ra = G.sky.ru; ra.t.value += dt * G.slow; ra.a.value = (1 - w) * (X.rain ?? 1); ra.sl.value = G.slow; ra.w.value = damp(ra.w.value, X.wind != null ? X.wind : play && G.gearsIn ? (s.side ? 1 : -1) * (s.lag > 0 ? .35 : 1) : 0, X.wind != null ? 6 : 2.4, dt); // 雨从风那边斜着打过来
  const lo = play ? G.ep.warn * 1.6 : 350, z = post.u; z.t.value = G.now; z.ao.value = 1; z.fc.value = damp(z.fc.value, G.dark ? .5 : 0, 8, dt); z.dg.value = damp(z.dg.value, play ? Math.max(clamp(1 - G.alt / lo) * .55, clamp((s.heat - WARN) * 5) * .35) + (G.gearsIn ? 0 : .22) : 0, 3, dt); z.fl.value = f * f * .16; z.bl.value = G.over ? clamp(G.ot / 1.6) * .75 : 0; z.ex.value = 1.05 + w * .1; haze(); const k0 = stage.k, k1 = G.state === 'title' ? 1 : 0; stage.fade(k0 < k1 ? Math.min(k1, k0 + dt / .9) : Math.max(k1, k0 - dt / 1.1)); stage.light(L);
}
// 热浪：最烫的四个缸上方的空气在抖
const hot = []; function haze() { const z = post.u.hz.value; hot.length = 0; if (!post.lite) for (const c of G.e.cyls) if (c.temp > .6) hot.push(c); hot.sort((a, b) => b.temp - a.temp); for (let i = 0; i < 4; i++) { const c = hot[i]; if (!c) { z[i].w = 0; continue; } const s = G.scr(P(c.k, 0, 3.3, .6)); z[i].set(s.x / G.w, 1 - s.y / G.h + s.k * .35 / G.h, s.k * .85 / G.h, clamp((c.temp - .6) * 1.6) * Math.min(1.4, s.k / 110)); } }
// 排气尾巴和呼吸口的油雾，很淡，跟着点火一口一口往外冒
let le = -1, mist = 0; function breathe(dt) { const e = G.e, s = G.sim; if (G.state === 'play' && G.gearsIn && !(s.lag > 0) && G.ep.look.wind == null && Math.random() < dt * G.slow * 7) { const k = s.side ? 1 + (Math.random() * 4 | 0) : 5 + (Math.random() * 4 | 0), h = clamp((s.T[s.side] - .3) * 2.2); G.fx.steam(P(k, rnd(-.45, .45), rnd(2.2, 4), .6), 1, { a: .06 + .16 * h, s0: .1, s1: rnd(.5, .9), life: rnd(.4, .8), vx: s.side ? -3 : 3, vy: rnd(-.3, .5), vz: 1.2 }); } if (G.lit !== le && G.litT > .8) { le = G.lit; if (G.works(le) && Math.random() < .8) { const q = P(le, rnd(-.25, -.1), 3.1, -1.5); G.fx.smoke(q, 1, .20, { a: .10, s0: .18, s1: rnd(1., 1.8), life: rnd(.8, 1.5), vz: -2.2, w: -5, vy: rnd(0, .5) }); } } if (e.open > .5 && (mist -= dt * G.slow) < 0) { mist = rnd(.10, .28); const a = rnd(TAU); G.fx.smoke(V(Math.cos(a) * .9, Math.sin(a) * .9, .5), 1, .30, { a: .05, s0: .2, s1: rnd(.7, 1.2), life: rnd(1.2, 2.2), w: 1.2, vz: .3 }); } }
let proof=null,skipProof=null;
function releaseProof(){
  proof?.dispose();proof=null;
  skipProof?.remove();skipProof=null;
}
function displayProof(){
  if(!proof){
    proof=makeEvidence(G.ep.id,G.ep.recording);
    skipProof=document.createElement('button');skipProof.className='h-cut-skip';skipProof.type='button';skipProof.textContent='跳过';
    skipProof.addEventListener('click',()=>{if(G.state==='win'&&!G.shown)G.wt=G.proofSeconds;});
    el('app').appendChild(skipProof);
  }
  skipProof.hidden=G.wt<.7||!!G.shown;
  proof.render(r,G.w,G.h,Math.min(G.wt,G.proofSeconds));
}
function frame(dt, draw = true) {
  if(proof&&(!G.proofSeconds||G.state!=='win'))releaseProof();
  if (G.show.active) { stage.fade(0); G.sky.ru.w.value = 0; if (tools.some(t => t.visible)) { tools.forEach(t => t.visible = false); drops.clear(); for (const c of G.e.cyls) c.frost = 0; } G.show.step(dt); if (draw) { paint(dt); G.show.draw(); } return; }
  if (!G.paused) { G.step(dt); if(G.ep?.film){if(draw)paint(dt);return;} breathe(dt); G.fx.step(dt * G.slow); G.parts.step(dt * G.slow, G); } if (G.ep && G.ep.draw3 && !G.paused) G.ep.draw3(dt); G.e.glow(dt, k => G.works(k)); if (!draw) return; lights(dt); hand(dt); paint(dt);
}
function paint(dt) {
  if(G.state==='win'&&G.proofSeconds){displayProof();UI.frame(dt);return;}
  if (G.ep?.film) {
    G.ep.film.render(r);
    UI.frame(G.paused ? 0 : dt);
    return;
  }
  G.fx.flush(); G.fog.draw(); G.sky.pre(r, cam); G.e.herd(cam, r.domElement.height); post.c.render(); UI.frame(dt); }
// 三种情况停下渲染循环：选关页盖在上面（JH.sleep）、切到后台、显卡把画面收走了
const off = { nap: false, bg: false, gl: false }; let raf = 0; function run() { cancelAnimationFrame(raf); raf = 0; if (off.nap || off.bg || off.gl || !scene) return; last = performance.now(); budget.reset(); raf = requestAnimationFrame(tick); }
function sleep(on = true) { off.nap = !!on; if (A.on) on ? A.x.suspend() : document.hidden || A.x.resume(); run(); }
// iOS 切出去久了会收回显存。接回来以后，网格和画出来的贴图会自己重传，图集和环境光要重做
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); off.gl = true; run(); if (G.state === 'play' && !G.over && !G.paused) G.hud.pause(true); el('bootp').textContent = '画面断了，正在接回来'; el('boot').hidden = false; el('boot').classList.remove('ok'); });
cv.addEventListener('webglcontextrestored', async () => { for (let i = 0; i < 5; i++) try { await Promise.all([Engine.again(), loadGear.again()]); break; } catch (e) { await new Promise(k => setTimeout(k, 1200)); } scene.environment = Sky.env(r); fit(); off.gl = false; run(); el('boot').classList.add('ok'); });
function tick(now) {
  if (off.nap) return; raf = requestAnimationFrame(tick);
  if (window.JH_HOLD) { last=now; return; }
  if (skipIdle(G,now-last)) return;
  const raw=(now-last)/1000; last=now;
  const resolution=budget.sample(raw,resting(G),!G.hud?.grip?.touch && !G.cur);
  if(resolution!==q){ q=resolution; fit(); }
  frame(clamp(raw,.001,.05));
}
addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && post) fit(); }).observe(el('app'));
// 修东西时的手指、滚轮、键盘都由 hud.js 管；这里只管放演示的时候，碰一下就停
cv.addEventListener('pointerdown', () => { if (G.show && G.show.active && G.show.t > .6) G.show.stop(); }); addEventListener('keydown', e => { if (G.show && G.show.active && G.show.t > .6 && !e.repeat && !e.metaKey && !e.ctrlKey) G.show.stop(); });
document.addEventListener('visibilitychange', () => { off.bg = document.hidden && !window.JH_BOT; run(); if (document.hidden) { if (A.on) A.x.suspend(); } else if (A.on && !off.nap) A.x.resume(); });
// 离开页面，或者主界面把 iframe 拿掉时，马上还掉显存，不等浏览器回收
addEventListener('pagehide', () => { if (!r) return; off.nap = true; run(); r.dispose(); r.forceContextLoss(); A.on && A.x.close && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
boot();

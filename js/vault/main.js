import { skipIdle, resting } from '../pace.js';
// 启动、主循环、灯光、手里的工具
import { THREE, V, clamp, lerp, rnd, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig, aim } from '../light.js';
import { icons } from '../tools.js';
import { loadGear, buildGear, gearIcons } from '../gear.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { feel } from '../feel.js';
import { Fx } from '../fx.js';
import { Fog } from '../fog.js';
import { Probe } from '../xray.js';
import { stroke, oil, spin, heat } from '../chain.js';
import { TOOLS, GR, TO, LN } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose, DIR } from './bite.js';
import { Body } from './body.js';
import { Show } from './show.js';
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, tools, parts, probe, last = 0, gone = false;
const KEY = new THREE.Vector3(-4.5, 5.5, 9).normalize(); // 主灯从左上方打过来，照亮门心；金库里的暖光从右边透出来

function fit() { const a = el('app'); if (!a.clientWidth) return; G.w = a.clientWidth; G.h = a.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt((globalThis.APP || matchMedia('(pointer:coarse)').matches ? 1.2e6 : 3e6)/(G.w*G.h)))); r.setSize(G.w, G.h, false); G.hud && G.hud.room(); }

// 这台没有最后那道画面处理，火花和闪光直接上屏，收小收暗，不抢眼
const calm = f => { const pop = f.pop, spark = f.spark, dim = (c, k) => c.map(v => Math.min(1, v * k)); f.pop = (p, s = 1, c = [2.4, 2, 1.2]) => pop.call(f, p, s * .55, dim(c, .16)); f.spark = (p, n = 8, v = 3, c = [6, 3, 1]) => spark.call(f, p, Math.min(12, n), v * .7, dim(c, .22)); return f; };

async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  let got = 0; const on = n => { got += n; home.send('load', { p: Math.min(.95, got / 1.6e6) }); }; for (let i = 0; ; i++) try { await loadGear(on); break; } catch (e) { if (i > 1) { el('boot').textContent = '零件没下全，刷新再试。'; throw e; } got = 0; await new Promise(k => setTimeout(k, 800)); }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.toneMappingExposure = 1.02; scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1110); const env = scene.environment = Sky.env(r); scene.environmentIntensity = .85; const lights = rig(scene); lights.key.intensity = 3.3; lights.key.color.set(0xe6f0ee); lights.rim.intensity = .7; lights.rim.color.set(0xffb070); G.shine = p => aim(lights, p.at, Math.min(5.4, p.d * .34), KEY); G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80);
  G.body = new Body(materials()); scene.add(G.body.root); G.fx = calm(new Fx(scene)); G.fog = new Fog(scene, { face: DIR, col: [.43, .405, .35], thick: .68, lump: .9, flow: [-.16, -.03], size: .95, wide: 1.5, tall: .75, grow: .17, gap: .9, fade: .22, up: .05 }); // 灰是从墙的切面上吹过来的，横着飘，长得慢：七秒起，十三四秒最浓
  tools = buildGear(); parts = new Hand({ tools, table: TOOLS, cam: G.cam }); probe = new Probe(r, tools, parts, { show: (kind, on) => G.body.window(on ? kind : null) }); const I = G.body.icons(), K = Object.keys(I), pi = icons(r, Object.values(I), env); UI.init(gearIcons(r, tools, env), Object.fromEntries(K.map((k, i) => [k, pi[i]]))); tools.forEach(t => { t.visible = false; scene.add(t); });
  G.ui = UI; G.show = new Show(G, () => home.send('showend')); fit(); G.menu(); feel(G, A, { table: TOOLS, way: spin, hot: heat }); if (home.full != null) UI.go(!!home.full); window.JH = { G, UI, A, r, frame, grip, scene, tools, THREE }; frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready'); setTimeout(() => loadGear.sharpen(), 1200);
}

// 咬在零件上的工具：从工具栏那一格飞过去；工具不对就弹开，往下掉。动作在 ../hand.js，画在哪由 bite.js 的 pose 定
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hand(dt) {
  const live = G.state === 'play' && !G.over; if (probe.step(dt, G.faults, live)) return; if (G.fog.air && live && !G.paused) { G.fog.gun(dt, tools, parts); return; }
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = live && !G.paused && !G.dark && f && !f.done && tools[G.tool] && (b || G.fl > 0); tools.forEach((t, i) => t.visible = !!on && i === G.tool); const h = !!on && !b && G.held === f, pm = on && f.s && f.s.m === 'pump';
  parts.idle(dt, { on: !!on, tool: G.tool, spin: G.spin, pull: h && G.tool === GR || G.got && G.tool === GR ? 1 : 0, w: .10, weld: !!G.weld, heat: G.fire, spray: !!G.spray, held: h && pm, stroke: pm ? stroke(f) : null, oil: pm ? oil(f) : null, bad: !!b }); if (!on) return;
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up), led = t.userData.mv.led; if (G.tool === 0 && h && led && f.s.m === 'turn') G.hit || G.gear ? led.setRGB(5, 2.7, .15) : led.setRGB(.08, 1.1, 1.4); // 轻拧青灯，冲起来黄灯
  let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(G.cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(q.tx, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position;
}
// 喷出来的：漏的气、冻着的霜、焊和烧的火花
function flows(dt) {
  if (G.state !== 'play' || G.dark) return; const F = G.fx; for (const f of G.faults) if (!f.done && f.jet) { const j = f.jet(); if (j && Math.random() < dt * 26) F.steam(j.p, 1, { vx: j.n.x * 1.8 + rnd(-.2, .2), vy: rnd(-.1, .5), vz: j.n.z * 1.6, w: 0, s0: .05, s1: .34, a: .16 * j.q, life: rnd(.35, .7) }); }
  if (!grip.t || G.fl < 1) return; const p = grip.t.a(); if (G.spray === LN) { if (Math.random() < .4) F.steam(p, 1, { a: .16, s1: .30, life: .35 }); } else if (G.spray === TO) { if (Math.random() < .25) F.spark(p, 1, 2); } else if (G.weld && G.held === grip.t) { F.pop(p, .16, [2.4, 3.4, 4.6]); if (Math.random() < dt * 40) F.spark(p, 2, 2.4); }
}

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if (G.show.active) { tools.forEach(t => t.visible = false); G.show.step(dt); } else if (!G.paused) { G.step(dt); if (draw) flows(dt); G.fx.step(dt); G.body.seams.step(dt); } if (!draw) return;
  G.body.frame(G); G.now_ && G.shine(G.now_); if (!G.show.active) hand(G.paused ? 0 : dt); G.fx.flush(); G.fog.draw(); r.render(scene, G.cam); UI.frame(G.paused ? 0 : dt);
}
function tick(now) { requestAnimationFrame(tick); if (skipIdle(G,now-last)) return; const dt = clamp((now - last) / 1000, .001, .05); last = now; if (!window.JH_HOLD && !document.hidden && !gone) frame(dt); }

addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show && G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud.pause(true); }); cv.addEventListener('webglcontextrestored', async () => { scene.environment = Sky.env(r); await loadGear.again(); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

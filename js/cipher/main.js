import { skipIdle, resting } from '../pace.js';
// 启动、主循环、手里的工具、天色
import { THREE, V, clamp, lerp, damp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig, aim } from '../light.js';
import { Fx } from '../fx.js';
import { icons } from '../tools.js';
import { loadGear, buildGear, gearIcons } from '../gear.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { Probe } from '../xray.js';
import { Fog } from '../fog.js';
import { feel } from '../feel.js';
import { spin, heat, stroke, oil } from '../chain.js';
import { TOOLS, GR, TO, LN } from './tools.js';
import { S as A } from './audio.js';
import { G, link } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import { Room } from './room.js';
import { Show } from './show.js';
const LAMP = V(-3.5, 6.5, 9).normalize(), SIZE = 4.9e5; // 灯在左上方，照着正面；工具的模型一共多少字节
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, parts, probe, lights, room, tools, last = 0, gone = false;

function fit() { const a = el('app'); if (!a.clientWidth) return; G.w = a.clientWidth; G.h = a.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt((globalThis.APP || matchMedia('(pointer:coarse)').matches ? 1.2e6 : 3e6)/(G.w*G.h)))); r.setSize(G.w, G.h, false); G.hud && G.hud.room(); }

async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  let got = 0; for (let i = 0; ; i++) try { await loadGear(n => { got += n; home.send('load', { p: Math.min(.95, got / SIZE) }); }); break; } catch (e) { if (i > 1) { el('boot').textContent = '零件没下全，刷新再试。'; throw e; } got = 0; await new Promise(k => setTimeout(k, 800)); }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(0x141816); const env = scene.environment = Sky.env(r); scene.environmentIntensity = .55; lights = rig(scene); lights.key.color.set(0xffe2b4); lights.key.intensity = 2.7; lights.rim.color.set(0x9fb4e8); lights.rim.intensity = .5; aim(lights, V(.3, -.1, 0), 6, LAMP); G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80);
  const M = materials(); room = new Room(scene); G.body = new Body(M); scene.add(G.body.root); G.body.root.traverse(o => { const g = o.isMesh && !o.isInstancedMesh && o.geometry; if (g && (g.index ? g.index.count : g.attributes.position.count) < 2700) o.castShadow = false; }); /* 小零件不投影子，手机上看不出，少画十来次 */ G.fx = new Fx(scene); G.fog = new Fog(scene, { face: V(.10, .15, 1), col: [.33, .31, .29], thick: .82, lump: 1.1, flow: [.03, -.07], size: 1.15, wide: 1.5, tall: 1.0, up: .5, grow: .34, gap: .85, dry: 6, fade: .5, n: 5, max: 34 });
  tools = buildGear(); parts = new Hand({ tools, table: TOOLS, cam: G.cam }); probe = new Probe(r, tools, parts, { show: (k, on) => G.body.window(on ? k : null), front: 1 }); const N = G.body.icons(), pi = icons(r, Object.values(N), env); UI.init(gearIcons(r, tools, env), Object.fromEntries(Object.keys(N).map((k, i) => [k, pi[i]]))); link(); tools.forEach(t => { t.visible = false; scene.add(t); });
  G.ui = UI; G.show = new Show(G, () => home.send('showend')); fit(); G.menu(); feel(G, A, { table: TOOLS, way: spin, hot: heat });
  window.JH = { G, UI, A, r, frame, grip, V, tools, scene }; if (home.full != null) UI.go(!!home.full); frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready'); setTimeout(() => loadGear.sharpen(), 900);
}

// 咬在零件上的工具：从工具栏那一格飞过去；工具不对就弹开，往下掉。动作在 ../hand.js，画在哪由 bite.js 的 pose 定
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
function hold(dt) {
  const live = G.state === 'play' && !G.over; if (probe.step(dt, G.faults, live)) return; if (G.air && live && !G.paused) { G.fog.gun(dt, tools, parts); return; }
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, on = live && !G.paused && !G.dark && f && !f.done && tools[G.tool] && (b || G.fl > 0), h = !!on && !b && G.held === f, pm = on && f.s && f.s.m === 'pump'; tools.forEach((t, i) => t.visible = !!on && i === G.tool);
  parts.idle(dt, { on: !!on, tool: G.tool, spin: G.spin, pull: h && G.tool === GR || G.got && G.tool === GR ? 1 : 0, w: .10, weld: !!G.weld, heat: G.fire, spray: !!G.spray, held: h && pm, stroke: pm ? stroke(f) : null, oil: pm ? oil(f) : null, bad: !!b }); if (!on) return;
  const t = tools[G.tool], q = pose(f, G.tool), k = b ? Math.min(1, b.t / .15) * .86 : G.fl, u = 1 - (1 - k) ** 3, D = Math.max(.5, q.p.d - q.up); let x = q.p.x, y = q.p.y, a = q.a, z = 1; if (k < 1) { const c = G.hud.spotOf(G.tool); x = lerp(c.x, x, u); y = lerp(c.y, y, u) - Math.sin(u * Math.PI) * 26; z = 1 + .35 * (1 - u); if (b && b.t > .15) { const v = (b.t - .15) / .27; x += v * 130; y += v * v * 210 - v * 120; a -= v * 4; z *= 1 - v * .5; } }
  t.position.copy(G.wld(x, y, D)); t.quaternion.copy(G.cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(0, -q.ty, 0))); t.scale.setScalar(q.s * z * D / q.p.d); G.tip = t.position; // 夹着新零件飞过去的路上，零件跟着钳口走
}
function touch(dt) { // 火、冷气打到零件上的那一下。火和气本身是 ../hand.js 画的
  if (!grip.t || G.fl < 1) return; const f = grip.t, p = f.a(), F = G.fx; if (G.spray === LN) { if (Math.random() < .4) F.steam(p, 1, { a: .15, s1: .30, life: .35 }); } else if (G.weld && G.held === f) { F.pop(p, .12, [2.6, 3.4, 4.6]); if (Math.random() < dt * 34) F.spark(p, 2, 2.2); }
}

let dawn = 0, at0 = '';
function sky(dt) { // 天亮到哪了，跟着小图上的太阳走；灯的影子跟着镜头收紧，近景才清楚
  const k = G.show.active ? G.show.dawn : G.state === 'menu' ? .34 : G.state === 'lost' || G.state === 'win' ? 1 : G.sunx / 8; dawn = damp(dawn, k, 3, dt); room.set(dawn); room.floor.visible = G.state !== 'menu' || G.show.active; if (!G.cur && G.ct >= 1 || at0 !== G.hud.box.id + G.state) { at0 = G.hud.box.id + G.state; room.slide(G.slit()); } const c = G.cur, m = c && G.ct > .5; aim(lights, G.show.active ? G.now_.at : m ? c.look || c.hole() : V(.3, -.1, 0), G.show.active ? G.now_.d * .53 : m ? 1.6 : 6, LAMP); r.toneMappingExposure = damp(r.toneMappingExposure, G.dark ? .30 : 1, 5, dt);
}

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if (G.show.active) G.show.step(dt); else if (!G.paused) { G.step(dt); if (draw) touch(dt); } if (!draw) return;
  G.dt = G.paused ? 0 : dt; G.body.frame(G); sky(dt); hold(G.dt); G.fx.flush && G.fx.flush(); G.fog.draw(); r.render(scene, G.cam); UI.frame(G.dt);
}
function tick(now) { requestAnimationFrame(tick); if (skipIdle(G,now-last)) return; const dt = clamp((now - last) / 1000, .001, .05); last = now; if (!window.JH_HOLD && !document.hidden && !gone) frame(dt); }

addEventListener('resize', () => r && G.hud && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show && G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud && G.hud.pause(true); }); cv.addEventListener('webglcontextrestored', async () => { scene.environment = Sky.env(r); await loadGear.again(); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

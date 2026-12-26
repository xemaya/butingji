// 启动、主循环、手里的工具
import { THREE, V, clamp, lerp, damp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig, aim } from '../light.js';
import { Fx } from '../fx.js';
import { icons } from '../tools.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { feel } from '../feel.js';
import { TOOLS, buildTools } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import { Room } from './room.js';
import { TUNE } from './sim.js';
import { Show } from './show.js';
const LAMP = V(-3.5, 6.5, 9).normalize(); // 灯在左上方，照着正面
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, hand, lights, room, tools, last = 0, gone = false;

function fit() { const a = el('app'); if (!a.clientWidth) return; G.w = a.clientWidth; G.h = a.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(G.w, G.h, false); G.hud && G.hud.room(); }

function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(0x141816); scene.environment = Sky.env(r); scene.environmentIntensity = .55; lights = rig(scene); lights.key.color.set(0xffe2b4); lights.key.intensity = 2.7; lights.rim.color.set(0x9fb4e8); lights.rim.intensity = .5; aim(lights, V(.3, -.1, 0), 6, LAMP); G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80); home.send('load', { p: .5 }); // 载入模型和贴图时，按进度多发几次 load
  const M = materials(); tools = buildTools(M); room = new Room(scene); G.body = new Body(M); scene.add(G.body.root); G.fx = new Fx(scene); UI.init(icons(r, tools, scene.environment)); tools.forEach(t => { t.visible = false; scene.add(t); }); hand = new Hand({ tools, table: TOOLS, cam: G.cam });
  G.ui = UI; G.show = new Show(G, () => home.send('showend')); fit(); G.menu(); feel(G, A, { table: TOOLS, way: f => f.way, nth: () => (grip.t && grip.t.n) || 1, hot: () => grip.t && !grip.t.done ? 1 - grip.t.p : 0 });
  if (home.full != null) UI.go(!!home.full); window.JH = { G, UI, A, r, frame, grip }; frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready');
}

// 咬在零件上的工具：从工具栏那一格飞过去；工具不对就弹开，往下掉。动作在 ../hand.js，画在哪由 bite.js 的 pose 定
function hold(dt) {
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, k = b ? Math.min(.86, b.t / .15) : G.fl, s = { tool: G.tool, at: null, swing: G.swing, spray: G.spray, held: !!G.held && G.held.by === 'fill', weld: !!G.weld, beat: 0 };
  if (f && !f.done && G.state === 'play') {
    const q = pose(f), p = G.scr(q.v), c = G.hud.spotOf(G.tool), u = 1 - (1 - k) ** 3, v = b ? Math.max(0, b.t - .15) / .27 : 0; if (k < 1) q.v = G.wld(lerp(c.x, p.x, u) + v * 120, lerp(c.y, p.y, u) + v * v * 200 - v * 110, p.d);
    s.at = { ...q, a: q.a - v * 4 }; s.snap = !b && k >= 1 && f.by === 'turn'; s.p = f.p; s.pull = !b && f.by === 'drag'; s.w = .17; s.beat = f.phase ? f.phase() : 0;
  }
  hand.step(dt, s);
}

let dawn = 0, at0 = '';
function sky(dt) { // 天亮到哪了；灯的影子跟着镜头收紧，近景才清楚
  const s = G.sim, k = G.state === 'menu' ? .34 : G.state === 'lost' ? 1 : 1 - s.t / (G.hard ? TUNE.hard : TUNE.dawn); dawn = damp(dawn, k, 3, dt); room.set(dawn); room.floor.visible = G.state !== 'menu'; if (!G.cur && G.ct >= 1 || at0 !== G.hud.box.id + G.state) { at0 = G.hud.box.id + G.state; room.slide(G.slit()); } const c = G.cur, m = c && G.ct > .5; aim(lights, m ? c.a() : V(.3, -.1, 0), m ? 1.6 : 6, LAMP); const b = tools[3].userData.bulb; if (b) b.color ? b.color.setScalar(G.spray ? 3 : .25) : 0;
}

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if (G.show.active) G.show.step(dt); else if (!G.paused) G.step(dt); if (!draw) return;
  G.body.frame(G); sky(dt); hold(G.paused ? 0 : dt); r.render(scene, G.cam); UI.frame(G.paused ? 0 : dt);
}
function tick(now) { requestAnimationFrame(tick); const dt = clamp((now - last) / 1000, .001, .05); last = now; if (!window.JH_HOLD && !document.hidden && !gone) frame(dt); }

addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud.pause(true); }); cv.addEventListener('webglcontextrestored', () => { scene.environment = Sky.env(r); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

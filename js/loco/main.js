// 启动、主循环、手里的工具
import { THREE, clamp, lerp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig } from '../light.js';
import { icons } from '../tools.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { feel } from '../feel.js';
import { TOOLS, buildTools, loadTools } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import { Show } from './show.js';
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, hand, last = 0, gone = false;

let quality=1, slow=0, fast=0;
function fit(){
  const a=el('app');
  if(!a.clientWidth||!a.clientHeight)return;
  G.w=a.clientWidth;G.h=a.clientHeight;
  // 只降 3D 画布分辨率，按钮、提示和手势仍以 CSS 像素计。
  const cap=matchMedia('(pointer:coarse)').matches?1200000:3000000;
  r.setPixelRatio(quality*Math.min(2,devicePixelRatio||1,Math.sqrt(cap/(G.w*G.h))));
  r.setSize(G.w,G.h,false);
  if(G.hud)G.hud.room();
}
function adapt(dt){
  slow=dt>.030?slow+1:Math.max(0,slow-1);
  fast=dt<.0195?fast+1:0;
  if(slow>48&&quality>.66){quality=Math.max(.66,quality-.12);fit();slow=fast=0;}
  if(fast>355&&quality<1){quality=Math.min(1,quality+.07);fit();slow=fast=0;}
}

async function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2624); scene.environment = Sky.env(r); const lamps = rig(scene); lamps.rim.intensity=2.3; lamps.rim.color.set(0xffd8ab); scene.environmentIntensity=1.08; lamps.key.color.set(0xffefd9); lamps.key.intensity=3.12; G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80); home.send('load', { p: .5 }); // 载入模型和贴图时，按进度多发几次 load
  await loadTools().catch(()=>{}); home.send('load',{p:.79}); const M = materials(), tools = buildTools(M); G.body = new Body(M); scene.add(G.body.root); UI.init(icons(r, tools, scene.environment)); tools.forEach(t => { t.visible = false; scene.add(t); }); hand = new Hand({ tools, table: TOOLS, cam: G.cam, on: {drop(p){G.body.drops.add(G.body.Cup,p,.024);}} });
  G.ui = UI; G.show = new Show(G, () => home.send('showend')); fit(); G.menu(); feel(G, A, { table: TOOLS, way: f => f.way, nth: () => (grip.t && grip.t.n) || 1, hot: () => grip.t && !grip.t.done ? 1 - grip.t.p : 0 });
  if (home.full != null) UI.go(!!home.full); window.JH = { G, UI, A, r, frame, grip }; frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready'); loadTools.sharpen();
}

// 咬在零件上的工具：从工具栏那一格飞过去；工具不对就弹开，往下掉。动作在 ../hand.js，画在哪由 bite.js 的 pose 定
function hold(dt) {
  const b = grip.t ? null : G.bk, f = grip.t || b && b.f, k = b ? Math.min(.86, b.t / .15) : G.fl, s = { tool: G.tool, at: null, swing: G.swing, spray: G.spray, held: !!G.held && G.held.by === 'fill', weld: !!G.weld, beat: 0 };
  if (f && !f.done && G.state === 'play' && (b || G.tool === f.need())) {
    const q = pose(f), p = G.scr(q.v), c = G.hud.spotOf(G.tool), u = 1 - (1 - k) ** 3, v = b ? Math.max(0, b.t - .15) / .27 : 0; if (k < 1) q.v = G.wld(lerp(c.x, p.x, u) + v * 120, lerp(c.y, p.y, u) + v * v * 200 - v * 110, p.d);
    s.at = { ...q, a: q.a - v * 4 }; s.snap = !b && k >= 1 && f.by === 'turn'; s.p = f.p; s.pull = !b && f.by === 'drag'; s.w = .17; s.beat = f.phase ? f.phase() : 0;
  }
  hand.step(dt, s);
}

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if (G.show.active) G.show.step(dt); else if (!G.paused) G.step(dt); if (!draw) return;
  G.body.frame(G,G.paused?0:dt); hold(G.paused ? 0 : dt); r.render(scene, G.cam); UI.frame(G.paused ? 0 : dt);
}
function tick(now){
  requestAnimationFrame(tick);
  const dt=clamp((now-last)/1000,.001,.05);last=now;
  if(window.JH_HOLD||document.hidden||gone)return;
  if(!G.paused)adapt(dt);
  frame(dt);
}

addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud?.pause(true); }); cv.addEventListener('webglcontextrestored', async () => { scene.environment = Sky.env(r); await loadTools.again()?.catch(()=>{}); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

// 启动、主循环、手里的工具
import { THREE, clamp, lerp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig } from '../light.js';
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
import { Show } from './show.js';
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, hand, last = 0, gone = false;

// 首次按像素预算起步，持续掉帧才降一档，保持画内节拍和指令同步。
let quality=1,monitor=0,count=0;
function fit() { const a = el('app'); if (!a.clientWidth) return; G.w = a.clientWidth; G.h = a.clientHeight; r.setPixelRatio(Math.min(2,devicePixelRatio||1,Math.sqrt(1210000/(G.w*G.h)))*quality); r.setSize(G.w, G.h, false); G.hud && G.hud.room(); }

function boot() {
  if (!home.inside && !home.title && home.full == null) { location.replace('index.html' + location.search); return; } // 直接打开这一页：回主界面，从那里进来
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。'; return; }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2624); scene.environment = Sky.env(r); const {key,rim}=rig(scene);key.color.set(0xffdfbf);key.intensity=2.83;rim.color.set(0x8ac9ff);rim.position.set(4,1,4);rim.intensity=.82;scene.environmentIntensity=.69; G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80); home.send('load', { p: .5 }); // 载入模型和贴图时，按进度多发几次 load
  const M = materials(), tools = buildTools(M); G.body = new Body(M); scene.add(G.body.root); UI.init(icons(r, tools, scene.environment)); tools.forEach(t => { t.visible = false; scene.add(t); }); hand = new Hand({ tools, table: TOOLS, cam: G.cam });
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

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if (G.show.active) G.show.step(dt); else if (!G.paused) G.step(dt); if (!draw) return;
  G.body.frame(G); hold(G.paused ? 0 : dt); r.render(scene, G.cam); UI.frame(G.paused ? 0 : dt);
}
function tick(now) { requestAnimationFrame(tick); const elapsed=(now-last)/1000;last=now;
  if(window.JH_HOLD||document.hidden||gone)return;
  if(elapsed>0&&elapsed<.16&&!G.paused){
    monitor+=elapsed;count++;
    if(monitor>2.4){
      const ms=monitor*1000/count, next=ms>30?Math.max(.70,quality-.10):ms<18?Math.min(1,quality+.05):quality;
      if(next!==quality){quality=next;fit();}
      monitor=count=0;
    }
  }
  // 持续渲染压力下补上物理步，避免节拍随着掉帧变慢。切后台后不追赶。
  let dt=elapsed>.25?1/60:clamp(elapsed,.001,.12);
  while(dt>1/30){frame(1/60,false);dt-=1/60;}
  frame(dt); }

addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud.pause(true); }); cv.addEventListener('webglcontextrestored', () => { scene.environment = Sky.env(r); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

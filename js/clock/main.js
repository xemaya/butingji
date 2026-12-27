import { skipIdle, resting } from '../pace.js';
// 启动、主循环、手里的工具
import { THREE, clamp, lerp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig } from '../light.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { feel } from '../feel.js';
import { TOOLS, GR, TO, LN } from './tools.js';
import { loadGear, buildGear, gearIcons } from '../gear.js';
import { oil, stroke, spin, heat, put } from '../chain.js';
import { Probe } from '../xray.js';
import { Fog } from '../fog.js';
import { Fx } from '../fx.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import {makeHarbour,RUN_IN} from './harbour.js';
import { Show } from './show.js';
const el = id => document.getElementById(id),
  cv = el('gl');
let r,
  scene,
  hand,
  tools,
  probe,
  last = 0,
  gone = false;

// 首次按像素预算起步，持续掉帧才降一档，保持画内节拍和指令同步。
let quality = 1,
  monitor = 0,
  count = 0;
let mainLight, sideLight, taskLight;
function lamps() {
  // 切到近景时只把工作点照亮，邻近齿轮压到暗部，避免满屏反光抢拍。
  const focused = G.state === 'play' && G.cur && !G.scanning && !G.rv;
  const k = focused ? G.ct : Math.min(1 - G.ct, taskLight.intensity / 14);
  mainLight.intensity = 2.83 * (1 - 0.77 * k);
  sideLight.intensity = 0.82 * (1 - 0.82 * k);
  scene.environmentIntensity = 0.69 * (1 - 0.63 * k);
  taskLight.intensity = 14 * k;
  if (focused) {
    const v = G.cur.mid ? G.cur.mid() : G.cur.a();
    taskLight.target.position.copy(v);
    taskLight.position.set(v.x - 0.35, v.y + 0.48, v.z + 2.25);
    taskLight.angle = G.cur.s.m === 'trace' ? 0.39 : 0.26;
  }
}
function fit() {
  const a = el('app');
  if (!a.clientWidth || !a.clientHeight) return;
  G.w = a.clientWidth;
  G.h = a.clientHeight;
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt(1210000 / (G.w * G.h))) * quality);
  r.setSize(G.w, G.h, false);
  G.hud && G.hud.room();
}

async function boot() {
  if (!home.inside && !home.title && home.full == null) {
    location.replace('index.html' + location.search);
    return;
  } // 直接打开这一页：回主界面，从那里进来
  try {
    r = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  } catch (e) {
    el('boot').textContent = '这个浏览器打不开三维画面，换一个新版的再试。';
    return;
  }
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2624);
  scene.environment = Sky.env(r);
  const lights = rig(scene);
  const { key, rim } = lights;
  mainLight = key;
  sideLight = rim;
  taskLight = new THREE.SpotLight(0xffebc9, 0, 0, 0.32, 0.84, 2);
  scene.add(taskLight, taskLight.target);
  key.color.set(0xffdfbf);
  key.intensity = 2.83;
  rim.color.set(0x8ac9ff);
  rim.position.set(4, 1, 4);
  rim.intensity = 0.82;
  scene.environmentIntensity = 0.69;
  G.cam = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  home.send('load', { p: 0.5 }); // 载入模型和贴图时，按进度多发几次 load
  let bytes = 0;
  try {
    await loadGear(n => {
      bytes += n;
      home.send('load', { p: Math.min(0.94, 0.5 + bytes / 1118000) });
    });
  } catch (e) {
    el('boot').textContent = '工具没装好，重新载入。';
    throw e;
  }
  G.body = new Body(materials());
  scene.add(G.body.root);
  G.fx = new Fx(scene);
  G.fog = new Fog(scene, {
    col: [0.53, 0.74, 0.81],
    size: 0.75,
    wide: 0.91,
    tall: 0.67,
    late: 0.32,
    gap: 0.48,
    grow: 0.64,
    fade: 0.3,
    depth: () => Math.max(0.36, G.dist - 0.42),
  });
  tools = buildGear();
  hand = new Hand({ tools, table: TOOLS, cam: G.cam });
  probe = new Probe(r, tools, hand, { front: 0.96, show: (kind, on) => G.body.window(on) });
  UI.init(gearIcons(r, tools, scene.environment), { arbor: 'assets/clock/arbor.webp' });
  tools.forEach(t => {
    t.visible = false;
    scene.add(t);
  });
  G.ui = UI;
  G.show = new Show(G, () => home.send('showend'), { r, scene, lamps: lights, hand, tools, taskLight });
  fit();
  G.menu();
  feel(G, A, { table: TOOLS, way: spin, hot: heat });
  if (home.full != null) UI.go(!!home.full);
  window.JH = { G, UI, A, r, frame, grip, tools, scene, probe };
  frame(1 / 60);
  el('boot').classList.add('ok');
  requestAnimationFrame(tick);
  home.send('load', { p: 1 });
  home.send('ready');
  setTimeout(() => loadGear.sharpen().catch(() => {}), 850);
}

function hold(dt) {
  const live = G.state === 'play' && !G.rv;
  if (probe.step(dt, G.faults, live)) return;
  if (G.air && live && !G.paused) {
    G.fog.gun(dt, tools, hand);
    return;
  }
  const b = grip.t ? null : G.bk,
    f = grip.t || b?.f;
  const on = live && !G.paused && f && !f.done && tools[G.tool] && (b || G.fl > 0);
  tools.forEach((t, i) => (t.visible = !!on && G.tool === i));
  const held = on && !b && G.held === f,
    pump = on && f.s.m === 'pump';
  hand.idle(dt, {
    on: !!on,
    tool: G.tool,
    spin: G.spin,
    pull: G.tool === GR && (held || G.got) ? 1 : 0,
    w: 0.1,
    weld: !!G.weld,
    heat: G.fire,
    spray: !!G.spray,
    held: held && pump,
    stroke: pump ? stroke(f) : null,
    oil: pump ? oil(f) : null,
    bad: !!b,
  });
  if (!on) return;
  const q = pose(f, G.tool),
    k = b ? Math.min(0.86, b.t / 0.15) : G.fl,
    u = 1 - (1 - k) ** 3;
  const p = q.p;
  let x = p.x,
    y = p.y,
    z = 1,
    a = q.a;
  if (k < 1) {
    const start = G.hud.spotOf(G.tool);
    x = lerp(start.x, x, u);
    y = lerp(start.y, y, u) - Math.sin(u * Math.PI) * 22;
    z = 1 + 0.32 * (1 - u);
    if (b && b.t > 0.15) {
      const v = (b.t - 0.15) / 0.27;
      x += 130 * v;
      y += v * v * 210 - 112 * v;
      a -= v * 4;
      z *= 1 - v * 0.5;
    }
  }
  put(tools[G.tool], x, y, Math.max(0.45, p.d - 0.36), a, q.tilt, q.s * z * p.k);
}
let harbour=null,skip=null;
function releaseHarbour(){
  if(!harbour)return;
  harbour.dispose();harbour=null;
  skip?.remove();skip=null;
}
function arrival(dt){
  if(!harbour){
    harbour=makeHarbour();
    skip=document.createElement('button');
    skip.className='h-cut-skip';skip.textContent='跳过';skip.type='button';
    skip.addEventListener('click',()=>{if(G.arriving&&G.end>0)G.end=.001;});
    el('app').appendChild(skip);
  }
  const age=RUN_IN-G.end;
  skip.hidden=age<.7||G.end<=0;
  harbour.render(r,G.w,G.h,age);
  UI.frame(dt);
}
// 测试调用 frame(dt,false) 推时间时只更新规则。
function frame(dt, draw = true) {
  if(!G.arriving && harbour)releaseHarbour();
  if (G.state === 'menu') {
    if (G.show.active) G.show.step(dt);
    else { G.step(dt); G.show.poster(dt); }
    if (draw) G.show.draw(dt);
    return;
  }
  G.show.leave();
  if (!G.paused) {
    G.step(dt);
    G.fx.step(dt);
  }
  if (!draw) return;
  if(G.arriving){arrival(G.paused?0:dt);return;}
  G.body.frame(G);
  lamps();
  hold(G.paused ? 0 : dt);
  if (!G.paused && grip.t && !grip.t.done && G.fl >= 1) {
    const p = grip.t.a();
    if (G.spray === LN && Math.random() < dt * 18) G.fx.steam(p, 1, { a: 0.18, s1: 0.28, life: 0.38 });
    if (G.spray === TO && Math.random() < dt * 24) G.fx.spark(p, 1, 1.5);
    if (G.weld && Math.random() < dt * 32) G.fx.spark(p, 2, 1.8);
  }
  G.fx.flush();
  G.fog.draw();
  r.render(scene, G.cam);
  UI.frame(G.paused ? 0 : dt);
}
function tick(now) {
  requestAnimationFrame(tick); if (skipIdle(G,now-last)) return;
  const elapsed = (now - last) / 1000;
  last = now;
  if (window.JH_HOLD || document.hidden || gone) return;
  if (elapsed > 0 && elapsed < 0.16 && !resting(G)) {
    monitor += elapsed;
    count++;
    if (monitor > 2.4) {
      const ms = (monitor * 1000) / count,
        next = ms > 30 ? Math.max(0.7, quality - 0.1) : ms < 18 ? Math.min(1, quality + 0.05) : quality;
      if (next !== quality) {
        quality = next;
        fit();
      }
      monitor = count = 0;
    }
  }
  // 持续渲染压力下补上物理步，避免节拍随着掉帧变慢。切后台后不追赶。
  let dt = elapsed > 0.25 ? 1 / 60 : clamp(elapsed, 0.001, 0.12);
  while (dt > 1 / 30) {
    frame(1 / 60, false);
    dt -= 1 / 60;
  }
  frame(dt);
}

addEventListener('resize', () => r && fit());
new ResizeObserver(() => {
  if (r && G.hud) {
    fit();
    window.JH_HOLD || frame(1e-4);
  }
}).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show.active && G.show.stop());
shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  gone = true;
  G.hud?.pause(true);
});
cv.addEventListener('webglcontextrestored', () => {
  scene.environment = Sky.env(r);
  loadGear
    .again()
    .then(() => {
      gone = false;
    })
    .catch(() => location.reload());
}); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => {
  if (!r) return;
  window.JH_HOLD = 1;
  r.dispose();
  r.forceContextLoss();
  A.on && A.x.close().catch(() => {});
});
addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

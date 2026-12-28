import { skipIdle, resting } from '../pace.js';
// 启动、主循环、手里的工具
import { THREE, clamp, lerp, materials } from '../kit.js';
import { Sky } from '../sky.js';
import { rig } from '../light.js';
import { Probe } from '../xray.js';
import { Fog } from '../fog.js';
import { Fx } from '../fx.js';
import { spin, heat, stroke, oil } from '../chain.js';
import { shell } from '../shell.js';
import { Hand } from '../hand.js';
import { feel } from '../feel.js';
import { TOOLS, buildGear, gearIcons, loadGear, PU, GR } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { UI, home } from './ui.js';
import { grip, pose } from './bite.js';
import { Body } from './body.js';
import { Show } from './show.js';
import { cue } from './cue.js';
import { camp, loadHorizon } from './camp.js';
let runway;
const el = id => document.getElementById(id), cv = el('gl'); let r, scene, hand, tools, probe, last = 0, gone = false;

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
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1c26); scene.environment = Sky.env(r); const lamps = rig(scene); lamps.rim.intensity=2.15; lamps.rim.color.set(0xffb76a); scene.environmentIntensity=1.12; lamps.key.color.set(0xc5e1ff); lamps.key.intensity=2.65; G.cam = new THREE.PerspectiveCamera(36, 1, .1, 80); home.send('load', { p: .5 }); // 载入模型和贴图时，按进度多发几次 load
  try{
    await loadGear();
  }catch(e){
    el('boot').textContent='工具没有载好，点一下重新载入';
    el('boot').onclick=()=>location.reload();
    home.send('error');return;
  }
  home.send('load',{p:.79});tools=buildGear();
  G.body=new Body(materials());scene.add(G.body.root);await G.body.ready;
  G.fx=new Fx(scene);G.fog=new Fog(scene,{size:1.04,thick:.65,grow:.70,late:.37,gap:.38,fade:.38,near:.43});
  UI.init(gearIcons(r,tools,scene.environment));
  tools.forEach(t=>{t.visible=false;scene.add(t);});
  hand=new Hand({tools,table:TOOLS,cam:G.cam});
  probe=new Probe(r,tools,hand,{show:(k,on,f)=>G.body.window(on&&!f?.panelCheck,f)});
  G.ui=UI;G.show=new Show(G,()=>home.send('showend'),{r,scene,lamps,hand,tools});fit();G.menu();
  feel(G,A,{table:TOOLS,way:spin,hot:heat,nth:()=>grip.t?.hit||1});
  if (home.full != null) UI.go(!!home.full); window.JH = { G, UI, A, r, frame, grip, scene, tools, probe }; frame(1 / 60); el('boot').classList.add('ok'); requestAnimationFrame(tick); home.send('load', { p: 1 }); home.send('ready'); loadGear.sharpen();
}

// 探针按屏下的那一小块裁开发动机外壳。气压枪空拉时吸雾，点中零件后操作活塞。
const qrot=new THREE.Quaternion(),angles=new THREE.Euler();
function hold(dt){
  const live=!G.over;
  if(probe.step(dt,G.faults,live))return;
  const b=grip.t?null:G.bk,f=grip.t||b?.f;
  const on=!!(live&&!G.paused&&f&&!f.done&&tools[G.tool]&&(b||G.fl>0));
  tools.forEach((t,k)=>t.visible=on&&k===G.tool);
  const contact=!!(on&&!b&&G.held===f);
  hand.idle(dt,{on,tool:G.tool,spin:G.spin,pull:(contact||G.got)&&G.tool===GR?1:0,w:.12,
    weld:!!G.weld,heat:G.fire,spray:!!G.spray,held:contact&&G.tool===PU,
    stroke:on?stroke(f):null,oil:on?oil(f):null,bad:!!b});
  if(!on){G.tip=null;return;}
  const t=tools[G.tool],q=pose(f,G.tool),k=b?Math.min(.86,b.t/.15):G.fl;
  const D=Math.max(.45,q.p.d-.30),ty=t.userData.pose.tilt;
  let {x,y}=q.p,a=q.a;
  if(k<1){
    const c=G.hud.spotOf(G.tool),u=1-(1-k)**3,w=b?Math.max(0,b.t-.15)/.27:0;
    x=lerp(c.x,x,u)+w*125;y=lerp(c.y,y,u)-Math.sin(u*Math.PI)*18+w*w*228-w*110;
    a-=w*3.8;
  }
  t.position.copy(G.wld(x,y,D));
  t.quaternion.copy(G.cam.quaternion).multiply(qrot.setFromEuler(angles.set(0,0,a)))
    .multiply(qrot.setFromEuler(angles.set(t.userData.pose.tx,-ty,0)));
  t.scale.setScalar(q.s*D/q.p.d);G.tip=t.position;
}

function frame(dt, draw = true) { // 测试用它手动走一帧；draw 为假只算不画
  if(runway&&(G.ep!==4||G.state==='menu'||G.state==='lost')){runway.dispose();runway=null;}
  if(G.ep===4&&G.state==='play'&&!G.airfieldReady){G.airfieldReady=true;loadHorizon();}
  if(G.state==='menu'){
    if(!G.show.entered)probe.step(0,[],false);
    if(G.show.active)G.show.step(dt);
    else {G.step(dt);G.show.poster(dt);}
    if(draw)G.show.draw(dt);
    else if(G.show.active)G.body.frame(G.show.view,dt);
    return;
  }
  G.show.leave();
  if(!G.paused)G.step(dt);
  // 尾门外的伞必须露出伞绳和履带，避免工具栏挡住落地。
  G.hud.root.classList.toggle('chute-view',G.state==='play'&&!!G.rule?.drop?.eject);
  if(!draw)return;
  if(G.ep!==4&&G.freight?.opening(G.paused?0:dt)){
    const exposure=r.toneMappingExposure;
    r.toneMappingExposure=exposure*(.018+.982*G.freight.power);
    r.render(scene,G.freight.cam);
    r.toneMappingExposure=exposure;UI.frame(dt);return;
  }
  if(G.ep===4&&(G.state==='win'||G.rule.drop?.eject&&G.rule.drop.timer>=1.77)){
    runway??=camp();
    runway(r,G);UI.frame(dt);return;
  }
  const d=G.paused?0:dt;
  G.body.frame(G,d);G.rule.onFrame?.(d);hold(d);G.fog.draw();G.fx.step(d);G.fx.flush();
  r.render(scene,G.cam);UI.frame(d);cue.frame(G);
}
function tick(now){
  requestAnimationFrame(tick); if (skipIdle(G,now-last)) return;
  const dt=clamp((now-last)/1000,.001,.05);last=now;
  if(window.JH_HOLD||document.hidden||gone)return;
  if(!resting(G))adapt(dt);
  frame(dt);
}

addEventListener('resize', () => r && fit()); new ResizeObserver(() => { if (r && G.hud) { fit(); window.JH_HOLD || frame(1e-4); } }).observe(el('app'));
cv.addEventListener('pointerdown', () => G.show.active && G.show.stop()); shell.away(off => A.on && (off ? A.x.suspend() : A.x.resume())); // 切到后台就不出声，暂停由 hud.js 管
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; G.hud?.pause(true); }); cv.addEventListener('webglcontextrestored', async () => { scene.environment = Sky.env(r); await loadGear.again()?.catch(()=>{}); gone = false; }); // 手机会收回显卡，接回来以后重算反射
addEventListener('pagehide', () => { if (!r) return; window.JH_HOLD = 1; r.dispose(); r.forceContextLoss(); A.on && A.x.close().catch(() => { }); }); addEventListener('pageshow', e => e.persisted && location.reload()); // 离开时马上还掉显存
boot();

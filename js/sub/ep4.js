// 第四场，浮出水面。前半取出卡住主阀的钢球，抛掉压载铁；后半没有泵，全靠舱里的气
// 越往上气越胀：关着门，气把水从漏口顶出去；没有口子的舱会鼓，要反着拧松；载人球鼓了只能开门
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { G, COMPS, CORE, NAME } from './game.js';
import { Core, Rent, Keep, Loose, Cut, Grab } from './faults.js';
import { IW, XR, GR, TO } from './tools.js';
import { Story, within, backMark, sign, toFix } from './story.js';
import { Crate, Surface, cable, hook } from './sea.js';

const OUT = [100, 45, 225, 300], ALT = [false, true, false, true]; // 从水下多深开始浮；每个舱的水往哪边喷（度）；用哪个接头
const LAMP = [.62, .20, .80, .40, 0], SWELL = .20; // 电池剩几成时哪个舱的灯灭，从船尾往前；鼓到几成叫人拧
const TWO = [346, 268, .4], VENT = .71; // 两个舱多深一起鼓：到了第一个深度，等载人球不急（低于这么多），最晚第二个深度；载人球鼓到几成就该开门
const ARM = V(6.10, -1.52, .72), MX = x => 7 + (x + 4.22) * 12, MY = y => 39 - y * 12.4;
const RIM = OUT.map((o, k) => { const a = o * Math.PI / 180, c = L.comps[k], r = c.r + .04; return { p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, .64), n: V(Math.cos(a), Math.sin(a), .06) }; });
const hot = v => `rgb(255,${Math.round(lerp(225, 60, clamp(v)))},${Math.round(lerp(77, 40, clamp(v)))})`;

export class Rise extends Story {
  constructor() {
    super({ id: 'e4', goal: '检查主阀', set: { deep: 560, talk: false } }); G.sim.hang = false; G.sim.dens = [.55, 1]; G.sim.load = 3.4; this.creak = 4; // 四个舱都在涨，一直往下坠：不管它，八十几秒就压扁
    this.holes = null; this.say_ = 0; this.arm = 0; this.lift_ = 0; this.view_ = 0; this.out = 0; this.duo = 0; this.pops = 0; this.box = new Crate(this.root, ARM, false); this.sky = new Surface(this.root);
    this.cable = cable(this.root); this.claw = hook(this.root);
    this.present = 0; this.release = 0; this.raised = false; this.frameBox = 0;
    this.breath = false;this.gate='';this.wetTime=0;
  }
  get up() { return G.sim.up; } get day() { const u = this.up; return !u ? undefined : this.out ? 1 : .10 + .75 * (1 - clamp(u.h / u.start)) ** 1.5; } get afloat() { return this.out > 0; }
  unlit(k) { const u = this.up; return !!u && !this.out && u.bat <= LAMP[k]; }
  // ---- 漏口往哪边喷：关着门往外，开着门照旧往里 ----
  jet(f) {
    const u = this.up; if (!u || !f.keep) return null; const lv = G.sim.lv[f.k]; if (!this.out && !G.sim.shut) return null; if (this.out ? this.out > 4 : lv < .012) return []; const r = RIM[f.k], q = this.out ? 1.1 * (1 - this.out / 4) : Math.min(1.5, .95 * u.x * clamp(lv * 12)); return [{ p: r.p, n: r.n, q, len: .10, out: .30 + .06 * u.x }];
  }
  // ---- 每个舱的口子：漏着的留着，拧死的会鼓，拧松了又漏 ----
  hole(k, now) { this.holes[k] = { k, now }; }
  swell(gd) {
    const s = G.sim, u = this.up; for (const h of this.holes) {
      const f = h.now; if (h.end) continue; if (u.broken[h.k]) { h.end = 1; if (f && !f.done) { f.done = f.dead = true; } if (u.pop === h.k) this.burst(h.k); continue; }
      if (f && f.done) { if (f.keep) { h.now = null; this.shout('堵上了，气没处去！'); } else { h.now = G.add(new Keep(h.k, ALT[h.k], { q0: .07, cause: '拧松的接头' })); A.burst(); this.teach('out', () => this.shout('水往外喷了！', 'joy')); } }
      else if (!f && u.gas[h.k] > SWELL && this.duo !== 1) this.bulge([h]);
      if (u.gas[h.k] > .5 && Math.random() < gd * 5 * u.gas[h.k]) { A.crackle(); const c = COMPS[h.k], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .9, c.c[1] + Math.sin(a) * c.ri * .9, .5), 2); }
    }
    if (u.gas[CREW] > .55 && Math.random() < gd * 6) A.crackle();
  }
  bulge(H) {
    const valves=H.map(h=>h.now=G.add(new Loose(h.k,ALT[h.k],{label:NAME[h.k]+'鼓了',cause:'气顶住了玻璃',pri:40})));
    this.say_=2.2;
    if(!this.urgentAir){
      this.shout(H.length>1?'两边都鼓了！看黄弧，哪边长先拧哪边！':NAME[H[0].k]+'鼓起来了，逆时针拧松！','panic',
        ()=>!this.urgentAir && valves.every(f=>toFix(f)()));
      G.hud.flash(IW,'ask');
    }
    A.groan(1.2);
  }
  // 门压住后，船头和船尾的空气膨胀速度不同。开门会真实中止上涨，不按深度直接填表。
  turns(u) {
    const s=G.sim,pump=this.holes[PUMP];
    // 开门过久而带上来的积水更重。两只满舱会更早吃到气压，能抢救也更吃紧。
    // 两舱首次受压时带入多少水，决定气囊还剩几成空间；通风后水位变化不会把触发点推回海面。
    const pairAt=TWO[0]+this.pocket*265;
    if(!this.duo && s.shut && (u.h<TWO[1] || u.h<pairAt && u.gas[CREW]<TWO[2] &&
        (pump.end || pump.now?.keep))){
      this.duo=1;
      const [a,b]=Math.random()<.5?[ELEC,GAS]:[GAS,ELEC];
      u.slow[a]=3.30;u.slow[b]=1.57;
      A.groan(1);G.jolt(6);
    }
    if(this.duo===1 && Math.max(u.gas[ELEC],u.gas[GAS])>=.52){
      this.duo=2;u.slow[ELEC]=u.slow[GAS]=1;
      const ready=[ELEC,GAS].map(k=>this.holes[k]).filter(h=>!h.end&&!h.now);
      if(ready.length)this.bulge(ready);
    }
  }
  get tie() { return this.duo === 2 && [ELEC, GAS].every(k => { const f = this.holes[k].now; return f && f.back && !f.done; }); }
  // 载人球先撑不住：这会儿只催开门，要拧的那处先不闪
  get vent(){return !!this.up && !this.out && G.sim.shut && this.up.gas[CREW]>=VENT;}
  get urgentAir(){return this.vent || !!this.up && !this.out && G.sim.shut && G.sim.air>.80;}
  mute(f){ return (this.urgentAir || !!this.gate) && !f.done && G.held!==f; }
  tip(bit){
    if(this.urgentAir && (G.cur || bit) && !G.held)return {key:'ball',text:this.vent?'先开门，救载人球':'先开门换气',tool:Math.max(0,G.hud.tool),quietTool:true,actionOnly:true};
    return super.tip(bit);
  }
  burst(k) { const c = COMPS[k], p = V(c.c[0], c.c[1], .5); G.jolt(14); G.flash = .4; A.bang(1); A.flood(); G.fx.implode(p, c.ri * .7, 40); G.fx.shards(p, 40); this.pops++; this.say_ = 3; this.shout('玻璃崩了，舱灌满了！'); if (G.cur && G.cur.k === k) G.go('all'); }
  get leave() { return '别堵！留着排水！'; }

  // 拖缆和样本箱共用机械臂的位置，推近后锁定晃动，割口不会从焊枪下面溜走。
  along() { return this.box.o.position.clone().add(V(.08,-.41,.19)); }
  lineStep(gd){
    if(!this.cut)return;
    const m=this.claw;
    if(this.cut.done)this.release+=gd;
    if(this.release>.95){m.visible=this.cable.visible=false;return;}
    m.visible=true;m.position.copy(this.along());m.position.y+=.13-7*this.release*this.release;
    m.rotation.z=.07+this.release*4.8;
    this.cable.span(m.position,V(m.position.x+.37,-12,m.position.z+.02),1.8);
  }
  snag(){
    const u=this.up;
    this.cut=G.add(new Cut(this)); this.cut.label='割断拖缆';this.cut.steps[0].h='横着割断拖缆';
    G.tween(u,'drag',1,.95);A.buckle();G.jolt(12);
    // 拖缆比钩住船时的钢索细，沿横向钢丝一刀划开即可。
    const mid=this.cut.at0;
    this.cut.cutline([mid.clone().add(V(-.115,0,.04)),mid.clone().add(V(.115,0,.04))],.009);
    this.cut.gone=()=>{
      if(G.state!=='play')return;
      // 绷紧的钢索一松，艇身猛地蹿起。开门仍会卸掉这股劲。
      u.jet=Math.max(u.jet,.76);
      G.tween(u,'drag',0,.38);G.fx.spark(this.along(),20,3);A.clink();G.jolt(6);
    };
    this.shout('渡鸦钩住样本箱了！割断缆绳！','panic',()=>!this.urgentAir&&toFix(this.cut)());
    G.hud.flash(TO,'ask');
  }
  presentBox(){
    const f=this.grab=G.add(new Grab({label:'举起样本箱',pos:this.box.o.position.clone().add(V(0,.19,.16)),reach:()=>true,
      steps:[{k:GR,m:'pull',d:94,k2:.6,way:-Math.PI/2,h:'向上提起样本箱'}]}));
    // 箱子挂在机械臂上，只看上提距离，咬合后手指仍可以挪到空处。
    f.looks=()=>f.pos.clone().add(V(0,-.14,0));
    const pull=f.move.bind(f);
    f.move=(x,y)=>{
      const center=G.scr(f.hole());
      if(y>center.y+24 && !f.warned){G.note('往上提',f.hole(),1);f.warned=true;}
      pull(center.x, Math.min(center.y,y));
    };
    f.put=p=>{this.present=p?clamp(f.q):0;};
    f.gone=()=>{
      if(G.state!=='play')return;
      this.raised=true;this.present=1;A.clink();G.hud.buzz([18,32,22]);
    };
    this.shout('箱子举高点，让镜头拍到！','alert',()=>!this.urgentAir&&toFix(f)());
    G.hud.flash(GR,'ask');
  }
  step(gd,dt){
    const s=G.sim,u=this.up;
    if(!u){
      this.press(gd);this.rest(dt);return;
    }
    if(this.out){this.float(dt);return;}
    this.swell(gd);this.turns(u);this.rest(dt);this.lineStep(gd);
    this.frameBox=damp(this.frameBox,this.duo===2 && u.h<370?1:0,4,dt);
    const b=u.gas[CREW],turn=this.want(),valve=this.holes.find(h=>h.now?.back&&!h.now.done);
    this.gauge={v:Math.ceil(u.h),name:'离水面',unit:'米',bar:u.bat,low:u.bat<.25,rate:s.vs};
    this.progress=.42+.55*clamp(1-u.h/u.start);
    // 抛载一结束立刻交还舱门，不能让上一句物证台词盖住已经见水的载人球。
    if(!s.shut && s.lv[CREW]>.43 && !this.leaking && !this.out){
      this.leaking=true;
      this.shout('水到我胸口了，快关门！','panic',1);G.cue=1;
    }
    if(s.shut)this.leaking=false;
    const cable=this.cut && !this.cut.done, raise=this.grab && !this.raised;
    this.goal=turn===2?this.vent?'护住载人球':'开门换气':
      this.tie?'先拧更鼓的舱':valve?'拧松'+NAME[valve.k]:cable?'别让船被拖走':raise?'让镜头拍到样本':
      !s.shut?(turn===1?'该关门了':'球在放气'):
      b>.51?'看右边的球':this.raised?'冲出水面':'让水往外喷';
    this.instruction='';
    if(!valve && !cable && !raise && !this.raised && !this.urgentAir){
      if(!s.shut)this.instruction=turn===1?'关上门，让气把水挤出去':'黄弧退了就关门';
      else if(this.duo===1)this.instruction='哪边黄弧长，先拧哪边';
      else if(b>.29)this.instruction='右边黄弧一变红，就开门放气';
    }
    if(raise && u.h<=0){
      this.gauge={v:Math.round(u.bat*100),name:'剩余电量',unit:'%',bar:u.bat,low:u.bat<.25};
      this.goal=this.vent?'护住载人球':'把证据举出水面';
    }
    this.sky.step(dt,u.h-.6,sm(110,25,u.h),false);
    if(u.x>1.3 && Math.random()<gd*.5)A.groan(.5);
    this.say_-=gd;
    if(this.vent && !this.called){
      this.called=true;this.shout('我这球要胀破了！开门放气！','panic',()=>this.vent);G.cue=2;
    }
    if(!s.shut)this.called=false;
    // 夹缆、举箱、开关门都比用针更急。割完以后还能再次报电量，不共用“一生一次”的开关。
    if(u.bat<.26 && !this.cellWarned){
      this.cellWarned=true;G.hud.buzz([28,30,28]);
    }
    if(u.bat<.26 && !turn && !valve && !this.urgentAir && !s.still && G.sayT>1.8){
      const canDose=G.port && G.doses>0 && !G.cur;
      const phase=cable?'rope':raise?'box':u.bat<.12 && canDose?'shot':'low';
      this.warnings??=new Set();
      if(!this.warnings.has(phase) && (phase!=='low' || u.h>30)){
        this.warnings.add(phase);
        const hurry={
          rope:'电快没了，快割绳子！',box:'快把箱子举起来，机械臂没多少电了！',
          shot:'还剩一点电！用气压枪点橙色加号，能多撑五秒。',
          low:s.shut?'电不多了，咱们得快点上去！':'电不多了，换完气赶快关门！',
        };
        this.shout(hurry[phase],'panic',()=>!this.out && !this.urgentAir && !this.want() &&
          (cable?!this.cut.done:raise?!this.raised:!G.cur && !s.still && !this.vent && !this.tie));
      }
    }
  }
  // 先处理舱门，关好后仍留在原先那一步。短暂换气时水照样灌，不能等气补满。
  gateStep(dt){
    const s=G.sim, before=this.gate, water=s.lv[CREW];
    if(!G.e.sea){this.gate='';return;}
    this.wetTime=s.shut ? 0 : this.wetTime+dt;
    if(s.shut)this.breath=s.air>.77;
    else if(this.wetTime<=dt+.001 && s.air>.58)this.breath=true;
    if(s.air<.52 || !s.shut && (this.wetTime>1.35 || water>.45))this.breath=false;
    this.gate=s.stuck>0?'rest':s.shut?(this.breath?'air':''):this.breath?'vent':'close';
    this.instruction='';
    if(this.gate==='close')this.goal='进水了，先关门';
    if(this.gate==='air')this.goal='开门换口气';
    if(this.gate==='vent')this.goal='换口气就关门';
    if(this.gate==='rest')this.goal='老周在换气';
    if(this.gate!==before){
      // 先清掉上一件工具的闪烁。门和器械不在同一帧催。
      G.hud.asking?.button.classList.remove('ask');G.cue=0;
      if(this.gate==='close'){
        this.shout(before==='vent'?'够了！马上关门挡水！':'水往我这儿灌了！快关门！','panic',()=>this.gate==='close');
        G.cue=1;
      }else if(this.gate==='air'){
        this.shout('我得喘口气！开一下就关上。','panic',()=>this.gate==='air');G.cue=2;
      }else if(!this.gate && s.shut){
        const f=this.core,st=f.st;
        this.shout(water>.4?'关上了，水在退！':'挡住了！接着来。','alert',
          ()=>!this.gate&&!f.done&&st===f.st&&!G.held);
      }
    }
    if(this.gate==='close' && water>.50 && !this.drowning){
      this.drowning=true;G.hud.buzz([35,28,50]);
      this.shout('右边的球快淹了！关门！','panic',()=>!s.shut&&!this.up);
    }
    if(s.shut)this.drowning=false;
    if(this.gate==='close' && G.hud.sayT<=0)this.instruction='点老周的「关门」';
  }
  reveal(){
    this.gate='';this.goal='钢球出来了';this.progress=.42;this.instruction='';
    this.shout('有人往阀里塞了颗钢球！','alert');
  }
  // 主阀还没拆开，船一直往下坠。
  press(gd) {
    if (!this.core || this.core.done) return;
    const st=this.core.st, scanning=!st && this.core.x.on;
    if(!st)this.core.label=scanning?'左右扫，找橙色钢球':'先点 X 光探针';
    this.goal=!st ? scanning?'哪只被球顶住了':'查中间的黄盖' :
      st===1?'打开主阀':st===2?'让钢球缩小':'趁冷拔出钢球';
    if(scanning)this.scanT=(this.scanT||0)+gd;
    else{
      if(!st && this.scanT && G.hud.e.line.textContent===this.core.x.look.hint)G.hud.sayT=0;
      this.scanT=0;
    }
    this.instruction='';
    if(!st && G.view==='all' && G.tool!==XR && !G.hard){
      const h=G.hud,p=h.p,center=G.scr(CORE);
      const touch=!!h.grip.touch && Math.hypot(p.x-center.x,p.y-center.y)<Math.max(44,center.k*.82);
      if(touch&&!this.unarmed){
        G.say('先点下方的探针，再按黄盖。','alert','',()=>!this.core.st && G.tool!==XR);
        h.flash(XR,'ask');h.buzz(12);
      }
      this.unarmed=touch;
    }
    this.gateStep(gd);
    const k = clamp(1 - G.sim.d / this.deep); const c0 = this.core; if (!this.look_ && !c0.st && G.hud.tool === XR && G.view === 'core') { this.look_ = c0.x.told = 1; if(G.hud.sayT>0)G.hud.sayT=0; } /* 一拿起探针就说要找什么样的 */ if (!this.gate && G.sim.d < 170 && !this.near_ && G.hud.grip.t !== c0) { this.near_ = 1; this.shout('要压扁了，快拆主阀！', 'panic', toFix(c0)); } G.shake = Math.max(G.shake, 4.5 * k * k); if ((this.creak -= gd) > 0) return; this.creak = lerp(4.5, .8, k) * rnd(.8, 1.2); if (k < .2) return;
    A.groan(.5 + k); G.jolt(3 + 8 * k); if (k < .45) return; A.crackle(); if (k > .7) { A.buckle(); G.flash = Math.max(G.flash, .10); } for (let i = 0; i < 1 + k * 3; i++) { const c = COMPS[Math.floor(rnd(0, 4))], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .92, c.c[1] + Math.sin(a) * c.ri * .92, .5), 3 + Math.round(5 * k)); }
  }
  // 样本箱一直夹在机械臂的爪子里，臂往哪儿举，箱子跟到哪儿
  rest(dt) { const n = G.boat.n.arm1, o = this.box.o; G.boat.root.updateMatrixWorld(true); if (!this.grab_) { this.grab_ = n.worldToLocal(G.boat.root.localToWorld(ARM.clone())); } o.position.copy(G.boat.root.worldToLocal(n.localToWorld(this.grab_.clone()))); this.arm = damp(this.arm, this.lift_ ? 1.02 : this.present * .22, this.lift_ ? 2.4 : 9, dt); o.rotation.z = this.arm * .15; }
  // 冲出水面：猛地一窜，再落回来一上一下地漂。水从每个口子往外泻
  float(dt) {
    const t = this.out += dt, s = G.sim; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .11); this.up.gas.fill(0); this.view_ = Math.min(1, this.view_ + dt / 1.3);
    const y = -.55 - 2.3 * Math.exp(-t * .85) * Math.sin(Math.min(t * 2.1, 40)) * (t < 6 ? 1 : 0) + .10 * Math.sin(t * 1.1); this.sky.step(dt, lerp(6, y, sm(0, .45, t)), 1, this.lift_ > 0); this.tilt = .05 * Math.sin(t * 1.3) + .10 * Math.exp(-t); this.rest(dt); if (t < 2.4 && Math.random() < dt * 40) G.fx.bubbles(V(rnd(-4, 4), y + rnd(-.2, .1), 1.2), 3, 6, -1);
  }
  closing(dt) { this.float(dt); return G.wt < 3.4; }
  over_(dt) { this.rest(dt); }
  camera(Q) { const k = sm(0, 1, this.view_);
    if(this.frameBox>0){
      const t=this.frameBox,bar=G.hud.box.solid[3];
      const sx=Math.min(Q.s,G.w*.049), x=G.w*(G.hud.left ? .368 : .457);
      Q={at:Q.at,s:lerp(Q.s,sx,t),x:lerp(Q.x,x,t),y:lerp(Q.y,Math.min(Q.y,bar.t-34-2.04*sx),t)};
    }
    if(!k)return Q;
    // 先留整艇出水的空间，再顺着抬臂把样本箱和对面的镜头收进同一个景别。
    const close=sm(1.7,3.95,this.out);
    const T={at:[2.5+1.35*close,.35],x:G.w*.5,y:G.h*.47,
      s:Math.min(Q.s*(.74+.47*close),G.w/17,G.h*.155)};
    return { at: [lerp(Q.at[0], T.at[0], k), lerp(Q.at[1], T.at[1], k)], x: lerp(Q.x, T.x, k), y: lerp(Q.y, T.y, k), s: 1 / lerp(1 / Q.s, 1 / T.s, k) }; }

  want() {
    const s = G.sim, u = this.up; if (this.out) return 0; if (!u) {
      if (!this.core || this.core.done)return 0;
      if(!G.e.sea)return s.shut&&s.air>.12?2:0;
      return this.gate==='close'?1:this.gate==='air'?2:0;
    } // 拆盖前先换气，拆了盖就关着
    const b=u.gas[CREW];
    if(s.shut)return s.air>.80 || b>=VENT ? 2 : 0;
    return s.air<.45 && b<.15 && u.h>0 ? 1 : 0;
  }
  urgent(w) { const s = G.sim, u = this.up; if(this.gate)return true; return w===1 ? G.e.sea || !!u && !u.drag : s.air>.79 || this.vent; }
  words(w) { return w===1?this.up?'排水':'挡水':this.vent?'泄压':'换口气'; }
  judge() { const u = this.up; if (this.out) return false; if (u) { if (u.gas[CREW] >= 1) { const c = COMPS[CREW]; G.boat.implode(CREW); G.fx.implode(V(c.c[0], c.c[1], .3), c.ri, 60); A.crush(); G.shake = 24; return this.lose('ball', '载人球胀裂了'); } if (u.bat <= 0) return this.lose('bat', !this.cut?.done && this.cut?'没割开拖缆，电耗光了':this.grab&&!this.raised?'没能把样本举出水面':'没电了，没能浮上去');  } return super.judge(); }
  mark() { const b = this.up.bat; return { v:clamp(clamp(b/.17)-.32*this.pops), note:this.pops?`${this.pops} 个舱破了`:`还剩 ${Math.round(b*100)}% 电`, miss:this.pops?'两舱一起鼓时，哪边黄弧长就先拧哪边':b<.17?'黄弧一退就关门，上浮才快':'割缆时顺着线走' }; }

  *run() {
    const s = G.sim; s.lv[ELEC] = .20; s.lv[GAS] = .14; s.lv[MOTOR] = .24; s.lv[PUMP] = .20; yield .7;
    // 一、四个舱一起涨。X 光找出哪只阀芯推不到底，拧盖、冻缩、夹出来
    const c = this.core = G.add(new Core()); A.alarm(); yield .7; if(G.tool!==XR&&!this.unarmed){this.shout('我在右边！先点探针照黄盖。','alert',()=>!c.st&&G.tool!==XR);G.hud.flash(XR,'ask');} this.progress = .05; yield () => c.st > 0; this.progress = .12; if ((s.shut || s.air > .4) && c.st < 2) { this.shout('先开门透气，再拆阀盖。', 'alert', s.shut ? 2 : () => c.st < 2 && G.asks !== 1); if (s.shut) G.cue = 2; }
    yield () => c.st > 1; this.progress = .22; yield () => c.st > 2; this.progress = .32; yield () => c.done && !G.rv; // 看钢球的时候说，看完马上往上走
    // 二、压载铁掉下去，船猛地往上一窜。泵已经泡坏了，四个舱还各有四成水
    A.seat(); G.rise = true; A.release(); G.shake = 16; G.tween(G.m, 'iron', 1, 1.2); s.lift(); this.pocket=clamp((s.lv[ELEC]+s.lv[GAS]-.85)/.55); s.stale = .65; s.up.slow = [0, 0, 1, 1]; this.holes = [0, 1, 2, 3].map(k => ({ k, now: null })); this.held_ = 1;  // 配电舱、气舱先不鼓，留到半路
    yield .5; G.black = false; G.flash = .12; G.tween(G.m, 'lever', 0, .3); G.tween(G.m, 'open', 0, .8); this.hole(MOTOR, G.add(new Rent(MOTOR, false))); G.jolt(13); A.buckle(); A.burst();
    if(s.shut)this.shout('铁块掉了！气把水挤出去了！','alert',()=>s.shut&&!this.urgentAir);else if(!this.leaking){this.shout('铁块掉了！关门，别让水再灌进来！','panic',1);G.cue=1;} yield () => s.shut || this.up.h < 400; yield within(1.9, () => !s.shut || !!this.holes[PUMP].now); if(s.shut&&!this.holes[PUMP].now&&G.sayT>2.4)this.shout('水往外喷，船轻了！','joy');
    // 三、一路往上：泵舱先鼓，半路两个一起鼓，载人球只能开门。快到水面，广播传进来
    // 两段无线电放在第一次排水之后，门急、正在拧时不抢话。
    const u=this.up;
    yield ()=>u.h<=435 && !this.urgentAir && !G.cur && !this.tie;
    G.say('“渡鸦电台消息，救援艇沉没，无人生还。”','alert','',()=>!this.urgentAir&&!this.tie);
    yield within(2.05,()=>this.vent||this.tie);
    if(!this.urgentAir&&!this.tie&&!G.cur)this.shout('我还喘着气呢，讣告先发了。','alert',()=>!this.urgentAir&&!this.tie);
    yield ()=>u.h<355 && this.duo===2 && !G.cur && !this.holes.some(h=>h.now?.back&&!h.now.done);
    this.snag();
    yield ()=>this.cut.done;
    yield ()=>!G.cur && !this.urgentAir && (u.h<145 || u.h<188 && s.vs>12);
    this.presentBox();
    yield ()=>this.raised;
    if(u.h>36&&!this.urgentAir)this.shout('看见亮了，冲上去！','joy',()=>!this.vent);
    yield () => this.up.h <= .5; yield* this.breach();
  }
  *breach() {
    const s = G.sim; this.out = 1e-3; G.cancel(); for (const f of G.faults) if (!f.done && !f.keep) f.done = f.dead = true; if (s.shut) { G.hud.hold(false); s.set(false); } G.cue = 0; G.go('all', .7); this.gauge = { v: 0, name: '离水面', unit: '米', bar: this.up.bat, low: false }; this.progress = 1; this.goal = '浮上来了'; A.flood(); A.release(); G.shake = 18; G.flash = .3; G.m.slosh = 1;
    yield 2.0; this.lift_ = 1; A.clink(); yield 1.0; this.shout('沉了？看清楚。', 'alert'); yield 1.6; G.win();
  }

  // 鼓起来的舱：外面套一圈，从顶上起走满一圈就崩，越鼓越红越粗；两个一起鼓，看哪个先走满。四个舱的圈亮了就能点开拧，没到能拧的时候不画。载人球没东西可拧，该开门了圈上才写。漏口自己往外喷水，不画圈；伸手去点了，才亮出来说别堵
  paint(p) {
    if (!this.up){
      const f=this.core;
      if(!f||f.st)return;
      if(!f.x.on || f.x.held || this.scanT>1.12)return;
      // 只亮横排轮廓，不用故障下标。每只阀芯的真实行程仍要用探针逐个看。
      const g=p.g,{a,b}=f.x.span,compact=G.h<330;
      g.save();g.globalAlpha=.78*(1-sm(.62,1.12,this.scanT||0));g.lineWidth=2;g.strokeStyle='#a3eeff';g.fillStyle='#063645';
      for(let j=0;j<4;j++){
        const x=lerp(a.x,b.x,j/3),y=Math.max(57,lerp(a.y,b.y,j/3)-f.x.h-25);
        g.save();g.translate(x,y);if(compact)g.scale(.82,.54);
        g.beginPath();g.roundRect(-9,-12,18,24,4);g.fill();g.stroke();
        g.fillStyle='#aceaff';g.fillRect(-5,-9,10,11);g.restore();
      }
      g.restore();return;
    }
    if (this.out) return; const u = this.up, t = G.now, l = this.lamp_; this.keeps_(p, this.holes.map(h => h.end || !h.now || h.now !== G.cur && !(l && l.f === h.now && l.t > 0) ? null : h.now)); if (G.cur && G.cur.back && !G.cur.done) backMark(p, G.cur); if (G.cur && G.near > .5) return;
    for (let k = 0; k < 5; k++) { const v = u.gas[k]; if(v < (k===CREW ? .16 : this.duo===1 && k<=GAS ? .045 : SWELL))continue; const c = COMPS[k], q = G.scr(V(c.c[0], c.c[1], .5)), r = c.r * q.k * (1 + .06 * v + .022 * v * Math.sin(t * (6 + v * 10))); const col = hot(v * 1.25 - .15); p.arc(q.x, q.y, r); p.ink(2, col, .55); p.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); p.ink(4 + 4 * v, col); if (k===CREW && !G.cur) sign(p, '载人球', q.x, q.y+r*.62, hot(v*1.25-.15)); }
  }
  mini(g) {
    const u=this.up; if (!u || this.out)return;
    g.save(); g.fillStyle=u.bat<.26?'#ffab77':'#d9e3d7';g.font='700 11px sans-serif';g.textAlign='center';
    g.fillStyle='#e7f7f0';g.fillText(G.sim.shut?'门关着':'门开着',88,73);g.restore(); for (let k = 0; k < 5; k++) { const v = u.gas[k]; if(v < (k===CREW ? .16 : this.duo===1 && k<=GAS ? .045 : SWELL))continue; const c = COMPS[k]; g.beginPath(); g.arc(MX(c.c[0]), MY(c.c[1]), c.r * 12.2 - 1.5 + 3 * v + v * Math.sin(G.now * 12), 0, TAU); g.lineWidth = 2 + 3 * v; g.strokeStyle = hot(v * 1.25 - .15); g.stroke(); } }
}

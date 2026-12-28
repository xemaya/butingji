// 第一场 只剩一缸：油里有水，九只缸从底下往上灭，只剩最顶上一只
// 滑翔时把灭着的缸抽干、拧紧；点爬升，火从亮着的缸一只接一只传给隔壁修好的，隔着一只没修就断在那里
// 半山腰有一道雨帘：在雨里爬升会把水吸进去，灭掉一片，最上头只剩一点火星，几秒里救不起隔壁就全灭
import { V, damp, clamp, rnd, TAU } from './kit.js';
import { G } from './game.js';
import { P, th } from './engine.js';
import { A } from './engine-audio.js';
import { PU, IW } from './gear.js';
import { Fault } from './chain.js';
import { Wet } from './faults.js';
import { Ep, ALL } from './engine-ep.js';
import { Dispatch } from './engine-e1-takeoff.js';
import { Pines } from './engine-e1-weather.js';
import { stages } from './engine-e1-stations.js';


export const RULE={light:.52,ember:5,pass:395};
export const ROUTE={name:'离山口',goal:'pass',len:3550,
  pts:[[-120,55],[0,53],[290,66],[620,113],[832,145],[1070,131],[1480,199],[1880,181],[2380,230],[2960,264],[3260,305],[3550,RULE.pass],[3650,220],[4800,102]]};
const on = (k, d) => (k + d + 72) % 9;
const turn = (n, dir) => ({ k: IW, m: 'turn', n, dir, t: [2.6, 4.8, 9], h: dir < 0 ? '逆时针画圈' : '顺时针画圈' });
class Soak extends Fault { // 水泡松了火花塞：抽水，再拧紧
  constructor(k) { super({ k, label: `${k + 1} 号缸进水`, pos: P(k, 0, 3.5, .72), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'old', h: '向右下拉，抽水' }, turn(1.5, 1)] }); }
  get c() { return G.e.cyls[this.k]; } fx(e) { e.d += 2; } part() { return this.c.plug; } born() { this.c.wet = this.c.out = 1; G.fx.steam(this.hole(), 5, { a: .3, s1: .8 }); } gone() { this.c.wet = this.c.out = this.c.fly = 0; G.fx.spark(this.hole(), 12, 3, [2, 4, 7]); }
  on(dk) { if (this.st) return; this.c.wet = 1 - this.p * .9; this.c.fly = this.p * .5; for (let i = 0; i < dk * 40; i++) G.fx.steam(this.hole(), 1, { a: .3, s0: .08, s1: .5, life: .4, vx: rnd(-2.4, 2.4), vy: rnd(-1.6, 2.4), vz: 2 }); } left(i) { if (!i) this.c.wet = this.c.fly = 0; }
}

export class Ep1 extends Ep{
  id=1;goal='八缸熄火';fail='没翻过山口';low='山就在前头，快爬升！';
  tune={route:ROUTE,start:335,top:490,speed:9.4,climb:[-8,11.7],sink:[2.2,.22],heat:[.040,.047],cool:.087,ahead:930,lag:[1.07,1.29]};
  lit=Array(9).fill(true);dry=Array(9).fill(false);ig=Array(9).fill(0);
  glow=Array(9).fill(1);water=Array(9).fill(-1);
  n=9;ember=0;embers=0;miss=0;veil=0;crest=-1.5;live=false;
  stage='mail';gulp=0;burn=0;backCloud=0;wet=null;route=null;
  start(){super.start();this.pines=new Pines(G.rack);}
  dispose(){super.dispose();this.pines?.dispose();}
  soak(k){return G.add(new Soak(k));}
  works(k){return this.lit[k];}
  bad(k){return G.faults.find(f=>!f.done&&f.k===k);}
  arm(k){if(!this.lit[k])this.dry[k]=true;}
  get ready(){return ALL.some(k=>this.dry[k]&&[1,8].some(d=>this.lit[on(k,d)]));}
  get rain(){const s=G.sim,R=s.route.rain;return !!R&&s.x>=R[0]&&s.x<R[1];}
  get storm(){return Math.max(0,(G.hard?265:309)-this.t);}
  get instruction(){
    if(this.stop)return '点气压枪，再点冒水的缸';
    if(this.ember)return '抽干火种旁边那只缸';
    if(this.press)return this.press==='up'?'点阿岚，爬升':'点阿岚，滑翔';
    if(this.stage==='choice')return '调桨先走，或排水修齐';
    if(this.ready&&!G.sim.up)return '点爬升，让火传过去';
  }
  get reminder(){
    if(this.window)return '爬升抢高度，滑翔避雨。';
    if(this.stage==='choice')return '七缸先走能甩开雨，修齐九缸能飞得更高。';
    return this.instruction;
  }
  fire(k) { this.lit[k] = true; this.dry[k] = false; this.ig[k] = 0; const c = G.e.cyls[k], p = P(k, 0, 3, .8); c.beat = 1; G.fx.spark(p, 14, 3.4); G.fx.pop(p, 1.1, [4, 1.7, .35]); A.bang(k, 1); A.zap(); G.shake = Math.max(G.shake, 4); G.hud.buzz(14); }
  out(k) { if (!this.lit[k]) return; this.lit[k] = false; G.fx.smoke(P(k, 0, 3.2, .8), 3, .05, { s1: .9, life: 1 }); A.miss(); }
  *run(){
    if(!this.told.s1){this.tell('s1');yield* this.show(new Dispatch());}
    G.shake=14;this.stage='fall';
    for(const a of [[4,5],[3,6],[2,7],[1,8]]){a.forEach(k=>this.out(k));yield .32;}
    this.live=true;
    yield* stages(this);
  }
  tick(gd,dt){
    const s=G.sim;
    this.low=this.ready?'点爬升，火就能接过去！':'快爬升，要撞山了！';
    super.tick(gd,dt);
    if(this.stage==='pass')s.haste=5.32;
    // 推力还没起来时不快进。先给桨叶咬住空气，再跟着速度进入逆风。
    if(this.stage==='ridge')s.haste=s.thrust>.68&&s.up?damp(s.haste,5.7,3,dt):1;
    if(this.stage==='unload')this.press=s.up?'down':null;
    if(this.stage==='last')this.press=s.up?null:'up';
    if((this.stage==='pass'||this.stage==='ridge')&&!s.up)this.press='up';
    const advice=this.press==='down'?(this.stage==='unload'?'先收油':this.rain?'别吸水':'过热了'):
      this.press==='up'?(this.stage==='pass'||this.stage==='last'?'过山口':this.ready?'接火':'快拉高'):'';
    G.act={...G.act,want:!!this.press,advice};
    G.goal=this.ember?'火种剩 '+Math.ceil(this.ember)+' 秒':this.window?'穿过雨帘':this.stage==='pass'?'越过山口':this.storm<61?'雨带 '+Math.ceil(this.storm)+' 秒':this.n+' 缸亮着';
  }
  open(){return this.stage==='pass'||this.stage==='ridge';}
  urge(s){
    if(!this.live||this.ember)return null;
    if(['last','unload','seat','pass','ridge'].includes(this.stage))return null;
    if(this.window&&!this.rain)return null;
    if(this.rain&&s.up&&this.gulp>1.7)return 'down';
    if(s.up&&s.heat>.78)return 'down';
    if(!s.up&&s.heat<.59&&this.ready&&!this.window&&this.stage!=='rain')return 'up';
    return super.urge(s);
  }
  lead(L){
    if(this.stage==='choice')return null;
    if(this.ember)return this.rescue;
    return L.find(f=>!f.quiet);
  }
  // 一路爬升冲进雨里，一号缸只剩一粒火星。抽干紧挨它的二号，五秒内仍能把火接回来。
  drown(){
    this.miss++;this.ember=this.ember0=RULE.ember;this.embers++;
    this.out(2);this.out(1);this.dry[2]=true;this.n=this.lit.filter(Boolean).length;
    const f=this.rescue=new Wet(1);f.steps[0]={...f.steps[0],dir:1,oil:'old',h:'向右下拉，抽干积水'};
    if(G.cur)G.go('all',.28);
    for(const x of G.faults)if(!x.done)x.shut=true;
    G.add(f);A.alarm();G.shake=8;
    this.yell('快抽水，把火接过去！','panic',()=>this.ember>0,true);
  }
  event(){
    if(!this.live||G.over)return;
    this.burn++;this.miss++;G.shake=9;A.burst();
    const k=ALL.filter(k=>k&&this.lit[k]).reverse()[0];
    if(k!=null){this.out(k);this.dry[k]=true;}
    this.yell('发动机烧红了，快滑翔！','panic',()=>G.sim.up,true);
    if(this.burn>=3){G.failText='发动机过热，桨轴卡死了';G.lose();}
  }
  env(e){
    super.env(e);
    if(!this.live)e.hold=true;
    if(this.ember)e.power=.043;
    if(this.ice&&!this.ice.done)e.power*=.72;
    e.hot*=this.pitchFree?1.11:1;
    const s=G.sim;
    if(this.stage==='ridge'){
      s.U.speed=59+34*s.thrust;
      s.U.haste=6.8;
      // 直冲山口的逆风。七缸少两成余力，不能像修齐的飞机一样顶着下洗气流爬升。
      e.sag=1+(this.route==='seven'?10.1:7.2)*s.thrust;
    }else if(this.stage==='pass'){
      s.U.speed=26+6*s.thrust;s.U.haste=5.32;
    }else{
      s.U.speed=8.05+.63*this.n+.76*s.thrust;s.U.haste=1;
      if(this.stage==='treetops'&&this.route==='seven')e.sag=1.28;
    }
  }
  step(dt){
    const s=G.sim;
    if(this.stop||s.still||this.film)return;
    this.n=this.lit.filter(Boolean).length;
    if(!this.live)return;
    this.t+=dt;
    this.backCloud=Math.max(clamp((106-this.storm)/105)*.93,this.route==='nine'&&this.stage!=='pass'?.64:0);
    if(this.stage==='ridge'&&s.left<=600)s.haste=1;
    if(this.rain){
      if(s.up&&s.thrust>.26)this.gulp+=dt;
      if(this.window&&s.x>=s.route.rain[0]+17){
        this.wet=this.gulp>.32;this.window=false;
      }
      if(this.gulp>=5.2&&!this.embers)this.drown();
    }
    // 五秒算到活塞抽干的那一刻。不能抽完还要额外等半秒才算保住火种。
    if(this.rescue?.done){this.fire(1);this.rescue=null;this.n=this.lit.filter(Boolean).length;}
    if(this.ember){
      if(this.n>1){
        this.ember=0;for(const x of G.faults)if(!x.done)x.shut=false;
        this.yell('火接上了！','joy',()=>!this.ember,true);
      }else if((this.ember-=dt)<=0){G.failText='最后一点火灭了';this.out(0);G.lose();return;}
    }
    const fan=s.up&&s.thrust>.35&&s.heat<.94;
    for(const k of ALL){
      if(!this.dry[k])continue;
      if(fan&&[1,8].some(d=>this.lit[on(k,d)])){
        if((this.ig[k]+=dt)>RULE.light)this.fire(k);
      }else this.ig[k]=0;
    }
    this.n=this.lit.filter(Boolean).length;
    if(!this.over9&&this.n===9){
      this.over9=true;A.alive();G.shake=10;G.flash=.4;this.yell('九缸全响！','joy');
    }
    if(this.storm<61&&!this.alarm&&this.stage!=='pass'){
      this.alarm=true;A.alarm();this.yell('雨带快追上了，抓紧！','panic',()=>this.storm<61);
    }
    if(this.storm<=0&&this.stage!=='pass'){G.failText='雨带追上来，发动机全灭了';G.lose();return;}
    if(s.x>=s.len){
      if(this.stage==='pass'&&this.n>=(this.route==='nine'?9:7)&&s.up&&s.thrust>.4){
        G.progress=1;G.win();
      }else{G.failText='机头没拉起来，错过了山口';G.lose();}
    }
  }
  margin(){return .42*this.n/9+.35*clamp(G.sim.low/65)+.23*clamp(this.storm/73);}
  gradeFlight(r){
    r.text=this.n+' 缸翻过山口';
    if(this.miss&&r.rank==='S'){r.rank='A';r.note=this.burn?'别让发动机过热':'冲过雨帘后早点收油';}
    r.score=G.score=Math.round(15000*r.v+1000*this.n/9);
  }
  // ---- 画面：响着的缸窗口长亮，灭的整缸压黑，修好没点着的透一点蓝，外面盖一层火舌和水 ----
  draw3(dt) {
    this.pines.step(G);
    const F = G.flame, s = G.sim, t = G.now, x = s.x; F.show(true); this.veil = damp(this.veil, this.rain ? 1 : this.window?.49:this.backCloud, 3, dt); this.look.rain = (this.wet!=null ? .04 : .55) + 2 * this.veil; this.look.fall = Math.max(this.ice&&!this.ice.done?.39:0,.6*this.veil);
    const q = clamp((x - s.len*.54) / (s.len*.46)), z = G.state === 'win' ? -1.9 : -1.45 + 1.35 * q ** 1.4 + .45 * q * clamp((RULE.pass + 30 - s.alt) / 160, -.6, 1); this.crest = damp(this.crest, z, G.state === 'win' ? 1.3 : 2.4, dt); G.crest.step(this.crest, G.w / G.h);
    for (const k of ALL) {
      const c = G.e.cyls[k], L = this.lit[k], f = this.bad(k), dry = this.dry[k], hot = !k && this.ember > 0 ? .28 + .25 * Math.abs(Math.sin(t * 11)) : 1, g = this.glow[k] = damp(this.glow[k], L ? hot * (.74 + .26 * s.thrust)*(this.ice&&!this.ice.done?.48:1) : 0, L ? 9 : 5, dt); c.keep = .66 * g; c.dim = (1 - g) * (dry ? .35 : 1); if (!L) c.temp = Math.min(c.temp, .4);
      this.water[k] = damp(this.water[k], f && f.c !== undefined || f instanceof Wet ? .02 : -1, 6, dt); F.a[k].set(g, (1 - g) * (dry ? .3 : 1), this.water[k], c.beat || 0); if (dry && Math.random() < dt * 2.4) G.fx.spark(P(k, 0, 3.5, .8), 3, 1.4, [1.4, 3, 7]);
      const lick = d => { const j = on(k, d); if (!L || !this.dry[j]) return [0, 0]; const v = this.ig[j] / RULE.light; return [v > 0 ? .54 + .6 * v : .36 + .10 * Math.sin(t * 6 + k), v > 0 ? 0 : 1]; }, a = lick(1), b = lick(8); F.b[k].set(a[0], a[1], b[0], b[1]);
    }
    F.step(dt, G.near, 0);
  }
  draw(p) {
    const g = p.g;
    if(this.mist&&!this.mist.done&&!G.cur){
      const k=this.mist.st?0:1-this.mist.p,w=G.w,h=G.h;
      const color=g.createRadialGradient(w*.66,h*.53,0,w*.66,h*.53,w*.119);
      color.addColorStop(0,'rgba(133,102,37,'+.35*k+')');color.addColorStop(1,'rgba(98,63,14,0)');
      g.fillStyle=color;g.fillRect(w*.48,h*.08,w*.41,h*.74);
    }
    if (this.veil > .02) this.curtain(g); if (G.cur || G.view !== 'all' || !this.live || G.near > .35) return; if (this.ember > 0) this.spark(g); this.gap(g);
    if (!G.hard) for (const f of G.shown_()) { const s = G.scr(f.a()), k = [].concat(f.need())[0], m = G.hud.img[k]; g.beginPath(); g.arc(s.x, s.y, 16, 0, TAU); g.fillStyle = 'rgba(6,18,26,.62)'; g.fill(); if (m && m.complete && m.naturalWidth) g.drawImage(m, s.x - 15, s.y - 15, 30, 30); } // 圈里画上要用的工具
  }
  // 雨帘：头几滴先打在机鼻前，随后整片竖着压下来
  curtain(g) {
    const W = G.w, H = G.h, v = this.veil, t = G.now, n = G.near > .5 ? .45 : 1; g.fillStyle = `rgba(120,152,166,${.20 * v * n})`; g.fillRect(0, 0, W, H);
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 80 * v; i++) { const r = Math.sin(i * 91.7) * .5 + .5, y = ((i * .377 + t * (2.4 + r)) % 1) * (H + 120) - 60, x = (i * .61803 % 1) * W, l = 30 + 46 * r; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * .10, y - l); g.lineWidth = .8 + 1.6 * r; g.strokeStyle = `rgba(214,232,238,${(.14 + .32 * r) * v * n})`; g.stroke(); } g.restore();
  }
  // 火星：圈一圈圈少下去，就是还能撑多久
  spark(g) { const s=G.scr(P(0,0,3.1,.8)), q=G.scr(P(1,0,3.5,.72)), t=G.now, r=clamp(Math.hypot(s.x-q.x,s.y-q.y)-26,9,21)+Math.sin(t*18); g.save(); g.lineWidth = 6; g.strokeStyle = 'rgba(8,14,16,.8)'; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#ff6a40'; g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(this.ember / this.ember0)); g.stroke(); g.restore(); }
  // 跳着修的：修好了，火却被中间那只坏的隔着。在断的地方打个叉
  gap(g) {
    if (!G.sim.up) return; const c0 = G.scr(V(0, 0, 0)); for (const k of ALL) { if (!this.dry[k]) continue; for (const d of [1, 8]) { const j = on(k, d); if (!this.bad(j)) continue; let q = on(j, d), i = 0; while (!this.lit[q] && i++ < 3) q = on(q, d); if (!this.lit[q]) continue; const a = th(j), c = G.scr(V(Math.cos(a) * 4.5, Math.sin(a) * 4.5, .9)), z = 7; if (Math.hypot(c.x - c0.x, c.y - c0.y) < 9) continue; g.save(); g.lineCap = 'round'; for (const [w, col] of [[8, 'rgba(8,14,16,.9)'], [4, '#ff5a40']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(c.x - z, c.y - z); g.lineTo(c.x + z, c.y + z); g.moveTo(c.x + z, c.y - z); g.lineTo(c.x - z, c.y + z); g.stroke(); } g.restore(); } }
  }
}

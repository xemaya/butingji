// 悬崖迫降。航程里，修好外管才能停桨；开机匣时逐件保留进度。
// 压着山脊以前可随时收起工具复飞。越过山脊后，修起落架、对线、拉刹车、交药。
import { damp, clamp, sm, TAU, V, rnd } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { GR, IW } from './gear.js';
import {repair,inspect} from './engine-work.js';
import { Crack, Flood, Plug, Valve, Union } from './faults.js';
import { Wedge, Balance, Latch, Relight, ORDER, disposePart } from './engine-crank.js';
import { loadAirfield } from './engine-airfield.js';
import { Valley, FIELD } from './engine-valley.js';
import { Cut } from './engine-notice.js';
import { makeRattle, BEAT } from './engine-basket.js';
import { Ep, ALL } from './engine-ep.js';

export const RULE = {
  power: [.68, .79, .88, .96, 1], rot: .0024, loose: .082,
  sag: 1.32, wake: 2.15, lag: .30, spark: 6.4,
  wear: 64, save: 17,
};
const GATE=4170;
export const ROUTE={name:'离跑道',goal:'strip',len:GATE,
  pts:[[-200,137],[0,123],[330,156],[590,172],[710,182],[890,125],[1140,144],
    [1400,203],[1550,215],[1850,155],[2040,185],[2340,249],[2500,207],
    [2820,164],[3100,207],[3360,282],[3580,172],[3790,135],[4240,166],[4510,213],[4820,139],[8200,117]]};
// 四处拆修。火花塞、裂缝和配重在真实曲轴上；其余固定在外锥面，开盖以后才够得着。
const hub=(x,y,label,ops,opts={})=>repair(V(x,y,.80),label,ops,{view:'crank',boss:1,...opts});
const JOBS=[
  [()=>hub(-.41,-.25,'机匣里全是油','抓拖 气吸',{model:'pump',hints:['把回油管接上','抽出齿轮油']}),
    ()=>hub(.3,.041,'钢楔卡得太紧','冻',{model:'socket'}),()=>G.add(new Wedge())],
  [()=>hub(.21,-.54,'齿缝里有铁屑','抓拔 气吸',{art:'scrap',hints:['拔掉大块的','拉动活塞，吸走碎屑']}),
    ()=>G.add(new Crack(0)),()=>G.add(new Crack(2))],
  [()=>hub(-.21,.43,'轴承烧干了','气吸 气打',{model:'wheel',hints:['抽出焦油','把新油推到底']}),()=>G.add(new Balance())],
  [()=>hub(.4,.14,'点火线只剩半截','焊切 抓装',{art:'coupler'}),
    ()=>hub(-.49,.04,'启动缸没了气','气打 扳敲',{model:'pump'}),
    ()=>hub(.33,.43,'锁片弹开了','抓拖 扳拧',{model:'rail'})],
];
const fixed=f=>()=>f.done;
export class Ep4 extends Ep {
  id = 4; goal = '找出机匣里的异响'; fail = '撞上山坡了'; look = { rain: .42, warm: .30, wind: .20 };
  tune = { start: 424, top:530, speed: 20, sink: [3.2,.31], climb: [-8,13.5], view: [60,550], ahead: 660, behind: 80, heat: [.040, .048], route: ROUTE };
  overheat=0;part=0; access=false; wheels=false; diversion=0;
  task='找出机匣里的异响';
  live = false; done = 0; job = null; dead = false; want = false; re = 1; light = null; wear = 0; stops = 0; saved = 0; grace = 0; hang = 24; hangT = 0; grades = []; ajar = 0; knock = 0; inside = false; glow = Array(9).fill(1); lap = 0;
  // dead 停着机；want 已经点了爬升，机构正合回去；re 合回去几成，1 是合好点着了；inside 镜头已经进了机匣；hang 现在停机（或者接着停）还能停几秒

  get end() { return this.film instanceof Valley ? this.film : null; } // 正在落地、交药
  start(){super.start();loadAirfield();G.noCards=false;}
  get outside() { return G.faults.filter(f => !f.done && f.view === 'all' && !(f instanceof Latch)); }
  get power() { const R = RULE; return Math.max(.1, R.power[this.done] - (this.done ? 0 : R.rot * this.wear * R.wear) - R.loose * this.outside.length); }
  get wake() { return this.done > 2 ? R0() : RULE.wake + RULE.lag + .5; } // 从点爬升到真往上走，几秒
  get firing() { return Math.max(1, Math.round(9 * this.power)); }
  works(k) { return !this.film && ORDER.indexOf(k) < this.firing; }
  get ready() { return this.live && this.access && this.t>=(this.climbUntil||0) && !this.dead && this.done < 4 && !this.outside.length && !this.film && G.sim.x < G.sim.len; }
  get asks() { return this.ready || this.dead; }
  get found() { return this.told.seal ? [] : [{ who: 'partner', text: '钢楔上有渡鸦的印，缺一个角。', mood: 'alert', on: () => this.tell('seal') }]; }
  env(e) { if (!this.live) e.hold = true; if (this.dead) { e.power = 0; e.sag = RULE.sag * (this.light ? .5 : 1); if (this.light) e.power = this.light.hit / 9; return; } e.power = this.power; e.hot *= this.done ? 1 : 1.3; }

  // 左手点了键。停着机的时候：爬升是合回去点火，滑翔是接着停。最后一次点火要等它点着，键先歇着
  lever(on) {
    if(this.end){this.end.act(on);return true;}
    if(!this.dead)return false;
    if(this.light||this.want){G.hud.hold(true);return true;}
    this.want=on; if (on) { G.go('open', .5); A.creak(); if (this.job) this.job.shut = true; this.inside = false; } return true;
  }
  // 拉开机匣，桨停了
  stall() { G.gearsIn = false; this.dead = true; this.want = false; this.re = 1; this.atStop=this.done; this.stops++; this.inside = false; G.sim.set(false); G.hud.hold(false); A.pull(); A.creak(); A.dead(); G.shake = 14; G.mute = 2.4; G.fog.clear(); G.hud.sayT = 0; }
  // 点着了，机头抬起来。外头总有一处被这一下震松
  catch() { this.dead = this.want = false; this.climbUntil=this.t+2;this.hangT=0; this.re = 1; this.inside = false; if (this.job) this.job.shut = true; if (this.light) { this.light = null; } G.revive(); const s = G.sim; s.set(true); s.lag = RULE.lag; if (!G.hud.held) G.hud.hold(true); if (G.view !== 'all' || G.cur) G.go('all', .7); G.hud.sayT = 0; this.lap = this.done>3||this.stops>3 ? 0 : .88; }
  loosen(){
    // 只在真的复飞时震松，最多三次，后两次不是重复拉把手。
    const f=this.stops===1 ? new Valve(8) : this.stops===2 ? new Plug(1) : new Flood(4);
    G.add(f);
    this.yell(['','冷风倒灌，九号缸回火了！','二号又哑了！塞子松了！','下面那只缸又灌油了！'][this.stops],
      'alert',()=>!f.done);
  }
  step(gd){
    const s=G.sim,R=RULE;
    this.shuts();
    this.low=this.dead?(this.done>3?'合上机匣，点火！':'快点爬升，先把桨带起来！'):'前面是山，快爬升！';
    if(this.end?.complete){G.win();return;}
    if(this.film||this.stop||!this.live||s.still>0&&!this.dead||G.rv)return;
    this.t+=gd;this.grace=Math.max(0,this.grace-gd);
    if((this.hangT-=gd)<=0){
      this.hangT=.15;
      this.hang=s.hang({late:this.dead&&this.want?this.wake*(1-this.re):this.wake,power:Math.max(.2,this.power),sag:R.sag});
    }
    if(this.dead)this.fix(gd);
    else if(!this.done){
      this.rattle(gd);
      if(this.access&&(this.wear+=gd/R.wear)>=1){
        G.failText='一直没取出钢楔，曲轴被顶断了';A.burst();G.lose();return;
      }
      if(this.wear>.55&&!this.cried){
        this.cried=1;this.yell('再不停机，曲轴要断了！','panic',()=>!this.done&&!this.dead,true);
      }
    }
    if(this.lap>0&&(this.lap-=gd)<=0&&!this.dead)this.loosen();
    this.updateGoal();
    G.failText=this.dead?'停机太久，没能拉起来':this.fail;
    // 起落架、尾轮和刹车全好，进到诊所上空就能切入最后进场，不必把盘旋航线飞完。
    if(this.wheels&&!this.dead&&s.left<1380&&!G.cur&&!G.endT){
      this.task=G.goal=s.up?'点滑翔，对准跑道':'对准跑道';
      if(!s.up){this.land();return;}
    }
    if(s.x>=s.len&&!G.over){
      // 飞过诊所但还没放好轮子。飞一次复飞航线要用光最后的备用油。
      if(this.diversion>=2){
        G.failText='油用完了，还没来得及着陆';
        G.lose();return;
      }
      this.extend();
    }
  }
  extend(){
    const s=G.sim;
    this.diversion++;s.len+=this.diversion===1?850:1050;
    if(this.dead&&!this.want){this.yell('诊所在下面！快点火，咱们还能再绕一圈！','panic',()=>this.dead&&!this.want,true);return;}
    this.yell(this.diversion===1?'先不落，再绕一圈！':'油只够再飞一次了！','panic',()=>this.live&&!this.end,true);
  }
  updateGoal(){
    const s=G.sim;
    if(this.dead){
      G.goal=this.light?'合圈时敲亮六只缸':this.want?'点火中':this.done>3?'点爬升，重新点火':
        this.hang<=2?'先点爬升，别撞山':(this.inside?this.job?.label||'看看曲轴':'打开机匣');
    }else if(this.access&&this.done<4){
      G.goal=this.outside.length?this.outside[0].label:!this.ready||this.hang<10?'爬高再停桨':'拉开机匣，停桨检修';
    }else G.goal=this.task;
    if(!s.up&&this.press==='up'&&this.done<4&&!this.dead)G.goal='先爬过山坡';
  }
  // 曲轴每转一圈，药瓶跟着撞一下
  rattle(gd) { if ((this.knock += gd / BEAT) < 1) return; this.knock -= 1; A.clink(); A.knock?.(.5 + .5 * this.wear); G.shake = Math.max(G.shake, 4 + 5 * this.wear); G.hud.buzz(8); }
  // 停着机：机匣开合、一件接一件修
  fix(gd) {
    const j=this.job;
    if (this.light) {
      this.re=Math.max(this.re,.5);
      if (this.light.done) this.catch();
      return;
    }
    if (this.want) {
      this.re=Math.min(1,this.re+gd/RULE.wake);
      if (this.done>3) {
        if (this.re<.42) return;
        this.re=.5;
        this.light=G.add(new Relight());
        if (this.first('sparkDemo')) {
          G.hud.sayT=0;
          G.hud.call([{text:'最后六下得咱们敲。拿扳手，两圈一合就敲一下。',img:'assets/engine/relight.svg'}],()=>{
            this.tell('sparkDemo');
            if (this.light) G.hud.flash(IW,'ask');
          });
        } else if (!G.hard) G.hud.flash(IW,'ask');
        return;
      }
      if (this.re>.55 && G.view!=='all') G.go('all',.6);
      if (this.re>=1) this.catch();
      return;
    }
    this.re=Math.max(0,this.re-gd/.9);
    if (this.re<=.35 && !this.inside) {
      this.inside=true;
      G.go('crank',.55);
    }
    if(this.re>0||this.done>3)return;
    if(!j){
      this.job=JOBS[this.done][this.part]();
      return;
    }
    if(j.done){
      this.grades.push(j.qs.at(-1)||2);this.job=null;
      if(++this.part>=JOBS[this.done].length){
        this.done++;this.part=0;
        if(this.done===1)this.restoreSeal();
        if(this.done===3){
          A.slip();this.yell('点不着，线断了！','alert',()=>this.dead&&this.done===3);
        }
      }
      A.click(1);
    }
  }
  shuts() { if (this.latch) { this.latch.shut = !this.ready; if (this.latch.done) this.latch = null; } else if (this.ready) this.latch = G.add(new Latch()); if (this.job && !this.job.done) {
      this.job.shut=!(this.dead&&!this.want&&this.re<=0);
      if(this.job.node)this.job.node.visible=!this.job.shut;
    } }

  // 停着机只催一样：再不点火就来不及了。正在合回去、正在敲火花，就不催了
  urge(s) { if(this.choosing)return null; if (this.film) return null; if (!this.dead) return super.urge(s); if (this.want || this.light || G.rv) return null; return this.done > 3 || this.hang <= 2 ? 'up' : null; }
  tick(gd, dt) {
    if (this.end) { this.press = this.end.press; this.easy = 0; G.act = this.end.dial; G.sim.haste = 1; return; }
    super.tick(gd, dt);
    if (this.dead) {
      G.act.line = null;
      G.act.modeText='停机中';
      G.act.advice = this.press ? this.done > 3 ? '修好了' : '快点火' : '';
      if(this.want || this.light) G.act.busy=this.light ? '等敲击' : '点火中';
    } else if (G.sim.up && this.t < this.climbUntil) {
      // 自动复飞的两秒让玩家看清飞机抬头。普通爬升和降落照常响应。
      G.act.busy='正爬升';
      G.act.advice='';
      G.act.want=false;
    }
  }
  open(s){return false;}
  event(){
    if(this.dead||this.film||G.rv)return;
    if(++this.overheat>=4){G.failText='连续过热，活塞卡死了';G.lose();return;}
    if(this.outside.length<1)G.add(new Valve(3));
    this.yell('机油都要烧干了，滑翔降温！','panic',()=>G.sim.up&&G.sim.heat>.8,true);
  }
  get hideAid(){
    if(G.scan)return true;
    if(!this.access)return false;
    return this.ready&&G.tool===GR;
  }
  meter(){
    if(this.end)return this.end.meter();
    const s=G.sim,q=super.meter();
    if(this.diversion>=2){
      q.name='余油';q.v=Math.max(0,Math.ceil(s.left/s.speed));q.unit='秒';
      q.low=q.low||q.v<12;q.bar=clamp(s.left/1050);
    }
    return q;
  }
  // 头一回蹭到树梢，借这一颠弹起来，正停着机也顺势点着；再碰就是真撞了
  touch() {
    const s = G.sim; if (this.grace > 0) { s.alt = s.ground(s.x) + 6; s.vs = Math.max(s.vs, 4); return true; } if (this.saved) return false; this.saved = 1; this.grace = 2.6; if (this.light && !this.light.done) this.light.finish(); if (this.dead) this.catch();
    s.alt = s.ground(s.x) + RULE.save; s.vs = 9; A.burst(); A.clang(1); G.shake = 24; G.flash = .5; G.hud.buzz([60, 40, 90]); for (let i = 0; i < 22; i++) G.fx.smoke(V(rnd(-4, 4), rnd(-4.6, -3.4), rnd(.6, 1.6)), 1, .5, { a: .5, vx: rnd(-1, 1), vy: rnd(1.4, 3.6), s1: rnd(1, 2), life: rnd(.8, 1.5) }); if (!s.up) this.yell('蹭到树梢了，点爬升！', 'panic', () => this.grace > 0 && !s.up, true); return true;
  }

  // ---- 流程 ----
  *run() {
    const s=G.sim;this.t0=0;
    if(!this.told.valley4){
      this.tell('valley4');
      yield* this.show(new Cut({make:makeRattle,dur:6.2,lines:[
        [.12,'阿岚','医生，把灯举高点。我这就下来！'],[3.42,'阿岚','听，桨每转一圈就响一下。']],
        cues:[[.5,()=>A.zap()],...[1,2,3,4,5,6,7].map(i=>[i*BEAT,()=>{A.clink();A.clang(.18); }])]}));
    }
    this.live=true;
    yield fixed(inspect(V(0,-.01,1.3),{label:'机匣里有异响',hint:'用探针查机匣。',hint2:'找错开的销子。'}));
    this.task='松开机匣螺母';
    yield fixed(repair(V(.68,.48,1.28),'机匣螺母锈死','焊烤 扳松',{model:'bolt'}));
    this.task='接好油管，准备停桨';
    const feed=G.add(new Union(6)),pipe=repair(2,'进气管裂了','冻 焊焊 扳拧',{model:'pipe'});
    yield ()=>feed.done&&pipe.done;
    yield fixed(repair(7,'供油泵堵了','气吸 抓拔 气打',{model:'pump',hints:['抽掉旧油','夹出铁渣','补充新油']}));
    this.access=true;
    this.yell('能修几件算几件。低了就点火，爬高再修。','alert',()=>!this.dead&&!this.done,true);
    if (this.first('latch')) { yield () => this.stops || this.latch && !this.latch.shut && !G.cur; if (!this.stops) yield* this.hand(this.latch, GR, '选抓钳，拉开机匣，桨就停了。'); this.tell('latch'); } // 自己先拉开过的，不再教
    yield () => this.stops; if (this.first('wake')) { yield () => !this.dead || !this.want && this.hang <= 4 && !G.cur || this.hang <= 2; if (this.dead && !this.want && this.done < 4) yield* this.relearn(); }
    yield ()=>this.done>3&&!this.dead;
    this.look.rain=.14;this.look.warm=.75;
    this.task='接通着陆灯';
    this.yell('桨转起来了！跑道在哪儿？','joy');
    yield fixed(repair(4,'着陆灯断了','抓装 扳拧',{art:'light'}));
    this.task='放下起落架';
    yield fixed(repair(5,'起落架冻住了','焊烤 扳敲',{model:'rail'}));
    yield fixed(repair(1,'右轮转不动','气吸 抓拔',{art:'stone'}));
    this.task='稳住机翼';
    yield fixed(repair(7,'襟翼杆脱开','抓拖 扳拧',{model:'rail'}));
    this.task='找漏气的管子';
    const hose=inspect(V(0,.43,1.25),{kind:'leak',label:'刹车没压力',hint:'拿探针查刹车管。',hint2:'找冒泡的那根。'});
    yield fixed(hose);
    yield fixed(repair(hose.pos,'管子磨破了','焊焊 冻',{art:'hose'}));
    // 从这里选近路还是绕一圈。收油进近，爬升则沿山坡绕到另一头。
    this.task='滑翔直落，爬升绕行';
    this.choosing=!this.diversion;
    if(this.choosing)this.yell('直接落，还是再绕一圈？','alert',()=>this.choosing,true);
    const at=s.x;
    yield ()=>s.x>at+70||s.since<.04||this.diversion;
    this.choosing=false;G.hud.sayT=0;
    if(s.up||this.diversion){
      if(!this.diversion)this.extend();
      this.task='吸出三号缸里的油';
      yield fixed(repair(2,'三号缸呛油','气吸 扳敲',{model:'pump'}));
      this.task='把备用油打过去';
      yield fixed(repair(8,'主油箱见底了','扳松 气吸 气打',{model:'pump'}));
    }else{
      this.task='放下减速板';
      yield fixed(repair(3,'减速板发烫','冻 扳敲',{model:'panel'}));
      this.task='化开进气口的冰';
      yield fixed(repair(0,'化油器结冰','焊烤 气吸',{model:'pipe'}));
    }
    this.task='给刹车打压';
    yield fixed(repair(6,'刹车漏油','扳拧 气打',{model:'pump'}));
    this.task='锁好尾轮';
    yield fixed(repair(5,'尾轮锁销断了','抓装 焊焊',{model:'bolt'}));
    this.task='对准跑道';
    this.wheels=true;
    yield ()=>false;
  }
  // 头一回停着机往下掉：停住时间教一下，点了就放行。手上正拧着的不打断
  *relearn() { this.tell('wake'); if (G.cur) return; G.hud.sayT = 0; G.hud.lesson({ text: '快贴山了，点「爬升」合回去点火。', target: true, done: () => false }); yield () => this.want || !this.dead || !G.hud.les; G.hud.les = null; }
  land() {
    G.cancel();G.words=[];G.hud.sayT=0;
    for(const f of this.outside)f.shut=true;
    this.rough=this.overheat;
    this.film=new Valley({laps:this.diversion});
  }

  margin() { const f = this.film; return clamp(.36 * clamp(1 - (this.stops - 2) / 4) + .36 * clamp(1 - ((f?.off ?? 60) - 4) / 50) + .28 * clamp(G.sim.low / 34) - .16 * this.saved - .12 * (f ? f.laps + f.bounced : 0) - .14 * (this.rough || 0)); }
  gradeFlight(r) { const f = this.film, cap = this.rough > 1 ? 'C' : this.rough ? 'B' : f.laps || f.bounced || this.saved ? 'A' : '', O = 'SABC'; if (cap && O.indexOf(r.rank) < O.indexOf(cap)) r.rank = cap; r.text = `停机 ${this.stops} 次，落点偏 ${f.off} 米${this.rough ? `，过热 ${this.rough} 次` : ''}`; r.score = G.score = Math.round(15000 * r.v + 1000 * clamp(1 - f.off / 40)); }

  // ---- 画面 ----
  map() { const s = G.sim, U = s.U; return { restart: this.dead && !this.light ? { at: this.want ? 0 : this.hang, t: this.want ? this.wake * (1 - this.re) : this.wake, climb: (U.climb[0] + (U.climb[1] - U.climb[0]) * Math.sqrt(this.power)) * .8 } : null }; }
  draw3(dt) {

    // 机匣开合全跟着 re 走，随时能反着来
    const e = G.e, r = this.re, o = Math.max(this.dead ? 1 - sm(.45, .8, r) : 0, this.ajar), on = clamp((r - .8) / .2); e.open = damp(e.open, o, 16, dt); e.gearOut = damp(e.gearOut, this.dead ? 1 - sm(0, .5, r) : 0, 14, dt); for (const b of e.bolts) { const k = this.dead ? on : this.ajar ? 0 : 1; b.visible = k > .01; b.position.z = b.userData.z + .42 * (1 - k); }
    const F = G.flame, t = G.now; F.show(true); for (const k of ALL) { const c = e.cyls[k], L = this.dead ? !!this.light?.live.has(k) : this.works(k), g = this.glow[k] = damp(this.glow[k], L ? 1 : 0, L ? 9 : 5, dt); c.keep = .6 * g; c.dim = .8 * (1 - g); F.a[k].set(g * .85, .8 * (1 - g), -1, c.beat || 0); F.b[k].set(0, 0, 0, 0); } F.step(dt, G.near, 0);
  }
  draw(p) {
    if (this.film) return; const g = p.g; if (this.live && !G.over && !G.rv && !G.hud.calling) { if (this.dead && !this.light && !this.want && this.done < 4 && this.re < .5) this.clock(g); else if (this.latch && !this.latch.shut && !G.cur && G.view === 'all' && !this.press) this.handle(g); }
  }
  // 检修把手：四个角的框，旁边写现在拉开能停几秒
  handle(g) {
    const s = G.scr(this.latch.hole()), n = this.hang, ok = n >= 4, r = (G.h < 330 ? 17 : 21) + Math.sin(G.now * 4), c = ok ? '#9df06a' : '#ff9a72'; for (const [w, q] of [[6, 'rgba(8,16,14,.85)'], [2.8, c]]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(s.x + a * r, s.y + b * r * .45); g.lineTo(s.x + a * r, s.y + b * r); g.lineTo(s.x + a * r * .45, s.y + b * r); } g.stroke(); }
    this.tag(g, s.x + r + 52, s.y, n < 1 ? G.sim.up ? '正在爬高' : '先点爬升' : `能停 ${n >= 24 ? '20 多' : n} 秒`, c);
  }
  // 停着机：还能停几秒，写在左手那个键上头
  clock(g) { const b = G.hud.box.solid[5], n = Math.max(0, this.hang), hot = n <= 3; if (!b || G.hud.pals && G.hud.sayT > 0 && !G.hud.left) return; this.tag(g, Math.max(b.l + 50, (b.l + b.r) / 2), b.t - 16, `还能停 ${n >= 24 ? '20 多' : n} 秒`, hot ? '#ff8f6a' : '#ffd98a'); }
  tag(g, x, y, text, c) { g.save(); g.font = '800 14px "Noto Sans SC","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 18; g.fillStyle = 'rgba(8,18,20,.90)'; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 5); g.fill(); g.fillStyle = c; g.fillText(text, x, y + .5); g.restore(); }

  restoreSeal() { if (this.oldRing) { G.parts.ring = this.oldRing; G.parts.ring.visible = false; this.oldRing = null; } disposePart(this.wedge); this.wedge = null; }
  dispose() { super.dispose(); this.restoreSeal(); }
}
const R0 = () => .42 * RULE.wake + RULE.spark; // 最后一次点火：合回一半，再敲六下

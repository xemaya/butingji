// 01-4 停机送药。能修多久取决于实际高度。每次只丢掉还没收尾的那件活。
import { V, TAU, clamp } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { Ep, make } from './engine-ep.js';
import { Core, Crack } from './faults.js';
import { GR, TO, IW, XR } from './gear.js';
import { Wedge, Balance, OpenGear, Relight, disposePart } from './engine-crank.js';
import { loadAirfield } from './engine-airfield.js';
import { Valley } from './engine-valley.js';

const clear=()=>!G.faults.length && !G.cur && !G.rv;
const amber='#ffd070',mint='#74ebc2';
function plaque(g,x,y,text,c){
  g.save();g.font='bold 14px "PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';
  const w=g.measureText(text).width+20;
  g.fillStyle='rgba(7,20,24,.91)';g.beginPath();g.roundRect(x-w/2,y-13,w,26,4);g.fill();
  g.fillStyle=c;g.fillText(text,x,y);g.restore();
}
export class Ep4 extends Ep {
  id=4;goal='飞到村口';fail='飞机没能越过山脊';warn=230;
  good=[230,140];
  tune={start:520,top:560,low:0,heat:[.024,.028],flip:[10,15],drain:[.87,1.05],brink:0,dead:[26,29]};
  look={rain:.42,warm:.30,wind:.20};
  found=[{who:'partner',text:'看，钢楔上的鸦印缺个角！留着。',mood:'alert'}];
  completed=0;grades=[];stops=0;lostWork=0;returning=false;phaseTime=0;
  start(){
    super.start();
    loadAirfield();
    G.hush=true;G.sim.breed=false;
    this.set('approach','堵住裂缝',.01);
    this.sinking='太低了，先稳住高度！';
  }
  set(phase,goal,percent) {
    this.phase=phase;this.phaseTime=0;G.goal=goal;G.progress=Math.max(G.progress||0,percent);
    this.instruction='';
  }
  works(k){
    if(this.pulse)return this.pulse.live.has(k);
    if(this.film)return false;
    const c=G.e.cyls[k];return !c.out && c.stuck==null;
  }
  get repairSeconds(){
    // 终修需要 0.76 秒合齿，加六个点火节拍和切换工具的时间。
    // 提前收工时，给合盖、重新着火和脱离下沉留出高度。
    const hard=G.hard, drop=hard?29:26;
    const spark=.76*drop+(1.25+5*(hard?.68:.8)+3)*(hard?7:5);
    const reserve=this.completed===3 ? spark+16 : (hard?64:54);
    return Math.max(0,Math.floor((G.alt-reserve)/drop));
  }
  get reminder(){
    if(this.film) {
      return ({
        lights:'跑道断电了，等两侧的应急灯亮起。',
        approach:'等跑道上的白线亮绿灯，再点「着陆」。错过就复飞。',
        miss:'等飞机重新对准跑道。白线变绿再点「着陆」。',
        taxi:'滑到分拣台，就能把药交出去了。',
        parcel:this.film.given?'村医已经收到药了。':'选机械抓钳，把药箱拖进带有十字标记的诊所窗口。避开渡鸦扣押口。',
        proof:'钢楔和停航令上的鸦印缺了同一个角。'
      })[this.film.phase];
    }
    if(this.phase==='probe')return '选 X 光探针，按住扫过前盖，发现裂纹就停住。';
    if(G.rv)return '记住钢楔上缺角的鸦印。等看清缺口，再点「点火爬升」。';
    if(this.phase==='reseat')return '齿轮正在归位。等发动机重新点火。';
    if(this.phase==='inside')return this.instruction || (this.repairSeconds<=3?
      '点「点火爬升」保住高度。已完成的维修会保留。':
      '先看剩余秒数。点「点火爬升」能拉高飞机。没做完的这一步下次重做。');
    if(this.phase==='rise'&&this.liftSide!=null)return '看哪边热，点头像给它降温，趁机爬高。';
    if(this.phase==='pull')return '抓钳往外拖齿轮。飞得越高，停机后能修得越久。';
    if(this.phase==='spark')return '换冲击扳手。等圈合拢敲一下，敲中六次就能起飞。';
    if(this.phase==='settled')return '曲轴稳了，找跑道！';
    return '';
  }
  meter(){
    if(this.film)return this.film.meter();
    const height=G.alt;
    return {v:height,bar:height/G.sim.U.top,low:!this.stop&&height<this.warn,drop:!this.stop&&(!G.gearsIn||G.sim.lag>0)};
  }
  // 开盖等候和回推爬升有不同代价。救援针只让劣化暂停，抽出齿轮没有额外升力。
  env(e){
    const s=G.sim;
    if(this.stop&&!G.cur){e.base=0;e.dead=false;e.d=0;s.bank=0;return;}
    if(this.film){e.dead=false;e.base=0;e.d=0;s.T=[.35,.35];s.bank=0;return;}
    if(!G.gearsIn) {
      if(this.stop){e.dead=false;e.d=0;e.base=0;s.bank=0;return;}
      s.U.dead=this.phase==='reseat'?[10,13]:[26,29];
      s.bank=0;
      return;
    }
    if(this.phase==='spark'){
      e.base=-(G.hard?7:5);s.bank=0;return;
    }
    if(this.phase==='rise'){
      // 已点着的缸一边做功一边爬升。拖着不堵漏，升力会逐渐被油损吃光。
      const fault=G.open_()[0];
      e.base=fault ? 19+26*clamp(fault.p||0)-Math.max(0,this.phaseTime-4)*6 : 26;
    }else if(this.phase==='pull') {
      e.wait=false;
      e.base=this.phaseTime<10?(this.boost?82:44):-Math.min(26,3+(this.phaseTime-10)*.72);
    }else if(this.phase==='settled'){
      e.base=14;
    }else{
      e.base=(this.phase==='probe'?-3:1)-Math.min(22,Math.max(0,this.phaseTime-12)*.56);
    }
  }
  step(dt) {
    const s=G.sim;
    this.t+=dt;
    if(s.still<=0 || !G.gearsIn)this.phaseTime+=dt;
    if(this.film){this.film.step(dt);return;}
    if(this.phase==='rise' && this.liftSide!=null){
      const side=this.liftSide;
      this.boost=s.side===side;
      G.act={v:s.T[side],line:.8,want:!this.boost,even:false,advice:this.boost?'':side?'右边太热':'左边太热'};
    }
    if(this.phase==='pull' && this.gear){
      const ready=G.alt>=485;
      this.gear.label=ready?'抽齿轮停机':'再高点，能多修几秒';
      G.goal=ready?'停机检修':'正在爬升';
      if(this.phaseTime>15)G.goal='快抽齿轮';
      this.instruction='';
    }
    if(this.phase==='inside' && this.repairSeconds<=3 && !this.urgent && G.hud.one && !this.stop && !this.returning && this.completed<4){
      this.urgent=true;G.warned=1;A.alarm();G.hud.buzz([20,50,30]);G.yell('高度不够了！点「点火爬升」','panic');
    }
    if(this.phase==='spark'&&this.pulse){
      G.goal='点火 '+this.pulse.hit+'/6';
      G.progress=.62+.19*this.pulse.hit/6;
    }
    if(this.phase==='rise'&&G.alt>=375)G.warned=0;
    if(this.phase==='inside' && this.urgent && this.completed<4)G.goal='快点火爬升';
    const count=this.completed;
    if(this.phase==='inside'&&!this.urgent)G.goal='已修 '+count+'/4';
  }
  draw(p){
    if(this.film){this.film.draw(p.g);return;}
    if(this.phase!=='inside'||this.completed===4||!G.hud.one||G.hud.calling||G.rv||this.returning)return;
    const b=G.hud.box.solid[5],g=p.g;
    const secs=this.repairSeconds;
    if(G.hud.pals&&G.hud.sayT>0&&!G.hud.left)return;
    plaque(g,Math.max(b.l+52,(b.l+b.r)/2),b.t-18,this.urgent?'立即点火爬升':this.stop?'等你点火':'可再修 '+secs+' 秒',secs<=3?'#ff8365':amber);
  }
  mini(g) {
    const W=G.hud.o.mini[0],C=W/2,P=this.pulse;
    g.save();g.translate(C,C);g.beginPath();g.arc(0,0,C,0,TAU);g.fillStyle='#091917ec';g.fill();
    if(P){
      for(let k=0;k<9;k++){
        const a=k*TAU/9,x=Math.sin(a)*(C-10),y=-Math.cos(a)*(C-10);
        const lit=P.live.has(k), next=P.key===k&&!P.done;
        g.beginPath();g.arc(x,y,next?8:6.8,0,TAU);g.fillStyle=lit?mint:next?amber:'#34454b';g.fill();
        g.fillStyle=lit||next?'#1d2927':'#eadfc5';g.textAlign='center';g.textBaseline='middle';g.font='bold 11px sans-serif';g.fillText(k+1,x,y+.3);
      }
    }else{
      for(let k=0;k<4;k++){
        g.beginPath();g.arc(0,0,C-8,k*TAU/4+.06,(k+1)*TAU/4-.06);g.lineWidth=5;
        g.strokeStyle=k<this.completed?mint:k===this.completed?amber:'#37484b';g.stroke();
      }
    }
    g.fillStyle='#fff3d3';g.textAlign='center';g.textBaseline='middle';g.font='bold 15px sans-serif';
    g.fillText(P?P.hit+'/6':this.completed+'/4',0,0);g.restore();
  }
  *initial() {
    const h=G.hud,s=G.sim;
    if(!this.told.postWing){
      h.call([{who:'partner',text:'看见村子了！药还在机腹。',mood:'calm'},
        {who:'partner',text:'抖成这样，飞机落不下去！',mood:'alert'}],()=>this.tell('postWing'));
    }
    yield 1;
    const seam=make('Seam',[2]);
    this.yell('先把喷火的缝焊上！','alert',()=>!seam.done);
    if(this.first('parcelWeld')){this.tell('parcelWeld');yield .75;yield* this.hand(seam,TO,'顺着裂缝焊，别漏了两头。');}
    yield clear;
    G.progress=.07;
    if(!G.hard && !s.flips && !this.told.postWind) {
      this.tell('postWind');
      s.T[s.lee]=.88;
      const side=s.lee;
      // 一次按键就放行。降温和下一处抢修同步，不等玩家再切回原档。
      yield* this.key(side?'右侧发烫，点「冷却右侧」':'左侧发烫，点「冷却左侧」',side);
      yield ()=>s.side===side||!h.les;
      h.les=null;
      yield .45;
    }
    const fire=make('Fire',[s.lee?3:7]);
    this.yell('火窜到隔壁了！','alert',()=>!fire.done);
    yield clear;yield .7;
    this.set('probe',G.hard?'查曲轴':'探针查曲轴',.13);G.strike();G.mile=4;
    G.add(new Core(0));
    this.mate('还有抖动，拿探针横扫前盖。','alert',()=>!!G.scan);
    if(!G.hard)h.flash(XR,'ask');
    yield clear;
    G.yell('曲轴裂了，得把齿轮抽出来！','panic');
    G.mini=g=>this.mini(g);
    G.mile=6;
  }
  *open() {
    G.failText='曲轴裂口越来越大，飞机失去动力';
    this.set('pull','抽齿轮停机',.2+.1*this.completed);
    G.go('open',.72);yield .5;
    yield* G.lid(true);yield .28;
    this.gear=G.add(new OpenGear());
    this.mate('齿轮一拔就往下掉。看准高度！','alert',()=>!this.gear.done);
    yield ()=>this.gear.done;
    this.stops++;this.urgent=false;this.returning=false;
    G.sim.bank=0;G.warned=0;G.hud.sayT=0;
    this.warn=1;this.sinking='要撞山了，快点火爬升！';
    G.failText='停机太久，没能拉起机头';
    this.set('inside','打开曲轴箱',.21+.1*this.completed);
    yield .7;G.go('crank',.62);yield .5;
    this.allowReturn();
  }
  allowReturn(){
    G.hud.once('点火爬升',()=>{
      if(G.rv||G.hud.calling){this.allowReturn();return;}
      this.returning=true;
      // 从用户主动按键起立即收回工具。放弃的这一步不计分。
      G.cancel();G.hud.sayT=0;
    });
  }
  abandon(f){
    G.cancel();
    f.gone?.();
    if(f.bm){
      G.beads=G.beads.filter(m=>m!==f.bm);
      G.bin(f.bm);f.bm=null;
    }
    G.faults=G.faults.filter(q=>q!==f);
    if(f.touched || f.p>0 || f.i>0)this.lostWork++;
  }
  *work(){
    while(!this.returning && this.completed<4){
      const i=this.completed;
      const f=G.add(i===0?new Wedge():i===3?new Balance():new Crack(i===1?0:2));
      f.label=['拔出钢楔','焊左侧裂缝','焊右侧裂缝','拧紧平衡块'][i];
      this.task=f;G.progress=.22+i*.1;
      if(i===0)this.mate('抓钳夹住钢楔，往外拔。','alert',()=>!f.done);
      else if(this.stops===2 && i===1)this.mate('先焊左边。来不及就点火，焊好的算数。','alert',()=>this.repairSeconds>3&&!f.done);
      yield ()=>f.done||this.returning;
      if(!f.done){this.abandon(f);break;}
      this.grades.push(f.qs.at(-1)||2);
      this.completed++;
      G.progress=.22+this.completed*.1;
      yield ()=>this.returning||clear();
      if(i===0){
        this.restoreSeal();
        if(!this.returning){
          this.instruction='点「点火爬升」，让曲轴翻面';
          G.yell('背面还有裂缝！点火让它转过来。','alert');
          if(this.first('returnGear')){this.tell('returnGear');this.stop=true;}
        }
        yield ()=>this.returning;
        this.stop=false;
        break;
      }
      if(this.completed<4&&!this.returning)yield .25;
    }
    this.task=null;
    G.hud.once();
  }
  *climb(){
    const e=G.e;
    this.warn=108;this.sinking='快把机头拉起来！';
    this.set('reseat','正在点火',.22+.10*this.completed);
    G.cancel();G.shy=true;G.go('open',.55);G.tween(e,'gearOut',0,1.12);A.creak();
    yield 1.15;G.revive();yield* G.lid(false);G.go('all',.74);yield .62;
    G.shy=false;this.returning=false;G.hud.sayT=0;
    this.boost=false;this.set('rise','拉起机头',.23+.10*this.completed);
    G.failText='漏损没止住，没能重新爬高';
    // 第一次接头被震松。再爬升时只需分配风量，不必反复制造同样的坏处。
    if(this.stops===1){
      const f=make('Union',[6]);
      this.yell('我拉机头，你拧紧漏油的接头！','alert',()=>!f.done);
      yield clear;
    }
    if(G.alt<450){
      const side=this.liftSide=G.sim.lee;
      G.sim.T[side]=Math.max(G.sim.T[side],.89);
      this.instruction=side?'点「冷却右侧」帮我爬高':'点「冷却左侧」帮我爬高';
      this.yell('给发烫的那边降温，我再往上爬！','alert',()=>G.sim.side!==side&&this.liftSide!=null);
      yield ()=>G.sim.side===side || G.alt>=450;
      this.boost=G.sim.side===side;
      this.liftSide=null;G.act=null;
    }
    A.alive();
  }
  *restart(){
    this.set('spark','重新点火',.62);
    const s=G.sim;
    G.hud.once();G.hud.sayT=0;G.shy=true;
    G.go('open',.62);G.tween(G.e,'gearOut',.40,.75);yield .76;
    this.pulse=G.add(new Relight());
    G.gearsIn=true;s.T=[.30,.30];s.bank=0;G.warned=0;this.warn=65;
    G.failText='错过了点火节拍，飞机失去高度';
    this.sinking='圈缩到一起再敲！';
    this.instruction='看外圈缩到内圈，敲一下';
    if(!G.hard)G.hud.flash(IW,'ask');
    yield clear;
    this.misses=this.pulse.missed;this.pulse=null;
    G.revive();G.yell('六缸响了！找跑道！','joy');this.look.rain=.09;this.look.warm=.85;
    this.set('settled','飞向跑道',.83);yield* G.lid(false);G.go('all',1.25);yield 1.95;
    G.mini=null;
  }
  *run(){
    yield* this.initial();
    while(this.completed<4){
      yield* this.open();
      yield* this.work();
      if(this.completed<4)yield* this.climb();
    }
    yield* this.restart();
    this.warn=1;this.busy=true;G.cancel();G.words=[];G.hud.sayT=0;
    this.film=new Valley();
    yield ()=>this.film.complete;
    G.win();
  }
  gradeFlight(result){
    // 只计四件不能反复刷的内件。复飞、补救和中途推回都允许，结算告诉玩家代价。
    const extra=Math.max(0,this.stops-3);
    const landing=this.film.laps+this.film.mistakes;
    const quality=this.grades.reduce((n,q)=>n+q,0)/16;
    const control=clamp(1-.19*this.misses-.27*this.lostWork-.24*extra);
    const height=clamp(G.low/(G.hard?175:210));
    const touchdown=clamp(1-Math.abs(this.film.touchdown-.78)*2-.55*landing);
    const v=.40*quality+.24*control+.16*height+.20*touchdown;
    const clean=!landing && !extra && !this.lostWork && this.misses<=1;
    result.rank=v>=.90&&clean?'S':v>=.76?'A':v>=.58?'B':'C';
    result.v=v;
    result.score=G.score=Math.round(v*14800+clamp((126-G.time)/36)*1200);
    const advice=this.film.mistakes?'认准诊所的十字灯':this.film.laps?'机轮压线时点着陆':
      this.misses>1?'等圈合拢再落锤':this.lostWork?'开工前先看剩余秒数':extra?'试试三次停机内修完':
      height<.73?'低于 230 米先爬高':'焊缝贴着线走';
    result.text='停机 '+this.stops+' 次';
    result.note=result.rank==='S'?'':'\n'+advice;
  }
  restoreSeal(){
    if(this.oldRing){G.parts.ring=this.oldRing;G.parts.ring.visible=false;}
    disposePart(this.wedge);this.wedge=null;
  }
  dispose(){this.film?.dispose();this.restoreSeal();}
}

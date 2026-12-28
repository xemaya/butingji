// 雪原紧急空投 · 发动机结冰。火焰吹到哪里，在碰工具前就能看到。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V, sm } from '../kit.js';
import { BURST } from './sim.js';
import { Flight, cap, grip, add, wall, peak } from './rule.js';
import { marks } from '../chain.js';
import { Lock, Burn, Gate, Seal, Pump, Duct } from './faults.js';
import { repair, inspect } from './work.js';
import { Icicle, Cracked, Diverter, Shatter, Balance, oilPoint, gasket, fracture, dial } from './e1-thaw.js';
import { Weather } from './e1-weather.js';

export const LINE=.55,FROST=.50,STUCK=.30;
const length=88;
const glow='#8fdcff',hot='#ffbd75',safe='#99f1cf';
export class Ice extends Flight{
  constructor(g,s){
    super(g,s);
    s.v=s.low=62;s.heat=.438;s.km=s.total=length;
    Object.assign(this,{name:'飞过',stage:0,steps:0,events:[],ice:.91,crack:0,crust:false,
      blue:LINE,opening:0,burn:0,leaking:false,repaired:false,dripT:0,patience:21,
      oilSide:Math.random()<.5,choices:{},route:null,errs:0,
      road:[wall(length-10.75,1.19,46),wall(length-24.4,1.69,54),wall(length-36.8,1.57,50),peak(length-42.74,32)]});
    this.weather=new Weather(this);
  }
  log(k){const s=this.s;this.events.push([k,+s.elapsed.toFixed(1),+(s.total-s.km).toFixed(2),+s.v.toFixed(1),+s.heat.toFixed(2)]);}
  get frozen(){return this.G.faults.filter(f=>f.icy&&!f.done&&f.id!=='crust');}
  get job(){const a=this.frozen,c=this.G.cur;return a.includes(c)?c:a.reduce((x,f)=>!x||f.ice>x.ice?f:x,null);}
  get lit(){return this.jet&&!this.jet.done;}
  roast(f){return !!(f===this.valve&&!this.oilSide&&this.lit);}
  phase(f){return f.ice<=STUCK?'open':this.roast(f)||this.s.heat>LINE&&this.inlet?.done?'melt':'cold';}
  readings(s){
    // 支线长短不同。报已飞过的距离，最后一次引热报真正的风门行程和冰裂进度。
    if(this.crust){
      if(this.shell?.st)return {measure:'还要敲',main:Math.max(0,4-(this.shell.hit||0)),unit:'下'};
      if(this.shell&&!this.shell.st&&this.crack>=1)return {measure:'结霜',main:Math.round(this.shell.p*100),unit:'%'};
      if(this.opening<.999)return {measure:'风门',main:Math.round(100*this.opening),unit:'%'};
      return {measure:'裂纹',main:Math.floor(100*this.crack),unit:'%'};
    }
    return {measure:'飞过',main:Math.floor(s.total-s.km),unit:'公里'};
  }
  heating(d){return d+(this.lit?.008:0)+(this.leaking&&!this.repaired?.003:0);}
  damage(){
    const d=super.damage();
    for(const f of this.G.faults){
      if(f.dead||f.done)continue;
      const k=1-.51*cap((f.st+f.p)/f.steps.length);
      d.lift+=(f.drag||0)*k;d.band+=(f.warmth||0)*k;
    }
    if(this.leaking&&!this.repaired)d.lift+=.17;
    return {lift:Math.min(1.08,d.lift),band:Math.min(.215,d.band)};
  }
  climb(){
    const c=super.climb();
    if(this.crust)c.ice=this.s.ease?-.18:-.58;
    return c;
  }
  age(dt){
    super.age(dt);
    this.overdue=Math.min(2.23,this.overdue);
  }
  scrape(o){
    this.hit(11,'scrape');this.errs++;A.squall();A.burst();this.hanger=true;
    G.yell('蹭到底了！翼下的吊架松了！','panic');
  }
  spin(){
    const s=this.s;
    if(this.dash)return 1.14;
    return Math.max(.16,(s.ease?.55:.972)-.16*s.lift-(this.crust?.18:.12*this.ice));
  }
  block(f){
    if(f===this.balance&&f.beat&&f.fast)return '先减速，黄叶过圈再敲';
    if(f.id==='crust'&&!f.st){
      if(this.crack<1)return '先加速，等裂纹连上';
      if(!this.s.ease||this.s.rpm>.76)return '减速再喷，霜才挂得住';
    }
    if(f.icy&&f.id!=='lip'&&f.ice>STUCK&&!f.s.fire)return this.phase(f)==='melt'?'冰在化，等它松开':'先加速，让热风过来';
    if(f.chill&&!f.st&&this.s.heat>FROST)return '先减速，霜才挂得住';
    return '';
  }
  deny(f){
    const no=super.deny(f);
    if(no&&f.icy&&this.noteT>.8)this.G.body.guest.shards(this.G.fx,f.hole(),5,1.1);
    return no;
  }
  melt(f,dt){
    const s=this.s,h=s.heat,was=f.ice;
    if(this.roast(f)){
      f.ice-=dt*(.223+Math.max(0,h-LINE)*.84);
      if(f.prep&&!f.force&&this.G.held!==f&&f.ice<=STUCK){
        f.heat=Math.min(.84,f.heat+.40*dt);f.p=f.heat;
      }
    }else if(h>LINE&&this.inlet.done)f.ice-=dt*(.147+1.18*(h-LINE));
    else if(h<FROST&&(!f.st||f.id!=='lip'))f.ice+=dt*.041;
    if(this.G.held===f&&f.s.fire)f.ice-=dt*.46;
    f.ice=cap(f.ice);
    if(was>STUCK&&f.ice<=STUCK){
      this.G.note('冰松了',f.hole(),3);A.clink();this.G.hud.buzz([14,30,14]);this.G.body.guest.shards(this.G.fx,f.hole(),14,1.7);
    }else if(was<=STUCK&&f.ice>STUCK){this.G.note('又冻上了',f.hole(),0);A.creak();}
  }
  step(dt){
    super.step(dt);
    const s=this.s,g=this.G;
    if(this.dash){this.escape=(this.escape||0)+dt;return;}
    // 轴承本来可以随时喷凉。它与当前故障贴得太近时，等这件事做完再开放加喷。
    if(this.rest&&!g.cur&&!this.rest.done){
      const a=g.scr(this.rest.hole());
      if(g.faults.some(f=>{
        if(f.done||f.dead||f.blind)return false;
        const p=g.scr(f.mid?f.mid():f.a());return Math.hypot(a.x-p.x,a.y-p.y)<61;
      })){this.rest=null;this.restT=.32;}
    }
    if(this.lit&&this.oilSide&&!this.leaking){
      this.burn=cap(this.burn+dt*(s.ease?.074:.174)*(1-this.jet.p));
      if(this.burn>.58&&!this.fireAlarm){
        this.fireAlarm=true;A.squall();g.hud.buzz([28,38,22]);
        g.yell('火烧上油管了！先灭火！','panic',()=>this.lit&&!this.leaking);
      }
      if(this.burn>=1){
        this.leaking=true;this.errs++;this.hit(10,'fault');this.log('油管烧穿');
        A.burst();g.fx.fire(oilPoint,14,1.52);
        g.yell('烧穿了！先压住火，再封住油管！','panic',()=>!this.patch?.st);
      }
    }else if(!this.lit&&(!this.leaking||this.repaired))this.burn=Math.max(0,this.burn-dt*1.4);
    if(this.crust){
      const before=this.crack;
      if(this.crack<1){
        const k=this.opening;
        const energy=k*(s.heat>LINE?.31+.43*(s.heat-LINE):s.heat>FROST?.097:0);
        this.crack=cap(this.crack+dt*(energy-(s.heat<FROST?.016:0)));
      }
      this.ice=1-.48*this.crack;
      if(this.crack>before&&Math.floor(this.crack*7)!==Math.floor(before*7)){
        A.creak();g.body.guest.shards(g.fx,V(-4.38,1.94-3.86*this.crack,1.57),8,1.52);
      }
      if(before<1&&this.crack>=1){
        A.clink();A.thunder();this.shake=.59;g.hud.buzz([20,28,45]);
        if(this.shell)g.yell(s.ease?'裂开了，喷凉裂口！':'减速，再喷凉裂口！','joy',()=>!this.shell?.st&&(s.ease||s.rpm>.7));
      }
    }else this.ice=cap(this.ice+dt*(s.heat>LINE&&this.inlet?.done?-.092:s.heat<FROST?.029:0),.06,.93);
    for(const f of g.faults){
      if(f.done)continue;
      if(f.icy&&f.id!=='crust')this.melt(f,dt);
      if(f.chill&&!f.st&&s.heat>FROST)f.p=Math.max(0,f.p-dt*.81);
      if(f.id==='crust'&&!f.st&&this.block(f))f.p=Math.max(0,f.p-dt*.48);
    }
  }
  icy(f,name,ice=1){
    f.icy=1;f.ice=ice;f.plain=f.label;
    Object.defineProperty(f,'label',{get(){return this.ice>STUCK?name:this.plain;},set(v){this.plain=v;}});
    const hint=f.hint.bind(f);
    f.hint=()=>{const h=hint();return h&&this.block(f)?[h[0],this.phase(f)==='melt'?'冰正在化':'点加速，让温度过蓝线']:h;};
    return add(f);
  }
  labels(){
    if(this.G.focus&&!this.G.focus.done)return null;
    if(this.lip&&!this.lip.done&&!this.inlet.done)return [[this.inlet,'拧紧热风管'],[this.lip,'敲松冰柱']];
    if(this.lit&&this.valve&&!this.valve.done)return [[this.valve,this.oilSide?'开阀送热风':'借火化冰'],[this.jet,this.oilSide?'灭火保油管':'先灭火']];
    return null;
  }
  over(p,g){
    const f=g.cur;if(!f||f.done||g.leave)return;
    const a=g.scr(f.a()),q=f===this.shell?this.crack:f.icy?cap((1-f.ice)/(1-STUCK)):1;
    if(q<1&&!f.s.fire&&f.id!=='lip')p.gauge(a.x,a.y,marks.R(a,f),q,this.phase(f)==='melt'?glow:'#68b8ef');
  }
  words(){
    if(this.crust){
      if(this.crack>=1){
        if(this.airSeal&&!this.airSeal.done)return ['先封住热风管',hot];
        return [this.shell?.st?'敲碎冰壳！':this.s.ease?'喷凉裂口':'减速，再喷凉',safe];
      }
      if(!this.opening)return ['热风吹偏了',glow];
      return [this.s.heat>LINE?'裂纹 '+Math.floor(this.crack*100)+'%':'加速，让热风过来',hot];
    }
    if(this.lit){
      if(this.leaking)return ['油管烧穿了！','#ff826e'];
      if(this.oilSide)return ['火冲油管 '+Math.ceil(this.burn*100)+'%',hot];
      return [this.valve.done?'阀门开了，灭火':'火在烤冰',hot];
    }
    if(this.action===this.balance&&this.balance?.beat)return [this.balance.fast?'先让风扇慢下来':'黄叶过圈就敲',hot];
    if(this.action?.id==='dial')return ['空速表卡在零',hot];
    if(this.action?.chill&&!this.action.st)return [this.s.heat>FROST?'先减速降温':'可以喷凉了',glow];
    if(this.lip&&!this.lip.done&&!this.inlet.done)return ['热风管在漏',hot];
    if(this.wall||this.next&&this.s.km-this.next.at<1.5)return super.words();
    if(this.job)return [this.job.ice<=STUCK?'冰松了':this.phase(this.job)==='melt'?'热风在化冰':'加速过蓝线',glow];
    if(this.valve&&!this.valve.done&&this.valve.warm)return ['趁热拧阀门',hot];
    if(this.stage===1&&!this.jet)return [this.oilSide?'火往油管偏':'火往冰层偏',hot];
    return super.words();
  }
  deed(s){
    if(this.leaking)return [false,'火冲油管时，先灭火。'];
    if(!this.oilSide&&this.choices.fire==='out')return [false,'火朝冰层偏时，先用它化冰。'];
    if(s.surges)return [false,'发动机咚咚响就收油。'];
    if(this.errs||s.low<54)return [false,'进风墙以前，先把高度拉起来。'];
    if(this.balance?.misses>1)return [false,'风扇慢下来，黄叶过圈再敲。'];
    return [true,''];
  }
  get reminder(){
    if(this.crust)return '引热风，过蓝线。看见裂纹，再减速喷凉、敲冰。';
    if(this.lit)return this.oilSide?'火冲着油管，先用液氮枪。':'火在烤冰，趁热开阀。';
    return '加速能爬高、化冰。靠近红线就减速。';
  }
  watch(g){
    if(!g.scene&&!this.lit)return null;
    if(g.scene&&g.sceneT<3)return null;
    if(g.scene){
      const k=sm(3,5.52,g.sceneT);
      return g.fit({l:0,r:g.w,t:0,b:g.h*.925},V(-1.18+1.55*k,.009,.34),5.95,2.92,V(-1.23+1.19*k,.16,1));
    }
    if(this.valve?.done)return null;
    return g.fit({l:g.w*.105,r:g.w*.91,t:g.hud.box.solid[1].b+6,b:g.hud.box.solid[3].t-2},V(2.73,.21,1.19),3.68,1.46,V(-.12,.09,1));
  }
  winShot(g){
    const t=g.finishTime,k=sm(.14,3.5,t);
    return g.fit({l:0,r:g.w,t:g.h*.01,b:g.h*.97},V(-1.82+.91*k,.12,.19),5.5,2.95+.71*k,V(-1.86+1.13*k,.22-.31*k,1));
  }
  show(g,dt,G){
    const scene=G.scene&&!G.over;
    if(G.state==='win'&&dt>0)this.s.spool(dt);
    g.ice(this.crust?1.40-.45*this.crack:scene?1.16:this.dash?0:this.ice,this.crust?this.crack:0,G.faults,this);
    this.weather.frame(g,dt);
    if(G.over||!dt)return;
    if(this.s.heat>LINE&&(this.dripT-=dt)<=0){
      this.dripT=.07;
      if(this.ice>.04)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.5,2);
      for(const f of this.frozen)g.drips(G.fx,f.hole(),.16,2);
    }
  }
}
function *wait(r,f){
  r.action=f;yield ()=>f.done;r.steps+=f.steps.length;r.log(f.label);
  yield ()=>!G.cur&&!G.leave&&!grip.touch;
  r.action=null;
}
function *fix(r,pos,label,ops,model,hints,opts={}){
  const f=repair(pos,label,ops,{model,hints,drag:.17,warmth:.023,...opts});
  yield* wait(r,f);return f;
}
function *checkHanger(r){
  if(!r.hanger)return;
  r.hanger=false;
  yield* fix(r,V(.79,1.27,1.32),'吊架松了','抓拖 扳拧','rail',['拉回吊架','锁紧螺栓']);
}
function *first(r,s){
  r.stage=1;
  r.inlet=add(new Lock(),'热风管漏了');
  r.lip=add(new Icicle());
  yield 0;
  G.yell('先拧紧气管，热风才吹得到冰。','alert',()=>!r.inlet.done&&!r.lip.done);
  yield ()=>r.inlet.p>.06||r.lip.p>.06||r.lip.st;
  const gas=r.inlet.p>.06;r.choices.first=gas?'pipe':'ice';
  yield* wait(r,gas?r.inlet:r.lip);yield* wait(r,gas?r.lip:r.inlet);
  G.yell('飞着呢，空速表怎么还是零？','alert',()=>!G.cur);
  yield* fix(r,V(-2.74,.17,1.92),'空速管挂冰','焊烤 气吸','nozzle',['烤化管口的冰','抽出冰水'],{id:'dial',buildBase:dial,finish:0xd94620});
  yield* wait(r,add(new Duct()));
  yield* fix(r,V(.46,.88,1.43),'引风杆卡住','扳松 抓拖','rail',['松开卡箍','把推杆拉回槽里']);
}
function *fire(r,s){
  r.stage=2;
  r.valve=r.icy(new Gate(),'热风阀冻住了');
  r.jet=add(new Burn());G.go(.46);A.squall();
  G.yell(r.oilSide?'火冲着油管，先灭火！':'火在烤冰！先把阀拧开。','alert',()=>!r.jet.done&&!r.valve.done);
  yield ()=>r.jet.p>.035||r.jet.done||r.valve.st||r.valve.touched;
  const first=r.jet.p>.035||r.jet.done;
  r.choices.fire=first?'out':'keep';
  yield* wait(r,first?r.jet:r.valve);
  yield* wait(r,first?r.valve:r.jet);G.go(.43);
  if(r.leaking){
    r.patch=repair(oilPoint,'油管烧穿了','冻 焊切 焊焊',{model:'pipe',buildBase:fracture,
      hints:['压住火苗','切掉焦边','沿缝焊回去'],drag:.32});
    yield* wait(r,r.patch);
    yield* fix(r,oilPoint,'气封裂了','抓拔 抓装 扳拧','nozzle',['取下裂环','把新环送进去','拧紧气封'],{buildBase:gasket});
    r.repaired=true;
  }
  if(first||r.oilSide){
    G.yell('阀后还有硬冰，得咱们自己清。','alert',()=>!G.cur);
    yield* fix(r,V(2.408,.92,1.26),'冰堵住阀后','扳敲 气吸','wheel',['敲碎冰块','吸干碎冰']);
  }else G.yell('化透了！省得再敲。','joy');
  yield* wait(r,add(new Pump()));
  const bearing=add(new Seal());bearing.chill=true;
  yield* wait(r,bearing);
  yield* fix(r,V(2.464,-.327,1.47),'泄压口冻死','焊烤 扳松','nozzle',['把冰烤化','趁热拧开']);
  yield* fix(r,V(1.92,.01,1.40),'冷却液冒泡','气吸 扳拧','pump',['吸出气泡','关紧排气口'],{buildBase:gasket});
  yield* checkHanger(r);
}
function *fan(r){
  r.stage=3;
  r.cloud=repair(V(-3.02,.59,2.014),'白雾挡住了','气吸',{model:'pump',hints:['拉开把手，吸掉雾']});
  G.yell('雾里有碎东西在响，先把雾吸走！','alert',()=>!r.cloud.done);
  yield* wait(r,r.cloud);
  r.rotor=add(new Cracked(Math.floor(Math.random()*5)));
  yield* wait(r,r.rotor);
  r.balance=add(new Balance(r.rotor.inner));
  G.yell('新叶轮有点偏。装好配重再敲！','alert',()=>!r.balance.st);
  yield* wait(r,r.balance);
  G.go(.46);
  yield* fix(r,V(-1.64,-.522,1.72),'叶轮护圈弯了','焊烤 扳敲','wheel',['烤热弯头','敲回原位']);
  yield* fix(r,V(-2.536,.444,1.924),'护板震松了','抓拖 扳拧','rail',['拉平护板','压紧卡扣']);
}
function *refreeze(r){
  r.stage=4;
  G.yell('又结上了！接头没封好。','alert',()=>!G.cur);
  yield* fix(r,V(-1.31,1.22,1.18),'热气管漏了','焊切 抓拔','pipe',['切断开裂的箍','夹走旧箍'],{art:'hose'});
  const inspectAt=V(1.254,.823,1.635);
  const wire=inspect(inspectAt,{kind:'bypass',label:'找接错的热风线',hint:'扫过五个线头。',hint2:'找那根弯回去的线。'});
  G.yell('刚化的冰又结上了，热风跑哪去了？','alert',()=>!wire.done);
  yield* wait(r,wire);
  yield* fix(r,wire.pos,'热风线接反了','焊切 抓拖 焊焊','cable',['割开接反的线头','把线拖回插座','焊住两个接头'],{art:'coupler'});
  const nut=r.icy(new Gate(),'接口冻住了',.92);nut.name='拧紧新接口';nut.steps[0].or=null;
  nut.steps[0].h='先把接口烤热';nut.steps[1].dir=1;nut.steps[1].h='趁热顺时针拧紧';
  yield* wait(r,nut);
  yield* wait(r,add(new Duct(true)));
  yield* fix(r,V(1.71,.728,1.201),'油封挤歪了','扳松 抓拖 扳拧','bolt',['松开外圈','把油封拖回','拧紧外圈'],{buildBase:gasket});
  yield* fix(r,V(.09,-.49,1.66),'排水管有冰','焊烤 气吸 气打','pipe',['烤开冻口','抽出污水','注进防冻液'],{art:'hose'});
  yield* checkHanger(r);
}
function *tailwind(r){
  r.stage=5;
  yield* fix(r,V(2.62,.281,1.267),'喷口叶片歪了','冻 扳敲','nozzle',['喷凉，别烫手','敲直叶片']);
  yield* fix(r,V(-.966,.72,1.44),'热风阀拉线断了','抓拖 焊焊','cable',['夹住拉线，对正','焊牢断头'],{art:'coupler'});
  yield* fix(r,V(-2.84,-.846,1.90),'外圈卡冰渣','气吸 扳松 抓拔','rail',['吸出冰渣','拧松外圈','夹掉断片'],{art:'scrap'});
  yield* fix(r,V(.733,-.72,1.722),'风门回不了位','气吸 气打 扳敲','pump',['吸掉脏油','注入新油','敲开卡住的风门']);
  yield* checkHanger(r);
}
function *finale(r,s){
  r.stage=6;r.crust=true;r.ice=1;r.crack=0;A.squall();G.hud.buzz([21,41,22]);
  r.redirect=add(new Diverter(r));G.yell('进气口封死了！把热风引到冰上！','panic',()=>!r.redirect.done);
  yield* wait(r,r.redirect);
  r.airSeal=repair(V(-2.81,.692,2.05),'热风管还漏气','气打 扳拧',{model:'pipe',hints:['打进封胶','扣紧热风管'],buildBase:fracture});
  yield* wait(r,r.airSeal);
  r.shell=add(new Shatter());
  if(r.crack===1)G.yell('裂开了！把裂口冻脆！','joy',()=>!r.shell.st);
  yield* wait(r,r.shell);
  r.crust=false;r.ice=0;r.road=[];r.overdue=0;r.dash=true;r.boost=4.2;r.escape=0;
  A.burst();A.rise();G.hud.buzz([30,20,60]);
  r.weather.breakRim();
  G.go(.51);G.win();
}
export function* thaw(){
  const r=G.rule,s=G.sim;
  yield* first(r,s);
  yield* fire(r,s);
  yield* fan(r);
  yield* refreeze(r);
  yield* tailwind(r);
  yield* finale(r,s);
}
export { BURST, grip };

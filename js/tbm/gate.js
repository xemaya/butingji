// 搜救失联工友。先敲给里面听，再顺着三声回答辨方向。听音杆扶正后可换个位置复核。
import { V, clamp, sm } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L, rail } from './layout.js';
import { IW, GR, XR } from './tools.js';
import { Hidden, Oil, Seam, Gate, Head, Plate, Clay } from './faults.js';
import { put, crew, lu, tick, Rule } from './beats.js';
import { strip, tag, W, H } from './dial.js';
import { repair, inspect } from './work.js';
import { Shelter } from './e3-shelter.js';

const bay=(x=0,y=0,z=.66)=>G.body.props.bay.localToWorld(V(x,y,z));
const MOUTH=33.5,DOOR=35;
class Rap extends Fault{
  constructor(){
    super({label:'敲三下问路',load:.4,pos:V(...L.Rap),top:.76,steps:[{k:IW,m:'tap',n:3,h:'连敲三下，等他们回话'}]});
    this.quiet=1;
  }
  on(){A.rap(1);G.hud.buzz(24);G.fx.smoke(this.hole(),1,.1,{life:.5,s1:.4,a:.3});}
  gone(){if(this.done&&!this.quit)G.law.asked();}
  leave(){this.quit=this.done=this.dead=true;}
}
class Echo extends Hidden{
  constructor(){
    super({low:true,inside:'knock',label:'哪块灰在跳',load:.4,top:.78,
      hint:'拿探针扫过隔板。',hint2:'对准灰跳得最高的那块，别松手。',beat:v=>A.rap(.12+v*.8),steps:[]});
  }
  gone(){super.gone();if(this.done&&!this.quit)G.law.heard();}
  leave(){this.quit=this.done=this.dead=true;this.x.shut=1;G.body.section.clear();}
}
const drag={k:GR,m:'pull',d:86,way:Math.PI,h:'第三下，往左拉'},spin={k:IW,m:'turn',n:1.15,dir:-1,h:'第三下，逆时针拧'};
class Latch extends Fault{
  constructor(i){
    const name=['上栓','中栓','下栓'][i];
    super({i,steps:[i===1?spin:drag],pos:G.body.props.latch(i),name,label:name+'卡着',load:1,park:true});
  }
  get barred(){return !G.sim.halted?'先停推':G.law.open?null:'等第三下';}
  part(){return G.body.props.bars[this.i];}
  put(p){G.body.props.slide(this.i,p);}
  move(x,y){
    if(!this.barred){super.move(x,y);return;}
    if(!(this.no2>G.now)){
      this.no2=G.now+1;G.note(this.barred,this.hole(),1);A.slip();G.hud.buzz([14,40,14]);
    }
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    const open=G.law.open,o=this.part(),e=o.material.emissive;
    this.label=this.name+(open?this.i===1?'松了，拧！':'松了，拉！':'卡着');
    if(open)e.setRGB(.05,.62+.3*Math.sin(G.now*14),.25);
    else e.setRGB(.5+.2*Math.sin(G.now*5),.07,.01);
    if(!this.jaw)o.position.copy(o.userData.at).y+=.029*G.law.pulse*Math.sin(G.now*48);
  }
  gone(){
    const o=this.part();o.material.emissive.setRGB(0,0,0);o.visible=false;
    if(this.done){G.fx.spark(this.hole(),16,3,[3,5,4]);A.clang(1);}
  }
}

export class Law extends Rule{
  constructor(game,s){
    super(game,s);s.goal=36;s.span=s.hard?236:295;s.limit=11.5;
    this.A=[4,1.4];this.S=[8,3];
    this.crewLamps=true;this.stage='noise';this.asks=0;this.pulse=0;this.echoT=null;this.echoN=0;
    this.drift=Math.random();this.confidence=0;this.latch=-1;this.open=false;this.history=[];
    this.scene3=new Shelter(game);
  }
  mark(name){this.history.push({name,at:+this.t.toFixed(2),pos:+this.s.pos.toFixed(2)});}
  get seek(){return G.scan?.panelCheck?'探针扫过刀座，找断销。':'拿探针扫隔板，找跳起来的灰。';}
  get found(){return G.scan?.panelCheck?'对准折断的销子，别松手。':'对准一直在抖的板，别松手。';}
  get left(){return Math.max(0,Math.ceil(DOOR-this.s.pos-.001));}
  get measure(){return '离舱门';}
  get sure(){return this.confidence===1;}
  get touch(){return this.s.pos>=MOUTH-.01;}
  get gap(){return G.hud.calling||this.atDoor?0:Math.min(9,Math.max(0,MOUTH-this.s.pos));}
  get canAsk(){
    if(this.asks===0)return this.stage==='noise'&&this.quietEnough;
    return !this.sure&&this.rod?.done&&this.stage==='listen'&&this.s.pos>=22;
  }
  get listening(){return this.echoT!=null||!!this.rap||!!this.echo;}
  scene(dt){
    if(!dt){G.body.props.dist=0;return;}
    this.pulse=clamp(this.pulse-dt*2.4);this.knockT=(this.knockT??.53)-dt;
    if(this.knockT<=0){
      this.echoN=this.echoN%3+1;this.knockT=this.echoN===3?2.1:.46;
      A.rap([1,.7,.39][this.echoN-1]);this.pulse=1;G.hud.buzz(34-this.echoN*6);
      G.fx.smoke(bay(.36,.4,.7),5,.18,{life:.49,s1:.34,a:.46});
    }
  }
  onFrame(){this.scene3.frame(this,G.now);}
  shot(){
    if(G.hud.calling)return G.fit({l:G.w*.15,r:G.w*.87,t:G.h*.035,b:G.h*.89},V(5.37,.17,.11),3.42,2.02,V(.66,.11,1));
    if(this.done)return this.winShot();
    if(this.atDoor)return G.fit({l:G.w*.18,r:G.w*.82,t:G.hud.box.solid[1].b-14,b:G.hud.box.solid[3].t+17},bay(0,[.26,.01,-.26,-.18][this.latch]||0,.58),2.5,1.54,V(.54,.075,1));
    const d=Math.max(12.15,19.1*G.h/G.w),k=sm(30.5,MOUTH,this.s.pos);
    return {at:V(.1+2.02*k,-.05,.13),n:V(.7-.2*k,.14,1),d:d*(1-k*.055),x:G.w*(.56-k*.06),y:G.h*.447};
  }
  winShot(){
    const k=sm(.12,3.8,G.now-this.openedAt);
    return G.fit({l:G.w*.12,r:G.w*.88,t:G.h*.04,b:G.h*(G.state==='win'?.94:.84)},
      bay(-.18+.19*k,.07+.09*k,.67),2.25,1.67-.44*k,V(.63-.22*k,.1-.09*k,1));
  }
  drop(){
    for(const k of ['rap','echo'])if(this[k]){
      if(!this[k].done)this[k].leave();
      if(G.cur===this[k]){G.hud.cancel();G.host.home();}
      this[k]=null;
    }
    if(this.echoT!=null||G.tool===XR)G.go(.32);
    this.echoT=null;
  }
  turned(stop){
    if(!stop&&this.listening){
      const partial=this.echo||this.echoT!=null||this.rap?.hit;
      this.drop();
      if(partial)G.yell('刀盘太响，停稳了再敲！','alert');
    }else if(!stop||this.canAsk||this.touch)G.mute();
  }
  asked(){this.quietReply=!!this.fan?.done;this.rap=null;this.echoT=0;this.echoN=0;G.mute();this.mark('敲三下');}
  heard(){
    this.echo=null;this.asks++;
    this.confidence=this.asks>1?1:(this.quietReply ? .91 : .5);
    this.mark(this.sure?'方向确认':this.confidence>.5?'静听':'带噪声听');
    A.clink();G.score+=300;
    G.yell(this.sure?'两边都听准了，直奔舱门！':this.confidence>.5?'听得清！他们就在前头。':'声音岔了。靠近点，咱能再问。',this.sure?'joy':'calm');
  }
  puff(){
    this.pulse=1;A.rap([1,.73,.51][this.echoN-1]);G.hud.buzz(39-this.echoN*6);
    const near=this.echo?.inner??this.source;
    for(let i=0;i<4;i++){
      const [x,y,z]=rail(true,i),k=i===near?1:.33;
      G.fx.smoke(V(x,y-.1,z+.25),k>.5?5:1,.18*k+.04,{vy:.72*k,life:.6,s1:.3+.4*k,a:.5*k+.1});
    }
  }
  answer(dt){
    if(this.echoT==null&&!this.echo)return;
    if(this.echoT!=null){
      this.echoT+=dt;
      if(this.echoN<3&&this.echoT>=.22+this.echoN*.41){this.echoN++;this.puff();}
      if(this.echoT>=1.08){this.echoT=null;this.echo=put(this.reply);this.reply=null;this.again=1.54;}
    }else if((this.again-=dt)<=0){
      this.echoN=this.echoN%3+1;this.puff();this.again=this.echoN===3?1.45:.41;
    }
  }
  count(dt,calm){
    const f=this.bolt;
    if(!f||f.done||!calm){this.open=false;this.ct=-.16;this.n3=0;return;}
    // 先把工具咬到位才数拍。错过窗口可以带着已经拧过的角度再来，不需要反复退回全景。
    if(G.cur!==f||G.hud.grip.t!==f){this.open=false;this.ct=-.16;this.n3=0;return;}
    const old=this.ct,beat=.49,win=this.s.hard?1.12:1.64;
    this.ct+=dt;
    for(let i=0;i<3;i++)if(old<i*beat&&this.ct>=i*beat){
      A.rap(i===2?1:.66);this.pulse=1;G.hud.buzz(i===2?[45]:16);
    }
    this.n3=this.ct<0?0:Math.min(3,Math.floor(this.ct/beat)+1);
    this.open=this.ct>=2*beat&&this.ct<2*beat+win;
    if(this.ct>2*beat+win+.15)this.ct=-.08;
  }
  step(dt){
    const s=this.s,push=!s.halted&&s.gear>.05,calm=s.halted&&s.gear<.01;
    this.pulse=clamp(this.pulse-dt*2.42);
    if(this.done)return;
    const m=this.stage;
    s.feed=m==='noise'?.88:m==='listen'?.9:1;
    if(m==='noise'){
      if(this.oil&&!this.oil.done&&(this.squeal=(this.squeal||0)-dt)<0){this.squeal=1.6;A.slip();}
      if(this.pump&&!this.pump.done&&(this.thump=(this.thump||0)-dt)<0){this.thump=1.08;A.clang(.45);}
      if(calm&&!this.quietEnough)this.once('noisy','泵和轴承太响了，先修好！');
    }
    if(calm&&this.canAsk&&!this.listening&&!G.cur&&G.faults.filter(f=>!f.done).length<2){
      this.rap=put(new Rap());this.reply=new Echo();this.source=this.reply.inner;
    }
    this.answer(dt);
    if(this.latch>=0)this.count(dt,calm);
    if(this.touch&&m==='wall'&&!this.met){
      this.met=true;this.missed=this.drift>this.confidence;
      if(this.missed){s.crack('wall');this.mark('撞偏');}
      else G.yell('舱壁鼓起来了！停推，往回抽！','alert');
    }
    if(m==='along'&&s.pos>=DOOR-.009&&!this.close){
      this.close=true;if(this.hose)this.hose.park=true;
      if(push)G.yell('到门口了！停推！','alert');
    }
    const contact=m==='wall'&&this.met||this.atDoor||this.close;
    if(contact&&push){
      s.ram=1;s.press(dt,s.hard?2.8:3.8,'wall');
      if((this.fast=(this.fast||0)-dt)<=0){this.fast=.32;A.rap(.94);this.pulse=1;G.hud.buzz(24);}
    }else{s.ram=clamp(s.ram-2.7*dt);s.ease(dt);}
    if(this.retreat&&!this.retreat.done){
      // 抽回油缸才后退。中断手势只保留已经抽回的行程，绝不替玩家补上前进距离。
      const f=this.retreat;s.pos=Math.min(s.pos,MOUTH-.79*(f.st<1?0:f.st===1?f.p:1));
    }
    if(m==='listen'&&s.pos>=22&&this.canAsk&&!s.halted&&!G.cur)
      this.once('closer','听音杆扶正了。要停下再问一次吗？','calm');
  }
  cracked(why,n){if(n<3)G.yell(this.missed&&this.retreat&&!this.retreat.done?'撞偏了！停推，退回来！':'舱壁裂了！快停推！','panic');}
  balked(f){if(f instanceof Gate)this.once('mud','先停推，泥才抽得动。');}
  deeds(){return [[!this.s.shocks,'别顶裂舱壁']];}
  get objective(){
    const s=this.s;
    if(this.done)return '接两人出舱';
    if((this.met&&this.stage==='wall'||this.close||this.atDoor)&&!s.halted)return '停推，别顶舱壁';
    if(this.stage==='along')return this.close?'接稳抽水管':s.halted?'推进，靠近舱门':'接抽水管，留神门口';
    if(this.latch>=0&&this.latch<3)return this.open?(this.latch===1?'一起拧！':'一起拉！'):'第三下一起使劲';
    if(this.echoT!=null)return '听他们回三下';
    if(this.echo)return '找跳得最高的灰';
    if(this.rap)return '敲三下问方向';
    if(this.stage==='noise'&&this.quietEnough&&!this.asks)return s.halted?'听工友回话':'停推，敲三下问路';
    if(this.canAsk&&!s.halted)return '可停推再问一次';
    if(this.stage==='wall'&&!this.met&&s.pos>32.5)return '快到舱壁了';
    return this.job||'找两个工友';
  }
  get instruction(){
    if(G.cur&&!G.cur.barred||this.done||this.echo)return;
    if(!this.s.halted&&G.faults.some(f=>!f.done&&f.park))return '点停推，稳住刀盘';
    if(this.rap)return this.asks?'回敲三下，核对方向':'拿扳手敲三下';
    if(this.echoT!=null)return '听，他们在回应！';
    if(this.canAsk&&!this.asks)return '点停推，敲三下问路';
    if(!G.faults.some(f=>!f.done)&&this.s.halted)return '点推进，向舱门走';
  }
  mini(g){
    const s=this.s;
    if(this.done){tag(g,G.now-this.openedAt>2.36?'两个人！':'门开了',W/2,H/2,17,'#7dffb0');return;}
    const turn=this.latch>=0&&this.latch<3;
    if(turn||this.echoT!=null){
      const n=turn?this.n3:this.echoN;
      for(let i=0;i<3;i++){
        const on=n>i,x=27+i*32;
        g.beginPath();g.arc(x,21,on?13:10,0,7);g.fillStyle=on?i===2&&this.open?'#7dffb0':'#ffd36b':'#33484a';g.fill();
        tag(g,'一二三'[i],x,22,14,on?'#13200f':'#cbdad3','#fff0');
      }
      tag(g,turn?(this.open?'使劲！':G.hud.grip.t===this.bolt?'等第三下':'先咬住门栓'):'他们在敲',W/2,47,14,this.open?'#7dffb0':'#e9e2c8');return;
    }
    if(this.stage==='noise'&&!this.asks){
      const colors=[this.oil?.done,this.pump?.done,this.seam?.done,this.tube?.done,this.fan?.done];
      colors.forEach((off,i)=>{
        const h=off?3:9+Math.sin(i+G.now*10)*6;
        g.fillStyle=off?'#76cab2':'#ffb34c';g.fillRect(15+i*19,20-h,12,2*h);
      });
      tag(g,colors[4]?'静下来了':this.quietEnough?'能听见了':'机器太响',59,47,14,'#ffe9cb');return;
    }
    const X=strip(g,s,{behind:4.2,span:Math.max(11,DOOR-s.pos+9)});
    g.fillStyle='#523d27';g.fillRect(0,7,W,28);g.fillStyle='#192e30';g.fillRect(0,13,X(s.pos),17);
    const x=X(DOOR),w=this.sure?8:this.confidence>.5?15:28;
    g.globalAlpha=.8;g.fillStyle=s.ram?'#ff6036':'#ffd26a';g.fillRect(x-w/2,8,w,25);g.globalAlpha=1;X.head(13,30);
    if(this.pulse>.05){
      g.strokeStyle='rgba(255,240,190,'+this.pulse+')';g.lineWidth=2;
      g.beginPath();g.arc(x,21,(1-this.pulse)*23+7,2.4,3.9);g.stroke();
    }
    tag(g,s.ram?'舱壁受压':this.missed?'机头偏了':this.atDoor?'门就在这':this.met?'贴近舱壁':this.sure?'方向已确认':this.confidence>.5?'听得清':'方向还不准',59,46,14,s.ram?'#ffb086':'#ffe9cb');
  }
  over(g,w,h){
    if(this.s.ram>.05){
      g.save();g.strokeStyle='rgba(255,96,54,'+.6*this.s.ram+')';g.lineWidth=7;g.beginPath();
      g.moveTo(w-4,h*.2);g.quadraticCurveTo(w-22-8*Math.sin(G.now*24),h*.5,w-4,h*.8);g.stroke();g.restore();
    }
    if(this.bolt&&!this.bolt.done&&G.hud.grip.t===this.bolt){
      const a=G.scr(this.bolt.hole()),r=clamp(a.k*.38,38,73);
      for(let i=0;i<3;i++){
        const x=a.x-21+i*21,y=a.y-r;
        g.fillStyle='#13292d';g.beginPath();g.arc(x,y,8.4,0,7);g.fill();
        g.fillStyle=i<this.n3?(this.open?'#7dffb0':'#ffcb63'):'#556b70';
        g.beginPath();g.arc(x,y,i<this.n3?6.8:4,0,7);g.fill();
      }
    }
  }
  stat(){return {asks:this.asks,confidence:this.confidence,missed:this.missed,fan:this.fan?.done||false};}
}
export const intro=[
  lu('听见了！再撑一会儿，我来开门！','alert'),
  crew('陆禾，水到腰了！我们俩都在！','alert'),
];
export const ending=[
  crew('我俩都上来了！差点以为没人听见了。','joy'),
  lu('你们一敲，我就知道渡鸦在撒谎。','joy'),
];

export function* mission(r){
  const s=r.s,at=x=>()=>s.pos>=x-.009,fix=f=>()=>f.done;
  const paired=(a,b)=>()=>a.done&&b.done;
  const phase=(name,job,limit)=>{r.stage=name;r.job=job;s.limit=limit;r.mark(name);};
  r.oil=put(Oil);r.oil.label='轴承尖叫';
  r.pump=repair(V(-4.7,.69,1.93),'水泵晃得响','抓拖 扳拧',{id:'pumpBase',model:'pump',hints:['把水泵推回座上','顺时针，拧紧底脚']});
  r.job='让机器静下来';
  G.yell('泵在晃，轴承也响。压住这两声！','alert');
  yield paired(r.oil,r.pump);
  r.quietEnough=true;
  r.seam=put(Seam);
  G.yell('停推就能敲了。越静，听得越准。');
  yield fix(r.seam);
  r.tube=repair(V(-3.35,.69,2.06),'排气管啸叫','扳松 气吸 扳拧',{id:'tube',art:'hose',model:'pipe',
    hints:['逆时针松开管箍','往右下拉，抽走碎渣','顺时针，锁住管箍']});
  yield fix(r.tube);
  if(!r.asks){
    const fan=r.fan=repair(V(1.96,.46,2.19),'可切断风机','焊切 抓拔',{id:'fanWire',model:'cable',hints:['割开护套','拔掉风机线']});
    if(!r.listening)G.yell('还嫌吵，就断开风机，开门前再接。');
    yield ()=>fan.done||r.asks;
    if(!fan.done){fan.done=fan.dead=true;fan.release();r.fan=null;}
    else if(!r.listening)G.yell('静了！停下敲三下，听他们怎么回。');
  }
  yield ()=>r.asks;
  phase('tunnel','把水引开',18);
  const drain=repair(V(-2.85,-.61,2.16),'排水泵进气','气吸 扳拧',{id:'drain',model:'pump',hints:['往右下拉，抽掉空气','顺时针拧紧排气口']});
  const clip=put(Plate);
  yield paired(drain,clip);
  yield at(10);
  yield fix(repair(V(.95,.87,2.11),'引水管松了','抓拖 焊焊',{id:'flume',art:'hose',model:'pipe',hints:['移回管座','沿管缝补焊']}));
  yield at(14.2);
  yield fix(put(Clay));
  // 刀盘开始刮铁。盖板下哪一根断了，必须由探针位置确定，接下来的拔销就落在那一根。
  r.job='找断掉的刀销';
  G.yell('刀盘刮着铁了！看看哪根销子断了。','alert');
  const pin=inspect(V(1.27,.41,2.12),{id:'pin',label:'刀销断了',hint:'探针扫过刀座。',hint2:'对准断销，别松手。'});
  yield fix(pin);
  yield at(18);
  phase('bars','停推，切开钢筋',18);A.rock();
  G.yell('渡鸦把钢筋笼扔这儿了！停推！','alert');
  r.bars=repair(V(2.87,.06,2.25),'钢筋缠刀盘','焊切 抓拔',{id:'bars',park:true,art:'scrap',model:'rail',hints:['贴着接头割开钢筋','拽开钢筋笼']});
  yield fix(r.bars);
  r.job='换上新刀销';
  yield fix(repair(pin.hole(),'换刀销','抓拔 抓装 扳敲',{id:'pinSeat',model:'bolt',park:true,
    hints:['拔出半截断销','把新刀销送回孔里','敲三下，打进刀座']}));
  phase('soil','护住听音杆',18);G.yell('上头在掉土！听音杆也歪了！','alert');
  const prop=repair(V(-2.95,1.01,1.96),'顶住松土','抓拖 气打',{id:'prop',park:true,model:'rail',hints:['扶正顶撑','往左上推，顶牢']});
  const rod=r.rod=repair(V(1.55,.78,2.18),'扶听音杆','焊烤 扳拧',{id:'rod',park:true,model:'rail',hints:['按住，烤松弯头','顺时针，拧紧听音杆']});
  yield ()=>prop.done||rod.done;
  r.rodFirst=rod.done;r.mark(r.rodFirst?'先扶杆':'先撑土');
  if(r.rodFirst){
    r.fall=r.t;A.rock();G.hud.buzz(90);G.yell('土落下来了！排土口也埋了。','alert');
    const plug=put(Gate);plug.park=true;yield paired(prop,plug);
  }else{
    G.yell('顶住了。先把听音杆扶起来。');yield fix(rod);
  }
  phase('air','给工友送风',18);
  G.yell('他们喘得厉害。接上备用风管！','alert');
  // 备用管靠气瓶供气。为问路停掉的主风机要在开门前单独接回去。
  const hose=repair(V(-4.24,-.45,2.12),'接备用风管','抓拖 焊焊 冻',{id:'airTube',park:true,art:'hose',model:'pipe',
    hints:['管口对准风道','沿着接头焊牢','喷冷接头']});
  yield fix(hose);
  yield fix(repair(V(-2.08,.5,2.12),'开气瓶送风','扳松 气打',{id:'airTank',park:true,model:'wheel',
    hints:['逆时针，拧开瓶阀','往左上推，送风']}));
  A.valve(true);G.yell('有风了！咱们往前走。','joy');
  phase('listen','跟着回声走',32.7);
  yield fix(repair(V(-3.35,.55,2.06),'油缸往外渗','气吸 焊焊 冻',{id:'jack',model:'pump',hints:['往右下拉，抽走漏油','沿缝焊牢','来回喷，冷却焊缝']}));
  yield at(21.5);
  yield fix(put(Head));
  yield at(24.2);
  yield fix(repair(V(-4.69,-.61,2.13),'水管里卡了石头','扳松 抓拔 气打',{id:'rubble',art:'stone',model:'pipe',hints:['逆时针卸盖','夹出石块','往左上推，冲通管子']}));
  yield at(27.2);
  yield fix(repair(V(.05,.78,2.04),'吊钩勾住了','焊切 抓拔',{id:'hook',art:'chain',model:'rail',hints:['切开链环','拔掉吊钩']}));
  yield at(30.1);
  yield fix(repair(V(-2.98,.36,2.01),'回油阀卡住','焊烤 扳松',{id:'relief',model:'wheel',hints:['按住，烤松阀杆','逆时针，松开回油阀']}));
  yield ()=>!r.listening;
  phase('wall','靠近舱门',MOUTH);
  yield ()=>r.met;
  if(r.missed){
    r.retreat=repair(V(-1.38,.41,2.07),'退回机头','扳松 气吸 扳敲',{id:'back',park:true,model:'pump',
      hints:['逆时针，松开油缸','往右下拉，收回机头','敲三下，校正机头']});
    yield fix(r.retreat);
    r.missed=false;r.confidence=1;r.mark('机头已回正');
  }
  yield fix(repair(V(1.63,.46,2.18),'抽回油压','气吸 扳拧',{id:'wall',park:true,model:'pump',hints:['往右下拉，抽回油压','顺时针拧紧阀']}));
  if(s.cracks&&!s.healed){
    G.yell('裂口在门边，趁停着赶紧补上！','alert');
    yield fix(repair(()=>bay(.49,.52,.69),'补上舱壁','焊焊 冻',{id:'crack',park:true,model:'panel',hints:['顺着裂纹补焊','来回喷，冷却舱壁'],onDone:()=>s.restore()}));
  }
  r.job='挪开压门的石头';
  yield fix(repair(()=>bay(.69,.03,.78),'石块压住门','冻 扳敲 抓拔',{id:'boulder',park:true,art:'stone',model:'panel',
    hints:['喷冻石块','敲碎石块','夹走碎石']}));
  if(r.fan?.done){
    G.yell('里头还得换气，快接回风机！','alert');
    yield fix(repair(V(1.96,.46,2.19),'接回风机','抓拖 焊焊 扳拧',{id:'fanBack',park:true,model:'cable',hints:['把线头拖回接头','焊上断线','顺时针锁紧护套']}));
  }
  phase('along','推进，贴近舱门',DOOR);
  G.yell('压力卸掉了。往前推，接上抽水管。');
  yield ()=>!s.halted;
  // 最后一小段行程中能接好抽水管。已贴到门口就得停推，停稳后仍能接着拧。
  r.hose=repair(V(1.52,.39,2.19),'接抽水管','抓拖 扳拧',{id:'hose',model:'pipe',art:'hose',hints:['把管子套上接头','顺时针拧紧管箍']});
  yield fix(r.hose);yield at(DOOR);
  r.atDoor=true;phase('latch','停推，松开舱门',DOOR);G.go(.52);
  G.yell(s.halted?'你们敲。第三下，咱们一起使劲！':'停推！等第三下，咱们一起使劲！','alert');
  for(let i=0;i<3;i++){
    r.latch=i;r.open=false;r.n3=0;r.ct=-.16;
    r.bolt=put(new Latch(i));
    yield fix(r.bolt);r.mark('开'+r.bolt.name);
  }
  r.latch=3;r.open=false;r.bolt=null;r.job='抽干门口的水';
  G.yell('水堵住门了，先抽出去！','alert');
  r.drain=repair(()=>bay(.32,-.52,.82),'抽走门口积水','气吸',{id:'water',park:true,model:'nozzle',hints:['往右下拉，抽走积水']});
  yield fix(r.drain);
  r.done=s.safe=true;r.openedAt=G.now;s.ram=0;r.mark('开门');G.mute();A.rock();
  yield 1.05;A.clink();G.hud.buzz(18);
  yield 1.32;A.clink();G.hud.buzz(35);G.yell('第二盏！都在！','joy');
  yield 2.08;G.win();
}

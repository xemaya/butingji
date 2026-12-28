// 受力前的维修多一步卸压。压过柱子之后载荷已经卸下，改为边推边修，不再抽一次油。
import {V} from '../kit.js';
import {G} from './game.js';
import {L} from './layout.js';
import {repair,inspect} from './work.js';
import {Ram,Plate} from './faults.js';
import {S as A} from './audio.js';
import {Level} from './e2-pump.js';

const left=V(...L.JackL).add(V(0,0,.18)),right=V(...L.JackR).add(V(0,0,.18));
const rail=V(-2.22,.62,2.18);
const jack={
  loose:[left,'左顶缸松了','扳拧','bolt',null,['顺时针拧紧']],
  pad:[V(-5.30,.48,2.26),'垫板滑出','抓拖 扳拧','rail',null,['拖回垫板','拧紧压条']],
  leak:[left,'左顶缸漏油','抓拔 焊焊','pipe','hose',['扯掉破胶套','焊住漏油的接口']],
  split:[right,'右顶缸开裂','焊焊 冻','pipe',null,['焊到裂缝尽头','喷凉焊口']],
  fall:[left,'左顶缸下滑','扳拧 气打','pump',null,['拧紧回油阀','往左上推，顶回去']],
  pin:[right,'右缸销子断了','焊切 抓拔 冻 抓拖','bolt',null,['切断卡住的销子','向右拔掉旧销','喷凉磨红的孔','新销拖进圈里']],
};
export function damaged(key,side){
  const [pos,label,ops,model,art,hints]=jack[key];
  const f=repair(pos,label,'气吸 '+ops,{model,art,side,load:1.28,top:side===1?.51:.5,
    hints:['往右下拉，给油缸卸压',...hints],id:key,off:V(-side*.49,.06,.13)});
  f.steps[0].oil='old';f.task=key;
  if(key==='fall')f.steps[2].oil='new';
  Object.defineProperty(f,'barred',{get(){
    if(f.unloaded)return '';
    return G.law.under?'柱子压着，先往前推':!G.sim.halted?'先停推':G.sim.gear>.18?'等刀盘停下':'';
  }});
  for(const m of ['down','stroke','move','hold']){
    const act=f[m].bind(f);
    f[m]=(...args)=>{
      if(!f.barred)return act(...args);
      if(!(f.warn>G.now)){f.warn=G.now+1;G.note(f.barred,f.hole(),1);G.hud.buzz(14);A.slip();}
      return false;
    };
  }
  f.scuff=t=>{
    if(key==='leak'&&!f.done&&t>(f.drip||0)){
      G.fx.oil(f.hole(),1,V(.34,-.46,.61),.86);f.drip=t+.19;
    }
    if(f.st===0&&!f.unloaded)f.lamp.color.setHex(G.sim.halted?0xffc231:0xdf3c24);
  };
  return f;
}
export function release(f,p){
  f.unloaded=true;f.top=.29;
  // 已经卸压或已做完的动作照旧保留。
  if(!f.st){
    f.steps.shift();
    // 泵实际托住左边，压力压回垫板、顶起下滑的缸。没托够仍得自己复位。
    const leftHeld=p.leftTime>(p.b-p.a)*1.08;
    if(leftHeld&&f.task==='pad'){
      f.steps.shift();f.label='拧紧归位的垫板';f.moving.position.set(0,0,0);
    }
    if(leftHeld&&f.task==='fall'){
      f.steps.pop();f.label='左缸已经顶起';
    }
    f.p=f.p0=f.tw=f.hit=0;f.touched=f.hd=false;
    f.fix=1+f.steps.length*2.4;f.stage=-1;f.coat=null;
  }
}

// 每个截止位置都在柱子以外。达到界线只会卡住损坏的机构，水不会跟着停。
export const worklist=[
  [0,4.46,'dust','顶上全是灰，吸开看看。'],
  [1.25,4.46,'seal','油封渗了，先把油吸干。'],
  [2.65,4.46,'ram','推进缸也松了！'],
  [7.65,11.9,'foot','柱脚有裂口，用钢箍夹住！'],
  [9.55,12,'warm','右顶缸烫手！'],
  [11,12.1,'brick','碎砖卡在活塞杆上了！'],
  [12,13.3,'scan','敲着是空的！停稳，用探针找哪块管片缺芯。'],
  [12,13.7,'bad','这块里面空了，拆下来。','scan'],
  [13,13.9,'replace','把新管片扣上。','bad'],
  [16.68,22.5,'water','水管折了！换一段。'],
  [21.6,23.9,'line','平衡管也给压破了。'],
  [23,24.9,'lug','锁紧块飞出来了！'],
  [24.4,25.5,'drip','水从柱脚渗出来了。'],
  [28.47,36.1,'wire','电缆让冰撑断了！'],
  [32.38,36.3,'grout','楼脚发软，抽干泥，再往里灌浆。'],
  [35.72,37.1,'drain','排水口塞死了！'],
  [37.15,37.87,'level','停下！四根顶缸里还有一根没锁住。'],
];
const work={
  dust:[V(-2.02,1.22,1.89),'顶梁积灰','气吸','pump',null,['向右下拉，吸掉灰']],
  seal:[V(.49,.62,2.13),'油封渗油','气吸 焊焊','pipe','hose',['吸干积油','沿接头焊好']],
  foot:[V(-4.08,1.87,2.34),'左柱脚开裂','抓拖 焊焊 扳拧','rail',null,['把钢箍拖到裂口','焊牢钢箍','拧紧箍上的螺栓']],
  warm:[right,'右顶缸发烫','冻','wheel',null,['来回喷，给油缸降温']],
  brick:[V(-3.18,.71,2.20),'缸杆卡了砖','扳敲 气吸','bolt','stone',['敲碎砖块','吸走碎砖']],
  bad:[rail,'管片空心','焊切 抓拔','rail',null,['切开旧管片','抽出空心管片']],
  replace:[V(...L.Plate),'换新管片','抓拖 扳拧','socket',null,['拖入新管片','锁紧压板']],
  water:[V(.93,.53,2.28),'水管断了','焊切 抓拖 扳拧','pipe','hose',['切掉坏管','新短管拖进圈里','拧紧管箍']],
  line:[V(-2.28,1.08,2.20),'平衡管破了','焊烤 焊焊','pipe','hose',['按住烤红管口','焊住缺口']],
  drip:[V(-3.84,1.91,2.21),'柱脚渗水','冻 气吸','nozzle',null,['喷冷，封住渗水处','把外面的水吸干']],
  wire:[V(.57,.72,2.14),'电缆断了','焊烤 焊焊','cable','coupler',['割去熔坏的线','把两头焊好']],
  grout:[V(-3.11,.88,2.11),'楼脚下有软泥','气吸 气打','pump',null,['吸出软泥','推到底，灌满浆']],
  drain:[V(-5.32,.52,2.19),'排水口堵了','抓拔 气吸','pump',null,['拔出堵头','往右下拉，抽掉积水']],
  repairWall:[V(-.53,1.25,2.33),'墙缝在掉灰','气打 扳拧','nozzle',null,['往左上推，填满缝','拧紧挡浆板']],
};
export function site(key){
  if(key==='scan')return rail;
  if(key==='level')return V(...L.Bal);
  if(key==='ram')return V(...L.Ram);
  if(key==='lug')return V(...L.Plate);
  return work[key][0];
}
export function build(key,law){
  if(key==='ram')return G.add(new Ram());
  if(key==='lug')return G.add(new Plate());
  if(key==='level')return G.add(new Level());
  if(key==='scan'){
    const f=inspect(rail,{label:'探针查空心管片',hint:'停稳，用探针横着扫。',hint2:'中间断了的那根，停住。'});
    f.park=true;
    Object.defineProperty(f,'barred',{get(){return G.sim.gear>.18||!G.sim.halted?'先停推':'';}});
    f.x.ready=()=>!f.barred&&!G.cur;
    return f;
  }
  const [p,label,ops,model,art,hints]=work[key];
  const pos=key==='bad'?law.jobs.scan.pos.clone().add(V(0,0,.055)):p;
  const f=repair(pos,label,ops,{model,art,hints,id:key,load:.72});
  if(key==='dust'||key==='grout')f.steps[0].oil='mud';
  if(key==='grout')f.steps[1].oil='mud';
  if(key==='wire')f.steps[0].h='按住，烤软冰壳';
  f.scuff=t=>{
    if(t<(f.nextDust||0))return;
    f.nextDust=t+.15;
    if(key==='dust'||key==='repairWall')G.fx.smoke(f.hole(),1,.09,{vy:.2,vx:.12,life:.62,a:.39,s0:.09,s1:.45,c:[.37,.30,.22]});
    if(key==='water'||key==='drip')G.fx.oil(f.hole(),2,V(.32,-.61,.36),1.20);
  };
  return f;
}

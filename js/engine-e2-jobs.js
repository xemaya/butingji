// 同一条航线的两处选择。旧接头可以只拧小、补油留烟，也可以直接焊住。
// 第二座桥是哪一边擦过机身，取决于真正在石梁上方或下方飞过。
import {V,THREE as T,clamp} from './kit.js';
import {G} from './game.js';
import {P} from './engine.js';
import {A} from './engine-audio.js';
import {repair} from './engine-work.js';
import {Rod,Fire,Valve,Wet} from './faults.js';
import {IW,TO,PU} from './gear.js';
import {CHILL} from './chain.js';

const tether=V(-4.742,1.737,.44);
const seat=(k,r=2.81,z=1.44)=>P(k,0,r,z);
export const jobs={
  wire:[seat(6,3.27),'舵索松了','扳拧','bolt',null,['顺时针拉紧舵索']],
  intake:[seat(3),'四号进气管脱开','抓装 扳拧','pipe','hose',['把接头拖进圈里','锁紧管箍'],'进气管'],
  flag:[tether,'飘带缠住了','抓拖 扳拧','cable','coupler',['顺着杆把结拉开','拧紧绳扣']],
  keep:[seat(6),'留烟补油','扳拧 气打','pump',null,['拧小油阀，留点烟','打入新油']],
  seal:[seat(2),'封住漏油口','焊焊 冻','pipe','hose',['焊住漏口，不再冒烟','喷凉焊口']],
  flame:[seat(6,3.05),'滴油起火'],
  burnt:[seat(6),'吸净洒出来的油','气吸','pump',null,['往右下拉，抽掉油']],
  tear:[seat(2),'油管裂大了','焊切 抓装 焊焊','pipe','hose',['切齐破管口','把钢套接上','沿边缘焊牢'],'钢套'],
  brace:[seat(5),'起落架撑杆弯了','焊烤 扳敲 扳拧','rail',null,['按住，烤红撑杆','敲直撑杆','拧紧底座']],
  hotOil:[seat(8),'机油发烫','冻 气打','pump',null,['来回喷，给油降温','推入新油']],
  skin:[seat(0,2.57),'机头蒙皮掀开','焊切 抓装 焊焊','rail',null,['沿线割掉破边','把新蒙皮拖进圈里','顺着接缝焊好'],'蒙皮'],
  gravel:[seat(2,3.22),'三号缸卡了石子','抓拔','bolt','stone',['夹住拔掉碎石']],
  cooler:[seat(6,3.04),'冷却器漏油','冻 焊焊','pipe','hose',['喷冷，止住漏油','顺着裂缝拖']],
  fog:[seat(8,2.94),'风挡糊住了','气吸','nozzle',null,['向右下拉，吸净油烟']],
  exhaust:[seat(3),'排气管上有油','气吸 焊焊 冻','pipe','hose',['先吸油，别点火','焊住排气管','来回涂，给焊口降温']],
  harness:[seat(7,3.24),'仪表线烧焦','焊切 焊焊','cable','coupler',['切掉烧焦的线头','焊住新接头']],
  tip:[seat(0,2.58),'桨尖卷了边','焊烤 扳敲','rail',null,['烤软桨尖','敲平卷边']],
  six:[seat(5,2.98),'六号缸过热','冻 扳拧','bolt',null,['涂满烧红的缸盖','拧紧缸盖']],
  canopy:[seat(8,3.15),'舱盖被掀开','抓拖 扳拧','socket',null,['把舱盖拉回来','拧紧锁扣']],
  wet:[seat(1,3.5),'点火线进水'],
  tree:[seat(6,3),'起落架缠树枝','焊切 抓拔','rail',null,['切断卡住的树枝','夹住，向外拔']],
  foam:[seat(4),'进气口积水','扳松 气吸','pump',null,['逆时针拧开底塞','吸出水沫']],
  rod:[seat(7),'查抖动的支架'],
  mat:[seat(3),'隔震垫破了','抓拔 抓装 扳敲','bolt',null,['抽掉旧垫片','把隔震垫拖到圈里','轻敲三下，把它压紧'],'隔震垫'],
  filings:[seat(5),'油底全是铁屑','扳松 气吸 气打','pump',null,['打开底塞','抽掉铁屑','打入新油']],
  strand:[seat(7),'舵索断了一股','焊焊 扳拧','cable','coupler',['沿断丝焊好','顺时针拧紧']],
  chip:[seat(5,3.01),'六号缸卡石头','扳敲 抓拔 冻','bolt','stone',['敲松石头','夹住向外拔','喷凉缸盖']],
  hinge:[seat(1,3.17),'升降舵卡住了','焊烤 扳敲 气打','bolt',null,['烤软歪掉的铰链','敲到正中','打油，润滑铰链']],
  throttle:[seat(7,3.96),'节气门卡死'],
  dry:[seat(4,2.91),'下排三缸受潮','气打 扳敲','cable','coupler',['推气吹干三个线头','敲紧压条']],
  scrape:[seat(4),'蒙皮刮破了','焊焊 冻','rail',null,['沿破口补焊','给焊口降温']],
};

// 预警、离地高度和损伤均来自同一段距离，不按手速补活。
export const schedule=[
  [0,'wire','机头不听话，舵索松了！'],
  [80,'intake','四号缸进不了气了！'],
  [175,'flag','飘带缠住了，快把它拉开！'],
  [413,'choice'],
  [670,'flame','滴下来的油着了！','keep'],
  [670,'hotOil','机油太热，得凉一凉！','seal'],
  [785,'burnt','火灭了，管子上还有油。','flame'],
  [950,'skin','桥边蹭开了一块蒙皮！'],
  [1120,'gravel','石子打进散热片了！'],
  [1280,'cooler','石头把冷却器砸漏了！'],
  [1450,'fog','风挡都黑了，吸开这股烟！'],
  [1580,'exhaust','排气管上有油，先吸干净！'],
  [1960,'harness','仪表怎么黑了？线烧断了！'],
  [2460,'branch'],
  [2760,'rod','机头在抖，拿探针找歪掉的支架！'],
  [2980,'mat','隔震垫烂了，换一片。','rod'],
  [3190,'filings','支架磨出一肚子铁屑！'],
  [3460,'strand','舵索这回断了！'],
  [3650,'chip','六号缸又不响了！'],
  [3810,'hinge','升降舵卡住了，得把它扳正！'],
  [4040,'throttle','节气门动不了！'],
  [4290,'dry','下头三个缸快灭了！'],
];
export const overPath=[
  [2460,'tip','翻过来了！桨尖擦到岩石了。'],
  [2530,'six','拉得太猛，六号缸烧红了！'],
  [2690,'canopy','舱盖也震开了！'],
];
export const underPath=[
  [2460,'wet','从底下钻过来了，水溅上点火线了！'],
  [2530,'tree','轮子卷了根树枝！'],
  [2690,'foam','机头进水了。'],
];

function exhaust(f){
  // 没把污油吸掉就拿焊枪，火会在工件上烧起来；灭火后从原来的吸油进度接着来。
  const down=f.down.bind(f),base=f.fx;
  Object.defineProperty(f,'s',{get(){
    return !f.done&&!f.st&&!f.burning&&G.tool===TO?{k:TO,m:'light',h:'沾了油，不能焊'}:f.steps[f.st];
  }});
  f.need=()=>!f.st&&!f.burning?[PU,TO]:f.s.k;
  f.down=(x,y)=>{
    if(!f.st&&!f.burning&&G.tool===TO){
      f.burning=true;f.saved=f.p;f.p=0;f.coat=null;
      f.steps.unshift({...CHILL,h:'来回喷，扑灭油火'});
      f.label='排气管着火了';
      G.free();G.shake=9;G.flash=.2;A.whoosh();G.hud.buzz([25,22,51]);
      G.ep.yell('还有油！快把火灭了！','panic',()=>f.burning,true);
      return false;
    }
    return down(x,y);
  };
  const next=f.next.bind(f);
  f.next=q=>{
    if(!f.burning)return next(q);
    f.burning=false;f.coat=null;f.steps.shift();f.p=f.saved;f.touched=f.tw=0;
    f.label='排气管上有油';f.bad=1;G.free();A.ice();
  };
  f.fx=e=>{base(e);if(f.burning){e.hot*=1.38;e.shake+=.4;}};
  f.scuff=t=>{
    if(t<(f.cloud||0))return;
    f.cloud=t+.053;
    if(f.burning)G.fx.fire(f.hole(),3,.92);
    else if(!f.st)G.fx.oil(f.hole(),1,V(.22,-.62,.42),.9);
  };
}

function icon(key){
  const path=key==='skin'?'<path d="M5 13L34 9L45 29L17 37Z" fill="#b7c8bf"/><path d="M12 16L32 13M21 32L40 27" stroke="#405650" stroke-width="2"/>':
    key==='mat'?'<ellipse cx="24" cy="24" rx="19" ry="13" fill="#34424a"/><ellipse cx="24" cy="24" rx="10" ry="6" fill="#e1b668"/>':
    '<path d="M5 24H43" stroke="#477479" stroke-width="12"/><path d="M9 14V34M39 14V34" stroke="#d89342" stroke-width="6"/><path d="M14 16V32M19 16V32M24 16V32M29 16V32M34 16V32" stroke="#acbec0" stroke-width="3"/>';
  return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'+path+'</svg>');
}

function ribbon(f){
  f.scuff=()=>{
    const flag=G.ep.gorge?.flag;
    if(flag)flag.tangle=f.st===0?1-clamp(f.q||0):0;
  };
  f.surface.color.setHex(0xf04420);
}

export function service(e,key){
  const [at,label,ops,model,art,hints,part]=jobs[key];
  let f;
  if(key==='flame')f=G.add(new Fire(6));
  else if(key==='throttle'){
    f=G.add(new Valve(7,0));f.label=label;
  }else if(key==='rod'){
    f=G.add(new Rod(7,1));f.label='查九根支架';
    f.x.hint='用探针绕着九个缸扫一圈。';f.x.hint2='对准弯的那根，停住。';
    f.steps.push({k:IW,m:'turn',dir:1,n:1.26,h:'顺时针锁紧支架'});
    const left=f.left.bind(f);
    f.left=i=>{left(i);if(i===2)f.label='拧紧新支架';};
  }else if(key==='wet'){
    f=G.add(new Wet(1));f.label=label;
    f.steps[0]={k:PU,m:'pump',dir:1,oil:'old',h:'抽干线束里的水'};
    f.steps.push({k:IW,m:'turn',dir:1,n:1.45,h:'拧紧点火线'});
    const on=f.on.bind(f);f.on=v=>{if(!f.st)on(v);};
  }else{
    f=repair(at,label,ops,{model,art,hints,dragCost:1.12,off:V(at.x<0?.44:-.44,.13,.08)});
    f.k=key==='intake'?3:key==='chip'?5:undefined;
    for(const step of f.steps)if(step.m==='pump'&&step.dir<0&&key!=='dry')step.oil='new';
    if(key==='exhaust')exhaust(f);
    if(key==='flag')ribbon(f);
    if(key==='fog')f.scuff=t=>{
      if(t<(f.plume||0))return;
      f.plume=t+.048;
      const v=1-f.p;
      G.fx.smoke(f.hole(),2,.12,{vx:1.32,vy:.82,vz:.22,a:v*.73,s0:.09,s1:1.63*v,life:1.1,c:[.07,.058,.047]});
    };
    if(key==='tree'){
      const twig=new T.Mesh(new T.CylinderGeometry(.029,.071,.74,9).rotateZ(1.29),new T.MeshStandardMaterial({color:0x673b1b,roughness:.82}));
      twig.position.set(.007,.015,.012);f.moving.add(twig);
    }
    if(part){
      const slot=f.steps.find(s=>s.op==='抓装');
      slot.want=key;f.partName=part;f.partIcon=icon(key);
      const a=f.a.bind(f),scuff=f.scuff;
      f.a=()=>f.want&&G.got!==key?f.hole():a();
      f.scuff=t=>{if(scuff)scuff(t);f.moving.visible=!f.want||G.got===key;};
    }
    if(key==='harness'){
      const left=f.left.bind(f);
      f.left=i=>{left(i);if(!i){f.i=0;f.dev=f.dn=f.cut=0;}};
    }
  }
  f.task=key;
  return f;
}

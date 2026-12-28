// 以沿山谷飞过的公里数触发。联动件按前一步的完成情况开放。
// [位置，类型，离座损失，提前进红区，检修说明]，定位和零件跟短舱走。
import {V,THREE as T} from '../kit.js';
import {repair,inspect} from './work.js';
import {G} from './game.js';
import {Burn,Line,Pump,Duct} from './faults.js';
import {L} from './layout.js';
import {S as A} from './audio.js';
import {B,Z,O} from './metal.js';
import {IW} from './tools.js';

export const route=[
  [0,'mount',.20,0,'吊架上的螺栓跳出来了！'],
  [1.9,'hose',.18,0,'引气管也震脱了！'],
  [3.6,'fuel',.14,.05,'管子在滴油！先吸干再焊。'],
  [5.6,'chain',.06,0,'后舱的锁链在晃！'],
  [9,'fire',.18,.08,'喷口着了！用液氮灭火。'],
  [9.2,'soot',.05,0,'烟堵住了进气口！','fire'],
  [11,'primer',.20,0,'油泵吸进气了。'],
  [12.4,'alarm',.04,.03,'火已经灭了，警报怎么还响？','fire'],
  [14,'tank',.12,0,'液压油箱歪了！'],
  [17,'shell',.12,0,'整流罩都让风掀起来了！'],
  [18.6,'search',.06,0,'叶片在响，拿探针找哪根支杆弯了。'],
  [18.6,'vane',.12,0,'看见了，支杆蹭着扇叶呢！','search'],
  [21,'clasp',.10,0,'锁扣断了，换掉它！'],
  [23,'groove',.14,0,'叶尖把气管划开了！'],
  [25.6,'foil',.22,0,'它们撒的银条，全卷进风扇里了！'],
  [25.6,'vent',.02,.14,'散热口也堵了！'],
  [28.6,'bearing',.02,.05,'机油里也有亮片。'],
  [31.6,'door',.52,.02,'反推门吹开了！往回拉！'],
  [33,'piston',.10,0,'推门的油缸在漏！'],
  [35,'bracket',.16,0,'吊架要裂开了！'],
  [38.4,'hinge',.14,0,'门轴快磨断了！'],
  [42,'spring',.10,.03,'弹簧挂不住了！'],
  [45,'coupler',.10,0,'引气接头在喷火花！'],
  [46.9,'last',.20,0,'拧住最后这颗，趁风停的那一下！'],
];

const nut=V(1.86,1.33,1.46);
const work={
  mount:[nut,'吊架螺栓跳出','抓拖 扳拧','bolt',null,['把螺栓拖回孔里','顺时针拧紧']],
  hose:[V(-2.38,1.16,1.70),'引气管脱开','抓拖 扳拧','pipe','hose',['接头拖回圈里','顺时针拧紧管箍']],
  chain:[V(-1.93,1.40,1.62),'货舱锁链松了','抓拖 扳拧 焊焊','rail','chain',['把链环扣回去','拧好固定栓','焊住断口']],
  soot:[V(-3.66,.32,2.30),'进气口冒黑烟','气吸','nozzle',null,['往右下拉，吸净黑烟']],
  primer:[V(-.86,-1.10,1.92),'油泵进气','气吸 扳拧','pump',null,['往右下拉，抽掉气泡','拧紧排气阀']],
  alarm:[V(3.75,.69,1.53),'火警线熔断','气吸 焊焊','cable','light',['吸掉熔渣','沿接头焊牢']],
  tank:[V(-1.31,1.01,1.41),'液压油箱松了','抓拖 扳拧 气打','pump',null,['拖回支座','拧紧油箱','往左上推，补油']],
  shell:[V(-3.40,.51,2.32),'整流罩掀角','抓拖 焊焊','rail',null,['把翘角拉平','沿缝焊好']],
  clasp:[V(3.14,-.69,1.48),'锁扣断了','抓拔 抓拖 扳拧','socket',null,['拔掉断扣','新扣拖进圈里','拧紧锁扣']],
  foil:[V(-3.66,.42,2.35),'风扇缠住银条','冻 扳敲 气吸','wheel',null,['涂满银条，冻脆','敲碎银条','往右下拉，吸掉碎屑']],
  vent:[V(3.04,-.55,1.48),'散热口堵了','抓拔','pump',null,['抓住银条，向右抽出']],
  door:[V(3.85,.04,1.61),'反推门吹开了','抓拖 扳拧','rail',null,['向左拉回门，拖进圈里','顺时针锁住门']],
  piston:[V(-1.04,-.87,1.82),'油缸漏压','气吸 焊焊','pipe','hose',['吸净漏油','焊好油缸']],
  bracket:[V(1.92,1.32,1.53),'吊架裂了','冻 焊焊','rail',null,['喷凉烫红的支架','顺着裂口焊']],
  hinge:[V(3.93,-.25,1.57),'门轴磨穿','冻 抓拖 焊焊','bolt',null,['喷凉磨红的门轴','装回轴套','焊住轴套']],
  spring:[V(-2.82,.96,1.91),'弹簧脱钩','抓拖 扳拧','rail','chain',['把弹簧挂回去','拧紧挂钩']],
  coupler:[V(-.71,1.24,1.39),'引气接头开裂','焊烤 焊焊','pipe','hose',['按住烧热焊口','沿裂口焊接']],
  last:[nut,'最后一颗螺栓','扳拧','bolt',null,['顺时针拧紧']],
  torn:[V(3.31,-.66,1.39),'旧接口扯裂','扳松 焊焊 抓拖','pipe','hose',['逆时针松开','顺着裂口焊','拖回接头']],
  rack:[V(-2.13,1.29,1.62),'吊架脱扣','抓拖 扳拧','socket',null,['把挂扣拉回去','顺时针拧紧']],
};
const look=V(-.14,-.34,1.74);
export function site(key,r){
  if(work[key])return work[key][0];
  if(key==='search')return look;
  if(key==='vane')return r.jobs.search.pos;
  return V(...(key==='fire'?L.jet:key==='bearing'?L.oil:L.seam[1]));
}
function metal(color){return new T.MeshStandardMaterial({color,roughness:.31,metalness:.57});}
function add(group,geometry,m){
  const part=new T.Mesh(geometry,m);group.add(part);return part;
}

// 铝箔缠在叶轮和散热百叶上。扇叶口要冻碎再吸，散热口可以整把抽。
function strips(f,fan){
  const wrap=new T.Group();
  f.moving.add(wrap);
  const foil=metal(0xabc4d4);foil.side=T.DoubleSide;
  const strips=[];
  for(let j=0;j<(fan?9:6);j++){
    const p=[],uv=[],ix=[];
    for(let i=0;i<=13;i++){
      const t=i/13,a=t*3.2+.74*j;
      const x=fan?.52*Math.cos(a):.35-.74*t, y=fan?.33*Math.sin(a):.26-.092*j+.03*Math.cos(2*a);
      for(const side of [-1,1]){
        p.push(x+side*.028*Math.cos(a),y+side*.028*Math.sin(a),.018+.042*Math.cos(i*1.4+j)+.035*side*Math.sin(i*.85));
        uv.push(t,(side+1)/2);
      }
      const b=i*2;
      if(i)ix.push(b-2,b-1,b,b,b-1,b+1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
    strips.push(add(wrap,geo,foil));
  }
  if(fan){
    const base=f.on.bind(f);
    f.on=value=>{
      base(value);
      if(f.st===1){G.body.guest.shards(G.fx,f.hole(),11,1.5);A.clang(.76);}
    };
    f.scuff=t=>{
      wrap.rotation.z=.08*Math.sin(t*14);
      foil.color.setHex(f.st===0&&f.p<.28?0xbad3de:0x96dfff);
      strips.forEach((piece,i)=>piece.visible=f.st===0||f.st===1&&i>=f.hit*2||f.st===2&&i>=6+3*f.p);
    };
  }
}
function shutter(f){
  // 分瓣反推门沿两根滑轨向前收拢，合拢后转的是门闩。
  const iron=metal(0x394e5a),edge=metal(0xa99e87),wing=metal(0x92adba),amber=metal(0xf28122);
  f.moving.traverse(o=>o.geometry?.dispose());
  f.moving.clear();
  for(const sign of [-1,1]){
    add(f.node,B(.35,.31*sign,-.124,1.68,.072,.084,.017),iron);
    add(f.moving,B(-.08,.28*sign,-.061,.83,.07,.14,.018),edge);
  }
  for(let i=0;i<6;i++){
    const part=add(f.moving,B(0,0,0,.112,.48,.06,.011),i===0?amber:wing);
    part.position.set(-.412+i*.13,0,-.062);part.rotation.y=-.46;
  }
  add(f.moving,Z(0,0,.014,.122,.086,6),amber);
  f.pin=add(f.moving,B(0,0,.078,.166,.035,.046,.014),iron);
  f.part=()=>f.pin;
}
function locking(f,r){
  f.steps[0].n=.92;f.load=8;
  const move=f.move.bind(f);
  const down=f.down.bind(f);
  f.down=(x,y)=>{down(x,y);f.was=r.canTurn;};
  f.move=(x,y)=>{
    if(r.canTurn){
      if(!f.was)down(x,y);
      else move(x,y);
    }
    f.was=r.canTurn;
  };
  f.hint=()=>[IW,r.canTurn?'风停了，顺时针拧！':'先咬住，等风停'];
  const ring=add(f.node,O(0,0,.062,.287,.025,36),new T.MeshBasicMaterial({color:0xff6432}));
  f.scuff=()=>{ring.material.color.setHex(r.canTurn?0x65ffba:0xf45a38);};
}

export function spawn(r,job){
  const [,key,lift,band,say]=job;
  let f;
  switch(key){
    case 'fuel':f=G.add(new Line());break;
    case 'fire':f=G.add(new Burn());break;
    case 'bearing':f=G.add(new Pump());break;
    case 'groove':f=G.add(new Duct());break;
    case 'search':
      f=inspect(look,{kind:'bypass',label:'探针查弯杆',hint:'用探针扫盖板，找弯的那根。',hint2:'弯的那一根，停住。'});
      f.x.ready=()=>!r.busyHands&&!G.cur;
      break;
    case 'vane':
      f=repair(site(key,r),'导叶支杆弯了','焊烤 扳拧',{model:'bolt',hints:['烤热卡死的支杆','顺时针拧紧']});
      break;
    default:{
      const [pos,label,ops,model,art,hints]=work[key];
      const off=key==='door'?V(.72,.04,.035):V(pos.x>1?-.44:.44,.13,.025);
      f=repair(pos,label,ops,{model,art,off,hints,id:key});
      if(key==='door')shutter(f);
      if(key==='foil'||key==='vent')strips(f,key==='foil');
      if(key==='last')locking(f,r);
      if(key==='tank')f.steps[2].oil='new';
      if(key==='soot')f.scuff=()=>{if(Math.random()<.11)G.fx.smoke(f.hole(),1,.06,{s0:.12,s1:.5,life:.7,vy:.3,vx:.33,a:.58});};
    }
  }
  f.task=key;
  const hint=f.hint.bind(f);
  if(key!=='last')f.hint=()=>r.block(f)?[f.s.k,'手上打滑，等风停']:hint();
  f.lift=lift;f.band=band;
  f.load=Math.max(f.load||1,(lift+band*2)*6);
  if(say&&r.state==='calm'&&(G.time-r.spoken>2.6||key==='door')){r.spoken=G.time;G.yell(say,'alert',()=>!f.done&&!G.scanning&&r.state==='calm');}
  return f;
}

// 第三场的工位。路上做不到的换件必须在实车停机、拖车牵引时处理。
import { THREE as T,V,TAU,clamp,at,cyl,tube,mg,mesh,box } from '../kit.js';
import { Fault } from '../chain.js';
import { joint } from '../joint.js';
import { Valve } from './faults.js';
import { Timing } from './special.js';
import { BK,DOWN } from './space.js';
import { IW,GR,PU,TO } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import L from './layout.js';

const camera=(x,y,z,r=.81,p=.15,s=.318)=>({r,p,s,d:V(x,y,z).normalize()});
const cover=camera(-.08,.39,1),front=camera(-.36,.22,1),low=camera(-.17,.07,1);
const head={r:.70,p:.123,s:.284,d:DOWN};
const pin=(x,y,z,r,h,n=16)=>at(cyl(r,h,n),x,y,z,TAU/4);
const pipe=(x,y,z,w,d)=>at(cyl(d,w,18),x,y,z,0,0,TAU/4);
const bracket=(x,y,z,w,h,d,a=0)=>at(box(w,h,d,.011),x,y,z,0,0,a);
const ring=(x,y,z,r,d=.019)=>at(new T.TorusGeometry(r,d,8,26),x,y,z);
const mat=(c,m=.63,r=.29)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const build=(root,m,...gs)=>{const q=mesh(gs.length===1?gs[0]:mg(gs),m,false);root.add(q);return q;};
const stamp=body=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs><linearGradient id="s"><stop stop-color="#2a373e"/><stop offset=".28" stop-color="#eefafa"/><stop offset=".60" stop-color="#92abae"/><stop offset="1" stop-color="#586569"/></linearGradient>
<linearGradient id="b"><stop stop-color="#9a5a13"/><stop offset=".35" stop-color="#ffcf72"/><stop offset=".95" stop-color="#aa5e13"/></linearGradient></defs>
<g transform="rotate(34 64 64)" fill="url(#s)" stroke="#14242f" stroke-width="3">${body}</g></svg>`);
export function parts(G){
  G.ui.parts.valve=stamp(`<path d="M57 12H71V78Q72 89 94 91L101 99H27L34 91Q56 89 57 78Z"/><ellipse cx="64" cy="99" rx="37" ry="10"/><rect x="52" y="9" width="24" height="13" rx="3" fill="url(#b)"/><path d="M55 30H73M55 34H73"/>`);
  G.ui.parts.chain=stamp(`<rect x="33" y="12" width="62" height="104" rx="28" fill="none" stroke="#15282e" stroke-width="18"/> ${Array.from({length:14},(_,i)=>{
    const a=i*TAU/14,x=64+29*Math.cos(a),y=64+49*Math.sin(a);
    return '<circle cx="'+x+'" cy="'+y+'" r="7.7" fill="url(#s)"/><circle cx="'+x+'" cy="'+y+'" r="2.3" fill="#223" stroke="none"/>';
  }).join('')}`);
}

// 这些部位都钉在八号车已有的气缸、进气端、链轮和飞轮上。待命对象不在构造时挂到场景。
const rocker=()=>BK(0,L.near[G.body.p.jk]+.10,L.cover+.13,.31);
const where={
  Distributor:[V(1.86,2.08,1.85),'分电盘松了','扳拧','wheel',['拧紧分电盘'],{hot:1.055}],
  Pushrod:[V(-1.77,1.56,2.32),'推杆顶住了','焊烤 扳松','rail',['烤热卡住的推杆','逆时针松半圈'],{pow:.957}],
  Manifold:[V(.84,.79,2.48),'进气口脱开','抓拖 焊焊','pipe',['把管口拉回圈里','焊住管缝'],{pow:.957,art:'hose'}],
  Cover:[V(1.97,1.55,2.29),'摇臂盖螺母','焊烤 扳松','bolt',['按住烤松锈口','逆时针松开螺母'],{pow:.97,flag:'coverReady'}],
  Scald:[V(-.69,1.12,2.42),'三缸烧红了','冻 气打','pump',['喷凉三缸','给冷却管加水'],{hot:1.093}],
  Shoe:[V(-1.22,1.74,2.32),'弹簧座滑开','扳敲','bolt',['敲回弹簧座'],{pow:.98}],
  Slack:[V(1.55,.89,2.41),'摇臂打滑','冻 抓拖','rail',['先冻住滑槽','夹住摇臂，推回原位'],{pow:.982}],
  Rocker:[V(1.51,1.68,2.34),'摇臂盖冒烟','气吸 抓拖','socket',['吸走烟灰','把盖板拖回槽里'],{pow:.967}],
  Tension:[V(-2.40,1.69,1.96),'张紧臂歪了','焊烤 扳敲 扳拧','rail',['烤软压片','把铁片敲平','锁住支点'],{pow:.957,flag:'tensioned'}],
  Rebound:[V(-2.57,1.14,1.74),'链轮跳动','扳敲','wheel',['敲紧挡片'],{pow:.936}],
  Hose:[V(-2.96,1.32,1.03),'水管崩开了','冻 扳拧','pipe',['喷凉管口','拧紧卡箍'],{leak:.012,cool:.92,art:'hose'}],
  Intake:[V(-1.16,.76,2.29),'歧管开裂','抓拖 焊焊 冻','pipe',['把两头拉齐','焊住管缝','来回喷，给焊口降温'],{cylinder:true,art:'hose'}],
  Throttle:[V(1.88,1.92,.42),'油门拉杆卡住','气打 抓拖','rail',['先往里打油','拉杆拖回卡槽'],{pow:.915}],
  TowEye:[V(-3.16,-.156,1.47),'拖钩座裂了','冻 焊焊 扳拧','rail',['先喷凉钩座','焊住裂口','拧紧拖钩座'],{flag:'socket'}],
  PushBack:[()=>rocker(),'顶回气门','气打 扳敲','pump',['把气门顶回去','敲平气门座'],{flag:'reseated'}],
  SpringPad:[()=>rocker(),'弹簧垫圈松了','抓装 扳拧','wheel',['把垫圈拖到弹簧上','拧紧，压住气门'],{flag:'pad'}],
  NearbySeal:[V(1.19,.93,2.38),'缸盖边漏气','冻 焊焊','panel',['先冻住漏口','把漏口焊牢'],{leak:.006,hot:1.03}],
  Slot:[V(-1.72,1.68,2.31),'摇臂槽变形','焊烤 冻 扳敲','rail',['烤开咬死的槽口','冷却定形','敲回原位'],{pow:.97}],
  SeatLeak:[()=>rocker(),'气门座漏气','气吸 气打','pump',['抽出气泡','打油封住气门座'],{pow:.95}],
  Starter:[V(2.12,.16,1.45),'马达发烫','冻 扳拧 气打','wheel',['给马达降温','拧紧接头','给轴承打油'],{pow:.978}],
  LinkOil:[V(-2.47,1.54,1.86),'链条在抖','气打 扳拧','wheel',['给链轮打油','拧紧张紧轮'],{pow:.97}],
  Trailing:[V(-3.29,-.066,1.57),'绳头挂住了','焊切 抓拔','cable',['割掉缠住的绳','夹走绳头'],{art:'chain',drag:1.25}],
  Tooth:[V(-2.36,1.67,2.04),'链轮缺齿','抓装 焊焊 冻','wheel',['将新齿装进缺口','焊住齿根','喷凉补好的齿'],{pow:.962}],
  UpperSeal:[V(1.66,1.64,2.265),'垫片渗油','气吸 扳拧','bolt',['吸掉渗出的油','拧紧垫片'],{pow:.967}],
  Shorten:[V(-2.59,1.33,1.891),'旧链太长','焊切 抓拖 焊焊','cable',['割掉多出的两节','拖回链扣','焊牢链扣'],{flag:'trimmed',pow:.938,art:'chain'}],
  Guide:[V(-2.51,.91,1.77),'导链板松了','扳松 抓拖','rail',['松开支点','把导链板垫起来'],{flag:'guided',pow:.968}],
  Shavings:[V(-2.44,1.13,1.64),'链罩进了铁屑','气吸 气打','pump',['吸走铁屑','给链罩补油'],{pow:.963}],
  Washer:[()=>rocker(),'垫圈压扁了','抓拔 抓装 扳拧','wheel',['夹掉旧垫圈','套好新垫圈','拧紧压帽'],{pow:.95}],
  Crumbs:[V(.61,1.68,2.29),'缸里有碎渣','扳敲 气吸','bolt',['敲松缸里的碎渣','吸干净碎屑'],{pow:.967}],
  OldChain:[V(-2.57,1.54,1.79),'取下旧链','焊切 抓拔','cable',['切开旧链扣','拔掉旧链'],{art:'chain'}],
  NewChain:[V(-2.57,1.54,1.79),'装上新链','抓装 扳拧','wheel',['把新链套上链轮','拧紧链条座'],{}]
};
const newSpare=(f,key)=>{
  const item=f.steps.find(q=>q.m==='fit');item.want=key;f.partName=key==='chain'?'链条':'气门';
  const put=f.put.bind(f),aim=f.a.bind(f);
  f.a=()=>f.want&&G.hud.grip.t!==f?f.hole():aim();
  f.put=p=>{put(p);f.moving.visible=!f.want||!!p;};
};

function decorate(f){
  const {moving,node}=f,copper=mat(0xd28447),steel=mat(0xd7d3c5),gun=mat(0x2e3739);
  if(f.name3==='TowEye'||f.name3==='Trailing'){
    build(node,steel,ring(-.22,-.08,-.105,.157,.042),bracket(-.225,-.027,-.166,.127,.42,.12));
    build(node,gun,bracket(-.222,.03,-.216,.41,.17,.13));
  }
  if(f.name3==='SpringPad'||f.name3==='Washer'||f.name3==='PushBack'){
    const wire=Array.from({length:65},(_,i)=>{
      const a=i*TAU/12;
      return [.116*Math.cos(a),.116*Math.sin(a),-.287+i*.0041];
    });
    build(node,steel,tube(wire,.019,72,6));
    build(moving,copper,ring(0,0,.008,.116,.023));
  }
  if(['NewChain','LinkOil','Rebound','Tooth'].includes(f.name3)){
    build(node,gun,pin(0,0,-.113,.212,.081,28));
    build(node,steel,...Array.from({length:13},(_,i)=>bracket(.204,0,-.11,.064,.048,.065).rotateZ(TAU*i/13)));
    build(moving,copper,...Array.from({length:20},(_,i)=>{
      const a=TAU*i/20;
      return ring(.243*Math.cos(a),.243*Math.sin(a),-.017,.031,.013);
    }));
  }
  if(f.name3==='Starter'){
    // 机号打在起动机旁的缸体铭牌上。只有车手真的揭开这层灰才能看清。
    const placard=document.createElement('canvas');placard.width=320;placard.height=128;
    const ctx=placard.getContext('2d');
    ctx.fillStyle='#79654f';ctx.fillRect(0,0,320,128);ctx.fillStyle='#e5ccb2';ctx.fillRect(6,6,308,116);
    ctx.textAlign='center';ctx.fillStyle='#1a201d';ctx.font='bold 99px monospace';ctx.fillText('L62',160,94);
    for(const x of [24,296]){ctx.beginPath();ctx.arc(x,64,9,0,TAU);ctx.fill();}
    const map=new T.CanvasTexture(placard);map.colorSpace=T.SRGBColorSpace;
    const surface=new T.MeshStandardMaterial({map,metalness:.38,roughness:.58});
    const plate=build(node,surface,new T.PlaneGeometry(.448,.179));
    plate.position.set(-.48,.13,-.006);
    f.stamp=map;f.scuff=()=>surface.color.setScalar(f.st?.94:.18+.72*f.p);
  }
  if(f.name3==='Starter'||f.name3==='Distributor'){
    build(node,gun,pin(0,0,-.14,.26,.19,29));
    build(node,steel,...Array.from({length:5},(_,i)=>ring(0,0,-.201+i*.032,.259,.014)));
  }
  if(f.name3==='Slot'||f.name3==='Pushrod')build(node,steel,pipe(0,.03,-.16,.95,.072),pipe(0,-.035,-.17,.88,.05));
}

export function station(type){
  const spec=where[type];
  if(!spec)return null;
  const [anchor,label,ops,model,hints,o]=spec,p=typeof anchor==='function'?anchor():anchor;
  const aimSpec=p.x<-2?front:p.y<1?low:cover;
  const f=joint(G,G.body.root,p,label,ops,{model,art:o.art,aimSpec,hints});
  f.name3=type;
  if(['PushBack','SpringPad','Guide'].includes(type))f.boss=true;
  const born=f.born.bind(f);f.born=()=>{
    born();decorate(f);
    if(type==='NewChain')f.put(null);
  };
  if(type==='NewChain')newSpare(f,'chain');
  f.fx=e=>{
    if(o.hot)e.hot*=o.hot;
    if(o.cool)e.cool*=o.cool;
    if(o.pow)e.pow*=o.pow;
    if(o.leak)e.leak+=o.leak*(f.st?.28:1);
    if(o.drag)e.drag+=o.drag;
    if(o.cylinder)e.dead++;
    if(type==='TowEye'&&G.sim.hook)e.drag+=.74;
  };
  if(o.leak)f.jet=()=>f.st?null:{p:f.hole(),n:V(-.31,.7,.71),q:.42*(1-f.p)};
  f.gone=()=>{
    f.stamp?.dispose();
    if(f.done&&!f.off2&&G.state==='play'){
      if(o.flag)G.sim[o.flag]=true;
      if(type==='PushBack'){
        // 顶回气门后，弹簧能暂时让它就座。立刻在同一位置装垫圈，不能让敲缸提示抢占这个工位。
        G.sim.quiet=Math.max(24,G.sim.quiet);
        G.pending.unshift({type:'SpringPad',reason:'顶回去了！装上垫圈，别让它再跳。'});
      }
      if(type==='Starter')G.yell('发动机底下是 L62！','joy');
      if(type==='Tension'){G.sim.rollerSet=true;G.sim.strain=0;}
      G.fx.pop(f.hole(),.42);A.seat();
    }
    f.release();
  };
  return f;
}

export function align(){
  const f=new Timing(G.hard?-4:3);
  f.label='对正链轮记号';f.name3='Match';
  const gone=f.gone.bind(f),hint=f.hint.bind(f),turn=f.move.bind(f);
  f.fx=e=>{if(!G.sim.stopped)e.pow*=.947;};
  const free=()=>G.sim.slow||G.sim.bend>.26||G.sim.cut>0;
  f.hint=()=>!f.st&&!free()?[IW,'减速，才能对记号']:hint();
  f.move=(x,y)=>{if(!f.st&&!free())return;turn(x,y);};
  f.gone=()=>{if(f.done)G.sim.aligned3=true;gone();};
  return f;
}

// 开盖后气门断杆和断头仍在原来的缸口。旧版“拔出就自动换新”的动作分解为真实的装件和压紧。
export class Bent extends Valve {
  constructor(){super();this.aimSpec=head;this.label='气门杆弯了';this.steps[1].h='把弯杆拔出来';}
  born(){super.born();G.body.p.hoop=false;G.body.p.ring.visible=false;}
  gone(){G.body.p.jam=null;G.body.p.hoop=false;G.body.p.ring.visible=false;}
}
export class Chip extends Fault{
  constructor(){
    super({view:'head',label:'断头卡在里面',w:1.3,boss:true,pos:BK(0,L.near[G.body.p.jk]-.12,L.deck+.05,-.08),
      aimSpec:head,steps:[{k:PU,m:'pump',dir:1,oil:'old',h:'抽走缸里的黑油'},{k:GR,m:'pull',d:78,way:.1,h:'夹出剩下的断头'}]});
  }
  born(){
    const steel=mat(0xd69345);
    this.bit=build(G.body.root,steel,at(cyl(.122,.068,24),0,0,0,TAU/8),at(cyl(.038,.18,16),0,.065,.065,TAU/8));
    this.oil=build(G.body.root,mat(0x221a12,.19,.14),pin(0,0,0,.148,.039,18));
    this.oil.position.copy(this.pos).addScaledVector(DOWN,.037);this.put();
  }
  put(p){this.bit.position.copy(p||this.pos);}
  on(){this.oil.scale.setScalar(1-this.p);}
  gone(){for(const item of [this.bit,this.oil])if(item){item.removeFromParent();item.geometry.dispose();item.material.dispose();}}
}
export class NewValve extends Fault{
  constructor(){
    super({view:'head',boss:true,label:'换上新气门',w:1.55,pos:G.body.seat(),off:V(-.48,.15,.09),
      aimSpec:head,partName:'气门',steps:[{k:GR,m:'fit',want:'valve',h:'对准空位装进去'},
        {k:IW,m:'turn',dir:1,n:1.43,h:'顺时针锁紧压帽'}]});
  }
  put(p){G.body.p.fresh=p||null;}
  left(i){if(!i){G.body.p.fresh='in';A.seat();}}
  gone(){if(!this.done)G.body.p.fresh=null;}
}

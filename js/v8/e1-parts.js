// 八号车的旧件，固定在实际工位。带隐患的零件只在真坏后改变散热、扭矩和漏水。
import { THREE as T, V, at, cyl, tube, box, TAU, rnd } from '../kit.js';
import { joint } from '../joint.js';
import { Fault } from '../chain.js';
import { PU } from './tools.js';
import { BK } from './space.js';
import { S as A } from './audio.js';
import L from './layout.js';
const brass=(color,m=.54)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.36});
const slab=(x,y,z,w,h,d)=>box(w,h,d,.012).translate(x,y,z);
const rim=(r,z,w=.014)=>at(new T.TorusGeometry(r,w,7,28),0,0,z);
const face=V(-.21,.34,1).normalize(),over=V(-.21,.68,.87).normalize();
const op=(G,position,label,ops,model,hints,fx,options={})=>joint(G,G.body.root,position,label,ops,
  {model,hints,fx,aimSpec:{r:.77,p:.139,s:.332,d:face},...options});

// 火花塞：端帽、白瓷、六角螺母和螺纹接在一起，在抓钳上整支移动。
function ceramic({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,steel,axis(0,0,-.239,.205,.131,10),rim(.186,-.151));
  block(root,seal,axis(0,0,-.149,.127,.061));
  block(moving,gold,axis(0,0,-.095,.095,.11,6),...Array.from({length:5},(_,i)=>rim(.088,-.207+.017*i,.009)));
  block(moving,oxide,axis(0,0,-.029,.059,.116),
    ...Array.from({length:4},(_,i)=>rim(.064,-.046+.027*i,.010)));
  block(moving,steel,axis(0,0,.066,.044,.061,12),axis(0,0,.113,.066,.04,10));
  const wet=brass(0x3f9dc1,.24);wet.transparent=true;wet.opacity=.81;
  block(moving,wet,...[-1,0,1].map(i=>new T.SphereGeometry(.023,10,8).scale(1,1.32,1).translate(i*.064,-.078+.02*Math.sin(i),.092)));
  this.scuff=()=>{wet.opacity=this.st>1?0:.83;};
}
function filter({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,steel,axis(0,0,-.205,.226,.113,20),rim(.228,-.127));
  block(root,seal,axis(0,0,-.129,.187,.042,20));
  block(moving,oxide,axis(0,0,-.061,.141,.121,24));
  block(moving,gold,...Array.from({length:21},(_,i)=>slab(.148,0,-.038,.077,.017,.174).rotateZ(i*TAU/21)));
  block(moving,steel,rim(.178,.056),axis(0,0,.064,.067,.035,6));
  const muck=brass(0x352421,.18);
  block(moving,muck,...Array.from({length:14},(_,i)=>new T.IcosahedronGeometry(.023,0).translate(
    .12*Math.cos(i*1.738),.12*Math.sin(i*1.738),.044)));
  const clod=moving.children.at(-1);
  this.scuff=()=>{clod.scale.setScalar(this.st?1-this.p:1);};
}
function latch({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,steel,slab(0,-.125,-.152,.652,.19,.055),...[-1,1].map(d=>axis(d*.245,-.121,-.094,.051,.076,6)));
  block(root,seal,axis(0,0,-.104,.161,.077,20),slab(0,.187,-.156,.76,.071,.077));
  block(moving,oxide,tube([[-.129,-.092,-.016],[-.135,.095,.047],[.004,.162,.061],[.151,.094,.05],[.144,-.079,-.016]],.034,17,6));
  block(moving,gold,slab(0,-.061,.006,.50,.083,.069),axis(0,-.067,.064,.066,.047,6));
  this.scuff=t=>{if(!this.st&&!this.hd)moving.rotation.z=.092*Math.sin(t*29);else moving.rotation.z=0;};
}
function vane({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,seal,axis(0,0,-.245,.184,.133),rim(.35,-.163,.019));
  block(root,steel,...Array.from({length:6},(_,i)=>at(box(.093,.228,.044),-.021,.221,-.18,0,-.56,.24).rotateZ(i*TAU/6)));
  block(moving,oxide,axis(0,0,-.076,.137,.192,20));
  block(moving,gold,axis(0,0,.052,.088,.081,6),rim(.147,-.015));
  this.scuff=t=>{if(!this.st&&!this.hd)moving.position.x=.015*Math.sin(t*44);};
}
// 小轮上方的回位臂用两根导杆连着真皮带。拖回去之前张力一直在跳。
function tension({root,moving,block,axis,steel,seal,gold,oxide}){
  const d=V(...L.belt).sub(this.pos);
  for(const side of [-1,1]){
    const x=side*.094;
    block(root,steel,tube([[x,.018,-.124],[d.x*.45+x,d.y*.40,-.236],[d.x+x,d.y,d.z+.047]],.034,12,7));
  }
  block(root,seal,axis(0,0,-.174,.185,.099,24));
  block(moving,oxide,axis(0,0,-.104,.211,.124,22),rim(.218,-.065,.019));
  block(moving,steel,axis(0,0,-.025,.091,.086,8),rim(.187,-.046,.014));
  block(moving,gold,slab(0,.14,-.024,.027,.105,.03));
  this.scuff=t=>{if(!this.st&&!this.hd)moving.rotation.z=.26*Math.sin(48*t);};
}
class Mist extends Fault{
  constructor(G){
    super({G,pos:V(-4.062,.969,.49),label:'水雾挡住了',cause:'石子崩进了水箱',w:.9,
      aimSpec:{r:.80,p:.18,s:.35,d:V(-1,.25,.36).normalize()},
      steps:[{k:PU,m:'pump',dir:1,oil:'old',h:'拉开手柄，把雾吸走'}]});
  }
  fx(e){e.cool*=.88;e.leak+=.019*(1-.78*this.p);}
  upd(dt){
    super.upd(dt);if(this.done)return;
    const k=1-this.p;
    if(Math.random()<74*dt*k)this.G.fx.steam(this.hole().add(V(0,rnd(-.26,.16),rnd(-.51,.44))),2,
      {vx:-.45,vy:1.22,vz:.29,s0:.087,s1:.93*k+.18,life:.79,a:.61,c:[.83,.95,1]});
  }
  gone(){A.burst();}
}
export function onePart(G,type,arg){
  const k=G.event;
  switch(type){
    case 'Boot':
      return op(G,BK(0,.49,2.72,.11),'线皮在冒烟','抓拔 冻','cable',
        ['夹掉烧焦的线皮','把线座喷凉'],e=>{e.hot*=1.08;},{art:'coupler'});
    case 'Flood':
      return op(G,V(1.84,2.04,.35),'喷油嘴淹了','扳松 气吸 扳拧','nozzle',
        ['逆时针松开喷嘴','吸掉积油','顺时针拧紧'],e=>{e.pow*=.94;},{finish:0x967443,aimSpec:{r:.68,p:.135,s:.31,d:over}});
    case 'Mist':return new Mist(G);
    case 'Stay':
      return op(G,V(-3.73,1.731,1.328),'水箱支架歪','抓拖 焊焊','rail',
        ['把支架拖回槽里','沿着缝焊牢'],e=>{e.cool*=.92;},{finish:0x879d9f});
    case 'Vane':
      return op(G,V(-3.31,.572,1.084),'风扇刮壳','焊烤 扳敲','wheel',
        ['烤热卡死的轮毂','敲正轮毂'],e=>{e.cool*=.79;},{buildBase:vane,finish:0x278b95});
    case 'Roller':
      return op(G,V(-1.786,2.293,1.087),'皮带在跳','抓拖 扳拧','wheel',
        ['拉回小轮，压住皮带','拧紧小轮'],function(e){
          e.roller=!this.st;e.hot*=this.st?1.025:1.10;
        },{off:V(.23,.218,.114),buildBase:tension,finish:0x925836,aimSpec:{r:.68,p:.135,s:.33,d:over}});
    case 'Stone':
      return op(G,V(-1.72,2.168,.379),'油门卡进石子','抓拔','bolt',['夹出石子'],
        e=>{e.pow*=.94;},{art:'stone'});
    case 'Sand':
      return op(G,V(2.19,1.37,1.903),'拉杆进沙','气吸 气打','pump',
        ['吸掉沙子','推入新油'],e=>{e.pow*=.96;},{finish:0x306655});
    case 'Wet':{
      const i=arg??k.cylinder;
      const f=op(G,BK(0,L.near[i],2.872,.012),'换'+(2*i+1)+'缸火花塞','扳松 抓拔 抓装','socket',
        ['松开六角帽','夹走泡水的火花塞','把备用火花塞拖进圈'],e=>{e.dead+=1;},
        {buildBase:ceramic,finish:0xc9d7d3,aimSpec:{r:.62,p:.112,s:.31,d:over}});
      const born=f.born.bind(f),gone=f.gone.bind(f);
      f.cyl=()=>i;
      f.born=()=>{
        const lead=G.body.n['lead'+i];
        f.restore=lead.userData.burn;
        lead.userData.burn=1;
        born();
      };
      f.gone=()=>{G.body.n['lead'+i].userData.burn=f.restore||0;gone();};
      return f;
    }
    case 'Thread':
      return op(G,BK(0,L.near[k.cylinder],2.87,.12),'塞座滑丝了','焊烤 扳拧','bolt',
        ['按住烤热塞座','趁热拧紧'],e=>{e.pow*=.96;},{finish:0xb88f55});
    case 'Gasket':
      return op(G,BK(0,.71,2.391,.531),'缸垫渗水','扳松 气打 扳拧','pipe',
        ['拧松压条','推入密封胶','压紧缸垫'],function(e){if(this.st<2){e.leak+=.012;e.pow*=.938;}e.cool*=.93;},
        {art:'hose',finish:0x33665c});
    case 'Filter':
      return op(G,V(2.04,.578,1.383),'机油滤堵了','扳松 气吸','pump',
        ['逆时针松盖','吸走黑油'],e=>{e.pow*=.965;},{buildBase:filter,finish:0x9b653c});
    case 'Hood':
      return op(G,V(.019,2.413,1.61),'引擎盖掀起来了','抓拖 焊焊 冻','rail',
        ['拖下锁扣','沿缝焊回去','喷凉焊口'],e=>{e.drag+=4.2;},{buildBase:latch,finish:0x9fa7ad});
    case 'Scorch':
      return op(G,V(.794,2.35,.56),'进气管回火','气吸 扳拧','nozzle',
        ['吸掉焦灰','拧紧进气管'],e=>{e.pow*=.95;},{finish:0x9a4535,aimSpec:{r:.68,p:.13,s:.34,d:over}});
    default:return null;
  }
}

// 修的是同一台发动机。左侧是曲轴头和油道，右侧是连杆大头和飞轮，两串工位可以穿插。
import {THREE as T,V,TAU,clamp} from '../kit.js';
import {joint} from '../joint.js';
import {filedSlot,seal} from './e2-slot.js';
import {G} from './game.js';
import {S as A} from './audio.js';
import {PU} from './tools.js';
import {BK} from './space.js';
import L from './layout.js';

const newOil={k:PU,m:'pump',dir:-1,oil:'new',h:'推到底，打入新油'};
const pan=x=>V(x,-.23,1.88), nose=x=>V(-3.15,.56,x+.86), rear=(x,y=.03)=>V(x,y,1.76);
const side=V(-.14,.17,.97).normalize();
const shared={r:.64,p:.14,s:.295,d:side};
const sites={
  Union:[V(-2.1,.84,1.64),'接头渗油','气吸 扳拧','pipe',.98],
  Plate:[V(1.17,.77,1.87),'拆开油泵盖','扳松 抓拔','panel'],
  Pump:[nose(.72),'油泵进气','气吸','pump',.97],
  Vent:[V(-1.38,1.54,2.12),'通气管堵了','气吸 抓拔','pipe',1,'hose'],
  Plug:[BK(0,1.54,2.78,.08),'火花塞松了','扳拧','bolt',.97],
  Cut:[pan(-.72),'直道切开底壳','焊切','panel'],
  Draw:[pan(-.65),'吸走口边的油','气吸','pump'],
  Edge:[pan(-.79),'切口有毛刺','扳敲 焊焊 冻','rail'],
  KnockFree:[pan(1.82),'敲壳震开挡片','扳敲','panel'],
  Slot:[rear(1.28,.67),'螺孔被锉长了','焊焊 扳拧','panel',.96],
  Spur:[V(-2.42,1.52,1.50),'齿轮卡了铁屑','焊烤 扳敲','wheel',.97,'chain'],
  Bind:[nose(.37),'轴承咬住','冻 扳敲','wheel'],
  Flush:[nose(.60),'油里有铁粉',['气吸',newOil],'pump',.98],
  Shell:[nose(.42),'换下旧轴瓦','扳松 抓拔 抓拖','wheel'],
  Rod:[rear(1.36),'连杆螺栓松了','扳松 抓拖 扳拧','bolt'],
  Crack:[pan(1.24),'连杆刮破底壳','冻 焊焊','panel'],
  Bell:[rear(1.81,.49),'飞轮壳松了','冻 扳拧','bolt',.98],
  Screen:[pan(-1.3),'吸油口糊住了','扳松 气吸','pump',.95],
  Pipe:[V(-2.94,.93,1.52),'冷却管压扁了','焊切 抓拖 焊焊','pipe',1,'hose'],
  Patch:[pan(-.67),'封住底壳开口','焊焊 冻','panel',.96],
  Drain:[pan(.94),'油塞松脱','抓拖 扳拧','bolt',.98],
  RefillOil:[V(...L.oil).add(V(-.15,.20,.40)),'机油快见底了',[newOil],'pump',.96],
};
const hand={
  Union:['吸净接头上的油','顺时针拧紧接头'],
  Pump:['拉到底，排出气泡'],
  Plate:['逆时针松开压盖','夹住盖子，往外拔'],
  Vent:['往右下吸干积油','夹出堵住的胶皮'],
  Edge:['敲掉毛刺','沿着齿印焊平','喷凉发红的切口'],
  KnockFree:['连敲两下，先过这个左弯'],
  Slot:['沿缺口补回去','顺时针拧好定位销'],
  Bind:['来回喷，先降温','敲三下，把轴承震开'],
  Flush:['吸干沾了铁粉的油'],
  Shell:['逆时针松夹环','抽出磨坏的轴瓦','把新轴瓦拖进圈里'],
  Rod:['逆时针退掉旧栓','把新螺栓拖进圈里','顺时针拧紧'],
  Crack:['喷凉发红的底壳','沿裂口补到底'],
  Screen:['逆时针松开滤网','吸掉网里的油泥'],
  Pipe:['沿虚线切掉瘪管','把备用短管拖进圈里','沿接口焊到底'],
  Drain:['把油塞拖回圈里','顺时针拧到头'],
};
const bearing=new Set(['Bind','Flush','Shell']), rod=new Set(['Rod','Crack','Bell']);
const scald=new T.Color(0x262421);
function pulse(now){return Math.max(0,Math.cos(now*7.7))**4;}

// 在壳上看得见的磨损和仪表上的三格同源。连杆松动造成的鼓包和油点、敲击声同相。
function inspect(f,k){
  const born=f.born.bind(f);
  f.born=()=>{
    born();
    const add=(geo,c,x,y,z)=>{
      const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.33,metalness:.64}));
      m.position.set(x,y,z);f.node.add(m);return m;
    };
    if(f.branch==='bearing'){
      // 压力表和右上油压警报都取自 sim.oil。圈里能见热斑，圈外能见指针。
      const x=-.437,y=.166;
      add(new T.CylinderGeometry(.159,.156,.095,32).rotateX(TAU/4),0x70797b,x,y,-.024);
      add(new T.CircleGeometry(.14,32),0x151b21,x,y,.028);
      add(new T.TorusGeometry(.148,.01,7,32),0xe1c493,x,y,.03);
      for(let i=0;i<13;i++){
        const a=3.63-4.12*i/12;
        const m=add(new T.BoxGeometry(.024,.01,.005),i<7?0xf84c15:0x72ebbf,x+.115*Math.cos(a),y+.115*Math.sin(a),.036);
        m.rotation.z=a;m.material.emissive.copy(m.material.color).multiplyScalar(.73);
      }
      f.pointer=add(new T.BoxGeometry(.132,.014,.009).translate(.044,0,0),0xffefc0,x,y,.044);
      f.pointer.material.emissive.setHex(0xe7b344);
      add(new T.CylinderGeometry(.022,.022,.014,12).rotateX(TAU/4),0xa08556,x,y,.05);
      f.edges=[];
      for(let i=0;i<3;i++){
        const arc=add(new T.TorusGeometry(.223,.028,8,27,TAU/3-.13),0xe4a758,0,0,-.042);
        arc.rotation.z=i*TAU/3+.03;f.edges.push(arc);
      }
      for(let i=0;i<12;i++)add(new T.SphereGeometry(.021,9,6),0xd1c4ae,.23*Math.cos(i*TAU/12),.23*Math.sin(i*TAU/12),-.017);
    }else{
      f.blister=add(new T.SphereGeometry(.33,26,14),0x916044,0,0,-.196);
      f.blister.scale.set(1.25,.87,.30);
      add(new T.TorusGeometry(.324,.018,8,36),0xb2bcba,0,0,-.147).scale.set(1.32,.92,1);
    }
  };
  f.scuff=now=>{
    const heavy=f.heavy, s=G.sim;
    if(f.branch==='bearing'){
      const burnt=heavy&&k==='Bind';
      f.pointer.rotation.z=3.63-4.12*s.oil;
      f.edges.forEach((mesh,i)=>{
        mesh.material.color.setHex(0xe4a758).lerp(scald,clamp(s.wear-i));
        mesh.material.emissive.setRGB(burnt?.43*pulse(s.t):.05,.015,.004);
      });
      if(burnt && s.t>(f.thump||0)){
        f.thump=s.t+.82; A.thud(1.18);
        G.fx.smoke(f.hole(),2,.07,{s0:.06,s1:.38,life:.7,vy:.35,a:.52});
      }
    }else{
      const n=pulse(s.t);
      f.blister.scale.z=.36+(heavy?.18:.04)*n;
      if(heavy && k!=='Bell' && n>.80 && !f.struck){
        f.struck=true; A.clink(); A.nz(.044,2400,1.7,.64,630);
        G.fx.oil(f.hole(),5,V(.42,.7,.64),2.1);
      }
      if(n<.25)f.struck=false;
    }
  };
}

export function work(k){
  const spec=sites[k]; if(!spec)return null;
  const [pos,label,ops,model,power=1,art]=spec, e=G.event;
  const branch=bearing.has(k)?'bearing':rod.has(k)?'rod':null;
  const heavy=branch && e.heavy===branch, lead=heavy && (k==='Bind'||k==='Rod');
  const f=joint(G,G.body.root,pos,lead?(k==='Bind'?'轴承冒烟了':'连杆在撞底壳'):label,ops,{
    model,art,branch,heavy,hints:hand[k],aimSpec:shared,finish:heavy?0xd76726:undefined,
    off:V(pos.x>0?-.52:.52,.18,.12),
    fx(e){
      e.pow*=power;
      if(k==='Vent')e.hot*=1.05;
      if(k==='Pipe')e.hot*=1.12;
      if(k==='Slot')e.hot*=1.06;
      if(k==='Screen')e.starve=Math.max(e.starve||0,.38);
    },
  });
  if(branch)inspect(f,k);
  if(k==='Plate')seal(f);
  if(k==='Slot')filedSlot(f);
  if(k==='KnockFree')f.steps[0].n=2;
  if(k==='Cut'){
    const hold=f.hold.bind(f),hint=f.hint.bind(f);
    f.hint=()=>G.sim.bend>.20?[f.s.k,'油涌上来了，出弯再切']:hint();
    f.hold=(...args)=>{
      if(G.sim.bend<=.2){G.weld=f;hold(...args);return;}
      G.weld=null;
      if(G.sim.t>(f.splash||0)){
        G.fx.oil(f.a(),4,V(0,.65,.87),1.1);
        f.splash=G.sim.t+.28;
      }
    };
  }
  if(k==='RefillOil'){
    const on=f.on.bind(f);
    f.on=v=>{on(v); G.sim.sump=Math.max(G.sim.sump,f.p);};
  }
  return f;
}
